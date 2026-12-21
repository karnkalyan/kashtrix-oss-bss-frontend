"use client"

import { useEffect, useMemo, useState } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { apiRequest } from "@/lib/api"

interface InvoiceItemSelectorProps {
  addonCharges?: any[]
  branchId?: number | string | null
  disabled?: boolean
  onSelectItem: (payload: { itemName: string; itemPrice: string; referenceId?: string | null }) => void
}

export function InvoiceItemSelector({
  addonCharges: initialCharges,
  branchId,
  disabled = false,
  onSelectItem,
}: InvoiceItemSelectorProps) {
  const [charges, setCharges] = useState<any[]>(Array.isArray(initialCharges) ? initialCharges : [])
  const [inventoryItems, setInventoryItems] = useState<any[]>([])
  const [selectedKey, setSelectedKey] = useState<string>("")
  const [isDropWire, setIsDropWire] = useState(false)
  const [dwMeters, setDwMeters] = useState<string>("1")
  const [dwRate, setDwRate] = useState<string>("0")
  const [dwBaseName, setDwBaseName] = useState<string>("Drop Wire")
  const [dwRefId, setDwRefId] = useState<string | null>(null)

  useEffect(() => {
    if (Array.isArray(initialCharges) && initialCharges.length > 0) {
      setCharges(initialCharges)
    } else {
      apiRequest<any[]>("/extra-charges")
        .then((res) => setCharges(Array.isArray(res) ? res : []))
        .catch(() => setCharges([]))
    }
  }, [initialCharges])

  useEffect(() => {
    const bq = branchId ? `&branchId=${encodeURIComponent(String(branchId))}` : ""
    apiRequest<any>(`/inventory?forProvisioning=true${bq}`)
      .then((res) => {
        const list = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : [])
        setInventoryItems(list)
      })
      .catch(() => setInventoryItems([]))
  }, [branchId])

  const options = useMemo(() => {
    const opts: Array<{ value: string; label: string; description?: string }> = []
    const seenInvNames = new Set<string>()

    for (const inv of inventoryItems) {
      const invType = String(inv?.type || "").toUpperCase()
      const invName = String(inv?.name || inv?.model || "").trim()
      if (!invName) continue
      const dedupeKey = `${invType}::${invName.toLowerCase()}`
      if (seenInvNames.has(dedupeKey) && invType !== "DROPWIRE") continue
      seenInvNames.add(dedupeKey)
      const rate = Number(inv?.salesRate ?? 0)
      const prefix = invType === "DROPWIRE" ? "Drop Wire" : invType || "Stock"
      opts.push({
        value: `inv:${inv.id}`,
        label: `[${prefix}] ${invName}${rate > 0 ? ` — NPR ${rate}` : ""}`,
        description: inv?.itemCode ? `Code: ${inv.itemCode}` : undefined,
      })
    }

    for (const c of charges) {
      const cName = String(c?.name || "").trim()
      if (!cName) continue
      const cType = String(c?.itemType || "").toUpperCase()
      const rate = Number(c?.amount ?? 0)
      const prefix =
        cType === "DROP_WIRE" || /drop\s*wire/i.test(cName)
          ? "Drop Wire"
          : cType === "ONT"
            ? "ONT"
            : cType === "ROUTER"
              ? "Router"
              : cType === "SET_TOP_BOX"
                ? "STB"
                : "Charge"
      opts.push({
        value: `chg:${c.id}`,
        label: `[${prefix}] ${cName}${rate > 0 ? ` — NPR ${rate}` : ""}`,
        description: c?.referenceId ? `Ref: ${c.referenceId}` : undefined,
      })
    }

    return opts
  }, [inventoryItems, charges])

  const emitDropWire = (baseName: string, metersStr: string, rateStr: string, refId: string | null) => {
    const m = Math.max(0, parseFloat(metersStr) || 0)
    const r = Math.max(0, parseFloat(rateStr) || 0)
    const total = Math.round(m * r * 100) / 100
    const formattedName = m > 0 ? `${baseName} (${m}m x ${r})` : baseName
    onSelectItem({
      itemName: formattedName,
      itemPrice: total > 0 ? String(total) : (r > 0 ? String(r) : ""),
      referenceId: refId,
    })
  }

  const handleSelect = (val: string | string[]) => {
    const key = Array.isArray(val) ? (val[0] || "") : String(val || "")
    setSelectedKey(key)
    if (!key) {
      setIsDropWire(false)
      return
    }

    if (key.startsWith("inv:")) {
      const id = key.slice(4)
      const inv = inventoryItems.find((i) => String(i.id) === id)
      if (!inv) return
      const invType = String(inv.type || "").toUpperCase()
      const invName = String(inv.name || inv.model || "Item").trim()
      const dwCharge = charges.find((c) => /drop\s*wire/i.test(String(c?.name || "")) || String(c?.itemType || "").toUpperCase() === "DROP_WIRE")
      const fallbackRate = invType === "DROPWIRE" ? Number(inv.salesRate || dwCharge?.amount || 25) : Number(inv.salesRate || 0)
      if (invType === "DROPWIRE") {
        const formattedBase = /^drop\s*wire/i.test(invName) ? invName : `Drop Wire - ${invName}`
        const refId = dwCharge?.referenceId || "INT-DW"
        const parsedM = invName.match(/(\d+(?:\.\d+)?)\s*(?:m|mtr|meter|meters)\b/i)
        const initialMeters = parsedM && parseFloat(parsedM[1]) > 0 ? String(parseFloat(parsedM[1])) : "1"
        setIsDropWire(true)
        setDwBaseName(formattedBase)
        setDwRate(String(fallbackRate))
        setDwMeters(initialMeters)
        setDwRefId(refId)
        emitDropWire(formattedBase, initialMeters, String(fallbackRate), refId)
      } else {
        setIsDropWire(false)
        const prefix = invType === "ONT" ? "ONT" : invType === "ROUTER" ? "Router" : invType
        const displayName = prefix && !invName.toLowerCase().includes(prefix.toLowerCase()) ? `${prefix} - ${invName}` : invName
        onSelectItem({
          itemName: displayName,
          itemPrice: fallbackRate > 0 ? String(fallbackRate) : "",
          referenceId: null,
        })
      }
      return
    }

    if (key.startsWith("chg:")) {
      const id = key.slice(4)
      const chg = charges.find((c) => String(c.id) === id)
      if (!chg) return
      const chgName = String(chg.name || "Charge").trim()
      const rate = Number(chg.amount || 0)
      const dw = /drop\s*wire/i.test(chgName) || String(chg.itemType || "").toUpperCase() === "DROP_WIRE"
      if (dw) {
        const baseDwCharge = charges.find((c) => String(c?.referenceId || "").toUpperCase() === "INT-DW" || (String(c?.itemType || "").toUpperCase() === "DROP_WIRE" && Number(c?.amount || 0) > 0))
        const effectiveRate = rate > 0 ? rate : Number(baseDwCharge?.amount || 25)
        const parsedM = chgName.match(/(\d+(?:\.\d+)?)\s*(?:m|mtr|meter|meters)\b/i)
        const initialMeters = parsedM && parseFloat(parsedM[1]) > 0 ? String(parseFloat(parsedM[1])) : "1"
        setIsDropWire(true)
        setDwBaseName(chgName)
        setDwRate(String(effectiveRate))
        setDwMeters(initialMeters)
        setDwRefId(chg.referenceId || "INT-DW")
        emitDropWire(chgName, initialMeters, String(effectiveRate), chg.referenceId || "INT-DW")
      } else {
        setIsDropWire(false)
        onSelectItem({
          itemName: chgName,
          itemPrice: rate > 0 ? String(rate) : "",
          referenceId: chg.referenceId || null,
        })
      }
    }
  }

  return (
    <div className="space-y-2">
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Select Drop Wire / Device / Charge Item (Optional)</Label>
        <SearchableSelect
          options={options}
          value={selectedKey}
          onValueChange={handleSelect}
          placeholder="Select Drop Wire, ONT, Router, or Add-on Charge..."
          searchPlaceholder="Search drop wire, device, or charge..."
          disabled={disabled}
        />
      </div>

      {isDropWire && (
        <div className="grid grid-cols-2 gap-2 rounded-md border bg-muted/30 p-2">
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Drop Wire Length (m)</Label>
            <Input
              type="number"
              min="1"
              step="1"
              className="h-8 text-xs"
              value={dwMeters}
              disabled={disabled}
              onChange={(e) => {
                setDwMeters(e.target.value)
                emitDropWire(dwBaseName, e.target.value, dwRate, dwRefId)
              }}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Rate / meter (NPR)</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              className="h-8 text-xs"
              value={dwRate}
              disabled={disabled}
              onChange={(e) => {
                setDwRate(e.target.value)
                emitDropWire(dwBaseName, dwMeters, e.target.value, dwRefId)
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
