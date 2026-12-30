"use client"

import { useCallback, useEffect, useState } from "react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { CardContainer } from "@/components/ui/card-container"
import { PageHeader } from "@/components/ui/page-header"
import { apiRequest } from "@/lib/api"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/hooks/use-toast"
import { Building2, Loader2, Package, RotateCcw, Search } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type AssignedItem = {
  id: number
  recordKind?: "ITEM" | "BATCH"
  batchId?: number
  accountingBatchId?: number
  inventoryItemId?: number | null
  name: string
  type?: string
  itemCode?: string | null
  batchNo?: string | null
  serialNumber?: string | null
  ponSerialNumber?: string | null
  macAddress?: string | null
  model?: string | null
  qty?: number
  unitSymbol?: string | null
  status?: string
  updatedAt?: string
  custodyNote?: string | null
  branch?: { id: number; name: string } | null
  returnTargetBranch?: { id: number | null; name: string } | null
}
type BulkAssignment = { id: number; quantity: number; status: string; remarks?: string; date?: string; bulkInventory?: { name: string; unit: string } }
type SelectedItem = { kind: "device"; item: AssignedItem } | { kind: "bulk"; item: BulkAssignment }

export default function MyAssignedInventoryPage() {
  const [items, setItems] = useState<AssignedItem[]>([])
  const [bulk, setBulk] = useState<BulkAssignment[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<SelectedItem | null>(null)
  const [returnTarget, setReturnTarget] = useState<AssignedItem | null>(null)
  const [returnNote, setReturnNote] = useState("")
  const [returning, setReturning] = useState(false)

  const fetchAssigned = useCallback(async () => {
    setLoading(true)
    try {
      const [assignedItems, assignments] = await Promise.all([
        apiRequest<AssignedItem[]>("/inventory/assigned/me"),
        apiRequest<BulkAssignment[]>("/bulk-inventory/assignments/me").catch(() => []),
      ])
      setItems(Array.isArray(assignedItems) ? assignedItems : [])
      setBulk(Array.isArray(assignments) ? assignments : [])
    } catch (error) {
      console.error("Failed to load assigned inventory", error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAssigned()
  }, [fetchAssigned])

  const handleConfirmReturnToBranch = async () => {
    if (!returnTarget) return
    setReturning(true)
    try {
      const res: any = await apiRequest("/inventory/assigned/me/return", {
        method: "POST",
        body: JSON.stringify({
          recordKind: returnTarget.recordKind || "ITEM",
          id: returnTarget.id,
          note: returnNote.trim() || undefined,
        }),
      })
      toast({
        title: "Device Returned",
        description: res?.message || `Returned to ${returnTarget.returnTargetBranch?.name || "Branch Stock"}`,
      })
      setReturnTarget(null)
      setReturnNote("")
      setSelected(null)
      await fetchAssigned()
    } catch (err: any) {
      toast({
        title: "Return Failed",
        description: err?.message || "Could not return device to branch stock.",
        variant: "destructive",
      })
    } finally {
      setReturning(false)
    }
  }

  const filteredItems = items.filter((item) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      String(item.name || "").toLowerCase().includes(q) ||
      String(item.batchNo || "").toLowerCase().includes(q) ||
      String(item.serialNumber || "").toLowerCase().includes(q) ||
      String(item.ponSerialNumber || "").toLowerCase().includes(q) ||
      String(item.macAddress || "").toLowerCase().includes(q) ||
      String(item.itemCode || "").toLowerCase().includes(q) ||
      String(item.custodyNote || "").toLowerCase().includes(q)
    )
  })

  return (
    <DashboardLayout>
      <div className="space-y-6 px-4 py-6">
        <PageHeader
          title="My Assigned Items"
          description="Devices, returned hardware in your custody, and consumables assigned to you. Devices can only be returned to your parent branch / sub-branch."
          actions={[{ label: "Record Item Used", href: "/inventory/usage-records" }]}
        />
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <CardContainer
              title="Assigned Devices"
              description={`${items.length} device(s) currently in your custody`}
            >
              {items.length > 0 && (
                <div className="relative mb-3">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by item name, Batch No, MAC, SNO, or PON..."
                    className="pl-8 h-9 text-xs"
                  />
                </div>
              )}
              <div className="space-y-3">
                {filteredItems.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No devices assigned.</p>
                ) : (
                  filteredItems.map((item) => {
                    const rowKey = `${item.recordKind || "ITEM"}-${item.id}`
                    const destName = item.returnTargetBranch?.name || item.branch?.name || "Head Office"
                    return (
                      <div
                        key={rowKey}
                        className="flex flex-col gap-3 rounded-lg border p-3.5 transition-colors hover:bg-muted/30"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setSelected({ kind: "device", item })}
                            className="flex flex-1 items-start gap-3 text-left"
                          >
                            <Package className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="font-medium text-sm">{item.name}</p>
                                {item.recordKind === "BATCH" && item.batchNo && (
                                  <Badge variant="outline" className="font-mono text-[10px] border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300">
                                    Batch: {item.batchNo}
                                  </Badge>
                                )}
                                {item.type && (
                                  <Badge variant="secondary" className="text-[10px]">
                                    {item.type}
                                  </Badge>
                                )}
                              </div>
                              <p className="text-xs font-mono text-muted-foreground">
                                {item.serialNumber ? `SNO: ${item.serialNumber}` : (item.model || "No serial number")}
                                {item.ponSerialNumber ? ` • PON: ${item.ponSerialNumber}` : ""}
                                {item.macAddress ? ` • MAC: ${item.macAddress}` : ""}
                              </p>
                              {item.custodyNote && (
                                <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 rounded px-2 py-1">
                                  {item.custodyNote}
                                </p>
                              )}
                            </div>
                          </button>
                          <div className="flex flex-col items-end gap-2 shrink-0">
                            <Badge variant="outline" className="text-[10px]">
                              {item.status || `x${item.qty || 1}`}
                            </Badge>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 px-2.5 text-xs gap-1.5 border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/40"
                              onClick={() => {
                                setReturnTarget(item)
                                setReturnNote("")
                              }}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Return to {destName}
                            </Button>
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </CardContainer>
            <CardContainer title="Assigned Consumables" description={`${bulk.length} assignment(s)`}>
              <div className="space-y-3">
                {bulk.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No consumables assigned.</p>
                ) : (
                  bulk.map((item) => (
                    <button
                      type="button"
                      onClick={() => setSelected({ kind: "bulk", item })}
                      key={item.id}
                      className="flex w-full justify-between rounded-lg border p-3 text-left transition-colors hover:bg-muted/50"
                    >
                      <div>
                        <p className="font-medium">{item.bulkInventory?.name || "Inventory item"}</p>
                        <p className="text-xs text-muted-foreground">{item.status}</p>
                      </div>
                      <span className="font-semibold">
                        {item.quantity} {item.bulkInventory?.unit}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </CardContainer>
          </div>
        )}

        {/* Item Details Dialog */}
        <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Assigned Item Details</DialogTitle>
            </DialogHeader>
            {selected?.kind === "device" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <span className="text-muted-foreground">Name</span>
                  <span className="font-medium">{selected.item.name}</span>
                  <span className="text-muted-foreground">Type</span>
                  <span>{selected.item.type || "—"}</span>
                  {selected.item.batchNo && (
                    <>
                      <span className="text-muted-foreground">Batch No</span>
                      <span className="font-mono">{selected.item.batchNo}</span>
                    </>
                  )}
                  <span className="text-muted-foreground">Serial (SNO)</span>
                  <span className="font-mono">{selected.item.serialNumber || "—"}</span>
                  <span className="text-muted-foreground">PON Serial</span>
                  <span className="font-mono">{selected.item.ponSerialNumber || "—"}</span>
                  <span className="text-muted-foreground">MAC Address</span>
                  <span className="font-mono">{selected.item.macAddress || "—"}</span>
                  <span className="text-muted-foreground">Quantity</span>
                  <span>
                    {selected.item.qty || 1} {selected.item.unitSymbol || ""}
                  </span>
                  <span className="text-muted-foreground">Status</span>
                  <span>{selected.item.status || "Assigned"}</span>
                  <span className="text-muted-foreground">Return Destination</span>
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                    {selected.item.returnTargetBranch?.name || selected.item.branch?.name || "Head Office"}
                  </span>
                </div>
                {selected.item.custodyNote && (
                  <div className="rounded-md border bg-muted/40 p-2.5 text-xs text-muted-foreground">
                    <div className="font-semibold text-foreground mb-1">Custody / Return Log</div>
                    {selected.item.custodyNote}
                  </div>
                )}
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const target = selected.item
                      setSelected(null)
                      setReturnTarget(target)
                      setReturnNote("")
                    }}
                    className="gap-1.5"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Return to {selected.item.returnTargetBranch?.name || selected.item.branch?.name || "Head Office"}
                  </Button>
                </DialogFooter>
              </div>
            )}
            {selected?.kind === "bulk" && (
              <div className="grid grid-cols-2 gap-3 text-sm">
                <span className="text-muted-foreground">Item</span>
                <span className="font-medium">{selected.item.bulkInventory?.name || "Inventory item"}</span>
                <span className="text-muted-foreground">Quantity</span>
                <span>
                  {selected.item.quantity} {selected.item.bulkInventory?.unit}
                </span>
                <span className="text-muted-foreground">Status</span>
                <span>{selected.item.status}</span>
                <span className="text-muted-foreground">Assigned Date</span>
                <span>{selected.item.date ? new Date(selected.item.date).toLocaleString() : "—"}</span>
                <span className="text-muted-foreground">Remarks</span>
                <span>{selected.item.remarks || "—"}</span>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Return to Parent Branch / Sub-Branch Confirmation Dialog */}
        <Dialog
          open={Boolean(returnTarget)}
          onOpenChange={(open) => {
            if (!open && !returning) {
              setReturnTarget(null)
              setReturnNote("")
            }
          }}
        >
          <DialogContent className="sm:max-w-[460px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-amber-600" />
                Return Device to Branch Stock
              </DialogTitle>
              <DialogDescription>
                This device will be returned directly to{" "}
                <span className="font-semibold text-foreground">
                  {returnTarget?.returnTargetBranch?.name || returnTarget?.branch?.name || "Head Office"}
                </span>
                . Devices in your custody cannot be transferred to other staff users directly.
              </DialogDescription>
            </DialogHeader>
            {returnTarget && (
              <div className="space-y-4 py-1">
                <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1">
                  <div className="font-semibold text-sm text-foreground">{returnTarget.name}</div>
                  {returnTarget.batchNo && (
                    <div className="font-mono text-muted-foreground">Batch: {returnTarget.batchNo}</div>
                  )}
                  {returnTarget.serialNumber && (
                    <div className="font-mono text-muted-foreground">SNO: {returnTarget.serialNumber}</div>
                  )}
                  {returnTarget.ponSerialNumber && (
                    <div className="font-mono text-muted-foreground">PON: {returnTarget.ponSerialNumber}</div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="return-branch-note" className="text-xs font-semibold">
                    Return Remarks (Optional)
                  </Label>
                  <Textarea
                    id="return-branch-note"
                    value={returnNote}
                    onChange={(e) => setReturnNote(e.target.value)}
                    placeholder="e.g., Handed over to branch storekeeper in working condition..."
                    rows={2}
                    className="text-xs"
                  />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setReturnTarget(null)} disabled={returning}>
                Cancel
              </Button>
              <Button onClick={handleConfirmReturnToBranch} disabled={returning} className="gap-1.5">
                {returning ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                Confirm Return
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  )
}
