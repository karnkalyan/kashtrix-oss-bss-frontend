"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { apiRequest } from "@/lib/api"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { Loader2, Package, Tag, Hash, Command } from "lucide-react"
import { Switch } from "@/components/ui/switch"

const formatEponMacAddress = (value: string) => {
  const hex = value.replace(/[^a-fA-F0-9]/g, "").slice(0, 12).toLowerCase()
  return hex.match(/.{1,4}/g)?.join(".") || ""
}

export function AddInventoryItem() {
  const router = useRouter()
  const { toast } = useToast()
  
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [branches, setBranches] = useState<any[]>([])
  const [vendors, setVendors] = useState<any[]>([])
  const [catalogItems, setCatalogItems] = useState<any[]>([])
  const [catalogSearch, setCatalogSearch] = useState("")
  const [useCustomName, setUseCustomName] = useState(false)
  const [selectedCatalogMeta, setSelectedCatalogMeta] = useState<any>(null)
  const [loadingBranches, setLoadingBranches] = useState(true)
  const [allowLocalCreation, setAllowLocalCreation] = useState<boolean>(false)
  const [loadingPolicy, setLoadingPolicy] = useState<boolean>(true)
  
  const [formData, setFormData] = useState({
    type: "ONT",
    name: "",
    model: "",
    serialNumber: "",
    ponSerialNumber: "",
    ponVendorIdIncluded: true,
    macAddress: "",
    branchId: "none",
    vendorId: "none",
    qty: "1",
  })

  useEffect(() => {
    async function fetchBranches() {
      try {
        const data = await apiRequest("/branches/my-access") // Hierarchical branches
        const list = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : []
        setBranches(list)
        if (list.length > 0) {
          const savedBranch = typeof window !== "undefined" ? localStorage.getItem("selected-branch-id") : null
          const matchedSaved = savedBranch && savedBranch !== "all" ? list.find((b: any) => String(b.id) === String(savedBranch)) : null
          if (matchedSaved) {
            setFormData(prev => prev.branchId === "none" ? { ...prev, branchId: String(matchedSaved.id) } : prev)
          } else if (list.length === 1 || list.some((b: any) => b.isReseller)) {
            setFormData(prev => prev.branchId === "none" ? { ...prev, branchId: String(list[0].id) } : prev)
          }
        }
      } catch (err: any) {
        console.error("Failed to load branches:", err)
        // Fallback to all branches if my-access fails or not implemented
        try {
          const fallbackData = await apiRequest("/branch")
          const list = Array.isArray(fallbackData) ? fallbackData : Array.isArray(fallbackData?.data) ? fallbackData.data : []
          setBranches(list)
        } catch(e) {}
      } finally {
        setLoadingBranches(false)
      }
    }
    fetchBranches()
    apiRequest<any>("/settings").then((cfg) => {
      setAllowLocalCreation(String(cfg?.allowLocalInventoryItemCreation || "false").toLowerCase() === "true")
    }).catch(() => setAllowLocalCreation(false)).finally(() => setLoadingPolicy(false))
    apiRequest("/vendors").then(data => {
      setVendors(Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [])
    }).catch(() => setVendors([]))

    apiRequest<any>("/inventory/stock-flow/context").then(ctx => {
      const catList = Array.isArray(ctx?.catalogItems) ? ctx.catalogItems : []
      if (catList.length > 0) {
        setCatalogItems(catList.map((c: any) => ({
          id: c.inventoryItemId,
          name: c.name,
          type: c.type,
          itemGroup: c.itemGroup,
          itemCode: c.itemCode,
          unit: c.unit,
          unitSymbol: c.unitSymbol,
          salesRate: c.salesRate,
          purchaseRate: c.purchaseRate,
        })))
        return
      }
      return apiRequest("/inventory?page=1&limit=200").then(data => {
        const list = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : Array.isArray(data?.data) ? data.data : []
        const byName = new Map<string, any>()
        for (const item of list) {
          const cleanName = String(item?.name || "").trim()
          if (!cleanName) continue
          const key = cleanName.toLowerCase()
          const existing = byName.get(key)
          if (!existing || (!existing.accountingItemId && item.accountingItemId) || (!existing.itemGroup && item.itemGroup)) {
            byName.set(key, item)
          }
        }
        setCatalogItems(Array.from(byName.values()).sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""))))
      })
    }).catch(() => setCatalogItems([]))
  }, [])

  const filteredCatalogItems = catalogItems.filter((item) => {
    const t = String(item?.type || "").toUpperCase()
    const g = String(item?.itemGroup || "").toLowerCase()
    const n = String(item?.name || "").toLowerCase()
    if (formData.type === "ONT" || formData.type === "ROUTE") {
      return t === "ONT" || t === "ROUTE" || /router|ont|onu|cpe/i.test(g) || /router|ont|onu/i.test(n)
    }
    if (formData.type === "DROPWIRE") {
      return t === "DROPWIRE" || /drop\s*wire|cable|wire|fiber|patch/i.test(g) || /drop\s*wire|dropwire|cable|apc\/upc|fiber/i.test(n)
    }
    if (formData.type === "OLT") {
      return t === "OLT" || /olt/i.test(g) || /olt/i.test(n)
    }
    if (formData.type === "SWITCH") {
      return t === "SWITCH" || /switch/i.test(g) || /switch/i.test(n)
    }
    return true
  })

  const visibleCatalogItems = filteredCatalogItems.length > 0 ? filteredCatalogItems : catalogItems
  const searchedCatalogItems = catalogSearch.trim()
    ? visibleCatalogItems.filter((item) =>
        `${item.name || ""} ${item.itemCode || ""} ${item.itemGroup || ""}`
          .toLowerCase()
          .includes(catalogSearch.trim().toLowerCase())
      )
    : visibleCatalogItems

  const handleChange = (field: string, value: string | boolean) => {
    if (field === "type") {
      setUseCustomName(false)
      setSelectedCatalogMeta(null)
      setCatalogSearch("")
      setFormData((prev) => ({ ...prev, type: String(value), name: "" }))
      return
    }
    setFormData((prev) => ({ ...prev, [field]: field === "macAddress" ? formatEponMacAddress(String(value)) : value }))
  }

  const handleSelectCatalogItem = (itemName: string) => {
    if (itemName === "__custom__") {
      setUseCustomName(true)
      setSelectedCatalogMeta(null)
      setFormData((prev) => ({ ...prev, name: "" }))
      return
    }
    const matched = catalogItems.find((i) => String(i.name || "").trim() === itemName)
    setUseCustomName(false)
    setSelectedCatalogMeta(matched || null)
    setFormData((prev) => ({
      ...prev,
      name: itemName,
      model: prev.model || (matched?.model ? String(matched.model) : ""),
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name.trim()) {
      toast({
        title: "Validation Error",
        description: "Please select or enter an Item Name.",
        variant: "destructive",
      })
      return
    }
    setIsSubmitting(true)

    try {
      const isSerialized = formData.type === "ONT" || formData.type === "OLT" || formData.type === "ROUTE" || formData.type === "SWITCH"
      const payload = {
        ...formData,
        qty: isSerialized ? 1 : parseInt(formData.qty) || 1,
        branchId: formData.branchId === "none" ? null : formData.branchId,
        vendorId: formData.vendorId === "none" ? null : formData.vendorId,
        ...(selectedCatalogMeta ? {
          itemGroup: selectedCatalogMeta.itemGroup || undefined,
          itemCode: selectedCatalogMeta.itemCode || undefined,
          accountingItemId: selectedCatalogMeta.accountingItemId || undefined,
          accountingItemKey: selectedCatalogMeta.accountingItemKey || undefined,
          accountingProvider: selectedCatalogMeta.accountingProvider || undefined,
          unit: selectedCatalogMeta.unit || undefined,
          unitSymbol: selectedCatalogMeta.unitSymbol || undefined,
          salesRate: selectedCatalogMeta.salesRate ?? undefined,
          purchaseRate: selectedCatalogMeta.purchaseRate ?? undefined,
        } : {}),
      }

      await apiRequest("/inventory", {
        method: "POST",
        body: JSON.stringify(payload),
      })
      
      toast({
        title: "Success",
        description: "Inventory item added successfully.",
      })
      
      router.push("/inventory")
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to add inventory item",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {!loadingPolicy && !allowLocalCreation && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 space-y-2">
          <div className="font-semibold">Local Inventory Item Creation Is Disabled</div>
          <p className="text-xs">
            Items can only be pulled from the connected Accounting Service. Local item creation is disabled in System Settings — please go to the Inventory List and click <strong>Sync Accounting Items</strong>.
          </p>
          <Button type="button" size="sm" variant="outline" onClick={() => router.push("/inventory")}>
            Go to Inventory List
          </Button>
        </div>
      )}
      <fieldset disabled={!allowLocalCreation || isSubmitting} className={!allowLocalCreation ? "opacity-60 pointer-events-none" : ""}>
      <CardContainer title="Device Details" className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 border-0 shadow-md">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          <div className="space-y-2">
            <Label>Item Type</Label>
            <div className="relative">
              <Package className="absolute left-3 top-3 h-4 w-4 text-muted-foreground z-10" />
              <Select value={formData.type} onValueChange={(v) => handleChange("type", v)}>
                <SelectTrigger className="pl-9 bg-white dark:bg-slate-950">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ONT">ONT (Customer Device)</SelectItem>
                  <SelectItem value="OLT">OLT</SelectItem>
                  <SelectItem value="DROPWIRE">Drop Wire / Cable</SelectItem>
                  <SelectItem value="ROUTE">Router</SelectItem>
                  <SelectItem value="SWITCH">Switch</SelectItem>
                  <SelectItem value="OTHER">Other Equipment</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Item Name</Label>
              {visibleCatalogItems.length > 0 && useCustomName && (
                <button
                  type="button"
                  onClick={() => {
                    setUseCustomName(false)
                    setFormData((prev) => ({ ...prev, name: "" }))
                  }}
                  className="text-xs text-primary hover:underline"
                >
                  Select from inventory list
                </button>
              )}
            </div>
            {!useCustomName && visibleCatalogItems.length > 0 ? (
              <div className="relative">
                <Tag className="absolute left-3 top-3 h-4 w-4 text-muted-foreground z-10 pointer-events-none" />
                <Select value={formData.name || ""} onValueChange={handleSelectCatalogItem}>
                  <SelectTrigger className="pl-9 bg-white dark:bg-slate-950">
                    <SelectValue
                      placeholder={
                        formData.type === "DROPWIRE"
                          ? "Select Drop Wire item from inventory list"
                          : "Select item name from inventory list"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    <div className="p-2 sticky top-0 bg-popover z-10 border-b">
                      <Input
                        placeholder="Search item name or code..."
                        value={catalogSearch}
                        onChange={(e) => setCatalogSearch(e.target.value)}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="h-8 text-xs"
                      />
                    </div>
                    {searchedCatalogItems.map((item) => {
                      const cleanName = String(item.name || "").trim()
                      return (
                        <SelectItem key={item.id || cleanName} value={cleanName}>
                          <span className="font-medium">{cleanName}</span>
                          {item.itemCode ? <span className="ml-2 text-xs text-muted-foreground">({item.itemCode})</span> : null}
                        </SelectItem>
                      )
                    })}
                    <SelectItem value="__custom__" className="text-primary font-medium border-t mt-1">
                      + Enter custom item name
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="relative">
                <Tag className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={formData.type === "DROPWIRE" ? "e.g., 2-Core Drop Wire 100m" : "e.g., Nokia G-140W-C ONT"}
                  className="pl-9 bg-white dark:bg-slate-950"
                  value={formData.name}
                  onChange={(e) => handleChange("name", e.target.value)}
                  required
                />
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label>Model {formData.type === "OLT" || formData.type === "ONT" || formData.type === "ROUTE" ? "(Required)" : "(Optional)"}</Label>
            <div className="relative">
              <Tag className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="e.g., G-140W-C"
                className="pl-9 bg-white dark:bg-slate-950"
                value={formData.model || ""}
                onChange={(e) => handleChange("model", e.target.value)}
                required={formData.type === "OLT" || formData.type === "ONT" || formData.type === "ROUTE"}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Serial Number {formData.type === "OLT" || formData.type === "ONT" || formData.type === "ROUTE" || formData.type === "SWITCH" ? "(Required)" : "(Optional)"}</Label>
            <div className="relative">
              <Hash className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Unique Serial Number"
                className="pl-9 bg-white dark:bg-slate-950"
                value={formData.serialNumber}
                onChange={(e) => handleChange("serialNumber", e.target.value)}
                required={formData.type === "OLT" || formData.type === "ONT" || formData.type === "ROUTE" || formData.type === "SWITCH"}
              />
            </div>
          </div>


          {(formData.type === "ONT" || formData.type === "OLT") && (
             <div className="space-y-2">
               <Label>PON Serial Number (Optional)</Label>
               <div className="relative">
                 <Hash className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                 <Input
                   placeholder="e.g., ALCLF1234567"
                   className="pl-9 bg-white dark:bg-slate-950"
                   value={formData.ponSerialNumber}
                   onChange={(e) => handleChange("ponSerialNumber", e.target.value)}
                 />
               </div>
               <div className="flex items-center justify-between rounded-md border p-3">
                 <div className="pr-3">
                   <Label htmlFor="ponVendorIdIncluded">Vendor ID included</Label>
                   <p className="text-xs text-muted-foreground">Enable for printed GPON serials such as ALCLB2C828EA. The vendor prefix will be encoded for the OLT.</p>
                 </div>
                 <Switch
                   id="ponVendorIdIncluded"
                   checked={formData.ponVendorIdIncluded}
                   onCheckedChange={(checked) => handleChange("ponVendorIdIncluded", checked)}
                 />
               </div>
             </div>
          )}

          {formData.type !== "DROPWIRE" && (
            <div className="space-y-2">
              <Label>MAC Address (Optional)</Label>
              <div className="relative">
                <Command className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="d05f.af07.c908"
                  className="pl-9 bg-white dark:bg-slate-950 lowercase font-mono"
                  value={formData.macAddress}
                  onChange={(e) => handleChange("macAddress", e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label>Quantity</Label>
            <div className="relative">
              <Hash className="absolute left-3 top-3 h-4 w-4 text-muted-foreground text-slate-500" />
              <Input
                type="number"
                min="1"
                placeholder="1"
                className="pl-9 bg-white dark:bg-slate-950"
                value={formData.type === "ONT" || formData.type === "OLT" || formData.type === "ROUTE" || formData.type === "SWITCH" ? "1" : formData.qty}
                onChange={(e) => handleChange("qty", e.target.value)}
                disabled={formData.type === "ONT" || formData.type === "OLT" || formData.type === "ROUTE" || formData.type === "SWITCH"}
              />
            </div>
            {(formData.type === "ONT" || formData.type === "OLT" || formData.type === "ROUTE" || formData.type === "SWITCH") && (
              <p className="text-[10px] text-muted-foreground mt-1">Serialized items are added with quantity 1.</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Vendor</Label>
            <Select value={formData.vendorId} onValueChange={(v) => handleChange("vendorId", v)}>
              <SelectTrigger className="bg-white dark:bg-slate-950">
                <SelectValue placeholder="Select vendor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Vendor</SelectItem>
                {vendors.map(vendor => (
                  <SelectItem key={vendor.id} value={vendor.id.toString()}>
                    {vendor.name}{vendor.companyName ? ` - ${vendor.companyName}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

        </div>
      </CardContainer>

      <CardContainer title="Assignment & Tracking" className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 border-0 shadow-md">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label>Initial Branch Assignment</Label>
            <Select 
               value={formData.branchId} 
               onValueChange={(v) => handleChange("branchId", v)}
               disabled={loadingBranches}
            >
              <SelectTrigger className="bg-white dark:bg-slate-950">
                <SelectValue placeholder="Select Branch" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Head Office (Unassigned)</SelectItem>
                {branches.map(b => (
                   <SelectItem key={b.id} value={b.id.toString()}>
                    {b.parentId ? "Sub-branch: " : "Branch: "}{b.name}
                   </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Assigning to a branch makes it available for customer installation by technicians in that branch.</p>
          </div>
        </div>
      </CardContainer>

      <div className="flex justify-end gap-4">
        <Button variant="outline" type="button" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting || !allowLocalCreation}>
          {isSubmitting ? (
             <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</>
          ) : "Add Inventory Item"}
        </Button>
      </div>
      </fieldset>
    </form>
  )
}
