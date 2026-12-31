"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import {
  Activity,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Layers,
  Lock,
  Radio,
  RefreshCw,
  Router,
  Search,
  Server,
  ShieldAlert,
  Signal,
  Users,
  Wifi,
  Zap,
} from "lucide-react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts"
import { apiRequest } from "@/lib/api"
import { toast } from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { CustomerStyleKpiCard } from "@/components/ui/customer-style-kit"
import { opticalPowerState } from "./optical-power-indicator"

type Device = {
  id: number
  device: string
  ipAddress: string
  macAddress?: string | null
  firmwareVersion?: string | null
  status: string
  lastContact: string
  uptime?: string
  ProductClass: string
  Manufacturer: string
  SerialNumber: string
  rxPower?: number | null
  oltRxPower?: number | null
  oltName?: string | null
  customerId?: number | null
  customerUniqueId?: string | null
  lead?: { firstName: string; lastName: string } | null
}

type AcsStats = {
  total: number
  online: number
  offline: number
  degraded: number
  onlinePercent: number
  linkedCount: number
  unlinkedCount: number
  withOpticalCount: number
  opticalHealth: {
    good: number
    warning: number
    critical: number
    unknown: number
  }
  informsLast5m: number
  informsLast1h: number
  informsLast24h: number
  latestInformAt: string | null
  topModels: Array<{ name: string; count: number }>
  topManufacturers: Array<{ name: string; count: number }>
  topFirmwares: Array<{ name: string; count: number }>
  recentActivity: Array<{ label: string; count: number }>
  activityWindow: string
}

type ApiResponse = {
  success: boolean
  devices: Device[]
  total: number
  stats?: AcsStats
  pagination?: { page: number; limit: number; total: number; totalPages: number }
}

const CHART_COLORS = ["#7c3aed", "#0ea5e9", "#10b981", "#f59e0b", "#f43f5e"]

function relativeTime(value?: string | null) {
  if (!value) return "Never"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "N/A"
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  if (seconds < 60) return `${seconds}s ago`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  return date.toLocaleDateString()
}

function statusOf(device: Device) {
  const value = String(device.status || "").toLowerCase()
  if (value.includes("online") || value === "up") return "online"
  if (value.includes("degraded") || value.includes("warning")) return "degraded"
  return "offline"
}

function overallOpticalHealth(device: Device) {
  const ontState = opticalPowerState(device.rxPower)
  const oltState = opticalPowerState(device.oltRxPower)
  if (ontState === "critical" || oltState === "critical") return "critical"
  if (ontState === "warning" || oltState === "warning") return "warning"
  if (ontState === "good" || oltState === "good") return "good"
  return "unknown"
}

function cleanLabel(val?: string | null, fallback = "Unknown") {
  const s = String(val ?? "").replace(/\s+/g, " ").trim()
  return s || fallback
}

const STATUS_FILTERS = [
  { key: "all", label: "All CPEs" },
  { key: "online", label: "Online" },
  { key: "offline", label: "Offline" },
  { key: "critical_signal", label: "Critical RX" },
  { key: "warning_signal", label: "Warning RX" },
  { key: "linked", label: "Linked" },
  { key: "unlinked", label: "Unlinked" },
]

