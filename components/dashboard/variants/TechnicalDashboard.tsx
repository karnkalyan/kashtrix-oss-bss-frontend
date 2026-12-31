"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Cpu,
  ExternalLink,
  Network,
  Radio,
  RefreshCw,
  Router,
  Search,
  Server,
  ShieldAlert,
  Ticket,
  WifiOff,
} from "lucide-react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts"
import { apiRequest } from "@/lib/api"
import { getWebSocketClient } from "@/lib/websocket-client"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHeader } from "@/components/ui/page-header"
import { CustomerStyleKpiCard } from "@/components/ui/customer-style-kit"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { AnimatedNocTopology } from "@/components/network/animated-noc-topology"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"

type Snapshot = {
  generatedAt: string
  source: string
  summary: {
    nodes: number
    online: number
    offline: number
    maintenance: number
    openTickets: number
    criticalTickets: number
    activeTasks: number
    onts: { total: number; online: number; offline: number }
    olts?: { total: number; online: number; offline: number; maintenance: number }
  }
  nodes: Array<{
    id: number
    name: string
    source: string
    deviceType: string
    vendor?: string
    model?: string
    address: string
    status: string
    statusMessage?: string
    lastSeenAt?: string
  }>
  olts?: Array<{
    id: number
    source: string
    name: string
    vendor?: string
    model?: string
    address: string
    status: string
    lastSeenAt?: string
    totalPorts: number
    usedPorts: number
    totalSubscribers: number
    activeSubscribers: number
  }>
  recentTickets: Array<{
    id: number
    ticketNumber: string
    title: string
    priority: string
    status: string
    createdAt: string
  }>
  telemetry: { available: boolean; reason?: string }
}

const DONUT_COLORS = ["#10b981", "#f43f5e", "#f59e0b"]

