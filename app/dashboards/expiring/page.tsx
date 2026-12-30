"use client"

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { apiRequest } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import { usePlatformCustomization } from "@/contexts/PlatformCustomizationContext"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  CalendarClock,
  Download,
  ExternalLink,
  Loader2,
  Phone,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import * as XLSX from "xlsx"

type PresetKey = "today" | "tomorrow" | "3days" | "7days" | "expired" | "custom"

const PRESET_LABELS: Record<PresetKey, string> = {
  today: "Expiring Today",
  tomorrow: "Expiring Tomorrow",
  "3days": "Next 3 Days",
  "7days": "Next 7 Days",
  expired: "Already Expired",
  custom: "Custom Date Range",
}

function ExpiringDashboardContent() {
  const searchParams = useSearchParams()
  const { user, isPlatformSuperAdmin, hasPermission } = useAuth()
  const roleLower = String(typeof user?.role === "string" ? user.role : user?.role?.name || "").trim().toLowerCase()
  const isSuperAdmin = isPlatformSuperAdmin || ["super_admin", "super admin", "superadmin"].includes(roleLower)
  const { isPageItemPermitted } = usePlatformCustomization()
  const showExpiringKpis = isPageItemPermitted("dashboard_widgets", "expiring_kpis")
  const showExpiringTable = isPageItemPermitted("dashboard_widgets", "expiring_table")
  const canExportData = isPlatformSuperAdmin || (hasPermission("export_data") && !hasPermission("customer_disable_excel_export_report"))
  const [exporting, setExporting] = useState(false)

  const initialPreset = (searchParams.get("preset") as PresetKey) || "today"
  const todayStr = new Date().toISOString().slice(0, 10)

  const [preset, setPreset] = useState<PresetKey>(
    ["today", "tomorrow", "3days", "7days", "expired", "custom"].includes(initialPreset) ? initialPreset : "today"
  )
  const [fromDate, setFromDate] = useState(searchParams.get("from") || todayStr)
  const [toDate, setToDate] = useState(searchParams.get("to") || todayStr)
  const [search, setSearch] = useState("")
  const [organizationId, setOrganizationId] = useState("all")
  const [branchId, setBranchId] = useState("all")
  const [onlineStatus, setOnlineStatus] = useState("all")
  const [page, setPage] = useState(1)
  const [limit] = useState(25)
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<any>(null)

  useEffect(() => {
    const p = searchParams.get("preset") as PresetKey | null
    if (p && ["today", "tomorrow", "3days", "7days", "expired", "custom"].includes(p)) {
      setPreset(p)
      setPage(1)
    }
  }, [searchParams])

  const fetchExpiring = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("preset", preset)
      params.set("page", String(page))
      params.set("limit", String(limit))
      if (preset === "custom") {
        if (fromDate) params.set("from", fromDate)
        if (toDate) params.set("to", toDate)
      }
      if (search.trim()) params.set("search", search.trim())
      if (organizationId !== "all") params.set("organizationId", organizationId)
      if (branchId !== "all") params.set("branchId", branchId)
      if (onlineStatus !== "all") params.set("onlineStatus", onlineStatus)

      const res = await apiRequest<any>(`/dashboard/expiring?${params.toString()}`)
      if (res?.data) {
        setData(res.data)
      }
    } catch (err) {
      console.error("Failed to load expiring dashboard:", err)
    } finally {
      setLoading(false)
    }
  }, [preset, fromDate, toDate, search, organizationId, branchId, onlineStatus, page, limit])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchExpiring()
    }, 200)
    return () => clearTimeout(timer)
  }, [fetchExpiring])

  const kpis = data?.kpis || {}
  const customers: any[] = data?.customers || []
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0, limit }
  const organizations: any[] = data?.filters?.organizations || []
  const allBranches: any[] = data?.filters?.branches || []

  const filteredBranches = useMemo(() => {
    if (organizationId === "all") return allBranches
    const children = allBranches.filter((b) => String(b.parentId) === organizationId)
    return children.length > 0 ? children : allBranches.filter((b) => String(b.id) === organizationId)
  }, [allBranches, organizationId])

  const handleExportExcel = async () => {
    if (!canExportData || exporting) return
    setExporting(true)
    try {
      const allRows: any[] = []
      let curPage = 1
      let totalPages = 1
      do {
        const params = new URLSearchParams()
        params.set("preset", preset)
        params.set("page", String(curPage))
        params.set("limit", "2000")
        if (preset === "custom") {
          if (fromDate) params.set("from", fromDate)
          if (toDate) params.set("to", toDate)
        }
        if (search.trim()) params.set("search", search.trim())
        if (organizationId !== "all") params.set("organizationId", organizationId)
        if (branchId !== "all") params.set("branchId", branchId)
        if (onlineStatus !== "all") params.set("onlineStatus", onlineStatus)

        const res = await apiRequest<any>(`/dashboard/expiring?${params.toString()}`)
        const pageRows = res?.data?.customers || []
        allRows.push(...pageRows)
        totalPages = Math.max(1, Number(res?.data?.pagination?.totalPages || 1))
        curPage++
      } while (curPage <= totalPages && curPage <= 50)

      if (allRows.length === 0) return

      const rows = allRows.map((c, idx) => ({
        "S.No.": idx + 1,
        "Customer ID": c.customerUniqueId,
        Name: c.fullName,
        Username: c.username,
        ...(isSuperAdmin ? { Phone: c.phoneNumber || "" } : {}),
        Address: c.address || "",
        Organization: c.organizationName,
        Branch: c.branchName,
        Plan: c.planName,
        "Expiry Date": c.planEnd ? new Date(c.planEnd).toLocaleString() : "",
        "Days Remaining": c.daysRemaining,
        Status: c.status,
        "RADIUS Status": c.isOnline ? "Online" : "Offline",
      }))
      const ws = XLSX.utils.json_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, "Expiring Customers")
      XLSX.writeFile(wb, `expiring_customers_${preset}_${todayStr}.xlsx`)
    } catch (err) {
      console.error("Failed to export expiring customers:", err)
    } finally {
      setExporting(false)
    }
  }

  const renderDaysBadge = (days: number) => {
    if (days < 0) {
      return (
        <Badge variant="outline" className="bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800">
          Expired {Math.abs(days)}d ago
        </Badge>
      )
    }
    if (days === 0) {
      return (
        <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800">
          Expires Today
        </Badge>
      )
    }
    if (days === 1) {
      return (
        <Badge variant="outline" className="bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800">
          Tomorrow
        </Badge>
      )
    }
    return (
      <Badge variant="outline" className="bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800">
        In {days} days
      </Badge>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <CalendarClock className="h-6 w-6 text-amber-500" />
            Expiring Subscriptions Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Track subscribers expiring today, tomorrow, in 3 / 7 days, expired, or on any custom date — scoped to your branch access.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={fetchExpiring} disabled={loading} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh
          </Button>
          {canExportData && (
            <Button variant="outline" onClick={handleExportExcel} disabled={customers.length === 0} className="gap-2">
              <Download className="h-4 w-4" />
              Export Excel
            </Button>
          )}
        </div>
      </div>

      {/* Clickable Summary KPI Cards */}
      {showExpiringKpis && (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => { setPreset("today"); setPage(1) }}
          className={`text-left rounded-xl transition-all ${preset === "today" ? "ring-2 ring-amber-400 ring-offset-2 dark:ring-offset-slate-950" : "hover:brightness-105"}`}
        >
          <Card className="bg-amber-500 text-white border-0 h-full">
            <CardContent className="p-4">
              <div className="text-2xl font-bold">{Number(kpis.expiringToday ?? 0).toLocaleString()}</div>
              <div className="text-xs opacity-90 mt-1">Expiring Today</div>
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => { setPreset("tomorrow"); setPage(1) }}
          className={`text-left rounded-xl transition-all ${preset === "tomorrow" ? "ring-2 ring-orange-400 ring-offset-2 dark:ring-offset-slate-950" : "hover:brightness-105"}`}
        >
          <Card className="bg-orange-500 text-white border-0 h-full">
            <CardContent className="p-4">
              <div className="text-2xl font-bold">{Number(kpis.expiringTomorrow ?? 0).toLocaleString()}</div>
              <div className="text-xs opacity-90 mt-1">Expiring Tomorrow</div>
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => { setPreset("3days"); setPage(1) }}
          className={`text-left rounded-xl transition-all ${preset === "3days" ? "ring-2 ring-yellow-400 ring-offset-2 dark:ring-offset-slate-950" : "hover:brightness-105"}`}
        >
          <Card className="bg-yellow-600 text-white border-0 h-full">
            <CardContent className="p-4">
              <div className="text-2xl font-bold">{Number(kpis.expiring3Days ?? 0).toLocaleString()}</div>
              <div className="text-xs opacity-90 mt-1">Next 3 Days</div>
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => { setPreset("7days"); setPage(1) }}
          className={`text-left rounded-xl transition-all ${preset === "7days" ? "ring-2 ring-blue-400 ring-offset-2 dark:ring-offset-slate-950" : "hover:brightness-105"}`}
        >
          <Card className="bg-blue-600 text-white border-0 h-full">
            <CardContent className="p-4">
              <div className="text-2xl font-bold">{Number(kpis.expiring7Days ?? 0).toLocaleString()}</div>
              <div className="text-xs opacity-90 mt-1">Next 7 Days</div>
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => { setPreset("expired"); setPage(1) }}
          className={`text-left rounded-xl transition-all ${preset === "expired" ? "ring-2 ring-rose-400 ring-offset-2 dark:ring-offset-slate-950" : "hover:brightness-105"}`}
        >
          <Card className="bg-rose-600 text-white border-0 h-full">
            <CardContent className="p-4">
              <div className="text-2xl font-bold">{Number(kpis.expired ?? 0).toLocaleString()}</div>
              <div className="text-xs opacity-90 mt-1">Already Expired</div>
            </CardContent>
          </Card>
        </button>
      </div>
      )}

      {/* Filters Card */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(["today", "tomorrow", "3days", "7days", "expired", "custom"] as PresetKey[]).map((key) => (
              <Button
                key={key}
                type="button"
                size="sm"
                variant={preset === key ? "default" : "outline"}
                onClick={() => {
                  setPreset(key)
                  setPage(1)
                }}
              >
                {PRESET_LABELS[key]}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search name, username, phone, ID, plan..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                className="pl-9"
              />
            </div>

            <div className="flex items-center gap-2 lg:col-span-2">
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value)
                  setPreset("custom")
                  setPage(1)
                }}
                title="Expiry From Date"
              />
              <span className="text-xs text-muted-foreground">to</span>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value)
                  setPreset("custom")
                  setPage(1)
                }}
                title="Expiry To Date"
              />
            </div>

            {!data?.isBranchScoped && organizations.length > 0 && (
              <Select
                value={organizationId}
                onValueChange={(val) => {
                  setOrganizationId(val)
                  setBranchId("all")
                  setPage(1)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All Organizations" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Organizations</SelectItem>
                  {organizations.map((org) => (
                    <SelectItem key={org.id} value={String(org.id)}>
                      {org.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {filteredBranches.length > 0 && (
              <Select
                value={branchId}
                onValueChange={(val) => {
                  setBranchId(val)
                  setPage(1)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All Branches" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches</SelectItem>
                  {filteredBranches.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Select
              value={onlineStatus}
              onValueChange={(val) => {
                setOnlineStatus(val)
                setPage(1)
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Online / Offline" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All (Online/Offline)</SelectItem>
                <SelectItem value="online">Online Only</SelectItem>
                <SelectItem value="offline">Offline Only</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Subscribers Table */}
      {showExpiringTable && (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-3">
          <CardTitle className="text-base">
            {PRESET_LABELS[preset]}
            {preset === "custom" ? ` (${fromDate} to ${toDate})` : ""}
          </CardTitle>
          <Badge variant="outline">{Number(pagination.total || 0).toLocaleString()} Subscribers</Badge>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading expiring subscribers...
            </div>
          ) : customers.length === 0 ? (
            <div className="text-center py-12 text-sm text-muted-foreground">
              No subscribers found for <strong>{PRESET_LABELS[preset]}</strong> with the current filters.
            </div>
          ) : (
            <>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b bg-muted/50 text-left">
                    <th className="p-2.5">#</th>
                    <th className="p-2.5">Customer</th>
                    <th className="p-2.5">Username</th>
                    <th className="p-2.5">Phone</th>
                    <th className="p-2.5">Organization / Branch</th>
                    <th className="p-2.5">Plan</th>
                    <th className="p-2.5">Expiry Date</th>
                    <th className="p-2.5">Window</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">RADIUS</th>
                    <th className="p-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c, idx) => (
                    <tr key={c.id} className="border-b hover:bg-muted/30">
                      <td className="p-2.5 text-muted-foreground">
                        {(pagination.page - 1) * pagination.limit + idx + 1}
                      </td>
                      <td className="p-2.5">
                        <Link
                          href={`/customers/${c.id}`}
                          className="font-semibold text-blue-600 dark:text-blue-400 hover:underline block"
                        >
                          {c.fullName}
                        </Link>
                        <span className="text-[11px] text-muted-foreground">{c.customerUniqueId}</span>
                      </td>
                      <td className="p-2.5 font-mono">{c.username}</td>
                      <td className="p-2.5 whitespace-nowrap">
                        {c.phoneNumber ? (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3 text-muted-foreground" />
                            {c.phoneNumber}
                          </span>
                        ) : (
                          "N/A"
                        )}
                      </td>
                      <td className="p-2.5">
                        <div className="font-medium">{c.organizationName}</div>
                        {c.branchName && c.branchName !== c.organizationName && (
                          <div className="text-[11px] text-muted-foreground">{c.branchName}</div>
                        )}
                      </td>
                      <td className="p-2.5">{c.planName}</td>
                      <td className="p-2.5 whitespace-nowrap font-mono">
                        {c.planEnd ? new Date(c.planEnd).toLocaleString() : "N/A"}
                      </td>
                      <td className="p-2.5 whitespace-nowrap">{renderDaysBadge(c.daysRemaining)}</td>
                      <td className="p-2.5">
                        <Badge variant="outline" className="capitalize">
                          {c.status}
                        </Badge>
                      </td>
                      <td className="p-2.5">
                        <Badge
                          variant="outline"
                          className={
                            c.isOnline
                              ? "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300"
                              : "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300"
                          }
                        >
                          {c.isOnline ? "Online" : "Offline"}
                        </Badge>
                      </td>
                      <td className="p-2.5 text-right">
                        <Link href={`/customers/${c.id}`}>
                          <Button size="sm" variant="outline" className="h-7 text-xs gap-1">
                            Profile
                            <ExternalLink className="h-3 w-3" />
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {pagination.totalPages > 1 && (
                <div className="flex items-center justify-between mt-4 pt-3 border-t text-xs text-muted-foreground">
                  <span>
                    Page {pagination.page} of {pagination.totalPages} ({pagination.total.toLocaleString()} total)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pagination.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Prev
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
      )}
    </div>
  )
}

export default function ExpiringDashboardPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading expiring dashboard...</div>}>
        <ExpiringDashboardContent />
      </Suspense>
    </DashboardLayout>
  )
}