export function TR069Dashboard() {
  const [devices, setDevices] = useState<Device[]>([])
  const [stats, setStats] = useState<AcsStats | null>(null)
  const [filteredTotal, setFilteredTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadSucceeded, setLoadSucceeded] = useState(false)
  const [searchInput, setSearchInput] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [refreshingOptics, setRefreshingOptics] = useState<string | null>(null)
  const [showProviderAccess, setShowProviderAccess] = useState(false)
  const [providerSecret, setProviderSecret] = useState("")
  const [providerAccess, setProviderAccess] = useState(false)
  const [syncing, setSyncing] = useState(false)

  const providerHeaders = useCallback(
    (secret = providerAccess ? providerSecret : "") =>
      secret ? { "x-tr069-provider-secret": secret } : undefined,
    [providerAccess, providerSecret]
  )

  const loadDevices = useCallback(
    async (opts?: { page?: number; limit?: number; search?: string; status?: string; secret?: string }) => {
      const targetPage = opts?.page ?? page
      const targetLimit = opts?.limit ?? perPage
      const targetSearch = opts?.search ?? searchQuery
      const targetStatus = opts?.status ?? statusFilter
      const secret = opts?.secret ?? (providerAccess ? providerSecret : "")

      setLoading(true)
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: String(targetLimit),
          includeStats: "true",
        })
        if (targetSearch.trim()) params.set("search", targetSearch.trim())
        if (targetStatus && targetStatus !== "all") params.set("status", targetStatus)

        const response = await apiRequest<ApiResponse>(`/tr069-devices?${params.toString()}`, {
          suppressToast: true,
          headers: providerHeaders(secret),
        })
        const valid = Boolean(response?.success && Array.isArray(response.devices))
        setDevices(valid ? response.devices : [])
        setFilteredTotal(valid ? Number(response.total ?? response.devices.length) : 0)
        if (valid && response.stats) {
          setStats(response.stats)
        }
        setLoadSucceeded(valid)
      } catch (error: any) {
        setDevices([])
        setFilteredTotal(0)
        setLoadSucceeded(false)
        toast.error(error?.message || "Unable to load ACS devices")
      } finally {
        setLoading(false)
      }
    },
    [page, perPage, searchQuery, statusFilter, providerAccess, providerSecret, providerHeaders]
  )

  useEffect(() => {
    void loadDevices()
  }, [loadDevices])

  // Debounce server-side search
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1)
      setSearchQuery(searchInput)
    }, 300)
    return () => clearTimeout(t)
  }, [searchInput])

  useEffect(() => {
    const revealProviderAccess = (event: KeyboardEvent) => {
      if (!(event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "z")) return
      event.preventDefault()
      setShowProviderAccess((value) => !value)
    }
    window.addEventListener("keydown", revealProviderAccess)
    return () => window.removeEventListener("keydown", revealProviderAccess)
  }, [])

  const unlockProviderInventory = async () => {
    const response = await apiRequest<{ authorized: boolean }>("/tr069-devices/provider-access/verify", {
      method: "POST",
      headers: providerHeaders(providerSecret),
      body: "{}",
    })
    if (!response.authorized) return toast.error("Provider access was not authorized")
    setProviderAccess(true)
    setShowProviderAccess(false)
    await loadDevices({ secret: providerSecret, page: 1 })
    toast.success("Provider ACS inventory enabled for this session")
  }

  const lockProviderInventory = async () => {
    setProviderAccess(false)
    setProviderSecret("")
    await loadDevices({ secret: "", page: 1 })
  }

  const syncDevices = async () => {
    setSyncing(true)
    try {
      await apiRequest("/tr069-devices/sync", { method: "POST", headers: providerHeaders(), body: "{}" })
      await loadDevices({ page: 1 })
      toast.success("ACS inventory synchronized")
    } finally {
      setSyncing(false)
    }
  }

  const refreshOptics = async (serial: string) => {
    setRefreshingOptics(serial)
    try {
      const response = await apiRequest<{ success: boolean; data: Partial<Device> }>(
        `/tr069-devices/${encodeURIComponent(serial)}/refresh-optics?force=true`,
        { method: "POST", suppressToast: false }
      )
      if (response.success) {
        setDevices((current) =>
          current.map((device) => (device.SerialNumber === serial ? { ...device, ...response.data } : device))
        )
        toast.success(`Live optical power refreshed for ${serial}`)
      }
    } catch (error: any) {
      toast.error(error?.message || `Unable to read optical power for ${serial}`)
    } finally {
      setRefreshingOptics(null)
    }
  }

  const totalCpes = stats?.total ?? filteredTotal
  const online = stats?.online ?? 0
  const offline = stats?.offline ?? 0
  const degraded = stats?.degraded ?? 0
  const onlinePercent = stats?.onlinePercent ?? (totalCpes > 0 ? Math.round((online / totalCpes) * 100) : 0)
  const linkedCount = stats?.linkedCount ?? 0
  const unlinkedCount = stats?.unlinkedCount ?? 0
  const linkedPercent = totalCpes > 0 ? Math.round((linkedCount / totalCpes) * 100) : 0
  const criticalSignal = stats?.opticalHealth.critical ?? 0
  const warningSignal = stats?.opticalHealth.warning ?? 0
  const goodSignal = stats?.opticalHealth.good ?? 0
  const unknownSignal = stats?.opticalHealth.unknown ?? 0
  const criticalPct = totalCpes > 0 ? Math.round((criticalSignal / totalCpes) * 100) : 0
  const offlinePct = totalCpes > 0 ? Math.round((offline / totalCpes) * 100) : 0

  const statusDonutData = [
    { name: "Online", value: online, color: "#10b981" },
    { name: "Offline", value: offline, color: "#f43f5e" },
    ...(degraded > 0 ? [{ name: "Degraded", value: degraded, color: "#f59e0b" }] : []),
  ]

  const topModels = (stats?.topModels ?? []).map((m) => ({
    name: cleanLabel(m.name),
    count: m.count,
    pct: totalCpes > 0 ? ((m.count / totalCpes) * 100).toFixed(1) : "0.0",
  }))

  const topManufacturers = (stats?.topManufacturers ?? []).map((m) => ({
    name: cleanLabel(m.name),
    count: m.count,
  }))

  const topFirmwares = (stats?.topFirmwares ?? []).map((f) => ({
    name: cleanLabel(f.name, "Unreported"),
    count: f.count,
    pct: totalCpes > 0 ? Math.round((f.count / totalCpes) * 100) : 0,
  }))

  const activitySeries = stats?.recentActivity ?? []
  const totalPages = Math.max(1, Math.ceil(filteredTotal / perPage))

  const applyFilter = (nextStatus: string) => {
    setPage(1)
    setStatusFilter(nextStatus)
  }

  return (
    <div className="tr069-acs-control-center space-y-5 p-1">
      {/* Modern Header Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-[0_8px_28px_-18px_rgba(79,46,229,0.2)] dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-600 text-white shadow-md shadow-violet-600/25">
              <Radio className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${loadSucceeded ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`} />
                <span className="text-[10px] font-bold uppercase tracking-widest text-violet-600 dark:text-violet-400">
                  ACS Operations Center · Live DB Telemetry
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
                ACS Control Center
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5 max-w-2xl">
                Real-time TR-069 &amp; TR-181 fleet registry displaying true uncapped counts across{" "}
                <strong className="text-foreground">{totalCpes.toLocaleString()}</strong> managed CPE devices.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="h-9 gap-1.5 rounded-xl px-3 text-xs font-medium">
              <Lock className="size-3.5 text-violet-600" />
              {providerAccess ? "Provider inventory" : "Customer-linked inventory"}
            </Badge>
            {providerAccess && (
              <Button variant="ghost" size="sm" onClick={lockProviderInventory}>
                Lock view
              </Button>
            )}
            <Button
              size="sm"
              onClick={syncDevices}
              disabled={syncing || loading}
              className="h-9 rounded-xl bg-violet-600 text-white hover:bg-violet-700 text-xs font-semibold shadow-sm"
            >
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
              Synchronize Devices
            </Button>
          </div>
        </div>
      </div>

      {showProviderAccess && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/20 bg-amber-500/[0.05] p-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="text-xs font-semibold">Provider ACS access secret</label>
            <Input
              type="password"
              autoComplete="off"
              value={providerSecret}
              onChange={(event) => setProviderSecret(event.target.value)}
              className="mt-1.5 max-w-lg"
            />
          </div>
          <Button onClick={unlockProviderInventory} disabled={!providerSecret}>
            Unlock complete ACS inventory
          </Button>
        </div>
      )}

      {!loading && totalCpes > 0 && online === 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="space-y-0.5">
            <div className="font-semibold">
              All {totalCpes.toLocaleString()} CPE devices are currently Offline in ACS (CWMP)
            </div>
            <p className="text-[11px] opacity-90">
              Latest CWMP Inform received:{" "}
              <span className="font-mono font-semibold">
                {stats?.latestInformAt
                  ? `${new Date(stats.latestInformAt).toLocaleString()} (${relativeTime(stats.latestInformAt)})`
                  : "Never"}
              </span>
              . Verify that the CWMP service (port 7547) is reachable from the ACS VLAN, then click{" "}
              <strong>Synchronize Devices</strong>.
            </p>
          </div>
        </div>
      )}

      {/* 6 Real Uncapped KPI Cards (Customer Management style) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <CustomerStyleKpiCard
          label="Total Managed CPEs"
          value={totalCpes.toLocaleString()}
          sublabel={`${linkedCount.toLocaleString()} linked · ${unlinkedCount.toLocaleString()} unlinked`}
          tone="violet"
          variant="server"
          active={statusFilter === "all"}
          onClick={() => applyFilter("all")}
          sparkline={activitySeries.length >= 2 ? activitySeries.map((b) => b.count) : [1, 2, 2, 3]}
        />
        <CustomerStyleKpiCard
          label="Online Now"
          value={online.toLocaleString()}
          sublabel={`${onlinePercent}% of fleet`}
          tone="emerald"
          variant="wifi"
          percent={onlinePercent}
          active={statusFilter === "online"}
          onClick={() => applyFilter("online")}
        />
        <CustomerStyleKpiCard
          label="Offline"
          value={offline.toLocaleString()}
          sublabel={`${degraded.toLocaleString()} degraded`}
          tone="rose"
          variant="alert"
          percent={offlinePct}
          active={statusFilter === "offline"}
          onClick={() => applyFilter("offline")}
        />
        <CustomerStyleKpiCard
          label="Recent Informs (1h)"
          value={(stats?.informsLast1h ?? 0).toLocaleString()}
          sublabel={`${(stats?.informsLast5m ?? 0).toLocaleString()} in last 5m`}
          tone="cyan"
          variant="activity"
          sparkline={activitySeries.length >= 2 ? activitySeries.map((b) => b.count) : undefined}
        />
        <CustomerStyleKpiCard
          label="Linked Subscribers"
          value={linkedCount.toLocaleString()}
          sublabel={`${linkedPercent}% mapped to leads`}
          tone="indigo"
          variant="users"
          percent={linkedPercent}
          active={statusFilter === "linked"}
          onClick={() => applyFilter("linked")}
        />
        <CustomerStyleKpiCard
          label="Critical RX (<-27 dBm)"
          value={criticalSignal.toLocaleString()}
          sublabel={`${warningSignal.toLocaleString()} warning (-25..-27)`}
          tone="amber"
          variant="shield"
          percent={criticalPct}
          active={statusFilter === "critical_signal"}
          onClick={() => applyFilter("critical_signal")}
        />
      </div>

      {/* Main Analytics Row: Real Inform Stream + Fleet Health Panels */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left (8 cols): Real CWMP Check-in Activity Chart */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                CWMP Inform Activity Stream
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Real PostgreSQL check-in counts grouped by device <code className="rounded bg-muted px-1">lastContact</code> timestamp
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-[10px] font-semibold">
                {stats?.activityWindow || "Live"}
              </Badge>
              <Badge
                className={`text-[10px] font-bold uppercase rounded-full px-2.5 ${
                  loadSucceeded
                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                    : "bg-rose-500/10 text-rose-600 border-rose-500/20"
                }`}
              >
                ● {loadSucceeded ? "LIVE" : "OFFLINE"}
              </Badge>
            </div>
          </div>

          <div className="h-[220px] w-full">
            {activitySeries.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activitySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="acsInformFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <RechartsTooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid hsl(var(--border))",
                      fontSize: "12px",
                    }}
                    formatter={(val: any) => [`${Number(val).toLocaleString()} devices`, "Informs"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#7c3aed"
                    strokeWidth={2.5}
                    fill="url(#acsInformFill)"
                    activeDot={{ r: 5, fill: "#7c3aed" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed text-xs text-muted-foreground">
                No recent CWMP check-ins recorded in the selected window.
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 pt-1">
            {[
              { label: "Last 5 Min", value: (stats?.informsLast5m ?? 0).toLocaleString() },
              { label: "Last 1 Hour", value: (stats?.informsLast1h ?? 0).toLocaleString() },
              { label: "Last 24 Hours", value: (stats?.informsLast24h ?? 0).toLocaleString() },
              { label: "With Optical RX", value: (stats?.withOpticalCount ?? 0).toLocaleString() },
              { label: "Latest Inform", value: relativeTime(stats?.latestInformAt) },
            ].map((pill) => (
              <div key={pill.label} className="rounded-xl border bg-slate-50/70 dark:bg-slate-800/40 p-2.5 text-center">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  {pill.label}
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 block tabular-nums">
                  {pill.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Right (4 cols): Real Status, Optical Signal Health & Top Manufacturers */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-violet-600" />
                <h4 className="text-xs font-bold uppercase tracking-wider">ACS Fleet Status</h4>
              </div>
              <Badge
                className={`text-[9px] font-bold ${
                  loadSucceeded
                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                    : "bg-rose-500/10 text-rose-600 border-rose-500/20"
                }`}
              >
                {loadSucceeded ? "Operational" : "Unavailable"}
              </Badge>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <button
                type="button"
                onClick={() => applyFilter("online")}
                className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-2.5 hover:bg-emerald-500/10 transition-colors"
              >
                <p className="text-lg font-bold text-emerald-600 tabular-nums">{online.toLocaleString()}</p>
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">Online</p>
              </button>
              <button
                type="button"
                onClick={() => applyFilter("offline")}
                className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-2.5 hover:bg-rose-500/10 transition-colors"
              >
                <p className="text-lg font-bold text-rose-600 tabular-nums">{offline.toLocaleString()}</p>
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">Offline</p>
              </button>
              <button
                type="button"
                onClick={() => applyFilter("degraded")}
                className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-2.5 hover:bg-amber-500/10 transition-colors"
              >
                <p className="text-lg font-bold text-amber-600 tabular-nums">{degraded.toLocaleString()}</p>
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">Degraded</p>
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <div className="flex items-center gap-2">
                <Signal className="h-4 w-4 text-emerald-600" />
                <h4 className="text-xs font-bold uppercase tracking-wider">Optical RX Health</h4>
              </div>
              <span className="text-[10px] font-medium text-muted-foreground">
                {(stats?.withOpticalCount ?? 0).toLocaleString()} measured
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 text-center">
              <div className="p-2 rounded-xl bg-emerald-500/5 border border-emerald-500/15">
                <span className="text-[9px] text-muted-foreground block">Good</span>
                <span className="font-bold text-emerald-600 text-xs tabular-nums">{goodSignal.toLocaleString()}</span>
              </div>
              <button
                type="button"
                onClick={() => applyFilter("warning_signal")}
                className="p-2 rounded-xl bg-amber-500/5 border border-amber-500/15 hover:bg-amber-500/10 transition-colors"
              >
                <span className="text-[9px] text-muted-foreground block">Warn</span>
                <span className="font-bold text-amber-600 text-xs tabular-nums">{warningSignal.toLocaleString()}</span>
              </button>
              <button
                type="button"
                onClick={() => applyFilter("critical_signal")}
                className="p-2 rounded-xl bg-rose-500/5 border border-rose-500/15 hover:bg-rose-500/10 transition-colors"
              >
                <span className="text-[9px] text-muted-foreground block">Crit</span>
                <span className="font-bold text-rose-600 text-xs tabular-nums">{criticalSignal.toLocaleString()}</span>
              </button>
              <div className="p-2 rounded-xl bg-slate-500/5 border border-slate-500/15">
                <span className="text-[9px] text-muted-foreground block">No RX</span>
                <span className="font-bold text-slate-600 dark:text-slate-300 text-xs tabular-nums">{unknownSignal.toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider border-b pb-2">Top Manufacturers</h4>
            <div className="space-y-1.5 text-xs">
              {topManufacturers.length > 0 ? (
                topManufacturers.slice(0, 4).map((m, i) => (
                  <div key={m.name} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                      />
                      <span className="truncate font-medium text-foreground">{m.name}</span>
                    </div>
                    <span className="font-bold tabular-nums text-violet-600 dark:text-violet-400">
                      {m.count.toLocaleString()}
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-muted-foreground text-[11px] py-2">No manufacturer data available.</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Hardware Distribution, Status Ratio & Firmware Breakdown (100% Real DB Aggregates) */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">Fleet Connectivity Ratio</h4>
            <span className="text-[11px] font-semibold text-violet-600">{onlinePercent}% online</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative h-32 w-32 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusDonutData.some((d) => d.value > 0) ? statusDonutData : [{ name: "Empty", value: 1, color: "#e2e8f0" }]}
                    dataKey="value"
                    innerRadius={38}
                    outerRadius={54}
                    strokeWidth={0}
                  >
                    {(statusDonutData.some((d) => d.value > 0) ? statusDonutData : [{ name: "Empty", value: 1, color: "#e2e8f0" }]).map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-sm font-bold tabular-nums">{totalCpes.toLocaleString()}</span>
                <span className="text-[9px] uppercase text-muted-foreground font-semibold">Total</span>
              </div>
            </div>
            <div className="flex-1 space-y-2 text-xs">
              {statusDonutData.map((item) => (
                <div key={item.name} className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    {item.name}
                  </span>
                  <span className="font-bold tabular-nums">{item.value.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">Top Firmware Versions</h4>
            <span className="text-[11px] text-muted-foreground">Real DB distribution</span>
          </div>
          <div className="space-y-2.5">
            {topFirmwares.length > 0 ? (
              topFirmwares.slice(0, 4).map((fw, idx) => (
                <div key={fw.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-mono font-medium truncate" title={fw.name}>{fw.name}</span>
                    <span className="font-bold tabular-nums shrink-0">
                      {fw.count.toLocaleString()} ({fw.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(fw.pct, fw.count > 0 ? 3 : 0)}%`,
                        backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <div className="py-6 text-center text-xs text-muted-foreground">No firmware data reported.</div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">Top Hardware Models</h4>
            <span className="text-[11px] text-muted-foreground">Product classes</span>
          </div>
          <div className="h-32 w-full">
            {topModels.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topModels.slice(0, 4)} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v) => String(v).slice(0, 10)}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <RechartsTooltip
                    contentStyle={{ borderRadius: "10px", fontSize: "11px" }}
                    formatter={(val: any) => [`${Number(val).toLocaleString()} CPEs`, "Count"]}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {topModels.slice(0, 4).map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No model data.</div>
            )}
          </div>
        </div>
      </div>

      {/* Server-Paginated CPE Device Registry Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              CPE Device Registry
              <span className="ml-2 text-xs font-semibold text-violet-600 tabular-nums">
                ({filteredTotal.toLocaleString()} matching)
              </span>
            </h3>
            <p className="text-xs text-muted-foreground">
              Server-side paginated inventory across all {totalCpes.toLocaleString()} ACS records.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-9 rounded-xl pl-9 text-xs"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search serial, IP, MAC, model..."
              />
            </div>
            <Select
              value={String(perPage)}
              onValueChange={(v) => {
                setPage(1)
                setPerPage(Number(v))
              }}
            >
              <SelectTrigger className="h-9 w-[96px] rounded-xl text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10 / page</SelectItem>
                <SelectItem value="20">20 / page</SelectItem>
                <SelectItem value="50">50 / page</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Filter pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => applyFilter(f.key)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                statusFilter === f.key
                  ? "bg-violet-600 text-white shadow-sm"
                  : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
          <Table>
            <TableHeader className="bg-violet-50/50 dark:bg-violet-950/20">
              <TableRow>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider">CPE Serial</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider">Customer</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider">Hardware &amp; Firmware</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider">Status</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider">IPv4 / MAC</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider">Optical (ONT | OLT)</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider">Last Contact</TableHead>
                <TableHead className="w-[84px] text-right text-[11px] font-bold uppercase tracking-wider">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-12 text-center text-xs text-muted-foreground">
                    Loading CPE devices...
                  </TableCell>
                </TableRow>
              ) : devices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-12 text-center text-xs text-muted-foreground">
                    No CPE devices matched your filter.
                  </TableCell>
                </TableRow>
              ) : (
                devices.map((device) => {
                  const status = statusOf(device)
                  const health = overallOpticalHealth(device)
                  const ontState = opticalPowerState(device.rxPower)
                  const oltState = opticalPowerState(device.oltRxPower)
                  const customerName = device.lead
                    ? `${device.lead.firstName} ${device.lead.lastName}`.trim()
                    : device.customerUniqueId || "Unassigned"

                  return (
                    <TableRow key={device.id || device.SerialNumber} className="hover:bg-violet-50/20 dark:hover:bg-violet-950/10">
                      <TableCell className="py-3">
                        <Link
                          className="inline-flex items-center gap-1 font-mono text-xs font-bold text-violet-700 dark:text-violet-400 hover:underline"
                          href={`/tr069/device/${encodeURIComponent(device.SerialNumber)}`}
                        >
                          {device.SerialNumber}
                          <ExternalLink className="h-3 w-3 opacity-70" />
                        </Link>
                      </TableCell>

                      <TableCell className="py-3 text-xs">
                        {device.customerId ? (
                          <Link
                            href={`/customers/${device.customerId}`}
                            className="font-semibold text-foreground hover:text-violet-600 hover:underline"
                          >
                            {customerName}
                          </Link>
                        ) : (
                          <span className="font-medium text-muted-foreground">{customerName}</span>
                        )}
                        {device.customerUniqueId && device.lead && (
                          <div className="font-mono text-[10px] text-muted-foreground">{device.customerUniqueId}</div>
                        )}
                      </TableCell>

                      <TableCell className="py-3 text-xs">
                        <div className="font-semibold text-foreground">
                          {cleanLabel(device.Manufacturer)} {cleanLabel(device.ProductClass, "")}
                        </div>
                        {device.firmwareVersion && (
                          <div className="font-mono text-[10px] text-muted-foreground truncate max-w-[180px]">
                            {cleanLabel(device.firmwareVersion)}
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            status === "online"
                              ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : status === "degraded"
                                ? "border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                : "border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${
                              status === "online" ? "bg-emerald-500 animate-pulse" : status === "degraded" ? "bg-amber-500" : "bg-rose-500"
                            }`}
                          />
                          {status}
                        </span>
                      </TableCell>

                      <TableCell className="py-3 font-mono text-xs">
                        <div className="font-semibold text-foreground">{device.ipAddress || "N/A"}</div>
                        {device.macAddress && (
                          <div className="text-[10px] text-muted-foreground">{device.macAddress}</div>
                        )}
                      </TableCell>

                      <TableCell className="py-3" title={device.oltName || undefined}>
                        <div className="flex items-center gap-2 text-xs font-mono">
                          <span
                            className={`inline-block h-2 w-2 rounded-full ${
                              health === "good"
                                ? "bg-emerald-500"
                                : health === "warning"
                                  ? "bg-amber-500"
                                  : health === "critical"
                                    ? "bg-rose-500"
                                    : "bg-slate-300"
                            }`}
                          />
                          <span
                            className={`font-semibold ${
                              ontState === "good"
                                ? "text-emerald-600"
                                : ontState === "warning"
                                  ? "text-amber-600"
                                  : ontState === "critical"
                                    ? "text-rose-600"
                                    : "text-muted-foreground"
                            }`}
                          >
                            {device.rxPower != null ? `${Number(device.rxPower).toFixed(2)}` : "N/A"}
                          </span>
                          <span className="text-muted-foreground">|</span>
                          <span
                            className={`font-semibold ${
                              oltState === "good"
                                ? "text-emerald-600"
                                : oltState === "warning"
                                  ? "text-amber-600"
                                  : oltState === "critical"
                                    ? "text-rose-600"
                                    : "text-muted-foreground"
                            }`}
                          >
                            {device.oltRxPower != null ? `${Number(device.oltRxPower).toFixed(2)} dBm` : "—"}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell className="py-3 text-xs text-muted-foreground font-medium">
                        {relativeTime(device.lastContact)}
                      </TableCell>

                      <TableCell className="py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => refreshOptics(device.SerialNumber)}
                            disabled={refreshingOptics === device.SerialNumber}
                            title="Refresh optical readings"
                            className="h-8 w-8 text-muted-foreground hover:text-violet-600"
                          >
                            <RefreshCw className={`h-3.5 w-3.5 ${refreshingOptics === device.SerialNumber ? "animate-spin" : ""}`} />
                          </Button>
                          <Button variant="ghost" size="icon" asChild className="h-8 w-8 text-violet-600 hover:bg-violet-500/10">
                            <Link href={`/tr069/device/${encodeURIComponent(device.SerialNumber)}`} title="Open device workspace">
                              <Eye className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground pt-1">
          <span>
            Showing{" "}
            <strong className="text-foreground">
              {filteredTotal === 0 ? 0 : (page - 1) * perPage + 1}–{Math.min(page * perPage, filteredTotal)}
            </strong>{" "}
            of <strong className="text-foreground">{filteredTotal.toLocaleString()}</strong> CPEs
          </span>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" className="h-8 rounded-lg text-xs" disabled={page <= 1} onClick={() => setPage(1)}>
              First
            </Button>
            <Button variant="outline" size="icon" className="h-8 w-8 rounded-lg" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="px-2 font-medium text-foreground tabular-nums">
              Page {page} / {totalPages}
            </span>
            <Button variant="outline" size="icon" className="h-8 w-8 rounded-lg" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" className="h-8 rounded-lg text-xs" disabled={page >= totalPages} onClick={() => setPage(totalPages)}>
              Last
            </Button>
          </div>
        </div>
      </div>

      {/* Automation & Service Tools */}
      <div className="space-y-3 pt-2">
        <div>
          <h2 className="text-sm font-bold">Automation &amp; Service Tools</h2>
          <p className="text-xs text-muted-foreground">Jump directly to TR-069 provisioning, presets, firmware, and configuration modules.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {[
            { title: "Zero-touch Provisioning", description: "Enroll CPEs using provisioning rules.", href: "/tr069/provisions", icon: Zap },
            { title: "Firmware Rollout", description: "Manage ACS firmware files and updates.", href: "/tr069/files", icon: RefreshCw },
            { title: "Wi-Fi Config Templates", description: "Maintain reusable configuration presets.", href: "/tr069/presets", icon: Wifi },
            { title: "Virtual Parameters", description: "Manage calculated TR-069 parameters.", href: "/tr069/virtual-parameters", icon: Layers },
            { title: "Virtual Hosts", description: "Map dynamic ACS virtual host entries.", href: "/tr069/virtual-hosts", icon: Router },
            { title: "ACS Configuration", description: "Review server and protocol configuration.", href: "/tr069/config", icon: ShieldAlert },
          ].map((tool) => (
            <Link
              key={tool.title}
              href={tool.href}
              className="group rounded-2xl border border-slate-200/80 bg-white/95 p-4 transition-all hover:-translate-y-0.5 hover:border-violet-400/60 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
            >
              <span className="mb-3 grid size-9 place-items-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
                <tool.icon className="size-4" />
              </span>
              <span className="block text-xs font-bold text-foreground">{tool.title}</span>
              <span className="mt-1 block text-[10.5px] leading-relaxed text-muted-foreground">{tool.description}</span>
              <span className="mt-2.5 inline-flex items-center text-[10.5px] font-semibold text-violet-600 dark:text-violet-400">
                Open <ExternalLink className="ml-1 size-3" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
