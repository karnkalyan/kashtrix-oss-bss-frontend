"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import toast from "react-hot-toast"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { apiRequest } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { SearchableSelect } from "@/components/ui/searchable-select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  BranchItem,
  DualDateInput,
  FinTagSelection,
  FinTagSelector,
} from "@/components/inventory/stock-flow-shared"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from "lucide-react"

interface CatalogItem {
  inventoryItemId: number
  name: string
  type: string
  itemGroup: string
  itemCode?: string | null
  unit: string
  unitSymbol: string
  salesRate: number
  purchaseRate: number
  totalStockQty: number
  sourceStockQty: number
}

interface RequisitionLineDraft {
  key: string
  inventoryItemId: number | null
  itemName: string
  itemCode?: string | null
  itemGroup?: string | null
  unit: string
  unitSymbol: string
  narration: string
  inStockQty: number
  requestedQty: number
  requiredByAd: string
  requiredByBs: string
  urgency: "" | "Urgent" | "High" | "Standard"
}

const makeEmptyLine = (): RequisitionLineDraft => ({
  key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  inventoryItemId: null,
  itemName: "",
  itemCode: null,
  itemGroup: null,
  unit: "",
  unitSymbol: "",
  narration: "",
  inStockQty: 0,
  requestedQty: 0,
  requiredByAd: "",
  requiredByBs: "",
  urgency: "",
})

