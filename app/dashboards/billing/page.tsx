"use client"

import React, { useEffect, useState, useCallback, useMemo } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { apiRequest } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Loader2,
  RefreshCw,
  Receipt,
  CreditCard,
  CheckCircle2,
  Clock,
  ArrowRight,
  Banknote,
  AlertTriangle,
  Building2,
  Search,
} from "lucide-react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts"

const CHART_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4", "#ec4899"]

const formatNpr = (val: number) => `NPR ${Math.round(Number(val || 0)).toLocaleString("en-NP")}`

function getDateOffset(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString().slice(0, 10)
}

export default function BillingDashboardPage() {
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), [])
  const [fromDate, setFromDate] = useState(todayStr)
  const [toDate, setToDate] = useState(todayStr)
  const [organizationId, setOrganizationId] = useState("all")
  const [branchId, setBranchId] = useState("all")
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [search, setSearch] = useState("")
  const [invPage, setInvPage] = useState(1)
  const invPageSize = 10

  const [loading, setLoading] = useState(true)
  const [branches, setBranches] = useState<any[]>([])
  const [financeData, setFinanceData] = useState<any>(null)
  const [invoiceReport, setInvoiceReport] = useState<any>({ summary: {}, byOrgBranch: [], byPaymentMode: [], data: [] })
  const [expiringKpis, setExpiringKpis] = useState<{ expired: number; expiringToday: number }>({
    expired: 0,
    expiringToday: 0,
  })

  useEffect(() => {
    apiRequest<any>("/branches/my-access", { suppressToast: true })
      .then((res) => {
        const list = Array.isArray(res) ? res : res?.data || []
        setBranches([...list].sort((a, b) => String(a?.name || "").localeCompare(String(b?.name || ""))))
      })
      .catch(() => setBranches([]))
  }, [])

  const organizations = useMemo(() => branches.filter((b) => !b.parentId), [branches])
  const childBranches = useMemo(() => {
    if (organizationId === "all") return branches
    return branches.filter((b) => String(b.parentId) === organizationId || String(b.id) === organizationId)
  }, [branches, organizationId])

  const fetchDashboard = useCallback(async () => {
    setLoading(true)
    try {
      const finParams = new URLSearchParams({ from: fromDate, to: toDate })
      if (organizationId !== "all") finParams.set("organizationId", organizationId)

      const repParams = new URLSearchParams({
        startDate: fromDate,
        endDate: toDate,
        organizationId: organizationId === "all" ? "ALL" : organizationId,
        branchId: branchId === "all" ? "ALL" : branchId,
        limit: "250",
      })

      const [finRes, repRes, expRes] = await Promise.all([
        apiRequest<any>(`/dashboard/finance?${finParams.toString()}`, { suppressToast: true }).catch(() => null),
        apiRequest<any>(`/reports/invoices?${repParams.toString()}`, { suppressToast: true }).catch(() => null),
        apiRequest<any>(`/dashboard/expiring?bucket=expired_today`, { suppressToast: true }).catch(() => null),
      ])

      setFinanceData(finRes?.data || null)
      setInvoiceReport(repRes || { summary: {}, byOrgBranch: [], byPaymentMode: [], data: [] })
      const expKpis = expRes?.data?.kpis || {}
      setExpiringKpis({
        expired: Number(expKpis.expired || 0),
        expiringToday: Number(expKpis.expiringToday || 0),
      })
    } catch (err) {
      console.error("Failed to load billing dashboard:", err)
    } finally {
      setLoading(false)
    }
  }, [fromDate, toDate, organizationId, branchId])

  useEffect(() => {
    fetchDashboard()
  }, [fetchDashboard])

  const rows: any[] = useMemo(() => (Array.isArray(invoiceReport?.data) ? invoiceReport.data : []), [invoiceReport])
  const summary = invoiceReport?.summary || {}
  const finKpis = financeData?.kpis || {}

  const metrics = useMemo(() => {
    let renewTotal = 0
    let renewCount = 0
    let resellerTotal = 0
    let resellerCount = 0
    let cashTotal = 0
    let cashCount = 0
    let digitalTotal = 0
    let digitalCount = 0

    for (const row of rows) {
      const amt = Number(row.totalAmount ?? row.amount ?? 0)
      const st = String(row.status || "").toUpperCase()
      const mode = String(row.paymentMode || row.paymentMethodName || "").toLowerCase()

      if (st === "PAID") {
        if (mode.includes("cash") || mode === "reseller") {
          cashTotal += amt
          cashCount += 1
        } else {
          digitalTotal += amt
          digitalCount += 1
        }
      }
      if (row.isRenewal || String(row.packageLabel || "").toLowerCase().includes("renew")) {
        renewTotal += amt
        renewCount += 1
      }
      if (row.isReseller || mode.includes("reseller")) {
        resellerTotal += amt
        resellerCount += 1
      }
    }

    const totalPaidAmount = Number(summary.paidAmount ?? finKpis.totalAmount ?? 0)
    const finalCash = cashTotal > 0 ? cashTotal : Number(finKpis.cashAmount || 0)
    const finalDigital = digitalTotal > 0 ? digitalTotal : Number(finKpis.onlineAmount || 0)

    return {
      totalPaidAmount,
      paidCount: Number(summary.paidCount ?? 0),
      creditAmount: Number(summary.creditAmount ?? 0),
      creditCount: Number(summary.creditCount ?? 0),
      pendingAmount: Number(summary.pendingAmount ?? finKpis.remainingBalance ?? 0),
      pendingCount: Number(summary.pendingCount ?? 0),
      cashTotal: finalCash,
      cashCount,
      digitalTotal: finalDigital,
      digitalCount,
      renewTotal,
      renewCount,
      resellerTotal,
      resellerCount,
      totalCount: Number(summary.totalCount ?? rows.length),
    }
  }, [rows, summary, finKpis])

  const paymentModeChart = useMemo(() => {
    if (Array.isArray(invoiceReport?.byPaymentMode) && invoiceReport.byPaymentMode.length > 0) {
      return invoiceReport.byPaymentMode
        .map((m: any) => ({
          name: m.paymentMode || "Unpaid",
          amount: Number(m.amount || 0),
          count: Number(m.count || 0),
        }))
        .sort((a: any, b: any) => b.amount - a.amount)
    }
    if (Array.isArray(financeData?.byPaymentMethod) && financeData.byPaymentMethod.length > 0) {
      return financeData.byPaymentMethod
        .map((m: any) => ({
          name: m.method || m.name || "Other",
          amount: Number(m.amount || 0),
          count: Number(m.count || 0),
        }))
        .sort((a: any, b: any) => b.amount - a.amount)
    }
    return []
  }, [invoiceReport, financeData])

  const dailyTrendChart = useMemo(() => {
    if (Array.isArray(financeData?.dailyCollection) && financeData.dailyCollection.length > 0) {
      return financeData.dailyCollection.map((d: any) => ({
        date: String(d.date || "").slice(0, 10),
        amount: Number(d.amount || d.total || 0),
      }))
    }
    const map = new Map<string, number>()
    for (const row of rows) {
      if (String(row.status || "").toUpperCase() === "CANCELLED") continue
      const dt = String(row.orderDate || row.date || "").slice(0, 10)
      if (!dt) continue
      map.set(dt, (map.get(dt) || 0) + Number(row.totalAmount ?? row.amount ?? 0))
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, amount]) => ({ date, amount }))
  }, [financeData, rows])

  const orgBranchBreakdown = useMemo(() => {
    if (Array.isArray(invoiceReport?.byOrgBranch) && invoiceReport.byOrgBranch.length > 0) {
      return invoiceReport.byOrgBranch
        .map((item: any) => ({
          name: item.label || item.branchName || item.organizationName || "Unassigned",
          paid: Number(item.paidAmount || 0),
          credit: Number(item.creditAmount || 0),
          pending: Number(item.pendingAmount || 0),
          count: Number(item.count || 0),
        }))
        .sort((a: any, b: any) => b.paid + b.credit - (a.paid + a.credit))
    }
    if (Array.isArray(financeData?.orgCollection) && financeData.orgCollection.length > 0) {
      return financeData.orgCollection.map((org: any) => ({
        name: org.organizationName || "Unassigned",
        paid: Number(org.total || 0),
        credit: 0,
        pending: Number(org.remainingBalance || 0),
        count: 0,
      }))
    }
    return []
  }, [invoiceReport, financeData])

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const rowStatus = String(row.status || "").toUpperCase()
      if (statusFilter !== "ALL" && rowStatus !== statusFilter.toUpperCase()) {
        return false
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        const hay = `${row.invoiceId || ""} ${row.customerName || ""} ${row.username || ""} ${row.organizationName || ""} ${row.branchName || ""} ${row.paymentMode || ""}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [rows, statusFilter, search])

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Billing & Collection Dashboard"
          description="Interactive revenue analytics across organizations, branches, payment modes, renewals, credit, and expired accounts"
          breadcrumbs={[
            { label: "Dashboards", href: "/dashboards/main" },
            { label: "Billing & Collection" },
          ]}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant={fromDate === todayStr && toDate === todayStr ? "default" : "outline"} size="sm" onClick={() => { setFromDate(todayStr); setToDate(todayStr) }}>
                Today
              </Button>
              <Button variant="outline" size="sm" onClick={() => { setFromDate(getDateOffset(6)); setToDate(todayStr) }}>
                7 Days
              </Button>
              <Button variant="outline" size="sm" onClick={() => { setFromDate(getDateOffset(29)); setToDate(todayStr) }}>
                30 Days
              </Button>
              <Button variant="outline" size="sm" onClick={fetchDashboard} disabled={loading}>
                <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
              <Button size="sm" asChild>
                <Link href="/reports/invoices">
                  Full Report <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          }
        />

        <Card>
          <CardContent className="pt-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="text-xs font-medium text-muted-foreground">From Date</label>
                <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="mt-1 h-9" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">To Date</label>
                <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="mt-1 h-9" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Organization</label>
                <Select value={organizationId} onValueChange={(v) => { setOrganizationId(v); setBranchId("all") }}>
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue placeholder="All Organizations" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Organizations</SelectItem>
                    {organizations.map((org) => (
                      <SelectItem key={org.id} value={String(org.id)}>{org.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Branch</label>
                <Select value={branchId} onValueChange={setBranchId}>
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue placeholder="All Branches" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Branches</SelectItem>
                    {childBranches.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Invoice Status</label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Statuses</SelectItem>
                    <SelectItem value="PAID">Paid</SelectItem>
                    <SelectItem value="CREDIT">Credit</SelectItem>
                    <SelectItem value="PENDING">Pending</SelectItem>
                    <SelectItem value="CANCELLED">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Paid Collection</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold text-emerald-600">{formatNpr(metrics.totalPaidAmount)}</div>
              <p className="text-xs text-muted-foreground mt-1">{metrics.paidCount} paid invoices</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Cash Collection</CardTitle>
              <Banknote className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold">{formatNpr(metrics.cashTotal)}</div>
              <p className="text-xs text-muted-foreground mt-1">{metrics.cashCount} cash receipts</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Digital / Wallet</CardTitle>
              <CreditCard className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold text-blue-600">{formatNpr(metrics.digitalTotal)}</div>
              <p className="text-xs text-muted-foreground mt-1">{metrics.digitalCount} online payments</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Credit Invoices</CardTitle>
              <Clock className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold text-amber-600">{formatNpr(metrics.creditAmount)}</div>
              <p className="text-xs text-muted-foreground mt-1">{metrics.creditCount} credit bills</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Reseller / Pending</CardTitle>
              <Receipt className="h-4 w-4 text-violet-500" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold text-violet-600">{formatNpr(metrics.resellerTotal)}</div>
              <p className="text-xs text-muted-foreground mt-1">{metrics.resellerCount} reseller • {metrics.pendingCount} pending</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Expiring / Expired</CardTitle>
              <AlertTriangle className="h-4 w-4 text-rose-500" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold text-rose-600">{expiringKpis.expiringToday} / {expiringKpis.expired}</div>
              <Link href="/dashboards/expiring" className="text-xs text-primary hover:underline mt-1 inline-block">
                View expiring accounts →
              </Link>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Daily Billing & Collection Trend</CardTitle>
              <CardDescription>Revenue across selected date range</CardDescription>
            </CardHeader>
            <CardContent className="h-[290px]">
              {dailyTrendChart.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyTrendChart}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="date" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip formatter={(v: any) => formatNpr(Number(v))} />
                    <Area type="monotone" dataKey="amount" stroke="#10b981" fill="#10b981" fillOpacity={0.2} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No billing trend data in selected range</div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payment Mode Breakdown</CardTitle>
              <CardDescription>Cash, Credit, eSewa, Reseller & others</CardDescription>
            </CardHeader>
            <CardContent className="h-[290px]">
              {paymentModeChart.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={paymentModeChart} dataKey="amount" nameKey="name" cx="50%" cy="45%" innerRadius={48} outerRadius={82} paddingAngle={3}>
                      {paymentModeChart.map((_: any, idx: number) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: any) => formatNpr(Number(v))} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No payment mode data</div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="h-4 w-4" /> Collection by Organization / Branch
              </CardTitle>
              <CardDescription>Paid vs Credit comparison across branches</CardDescription>
            </CardHeader>
            <CardContent className="h-[300px]">
              {orgBranchBreakdown.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={orgBranchBreakdown.slice(0, 10)}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="name" fontSize={11} interval={0} angle={-15} textAnchor="end" height={55} />
                    <YAxis fontSize={12} />
                    <Tooltip formatter={(v: any) => formatNpr(Number(v))} />
                    <Legend />
                    <Bar dataKey="paid" name="Paid" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="credit" name="Credit" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No branch data</div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Branch Summary</CardTitle>
              <CardDescription>Paid, credit, and pending totals per branch</CardDescription>
            </CardHeader>
            <CardContent className="max-h-[300px] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Organization / Branch</TableHead>
                    <TableHead className="text-right">Bills</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Credit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orgBranchBreakdown.length === 0 ? (
                    <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">No branch breakdown available</TableCell></TableRow>
                  ) : orgBranchBreakdown.map((item: any) => (
                    <TableRow key={item.name}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell className="text-right">{item.count}</TableCell>
                      <TableCell className="text-right text-emerald-600 font-medium">{formatNpr(item.paid)}</TableCell>
                      <TableCell className="text-right text-amber-600 font-medium">{formatNpr(item.credit)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Billing Invoices ({filteredRows.length})</CardTitle>
              <CardDescription>Latest customer invoices matching selected filters</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search invoice, customer..."
                  className="pl-8 h-9 w-[220px]"
                />
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/finance/invoices">Manage Invoices</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center gap-2 py-8 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" /> Loading billing analytics...
              </div>
            ) : filteredRows.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">No invoices found for the selected filters.</div>
            ) : (
              <div className="rounded-md border overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Organization / Branch</TableHead>
                      <TableHead>Package</TableHead>
                      <TableHead>Payment Mode</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRows.slice((invPage - 1) * invPageSize, invPage * invPageSize).map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell className="font-medium">{inv.invoiceId || `INV-${inv.id}`}</TableCell>
                        <TableCell>
                          <div>{inv.customerName || "Customer"}</div>
                          {inv.username && <div className="text-xs text-muted-foreground">{inv.username}</div>}
                        </TableCell>
                        <TableCell>
                          <div className="text-xs">{inv.organizationName || "—"}</div>
                          {inv.branchName && inv.branchName !== inv.organizationName && (
                            <div className="text-xs text-muted-foreground">{inv.branchName}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">{inv.packageLabel || inv.packageName || "Subscription"}</TableCell>
                        <TableCell>{inv.paymentMode || "—"}</TableCell>
                        <TableCell>
                          <Badge variant={inv.status === "PAID" ? "default" : inv.status === "CREDIT" ? "secondary" : "outline"}>
                            {inv.status || "PENDING"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-medium">{formatNpr(inv.totalAmount ?? inv.amount ?? 0)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {filteredRows.length > invPageSize && (
                  <div className="flex items-center justify-between border-t px-4 py-2.5 text-xs text-muted-foreground">
                    <span>Showing {(invPage - 1) * invPageSize + 1}–{Math.min(invPage * invPageSize, filteredRows.length)} of {filteredRows.length}</span>
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="outline" className="h-7 px-2.5 text-xs" disabled={invPage <= 1} onClick={() => setInvPage((p) => Math.max(1, p - 1))}>Prev</Button>
                      <span className="font-mono text-[11px]">{invPage}/{Math.ceil(filteredRows.length / invPageSize)}</span>
                      <Button size="sm" variant="outline" className="h-7 px-2.5 text-xs" disabled={invPage * invPageSize >= filteredRows.length} onClick={() => setInvPage((p) => p + 1)}>Next</Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