export function TechnicalDashboard() {
  const { formatDateTime } = useCalendarSystem()
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [nodeSearch, setNodeSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "online" | "offline">("all")
  const [nodePage, setNodePage] = useState(1)
  const [nodePageSize, setNodePageSize] = useState(10)
  const [oltSearch, setOltSearch] = useState("")
  const [oltPage, setOltPage] = useState(1)
  const oltPageSize = 6

  const refresh = useCallback(async () => {
    try {
      setLoading(true)
      const response = await apiRequest<{ success: boolean; data: Snapshot }>("/network-operations/dashboard", {
        suppressToast: true,
      })
      setSnapshot(response.data)
      setError("")
    } catch (cause: any) {
      setError(cause?.message || "Network operations data is unavailable.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
    const socket = getWebSocketClient()
    const dispose = socket?.on("network-operations:snapshot", (data) => {
      setSnapshot(data)
      setError("")
      setLoading(false)
    })
    const subscribe = () => socket?.send({ type: "noc:subscribe", data: {} })
    const disposeConnected = socket?.on("connected", subscribe)
    subscribe()
    const fallback = setInterval(refresh, 60000)
    return () => {
      clearInterval(fallback)
      socket?.send({ type: "noc:unsubscribe", data: {} })
      dispose?.()
      disposeConnected?.()
    }
  }, [refresh])

  const kpis = useMemo(
    () => [
      {
        label: "Network Nodes",
        value: snapshot?.summary.nodes ?? "—",
        sub: `${snapshot?.summary.olts?.total ?? 0} OLTs managed`,
        icon: Router,
        accent: "from-sky-500/15 to-sky-500/5 border-l-sky-500",
        iconBg: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
      },
      {
        label: "Nodes Online",
        value: snapshot?.summary.online ?? "—",
        sub: snapshot?.summary.nodes
          ? `${Math.round((snapshot.summary.online / Math.max(snapshot.summary.nodes, 1)) * 100)}% availability`
          : "Live telemetry",
        icon: CheckCircle2,
        accent: "from-emerald-500/15 to-emerald-500/5 border-l-emerald-500",
        iconBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
      },
      {
        label: "Offline / Alert",
        value: snapshot?.summary.offline ?? "—",
        sub: `${snapshot?.summary.maintenance ?? 0} in maintenance`,
        icon: WifiOff,
        accent: "from-rose-500/15 to-rose-500/5 border-l-rose-500",
        iconBg: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
      },
      {
        label: "Online ONUs",
        value: snapshot ? `${snapshot.summary.onts.online}/${snapshot.summary.onts.total}` : "—",
        sub: `${snapshot?.summary.onts.offline ?? 0} offline ONTs`,
        icon: Cpu,
        accent: "from-cyan-500/15 to-cyan-500/5 border-l-cyan-500",
        iconBg: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
      },
      {
        label: "Open Tickets",
        value: snapshot?.summary.openTickets ?? "—",
        sub: `${snapshot?.summary.criticalTickets ?? 0} critical priority`,
        icon: AlertTriangle,
        accent: "from-amber-500/15 to-amber-500/5 border-l-amber-500",
        iconBg: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
      },
      {
        label: "Active Tasks",
        value: snapshot?.summary.activeTasks ?? "—",
        sub: "NOC & field queue",
        icon: Clock3,
        accent: "from-violet-500/15 to-violet-500/5 border-l-violet-500",
        iconBg: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
      },
    ],
    [snapshot]
  )

  const donutData = useMemo(
    () => [
      { name: "Online", value: snapshot?.summary.online || 0 },
      { name: "Offline", value: snapshot?.summary.offline || 0 },
      { name: "Maintenance", value: snapshot?.summary.maintenance || 0 },
    ],
    [snapshot]
  )

  const oltChartData = useMemo(() => {
    return [...(snapshot?.olts || [])]
      .sort((a, b) => Number(b.totalSubscribers || 0) - Number(a.totalSubscribers || 0) || Number(b.usedPorts || 0) - Number(a.usedPorts || 0))
      .slice(0, 10)
      .map((o) => ({
        name: o.name.length > 14 ? `…${o.name.slice(-12)}` : o.name,
        used: Number(o.usedPorts || 0),
        free: Math.max(0, Number(o.totalPorts || 0) - Number(o.usedPorts || 0)),
        onts: Number(o.totalSubscribers || 0),
      }))
  }, [snapshot])

  const filteredOlts = useMemo(() => {
    const q = oltSearch.trim().toLowerCase()
    return (snapshot?.olts || []).filter((o) => {
      if (!q) return true
      return (
        o.name.toLowerCase().includes(q) ||
        String(o.address || "").toLowerCase().includes(q) ||
        String(o.vendor || "").toLowerCase().includes(q) ||
        String(o.model || "").toLowerCase().includes(q)
      )
    })
  }, [snapshot, oltSearch])

  const oltTotalPages = Math.max(1, Math.ceil(filteredOlts.length / oltPageSize))
  const safeOltPage = Math.min(oltPage, oltTotalPages)
  const paginatedOlts = filteredOlts.slice((safeOltPage - 1) * oltPageSize, safeOltPage * oltPageSize)

  const filteredNodes = useMemo(() => {
    const q = nodeSearch.trim().toLowerCase()
    return (snapshot?.nodes || []).filter((n) => {
      if (statusFilter === "online" && n.status !== "online") return false
      if (statusFilter === "offline" && n.status === "online") return false
      if (!q) return true
      return (
        n.name.toLowerCase().includes(q) ||
        n.address.toLowerCase().includes(q) ||
        n.deviceType.toLowerCase().includes(q) ||
        (n.vendor || "").toLowerCase().includes(q)
      )
    })
  }, [snapshot, nodeSearch, statusFilter])

  const nodeTotalPages = Math.max(1, Math.ceil(filteredNodes.length / nodePageSize))
  const safeNodePage = Math.min(nodePage, nodeTotalPages)
  const paginatedNodes = filteredNodes.slice((safeNodePage - 1) * nodePageSize, safeNodePage * nodePageSize)

  const uptimePct = snapshot?.summary.nodes
    ? Math.round((snapshot.summary.online / Math.max(snapshot.summary.nodes, 1)) * 100)
    : 0

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title="NOC Command & Network Operations"
        description="Real-time topology, optical fleet health, SNMP node matrix, and active NOC escalations."
        icon={Network}
        badge={{ text: "LIVE", variant: "success" }}
        breadcrumbs={[
          { label: "NOC & Operations", href: "/monitoring/dashboard" },
          { label: "NOC Command" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/monitoring/dashboard">
                <Activity className="mr-1.5 size-3.5" /> Telemetry Monitor
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
              <RefreshCw className={`mr-1.5 size-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>
        }
      />

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
          {error}
        </div>
      )}

      {/* Customer-Management Style Animated KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <CustomerStyleKpiCard
          label="Network Nodes"
          value={snapshot?.summary.nodes ?? "—"}
          sublabel={`${snapshot?.summary.olts?.total ?? 0} OLTs managed`}
          tone="violet"
          variant="server"
          active={statusFilter === "all"}
          onClick={() => { setStatusFilter("all"); setNodePage(1) }}
        />
        <CustomerStyleKpiCard
          label="Nodes Online"
          value={snapshot?.summary.online ?? "—"}
          percent={uptimePct}
          sublabel="Live availability"
          tone="emerald"
          variant="check"
          active={statusFilter === "online"}
          onClick={() => { setStatusFilter("online"); setNodePage(1) }}
        />
        <CustomerStyleKpiCard
          label="Offline / Alert"
          value={snapshot?.summary.offline ?? "—"}
          percent={snapshot?.summary.nodes ? Math.round((snapshot.summary.offline / Math.max(1, snapshot.summary.nodes)) * 100) : 0}
          sublabel={`${snapshot?.summary.maintenance ?? 0} in maintenance`}
          tone="rose"
          variant="alert"
          active={statusFilter === "offline"}
          onClick={() => { setStatusFilter("offline"); setNodePage(1) }}
        />
        <CustomerStyleKpiCard
          label="Online ONUs"
          value={snapshot ? `${snapshot.summary.onts.online}/${snapshot.summary.onts.total}` : "—"}
          percent={snapshot?.summary.onts.total ? Math.round((snapshot.summary.onts.online / snapshot.summary.onts.total) * 100) : 0}
          sublabel={`${snapshot?.summary.onts.offline ?? 0} offline ONTs`}
          tone="cyan"
          variant="wifi"
        />
        <CustomerStyleKpiCard
          label="Open Tickets"
          value={snapshot?.summary.openTickets ?? "—"}
          sublabel={`${snapshot?.summary.criticalTickets ?? 0} critical priority`}
          tone="amber"
          variant="ticket"
        />
        <CustomerStyleKpiCard
          label="Active Tasks"
          value={snapshot?.summary.activeTasks ?? "—"}
          sublabel="NOC & field queue"
          tone="indigo"
          variant="wrench"
        />
      </div>

      {/* Interactive NOC Connectivity Topology (Live SNMP & Ports) — Kept Intact! */}
      <AnimatedNocTopology compact={true} showCharts={true} />

      {/* Enhanced Animated Analytics Row */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Infrastructure Health Donut */}
        <Card className="lg:col-span-4 rounded-2xl shadow-sm">
          <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Server className="size-4 text-emerald-500" /> Infrastructure Availability
            </CardTitle>
            <Badge variant="outline" className="font-mono text-xs">{uptimePct}% UP</Badge>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            <div className="h-44 w-full flex items-center">
              <div className="w-40 h-40 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={44}
                      outerRadius={66}
                      paddingAngle={3}
                    >
                      {donutData.map((_, i) => (
                        <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-2.5 pl-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-emerald-500" /> Online</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{snapshot?.summary.online ?? 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-rose-500" /> Offline</span>
                  <span className="font-mono font-bold text-rose-600 dark:text-rose-400">{snapshot?.summary.offline ?? 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-amber-500" /> Maintenance</span>
                  <span className="font-mono font-bold text-amber-600 dark:text-amber-400">{snapshot?.summary.maintenance ?? 0}</span>
                </div>
                <div className="pt-2 border-t flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>ONU Optical Fleet</span>
                  <span className="font-mono font-semibold text-foreground">
                    {snapshot?.summary.onts.online ?? 0} / {snapshot?.summary.onts.total ?? 0}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* OLT Port Capacity Bar Chart */}
        <Card className="lg:col-span-5 rounded-2xl shadow-sm">
          <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Network className="size-4 text-indigo-500" /> OLT PON Port Capacity
            </CardTitle>
            <Button asChild variant="ghost" size="sm" className="h-7 text-xs">
              <Link href="/fiber/olt">Open OLT Manager →</Link>
            </Button>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            {oltChartData.length > 0 ? (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={oltChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <RechartsTooltip />
                    <Bar dataKey="used" name="Used Ports" stackId="a" fill="#6366f1" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="free" name="Free Ports" stackId="a" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-44 flex items-center justify-center text-xs text-muted-foreground">
                No OLT port metrics reported yet.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Critical Tickets & Workload */}
        <Card className="lg:col-span-3 rounded-2xl shadow-sm">
          <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <ShieldAlert className="size-4 text-rose-500" /> NOC Escalations
            </CardTitle>
            <Link href="/tickets" className="text-[11px] font-semibold text-primary hover:underline">
              All Tickets
            </Link>
          </CardHeader>
          <CardContent className="p-4 pt-1 space-y-2.5">
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-2.5">
                <div className="text-xl font-extrabold text-rose-600 dark:text-rose-400">{snapshot?.summary.criticalTickets ?? 0}</div>
                <div className="text-[10px] text-muted-foreground">Critical Tickets</div>
              </div>
              <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-2.5">
                <div className="text-xl font-extrabold text-violet-600 dark:text-violet-400">{snapshot?.summary.activeTasks ?? 0}</div>
                <div className="text-[10px] text-muted-foreground">Active Tasks</div>
              </div>
            </div>
            <div className="space-y-1.5 max-h-28 overflow-y-auto">
              {(snapshot?.recentTickets || []).slice(0, 3).map((t) => (
                <Link
                  key={t.id}
                  href={`/tickets/${t.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] hover:bg-muted/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{t.title}</div>
                    <div className="font-mono text-[10px] text-muted-foreground">{t.ticketNumber}</div>
                  </div>
                  <Badge variant="outline" className="text-[9px] shrink-0">{t.priority}</Badge>
                </Link>
              ))}
              {!(snapshot?.recentTickets || []).length && (
                <div className="text-center py-3 text-[11px] text-muted-foreground flex items-center justify-center gap-1.5">
                  <Ticket className="size-3.5" /> No recent open escalations
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Live Node Matrix + Fiber OLT Fleet Side-by-Side */}
      <div className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-7 rounded-2xl shadow-sm">
          <CardHeader className="p-4 pb-3 border-b flex flex-wrap flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-bold">Live Managed Node Matrix ({filteredNodes.length})</CardTitle>
              <p className="text-[11px] text-muted-foreground">Real-time reachability across routers, switches, firewalls, and servers</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                <Input
                  value={nodeSearch}
                  onChange={(e) => { setNodeSearch(e.target.value); setNodePage(1) }}
                  placeholder="Filter node / IP..."
                  className="h-8 w-44 pl-8 text-xs"
                />
              </div>
              <div className="flex rounded-lg border p-0.5 text-[11px]">
                {(["all", "online", "offline"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => { setStatusFilter(st); setNodePage(1) }}
                    className={`px-2 py-1 rounded-md capitalize font-medium transition-colors ${
                      statusFilter === st ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Node</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Seen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedNodes.length ? (
                  paginatedNodes.map((node) => (
                    <TableRow key={`${node.source}-${node.id}`} className="hover:bg-muted/40">
                      <TableCell className="font-medium">
                        <Link
                          href={
                            node.source === "fiber-olt"
                              ? "/fiber/olt"
                              : `/network-admin/devices/${node.id}/overview?deviceType=${encodeURIComponent(node.deviceType)}`
                          }
                          className="font-semibold text-primary hover:underline inline-flex items-center gap-1"
                        >
                          {node.name}
                          <ExternalLink className="size-3" />
                        </Link>
                        <div className="text-[10px] text-muted-foreground">
                          {node.vendor} {node.model}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-[10px] font-mono">{node.deviceType}</Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{node.address}</TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            node.status === "online"
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : node.status === "maintenance"
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${
                              node.status === "online"
                                ? "bg-emerald-500 animate-pulse"
                                : node.status === "maintenance"
                                  ? "bg-amber-500"
                                  : "bg-rose-500"
                            }`}
                          />
                          {node.status}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {node.lastSeenAt ? formatDateTime(node.lastSeenAt) : "Never"}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-xs text-muted-foreground">
                      No matching network nodes.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            {filteredNodes.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <span>Showing {(safeNodePage - 1) * nodePageSize + 1}–{Math.min(safeNodePage * nodePageSize, filteredNodes.length)} of {filteredNodes.length}</span>
                  <select
                    value={nodePageSize}
                    onChange={(e) => { setNodePageSize(Number(e.target.value)); setNodePage(1) }}
                    className="h-7 rounded-md border bg-background px-1.5 text-xs"
                  >
                    {[5, 10, 20, 50].map((n) => (
                      <option key={n} value={n}>{n} / page</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" className="h-7 text-xs px-2.5" disabled={safeNodePage <= 1} onClick={() => setNodePage((p) => Math.max(1, p - 1))}>
                    Previous
                  </Button>
                  <span className="font-mono text-[11px] px-1">Page {safeNodePage} / {nodeTotalPages}</span>
                  <Button size="sm" variant="outline" className="h-7 text-xs px-2.5" disabled={safeNodePage >= nodeTotalPages} onClick={() => setNodePage((p) => Math.min(nodeTotalPages, p + 1))}>
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-5 rounded-2xl shadow-sm">
          <CardHeader className="p-4 pb-3 border-b space-y-2.5">
            <div className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-bold">Fiber OLT Fleet ({filteredOlts.length} / {snapshot?.summary.olts?.total ?? 0})</CardTitle>
                <p className="text-[11px] text-muted-foreground">Live PON port usage &amp; optical subscriber load</p>
              </div>
              <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                <Link href="/fiber/olt">Manage OLTs</Link>
              </Button>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input
                value={oltSearch}
                onChange={(e) => { setOltSearch(e.target.value); setOltPage(1) }}
                placeholder="Search OLT name, IP, vendor…"
                className="h-8 pl-8 text-xs"
              />
            </div>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            {paginatedOlts.length ? (
              paginatedOlts.map((olt) => {
                const portPct = olt.totalPorts ? Math.round((olt.usedPorts / olt.totalPorts) * 100) : 0
                return (
                  <motion.div
                    key={`${olt.source}-${olt.id}`}
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="rounded-xl border p-3 hover:border-primary/40 transition-colors space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={olt.source === "fiber-olt" ? "/fiber/olt" : `/network-admin/devices/${olt.id}/overview`}
                          className="font-bold text-sm hover:text-primary hover:underline truncate block"
                        >
                          {olt.name}
                        </Link>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {[olt.vendor, olt.model].filter(Boolean).join(" ")} · {olt.address}
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          olt.status === "online"
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600"
                            : "border-rose-500/30 bg-rose-500/10 text-rose-600"
                        }
                      >
                        {olt.status}
                      </Badge>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-muted-foreground">
                          PON Ports: <strong className="text-foreground font-mono">{olt.usedPorts}/{olt.totalPorts || 0}</strong>
                        </span>
                        <span className="text-muted-foreground">
                          ONTs: <strong className="text-foreground font-mono">{olt.activeSubscribers}/{olt.totalSubscribers}</strong>
                        </span>
                      </div>
                      <Progress value={portPct} className="h-1.5" />
                    </div>
                  </motion.div>
                )
              })
            ) : (
              <div className="py-12 text-center text-xs text-muted-foreground">No OLT devices match your search.</div>
            )}
            {filteredOlts.length > oltPageSize && (
              <div className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                <span>Showing {(safeOltPage - 1) * oltPageSize + 1}–{Math.min(safeOltPage * oltPageSize, filteredOlts.length)} of {filteredOlts.length}</span>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" className="h-7 text-xs px-2.5" disabled={safeOltPage <= 1} onClick={() => setOltPage((p) => Math.max(1, p - 1))}>
                    Prev
                  </Button>
                  <span className="font-mono text-[11px] px-1">{safeOltPage}/{oltTotalPages}</span>
                  <Button size="sm" variant="outline" className="h-7 text-xs px-2.5" disabled={safeOltPage >= oltTotalPages} onClick={() => setOltPage((p) => Math.min(oltTotalPages, p + 1))}>
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="text-right text-[10px] text-muted-foreground">
        Updated {snapshot?.generatedAt ? formatDateTime(snapshot.generatedAt) : "—"} · source: {snapshot?.source || "unavailable"}
      </div>
    </div>
  )
}