export default function StockRequisitionsPage() {
  const router = useRouter()
  const { user } = useAuth()

  const [mode, setMode] = useState<"list" | "form">("list")
  const [editingId, setEditingId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Context metadata
  const [branches, setBranches] = useState<BranchItem[]>([])
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([])
  const [companyInfo, setCompanyInfo] = useState<any>(null)
  const [canChooseFrom, setCanChooseFrom] = useState(false)
  const [defaultFrom, setDefaultFrom] = useState<FinTagSelection>({
    entityType: "HEAD_OFFICE",
    orgId: null,
    branchId: null,
  })
  const [todayAd, setTodayAd] = useState("")
  const [todayBs, setTodayBs] = useState("")
  const [nextReqNo, setNextReqNo] = useState("SR-00001-83/84")

  // List state
  const [requisitions, setRequisitions] = useState<any[]>([])
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [typeFilter, setTypeFilter] = useState("ALL")
  const [periodFilter, setPeriodFilter] = useState("THIS_YEAR")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)

  // Form state
  const [reqNo, setReqNo] = useState("")
  const [requestType, setRequestType] = useState<"STOCK" | "BALANCE_TOPUP" | "MIXED">("STOCK")
  const [dateAd, setDateAd] = useState("")
  const [dateBs, setDateBs] = useState("")
  const [fromTag, setFromTag] = useState<FinTagSelection | null>(null)
  const [toTag, setToTag] = useState<FinTagSelection>({
    entityType: "GLOBAL_ADMIN",
    orgId: null,
    branchId: null,
  })
  const [lines, setLines] = useState<RequisitionLineDraft[]>([makeEmptyLine()])
  const [remarks, setRemarks] = useState("")
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER")
  const [referenceNumber, setReferenceNumber] = useState("")
  const [balanceAmount, setBalanceAmount] = useState("")
  const [balanceUrgency, setBalanceUrgency] = useState<"Urgent" | "High" | "Standard">("Standard")
  const [balanceReqAd, setBalanceReqAd] = useState("")
  const [balanceReqBs, setBalanceReqBs] = useState("")
  const [autoCreditWallet, setAutoCreditWallet] = useState(true)

  // Approval dialog state
  const [actionDialog, setActionDialog] = useState<{
    open: boolean
    item: any | null
    action: "APPROVED" | "REJECTED" | null
  }>({ open: false, item: null, action: null })
  const [actionReason, setActionReason] = useState("")
  const [actionAutoCredit, setActionAutoCredit] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)

  const isGlobalReviewer = useMemo(() => {
    const roleStr = typeof user?.role === "string" ? user.role : (user?.role?.name || "")
    const r = roleStr.trim().toLowerCase()
    if (!r || r.includes("branch")) return false
    return (
      r === "administrator" ||
      r === "admin" ||
      r === "isp_admin" ||
      r === "isp admin" ||
      r === "super admin" ||
      r === "superadmin" ||
      r === "super_admin" ||
      r.includes("global")
    )
  }, [user])

  const loadContext = useCallback(async (sourceBranchId?: number | null) => {
    const qs = sourceBranchId ? `?sourceBranchId=${sourceBranchId}` : ""
    const ctx = await apiRequest<any>(`/inventory/stock-flow/context${qs}`)
    setBranches(Array.isArray(ctx?.branches) ? ctx.branches : [])
    setCatalogItems(Array.isArray(ctx?.catalogItems) ? ctx.catalogItems : [])
    setCompanyInfo(ctx?.companyInfo || null)
    setCanChooseFrom(Boolean(ctx?.canChooseFrom))
    if (ctx?.defaultFrom) setDefaultFrom(ctx.defaultFrom)
    setTodayAd(ctx?.todayAd || "")
    setTodayBs(ctx?.todayBs || "")
    setNextReqNo(ctx?.nextRequisitionNo || "SR-00001-83/84")
    return ctx
  }, [])

  const loadRequisitions = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (statusFilter !== "ALL") params.set("status", statusFilter)
      if (typeFilter !== "ALL") params.set("requestType", typeFilter)
      if (periodFilter !== "ALL") params.set("period", periodFilter)
      if (search.trim()) params.set("search", search.trim())
      const res = await apiRequest<any>(`/inventory/requisitions?${params.toString()}`)
      setRequisitions(Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []))
    } catch (e: any) {
      toast.error(e.message || "Failed to load stock requisitions")
    } finally {
      setLoading(false)
    }
  }, [statusFilter, typeFilter, periodFilter, search])

  useEffect(() => {
    loadContext().catch(() => {})
  }, [loadContext])

  useEffect(() => {
    loadRequisitions()
  }, [loadRequisitions])

  useEffect(() => {
    setCurrentPage(1)
  }, [search, statusFilter, typeFilter, periodFilter, pageSize])

  const openCreateForm = async () => {
    try {
      const ctx = await loadContext(null)
      setEditingId(null)
      setReqNo(ctx?.nextRequisitionNo || nextReqNo)
      setRequestType("STOCK")
      setDateAd(ctx?.todayAd || todayAd)
      setDateBs(ctx?.todayBs || todayBs)
      setFromTag(ctx?.defaultFrom || defaultFrom)
      setToTag({ entityType: "GLOBAL_ADMIN", orgId: null, branchId: null })
      setLines([makeEmptyLine()])
      setRemarks("")
      setPaymentMethod("BANK_TRANSFER")
      setReferenceNumber("")
      setBalanceAmount("")
      setBalanceUrgency("Standard")
      setBalanceReqAd("")
      setBalanceReqBs("")
      setAutoCreditWallet(true)
      setMode("form")
    } catch (e: any) {
      toast.error(e.message || "Failed to initialize requisition form")
    }
  }

  const openEditForm = async (row: any) => {
    if (row.isLegacy) {
      toast.error("Legacy request items cannot be edited here — please create a new requisition.")
      return
    }
    try {
      await loadContext(row.toBranchId || null)
      setEditingId(Number(row.id))
      setReqNo(row.requisitionNo)
      const normalizedType = row.requestType === "BALANCE_TOPUP"
        ? "BALANCE_TOPUP"
        : (row.requestType === "MIXED" ? "MIXED" : "STOCK")
      setRequestType(normalizedType)
      setDateAd(row.dateAd || todayAd)
      setDateBs(row.dateBs || todayBs)
      setFromTag({
        entityType: row.from?.entityType || "BRANCH",
        orgId: row.fromOrgId ? Number(row.fromOrgId) : null,
        branchId: row.fromBranchId ? Number(row.fromBranchId) : null,
      })
      setToTag({
        entityType: row.to?.entityType || "GLOBAL_ADMIN",
        orgId: row.toOrgId ? Number(row.toOrgId) : null,
        branchId: row.toBranchId ? Number(row.toBranchId) : null,
      })
      setRemarks(row.remarks || "")
      const rawItems = Array.isArray(row.items) ? row.items : []
      const balItem = rawItems.find((it: any) => it.itemCode === "BAL-TOPUP" || it.itemGroup === "Balance Top Up")
      const stockOnlyItems = rawItems.filter((it: any) => it.itemCode !== "BAL-TOPUP" && it.itemGroup !== "Balance Top Up")

      if (balItem || normalizedType === "BALANCE_TOPUP") {
        setBalanceAmount(String(balItem?.requestedQty || ""))
        setPaymentMethod(row.paymentMethod || "BANK_TRANSFER")
        setReferenceNumber(row.referenceNumber || "")
        setBalanceReqAd(balItem?.requiredByAd || "")
        setBalanceReqBs(balItem?.requiredByBs || "")
        setBalanceUrgency(balItem?.urgency || "Standard")
        setAutoCreditWallet(row.autoCreditWallet !== false)
      } else {
        setBalanceAmount("")
      }

      if (stockOnlyItems.length > 0) {
        const mapped = stockOnlyItems.map((it: any) => ({
          key: `${it.id || Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          inventoryItemId: it.inventoryItemId ? Number(it.inventoryItemId) : null,
          itemName: it.itemName || "",
          itemCode: it.itemCode || null,
          itemGroup: it.itemGroup || null,
          unit: it.unit || "Pieces",
          unitSymbol: it.unitSymbol || it.unit || "Pcs",
          narration: it.narration || "",
          inStockQty: Number(it.currentStockQty ?? it.inStockQty ?? 0),
          requestedQty: Number(it.requestedQty || 0),
          requiredByAd: it.requiredByAd || "",
          requiredByBs: it.requiredByBs || "",
          urgency: (it.urgency as any) || "Standard",
        }))
        setLines([...mapped, makeEmptyLine()])
      } else {
        setLines([makeEmptyLine()])
      }
      setMode("form")
    } catch (e: any) {
      toast.error(e.message || "Failed to open requisition")
    }
  }

  const catalogOptions = useMemo(() => {
    return catalogItems.map((c) => ({
      value: String(c.inventoryItemId),
      label: c.name,
      description: [c.itemGroup, c.itemCode, `${c.totalStockQty} ${c.unitSymbol || c.unit}`]
        .filter(Boolean)
        .join(" • "),
    }))
  }, [catalogItems])

  const handleSelectItemOnRow = (rowIndex: number, invIdStr: string) => {
    const cat = catalogItems.find((c) => String(c.inventoryItemId) === invIdStr)
    if (!cat) return
    setLines((prev) =>
      prev.map((row, idx) =>
        idx === rowIndex
          ? {
              ...row,
              inventoryItemId: cat.inventoryItemId,
              itemName: cat.name,
              itemCode: cat.itemCode || null,
              itemGroup: cat.itemGroup || null,
              unit: cat.unit || "Pieces",
              unitSymbol: cat.unitSymbol || cat.unit || "Pcs",
              inStockQty: toTag.branchId ? cat.sourceStockQty : cat.totalStockQty,
            }
          : row
      )
    )
  }

  const handleUrgencyChange = (rowIndex: number, urgencyVal: "Urgent" | "High" | "Standard") => {
    setLines((prev) => {
      const next = prev.map((row, idx) => (idx === rowIndex ? { ...row, urgency: urgencyVal } : row))
      // Selecting Urgency on the last row automatically appends a new empty item line
      if (rowIndex === prev.length - 1 && urgencyVal) {
        next.push(makeEmptyLine())
      }
      return next
    })
  }

  const handleSubmitForm = async (saveAsDraft: boolean) => {
    if (!fromTag) {
      toast.error("From Organization / Branch is required")
      return
    }
    if (!saveAsDraft && !remarks.trim()) {
      toast.error("Remarks is required")
      return
    }

    let payload: any = {
      requisitionNo: editingId ? reqNo : undefined,
      requestType,
      dateAd,
      dateBs,
      fromEntityType: fromTag.entityType,
      fromOrgId: fromTag.orgId,
      fromBranchId: fromTag.branchId,
      toEntityType: toTag.entityType,
      toOrgId: toTag.orgId,
      toBranchId: toTag.branchId,
      remarks: remarks.trim(),
      saveAsDraft,
    }

    if (requestType === "BALANCE_TOPUP") {
      const amt = Number(balanceAmount)
      if (!amt || isNaN(amt) || amt <= 0) {
        toast.error("Enter a valid Balance Top Up amount")
        return
      }
      payload = {
        ...payload,
        paymentMethod,
        referenceNumber: referenceNumber.trim() || null,
        autoCreditWallet,
        items: [
          {
            itemName: "Balance Top Up",
            requestedQty: amt,
            requiredByAd: balanceReqAd || null,
            requiredByBs: balanceReqBs || null,
            urgency: balanceUrgency,
          },
        ],
      }
    } else {
      const validLines = lines.filter((l) => l.itemName.trim() || Number(l.requestedQty) > 0)
      if (!validLines.length && requestType === "STOCK") {
        toast.error("Please select at least one inventory item")
        return
      }
      for (const l of validLines) {
        if (!l.itemName.trim()) {
          toast.error("Each item row must have a selected item")
          return
        }
        if (Number(l.requestedQty) <= 0) {
          toast.error(`Enter a valid quantity for ${l.itemName}`)
          return
        }
      }
      if (requestType === "MIXED") {
        const amt = Number(balanceAmount)
        if (!amt || isNaN(amt) || amt <= 0) {
          toast.error("Enter a valid Balance Top Up amount (or switch to Inventory Items only)")
          return
        }
        if (!validLines.length) {
          toast.error("Add at least one inventory item (or switch to Balance Top Up only)")
          return
        }
        payload.balanceTopupAmount = amt
        payload.paymentMethod = paymentMethod
        payload.referenceNumber = referenceNumber.trim() || null
        payload.balanceRequiredByAd = balanceReqAd || null
        payload.balanceRequiredByBs = balanceReqBs || null
        payload.balanceUrgency = balanceUrgency
        payload.autoCreditWallet = autoCreditWallet
      }
      payload.items = validLines.map((l) => ({
        inventoryItemId: l.inventoryItemId,
        itemName: l.itemName,
        itemCode: l.itemCode,
        itemGroup: l.itemGroup,
        unit: l.unit || "Pieces",
        unitSymbol: l.unitSymbol || l.unit || "Pcs",
        narration: l.narration,
        inStockQty: l.inStockQty,
        requestedQty: Number(l.requestedQty),
        requiredByAd: l.requiredByAd || null,
        requiredByBs: l.requiredByBs || null,
        urgency: l.urgency || "Standard",
      }))
    }

    try {
      setSaving(true)
      if (editingId) {
        await apiRequest(`/inventory/requisitions/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        })
        toast.success(`Requisition ${reqNo} updated`)
      } else {
        const res = await apiRequest<any>("/inventory/requisitions", {
          method: "POST",
          body: JSON.stringify(payload),
        })
        toast.success(`Requisition ${res?.requisitionNo || ""} ${saveAsDraft ? "saved as draft" : "submitted"}`)
      }
      setMode("list")
      await loadRequisitions()
    } catch (e: any) {
      toast.error(e.message || "Failed to save requisition")
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteRequisition = async (row: any) => {
    if (row.isLegacy) {
      toast.error("Legacy request records cannot be deleted.")
      return
    }
    if (!confirm(`Delete requisition ${row.requisitionNo}?`)) return
    try {
      await apiRequest(`/inventory/requisitions/${row.id}`, { method: "DELETE" })
      toast.success("Requisition deleted")
      loadRequisitions()
    } catch (e: any) {
      toast.error(e.message || "Failed to delete requisition")
    }
  }

  const handleApproveReject = async () => {
    if (!actionDialog.item || !actionDialog.action) return
    try {
      setActionLoading(true)
      await apiRequest(`/inventory/requisitions/${actionDialog.item.id}/action`, {
        method: "POST",
        body: JSON.stringify({
          status: actionDialog.action,
          reason: actionReason.trim() || undefined,
          autoCreditWallet: actionAutoCredit,
        }),
      })
      toast.success(`Requisition ${actionDialog.action.toLowerCase()} successfully`)
      setActionDialog({ open: false, item: null, action: null })
      setActionReason("")
      loadRequisitions()
    } catch (e: any) {
      toast.error(e.message || "Failed to process action")
    } finally {
      setActionLoading(false)
    }
  }

  const handleExportCsv = () => {
    const headers = ["Requisition No", "Date AD", "Date BS", "Type", "Category / Items", "From", "To", "Status", "Remarks"]
    const csvRows = requisitions.map((r) => [
      r.requisitionNo,
      r.dateAd,
      r.dateBs,
      r.requestType,
      (r.items || []).map((i: any) => `${i.itemName} (InStock:${i.currentStockQty ?? 0}, Req:${i.requestedQty}, Issued:${i.issuedQty ?? 0} ${i.unitSymbol || ""})`).join("; "),
      (r.from?.tags || []).join(" / "),
      (r.to?.tags || []).join(" / "),
      r.status,
      r.remarks || "",
    ])
    const csv = [headers, ...csvRows]
      .map((line) => line.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `stock-requisitions-${todayAd || "export"}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const totalPages = Math.max(1, Math.ceil(requisitions.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return requisitions.slice(start, start + pageSize)
  }, [requisitions, safePage, pageSize])

  const getStatusBadge = (status: string) => {
    const s = String(status || "").toLowerCase()
    if (s === "approved" || s === "received" || s === "issued") {
      return <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300">{status}</Badge>
    }
    if (s === "partially issued") {
      return <Badge className="bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300">{status}</Badge>
    }
    if (s === "rejected") {
      return <Badge className="bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300">{status}</Badge>
    }
    if (s === "draft") {
      return <Badge variant="secondary">{status}</Badge>
    }
    return <Badge variant="outline" className="bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300">{status}</Badge>
  }

  return (
    <DashboardLayout>
      <div className="w-full space-y-5">
        {mode === "list" ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
              <div>
                <div className="text-xs text-muted-foreground">Inventory Management</div>
                <h1 className="text-2xl font-bold tracking-tight">Stock Requisition</h1>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleExportCsv} className="gap-1.5">
                  <Download className="h-4 w-4" />
                  Export
                </Button>
                <Button size="sm" onClick={openCreateForm} className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  Add New
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search requisition no, branch, item, remarks..."
                  className="pl-9"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground font-medium">Type:</span>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                >
                  <option value="ALL">All</option>
                  <option value="STOCK">Inventory Items</option>
                  <option value="BALANCE_TOPUP">Balance Top Up</option>
                  <option value="MIXED">Items & Balance</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground font-medium">Status:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                >
                  <option value="ALL">All</option>
                  <option value="Requested">Requested</option>
                  <option value="Draft">Draft</option>
                  <option value="Approved">Approved</option>
                  <option value="Partially Issued">Partially Issued</option>
                  <option value="Issued">Issued</option>
                  <option value="Received">Received</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground font-medium">Period:</span>
                <select
                  value={periodFilter}
                  onChange={(e) => setPeriodFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                >
                  <option value="THIS_YEAR">This Year</option>
                  <option value="THIS_MONTH">This Month</option>
                  <option value="ALL">All Time</option>
                </select>
              </div>
            </div>

            <div className="bg-card border rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="whitespace-nowrap">Requisition No</TableHead>
                      <TableHead className="whitespace-nowrap">Date (AD / BS)</TableHead>
                      <TableHead>Category & Items (Current / Req / Issued)</TableHead>
                      <TableHead>From</TableHead>
                      <TableHead>To</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Remarks</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-12">
                          <Loader2 className="h-7 w-7 animate-spin mx-auto text-primary" />
                        </TableCell>
                      </TableRow>
                    ) : paginatedRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                          No stock requisitions found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedRows.map((row) => (
                        <TableRow key={row.id} className="hover:bg-muted/30 align-top">
                          <TableCell className="font-mono text-xs font-semibold text-primary whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditForm(row)}
                              className="hover:underline"
                            >
                              {row.requisitionNo}
                            </button>
                          </TableCell>
                          <TableCell className="font-mono text-xs whitespace-nowrap">
                            <div>{row.dateAd}</div>
                            <div className="text-muted-foreground">{row.dateBs} BS</div>
                          </TableCell>
                          <TableCell className="min-w-[270px] space-y-1.5">
                            <div className="flex flex-wrap gap-1">
                              {(row.categories || []).map((cat: string, idx: number) => (
                                <Badge
                                  key={`${cat}-${idx}`}
                                  variant="secondary"
                                  className={`text-[10px] px-1.5 py-0 ${
                                    row.requestType === "BALANCE_TOPUP"
                                      ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                      : "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                                  }`}
                                >
                                  {cat}
                                </Badge>
                              ))}
                            </div>
                            <div className="space-y-1">
                              {(row.items || []).map((it: any, idx: number) => (
                                <div key={`${it.id || idx}`} className="text-xs border-l-2 border-muted pl-2">
                                  <div className="font-medium text-foreground">{it.itemName}</div>
                                  {row.requestType === "BALANCE_TOPUP" ? (
                                    <div className="text-[11px] text-muted-foreground">
                                      Amount: <span className="font-semibold text-foreground">NPR {Number(it.requestedQty || 0).toLocaleString()}</span>
                                      {row.paymentMethod ? ` • ${row.paymentMethod}` : ""}
                                    </div>
                                  ) : (
                                    <div className="text-[11px] text-muted-foreground flex flex-wrap gap-2">
                                      <span>In Stock: <strong className="text-foreground">{it.currentStockQty ?? it.inStockQty ?? 0}</strong></span>
                                      <span>Req: <strong className="text-foreground">{it.requestedQty}</strong> {it.unitSymbol || it.unit || ""}</span>
                                      <span>Issued: <strong className="text-emerald-600 dark:text-emerald-400">{it.issuedQty ?? 0}</strong></span>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1 max-w-[180px]">
                              {(row.from?.tags || []).map((t: string, i: number) => (
                                <span
                                  key={`${t}-${i}`}
                                  className="inline-flex items-center rounded-full border border-sky-300 bg-sky-50 dark:bg-sky-950/50 dark:border-sky-800 px-2 py-0.5 text-[11px] text-sky-700 dark:text-sky-300"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1 max-w-[180px]">
                              {(row.to?.tags || []).map((t: string, i: number) => (
                                <span
                                  key={`${t}-${i}`}
                                  className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 dark:border-emerald-800 px-2 py-0.5 text-[11px] text-emerald-700 dark:text-emerald-300"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>{getStatusBadge(row.status)}</TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-[200px]">
                            <div className="line-clamp-2">{row.remarks || "-"}</div>
                            <div className="text-[10px] mt-0.5 opacity-80">By {row.requestedByName}</div>
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {!row.isLegacy && ["Draft", "Requested"].includes(row.status) && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-sky-600"
                                  title="Edit Requisition"
                                  onClick={() => openEditForm(row)}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              )}
                              {!row.isLegacy && ["Draft", "Requested", "Rejected"].includes(row.status) && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-rose-600"
                                  title="Delete Requisition"
                                  onClick={() => handleDeleteRequisition(row)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                              {isGlobalReviewer && ["Requested", "PENDING"].includes(row.status) && (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-emerald-600"
                                    title="Approve Requisition"
                                    onClick={() => {
                                      setActionAutoCredit(true)
                                      setActionReason("")
                                      setActionDialog({ open: true, item: row, action: "APPROVED" })
                                    }}
                                  >
                                    <Check className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-rose-600"
                                    title="Reject Requisition"
                                    onClick={() => {
                                      setActionReason("")
                                      setActionDialog({ open: true, item: row, action: "REJECTED" })
                                    }}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </>
                              )}
                              {!row.isLegacy &&
                                ["STOCK", "MIXED"].includes(row.requestType) &&
                                ["Requested", "Approved", "Partially Issued"].includes(row.status) && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-emerald-600"
                                    title="Issue Stock for this Requisition"
                                    onClick={() => router.push(`/inventory/stock-out?reqId=${row.id}`)}
                                  >
                                    <ArrowRight className="h-4 w-4" />
                                  </Button>
                                )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t bg-muted/20">
                <div className="text-xs text-muted-foreground">
                  Showing {paginatedRows.length} of {requisitions.length} rows
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage(1)} disabled={safePage <= 1}>
                    <ChevronsLeft className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-xs font-medium px-2">
                    Page {safePage} of {totalPages}
                  </span>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage(totalPages)} disabled={safePage >= totalPages}>
                    <ChevronsRight className="h-4 w-4" />
                  </Button>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value={25}>Show 25</option>
                    <option value={50}>Show 50</option>
                    <option value={100}>Show 100</option>
                  </select>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="bg-card border rounded-xl shadow-sm p-6 space-y-5">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-3">
                <Button variant="ghost" size="icon" onClick={() => setMode("list")}>
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <div>
                  <div className="text-xs text-muted-foreground">Stock Requisition</div>
                  <h2 className="text-lg font-bold">Stock Requisition - {reqNo}</h2>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setMode("list")}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold block h-5 leading-5">Invoice Number</Label>
                <Input value={reqNo} readOnly className="h-10 bg-muted/40 font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold block h-5 leading-5">
                  Date <span className="text-rose-500">*</span>
                </Label>
                <DualDateInput
                  dateAd={dateAd}
                  dateBs={dateBs}
                  onChange={({ dateAd: ad, dateBs: bs }) => {
                    setDateAd(ad)
                    setDateBs(bs)
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold block h-5 leading-5">Requisition Type</Label>
                <div className="grid grid-cols-3 gap-1.5">
                  <Button
                    type="button"
                    variant={requestType === "STOCK" ? "default" : "outline"}
                    onClick={() => setRequestType("STOCK")}
                    className="gap-1 h-10 px-2 text-xs"
                  >
                    <Package className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Items</span>
                  </Button>
                  <Button
                    type="button"
                    variant={requestType === "BALANCE_TOPUP" ? "default" : "outline"}
                    onClick={() => setRequestType("BALANCE_TOPUP")}
                    className="gap-1 h-10 px-2 text-xs"
                  >
                    <Wallet className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Balance</span>
                  </Button>
                  <Button
                    type="button"
                    variant={requestType === "MIXED" ? "default" : "outline"}
                    onClick={() => setRequestType("MIXED")}
                    className="gap-1 h-10 px-2 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Both</span>
                  </Button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold block h-5 leading-5">
                  From (Requester Organization / Branch) <span className="text-rose-500">*</span>
                </Label>
                <FinTagSelector
                  value={fromTag}
                  onChange={(next) => setFromTag(next)}
                  branches={branches}
                  companyName={companyInfo?.companyName}
                  disabled={!canChooseFrom}
                  allowGlobalAdmin={canChooseFrom}
                  globalAdminLabel="Head Office"
                />
                {!canChooseFrom && (
                  <p className="text-[11px] text-muted-foreground">
                    Defaulted to your assigned Organization / Branch.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold block h-5 leading-5">
                  To (Approver / Supplier Organization or Branch) <span className="text-rose-500">*</span>
                </Label>
                <FinTagSelector
                  value={toTag}
                  onChange={async (next) => {
                    setToTag(next)
                    const ctx = await loadContext(next.branchId || null).catch(() => null)
                    const freshCatalog: CatalogItem[] = Array.isArray(ctx?.catalogItems) ? ctx.catalogItems : []
                    if (freshCatalog.length > 0) {
                      setLines((prev) =>
                        prev.map((row) => {
                          if (!row.itemName) return row
                          const match = freshCatalog.find(
                            (c) =>
                              (row.itemCode && c.itemCode && c.itemCode === row.itemCode) ||
                              c.name.toLowerCase() === row.itemName.toLowerCase()
                          )
                          return match
                            ? { ...row, inStockQty: next.branchId ? match.sourceStockQty : match.totalStockQty }
                            : row
                        })
                      )
                    }
                  }}
                  branches={branches}
                  companyName={companyInfo?.companyName}
                  allowGlobalAdmin={true}
                  globalAdminLabel="Global Admin / Head Office"
                />
              </div>
            </div>

            {requestType !== "BALANCE_TOPUP" && (
              <div className="space-y-3">
                <div className="border rounded-lg overflow-x-auto">
                  <Table className="min-w-[980px]">
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead className="w-[270px]">Name of Items</TableHead>
                        <TableHead className="w-[180px]">Narration</TableHead>
                        <TableHead className="w-[110px]">In Stock</TableHead>
                        <TableHead className="w-[110px]">Qty</TableHead>
                        <TableHead className="w-[240px]">Required By</TableHead>
                        <TableHead className="w-[130px]">Urgency</TableHead>
                        <TableHead className="w-[46px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {lines.map((row, idx) => (
                        <TableRow key={row.key} className="align-top">
                          <TableCell className="align-top py-3">
                            <SearchableSelect
                              options={catalogOptions}
                              value={row.inventoryItemId ? String(row.inventoryItemId) : ""}
                              onValueChange={(val) => handleSelectItemOnRow(idx, String(val || ""))}
                              placeholder="Select an item..."
                              searchPlaceholder="Search accounting item..."
                              clearable
                            />
                            {(row.itemGroup || row.itemCode) && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {row.itemGroup && (
                                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                    {row.itemGroup}
                                  </Badge>
                                )}
                                {row.itemCode && (
                                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-mono">
                                    {row.itemCode}
                                  </Badge>
                                )}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="align-top py-3">
                            <Input
                              value={row.narration}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, narration: e.target.value } : r))
                                )
                              }
                              placeholder="Note"
                              className="h-10"
                            />
                          </TableCell>
                          <TableCell className="align-top py-3">
                            <div className="h-10 rounded-md border bg-muted/40 px-3 flex items-center text-xs font-semibold whitespace-nowrap">
                              {row.itemName ? `${row.inStockQty} ${row.unitSymbol || row.unit || ""}` : "-"}
                            </div>
                          </TableCell>
                          <TableCell className="align-top py-3">
                            <Input
                              type="number"
                              min="0"
                              step="any"
                              value={row.requestedQty || ""}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, requestedQty: Number(e.target.value) || 0 } : r))
                                )
                              }
                              placeholder="0"
                              className="h-10"
                            />
                            {(row.unitSymbol || row.unit) && (
                              <div className="text-[10px] text-muted-foreground mt-1">
                                {row.unitSymbol || row.unit}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="align-top py-3">
                            <DualDateInput
                              compact
                              clearable
                              dateAd={row.requiredByAd}
                              dateBs={row.requiredByBs}
                              onChange={({ dateAd: ad, dateBs: bs }) =>
                                setLines((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, requiredByAd: ad, requiredByBs: bs } : r))
                                )
                              }
                            />
                          </TableCell>
                          <TableCell className="align-top py-3">
                            <select
                              value={row.urgency}
                              onChange={(e) => handleUrgencyChange(idx, e.target.value as any)}
                              className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                            >
                              <option value="">Select item</option>
                              <option value="Urgent">Urgent</option>
                              <option value="High">High</option>
                              <option value="Standard">Standard</option>
                            </select>
                          </TableCell>
                          <TableCell className="align-top py-3">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() =>
                                setLines((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : [makeEmptyLine()]))
                              }
                              className="h-10 w-9 text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setLines((prev) => [...prev, makeEmptyLine()])}
                    className="gap-1.5"
                  >
                    <Plus className="h-4 w-4" />
                    Add Field
                  </Button>
                  {requestType === "STOCK" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setRequestType("MIXED")}
                      className="gap-1.5"
                    >
                      <Wallet className="h-4 w-4" />
                      Also Add Balance Top Up
                    </Button>
                  )}
                </div>
              </div>
            )}

            {(requestType === "BALANCE_TOPUP" || requestType === "MIXED") && (
              <div className="border rounded-lg overflow-x-auto">
                {requestType === "MIXED" && (
                  <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border-b">
                    <span className="text-xs font-semibold flex items-center gap-1.5">
                      <Wallet className="h-3.5 w-3.5 text-primary" />
                      Balance Top Up
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        setBalanceAmount("")
                        setRequestType("STOCK")
                      }}
                    >
                      Remove Balance
                    </Button>
                  </div>
                )}
                <Table className="min-w-[900px]">
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="w-[180px]">Fixed Item</TableHead>
                      <TableHead className="w-[160px]">Payment Method</TableHead>
                      <TableHead className="w-[160px]">Reference No</TableHead>
                      <TableHead className="w-[140px]">Amount (Qty)</TableHead>
                      <TableHead className="w-[240px]">Required By</TableHead>
                      <TableHead className="w-[130px]">Urgency</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow className="align-top">
                      <TableCell className="align-top py-3">
                        <Input value="Balance Top Up" readOnly className="h-10 bg-muted/40 font-semibold" />
                      </TableCell>
                      <TableCell className="align-top py-3">
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value)}
                          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                        >
                          <option value="BANK_TRANSFER">Bank Transfer</option>
                          <option value="CASH">Cash Deposit</option>
                          <option value="FONEPAY">Fonepay / QR</option>
                          <option value="ESEWA">eSewa</option>
                          <option value="CHEQUE">Cheque</option>
                        </select>
                      </TableCell>
                      <TableCell className="align-top py-3">
                        <Input
                          value={referenceNumber}
                          onChange={(e) => setReferenceNumber(e.target.value)}
                          placeholder="Receipt / Txn Ref"
                          className="h-10"
                        />
                      </TableCell>
                      <TableCell className="align-top py-3">
                        <Input
                          type="number"
                          min="1"
                          step="any"
                          value={balanceAmount}
                          onChange={(e) => setBalanceAmount(e.target.value)}
                          placeholder="50000"
                          className="h-10"
                        />
                        <div className="text-[10px] text-muted-foreground mt-1">NPR</div>
                      </TableCell>
                      <TableCell className="align-top py-3">
                        <DualDateInput
                          compact
                          clearable
                          dateAd={balanceReqAd}
                          dateBs={balanceReqBs}
                          onChange={({ dateAd: ad, dateBs: bs }) => {
                            setBalanceReqAd(ad)
                            setBalanceReqBs(bs)
                          }}
                        />
                      </TableCell>
                      <TableCell className="align-top py-3">
                        <select
                          value={balanceUrgency}
                          onChange={(e) => setBalanceUrgency(e.target.value as any)}
                          className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                        >
                          <option value="Urgent">Urgent</option>
                          <option value="High">High</option>
                          <option value="Standard">Standard</option>
                        </select>
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
                <div className="p-3 bg-muted/20 border-t flex items-center gap-2 text-xs">
                  <input
                    id="auto-credit-req"
                    type="checkbox"
                    checked={autoCreditWallet}
                    onChange={(e) => setAutoCreditWallet(e.target.checked)}
                    className="h-4 w-4 rounded border-input"
                  />
                  <label htmlFor="auto-credit-req">
                    Automatically transfer wallet balance upon approval
                  </label>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Remarks <span className="text-rose-500">*</span>
              </Label>
              <Textarea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter remarks..."
              />
            </div>

            <div className="flex items-center justify-between pt-3 border-t">
              <Button
                type="button"
                variant="link"
                className="px-0 text-sky-600"
                disabled={saving}
                onClick={() => handleSubmitForm(true)}
              >
                Save Draft
              </Button>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" onClick={() => setMode("list")} disabled={saving}>
                  Cancel
                </Button>
                <Button type="button" onClick={() => handleSubmitForm(false)} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                  Save
                </Button>
              </div>
            </div>
          </div>
        )}

        <Dialog
          open={actionDialog.open}
          onOpenChange={(open) => !open && setActionDialog({ open: false, item: null, action: null })}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {actionDialog.action === "APPROVED" ? "Approve Requisition" : "Reject Requisition"} (
                {actionDialog.item?.requisitionNo})
              </DialogTitle>
              <DialogDescription>
                {actionDialog.action === "APPROVED"
                  ? "Confirm approval of this requisition."
                  : "Provide a reason for rejecting this requisition."}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              {actionDialog.action === "APPROVED" && ["BALANCE_TOPUP", "MIXED"].includes(actionDialog.item?.requestType) && (
                <div className="flex items-center gap-2 rounded-lg border bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs">
                  <input
                    id="action-auto-credit"
                    type="checkbox"
                    checked={actionAutoCredit}
                    onChange={(e) => setActionAutoCredit(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  <label htmlFor="action-auto-credit">
                    Automatically transfer wallet balance upon approval
                  </label>
                </div>
              )}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Note / Reason</Label>
                <Textarea
                  rows={3}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="Optional approval note or rejection reason..."
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setActionDialog({ open: false, item: null, action: null })}
              >
                Cancel
              </Button>
              <Button
                variant={actionDialog.action === "REJECTED" ? "destructive" : "default"}
                onClick={handleApproveReject}
                disabled={actionLoading}
              >
                {actionLoading && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                Confirm {actionDialog.action === "APPROVED" ? "Approve" : "Reject"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  )
}
