"use client"

import React, { useCallback, useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { apiRequest } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import { toast } from "react-hot-toast"
import {
  AlertTriangle,
  ArrowRightLeft,
  Building2,
  CheckCircle2,
  History,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  UserCheck,
} from "lucide-react"

interface BatchRow {
  id: number
  accountingBatchId: number
  accountingItemId: string
  itemName?: string | null
  batchNo?: string | null
  serialNumber?: string | null
  ponSerialNumber?: string | null
  rawAttributesJson?: string | null
  stockQty: number
  status: string
  hasPonSerial?: boolean
  ponMissingNotice?: string | null
  branchId?: number | null
  userId?: number | null
  customerId?: number | null
  branch?: { id: number; name: string } | null
  user?: { id: number; name?: string | null; email?: string | null } | null
  customer?: { id: number; customerUniqueId?: string | null } | null
}

function parseBatchAttributes(raw?: string | null): Array<{ attribute: string; value: string }> {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((entry: any) => ({
        attribute: String(entry?.Attribute ?? entry?.attribute ?? entry?.Name ?? entry?.name ?? "").trim(),
        value: String(entry?.Value ?? entry?.value ?? "").trim(),
      }))
      .filter((e) => e.attribute || e.value)
  } catch {
    return []
  }
}

interface ItemBatchesDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: {
    id: number
    name?: string | null
    type?: string | null
    itemCode?: string | null
    itemGroup?: string | null
    accountingItemId?: string | null
  } | null
  branches?: Array<{ id: number; name: string }>
  users?: Array<{ id: number; name?: string | null; email?: string | null; customerId?: number | null; role?: any }>
  onBatchUpdated?: () => void
}

