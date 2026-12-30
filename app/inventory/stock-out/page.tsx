"use client"

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import toast from "react-hot-toast"
import * as XLSX from "xlsx"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { apiRequest } from "@/lib/api"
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
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Eye,
  FileSpreadsheet,
  Loader2,
  Package,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  UserCheck,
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

interface AvailableBatchItem {
  accountingBatchId: number
  batchNo: string
  serialNumber?: string | null
  ponSerialNumber?: string | null
  stockQty: number
  inventoryItemId: number | null
  accountingItemId?: string | null
  itemName: string
  itemCode?: string | null
  itemGroup?: string | null
  unit: string
  unitSymbol: string
  unitPrice: number
}

interface IssueLineDraft {
  key: string
  requisitionItemId: number | null
  inventoryItemId: number | null
  itemName: string
  itemCode?: string | null
  itemGroup?: string | null
  batchInfo: string
  accountingBatchId?: number | null
  batchSerialNumber?: string | null
  batchPonSerial?: string | null
  unit: string
  unitSymbol: string
  onHandQty: number
  requestedQty: number
  issueQty: number
  unitPrice: number
}

interface RequestedLineView {
  id: number
  inventoryItemId: number | null
  itemName: string
  itemCode?: string | null
  itemGroup?: string | null
  unit: string
  unitSymbol: string
  requestedQty: number
  alreadyIssuedQty: number
  remainingQty: number
  onHandQty: number
  unitPrice: number
}

const makeEmptyIssueLine = (): IssueLineDraft => ({
  key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  requisitionItemId: null,
  inventoryItemId: null,
  itemName: "",
  itemCode: null,
  itemGroup: null,
  batchInfo: "",
  accountingBatchId: null,
  unit: "",
  unitSymbol: "",
  onHandQty: 0,
  requestedQty: 0,
  issueQty: 1,
  unitPrice: 0,
})

