"use client"

import React, { useEffect, useState, useCallback } from "react"
import Link from "next/link"
import { apiRequest } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import { usePlatformCustomization } from "@/contexts/PlatformCustomizationContext"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Loader2,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Download,
  Clock,
  Calendar,
  Users,
  Wifi,
  AlertTriangle,
  UserPlus,
  RotateCcw,
  Wallet,
  Sparkles,
  TrendingUp,
} from "lucide-react"
import { CalendarDateInput } from "@/components/ui/calendar-date-input"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"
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
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts"
import * as XLSX from "xlsx"

interface OperationsDashboardViewProps {
  title: string
  defaultRange?: "today" | "week"
}

export function OperationsDashboardView({ title, defaultRange = "today" }: OperationsDashboardViewProps) {
  const { isPlatformSuperAdmin, hasPermission } = useAuth()
  const { formatDate, system, timezone } = useCalendarSystem()
  const [liveNow, setLiveNow] = useState<Date | null>(null)

  useEffect(() => {
    setLiveNow(new Date())
    const timer = setInterval(() => setLiveNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const liveTimeText = (() => {
    if (!liveNow) return ""
    try {
      return new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(liveNow)
    } catch {
      return liveNow.toLocaleTimeString()
    }
  })()
  const { isPageItemPermitted } = usePlatformCustomization()
  const showMainKpis = isPageItemPermitted("dashboard_widgets", "main_kpis")
  const showMain7Day = isPageItemPermitted("dashboard_widgets", "main_7day_trend")
  const showMainOrgReport = isPageItemPermitted("dashboard_widgets", "main_org_report")
  const showMainOnlinePay = isPageItemPermitted("dashboard_widgets", "main_online_payments")
  const canExportData = isPlatformSuperAdmin || (hasPermission("export_data") && !hasPermission("customer_disable_excel_export_report"))
  const todayStr = new Date().toISOString().slice(0, 10)
  const weekAgoStr = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10)

  const [fromDate, setFromDate] = useState(defaultRange === "week" ? weekAgoStr : todayStr)
  const [toDate, setToDate] = useState(todayStr)
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<any>(null)
  const [expandedOrgs, setExpandedOrgs] = useState<Record<number, boolean>>({})

  const fetchData = useCallback(async (from = fromDate, to = toDate) => {
    setLoading(true)
    try {
      const res = await apiRequest<any>(`/dashboard/operations?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
      if (res?.data) {
        setData(res.data)
      }
    } catch (err) {
      console.error("Failed to load operations dashboard:", err)
    } finally {
      setLoading(false)
    }
  }, [fromDate, toDate])

  useEffect(() => {
    fetchData()
  }, [])

  const kpis = data?.kpis || {}
  const orgRows = data?.organizationReport || []
  const last7Days = (data?.last7Days || []).map((row: any) => ({
    ...row,
    displayDate: formatDate(row.date),
  }))
  const onlinePayments = data?.onlinePayments || {}

  const subscriberPieData = [
    { name: "Online", value: Number(kpis.matchedCustomerOnline ?? kpis.onlineCustomers ?? 0), color: "#10b981" },
    { name: "Active Offline", value: Math.max(0, Number(kpis.activeCustomers ?? 0) - Number(kpis.matchedCustomerOnline ?? kpis.onlineCustomers ?? 0)), color: "#3b82f6" },
    { name: "Expired", value: Number(kpis.expiredCustomers ?? 0), color: "#e11d48" },
    { name: "Trial", value: Number(kpis.trialCustomers ?? 0), color: "#f59e0b" },
  ].filter((d) => d.value > 0)

  const orgChartData = orgRows.slice(0, 8).map((r: any) => ({
    name: String(r.organizationName || "Org").slice(0, 14),
    active: Number(r.active || 0),
    expired: Number(r.expired || 0),
    renewed: Number(r.todayRenew || 0),
    newCount: Number(r.newCount || 0),
  }))

  const totals = orgRows.reduce(
    (acc: any, r: any) => ({
      demoTrial: acc.demoTrial + (r.demoTrial || 0),
      active: acc.active + (r.active || 0),
      total: acc.total + (r.total || 0),
      expired: acc.expired + (r.expired || 0),
      expiringToday: acc.expiringToday + (r.expiringToday || 0),
      expiringSoon: acc.expiringSoon + (r.expiringSoon || 0),
      newCount: acc.newCount + (r.newCount || 0),
      todayRenew: acc.todayRenew + (r.todayRenew || 0),
      offline: acc.offline + (r.offline || 0),
    }),
    { demoTrial: 0, active: 0, total: 0, expired: 0, expiringToday: 0, expiringSoon: 0, newCount: 0, todayRenew: 0, offline: 0 }
  )

  const handleExportExcel = () => {
    const rows = orgRows.map((r: any, idx: number) => ({
      "S.No.": idx + 1,
      Organization: r.organizationName,
      Branches: r.branchCount,
      "Demo/Trial": r.demoTrial,
      Active: r.active,
      Total: r.total,
      Expired: r.expired,
      "Expiring Today": r.expiringToday,
      "Expiring Soon (3d)": r.expiringSoon,
      New: r.newCount,
      Renewed: r.todayRenew,
      Offline: r.offline,
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Org Report")
    XLSX.writeFile(wb, `dashboard_report_${fromDate}_to_${toDate}.xlsx`)
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border bg-gradient-to-r from-indigo-600/10 via-violet-500/10 to-sky-500/10 dark:from-indigo-950/60 dark:via-slate-900 dark:to-sky-950/50 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
            <Badge variant="outline" className="border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold gap-1">
              <Calendar className="h-3 w-3" /> {liveNow ? formatDate(liveNow, { pretty: true }) : formatDate(toDate, { pretty: true })} ({system})
            </Badge>
            {liveTimeText && (
              <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-mono font-bold gap-1 tabular-nums">
                <Clock className="h-3 w-3 animate-pulse" /> {liveTimeText} · {timezone}
              </Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Live subscriber intelligence, renewals, expiry pipeline, revenue collection, and branch analytics
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CalendarDateInput value={fromDate} onChange={(ad) => setFromDate(ad || todayStr)} className="w-40 bg-background" />
          <CalendarDateInput value={toDate} onChange={(ad) => setToDate(ad || todayStr)} className="w-40 bg-background" />
          <Button onClick={() => fetchData(fromDate, toDate)} disabled={loading} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Go
          </Button>
          {canExportData && (
            <Button variant="outline" onClick={handleExportExcel} disabled={orgRows.length === 0} className="gap-2 bg-background">
              <Download className="h-4 w-4" />
              Export Excel
            </Button>
          )}
        </div>
      </div>

      {/* KPI Tiles (animated colored informatics cards with drill-down links) */}
      {showMainKpis && (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white border-0 shadow-md hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="text-2xl font-extrabold flex items-center gap-1.5 flex-wrap">
                <Link href="/customers/all?status=active" className="hover:underline" title="View Active Customers">
                  {Number(kpis.activeCustomers ?? 0).toLocaleString()}
                </Link>
                <span className="opacity-70">/</span>
                <Link href="/customers/all" className="hover:underline" title="View All Customers">
                  {Number(kpis.totalCustomers ?? 0).toLocaleString()}
                </Link>
              </div>
              <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center"><Users className="h-5 w-5" /></div>
            </div>
            <div className="text-xs opacity-90 mt-1.5 font-medium">Active / Total Customers</div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
              <div className="h-full bg-white/90 rounded-full transition-all duration-500" style={{ width: `${Math.min(100, Math.round((Number(kpis.activeCustomers || 0) / Math.max(1, Number(kpis.totalCustomers || 1))) * 100))}%` }} />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white border-0 shadow-md hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="text-2xl font-extrabold flex items-center gap-1.5 flex-wrap">
                <Link href="/customers/all?onlineStatus=online" className="hover:underline" title="View Online Customers">
                  {Number(kpis.matchedCustomerOnline ?? kpis.onlineCustomers ?? 0).toLocaleString()}
                </Link>
                <span className="opacity-70">/</span>
                <Link href="/customers/all?onlineStatus=offline" className="hover:underline" title="View Offline Customers">
                  {Number(kpis.offlineCustomers ?? 0).toLocaleString()}
                </Link>
              </div>
              <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center"><Wifi className="h-5 w-5 animate-pulse" /></div>
            </div>
            <div className="text-xs opacity-90 mt-1 font-medium">Online (Active CMS) / Offline</div>
            <div className="text-[11px] opacity-90 mt-1.5 border-t border-white/20 pt-1 flex items-center justify-between">
              <span>RADIUS Sessions:</span>
              <Link href="/radius/sessions" className="font-bold underline">{Number(kpis.activeConnections ?? kpis.onlineSessions ?? 0).toLocaleString()} Live</Link>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-500 to-orange-600 text-white border-0 shadow-md hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="text-2xl font-extrabold flex items-center gap-1.5 flex-wrap">
                <Link href="/dashboards/expiring?preset=today" className="hover:underline">{Number(kpis.expiringToday ?? 0).toLocaleString()}</Link>
                <span className="opacity-70">/</span>
                <Link href="/dashboards/expiring?preset=tomorrow" className="hover:underline">{Number(kpis.expiringTomorrow ?? 0).toLocaleString()}</Link>
                <span className="opacity-70">/</span>
                <Link href="/dashboards/expiring?preset=3days" className="hover:underline">{Number(kpis.expiringSoon ?? 0).toLocaleString()}</Link>
              </div>
              <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center"><AlertTriangle className="h-5 w-5" /></div>
            </div>
            <div className="text-xs opacity-90 mt-1 font-medium">Expiring Today / Tomorrow / 3d</div>
            <div className="flex flex-wrap gap-1.5 mt-1.5 text-[10px]">
              <Link href="/dashboards/expiring?preset=today" className="px-1.5 py-0.5 rounded bg-white/20 hover:bg-white/30">Today</Link>
              <Link href="/dashboards/expiring?preset=tomorrow" className="px-1.5 py-0.5 rounded bg-white/20 hover:bg-white/30">Tomorrow</Link>
              <Link href="/dashboards/expiring?preset=3days" className="px-1.5 py-0.5 rounded bg-white/20 hover:bg-white/30">3 Days</Link>
              <Link href="/dashboards/expiring?preset=7days" className="px-1.5 py-0.5 rounded bg-white/20 hover:bg-white/30">7 Days</Link>
            </div>
          </CardContent>
        </Card>
        <Link href="/dashboards/expiring?preset=expired" className="block">
          <Card className="bg-gradient-to-br from-rose-600 to-pink-700 text-white border-0 h-full shadow-md hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 cursor-pointer">
            <CardContent className="p-4 flex flex-col justify-between h-full">
              <div className="flex items-start justify-between">
                <div className="text-2xl font-extrabold">{Number(kpis.expiredCustomers ?? 0).toLocaleString()}</div>
                <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center"><Clock className="h-5 w-5" /></div>
              </div>
              <div className="text-xs opacity-90 mt-2 font-medium">Expired Customers</div>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/customers/all?expiryFilter=new_range&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`} className="block">
          <Card className="bg-gradient-to-br from-indigo-600 to-violet-700 text-white border-0 h-full shadow-md hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 cursor-pointer">
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="text-2xl font-extrabold">{Number(kpis.newCustomersInRange ?? 0).toLocaleString()}</div>
                <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center"><UserPlus className="h-5 w-5" /></div>
              </div>
              <div className="text-xs opacity-90 mt-2 font-medium">New Customers (Selected Range)</div>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/customers/all?expiryFilter=renewed_range&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`} className="block">
          <Card className="bg-gradient-to-br from-teal-600 to-cyan-700 text-white border-0 h-full shadow-md hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 cursor-pointer">
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="text-2xl font-extrabold">{Number(kpis.renewedInRange ?? 0).toLocaleString()}</div>
                <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center"><RotateCcw className="h-5 w-5" /></div>
              </div>
              <div className="text-xs opacity-90 mt-2 font-medium">Renewed Customers (Selected Range)</div>
            </CardContent>
          </Card>
        </Link>
        <Card className="bg-gradient-to-br from-sky-600 to-blue-700 text-white border-0 shadow-md hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="text-2xl font-extrabold flex items-center gap-1.5 flex-wrap">
                <Link href="/customers/all?status=trial" className="hover:underline">{Number(kpis.trialCustomers ?? 0).toLocaleString()}</Link>
                <span className="opacity-70">/</span>
                <Link href="/customers/all?expiryFilter=free" className="hover:underline">{Number(kpis.freeCustomers ?? 0).toLocaleString()}</Link>
              </div>
              <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center"><Sparkles className="h-5 w-5" /></div>
            </div>
            <div className="text-xs opacity-90 mt-2 font-medium">Trial / Free Customers</div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-purple-600 to-fuchsia-700 text-white border-0 shadow-md hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="text-2xl font-extrabold">NPR {Number(kpis.revenueInRange || 0).toLocaleString()}</div>
              <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center"><Wallet className="h-5 w-5" /></div>
            </div>
            <div className="text-xs opacity-90 mt-2 font-medium flex items-center gap-1"><TrendingUp className="h-3.5 w-3.5" /> Collection (Selected Range)</div>
          </CardContent>
        </Card>
      </div>
      )}

      {/* 7-Day Gradient Area Charts + Subscriber & Organization Visual Analytics */}
      {showMain7Day && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader><CardTitle className="text-base">New Customer Growth — Last 7 Days</CardTitle></CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={last7Days}>
                <defs>
                  <linearGradient id="newCustFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="displayDate" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="newCustomers" name="New Customers" stroke="#2563eb" fill="url(#newCustFill)" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader><CardTitle className="text-base">Expired vs Renewed Customers — Last 7 Days</CardTitle></CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={last7Days}>
                <defs>
                  <linearGradient id="expFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#e11d48" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#e11d48" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="renFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16a34a" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#16a34a" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="displayDate" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="expiredCustomers" name="Expired" stroke="#e11d48" fill="url(#expFill)" strokeWidth={2.5} />
                <Area type="monotone" dataKey="renewedCustomers" name="Renewed" stroke="#16a34a" fill="url(#renFill)" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Subscriber Health Breakdown</CardTitle></CardHeader>
          <CardContent className="h-64">
            {subscriberPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={subscriberPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {subscriberPieData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No subscriber breakdown yet.</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Organization Performance Overview</CardTitle></CardHeader>
          <CardContent className="h-64">
            {orgChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={orgChartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.35} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="active" name="Active" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expired" name="Expired" fill="#e11d48" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="renewed" name="Renewed" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No organization data yet.</div>
            )}
          </CardContent>
        </Card>
      </div>
      )}

      {/* Organization / Branch Wise Customer Report */}
      {showMainOrgReport && (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Organization / Branch Wise Customer Report</CardTitle>
          <Badge variant="outline">{orgRows.length} Organizations</Badge>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b bg-muted/50 text-left">
                <th className="p-2.5">S.No.</th>
                <th className="p-2.5">Organization</th>
                <th className="p-2.5">Branches</th>
                <th className="p-2.5 text-right">Trial</th>
                <th className="p-2.5 text-right">Active</th>
                <th className="p-2.5 text-right">Total</th>
                <th className="p-2.5 text-right">Expired</th>
                <th className="p-2.5 text-right">Expiring Today</th>
                <th className="p-2.5 text-right">Expiring Soon</th>
                <th className="p-2.5 text-right">New</th>
                <th className="p-2.5 text-right">Renew</th>
                <th className="p-2.5 text-right">Offline</th>
              </tr>
            </thead>
            <tbody>
              {orgRows.map((org: any, idx: number) => {
                const isExpanded = Boolean(expandedOrgs[org.organizationId])
                return (
                  <React.Fragment key={org.organizationId}>
                    <tr className="border-b hover:bg-muted/30">
                      <td className="p-2.5">{idx + 1}</td>
                      <td className="p-2.5 font-medium">{org.organizationName}</td>
                      <td className="p-2.5">
                        {org.branches?.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => setExpandedOrgs(prev => ({ ...prev, [org.organizationId]: !isExpanded }))}
                            className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                          >
                            {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                            View Branches ({org.branches.length})
                          </button>
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
                      </td>
                      <td className="p-2.5 text-right">{org.demoTrial}</td>
                      <td className="p-2.5 text-right font-semibold text-emerald-600">{org.active}</td>
                      <td className="p-2.5 text-right font-semibold">{org.total}</td>
                      <td className="p-2.5 text-right text-rose-600">{org.expired}</td>
                      <td className="p-2.5 text-right text-amber-600">{org.expiringToday}</td>
                      <td className="p-2.5 text-right">{org.expiringSoon}</td>
                      <td className="p-2.5 text-right text-blue-600">{org.newCount}</td>
                      <td className="p-2.5 text-right text-teal-600">{org.todayRenew}</td>
                      <td className="p-2.5 text-right">{org.offline}</td>
                    </tr>
                    {isExpanded && org.branches?.map((b: any) => (
                      <tr key={b.id} className="border-b bg-muted/20 text-muted-foreground">
                        <td className="p-2 pl-6">↳</td>
                        <td className="p-2" colSpan={2}>{b.name}</td>
                        <td className="p-2 text-right">{b.demoTrial}</td>
                        <td className="p-2 text-right">{b.active}</td>
                        <td className="p-2 text-right">{b.total}</td>
                        <td className="p-2 text-right">{b.expired}</td>
                        <td className="p-2 text-right">{b.expiringToday}</td>
                        <td className="p-2 text-right">{b.expiringSoon}</td>
                        <td className="p-2 text-right">{b.newCount}</td>
                        <td className="p-2 text-right">{b.todayRenew}</td>
                        <td className="p-2 text-right">{b.offline}</td>
                      </tr>
                    ))}
                  </React.Fragment>
                )
              })}
              {orgRows.length > 0 && (
                <tr className="bg-muted/60 font-bold">
                  <td className="p-2.5" colSpan={3}>Total</td>
                  <td className="p-2.5 text-right">{totals.demoTrial}</td>
                  <td className="p-2.5 text-right text-emerald-600">{totals.active}</td>
                  <td className="p-2.5 text-right">{totals.total}</td>
                  <td className="p-2.5 text-right text-rose-600">{totals.expired}</td>
                  <td className="p-2.5 text-right text-amber-600">{totals.expiringToday}</td>
                  <td className="p-2.5 text-right">{totals.expiringSoon}</td>
                  <td className="p-2.5 text-right text-blue-600">{totals.newCount}</td>
                  <td className="p-2.5 text-right text-teal-600">{totals.todayRenew}</td>
                  <td className="p-2.5 text-right">{totals.offline}</td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
      )}

      {/* Online Payments Summary */}
      {showMainOnlinePay && (
      <Card>
        <CardHeader><CardTitle className="text-base">Online Payments (Selected Range)</CardTitle></CardHeader>
        <CardContent>
          {Object.keys(onlinePayments).length === 0 ? (
            <p className="text-sm text-muted-foreground">No online payments recorded in the selected date range.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {Object.entries(onlinePayments).map(([method, amt]) => (
                <div key={method} className="p-3 rounded-lg border bg-muted/20">
                  <div className="text-xs text-muted-foreground">{method}</div>
                  <div className="text-lg font-bold">NPR {Number(amt).toLocaleString()}</div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      )}
    </div>
  )
}
