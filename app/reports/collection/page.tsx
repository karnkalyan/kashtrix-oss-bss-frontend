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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  BarChart3,
  Filter,
  Search,
  RefreshCw,
  FileSpreadsheet,
  FileText,
  Download,
  Flag,
  Banknote,
  CreditCard,
  Clock,
  Percent,
  Columns,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  ListTree,
  Building2,
  Package,
  Calendar,
  Wallet,
  RotateCcw,
} from "lucide-react"
import { apiRequest, getDynamicBaseUrl } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import { usePlatformCustomization } from "@/contexts/PlatformCustomizationContext"
import { toast } from "react-hot-toast"

interface CollectionRow {
  id: number
  orderDate: string
  createdAt: string
  dateKey: string
  customerId: number
  customerUniqueId: string
  customerName: string
  username: string
  phone: string
  organizationId: number | null
  organizationName: string
  subBranchId: number | null
  subBranchName: string | null
  orgBranchLabel: string
  invoiceId: string
  receiptNo: string
  planId: number | null
  planName: string
  packageId: number | null
  packageName: string
  duration: string
  packageLabel: string
  totalAmount: number
  cashAmount: number
  creditAmount: number
  remainingAmount: number
  discountAmount: number
  paymentMode: string
  isPaid: boolean
  paymentStatus: string
  rechargeType: "NEW" | "RENEW"
  isNonBillable: boolean
  accountSynced: boolean
  packageEnd: string | null
  remarks: string
  items: Array<{ id: number; itemName: string; referenceId: string | null; itemPrice: number }>
}