function StockOutContent() {
  const searchParams = useSearchParams()
  const initialReqId = searchParams?.get("reqId")

  const [mode, setMode] = useState<"list" | "form">("list")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Context metadata
  const [branches, setBranches] = useState<BranchItem[]>([])
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([])
  const [availableBatches, setAvailableBatches] = useState<AvailableBatchItem[]>([])
  const [staffUsers, setStaffUsers] = useState<Array<{ id: number; name?: string | null; email?: string | null; branchId?: number | null }>>([])
  const [companyInfo, setCompanyInfo] = useState<any>(null)
  const [todayAd, setTodayAd] = useState("")
  const [todayBs, setTodayBs] = useState("")
  const [nextIssueNo, setNextIssueNo] = useState("STKISU-00001-83/84")
  const [requisitionChoices, setRequisitionChoices] = useState<any[]>([])

  // List state
  const [issues, setIssues] = useState<any[]>([])
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [periodFilter, setPeriodFilter] = useState("THIS_YEAR")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)

  // Form state
  const [issueNo, setIssueNo] = useState("")
  const [dateAd, setDateAd] = useState("")
  const [dateBs, setDateBs] = useState("")
  const [selectedReqId, setSelectedReqId] = useState("")
  const [handledById, setHandledById] = useState("")
  const [fromTag, setFromTag] = useState<FinTagSelection>({
    entityType: "HEAD_OFFICE",
    orgId: null,
    branchId: null,
  })
  const [toTag, setToTag] = useState<FinTagSelection | null>(null)
  const [requestedLines, setRequestedLines] = useState<RequestedLineView[]>([])
  const [lines, setLines] = useState<IssueLineDraft[]>([makeEmptyIssueLine()])
  const [remarks, setRemarks] = useState("")
  const [resolvingRowIdx, setResolvingRowIdx] = useState<number | null>(null)
  const [importingFile, setImportingFile] = useState(false)
  const [importIssues, setImportIssues] = useState<Array<{ batchNumber: string; qty?: number; itemName?: string; reason: string }>>([])
  const bulkFileInputRef = useRef<HTMLInputElement>(null)

  // Print / Slip dialog
  const [viewIssue, setViewIssue] = useState<any | null>(null)
  const printRef = useRef<HTMLDivElement>(null)

  const loadContextAndChoices = useCallback(async (sourceBranchId?: number | null) => {
    const qs = sourceBranchId ? `?sourceBranchId=${sourceBranchId}` : ""
    const [ctx, reqRes] = await Promise.all([
      apiRequest<any>(`/inventory/stock-flow/context${qs}`),
      apiRequest<any>("/inventory/requisitions?requestType=STOCK&period=ALL"),
    ])
    setBranches(Array.isArray(ctx?.branches) ? ctx.branches : [])
    setCatalogItems(Array.isArray(ctx?.catalogItems) ? ctx.catalogItems : [])
    setAvailableBatches(Array.isArray(ctx?.availableBatches) ? ctx.availableBatches : [])
    setStaffUsers(Array.isArray(ctx?.users) ? ctx.users : [])
    setCompanyInfo(ctx?.companyInfo || null)
    setTodayAd(ctx?.todayAd || "")
    setTodayBs(ctx?.todayBs || "")
    setNextIssueNo(ctx?.nextIssueNo || "STKISU-00001-83/84")
    const reqList = Array.isArray(reqRes?.data) ? reqRes.data : []
    setRequisitionChoices(
      reqList.filter(
        (r: any) =>
          !r.isLegacy &&
          ["STOCK", "MIXED"].includes(r.requestType) &&
          ["Requested", "Approved", "Partially Issued"].includes(r.status)
      )
    )
    return ctx
  }, [])

  const loadIssues = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (statusFilter !== "ALL") params.set("status", statusFilter)
      if (periodFilter !== "ALL") params.set("period", periodFilter)
      if (search.trim()) params.set("search", search.trim())
      const res = await apiRequest<any>(`/inventory/stock-issues?${params.toString()}`)
      setIssues(Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []))
    } catch (e: any) {
      toast.error(e.message || "Failed to load stock issues")
    } finally {
      setLoading(false)
    }
  }, [statusFilter, periodFilter, search])

  const applySelectedRequisition = useCallback(async (reqIdStr: string) => {
    setSelectedReqId(reqIdStr)
    if (!reqIdStr) {
      setRequestedLines([])
      setLines([makeEmptyIssueLine()])
      return
    }
    try {
      const detail = await apiRequest<any>(`/inventory/requisitions/${reqIdStr}?forIssue=true`)
      // When issuing from a requisition: From = Requisition To (supplier), To = Requisition From (requester)
      setFromTag({
        entityType: detail.toEntityType || "HEAD_OFFICE",
        orgId: detail.toOrgId ? Number(detail.toOrgId) : null,
        branchId: detail.toBranchId ? Number(detail.toBranchId) : null,
      })
      setToTag({
        entityType: detail.fromEntityType || "BRANCH",
        orgId: detail.fromOrgId ? Number(detail.fromOrgId) : null,
        branchId: detail.fromBranchId ? Number(detail.fromBranchId) : null,
      })
      if (detail.remarks) setRemarks(detail.remarks)
      await loadContextAndChoices(detail.toBranchId ? Number(detail.toBranchId) : null)

      const reqMapped: RequestedLineView[] = (detail.items || []).map((it: any) => {
        const reqQty = Number(it.requestedQty || 0)
        const issuedQty = Number(it.issuedQty || 0)
        const remainingReq = Math.max(0, reqQty - issuedQty)
        return {
          id: Number(it.id),
          inventoryItemId: it.inventoryItemId ? Number(it.inventoryItemId) : null,
          itemName: it.itemName || "",
          itemCode: it.itemCode || null,
          itemGroup: it.itemGroup || null,
          unit: it.unit || "Pieces",
          unitSymbol: it.unitSymbol || it.unit || "Pcs",
          requestedQty: reqQty,
          alreadyIssuedQty: issuedQty,
          remainingQty: remainingReq || reqQty,
          onHandQty: Number(it.onHandQty ?? it.inStockQty ?? 0),
          unitPrice: Number(it.unitPrice || 0),
        }
      })
      setRequestedLines(reqMapped)
      setLines([makeEmptyIssueLine()])
    } catch (e: any) {
      toast.error(e.message || "Failed to load requisition details")
    }
  }, [loadContextAndChoices])

  const openCreateForm = useCallback(async (preselectedReqId?: string) => {
    try {
      const ctx = await loadContextAndChoices(null)
      setIssueNo(ctx?.nextIssueNo || nextIssueNo)
      setDateAd(ctx?.todayAd || todayAd)
      setDateBs(ctx?.todayBs || todayBs)
      setSelectedReqId("")
      setHandledById("")
      setRequestedLines([])
      setFromTag({ entityType: "HEAD_OFFICE", orgId: null, branchId: null })
      setToTag(null)
      setLines([makeEmptyIssueLine()])
      setRemarks("")
      setMode("form")
      if (preselectedReqId) {
        await applySelectedRequisition(preselectedReqId)
      }
    } catch (e: any) {
      toast.error(e.message || "Failed to initialize Stock Issue form")
    }
  }, [loadContextAndChoices, nextIssueNo, todayAd, todayBs, applySelectedRequisition])

  useEffect(() => {
    loadContextAndChoices().catch(() => {})
    loadIssues()
  }, [loadContextAndChoices, loadIssues])

  useEffect(() => {
    if (initialReqId) {
      openCreateForm(initialReqId)
    }
  }, [initialReqId, openCreateForm])

  useEffect(() => {
    setCurrentPage(1)
  }, [search, statusFilter, periodFilter, pageSize])

  const reqOptions = useMemo(() => {
    return requisitionChoices.map((r) => ({
      value: String(r.id),
      label: r.requisitionNo,
      description: `${(r.from?.tags || []).join(" / ")} • ${(r.items || []).length} item(s)`,
    }))
  }, [requisitionChoices])

  const itemAndBatchOptions = useMemo(() => {
    const parentOpts = catalogItems.map((c) => ({
      value: `item:${c.inventoryItemId}`,
      label: c.name,
      description: [c.itemGroup, c.itemCode, `On Hand: ${fromTag?.branchId ? c.sourceStockQty : c.totalStockQty} ${c.unitSymbol || c.unit}`]
        .filter(Boolean)
        .join(" • "),
      keywords: [c.name, c.itemCode, c.itemGroup].filter(Boolean).join(" "),
    }))

    const batchOpts = availableBatches.map((b) => {
      const compactBatch = String(b.batchNo || "").replace(/[^a-zA-Z0-9]/g, "")
      const metaParts = [
        `Batch: ${b.batchNo}`,
        b.serialNumber ? `SNO: ${b.serialNumber}` : null,
        b.ponSerialNumber ? `PON: ${b.ponSerialNumber}` : null,
        `Avail: ${b.stockQty} ${b.unitSymbol || b.unit}`,
      ].filter(Boolean)
      return {
        value: `batch:${b.accountingBatchId}`,
        label: b.itemName,
        description: metaParts.join(" • "),
        keywords: [
          b.batchNo,
          compactBatch,
          b.serialNumber,
          b.ponSerialNumber,
          `#${b.accountingBatchId}`,
          String(b.accountingBatchId),
          b.itemName,
          b.itemCode,
        ]
          .filter(Boolean)
          .join(" "),
        searchOnly: true,
      }
    })

    return [...parentOpts, ...batchOpts]
  }, [catalogItems, availableBatches, fromTag])

  const getBatchOptionsForRow = useCallback(
    (row: IssueLineDraft) => {
      const scoped = row.inventoryItemId
        ? availableBatches.filter(
            (b) =>
              Number(b.inventoryItemId || 0) === Number(row.inventoryItemId) ||
              (row.itemName && b.itemName.trim().toLowerCase() === row.itemName.trim().toLowerCase())
          )
        : availableBatches

      const opts = scoped.map((b) => {
        const compactBatch = String(b.batchNo || "").replace(/[^a-zA-Z0-9]/g, "")
        const details = [
          !row.inventoryItemId ? b.itemName : null,
          b.serialNumber ? `SNO: ${b.serialNumber}` : null,
          b.ponSerialNumber ? `PON: ${b.ponSerialNumber}` : null,
          `Avail: ${b.stockQty} ${b.unitSymbol || b.unit}`,
        ].filter(Boolean)
        return {
          value: String(b.accountingBatchId),
          label: `${b.batchNo}`,
          description: details.join(" • "),
          keywords: [
            b.batchNo,
            compactBatch,
            b.serialNumber,
            b.ponSerialNumber,
            `#${b.accountingBatchId}`,
            String(b.accountingBatchId),
            b.itemName,
          ]
            .filter(Boolean)
            .join(" "),
        }
      })

      // Keep already-attached batch visible even if imported via CSV
      if (row.accountingBatchId && !opts.some((o) => o.value === String(row.accountingBatchId))) {
        opts.unshift({
          value: String(row.accountingBatchId),
          label: `${row.batchInfo || row.accountingBatchId}`,
          description: `Avail: ${row.onHandQty} ${row.unitSymbol || row.unit || "Pcs"}`,
          keywords: `${row.batchInfo} ${row.accountingBatchId}`,
        })
      }

      return opts
    },
    [availableBatches]
  )

  const applyBatchToRow = useCallback(
    (rowIndex: number, batch: AvailableBatchItem) => {
      const matchedCat = catalogItems.find(
        (c) =>
          (batch.inventoryItemId && c.inventoryItemId === batch.inventoryItemId) ||
          (batch.itemCode && c.itemCode && c.itemCode.trim().toLowerCase() === batch.itemCode.trim().toLowerCase()) ||
          c.name.trim().toLowerCase() === String(batch.itemName || "").trim().toLowerCase()
      )
      const resolvedInvId = matchedCat?.inventoryItemId ?? batch.inventoryItemId
      const resolvedName = matchedCat?.name || batch.itemName
      const matchedReq = requestedLines.find(
        (r) =>
          (r.inventoryItemId && resolvedInvId && r.inventoryItemId === resolvedInvId) ||
          r.itemName.trim().toLowerCase() === String(resolvedName || "").trim().toLowerCase()
      )
      const batchAvail = Number(batch.stockQty ?? 0)
      setLines((prev) =>
        prev.map((row, idx) =>
          idx === rowIndex
            ? {
                ...row,
                requisitionItemId: matchedReq?.id ?? row.requisitionItemId,
                inventoryItemId: resolvedInvId || row.inventoryItemId,
                itemName: resolvedName || row.itemName,
                itemCode: matchedCat?.itemCode || batch.itemCode || row.itemCode,
                itemGroup: matchedCat?.itemGroup || batch.itemGroup || row.itemGroup,
                batchInfo: batch.batchNo,
                accountingBatchId: batch.accountingBatchId,
                batchSerialNumber: batch.serialNumber || null,
                batchPonSerial: batch.ponSerialNumber || null,
                unit: matchedCat?.unit || batch.unit || "Pieces",
                unitSymbol: matchedCat?.unitSymbol || batch.unitSymbol || batch.unit || "Pcs",
                onHandQty: batchAvail,
                requestedQty: matchedReq?.remainingQty ?? row.requestedQty,
                issueQty: batchAvail > 0 ? Math.min(batchAvail, row.issueQty > 0 ? row.issueQty : 1) : 1,
                unitPrice: Number(batch.unitPrice || matchedCat?.salesRate || matchedCat?.purchaseRate || 0),
              }
            : row
        )
      )
    },
    [catalogItems, requestedLines]
  )

  const userOptions = useMemo(() => {
    return staffUsers.map((u) => ({
      value: String(u.id),
      label: u.name || u.email || `User #${u.id}`,
      description: u.email || "",
    }))
  }, [staffUsers])

  const handleResolveBatchOnRow = async (rowIndex: number, rawInput: string) => {
    const q = rawInput.trim()
    if (!q) return
    setResolvingRowIdx(rowIndex)
    try {
      const res = await apiRequest<{ success: boolean; matches: any[]; rejected?: any[] }>("/inventory/stock-flow/resolve-batches", {
        method: "POST",
        body: JSON.stringify({ query: q, sourceBranchId: fromTag.branchId || null }),
        suppressToast: true,
      })
      const hit = Array.isArray(res?.matches) ? res.matches[0] : null
      if (!hit) {
        const rej = Array.isArray(res?.rejected) ? res.rejected[0] : null
        toast.error(rej?.reason ? `${q}: ${rej.reason}` : `No available inventory batch found matching "${q}"`)
        return
      }
      const batchAvail = Number(hit.stockQty ?? hit.onHandQty ?? 0)
      const matchedReq = requestedLines.find(
        (r) =>
          (r.inventoryItemId && hit.inventoryItemId && r.inventoryItemId === hit.inventoryItemId) ||
          r.itemName.trim().toLowerCase() === String(hit.itemName || "").trim().toLowerCase()
      )
      setLines((prev) =>
        prev.map((row, idx) =>
          idx === rowIndex
            ? {
                ...row,
                requisitionItemId: matchedReq?.id ?? row.requisitionItemId,
                inventoryItemId: hit.inventoryItemId || row.inventoryItemId,
                itemName: hit.itemName || row.itemName,
                itemCode: hit.itemCode || row.itemCode,
                itemGroup: hit.itemGroup || row.itemGroup,
                batchInfo: hit.batchNo || q,
                accountingBatchId: hit.accountingBatchId || null,
                unit: hit.unit || "Pieces",
                unitSymbol: hit.unitSymbol || hit.unit || "Pcs",
                onHandQty: batchAvail,
                requestedQty: matchedReq?.remainingQty ?? row.requestedQty,
                issueQty: Math.min(batchAvail, row.issueQty > 0 ? row.issueQty : 1),
                unitPrice: Number(hit.unitPrice || 0),
              }
            : row
        )
      )
      toast.success(`Resolved "${hit.batchNo}" → ${hit.itemName} (Batch Avail: ${batchAvail})`)
    } catch (e: any) {
      toast.error(e?.message || "Failed to resolve batch")
    } finally {
      setResolvingRowIdx(null)
    }
  }

  const handleBulkImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    setImportingFile(true)
    setImportIssues([])
    try {
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: "array" })
      const sheet = wb.Sheets[wb.SheetNames[0]]
      const jsonRows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: "" })
      const parsed = jsonRows
        .map((r) => {
          const keys = Object.keys(r)
          const batchKey = keys.find((k) => /batch|mac|sno|serial/i.test(k)) || keys[0]
          const qtyKey = keys.find((k) => /qty|quantity|count/i.test(k)) || keys[1]
          return {
            batchNumber: String(r[batchKey] ?? "").trim(),
            qty: Number(r[qtyKey] ?? 1),
          }
        })
        .filter((x) => x.batchNumber)

      if (!parsed.length) {
        toast.error("No valid BatchNumber / Qty rows found in file")
        return
      }

      const res = await apiRequest<{ success: boolean; matched: any[]; rejected?: any[]; unmatched: any[] }>(
        "/inventory/stock-flow/resolve-batches",
        {
          method: "POST",
          body: JSON.stringify({ rows: parsed, sourceBranchId: fromTag.branchId || null }),
        }
      )
      const matched = Array.isArray(res?.matched) ? res.matched : []
      const rejected = Array.isArray(res?.rejected) ? res.rejected : []
      const unmatched = Array.isArray(res?.unmatched) ? res.unmatched : []
      const allProblems = [...rejected, ...unmatched]
      setImportIssues(allProblems)

      if (matched.length > 0) {
        const importedLines: IssueLineDraft[] = matched.map((m: any) => {
          const matchedCat = catalogItems.find(
            (c) =>
              (m.inventoryItemId && c.inventoryItemId === m.inventoryItemId) ||
              (m.itemCode && c.itemCode && c.itemCode.trim().toLowerCase() === String(m.itemCode).trim().toLowerCase()) ||
              c.name.trim().toLowerCase() === String(m.itemName || "").trim().toLowerCase()
          )
          const resolvedInvId = matchedCat?.inventoryItemId ?? m.inventoryItemId ?? null
          const resolvedName = matchedCat?.name || m.itemName || ""
          const matchedReq = requestedLines.find(
            (r) =>
              (r.inventoryItemId && resolvedInvId && r.inventoryItemId === resolvedInvId) ||
              r.itemName.trim().toLowerCase() === resolvedName.trim().toLowerCase()
          )
          return {
            key: `imp-${m.accountingBatchId}-${Math.random().toString(36).slice(2, 6)}`,
            requisitionItemId: matchedReq?.id ?? null,
            inventoryItemId: resolvedInvId,
            itemName: resolvedName,
            itemCode: matchedCat?.itemCode || m.itemCode || null,
            itemGroup: matchedCat?.itemGroup || m.itemGroup || null,
            batchInfo: m.batchNo || m.inputBatchNumber || "",
            accountingBatchId: m.accountingBatchId || null,
            batchSerialNumber: m.serialNumber || null,
            batchPonSerial: m.ponSerialNumber || null,
            unit: matchedCat?.unit || m.unit || "Pieces",
            unitSymbol: matchedCat?.unitSymbol || m.unitSymbol || m.unit || "Pcs",
            onHandQty: Number(m.stockQty ?? m.onHandQty ?? 0),
            requestedQty: matchedReq?.remainingQty ?? 0,
            issueQty: Number(m.issueQty || 1),
            unitPrice: Number(m.unitPrice || matchedCat?.salesRate || matchedCat?.purchaseRate || 0),
          }
        })
        setLines((prev) => {
          const nonEmpty = prev.filter((l) => l.itemName.trim() || l.batchInfo.trim())
          return [...nonEmpty, ...importedLines]
        })
      }

      if (allProblems.length > 0) {
        toast.error(`Imported ${matched.length} valid batch(es). Skipped ${allProblems.length} invalid/assigned/over-qty row(s) — see details below.`)
      } else {
        toast.success(`Imported ${matched.length} batch item(s) successfully!`)
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to parse Excel/CSV file")
    } finally {
      setImportingFile(false)
    }
  }

  const handleDownloadSampleCsv = () => {
    const csv = "BatchNumber,Qty\nC4CD50D9A753,1\n4821B87AB320,1\n"
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "stock-issue-batch-sample.csv"
    a.click()
    URL.revokeObjectURL(url)
  }

  const issueSummaryRows = useMemo(() => {
    const map = new Map<string, { itemName: string; unitSymbol: string; requestedQty: number; issuedQty: number }>()
    for (const r of requestedLines) {
      const key = r.itemName.trim().toLowerCase()
      const prev = map.get(key) || { itemName: r.itemName, unitSymbol: r.unitSymbol || r.unit || "Pcs", requestedQty: 0, issuedQty: 0 }
      prev.requestedQty += Number(r.remainingQty || r.requestedQty || 0)
      map.set(key, prev)
    }
    for (const l of lines) {
      if (!l.itemName.trim()) continue
      const key = l.itemName.trim().toLowerCase()
      const prev = map.get(key) || { itemName: l.itemName, unitSymbol: l.unitSymbol || l.unit || "Pcs", requestedQty: 0, issuedQty: 0 }
      prev.issuedQty += Number(l.issueQty || 0)
      map.set(key, prev)
    }
    return Array.from(map.values())
  }, [requestedLines, lines])

  const handleSelectItemOnRow = (rowIndex: number, rawVal: string) => {
    if (!rawVal) {
      setLines((prev) => prev.map((row, idx) => (idx === rowIndex ? makeEmptyIssueLine() : row)))
      return
    }

    if (rawVal.startsWith("batch:")) {
      const batchId = Number(rawVal.slice(6))
      const batch = availableBatches.find((b) => b.accountingBatchId === batchId)
      if (batch) {
        applyBatchToRow(rowIndex, batch)
      }
      return
    }

    const invIdStr = rawVal.startsWith("item:") ? rawVal.slice(5) : rawVal
    const cat = catalogItems.find((c) => String(c.inventoryItemId) === invIdStr)
    if (!cat) return

    const itemBatches = availableBatches.filter(
      (b) =>
        Number(b.inventoryItemId || 0) === Number(cat.inventoryItemId) ||
        b.itemName.trim().toLowerCase() === cat.name.trim().toLowerCase()
    )
    // If this parent item has exactly 1 available batch, auto-attach it so Batch Number & On Hand populate immediately
    if (itemBatches.length === 1) {
      applyBatchToRow(rowIndex, itemBatches[0])
      return
    }

    const matchedReq = requestedLines.find(
      (r) =>
        (r.inventoryItemId && r.inventoryItemId === cat.inventoryItemId) ||
        r.itemName.trim().toLowerCase() === cat.name.trim().toLowerCase()
    )
    setLines((prev) =>
      prev.map((row, idx) =>
        idx === rowIndex
          ? {
              ...row,
              requisitionItemId: matchedReq?.id ?? row.requisitionItemId,
              inventoryItemId: cat.inventoryItemId,
              itemName: cat.name,
              itemCode: cat.itemCode || null,
              itemGroup: cat.itemGroup || null,
              batchInfo: "",
              accountingBatchId: null,
              batchSerialNumber: null,
              batchPonSerial: null,
              unit: cat.unit || "Pieces",
              unitSymbol: cat.unitSymbol || cat.unit || "Pcs",
              onHandQty: fromTag?.branchId ? cat.sourceStockQty : cat.totalStockQty,
              requestedQty: matchedReq?.remainingQty ?? row.requestedQty,
              unitPrice: Number(cat.salesRate ?? cat.purchaseRate ?? 0),
            }
          : row
      )
    )
  }

  const handleSelectBatchOnRow = (rowIndex: number, batchIdStr: string) => {
    if (!batchIdStr) {
      setLines((prev) =>
        prev.map((row, idx) => {
          if (idx !== rowIndex) return row
          const cat = catalogItems.find((c) => c.inventoryItemId === row.inventoryItemId)
          return {
            ...row,
            batchInfo: "",
            accountingBatchId: null,
            batchSerialNumber: null,
            batchPonSerial: null,
            onHandQty: cat ? (fromTag?.branchId ? cat.sourceStockQty : cat.totalStockQty) : 0,
          }
        })
      )
      return
    }
    const batch = availableBatches.find((b) => String(b.accountingBatchId) === batchIdStr)
    if (batch) {
      applyBatchToRow(rowIndex, batch)
    }
  }

  const handleSaveIssue = async (saveAsDraft: boolean) => {
    if (!toTag || (!toTag.branchId && !toTag.orgId)) {
      toast.error("Destination Organization / Branch (To) is required")
      return
    }
    if (!saveAsDraft && !remarks.trim()) {
      toast.error("Remarks is required")
      return
    }
    const validLines = lines.filter((l) => l.itemName.trim() || Number(l.issueQty) > 0)
    if (!validLines.length) {
      toast.error("Please add at least one item to issue")
      return
    }
    for (const l of validLines) {
      if (!l.itemName.trim()) {
        toast.error("Each row requires an item selection")
        return
      }
      if (!saveAsDraft && Number(l.issueQty) <= 0) {
        toast.error(`Enter Issue Qty > 0 for ${l.itemName}`)
        return
      }
      if (!saveAsDraft && l.accountingBatchId && Number(l.issueQty) > Number(l.onHandQty || 0)) {
        toast.error(`Issue Qty (${l.issueQty}) exceeds batch available stock (${l.onHandQty}) for ${l.itemName} (${l.batchInfo})`)
        return
      }
    }

    try {
      setSaving(true)
      const selectedHandler = staffUsers.find((u) => String(u.id) === String(handledById))
      const res = await apiRequest<any>("/inventory/stock-issues", {
        method: "POST",
        body: JSON.stringify({
          requisitionId: selectedReqId ? Number(selectedReqId) : null,
          dateAd,
          dateBs,
          fromEntityType: fromTag.entityType,
          fromOrgId: fromTag.orgId,
          fromBranchId: fromTag.branchId,
          toEntityType: toTag.entityType,
          toOrgId: toTag.orgId,
          toBranchId: toTag.branchId,
          handledById: handledById ? Number(handledById) : null,
          handledByName: selectedHandler ? (selectedHandler.name || selectedHandler.email) : null,
          remarks: remarks.trim(),
          saveAsDraft,
          items: validLines.map((l) => ({
            requisitionItemId: l.requisitionItemId,
            inventoryItemId: l.inventoryItemId,
            itemName: l.itemName,
            itemCode: l.itemCode,
            itemGroup: l.itemGroup,
            batchInfo: l.batchInfo,
            accountingBatchId: l.accountingBatchId || null,
            unit: l.unit || "Pieces",
            unitSymbol: l.unitSymbol || l.unit || "Pcs",
            onHandQty: l.onHandQty,
            requestedQty: l.requestedQty,
            issueQty: Number(l.issueQty || 0),
            unitPrice: Number(l.unitPrice || 0),
          })),
        }),
      })
      toast.success(`Stock Issue ${res?.issueNo || ""} ${saveAsDraft ? "saved as draft" : "dispatched (InTransit)"}`)
      setMode("list")
      await loadIssues()
      if (res?.id) {
        const slip = await apiRequest<any>(`/inventory/stock-issues/${res.id}`).catch(() => null)
        if (slip) setViewIssue(slip)
      }
    } catch (e: any) {
      toast.error(e.message || "Failed to create stock issue")
    } finally {
      setSaving(false)
    }
  }

  const handlePrint = () => {
    if (!printRef.current) return
    const w = window.open("", "_blank", "width=900,height=700")
    if (!w) return
    w.document.write(`
      <html>
        <head>
          <title>${viewIssue?.issueNo || "Stock Issue"}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 28px; color: #111827; }
            .center { text-align: center; }
            h1 { margin: 0; font-size: 20px; }
            h2 { margin: 8px 0 18px; font-size: 14px; letter-spacing: 0.14em; }
            .meta { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 18px; border-top: 1px solid #e5e7eb; padding-top: 12px; }
            .meta table td { padding: 3px 8px 3px 0; }
            table.items { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px; }
            table.items th, table.items td { border: 1px solid #e5e7eb; padding: 8px 10px; text-align: left; }
            table.items th { background: #f8fafc; font-weight: 600; }
            .right { text-align: right !important; }
            .remarks { margin-top: 18px; padding-top: 10px; border-top: 1px solid #e5e7eb; font-size: 12px; }
          </style>
        </head>
        <body>${printRef.current.innerHTML}</body>
      </html>
    `)
    w.document.close()
    w.focus()
    w.print()
  }

  const totalPages = Math.max(1, Math.ceil(issues.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return issues.slice(start, start + pageSize)
  }, [issues, safePage, pageSize])

  const getStatusBadge = (status: string) => {
    if (status === "Received") return <Badge className="bg-emerald-600 text-white">{status}</Badge>
    if (status === "InTransit") return <Badge className="bg-amber-500 text-white">{status}</Badge>
    return <Badge variant="secondary">{status}</Badge>
  }

  return (
    <DashboardLayout>
      <div className="w-full space-y-5">
        {mode === "list" ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
              <div>
                <div className="text-xs text-muted-foreground">Inventory Management</div>
                <h1 className="text-2xl font-bold tracking-tight">Stock Out / Stock Issue</h1>
              </div>
              <Button size="sm" onClick={() => openCreateForm()} className="gap-1.5">
                <Plus className="h-4 w-4" />
                Create Stock Issue
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search issue no, requisition no, branch, item..."
                  className="pl-9"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value="ALL">All Statuses</option>
                <option value="InTransit">InTransit</option>
                <option value="Received">Received</option>
                <option value="Draft">Draft</option>
              </select>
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

            <div className="bg-card border rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead>Invoice No</TableHead>
                      <TableHead>Date (BS / AD)</TableHead>
                      <TableHead>Requisition No</TableHead>
                      <TableHead>From</TableHead>
                      <TableHead>To</TableHead>
                      <TableHead>Qty / Items</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Remarks</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-12">
                          <Loader2 className="h-7 w-7 animate-spin mx-auto text-primary" />
                        </TableCell>
                      </TableRow>
                    ) : paginatedRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-12 text-muted-foreground">
                          No stock issues recorded yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedRows.map((row) => (
                        <TableRow key={row.id} className="hover:bg-muted/30">
                          <TableCell className="font-mono text-xs font-semibold text-primary">
                            <button type="button" onClick={() => setViewIssue(row)} className="hover:underline">
                              {row.issueNo}
                            </button>
                          </TableCell>
                          <TableCell className="font-mono text-xs whitespace-nowrap">
                            {row.dateBs} / {row.dateAd}
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {row.requisitionNo || <span className="text-muted-foreground">Manual</span>}
                          </TableCell>
                          <TableCell className="text-xs">{(row.from?.tags || []).join(" / ")}</TableCell>
                          <TableCell className="text-xs">{(row.to?.tags || []).join(" / ")}</TableCell>
                          <TableCell className="text-xs font-semibold">
                            {row.totalQty} ({(row.items || []).length} line{(row.items || []).length === 1 ? "" : "s"})
                          </TableCell>
                          <TableCell>{getStatusBadge(row.status)}</TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                            {row.remarks || "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button variant="outline" size="sm" onClick={() => setViewIssue(row)} className="gap-1.5">
                              <Eye className="h-3.5 w-3.5" />
                              View / Print
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t bg-muted/20">
                <div className="text-xs text-muted-foreground">
                  Showing {paginatedRows.length} of {issues.length} rows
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
                  <div className="text-xs text-muted-foreground">Stock Issue</div>
                  <h2 className="text-lg font-bold">Stock Issue - {issueNo}</h2>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setMode("list")}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold block h-5 leading-5">Invoice Number</Label>
                <Input value={issueNo} readOnly className="h-10 bg-muted/40 font-mono" />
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
                <Label className="text-xs font-semibold block h-5 leading-5">Stock Requisition Number (Optional)</Label>
                <SearchableSelect
                  options={reqOptions}
                  value={selectedReqId}
                  onValueChange={(val) => applySelectedRequisition(String(val || ""))}
                  placeholder="Select Stock Requisition (optional)..."
                  searchPlaceholder="Search requisition number..."
                  clearable
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold block h-5 leading-5">
                  From (Source Organization / Branch) <span className="text-rose-500">*</span>
                </Label>
                <FinTagSelector
                  value={fromTag}
                  onChange={async (next) => {
                    setFromTag(next)
                    await loadContextAndChoices(next.branchId || null).catch(() => {})
                  }}
                  branches={branches}
                  companyName={companyInfo?.companyName}
                  allowGlobalAdmin={true}
                  globalAdminLabel="Head Office"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold block h-5 leading-5">
                  To (Destination Organization / Branch) <span className="text-rose-500">*</span>
                </Label>
                <FinTagSelector
                  value={toTag}
                  onChange={(next) => setToTag(next)}
                  branches={branches}
                  companyName={companyInfo?.companyName}
                  allowGlobalAdmin={false}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold block h-5 leading-5">
                  Stock Handling User (Taken / Handled By)
                </Label>
                <SearchableSelect
                  options={userOptions}
                  value={handledById}
                  onValueChange={(val) => setHandledById(String(val || ""))}
                  placeholder="Select staff handling this stock..."
                  searchPlaceholder="Search user name or email..."
                  clearable
                />
              </div>
            </div>

            {/* SECTION 1: Requested Requisition Items (Read-Only) */}
            {requestedLines.length > 0 && (
              <div className="space-y-2 rounded-lg border border-sky-200/70 dark:border-sky-800/50 bg-sky-50/30 dark:bg-sky-950/15 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-sky-900 dark:text-sky-300">
                      Requested Requisition Items (Read-Only)
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Reference list of items requested in this Stock Requisition.
                    </p>
                  </div>
                  <Badge variant="outline" className="text-xs border-sky-300 text-sky-800 dark:text-sky-300">
                    {requestedLines.length} requested item(s)
                  </Badge>
                </div>
                <div className="border rounded-md overflow-x-auto bg-background">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead>Requested Item</TableHead>
                        <TableHead className="w-[120px]">Code</TableHead>
                        <TableHead className="w-[110px] text-right">On Hand</TableHead>
                        <TableHead className="w-[110px] text-right">Requested</TableHead>
                        <TableHead className="w-[120px] text-right">Already Issued</TableHead>
                        <TableHead className="w-[110px] text-right">Pending</TableHead>
                        <TableHead className="w-[80px]">Unit</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {requestedLines.map((rl) => (
                        <TableRow key={rl.id} className="bg-muted/10">
                          <TableCell className="font-medium text-xs">{rl.itemName}</TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">{rl.itemCode || "—"}</TableCell>
                          <TableCell className="text-right font-mono text-xs">{rl.onHandQty}</TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold">{rl.requestedQty}</TableCell>
                          <TableCell className="text-right font-mono text-xs text-muted-foreground">{rl.alreadyIssuedQty}</TableCell>
                          <TableCell className="text-right font-mono text-xs font-bold text-sky-700 dark:text-sky-400">{rl.remainingQty}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{rl.unitSymbol || rl.unit}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {/* SECTION 2: Issued Stock (Editable + Batch Lookup + Bulk CSV/Excel Import) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">Issued Stock Items</h3>
                  <p className="text-xs text-muted-foreground">
                    Search by Item Name OR Batch Number / MAC / SNO directly inside Name of Items — parent item and batch details auto-fill instantly.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={bulkFileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    className="hidden"
                    onChange={handleBulkImportFile}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleDownloadSampleCsv}
                    className="gap-1.5 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Sample CSV
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={importingFile}
                    onClick={() => bulkFileInputRef.current?.click()}
                    className="gap-1.5 text-xs border-emerald-400 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300"
                  >
                    {importingFile ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
                    Bulk Import (Excel / CSV)
                  </Button>
                </div>
              </div>

              {importIssues.length > 0 && (
                <div className="rounded-lg border border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30 p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between font-semibold text-amber-900 dark:text-amber-300">
                    <span>Skipped {importIssues.length} row(s) during Bulk Import:</span>
                    <button type="button" onClick={() => setImportIssues([])} className="underline text-[11px]">Dismiss</button>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-amber-800 dark:text-amber-200 max-h-32 overflow-y-auto">
                    {importIssues.map((iss, i) => (
                      <li key={i} className="font-mono">
                        <strong>{iss.batchNumber}</strong>{iss.itemName ? ` (${iss.itemName})` : ""} — {iss.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="border rounded-lg overflow-x-auto">
                <Table className="min-w-[940px]">
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="w-[310px]">Name of Items</TableHead>
                      <TableHead className="w-[260px]">Batch Number</TableHead>
                      <TableHead className="w-[100px] text-right">On Hand</TableHead>
                      <TableHead className="w-[120px] text-right">Issue Qty</TableHead>
                      <TableHead className="w-[115px] text-right">Unit Price</TableHead>
                      <TableHead className="w-[46px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lines.map((row, idx) => {
                      const batchOptions = getBatchOptionsForRow(row)
                      return (
                      <TableRow key={row.key} className="align-top">
                        <TableCell className="align-top py-3 space-y-1.5">
                          <SearchableSelect
                            options={itemAndBatchOptions}
                            value={row.inventoryItemId ? `item:${row.inventoryItemId}` : ""}
                            onValueChange={(val) => handleSelectItemOnRow(idx, String(val || ""))}
                            placeholder="Select item or search batch..."
                            searchPlaceholder="Search by item name, batch no, MAC, or SNO..."
                            emptyMessage="No matching item or available batch found."
                            clearable
                          />
                          {row.batchInfo && (
                            <div className="flex flex-wrap items-center gap-1">
                              <Badge variant="outline" className="font-mono text-[10px] border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300">
                                Batch: {row.batchInfo}
                              </Badge>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="align-top py-3 space-y-1">
                          {batchOptions.length > 0 ? (
                            <SearchableSelect
                              options={batchOptions}
                              value={row.accountingBatchId ? String(row.accountingBatchId) : ""}
                              onValueChange={(val) => handleSelectBatchOnRow(idx, String(val || ""))}
                              placeholder={row.inventoryItemId ? "Select batch..." : "Or search batch directly..."}
                              searchPlaceholder="Search batch no, MAC, SNO, PON..."
                              emptyMessage="No available batch found."
                              clearable
                            />
                          ) : (
                            <Input
                              value={row.batchInfo}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, batchInfo: e.target.value } : r))
                                )
                              }
                              placeholder={row.inventoryItemId ? "No tracked batches (optional note)" : "Select item or batch"}
                              className="h-10 font-mono text-xs"
                            />
                          )}
                          {(row.batchSerialNumber || row.batchPonSerial) && (
                            <div className="text-[10px] font-mono text-muted-foreground truncate">
                              {[
                                row.batchSerialNumber ? `SNO: ${row.batchSerialNumber}` : null,
                                row.batchPonSerial ? `PON: ${row.batchPonSerial}` : null,
                              ]
                                .filter(Boolean)
                                .join(" • ")}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="align-top py-3">
                          <div className="h-10 rounded-md border bg-muted/40 px-3 flex items-center justify-end text-xs font-mono font-semibold">
                            {row.onHandQty}
                          </div>
                        </TableCell>
                        <TableCell className="align-top py-3">
                          <Input
                            type="number"
                            min="0"
                            max={row.accountingBatchId ? row.onHandQty : undefined}
                            step="any"
                            value={row.issueQty || ""}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, issueQty: Number(e.target.value) || 0 } : r))
                              )
                            }
                            className={`h-10 text-right font-mono ${row.accountingBatchId && Number(row.issueQty) > Number(row.onHandQty) ? "border-rose-500 text-rose-600" : ""}`}
                          />
                          {row.accountingBatchId && Number(row.issueQty) > Number(row.onHandQty) && (
                            <div className="text-[10px] text-rose-600 text-right mt-0.5 font-medium">
                              Max {row.onHandQty} in batch
                            </div>
                          )}
                          {(row.unitSymbol || row.unit) && (
                            <div className="text-[10px] text-muted-foreground text-right mt-1">
                              {row.unitSymbol || row.unit}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="align-top py-3">
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={row.unitPrice || ""}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, unitPrice: Number(e.target.value) || 0 } : r))
                              )
                            }
                            className="h-10 text-right font-mono bg-muted/30"
                          />
                        </TableCell>
                        <TableCell className="align-top py-3">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              setLines((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : [makeEmptyIssueLine()]))
                            }
                            className="h-10 w-9 text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              <Button
                type="button"
                size="sm"
                onClick={() => setLines((prev) => [...prev, makeEmptyIssueLine()])}
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Add Item Row
              </Button>
            </div>

            {/* SECTION 3: Requested vs Issued Summary */}
            {issueSummaryRows.length > 0 && (
              <div className="rounded-lg border bg-muted/20 p-4 space-y-2">
                <h3 className="text-sm font-semibold">Requested vs Issued Summary</h3>
                <div className="border rounded-md overflow-x-auto bg-background">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead>Item Name</TableHead>
                        <TableHead className="w-[130px] text-right">Requested Qty</TableHead>
                        <TableHead className="w-[130px] text-right">Issued Qty</TableHead>
                        <TableHead className="w-[130px] text-right">Difference</TableHead>
                        <TableHead className="w-[80px]">Unit</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {issueSummaryRows.map((s, i) => {
                        const diff = s.issuedQty - s.requestedQty
                        return (
                          <TableRow key={i}>
                            <TableCell className="text-xs font-medium">{s.itemName}</TableCell>
                            <TableCell className="text-right font-mono text-xs">{s.requestedQty}</TableCell>
                            <TableCell className="text-right font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">{s.issuedQty}</TableCell>
                            <TableCell className={`text-right font-mono text-xs font-semibold ${diff < 0 ? "text-amber-600" : diff > 0 ? "text-sky-600" : "text-emerald-600"}`}>
                              {diff > 0 ? `+${diff}` : diff}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">{s.unitSymbol}</TableCell>
                          </TableRow>
                        )
                      })}
                      <TableRow className="bg-muted/30 font-semibold">
                        <TableCell className="text-xs">Total</TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {issueSummaryRows.reduce((sum, r) => sum + r.requestedQty, 0)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs text-emerald-700 dark:text-emerald-400">
                          {issueSummaryRows.reduce((sum, r) => sum + r.issuedQty, 0)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {issueSummaryRows.reduce((sum, r) => sum + (r.issuedQty - r.requestedQty), 0)}
                        </TableCell>
                        <TableCell></TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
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
                onClick={() => handleSaveIssue(true)}
              >
                Save Draft
              </Button>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" onClick={() => setMode("list")} disabled={saving}>
                  Cancel
                </Button>
                <Button type="button" onClick={() => handleSaveIssue(false)} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                  Save
                </Button>
              </div>
            </div>
          </div>
        )}

        <Dialog open={!!viewIssue} onOpenChange={(open) => !open && setViewIssue(null)}>
          <DialogContent className="sm:max-w-[820px]">
            <DialogHeader>
              <div className="flex items-center justify-between pr-6">
                <DialogTitle>{viewIssue?.issueNo}</DialogTitle>
                <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1.5">
                  <Printer className="h-4 w-4" />
                  Print
                </Button>
              </div>
            </DialogHeader>
            {viewIssue && (
              <div ref={printRef} className="p-4 border rounded-lg bg-white text-slate-900 space-y-5">
                <div className="center text-center">
                  <h1 className="text-xl font-bold">{companyInfo?.companyName || "ISP Company"}</h1>
                  {(companyInfo?.address || companyInfo?.phoneNumber) && (
                    <div className="text-xs text-slate-500">
                      {[companyInfo?.address, companyInfo?.phoneNumber ? `Ph: ${companyInfo.phoneNumber}` : ""].filter(Boolean).join(" | ")}
                    </div>
                  )}
                  <h2 className="mt-3 text-xs font-bold tracking-[0.2em] uppercase">STOCK ISSUE</h2>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs border-t pt-3">
                  <div className="space-y-1">
                    <div><span className="font-semibold">Document No:</span> {viewIssue.issueNo}</div>
                    <div><span className="font-semibold">Branch:</span> {viewIssue.from?.branchName || "-"}</div>
                    <div><span className="font-semibold">Destination Branch:</span> {viewIssue.to?.branchName || "-"}</div>
                    <div><span className="font-semibold">Fin Tag:</span> {[...(viewIssue.to?.tags || [])].join(", ") || "-"}</div>
                  </div>
                  <div className="space-y-1 text-right">
                    <div><span className="font-semibold">Date (AD):</span> {viewIssue.dateAd}</div>
                    <div><span className="font-semibold">Date (BS):</span> {viewIssue.dateBs}</div>
                    <div><span className="font-semibold">Transfer Status:</span> {viewIssue.status}</div>
                    {viewIssue.requisitionNo && (
                      <div><span className="font-semibold">Requisition No:</span> {viewIssue.requisitionNo}</div>
                    )}
                  </div>
                </div>

                <table className="items w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50">
                      <th className="border p-2 text-left">SN</th>
                      <th className="border p-2 text-left">ITEM</th>
                      <th className="border p-2 text-left">BATCH</th>
                      <th className="border p-2 text-right">QTY</th>
                      <th className="border p-2 text-left">UNIT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(viewIssue.items || []).map((it: any, i: number) => (
                      <tr key={it.id || i}>
                        <td className="border p-2">{i + 1}</td>
                        <td className="border p-2 text-sky-700 font-medium">{it.itemName}</td>
                        <td className="border p-2 font-mono">{it.batchInfo || it.itemCode || "-"}</td>
                        <td className="border p-2 text-right font-semibold">{it.issueQty}</td>
                        <td className="border p-2">{it.unitSymbol || it.unit || "Pcs"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="remarks text-xs border-t pt-3">
                  <span className="font-semibold">Remarks:</span> {viewIssue.remarks || "-"}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  )
}

export default function StockOutPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout>
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        </DashboardLayout>
      }
    >
      <StockOutContent />
    </Suspense>
  )
}