export function ItemBatchesDialog({
  open,
  onOpenChange,
  item,
  branches = [],
  users = [],
  onBatchUpdated,
}: ItemBatchesDialogProps) {
  const { user, hasPermission } = useAuth()
  const roleLower = String(typeof user?.role === "string" ? user.role : (user?.role as any)?.name || "").trim().toLowerCase()
  const isGlobalAdminOrSupport =
    Boolean((user as any)?.isPlatformSuperAdmin) ||
    ["administrator", "admin", "isp_admin", "isp admin", "super_admin", "super admin", "superadmin"].includes(roleLower) ||
    (!user?.branchId && (roleLower.startsWith("global") || roleLower.includes("support"))) ||
    hasPermission("inventory_return_to_stock")

  const staffUsers = React.useMemo(
    () =>
      (users || []).filter((u) => {
        if (u.customerId !== null && u.customerId !== undefined) return false
        const r = String(typeof u.role === "string" ? u.role : u.role?.name || "").trim().toLowerCase()
        return r !== "customer"
      }),
    [users]
  )

  const [batches, setBatches] = useState<BatchRow[]>([])
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState("")
  const [syncWarning, setSyncWarning] = useState<string | null>(null)
  const [assigningBatch, setAssigningBatch] = useState<BatchRow | null>(null)
  const [assignBranchId, setAssignBranchId] = useState<string>("none")
  const [assignUserId, setAssignUserId] = useState<string>("none")
  const [reassignReceivedByUserId, setReassignReceivedByUserId] = useState<string>("")
  const [reassignNote, setReassignNote] = useState<string>("")
  const [savingAssign, setSavingAssign] = useState(false)

  // Return batch state (compulsory receivedByUserId)
  const [returningBatch, setReturningBatch] = useState<BatchRow | null>(null)
  const [returnReceivedByUserId, setReturnReceivedByUserId] = useState<string>("")
  const [returnMode, setReturnMode] = useState<"USER_CUSTODY" | "BRANCH_STOCK" | "HEAD_OFFICE">("USER_CUSTODY")
  const [returnTargetBranchId, setReturnTargetBranchId] = useState<string>("none")
  const [returnNote, setReturnNote] = useState<string>("")
  const [savingReturn, setSavingReturn] = useState(false)

  // Per-batch history state
  const [historyBatch, setHistoryBatch] = useState<BatchRow | null>(null)
  const [batchLogs, setBatchLogs] = useState<any[]>([])
  const [loadingBatchLogs, setLoadingBatchLogs] = useState(false)

  const handleOpenBatchHistory = async (batch: BatchRow) => {
    setHistoryBatch(batch)
    setBatchLogs([])
    setLoadingBatchLogs(true)
    try {
      const res: any = await apiRequest(`/inventory/batches/${batch.id}/logs`)
      setBatchLogs(Array.isArray(res?.logs) ? res.logs : [])
    } catch (err: any) {
      toast.error(err?.message || "Failed to load batch history")
    } finally {
      setLoadingBatchLogs(false)
    }
  }
  const [allowLocalBatchCreation, setAllowLocalBatchCreation] = useState(false)
  const [showAddBatchForm, setShowAddBatchForm] = useState(false)
  const [savingNewBatch, setSavingNewBatch] = useState(false)
  const [newBatchNo, setNewBatchNo] = useState("")
  const [newBatchSno, setNewBatchSno] = useState("")
  const [newBatchPon, setNewBatchPon] = useState("")
  const [newBatchQty, setNewBatchQty] = useState("1")
  const [newAttrKey, setNewAttrKey] = useState("")
  const [newAttrVal, setNewAttrVal] = useState("")

  const fetchBatches = useCallback(
    async (forceRefresh = false) => {
      if (!item?.id) return
      if (forceRefresh) setRefreshing(true)
      else setLoading(true)
      setSyncWarning(null)
      try {
        const qs = new URLSearchParams()
        if (forceRefresh) qs.set("refresh", "true")
        if (search.trim()) qs.set("search", search.trim())
        const res = await apiRequest<{
          success: boolean
          data: BatchRow[]
          syncWarning?: string | null
        }>(`/inventory/${item.id}/batches?${qs.toString()}`)
        setBatches(Array.isArray(res?.data) ? res.data : [])
        if (res?.syncWarning) setSyncWarning(res.syncWarning)
        if (forceRefresh) {
          toast.success(`Synced ${Array.isArray(res?.data) ? res.data.length : 0} batch record(s) from Accounting Service`)
          onBatchUpdated?.()
        }
      } catch (err: any) {
        toast.error(err?.message || "Failed to load item batches")
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [item?.id, search, onBatchUpdated]
  )

  useEffect(() => {
    if (open && item?.id) {
      fetchBatches(false)
      apiRequest<any>("/settings", { suppressToast: true })
        .then((cfg) => {
          setAllowLocalBatchCreation(String(cfg?.allowLocalInventoryItemCreation || "false").toLowerCase() === "true")
        })
        .catch(() => setAllowLocalBatchCreation(false))
    } else if (!open) {
      setSearch("")
      setAssigningBatch(null)
      setReassignReceivedByUserId("")
      setReassignNote("")
      setReturningBatch(null)
      setReturnReceivedByUserId("")
      setReturnMode("USER_CUSTODY")
      setReturnTargetBranchId("none")
      setReturnNote("")
      setHistoryBatch(null)
      setBatchLogs([])
      setShowAddBatchForm(false)
      setNewBatchNo("")
      setNewBatchSno("")
      setNewBatchPon("")
      setNewBatchQty("1")
      setNewAttrKey("")
      setNewAttrVal("")
    }
  }, [open, item?.id, fetchBatches])

  const handleAddLocalBatch = async () => {
    if (!item?.id) return
    if (!newBatchNo.trim()) {
      toast.error(isOntOrRouter ? "BatchNo (MAC) is required" : "Batch No is required")
      return
    }
    setSavingNewBatch(true)
    try {
      const payload: any = {
        batchNo: newBatchNo.trim(),
        stockQty: Math.max(1, Number(newBatchQty) || 1),
      }
      if (isOntOrRouter) {
        if (newBatchSno.trim()) payload.serialNumber = newBatchSno.trim()
        if (newBatchPon.trim()) payload.ponSerialNumber = newBatchPon.trim()
      } else if (newAttrKey.trim() || newAttrVal.trim()) {
        payload.attributes = [{ attribute: newAttrKey.trim(), value: newAttrVal.trim() }]
      }
      await apiRequest(`/inventory/${item.id}/batches`, {
        method: "POST",
        body: JSON.stringify(payload),
      })
      toast.success("Batch added successfully")
      setNewBatchNo("")
      setNewBatchSno("")
      setNewBatchPon("")
      setNewBatchQty("1")
      setNewAttrKey("")
      setNewAttrVal("")
      setShowAddBatchForm(false)
      await fetchBatches(false)
      onBatchUpdated?.()
    } catch (err: any) {
      toast.error(err?.message || "Failed to add batch")
    } finally {
      setSavingNewBatch(false)
    }
  }

  const handleSaveAssign = async () => {
    if (!assigningBatch) return
    const isCustomerReassign = Boolean(assigningBatch.customerId || assigningBatch.status === "ASSIGNED_TO_CUSTOMER")
    if (isCustomerReassign && !reassignReceivedByUserId) {
      toast.error("Please select the staff user who physically received this device from the customer.")
      return
    }
    setSavingAssign(true)
    try {
      await apiRequest(`/inventory/batches/${assigningBatch.id}/assign`, {
        method: "PUT",
        body: JSON.stringify({
          branchId: assignBranchId === "none" ? null : Number(assignBranchId),
          userId: assignUserId === "none" ? null : Number(assignUserId),
          ...(isCustomerReassign ? { reassign: true, receivedByUserId: Number(reassignReceivedByUserId) } : {}),
          ...(reassignNote.trim() ? { note: reassignNote.trim() } : {}),
        }),
      })
      toast.success(`Batch #${assigningBatch.accountingBatchId} ${isCustomerReassign ? "reassigned" : "assignment updated"}`)
      setAssigningBatch(null)
      setReassignReceivedByUserId("")
      setReassignNote("")
      await fetchBatches(false)
      onBatchUpdated?.()
    } catch (err: any) {
      toast.error(err?.message || "Failed to assign batch")
    } finally {
      setSavingAssign(false)
    }
  }

  const handleSaveReturn = async () => {
    if (!returningBatch) return
    if (!returnReceivedByUserId) {
      toast.error("Please select the staff user who physically received this device.")
      return
    }
    setSavingReturn(true)
    try {
      const res: any = await apiRequest(`/inventory/batches/${returningBatch.id}/return`, {
        method: "POST",
        body: JSON.stringify({
          receivedByUserId: Number(returnReceivedByUserId),
          returnMode,
          targetBranchId: returnMode === "BRANCH_STOCK" && returnTargetBranchId !== "none" ? Number(returnTargetBranchId) : null,
          note: returnNote.trim() || undefined,
        }),
      })
      toast.success(res?.message || `Batch #${returningBatch.accountingBatchId} returned successfully`)
      setReturningBatch(null)
      setReturnReceivedByUserId("")
      setReturnNote("")
      await fetchBatches(false)
      onBatchUpdated?.()
    } catch (err: any) {
      toast.error(err?.message || "Failed to return batch")
    } finally {
      setSavingReturn(false)
    }
  }

  const isOntOrRouter = ["ONT", "ROUTE", "ROUTER"].includes(String(item?.type || "").trim().toUpperCase())
  const missingPonCount = isOntOrRouter ? batches.filter((b) => !b.hasPonSerial).length : 0
  const availableCount = batches.filter((b) => !b.customerId && Number(b.stockQty || 0) > 0).length
  const colSpanCount = isOntOrRouter ? 7 : 6

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[88vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-primary" />
            <span>Item Batch Details — {item?.name || "Inventory Item"}</span>
            {item?.accountingItemId && (
              <Badge variant="outline" className="font-mono text-xs">
                Item ID: {item.accountingItemId}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {isOntOrRouter
              ? "View BatchNo (MAC), SNO, PON SNO, and Stock Qty synced from Accounting Service."
              : "View Batch No, Batch Attributes, and Stock Qty synced from Accounting Service."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center justify-between gap-2 py-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isOntOrRouter ? "Search by BatchNo (MAC), SNO, or PON SNO..." : "Search by Batch No or Batch Attributes..."}
              className="pl-8 h-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-xs">
              Total: {batches.length}
            </Badge>
            <Badge variant="outline" className="text-xs border-emerald-300 text-emerald-700 dark:text-emerald-300">
              Available: {availableCount}
            </Badge>
            {isOntOrRouter && missingPonCount > 0 && (
              <Badge variant="outline" className="text-xs border-amber-300 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                Missing PON SNO: {missingPonCount}
              </Badge>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => fetchBatches(true)}
              disabled={refreshing || !item?.accountingItemId}
            >
              {refreshing ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              )}
              Sync Batches
            </Button>
            {allowLocalBatchCreation && (
              <Button
                size="sm"
                onClick={() => setShowAddBatchForm((v) => !v)}
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                Add Batch
              </Button>
            )}
          </div>
        </div>

        {allowLocalBatchCreation && showAddBatchForm && (
          <div className="rounded-lg border border-emerald-300/70 bg-emerald-50/40 dark:border-emerald-800/60 dark:bg-emerald-950/20 p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Add Local Batch Unit for {item?.name}</span>
              <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setShowAddBatchForm(false)}>
                Cancel
              </Button>
            </div>
            <div className={`grid grid-cols-1 gap-2.5 ${isOntOrRouter ? "sm:grid-cols-4" : "sm:grid-cols-4"}`}>
              <Input
                value={newBatchNo}
                onChange={(e) => setNewBatchNo(e.target.value)}
                placeholder={isOntOrRouter ? "BatchNo / MAC *" : "Batch No *"}
                className="h-8 text-xs font-mono"
              />
              {isOntOrRouter ? (
                <>
                  <Input
                    value={newBatchSno}
                    onChange={(e) => setNewBatchSno(e.target.value)}
                    placeholder="SNO (Serial)"
                    className="h-8 text-xs font-mono"
                  />
                  <Input
                    value={newBatchPon}
                    onChange={(e) => setNewBatchPon(e.target.value)}
                    placeholder="PON SNO"
                    className="h-8 text-xs font-mono"
                  />
                </>
              ) : (
                <>
                  <Input
                    value={newAttrKey}
                    onChange={(e) => setNewAttrKey(e.target.value)}
                    placeholder="Attribute (optional)"
                    className="h-8 text-xs"
                  />
                  <Input
                    value={newAttrVal}
                    onChange={(e) => setNewAttrVal(e.target.value)}
                    placeholder="Attribute Value (optional)"
                    className="h-8 text-xs"
                  />
                </>
              )}
              <div className="flex items-center gap-1.5">
                <Input
                  type="number"
                  min="1"
                  value={newBatchQty}
                  onChange={(e) => setNewBatchQty(e.target.value)}
                  placeholder="Qty"
                  className="h-8 w-20 text-xs font-mono text-right"
                />
                <Button size="sm" className="h-8 text-xs flex-1" disabled={savingNewBatch} onClick={handleAddLocalBatch}>
                  {savingNewBatch ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-1 h-3.5 w-3.5" />}
                  Save
                </Button>
              </div>
            </div>
          </div>
        )}

        {syncWarning && (
          <div className="rounded-md border border-amber-300 bg-amber-50/70 px-3 py-2 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            {syncWarning}
          </div>
        )}

        {returningBatch && (
          <div className="rounded-lg border border-amber-300/80 bg-amber-50/50 dark:border-amber-800/70 dark:bg-amber-950/20 p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-amber-900 dark:text-amber-200">
                <RotateCcw className="h-3.5 w-3.5" />
                Return Batch #{returningBatch.accountingBatchId} ({returningBatch.batchNo || returningBatch.serialNumber || "Unit"})
                {returningBatch.customer?.customerUniqueId ? ` from ${returningBatch.customer.customerUniqueId}` : ""}
              </span>
              <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setReturningBatch(null)}>
                Cancel
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <Select value={returnReceivedByUserId} onValueChange={setReturnReceivedByUserId}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Physically Received By (Staff) *" />
                </SelectTrigger>
                <SelectContent>
                  {staffUsers.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>
                      {u.name || u.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={returnMode} onValueChange={(v) => setReturnMode(v as any)}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Return Custody Mode" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USER_CUSTODY">Assign to Receiver (My Assigned)</SelectItem>
                  <SelectItem value="BRANCH_STOCK">Direct to Branch Stock</SelectItem>
                  <SelectItem value="HEAD_OFFICE">Direct to Head Office Stock</SelectItem>
                </SelectContent>
              </Select>

              {returnMode === "BRANCH_STOCK" ? (
                <Select value={returnTargetBranchId} onValueChange={setReturnTargetBranchId}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Target Branch" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Receiver&apos;s Branch / Head Office</SelectItem>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  value={returnNote}
                  onChange={(e) => setReturnNote(e.target.value)}
                  placeholder="Return remarks (optional)"
                  className="h-8 text-xs"
                />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {returnMode === "BRANCH_STOCK" ? (
                <Input
                  value={returnNote}
                  onChange={(e) => setReturnNote(e.target.value)}
                  placeholder="Return remarks (optional)"
                  className="h-8 text-xs flex-1 min-w-[200px]"
                />
              ) : (
                <span className="text-[11px] text-muted-foreground">
                  Logs both who performed this return and who physically received the device.
                </span>
              )}
              <Button
                size="sm"
                className="h-8 text-xs bg-amber-600 hover:bg-amber-700 text-white"
                disabled={savingReturn || !returnReceivedByUserId}
                onClick={handleSaveReturn}
              >
                {savingReturn ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="mr-1.5 h-3.5 w-3.5" />}
                Confirm Return
              </Button>
            </div>
          </div>
        )}

        {assigningBatch && (
          <div className="rounded-lg border bg-muted/30 p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>
                {assigningBatch.customerId ? "Reassign" : "Assign"} Batch #{assigningBatch.accountingBatchId} ({assigningBatch.batchNo || assigningBatch.serialNumber || "Unit"})
                {assigningBatch.customer?.customerUniqueId ? ` — Currently on ${assigningBatch.customer.customerUniqueId}` : ""}
              </span>
              <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setAssigningBatch(null)}>
                Cancel
              </Button>
            </div>
            {Boolean(assigningBatch.customerId || assigningBatch.status === "ASSIGNED_TO_CUSTOMER") && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Select value={reassignReceivedByUserId} onValueChange={setReassignReceivedByUserId}>
                  <SelectTrigger className="h-8 text-xs border-amber-400">
                    <SelectValue placeholder="Physically Received From Customer By (Staff) *" />
                  </SelectTrigger>
                  <SelectContent>
                    {staffUsers.map((u) => (
                      <SelectItem key={u.id} value={String(u.id)}>
                        {u.name || u.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  value={reassignNote}
                  onChange={(e) => setReassignNote(e.target.value)}
                  placeholder="Reassignment remarks (optional)"
                  className="h-8 text-xs"
                />
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <Select value={assignBranchId} onValueChange={setAssignBranchId}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Assign to Branch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Head Office / Unassigned</SelectItem>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={assignUserId} onValueChange={setAssignUserId}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Assign to Staff User" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Specific User</SelectItem>
                  {staffUsers.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>
                      {u.name || u.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button
                size="sm"
                className="h-8 text-xs"
                disabled={savingAssign || (Boolean(assigningBatch.customerId) && !reassignReceivedByUserId)}
                onClick={handleSaveAssign}
              >
                {savingAssign ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <UserCheck className="mr-1.5 h-3.5 w-3.5" />}
                {assigningBatch.customerId ? "Confirm Reassign" : "Save Assignment"}
              </Button>
            </div>
          </div>
        )}

        {historyBatch && (
          <div className="rounded-lg border bg-muted/20 p-3 space-y-2.5 max-h-60 overflow-y-auto">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5">
                <History className="h-3.5 w-3.5 text-primary" />
                History for Batch #{historyBatch.accountingBatchId} ({historyBatch.batchNo || historyBatch.serialNumber || "Unit"})
              </span>
              <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setHistoryBatch(null)}>
                Close
              </Button>
            </div>
            {loadingBatchLogs ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading history...
              </div>
            ) : batchLogs.length === 0 ? (
              <div className="text-xs text-muted-foreground py-2">No history logs recorded for this batch unit yet.</div>
            ) : (
              <div className="space-y-2">
                {batchLogs.map((log: any) => (
                  <div key={log.id} className="rounded border bg-background p-2 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold capitalize">{String(log.toStatus || "").replace(/_/g, " ").toLowerCase()}</span>
                      <span className="text-[10px] text-muted-foreground">{new Date(log.createdAt).toLocaleString()}</span>
                    </div>
                    {(log.actionByUser || log.toUser || log.toBranch) && (
                      <div className="flex flex-wrap gap-1">
                        {log.actionByUser && (
                          <Badge variant="outline" className="text-[10px] font-normal">
                            Action By: {log.actionByUser.name || log.actionByUser.email}
                          </Badge>
                        )}
                        {log.toUser && (
                          <Badge variant="secondary" className="text-[10px] font-normal bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                            Received / Assigned To: {log.toUser.name || log.toUser.email}
                          </Badge>
                        )}
                        {log.toBranch && (
                          <Badge variant="secondary" className="text-[10px] font-normal">
                            Branch: {log.toBranch.name}
                          </Badge>
                        )}
                      </div>
                    )}
                    <div className="text-muted-foreground break-words">{log.note || "No notes."}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex-1 overflow-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[90px]">Batch ID</TableHead>
                <TableHead>{isOntOrRouter ? "BatchNo (MAC)" : "Batch No"}</TableHead>
                {isOntOrRouter ? (
                  <>
                    <TableHead>SNO (Serial)</TableHead>
                    <TableHead>PON SNO</TableHead>
                  </>
                ) : (
                  <TableHead>Batch Attributes</TableHead>
                )}
                <TableHead className="w-[75px] text-right">Qty</TableHead>
                <TableHead>Status / Location</TableHead>
                <TableHead className="w-[160px] text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={colSpanCount} className="h-32 text-center">
                    <div className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading item batches...
                    </div>
                  </TableCell>
                </TableRow>
              ) : batches.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={colSpanCount} className="h-32 text-center text-sm text-muted-foreground">
                    {item?.accountingItemId
                      ? "No batches found for this item in Accounting Service."
                      : "This item does not have an Accounting Item ID. Sync Accounting Items first."}
                  </TableCell>
                </TableRow>
              ) : (
                batches.map((b) => {
                  const attrs = parseBatchAttributes(b.rawAttributesJson)
                  return (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      #{b.accountingBatchId}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{b.batchNo || "—"}</TableCell>
                    {isOntOrRouter ? (
                      <>
                        <TableCell className="font-mono text-xs">{b.serialNumber || "—"}</TableCell>
                        <TableCell className="font-mono text-xs">
                          {b.ponSerialNumber ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {b.ponSerialNumber}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Missing
                            </span>
                          )}
                        </TableCell>
                      </>
                    ) : (
                      <TableCell className="text-xs">
                        {attrs.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {attrs.map((a, idx) => (
                              <Badge key={idx} variant="secondary" className="font-mono text-[11px] font-normal">
                                {a.attribute ? `${a.attribute}: ` : ""}{a.value || "—"}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    )}
                    <TableCell className="text-right font-mono text-xs">{b.stockQty}</TableCell>
                    <TableCell className="text-xs">
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge variant="outline" className="text-[10px]">
                          {b.status}
                        </Badge>
                        {b.branch?.name && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground">
                            <Building2 className="h-3 w-3" /> {b.branch.name}
                          </span>
                        )}
                        {b.user?.name && (
                          <span className="text-[11px] text-muted-foreground">
                            • {b.user.name}
                          </span>
                        )}
                        {b.customer?.customerUniqueId && (
                          <span className="text-[11px] font-medium text-primary">
                            • {b.customer.customerUniqueId}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0"
                          title="View Batch History"
                          onClick={() => handleOpenBatchHistory(b)}
                        >
                          <History className="h-3.5 w-3.5" />
                        </Button>
                        {!b.customerId ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs"
                              onClick={() => {
                                setReturningBatch(null)
                                setAssigningBatch(b)
                                setAssignBranchId(b.branchId ? String(b.branchId) : "none")
                                setAssignUserId(b.userId ? String(b.userId) : "none")
                                setReassignReceivedByUserId("")
                                setReassignNote("")
                              }}
                            >
                              Assign
                            </Button>
                            {isGlobalAdminOrSupport && (b.userId || b.branchId) && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
                                onClick={() => {
                                  setAssigningBatch(null)
                                  setReturningBatch(b)
                                  setReturnReceivedByUserId("")
                                  setReturnMode("HEAD_OFFICE")
                                  setReturnTargetBranchId("none")
                                  setReturnNote("")
                                }}
                              >
                                <RotateCcw className="h-3 w-3 mr-1" />
                                Return
                              </Button>
                            )}
                          </>
                        ) : isGlobalAdminOrSupport ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
                              onClick={() => {
                                setAssigningBatch(null)
                                setReturningBatch(b)
                                setReturnReceivedByUserId("")
                                setReturnMode("USER_CUSTODY")
                                setReturnTargetBranchId(b.branchId ? String(b.branchId) : "none")
                                setReturnNote("")
                              }}
                            >
                              <RotateCcw className="h-3 w-3 mr-1" />
                              Return
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs"
                              onClick={() => {
                                setReturningBatch(null)
                                setAssigningBatch(b)
                                setAssignBranchId(b.branchId ? String(b.branchId) : "none")
                                setAssignUserId("none")
                                setReassignReceivedByUserId("")
                                setReassignNote("")
                              }}
                            >
                              <ArrowRightLeft className="h-3 w-3 mr-1" />
                              Reassign
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  )
}