interface ReportResponse {
  isGlobal: boolean
  summary: {
    totalCount: number
    newCount: number
    renewCount: number
    totalSales: number
    cashAmount: number
    creditAmount: number
    remainingAmount: number
    totalDiscount: number
  }
  rows: CollectionRow[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
  breakdowns: {
    byOrganizationBranch: Array<{
      organizationName: string
      subBranchName: string
      label: string
      count: number
      newCount: number
      renewCount: number
      sales: number
      cash: number
      credit: number
      discount: number
    }>
    byPlanPackage: Array<{
      planName: string
      packageName: string
      duration: string
      count: number
      newCount: number
      renewCount: number
      sales: number
      cash: number
      credit: number
      discount: number
    }>
    byPaymentMode: Array<{ paymentMode: string; count: number; amount: number; discount: number }>
    byDate: Array<{
      date: string
      count: number
      newCount: number
      renewCount: number
      sales: number
      cash: number
      credit: number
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
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function shiftDaysStr(deltaDays: number): string {
  const d = new Date()
  d.setDate(d.getDate() + deltaDays)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function getMonthRangeStr(offsetMonths = 0): { start: string; end: string } {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1)
  const end =
    offsetMonths === 0
      ? now
      : new Date(now.getFullYear(), now.getMonth() + offsetMonths + 1, 0)
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
  return { start: fmt(start), end: fmt(end) }
}

function formatNPR(value: number | null | undefined): string {
  const num = Number(value || 0)
  return num.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })
}

const DEFAULT_COLUMNS = {
  createdDate: true,
  customer: true,
  username: true,
  mobile: true,
  orgBranch: true,
  invoiceNo: true,
  package: true,
  invoiceAmt: true,
  discount: true,
  paymentMode: true,
  paymentStatus: true,
  type: true,
  newExpiry: true,
  accountSync: true,
  remarks: false,
}

type ColumnKey = keyof typeof DEFAULT_COLUMNS

const COLUMN_LABELS: Record<ColumnKey, string> = {
  createdDate: "Created Date",
  customer: "Customer",
  username: "Username",
  mobile: "Primary Mobile",
  orgBranch: "Organization / Branch",
  invoiceNo: "Invoice / Receipt #",
  package: "Plan / Package",
  invoiceAmt: "Invoice Amt",
  discount: "Discount",
  paymentMode: "Payment Mode",
  paymentStatus: "Payment",
  type: "Type (New/Renew)",
  newExpiry: "New Expiry Date",
  accountSync: "Account Sync",
  remarks: "Remarks",
}

export default function CollectionRechargeReportPage() {
  const { isPlatformSuperAdmin, hasPermission } = useAuth()
  const { isPageItemPermitted, getPageOverride, isReportColumnAllowed } = usePlatformCustomization()
  const pageOverride = getPageOverride("/reports/collection")
  const showSummary = isPageItemPermitted("reports_collection", "summary")
  const showByOrgBranch = isPageItemPermitted("reports_collection", "byOrgBranch")
  const showByPlanPackage = isPageItemPermitted("reports_collection", "byPlanPackage")
  const showByPaymentMode = isPageItemPermitted("reports_collection", "byPaymentMode")
  const showByDate = isPageItemPermitted("reports_collection", "byDate")
  const showTable = isPageItemPermitted("reports_collection", "table")
  const canExport =
    (isPlatformSuperAdmin || (hasPermission("export_data") && !hasPermission("customer_disable_excel_export_report"))) &&
    isPageItemPermitted("reports_collection", "export")

  const colMapToBackend: Record<ColumnKey, string> = {
    createdDate: "date",
    customer: "customerName",
    username: "username",
    mobile: "phone",
    orgBranch: "orgBranch",
    invoiceNo: "invoiceNo",
    package: "packageName",
    invoiceAmt: "invoiceAmt",
    discount: "discount",
    paymentMode: "paymentMode",
    paymentStatus: "paymentStatus",
    type: "type",
    newExpiry: "newExpiry",
    accountSync: "accountSync",
    remarks: "remarks",
  }
  const colAllowed = (col: ColumnKey) => isReportColumnAllowed("collections", colMapToBackend[col])

  const today = useMemo(() => getTodayStr(), [])

  // Category & Report View tabs
  const [category, setCategory] = useState<"all" | "internet" | "non_billable" | "cancelled">("all")
  const [activeView, setActiveView] = useState<"detailed" | "org_branch" | "plan_package" | "payment_mode" | "date_wise">("detailed")
  const [filtersOpen, setFiltersOpen] = useState(true)
  const [withItems, setWithItems] = useState(false)
  const [visibleCols, setVisibleCols] = useState<Record<ColumnKey, boolean>>(DEFAULT_COLUMNS)

  // Filters (Default = Today's Recharges & Collection)
  const [datePreset, setDatePreset] = useState<"today" | "yesterday" | "last7" | "this_month" | "last_month" | "all" | "custom">("today")
  const [dateField, setDateField] = useState<"orderDate" | "createdAt">("orderDate")
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState(today)
  const [companyScope, setCompanyScope] = useState<"all" | "company_direct" | "org_branch">("all")
  const [organizationId, setOrganizationId] = useState("ALL")
  const [branchId, setBranchId] = useState("ALL")
  const [planId, setPlanId] = useState("ALL")
  const [packageId, setPackageId] = useState("ALL")
  const [orderType, setOrderType] = useState("ALL")
  const [paymentStatus, setPaymentStatus] = useState("ALL")
  const [paymentMode, setPaymentMode] = useState("ALL")
  const [accountSync, setAccountSync] = useState("ALL")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)

  const [data, setData] = useState<ReportResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState<string | null>(null)

  const buildQueryParams = useCallback(
    (extra: Record<string, string> = {}) => {
      const p = new URLSearchParams()
      p.set("category", category)
      p.set("dateField", dateField)
      if (startDate) p.set("startDate", startDate)
      else p.set("startDate", "ALL")
      if (endDate) p.set("endDate", endDate)
      else p.set("endDate", "ALL")
      if (companyScope !== "all") p.set("companyScope", companyScope)
      if (organizationId !== "ALL") p.set("organizationId", organizationId)
      if (branchId !== "ALL") p.set("branchId", branchId)
      if (planId !== "ALL") p.set("planId", planId)
      if (packageId !== "ALL") p.set("packageId", packageId)
      if (orderType !== "ALL") p.set("orderType", orderType)
      if (paymentStatus !== "ALL") p.set("paymentStatus", paymentStatus)
      if (paymentMode !== "ALL") p.set("paymentMode", paymentMode)
      if (accountSync !== "ALL") p.set("accountSync", accountSync)
      if (search.trim()) p.set("search", search.trim())
      if (!extra.format || extra.format === "json") {
        p.set("page", String(page))
        p.set("limit", "25")
      }
      Object.entries(extra).forEach(([k, v]) => p.set(k, v))
      return p
    },
    [
      category,
      dateField,
      startDate,
      endDate,
      companyScope,
      organizationId,
      branchId,
      planId,
      packageId,
      orderType,
      paymentStatus,
      paymentMode,
      accountSync,
      search,
      page,
    ]
  )

  const fetchReport = useCallback(async () => {
    setLoading(true)
    try {
      const qs = buildQueryParams({ format: "json" }).toString()
      const res = await apiRequest<{ success: boolean; data: ReportResponse }>(`/reports/collections?${qs}`)
      if (res?.data) {
        setData(res.data)
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load collection report")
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
      const t = getTodayStr()
      setStartDate(t)
      setEndDate(t)
    } else if (preset === "yesterday") {
      const y = shiftDaysStr(-1)
      setStartDate(y)
      setEndDate(y)
    } else if (preset === "last7") {
      setStartDate(shiftDaysStr(-6))
      setEndDate(getTodayStr())
    } else if (preset === "this_month") {
      const { start, end } = getMonthRangeStr(0)
      setStartDate(start)
      setEndDate(end)
    } else if (preset === "last_month") {
      const { start, end } = getMonthRangeStr(-1)
      setStartDate(start)
      setEndDate(end)
    } else if (preset === "all") {
      setStartDate("")
      setEndDate("")
    }
  }

  const resetAllFilters = () => {
    const t = getTodayStr()
    setCategory("all")
    setDatePreset("today")
    setDateField("orderDate")
    setStartDate(t)
    setEndDate(t)
    setCompanyScope("all")
    setOrganizationId("ALL")
    setBranchId("ALL")
    setPlanId("ALL")
    setPackageId("ALL")
    setOrderType("ALL")
    setPaymentStatus("ALL")
    setPaymentMode("ALL")
    setAccountSync("ALL")
    setSearch("")
    setPage(1)
  }

  const handleExport = async (format: "xlsx" | "csv" | "pdf", includeItemsFlag = withItems) => {
    if (!canExport) return toast.error("Export permission is required")
    const key = `${format}_${includeItemsFlag ? "items" : "std"}`
    setExporting(key)
    try {
      const qs = buildQueryParams({
        format,
        withItems: includeItemsFlag ? "true" : "false",
      }).toString()
      const base = getDynamicBaseUrl().replace(/\/+$/, "")
      const res = await fetch(`${base}/reports/collections?${qs}`, {
        method: "GET",
        credentials: "include",
        headers: {
          "x-selected-branch-id":
            typeof window !== "undefined" ? localStorage.getItem("selected-branch-id") || "" : "",
        },
      })
      if (!res.ok) {
        const errPayload = await res.json().catch(() => null)
        throw new Error(errPayload?.error || "Export failed")
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      const rangeLabel = startDate && endDate ? `${startDate}_to_${endDate}` : "all_dates"
      a.download = `collection_report_${rangeLabel}${includeItemsFlag ? "_with_items" : ""}.${format}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success(`Exported ${format.toUpperCase()} report successfully`)
    } catch (err: any) {
      toast.error(err?.message || "Failed to export report")
    } finally {
      setExporting(null)
    }
  }

  const opts = data?.filterOptions
  const orgSelectOptions = useMemo(
    () => [
      { value: "ALL", label: "All Organizations" },
      ...(opts?.organizations || []).map((o) => ({
        value: String(o.id),
        label: o.code ? `${o.name} (${o.code})` : o.name,
      })),
    ],
    [opts?.organizations]
  )

  const branchSelectOptions = useMemo(() => {
    const subs = (opts?.subBranches || []).filter(
      (b) => organizationId === "ALL" || String(b.parentId) === organizationId
    )
    return [
      { value: "ALL", label: "All Branches" },
      ...subs.map((b) => ({
        value: String(b.id),
        label: b.code ? `${b.name} (${b.code})` : b.name,
      })),
    ]
  }, [opts?.subBranches, organizationId])

  const planSelectOptions = useMemo(
    () => [
      { value: "ALL", label: "All Plans" },
      ...(opts?.plans || []).map((p) => ({ value: String(p.id), label: p.planName })),
    ],
    [opts?.plans]
  )

  const packageSelectOptions = useMemo(() => {
    const pkgs = (opts?.packages || []).filter(
      (p) => planId === "ALL" || String(p.planId) === planId
    )
    return [
      { value: "ALL", label: "All Packages" },
      ...pkgs.map((p) => ({
        value: String(p.id),
        label: p.packageDuration ? `${p.packageName} (${p.packageDuration})` : p.packageName,
      })),
    ]
  }, [opts?.packages, planId])

  const paymentModeOptions = useMemo(
    () => [
      { value: "ALL", label: "All Payment Modes" },
      ...(opts?.paymentModes || []).map((m) => ({ value: m, label: m })),
    ],
    [opts?.paymentModes]
  )

  const dateRangeTitle =
    startDate && endDate
      ? startDate === endDate
        ? startDate
        : `${startDate} to ${endDate}`
      : startDate
        ? `From ${startDate}`
        : endDate
          ? `Up to ${endDate}`
          : "All Dates"

  const summary = data?.summary || {
    totalCount: 0,
    newCount: 0,
    renewCount: 0,
    totalSales: 0,
    cashAmount: 0,
    creditAmount: 0,
    remainingAmount: 0,
    totalDiscount: 0,
  }

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <PageHeader
          title={pageOverride?.title || `Collection & Recharge Report — ${dateRangeTitle}`}
          description={pageOverride?.description || "Filter today's recharges or any date range by Organization, Branch, Company, Plan, Package, New/Renew, Paid/Credit, and Payment Mode."}
          icon={BarChart3}
          breadcrumbs={[
            { label: "Home", href: "/dashboard/overview" },
            { label: "Reports", href: "/reports" },
            { label: "Collection & Recharge Report" },
          ]}
          actions={[
            {
              label: "General Reports",
              href: "/reports",
              variant: "outline",
              icon: <FileText className="h-4 w-4" />,
            },
            {
              label: "Refresh",
              onClick: fetchReport,
              variant: "outline",
              icon: <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />,
            },
          ]}
        />

        {/* Category Pills + Quick Date Presets */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "All Collection" },
                { id: "internet", label: "Internet" },
                { id: "non_billable", label: "Non-Billable (Free / 100% Disc)" },
                { id: "cancelled", label: "Cancelled Invoices" },
              ] as const
            ).map((tab) => (
              <Button
                key={tab.id}
                size="sm"
                variant={category === tab.id ? "default" : "outline"}
                onClick={() => {
                  setCategory(tab.id)
                  setPage(1)
                }}
              >
                {tab.label}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "today", label: "Today" },
                { id: "yesterday", label: "Yesterday" },
                { id: "last7", label: "Last 7 Days" },
                { id: "this_month", label: "This Month" },
                { id: "last_month", label: "Last Month" },
                { id: "all", label: "All Dates" },
              ] as const
            ).map((preset) => (
              <Button
                key={preset.id}
                size="sm"
                variant={datePreset === preset.id ? "secondary" : "ghost"}
                className="h-7 px-2.5 text-xs"
                onClick={() => applyDatePreset(preset.id)}
              >
                {preset.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Collapsible Filters Card */}
        <CardContainer className="p-0" gradientColor="#3B82F6">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              className="flex items-center gap-2 text-sm font-semibold cursor-pointer"
            >
              <Filter className="h-4 w-4 text-primary" />
              Filters
              {filtersOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
            </button>
            <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={resetAllFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filters
            </Button>
          </div>

          {filtersOpen && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
              {/* Date Field */}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Date Filter Type</Label>
                <Select
                  value={dateField}
                  onValueChange={(v) => {
                    setDateField(v as "orderDate" | "createdAt")
                    setPage(1)
                  }}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="orderDate">Invoice Collections On</SelectItem>
                    <SelectItem value="createdAt">Created Date</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Start Date */}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">From Date</Label>
                <Input
                  type="date"
                  className="h-9 text-xs"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value)
                    setDatePreset("custom")
                    setPage(1)
                  }}
                />
              </div>

              {/* End Date */}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">To Date</Label>
                <Input
                  type="date"
                  className="h-9 text-xs"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value)
                    setDatePreset("custom")
                    setPage(1)
                  }}
                />
              </div>

              {/* Company Scope (Global only) */}
              {data?.isGlobal !== false && (
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Company / Scope</Label>
                  <Select
                    value={companyScope}
                    onValueChange={(v) => {
                      setCompanyScope(v as typeof companyScope)
                      setPage(1)
                    }}
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All (Company + Orgs)</SelectItem>
                      <SelectItem value="company_direct">Company Direct Only</SelectItem>
                      <SelectItem value="org_branch">Organizations & Branches</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Organization */}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Organization</Label>
                <SearchableSelect
                  options={orgSelectOptions}
                  value={organizationId}
                  onValueChange={(v) => {
                    setOrganizationId((typeof v === "string" ? v : v[0]) || "ALL")
                    setBranchId("ALL")
                    setPage(1)
                  }}
                  placeholder="All Organizations"
                />
              </div>

              {/* Sub-Branch */}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Branch / Sub-Branch</Label>
                <SearchableSelect
                  options={branchSelectOptions}
                  value={branchId}
                  onValueChange={(v) => {
                    setBranchId((typeof v === "string" ? v : v[0]) || "ALL")
                    setPage(1)
                  }}
                  placeholder="All Branches"
                />
              </div>

              {/* Plan */}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Plan</Label>
                <SearchableSelect
                  options={planSelectOptions}
                  value={planId}
                  onValueChange={(v) => {
                    setPlanId((typeof v === "string" ? v : v[0]) || "ALL")
                    setPackageId("ALL")
                    setPage(1)
                  }}
                  placeholder="All Plans"
                />
              </div>

              {/* Package */}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Package / Duration</Label>
                <SearchableSelect
                  options={packageSelectOptions}
                  value={packageId}
                  onValueChange={(v) => {
                    setPackageId((typeof v === "string" ? v : v[0]) || "ALL")
                    setPage(1)
                  }}
                  placeholder="All Packages"
                />
              </div>

              {/* New / Renew */}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">New / Renew</Label>
                <Select
                  value={orderType}
                  onValueChange={(v) => {
                    setOrderType(v)
                    setPage(1)
                  }}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All (New &amp; Renew)</SelectItem>
                    <SelectItem value="NEW">New Only</SelectItem>
                    <SelectItem value="RENEW">Renew Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Paid / Credit */}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Paid / Credit</Label>
                <Select
                  value={paymentStatus}
                  onValueChange={(v) => {
                    setPaymentStatus(v)
                    setPage(1)
                  }}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All (Paid &amp; Credit)</SelectItem>
                    <SelectItem value="PAID">Paid (Cash / Online)</SelectItem>
                    <SelectItem value="CREDIT">Credit (Unpaid)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Payment Mode */}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Payment Mode</Label>
                <SearchableSelect
                  options={paymentModeOptions}
                  value={paymentMode}
                  onValueChange={(v) => {
                    setPaymentMode(typeof v === "string" ? v : v[0] || "ALL")
                    setPage(1)
                  }}
                  placeholder="All Payment Modes"
                />
              </div>

              {/* Account Sent / Not Sent */}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Account Sync</Label>
                <Select
                  value={accountSync}
                  onValueChange={(v) => {
                    setAccountSync(v)
                    setPage(1)
                  }}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Account Sent / Not Sent</SelectItem>
                    <SelectItem value="SENT">Sent to Account</SelectItem>
                    <SelectItem value="NOT_SENT">Not Sent</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Search Box */}
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs text-muted-foreground">Search Customer / Username / Invoice #</Label>
                <div className="relative flex gap-2">
                  <div className="relative flex-1">
                    <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                    <Input
                      className="h-9 pl-8 text-xs"
                      placeholder="Name, PPPoE username, mobile, invoice #..."
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value)
                        setPage(1)
                      }}
                    />
                  </div>
                  <Button size="sm" className="h-9 px-3 gap-1" onClick={fetchReport}>
                    <Search className="h-3.5 w-3.5" />
                    Search
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContainer>

        {/* 6 KPI Summary Cards (Matching Screenshot) */}
        {showSummary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <CardContainer gradientColor="#6366F1" className="p-0">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <Flag className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground font-medium">Total Count</div>
                <div className="text-xl font-bold">{loading ? "—" : summary.totalCount}</div>
                <div className="text-[10px] text-muted-foreground">
                  New: {summary.newCount} · Renew: {summary.renewCount}
                </div>
              </div>
            </div>
          </CardContainer>

          <CardContainer gradientColor="#3B82F6" className="p-0">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <Banknote className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground font-medium">Sales (NRs)</div>
                <div className="text-xl font-bold text-blue-600 dark:text-blue-400">
                  {loading ? "—" : formatNPR(summary.totalSales)}
                </div>
              </div>
            </div>
          </CardContainer>

          <CardContainer gradientColor="#10B981" className="p-0">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground font-medium">Cash / Paid (NRs)</div>
                <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {loading ? "—" : formatNPR(summary.cashAmount)}
                </div>
              </div>
            </div>
          </CardContainer>

          <CardContainer gradientColor="#F59E0B" className="p-0">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground font-medium">Credit (NRs)</div>
                <div className="text-xl font-bold text-amber-600 dark:text-amber-400">
                  {loading ? "—" : formatNPR(summary.creditAmount)}
                </div>
              </div>
            </div>
          </CardContainer>

          <CardContainer gradientColor="#EF4444" className="p-0">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground font-medium">Rem. / Due (NRs)</div>
                <div className="text-xl font-bold text-rose-600 dark:text-rose-400">
                  {loading ? "—" : formatNPR(summary.remainingAmount)}
                </div>
              </div>
            </div>
          </CardContainer>

          <CardContainer gradientColor="#8B5CF6" className="p-0">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
                <Percent className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground font-medium">Disc. (NRs)</div>
                <div className="text-xl font-bold text-purple-600 dark:text-purple-400">
                  {loading ? "—" : formatNPR(summary.totalDiscount)}
                </div>
              </div>
            </div>
          </CardContainer>
        </div>
        )}

        {/* Report View Switcher + Column Setup + With Items + Export Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ...(showTable ? [{ id: "detailed", label: "Detailed Collection", icon: ListTree } as const] : []),
                ...(showByOrgBranch ? [{ id: "org_branch", label: "Org / Branch Summary", icon: Building2 } as const] : []),
                ...(showByPlanPackage ? [{ id: "plan_package", label: "Plan / Package Summary", icon: Package } as const] : []),
                ...(showByPaymentMode ? [{ id: "payment_mode", label: "Payment Mode Summary", icon: CreditCard } as const] : []),
                ...(showByDate ? [{ id: "date_wise", label: "Date-Wise Summary", icon: Calendar } as const] : []),
              ]
            ).map((v) => {
              const Icon = v.icon
              return (
                <Button
                  key={v.id}
                  size="sm"
                  variant={activeView === v.id ? "default" : "outline"}
                  className="gap-1.5 text-xs"
                  onClick={() => setActiveView(v.id)}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {v.label}
                </Button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeView === "detailed" && (
              <>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                      <Columns className="h-3.5 w-3.5" />
                      Column Setup
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-56 p-3">
                    <div className="text-xs font-semibold mb-2">Visible Columns</div>
                    <div className="space-y-1.5">
                      {(Object.keys(COLUMN_LABELS) as ColumnKey[]).filter(colAllowed).map((key) => (
                        <label key={key} className="flex items-center gap-2 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={visibleCols[key]}
                            onChange={(e) =>
                              setVisibleCols((prev) => ({ ...prev, [key]: e.target.checked }))
                            }
                            className="rounded"
                          />
                          {COLUMN_LABELS[key]}
                        </label>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>

                <Button
                  size="sm"
                  variant={withItems ? "default" : "outline"}
                  className="gap-1.5 text-xs"
                  onClick={() => setWithItems((v) => !v)}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  With Items
                </Button>
              </>
            )}

            {canExport && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5 text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                  disabled={Boolean(exporting)}
                  onClick={() => handleExport("xlsx", withItems)}
                >
                  {exporting?.startsWith("xlsx") ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                  )}
                  Excel{withItems ? " (Items)" : ""}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5 text-xs"
                  disabled={Boolean(exporting)}
                  onClick={() => handleExport("csv", withItems)}
                >
                  {exporting?.startsWith("csv") ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  CSV
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5 text-xs border-rose-500/40 text-rose-700 dark:text-rose-300"
                  disabled={Boolean(exporting)}
                  onClick={() => handleExport("pdf", withItems)}
                >
                  {exporting?.startsWith("pdf") ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FileText className="h-3.5 w-3.5" />
                  )}
                  PDF
                </Button>
              </>
            )}
          </div>
        </div>

        {/* ===================== VIEW 1: DETAILED COLLECTION TABLE ===================== */}
        {activeView === "detailed" && (
          <CardContainer className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {visibleCols.createdDate && colAllowed("createdDate") && <TableHead>Created Date</TableHead>}
                    {visibleCols.customer && colAllowed("customer") && <TableHead>Customer</TableHead>}
                    {visibleCols.username && colAllowed("username") && <TableHead>Username</TableHead>}
                    {visibleCols.mobile && colAllowed("mobile") && <TableHead>Primary Mobile</TableHead>}
                    {visibleCols.orgBranch && colAllowed("orgBranch") && <TableHead>Organization / Branch</TableHead>}
                    {visibleCols.invoiceNo && colAllowed("invoiceNo") && <TableHead>Invoice #</TableHead>}
                    {visibleCols.package && colAllowed("package") && <TableHead>Package</TableHead>}
                    {visibleCols.invoiceAmt && colAllowed("invoiceAmt") && <TableHead className="text-right">Invoice Amt</TableHead>}
                    {visibleCols.discount && colAllowed("discount") && <TableHead className="text-right">Disc.</TableHead>}
                    {visibleCols.paymentMode && colAllowed("paymentMode") && <TableHead>Payment Mode</TableHead>}
                    {visibleCols.paymentStatus && colAllowed("paymentStatus") && <TableHead>Payment</TableHead>}
                    {visibleCols.type && colAllowed("type") && <TableHead>Type</TableHead>}
                    {visibleCols.newExpiry && colAllowed("newExpiry") && <TableHead>New Expiry Date</TableHead>}
                    {visibleCols.accountSync && colAllowed("accountSync") && <TableHead>Account</TableHead>}
                    {visibleCols.remarks && colAllowed("remarks") && <TableHead>Remarks</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={15} className="text-center py-12 text-muted-foreground">
                        <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                        Loading collection report...
                      </TableCell>
                    </TableRow>
                  ) : !data?.rows?.length ? (
                    <TableRow>
                      <TableCell colSpan={15} className="text-center py-12 text-muted-foreground">
                        No collection or recharge records match the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.rows.map((r) => (
                      <React.Fragment key={r.id}>
                        <TableRow>
                          {visibleCols.createdDate && colAllowed("createdDate") && (
                            <TableCell className="text-xs whitespace-nowrap">
                              {new Date(r.orderDate || r.createdAt).toLocaleString()}
                            </TableCell>
                          )}
                          {visibleCols.customer && colAllowed("customer") && (
                            <TableCell className="text-xs font-medium whitespace-nowrap">
                              <Link
                                href={`/customers/${r.customerId}`}
                                className="text-primary hover:underline"
                              >
                                {r.customerName}
                              </Link>
                              <div className="text-[10px] text-muted-foreground">{r.customerUniqueId}</div>
                            </TableCell>
                          )}
                          {visibleCols.username && colAllowed("username") && (
                            <TableCell className="text-xs font-mono whitespace-nowrap">{r.username || "—"}</TableCell>
                          )}
                          {visibleCols.mobile && colAllowed("mobile") && (
                            <TableCell className="text-xs whitespace-nowrap">{r.phone || "—"}</TableCell>
                          )}
                          {visibleCols.orgBranch && colAllowed("orgBranch") && (
                            <TableCell className="text-xs whitespace-nowrap">{r.orgBranchLabel}</TableCell>
                          )}
                          {visibleCols.invoiceNo && colAllowed("invoiceNo") && (
                            <TableCell className="text-xs font-mono whitespace-nowrap">{r.receiptNo}</TableCell>
                          )}
                          {visibleCols.package && colAllowed("package") && (
                            <TableCell className="text-xs max-w-[220px]">
                              <div className="font-medium truncate" title={r.packageLabel}>
                                {r.planName}
                              </div>
                              <div className="text-[10px] text-muted-foreground truncate">
                                {r.packageName} {r.duration ? `(${r.duration})` : ""}
                              </div>
                            </TableCell>
                          )}
                          {visibleCols.invoiceAmt && colAllowed("invoiceAmt") && (
                            <TableCell className="text-right text-xs font-semibold whitespace-nowrap">
                              {formatNPR(r.totalAmount)}
                            </TableCell>
                          )}
                          {visibleCols.discount && colAllowed("discount") && (
                            <TableCell className="text-right text-xs text-purple-600 dark:text-purple-400 whitespace-nowrap">
                              {r.discountAmount > 0 ? formatNPR(r.discountAmount) : "0"}
                            </TableCell>
                          )}
                          {visibleCols.paymentMode && colAllowed("paymentMode") && (
                            <TableCell className="text-xs whitespace-nowrap">
                              <Badge variant="secondary" className="text-[10px]">
                                {r.paymentMode}
                              </Badge>
                            </TableCell>
                          )}
                          {visibleCols.paymentStatus && colAllowed("paymentStatus") && (
                            <TableCell className="text-xs whitespace-nowrap">
                              <Badge
                                variant="outline"
                                className={
                                  r.isPaid
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                }
                              >
                                {r.isPaid ? "Paid" : "Credit"}
                              </Badge>
                            </TableCell>
                          )}
                          {visibleCols.type && colAllowed("type") && (
                            <TableCell className="text-xs whitespace-nowrap">
                              <Badge
                                variant="outline"
                                className={
                                  r.rechargeType === "NEW"
                                    ? "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30"
                                    : "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30"
                                }
                              >
                                {r.rechargeType}
                              </Badge>
                            </TableCell>
                          )}
                          {visibleCols.newExpiry && colAllowed("newExpiry") && (
                            <TableCell className="text-xs whitespace-nowrap">
                              {r.packageEnd ? new Date(r.packageEnd).toLocaleDateString() : "—"}
                            </TableCell>
                          )}
                          {visibleCols.accountSync && colAllowed("accountSync") && (
                            <TableCell className="text-xs whitespace-nowrap">
                              <Badge variant={r.accountSynced ? "outline" : "secondary"} className="text-[10px]">
                                {r.accountSynced ? "Sent" : "Not Sent"}
                              </Badge>
                            </TableCell>
                          )}
                          {visibleCols.remarks && colAllowed("remarks") && (
                            <TableCell className="text-xs max-w-[180px] truncate" title={r.remarks}>
                              {r.remarks || "—"}
                            </TableCell>
                          )}
                        </TableRow>
                        {withItems && r.items.length > 0 && (
                          <TableRow className="bg-muted/20">
                            <TableCell colSpan={15} className="py-1.5 px-6 text-[11px] text-muted-foreground">
                              <span className="font-semibold mr-2">Items:</span>
                              {r.items.map((it) => `${it.itemName} (NPR ${formatNPR(it.itemPrice)})`).join("  ·  ")}
                            </TableCell>
                          </TableRow>
                        )}
                      </React.Fragment>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {data && data.pagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-4 mt-4 border-t text-xs">
                <span className="text-muted-foreground">
                  Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} records)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.pagination.page >= data.pagination.totalPages}
                    onClick={() => setPage((p) => Math.min(data.pagination.totalPages, p + 1))}
                  >
                    Next
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </CardContainer>
        )}

        {/* ===================== VIEW 2: ORGANIZATION / BRANCH SUMMARY ===================== */}
        {activeView === "org_branch" && (
          <CardContainer title="Organization & Branch Collection Summary" description={`Grouped totals for ${dateRangeTitle}`}>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Organization</TableHead>
                    <TableHead>Sub-Branch</TableHead>
                    <TableHead className="text-right">Count</TableHead>
                    <TableHead className="text-right">New</TableHead>
                    <TableHead className="text-right">Renew</TableHead>
                    <TableHead className="text-right">Sales (NPR)</TableHead>
                    <TableHead className="text-right">Cash / Paid</TableHead>
                    <TableHead className="text-right">Credit</TableHead>
                    <TableHead className="text-right">Discount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.breakdowns.byOrganizationBranch || []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                        No data for the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (data?.breakdowns.byOrganizationBranch || []).map((row, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="font-medium text-sm">{row.organizationName}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{row.subBranchName}</TableCell>
                        <TableCell className="text-right font-semibold">{row.count}</TableCell>
                        <TableCell className="text-right text-blue-600 dark:text-blue-400">{row.newCount}</TableCell>
                        <TableCell className="text-right text-indigo-600 dark:text-indigo-400">{row.renewCount}</TableCell>
                        <TableCell className="text-right font-bold">{formatNPR(row.sales)}</TableCell>
                        <TableCell className="text-right text-emerald-600 dark:text-emerald-400">{formatNPR(row.cash)}</TableCell>
                        <TableCell className="text-right text-amber-600 dark:text-amber-400">{formatNPR(row.credit)}</TableCell>
                        <TableCell className="text-right text-purple-600 dark:text-purple-400">{formatNPR(row.discount)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContainer>
        )}

        {/* ===================== VIEW 3: PLAN / PACKAGE SUMMARY ===================== */}
        {activeView === "plan_package" && (
          <CardContainer title="Plan & Package Collection Summary" description={`Grouped by Internet Plan and Package Duration for ${dateRangeTitle}`}>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan</TableHead>
                    <TableHead>Package</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead className="text-right">Count</TableHead>
                    <TableHead className="text-right">New</TableHead>
                    <TableHead className="text-right">Renew</TableHead>
                    <TableHead className="text-right">Sales (NPR)</TableHead>
                    <TableHead className="text-right">Cash / Paid</TableHead>
                    <TableHead className="text-right">Credit</TableHead>
                    <TableHead className="text-right">Discount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.breakdowns.byPlanPackage || []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="text-center py-8 text-muted-foreground">
                        No data for the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (data?.breakdowns.byPlanPackage || []).map((row, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="font-medium text-sm">{row.planName}</TableCell>
                        <TableCell className="text-sm">{row.packageName}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{row.duration}</TableCell>
                        <TableCell className="text-right font-semibold">{row.count}</TableCell>
                        <TableCell className="text-right text-blue-600 dark:text-blue-400">{row.newCount}</TableCell>
                        <TableCell className="text-right text-indigo-600 dark:text-indigo-400">{row.renewCount}</TableCell>
                        <TableCell className="text-right font-bold">{formatNPR(row.sales)}</TableCell>
                        <TableCell className="text-right text-emerald-600 dark:text-emerald-400">{formatNPR(row.cash)}</TableCell>
                        <TableCell className="text-right text-amber-600 dark:text-amber-400">{formatNPR(row.credit)}</TableCell>
                        <TableCell className="text-right text-purple-600 dark:text-purple-400">{formatNPR(row.discount)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContainer>
        )}

        {/* ===================== VIEW 4: PAYMENT MODE SUMMARY ===================== */}
        {activeView === "payment_mode" && (
          <CardContainer title="Payment Mode Summary" description={`Breakdown by payment channel for ${dateRangeTitle}`}>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Payment Mode</TableHead>
                    <TableHead className="text-right">Transactions</TableHead>
                    <TableHead className="text-right">Total Amount (NPR)</TableHead>
                    <TableHead className="text-right">Total Discount (NPR)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.breakdowns.byPaymentMode || []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                        No data for the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (data?.breakdowns.byPaymentMode || []).map((row, idx) => (
                      <TableRow key={idx}>
                        <TableCell>
                          <Badge variant="secondary">{row.paymentMode}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-semibold">{row.count}</TableCell>
                        <TableCell className="text-right font-bold text-emerald-600 dark:text-emerald-400">
                          {formatNPR(row.amount)}
                        </TableCell>
                        <TableCell className="text-right text-purple-600 dark:text-purple-400">
                          {formatNPR(row.discount)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContainer>
        )}

        {/* ===================== VIEW 5: DATE-WISE SUMMARY ===================== */}
        {activeView === "date_wise" && (
          <CardContainer title="Date-Wise Collection & Recharge Summary" description={`Day-by-day totals across ${dateRangeTitle}`}>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Count</TableHead>
                    <TableHead className="text-right">New</TableHead>
                    <TableHead className="text-right">Renew</TableHead>
                    <TableHead className="text-right">Sales (NPR)</TableHead>
                    <TableHead className="text-right">Cash / Paid</TableHead>
                    <TableHead className="text-right">Credit</TableHead>
                    <TableHead className="text-right">Discount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.breakdowns.byDate || []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                        No data for the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (data?.breakdowns.byDate || []).map((row, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="font-mono font-medium">{row.date}</TableCell>
                        <TableCell className="text-right font-semibold">{row.count}</TableCell>
                        <TableCell className="text-right text-blue-600 dark:text-blue-400">{row.newCount}</TableCell>
                        <TableCell className="text-right text-indigo-600 dark:text-indigo-400">{row.renewCount}</TableCell>
                        <TableCell className="text-right font-bold">{formatNPR(row.sales)}</TableCell>
                        <TableCell className="text-right text-emerald-600 dark:text-emerald-400">{formatNPR(row.cash)}</TableCell>
                        <TableCell className="text-right text-amber-600 dark:text-amber-400">{formatNPR(row.credit)}</TableCell>
                        <TableCell className="text-right text-purple-600 dark:text-purple-400">{formatNPR(row.discount)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContainer>
        )}
      </div>
    </DashboardLayout>
  )
}
