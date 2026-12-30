"use client"

import React, { useState, useEffect, useMemo, useCallback } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  FileText,
  Code2,
  Filter,
  Search,
  RefreshCw,
  FileSpreadsheet,
  Banknote,
  CreditCard,
  Clock,
  Percent,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  Building2,
  Calendar,
  RotateCcw,
  ExternalLink,
  Printer,
  Tag,
} from "lucide-react"
import { AccountingApiLogsDialog } from "@/components/finance/accounting-api-logs-dialog"
import { apiRequest, getDynamicBaseUrl } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import { usePlatformCustomization } from "@/contexts/PlatformCustomizationContext"
import { toast } from "react-hot-toast"

interface InvoiceReportRow {
  id: number
  orderId: string
  invoiceNumber: string
  rawInvoiceId: string | null
  hasOfficialInvoiceNo: boolean
  orderDate: string
  createdAt: string
  dueDate: string | null
  dateKey: string
  customerId: number
  customerUniqueId: string
  customerName: string
  username: string
  phone: string
  organizationId: number | null
  organizationName: string
  branchId: number | null
  branchName: string
  orgBranchLabel: string
  isReseller: boolean
  planId: number | null
  planName: string
  packageId: number | null
  packageName: string
  duration: string
  packageLabel: string
  totalAmount: number
  discountAmount: number
  status: "PAID" | "CREDIT" | "PENDING" | "OVERDUE" | "CANCELLED"
  paymentMode: string
  isPaid: boolean
  isCredit: boolean
  isCancelled: boolean
  accountSynced: boolean
  accountingProvider: string | null
  accountingInvoiceId: string | null
  accountingInvoiceUrl: string | null
  remarks: string
  items: Array<{ id: number; itemName: string; referenceId: string | null; itemPrice: number }>
}

interface InvoiceReportResponse {
  isGlobal: boolean
  summary: {
    totalCount: number
    totalAmount: number
    paidCount: number
    paidAmount: number
    creditCount: number
    creditAmount: number
    pendingCount: number
    pendingAmount: number
    overdueCount: number
    overdueAmount: number
    cancelledCount: number
    cancelledAmount: number
    totalDiscount: number
  }
  rows: InvoiceReportRow[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
  breakdowns: {
    byOrganizationBranch: Array<{
      organizationName: string
      branchName: string
      label: string
      isReseller: boolean
      count: number
      totalAmount: number
      paidAmount: number
      creditAmount: number
      pendingAmount: number
      discount: number
    }>
    byPaymentMode: Array<{ paymentMode: string; count: number; amount: number; discount: number }>
    byDate: Array<{
      date: string
      count: number
      totalAmount: number
      paidAmount: number
      creditAmount: number
      pendingAmount: number
      discount: number
    }>
  }
  filterOptions: {
    organizations: Array<{ id: number; name: string; code?: string | null }>
    subBranches: Array<{ id: number; name: string; code?: string | null; parentId: number | null }>
    plans: Array<{ id: number; planName: string }>
    packages: Array<{ id: number; planId: number; packageName: string; packageDuration?: string | null; price?: number }>
    paymentModes: string[]
  }
}

function getTodayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function shiftDaysStr(deltaDays: number): string {
  const d = new Date()
  d.setDate(d.getDate() + deltaDays)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function getMonthRangeStr(offsetMonths = 0): { start: string; end: string } {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1)
  const end = offsetMonths === 0 ? now : new Date(now.getFullYear(), now.getMonth() + offsetMonths + 1, 0)
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
  return { start: fmt(start), end: fmt(end) }
}

function formatNPR(value: number | null | undefined): string {
  return Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })
}

