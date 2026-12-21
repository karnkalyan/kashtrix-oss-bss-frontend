"use client"

import React, { useEffect, useState, useCallback } from "react"
import Link from "next/link"
import { apiRequest } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Loader2, RefreshCw, ChevronDown, ChevronRight, Download } from "lucide-react"
import {
  ResponsiveContainer,
  LineChart,
  Line,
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
  const { user, hasPermission } = useAuth()
  const roleLower = String(typeof user?.role === "string" ? user.role : user?.role?.name || "").trim().toLowerCase()
  const isAdmin = ["super_admin", "super admin", "superadmin", "administrator", "admin", "isp_admin", "isp admin"].includes(roleLower)
  const canExportData = isAdmin || (hasPermission("export_data") && !hasPermission("customer_disable_excel_export_report"))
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
  const last7Days = data?.last7Days || []
  const onlinePayments = data?.onlinePayments || {}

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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{title} ({toDate})</h1>
          <p className="text-sm text-muted-foreground">Live subscriber, renewal, expiry, and organization breakdown</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-40" />
          <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-40" />
          <Button onClick={() => fetchData(fromDate, toDate)} disabled={loading} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Go
          </Button>
          {canExportData && (
            <Button variant="outline" onClick={handleExportExcel} disabled={orgRows.length === 0} className="gap-2">
              <Download className="h-4 w-4" />
              Export Excel
            </Button>
          )}
        </div>
      </div>

      {/* KPI Tiles (clickable drill-down into filtered customer list) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-blue-600 text-white border-0 hover:brightness-105 transition">
          <CardContent className="p-4">
            <div className="text-2xl font-bold flex items-center gap-1.5 flex-wrap">
              <Link href="/customers/all?status=active" className="hover:underline" title="View Active Customers">
                {Number(kpis.activeCustomers ?? 0).toLocaleString()}
              </Link>
              <span className="opacity-70">/</span>
              <Link href="/customers/all" className="hover:underline" title="View All Customers">
                {Number(kpis.totalCustomers ?? 0).toLocaleString()}
              </Link>
            </div>
            <div className="text-xs opacity-90 mt-1">Active / Total Customers</div>
          </CardContent>
        </Card>
        <Card className="bg-emerald-600 text-white border-0 hover:brightness-105 transition">
          <CardContent className="p-4">
            <div className="text-2xl font-bold flex items-center gap-1.5 flex-wrap">
              <Link href="/customers/all?onlineStatus=online" className="hover:underline" title="View Online Customers">
                {Number(kpis.matchedCustomerOnline ?? kpis.onlineCustomers ?? 0).toLocaleString()}
              </Link>
              <span className="opacity-70">/</span>
              <Link href="/customers/all?onlineStatus=offline" className="hover:underline" title="View Offline Customers">
                {Number(kpis.offlineCustomers ?? 0).toLocaleString()}
              </Link>
            </div>
            <div className="text-xs opacity-90 mt-1">Online (Active CMS Customers) / Offline</div>
            <div className="text-[11px] opacity-90 mt-1.5 border-t border-white/20 pt-1">
              Online (RADIUS Sessions): <strong className="font-semibold">{Number(kpis.activeConnections ?? kpis.onlineSessions ?? 0).toLocaleString()}</strong>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-amber-500 text-white border-0 hover:brightness-105 transition">
          <CardContent className="p-4">
            <div className="text-2xl font-bold flex items-center gap-1.5 flex-wrap">
              <Link href="/dashboards/expiring?preset=today" className="hover:underline" title="View Subscribers Expiring Today">
                {Number(kpis.expiringToday ?? 0).toLocaleString()}
              </Link>
              <span className="opacity-70">/</span>
              <Link href="/dashboards/expiring?preset=tomorrow" className="hover:underline" title="View Subscribers Expiring Tomorrow">
                {Number(kpis.expiringTomorrow ?? 0).toLocaleString()}
              </Link>
              <span className="opacity-70">/</span>
              <Link href="/dashboards/expiring?preset=3days" className="hover:underline" title="View Subscribers Expiring in Next 3 Days">
                {Number(kpis.expiringSoon ?? 0).toLocaleString()}
              </Link>
            </div>
            <div className="text-xs opacity-90 mt-1">Expiring Today / Tomorrow / Next 3 Days</div>
            <div className="flex flex-wrap gap-1.5 mt-1.5 text-[10px]">
              <Link href="/dashboards/expiring?preset=today" className="px-1.5 py-0.5 rounded bg-white/20 hover:bg-white/30">Today</Link>
              <Link href="/dashboards/expiring?preset=tomorrow" className="px-1.5 py-0.5 rounded bg-white/20 hover:bg-white/30">Tomorrow</Link>
              <Link href="/dashboards/expiring?preset=3days" className="px-1.5 py-0.5 rounded bg-white/20 hover:bg-white/30">Next 3 Days</Link>
              <Link href="/dashboards/expiring?preset=7days" className="px-1.5 py-0.5 rounded bg-white/20 hover:bg-white/30">7 Days</Link>
            </div>
          </CardContent>
        </Card>
        <Link href="/dashboards/expiring?preset=expired" className="block">
          <Card className="bg-rose-600 text-white border-0 h-full hover:brightness-105 transition cursor-pointer">
            <CardContent className="p-4">
              <div className="text-2xl font-bold">{Number(kpis.expiredCustomers ?? 0).toLocaleString()}</div>
              <div className="text-xs opacity-90 mt-1">Expired Customers</div>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/customers/all?expiryFilter=new_range&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`} className="block">
          <Card className="bg-indigo-600 text-white border-0 h-full hover:brightness-105 transition cursor-pointer">
            <CardContent className="p-4">
              <div className="text-2xl font-bold">{Number(kpis.newCustomersInRange ?? 0).toLocaleString()}</div>
              <div className="text-xs opacity-90 mt-1">New Customers (Selected Range)</div>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/customers/all?expiryFilter=renewed_range&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`} className="block">
          <Card className="bg-teal-600 text-white border-0 h-full hover:brightness-105 transition cursor-pointer">
            <CardContent className="p-4">
              <div className="text-2xl font-bold">{Number(kpis.renewedInRange ?? 0).toLocaleString()}</div>
              <div className="text-xs opacity-90 mt-1">Renewed Customers (Selected Range)</div>
            </CardContent>
          </Card>
        </Link>
        <Card className="bg-sky-600 text-white border-0 hover:brightness-105 transition">
          <CardContent className="p-4">
            <div className="text-2xl font-bold flex items-center gap-1.5 flex-wrap">
              <Link href="/customers/all?status=trial" className="hover:underline" title="View Trial Customers">
                {Number(kpis.trialCustomers ?? 0).toLocaleString()}
              </Link>
              <span className="opacity-70">/</span>
              <Link href="/customers/all?expiryFilter=free" className="hover:underline" title="View Free Customers">
                {Number(kpis.freeCustomers ?? 0).toLocaleString()}
              </Link>
            </div>
            <div className="text-xs opacity-90 mt-1">Trial / Free Customers</div>
          </CardContent>
        </Card>
        <Card className="bg-purple-600 text-white border-0">
          <CardContent className="p-4">
            <div className="text-2xl font-bold">NPR {Number(kpis.revenueInRange || 0).toLocaleString()}</div>
            <div className="text-xs opacity-90 mt-1">Collection (Selected Range)</div>
          </CardContent>
        </Card>
      </div>

      {/* 7-Day Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">New Customer Last 7 Days</CardTitle></CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={last7Days}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="newCustomers" name="New Customers" stroke="#2563eb" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Expired vs Renew Customer Last 7 Days</CardTitle></CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={last7Days}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="expiredCustomers" name="Expired" stroke="#e11d48" strokeWidth={2} />
                <Line type="monotone" dataKey="renewedCustomers" name="Renewed" stroke="#16a34a" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Organization / Branch Wise Customer Report */}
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

      {/* Online Payments Summary */}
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
    </div>
  )
}