export default function BillingInvoicesReportPage() {
  const { user, isPlatformSuperAdmin, isSystemAdmin, hasPermission } = useAuth()
  const { isPageItemPermitted, getPageOverride, isReportColumnAllowed, isPermissionDisabled } = usePlatformCustomization()
  const roleLower = String(typeof user?.role === "string" ? user.role : user?.role?.name || "").trim().toLowerCase()
  const isAdminOrGlobal =
    isSystemAdmin ||
    roleLower === "global manager" ||
    roleLower === "global support" ||
    roleLower === "global_support" ||
    roleLower.startsWith("global ") ||
    roleLower.startsWith("global_")
  const pageOverride = getPageOverride("/reports/invoices")
  const showSummary = isPageItemPermitted("reports_invoices", "summary")
  const showByOrgBranch = isPageItemPermitted("reports_invoices", "byOrgBranch")
  const showByPaymentMode = isPageItemPermitted("reports_invoices", "byPaymentMode")
  const showByDate = isPageItemPermitted("reports_invoices", "byDate")
  const showTable = isPageItemPermitted("reports_invoices", "table")
  const showAccountingLogs = isPageItemPermitted("reports_invoices", "accountingLogs")
  const showPrintInvoice = isPageItemPermitted("reports_invoices", "printInvoice")
  const canExport =
    (isPlatformSuperAdmin || (hasPermission("export_data") && !hasPermission("customer_disable_excel_export_report"))) &&
    isPageItemPermitted("reports_invoices", "export")
  const canViewAccountingUrl =
    isPlatformSuperAdmin ||
    (!isPermissionDisabled("billing_view_accounting_url") &&
      (isAdminOrGlobal || hasPermission("billing_view_accounting_url")))
  const showColInv = isReportColumnAllowed("invoices", "invoiceNumber") || isReportColumnAllowed("invoices", "orderId")
  const showColDate = isReportColumnAllowed("invoices", "billingDate") || isReportColumnAllowed("invoices", "dueDate")
  const showColCust = isReportColumnAllowed("invoices", "customerName") || isReportColumnAllowed("invoices", "username") || isReportColumnAllowed("invoices", "customerCode") || isReportColumnAllowed("invoices", "phone")
  const showColOrg = isReportColumnAllowed("invoices", "organization") || isReportColumnAllowed("invoices", "branch")
  const showColPkg = isReportColumnAllowed("invoices", "packageName")
  const showColDisc = isReportColumnAllowed("invoices", "discount")
  const showColAmt = isReportColumnAllowed("invoices", "amount")
  const showColStatus = isReportColumnAllowed("invoices", "status")
  const showColPayMode = isReportColumnAllowed("invoices", "paymentMode")
  const showColAcc = canViewAccountingUrl && isReportColumnAllowed("invoices", "accountingRef")
  const [apiLogsTarget, setApiLogsTarget] = useState<{ orderId: number; label: string } | null>(null)

  const today = useMemo(() => getTodayStr(), [])
  const [activeView, setActiveView] = useState<"detailed" | "org_branch" | "payment_mode" | "date_wise">("detailed")
  const [filtersOpen, setFiltersOpen] = useState(true)
  const [withItems, setWithItems] = useState(false)

  const [datePreset, setDatePreset] = useState<"today" | "yesterday" | "last7" | "this_month" | "last_month" | "all" | "custom">("this_month")
  const [dateField, setDateField] = useState<"orderDate" | "createdAt" | "packageEnd">("orderDate")
  const [startDate, setStartDate] = useState(() => getMonthRangeStr(0).start)
  const [endDate, setEndDate] = useState(today)
  const [organizationId, setOrganizationId] = useState("ALL")
  const [branchId, setBranchId] = useState("ALL")
  const [status, setStatus] = useState("ALL")
  const [paymentMode, setPaymentMode] = useState("ALL")
  const [planId, setPlanId] = useState("ALL")
  const [packageId, setPackageId] = useState("ALL")
  const [resellerFilter, setResellerFilter] = useState("ALL")
  const [accountSync, setAccountSync] = useState("ALL")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)

  const [data, setData] = useState<InvoiceReportResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState<string | null>(null)

  const buildQueryParams = useCallback(
    (extra: Record<string, string> = {}) => {
      const p = new URLSearchParams()
      p.set("dateField", dateField)
      p.set("startDate", startDate || "ALL")
      p.set("endDate", endDate || "ALL")
      if (organizationId !== "ALL") p.set("organizationId", organizationId)
      if (branchId !== "ALL") p.set("branchId", branchId)
      if (status !== "ALL") p.set("status", status)
      if (paymentMode !== "ALL") p.set("paymentMode", paymentMode)
      if (planId !== "ALL") p.set("planId", planId)
      if (packageId !== "ALL") p.set("packageId", packageId)
      if (resellerFilter !== "ALL") p.set("resellerFilter", resellerFilter)
      if (accountSync !== "ALL") p.set("accountSync", accountSync)
      if (search.trim()) p.set("search", search.trim())
      if (!extra.format || extra.format === "json") {
        p.set("page", String(page))
        p.set("limit", "25")
      }
      Object.entries(extra).forEach(([k, v]) => p.set(k, v))
      return p
    },
    [dateField, startDate, endDate, organizationId, branchId, status, paymentMode, planId, packageId, resellerFilter, accountSync, search, page]
  )

  const fetchReport = useCallback(async () => {
    setLoading(true)
    try {
      const qs = buildQueryParams({ format: "json" }).toString()
      const res = await apiRequest<{ success: boolean; data: InvoiceReportResponse }>(`/reports/invoices?${qs}`)
      if (res?.data) setData(res.data)
    } catch (err: any) {
      toast.error(err?.message || "Failed to load billing invoice report")
    } finally {
      setLoading(false)
    }
  }, [buildQueryParams])

  useEffect(() => {
    fetchReport()
  }, [fetchReport])

  const applyDatePreset = (preset: typeof datePreset) => {
    setDatePreset(preset)
    setPage(1)
    if (preset === "today") {
      setStartDate(today)
      setEndDate(today)
    } else if (preset === "yesterday") {
      const y = shiftDaysStr(-1)
      setStartDate(y)
      setEndDate(y)
    } else if (preset === "last7") {
      setStartDate(shiftDaysStr(-6))
      setEndDate(today)
    } else if (preset === "this_month") {
      const r = getMonthRangeStr(0)
      setStartDate(r.start)
      setEndDate(r.end)
    } else if (preset === "last_month") {
      const r = getMonthRangeStr(-1)
      setStartDate(r.start)
      setEndDate(r.end)
    } else if (preset === "all") {
      setStartDate("")
      setEndDate("")
    }
  }

  const resetAllFilters = () => {
    const r = getMonthRangeStr(0)
    setDatePreset("this_month")
    setDateField("orderDate")
    setStartDate(r.start)
    setEndDate(today)
    setOrganizationId("ALL")
    setBranchId("ALL")
    setStatus("ALL")
    setPaymentMode("ALL")
    setPlanId("ALL")
    setPackageId("ALL")
    setResellerFilter("ALL")
    setAccountSync("ALL")
    setSearch("")
    setPage(1)
  }

  const handleExport = async (fmt: "csv" | "excel" | "pdf") => {
    if (!canExport) return toast.error("Export permission is disabled for your role.")
    setExporting(fmt)
    try {
      const qs = buildQueryParams({ format: fmt, withItems: String(withItems) }).toString()
      const base = getDynamicBaseUrl().replace(/\/+$/, "")
      const response = await fetch(`${base}/reports/invoices?${qs}`, {
        method: "GET",
        credentials: "include",
        headers: {
          "x-selected-branch-id": typeof window !== "undefined" ? localStorage.getItem("selected-branch-id") || "" : "",
        },
      })
      if (!response.ok) throw new Error("Failed to export billing invoice report")
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      const ext = fmt === "excel" ? "xlsx" : fmt
      a.download = `billing_invoices_report_${startDate || "all"}_${endDate || today}.${ext}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success(`Billing Invoices Report exported as ${fmt.toUpperCase()}`)
    } catch (err: any) {
      toast.error(err?.message || "Export failed")
    } finally {
      setExporting(null)
    }
  }

  const filteredSubBranches = useMemo(() => {
    const subs = data?.filterOptions?.subBranches || []
    if (organizationId === "ALL") return subs
    return subs.filter((b) => String(b.parentId) === organizationId)
  }, [data, organizationId])

  const filteredPackages = useMemo(() => {
    const pkgs = data?.filterOptions?.packages || []
    if (planId === "ALL") return pkgs
    return pkgs.filter((p) => String(p.planId) === planId)
  }, [data, planId])

  const summary = data?.summary

  const renderStatusBadge = (st: string) => {
    switch (st) {
      case "PAID":
        return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-0">Paid</Badge>
      case "CREDIT":
        return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-0">Credit</Badge>
      case "OVERDUE":
        return <Badge className="bg-red-500/15 text-red-700 dark:text-red-300 border-0">Overdue</Badge>
      case "CANCELLED":
        return <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-300 border-0">Cancelled</Badge>
      default:
        return <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border-0">Pending</Badge>
    }
  }

  return (
    <DashboardLayout>
      <div className="w-full px-4 py-6 space-y-5">
        <PageHeader
          title={pageOverride?.title || "Billing Invoices Report"}
          description={pageOverride?.description || "Generate detailed invoice reports across organizations, branches, dates, statuses, invoice numbers, and amounts"}
          actions={[
            { label: "Reports Hub", href: "/reports", variant: "outline" },
            ...(showPrintInvoice ? [{ label: "Print", onClick: () => window.print(), icon: <Printer className="h-4 w-4" />, variant: "outline" as const }] : []),
          ]}
        />

        {/* KPI Cards */}
        {showSummary && (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <CardContainer title="Total Billed">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xl font-bold">NPR {formatNPR(summary?.totalAmount)}</div>
                <div className="text-xs text-muted-foreground">{summary?.totalCount ?? 0} Invoices</div>
              </div>
              <FileText className="h-6 w-6 text-indigo-500" />
            </div>
          </CardContainer>
          <CardContainer title="Paid Amount">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400">NPR {formatNPR(summary?.paidAmount)}</div>
                <div className="text-xs text-muted-foreground">{summary?.paidCount ?? 0} Paid</div>
              </div>
              <Banknote className="h-6 w-6 text-emerald-500" />
            </div>
          </CardContainer>
          <CardContainer title="Credit Invoices">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xl font-bold text-amber-600 dark:text-amber-400">NPR {formatNPR(summary?.creditAmount)}</div>
                <div className="text-xs text-muted-foreground">{summary?.creditCount ?? 0} Credit</div>
              </div>
              <CreditCard className="h-6 w-6 text-amber-500" />
            </div>
          </CardContainer>
          <CardContainer title="Pending Amount">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xl font-bold text-blue-600 dark:text-blue-400">NPR {formatNPR(summary?.pendingAmount)}</div>
                <div className="text-xs text-muted-foreground">{summary?.pendingCount ?? 0} Pending</div>
              </div>
              <Clock className="h-6 w-6 text-blue-500" />
            </div>
          </CardContainer>
          <CardContainer title="Overdue Amount">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xl font-bold text-red-600 dark:text-red-400">NPR {formatNPR(summary?.overdueAmount)}</div>
                <div className="text-xs text-muted-foreground">{summary?.overdueCount ?? 0} Overdue</div>
              </div>
              <Clock className="h-6 w-6 text-red-500" />
            </div>
          </CardContainer>
          <CardContainer title="Total Discount">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xl font-bold text-purple-600 dark:text-purple-400">NPR {formatNPR(summary?.totalDiscount)}</div>
                <div className="text-xs text-muted-foreground">{summary?.cancelledCount ?? 0} Cancelled</div>
              </div>
              <Percent className="h-6 w-6 text-purple-500" />
            </div>
          </CardContainer>
        </div>
        )}

        {/* Filter Panel */}
        <CardContainer
          title="Invoice Report Filters & Export"
          description="Filter billing invoices by organization, branch, date range, payment status, reseller tag, or invoice number"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
              <div className="flex flex-wrap gap-1.5">
                {([
                  ["today", "Today"],
                  ["yesterday", "Yesterday"],
                  ["last7", "Last 7 Days"],
                  ["this_month", "This Month"],
                  ["last_month", "Last Month"],
                  ["all", "All Dates"],
                ] as const).map(([key, label]) => (
                  <Button
                    key={key}
                    type="button"
                    size="sm"
                    variant={datePreset === key ? "default" : "outline"}
                    onClick={() => applyDatePreset(key)}
                    className="h-8 text-xs"
                  >
                    {label}
                  </Button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setFiltersOpen(v => !v)} className="h-8 text-xs gap-1">
                  <Filter className="h-3.5 w-3.5" />
                  {filtersOpen ? "Hide Filters" : "Show Filters"}
                  {filtersOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={resetAllFilters} className="h-8 text-xs gap-1">
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={fetchReport} disabled={loading} className="h-8 text-xs gap-1">
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
                </Button>
              </div>
            </div>

            {filtersOpen && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-border print:hidden">
                <div className="space-y-1">
                  <Label className="text-xs">Search (Invoice #, Order ID, Customer)</Label>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                      placeholder="INV-29129, username, phone..."
                      className="pl-8 h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Date Field</Label>
                  <Select value={dateField} onValueChange={(v: any) => { setDateField(v); setPage(1) }}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="orderDate">Billing / Order Date</SelectItem>
                      <SelectItem value="createdAt">Created Timestamp</SelectItem>
                      <SelectItem value="packageEnd">Due / Expiry Date</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Start Date</Label>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => { setStartDate(e.target.value); setDatePreset("custom"); setPage(1) }}
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">End Date</Label>
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => { setEndDate(e.target.value); setDatePreset("custom"); setPage(1) }}
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Organization</Label>
                  <SearchableSelect
                    options={[
                      { value: "ALL", label: "All Organizations" },
                      ...(data?.filterOptions?.organizations || []).map(o => ({ value: String(o.id), label: o.name }))
                    ]}
                    value={organizationId}
                    onValueChange={(v) => {
                      const val = (Array.isArray(v) ? v[0] : v) || "ALL"
                      setOrganizationId(val)
                      setBranchId("ALL")
                      setPage(1)
                    }}
                    placeholder="Search organization..."
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Branch / Sub-Branch</Label>
                  <SearchableSelect
                    options={[
                      { value: "ALL", label: "All Branches" },
                      ...filteredSubBranches.map(b => ({ value: String(b.id), label: b.name }))
                    ]}
                    value={branchId}
                    onValueChange={(v) => { setBranchId((Array.isArray(v) ? v[0] : v) || "ALL"); setPage(1) }}
                    placeholder="Search branch..."
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Invoice Status</Label>
                  <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1) }}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Statuses</SelectItem>
                      <SelectItem value="PAID">Paid</SelectItem>
                      <SelectItem value="CREDIT">Credit</SelectItem>
                      <SelectItem value="PENDING">Pending</SelectItem>
                      <SelectItem value="OVERDUE">Overdue</SelectItem>
                      <SelectItem value="CANCELLED">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Payment Mode</Label>
                  <SearchableSelect
                    options={[
                      { value: "ALL", label: "All Payment Modes" },
                      ...(data?.filterOptions?.paymentModes || []).map(m => ({ value: m, label: m }))
                    ]}
                    value={paymentMode}
                    onValueChange={(v) => { setPaymentMode((Array.isArray(v) ? v[0] : v) || "ALL"); setPage(1) }}
                    placeholder="Search payment mode..."
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Internet Plan</Label>
                  <SearchableSelect
                    options={[
                      { value: "ALL", label: "All Plans" },
                      ...(data?.filterOptions?.plans || []).map(p => ({ value: String(p.id), label: p.planName }))
                    ]}
                    value={planId}
                    onValueChange={(v) => { setPlanId((Array.isArray(v) ? v[0] : v) || "ALL"); setPackageId("ALL"); setPage(1) }}
                    placeholder="Search plan..."
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Package Duration</Label>
                  <SearchableSelect
                    options={[
                      { value: "ALL", label: "All Packages" },
                      ...filteredPackages.map(p => ({ value: String(p.id), label: `${p.packageName}${p.packageDuration ? ` (${p.packageDuration})` : ""}` }))
                    ]}
                    value={packageId}
                    onValueChange={(v) => { setPackageId((Array.isArray(v) ? v[0] : v) || "ALL"); setPage(1) }}
                    placeholder="Search package..."
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Reseller Tag</Label>
                  <Select value={resellerFilter} onValueChange={(v) => { setResellerFilter(v); setPage(1) }}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All (Reseller &amp; Standard)</SelectItem>
                      <SelectItem value="RESELLER">Reseller Only</SelectItem>
                      <SelectItem value="STANDARD">Standard Only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {canViewAccountingUrl && (
                <div className="space-y-1">
                  <Label className="text-xs">Accounting Sync</Label>
                  <Select value={accountSync} onValueChange={(v) => { setAccountSync(v); setPage(1) }}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All</SelectItem>
                      <SelectItem value="SENT">Synced to Accounting</SelectItem>
                      <SelectItem value="NOT_SENT">Not Synced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                )}
              </div>
            )}

            {/* View Switcher & Exports */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border print:hidden">
              <div className="flex flex-wrap gap-1.5">
                {([
                  ...(showTable ? [["detailed", "Invoice List", FileText] as const] : []),
                  ...(showByOrgBranch ? [["org_branch", "By Organization / Branch", Building2] as const] : []),
                  ...(showByPaymentMode ? [["payment_mode", "By Payment Mode", CreditCard] as const] : []),
                  ...(showByDate ? [["date_wise", "By Date", Calendar] as const] : []),
                ]).map(([key, label, Icon]) => (
                  <Button
                    key={key}
                    type="button"
                    size="sm"
                    variant={activeView === key ? "default" : "outline"}
                    onClick={() => setActiveView(key)}
                    className="h-8 text-xs gap-1.5"
                  >
                    <Icon className="h-3.5 w-3.5" /> {label}
                  </Button>
                ))}
              </div>

              {canExport && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer mr-2">
                    <input
                      type="checkbox"
                      checked={withItems}
                      onChange={(e) => setWithItems(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Include Line Items
                  </label>
                  <Button size="sm" variant="outline" onClick={() => handleExport("csv")} disabled={exporting !== null} className="h-8 text-xs gap-1.5">
                    {exporting === "csv" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />}
                    CSV
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleExport("excel")} disabled={exporting !== null} className="h-8 text-xs gap-1.5">
                    {exporting === "excel" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5 text-blue-600" />}
                    Excel
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleExport("pdf")} disabled={exporting !== null} className="h-8 text-xs gap-1.5">
                    {exporting === "pdf" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5 text-rose-600" />}
                    PDF
                  </Button>
                </div>
              )}
            </div>
          </div>
        </CardContainer>

        {/* Results Table */}
        <CardContainer
          title={
            activeView === "detailed"
              ? `Billing Invoices (${data?.pagination?.total ?? 0})`
              : activeView === "org_branch"
                ? "Organization & Branch Breakdown"
                : activeView === "payment_mode"
                  ? "Payment Mode Breakdown"
                  : "Daily Invoice Summary"
          }
        >
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : activeView === "detailed" ? (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {showColInv && <TableHead>Invoice No</TableHead>}
                      {showColDate && <TableHead>Billing Date</TableHead>}
                      {showColCust && <TableHead>Customer</TableHead>}
                      {showColOrg && <TableHead>Organization / Branch</TableHead>}
                      {showColPkg && <TableHead>Plan / Package</TableHead>}
                      {showColDisc && <TableHead className="text-right">Discount</TableHead>}
                      {showColAmt && <TableHead className="text-right">Amount</TableHead>}
                      {showColStatus && <TableHead>Status</TableHead>}
                      {showColPayMode && <TableHead>Payment Mode</TableHead>}
                      {showColAcc && <TableHead>Accounting</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(data?.rows || []).length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={10} className="text-center py-12 text-muted-foreground">
                          No billing invoices found matching selected filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      (data?.rows || []).map((row) => (
                        <TableRow key={row.id}>
                          {showColInv && (
                            <TableCell className="font-mono text-xs">
                              {isReportColumnAllowed("invoices", "invoiceNumber") && (
                                <div className="font-semibold text-foreground">{row.invoiceNumber}</div>
                              )}
                              {isReportColumnAllowed("invoices", "orderId") && (
                                <div className="text-[11px] text-muted-foreground">Order {row.orderId}</div>
                              )}
                            </TableCell>
                          )}
                          {showColDate && (
                            <TableCell className="text-xs">
                              {isReportColumnAllowed("invoices", "billingDate") && (
                                <div>{row.orderDate ? new Date(row.orderDate).toLocaleDateString() : "—"}</div>
                              )}
                              {isReportColumnAllowed("invoices", "dueDate") && row.dueDate && (
                                <div className="text-[11px] text-muted-foreground">Due: {new Date(row.dueDate).toLocaleDateString()}</div>
                              )}
                            </TableCell>
                          )}
                          {showColCust && (
                            <TableCell className="text-xs">
                              {isReportColumnAllowed("invoices", "customerName") && (
                                <Link href={`/customers/${row.customerId}`} className="font-semibold text-primary hover:underline">
                                  {row.customerName}
                                </Link>
                              )}
                              <div className="text-[11px] text-muted-foreground">
                                {isReportColumnAllowed("invoices", "username") ? (row.username || row.customerUniqueId) : ""}
                                {isReportColumnAllowed("invoices", "phone") ? ` • ${row.phone || "—"}` : ""}
                              </div>
                            </TableCell>
                          )}
                          {showColOrg && (
                            <TableCell className="text-xs">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span>{row.orgBranchLabel}</span>
                                {row.isReseller && (
                                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
                                    <Tag className="h-2.5 w-2.5 mr-0.5" /> Reseller
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                          )}
                          {showColPkg && <TableCell className="text-xs">{row.packageLabel}</TableCell>}
                          {showColDisc && (
                            <TableCell className="text-right text-xs text-amber-600 dark:text-amber-400">
                              {row.discountAmount > 0 ? `NPR ${formatNPR(row.discountAmount)}` : "—"}
                            </TableCell>
                          )}
                          {showColAmt && <TableCell className="text-right text-xs font-bold">NPR {formatNPR(row.totalAmount)}</TableCell>}
                          {showColStatus && <TableCell>{renderStatusBadge(row.status)}</TableCell>}
                          {showColPayMode && <TableCell className="text-xs font-medium">{row.paymentMode}</TableCell>}
                          {showColAcc && (
                            <TableCell className="text-xs">
                              <div className="space-y-1">
                                {row.accountingInvoiceId ? (
                                  <div className="space-y-0.5">
                                    <div className="font-medium">{row.accountingProvider} #{row.accountingInvoiceId}</div>
                                    {showPrintInvoice && row.accountingInvoiceUrl && (
                                      <a href={row.accountingInvoiceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline">
                                        Print <ExternalLink className="h-2.5 w-2.5" />
                                      </a>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-muted-foreground">—</span>
                                )}
                                {showAccountingLogs && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
                                    onClick={() => setApiLogsTarget({ orderId: row.id, label: row.invoiceNumber })}
                                  >
                                    <Code2 className="mr-1 h-3 w-3" /> API Logs
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {(data?.pagination?.totalPages || 1) > 1 && (
                <div className="flex items-center justify-between pt-2 border-t border-border print:hidden">
                  <span className="text-xs text-muted-foreground">
                    Page {data?.pagination?.page} of {data?.pagination?.totalPages} ({data?.pagination?.total} invoices)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" disabled={page >= (data?.pagination?.totalPages || 1)} onClick={() => setPage(p => p + 1)}>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : activeView === "org_branch" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Organization</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead className="text-right">Invoices</TableHead>
                  <TableHead className="text-right">Total Billed</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Credit</TableHead>
                  <TableHead className="text-right">Pending / Overdue</TableHead>
                  <TableHead className="text-right">Discount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.breakdowns?.byOrganizationBranch || []).map((row, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-1.5">
                        {row.organizationName}
                        {row.isReseller && <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-amber-500/15 text-amber-700 border-amber-500/30">Reseller</Badge>}
                      </div>
                    </TableCell>
                    <TableCell>{row.branchName}</TableCell>
                    <TableCell className="text-right">{row.count}</TableCell>
                    <TableCell className="text-right font-bold">NPR {formatNPR(row.totalAmount)}</TableCell>
                    <TableCell className="text-right text-emerald-600">NPR {formatNPR(row.paidAmount)}</TableCell>
                    <TableCell className="text-right text-amber-600">NPR {formatNPR(row.creditAmount)}</TableCell>
                    <TableCell className="text-right text-blue-600">NPR {formatNPR(row.pendingAmount)}</TableCell>
                    <TableCell className="text-right text-muted-foreground">NPR {formatNPR(row.discount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : activeView === "payment_mode" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Payment Mode</TableHead>
                  <TableHead className="text-right">Invoices</TableHead>
                  <TableHead className="text-right">Total Amount</TableHead>
                  <TableHead className="text-right">Discount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.breakdowns?.byPaymentMode || []).map((row, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="font-medium">{row.paymentMode}</TableCell>
                    <TableCell className="text-right">{row.count}</TableCell>
                    <TableCell className="text-right font-bold">NPR {formatNPR(row.amount)}</TableCell>
                    <TableCell className="text-right text-muted-foreground">NPR {formatNPR(row.discount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Invoices</TableHead>
                  <TableHead className="text-right">Total Billed</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Credit</TableHead>
                  <TableHead className="text-right">Pending / Overdue</TableHead>
                  <TableHead className="text-right">Discount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.breakdowns?.byDate || []).map((row, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="font-medium">{row.date}</TableCell>
                    <TableCell className="text-right">{row.count}</TableCell>
                    <TableCell className="text-right font-bold">NPR {formatNPR(row.totalAmount)}</TableCell>
                    <TableCell className="text-right text-emerald-600">NPR {formatNPR(row.paidAmount)}</TableCell>
                    <TableCell className="text-right text-amber-600">NPR {formatNPR(row.creditAmount)}</TableCell>
                    <TableCell className="text-right text-blue-600">NPR {formatNPR(row.pendingAmount)}</TableCell>
                    <TableCell className="text-right text-muted-foreground">NPR {formatNPR(row.discount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContainer>
      </div>

      <AccountingApiLogsDialog
        orderId={apiLogsTarget?.orderId ?? null}
        invoiceLabel={apiLogsTarget?.label}
        open={Boolean(apiLogsTarget)}
        onOpenChange={(open) => { if (!open) setApiLogsTarget(null) }}
      />
    </DashboardLayout>
  )
}
