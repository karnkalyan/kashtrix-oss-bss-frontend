"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { apiRequest } from "@/lib/api"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"
import { toast } from "react-hot-toast"
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Clock,
  Cpu,
  Download,
  Loader2,
  Radio,
  RefreshCw,
  Search,
  Server,
  Signal,
  WifiOff,
} from "lucide-react"
import {
  CustomerStyleChartsRow,
  CustomerStyleKpiCard,
} from "@/components/ui/customer-style-kit"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
  Legend,
} from "recharts"

interface RadiusSession {
  radacctid?: number | string
  acctsessionid?: string
  username: string
  nasipaddress?: string
  nasportid?: string
  framedipaddress?: string
  callingstationid?: string
  acctstarttime?: string
  acctstoptime?: string | null
  acctterminatecause?: string | null
  acctsessiontime?: number
  acctinputoctets?: number | string
  acctoutputoctets?: number | string
  downloadedBytes: number
  uploadedBytes: number
  customerName?: string
  customerId?: number
  customerUniqueId?: string
}

interface OnlineOntRow {
  id: string | number
  serialNumber: string
  ontId?: string | number | null
  status: string
  ipAddress?: string | null
  macAddress?: string | null
  rxPower?: number | null
  txPower?: number | null
  uptime?: string | null
  oltName?: string | null
  oltIp?: string | null
  fsp?: string | null
  lastSync?: string | null
  customerId?: number | null
  customerUniqueId?: string | null
  customerName?: string | null
  username?: string | null
  phoneNumber?: string | null
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B"
  const units = ["B", "KB", "MB", "GB", "TB"]
  let val = bytes
  let idx = 0
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024
    idx += 1
  }
  return `${val.toFixed(idx >= 2 ? 2 : 0)} ${units[idx]}`
}

function formatSessionDuration(seconds?: number): string {
  const s = Number(seconds || 0)
  if (!Number.isFinite(s) || s <= 0) return "—"
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m ${s % 60}s`
}

export default function LiveActiveSessionsPage() {
  const { formatDateTime } = useCalendarSystem()
  const [activeTab, setActiveTab] = useState<"radius" | "onts" | "recent">("radius")
  const [didAutoSelectTab, setDidAutoSelectTab] = useState(false)
  const [sessions, setSessions] = useState<RadiusSession[]>([])
  const [recentSessions, setRecentSessions] = useState<RadiusSession[]>([])
  const [onlineOnts, setOnlineOnts] = useState<OnlineOntRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [nasFilter, setNasFilter] = useState("ALL")
  const [disconnectingUser, setDisconnectingUser] = useState<string | null>(null)

  const normalizeRadiusList = (
    rawList: any[],
    custByUsername: Map<string, { id: number; name: string; uid: string }>
  ): RadiusSession[] => {
    return rawList.map((s: any) => {
      const username = String(s.username || s.userName || s.user || "").trim()
      const matched = custByUsername.get(username.toLowerCase())
      const downloadedBytes = Number(s.acctoutputoctets ?? s.outputOctets ?? s.downloadBytes ?? 0) || 0
      const uploadedBytes = Number(s.acctinputoctets ?? s.inputOctets ?? s.uploadBytes ?? 0) || 0
      return {
        ...s,
        username,
        nasipaddress: s.nasipaddress || s.nasIpAddress || s.nas || "—",
        nasportid: s.nasportid || s.nasPortId || "",
        framedipaddress: s.framedipaddress || s.framedIpAddress || s.ipAddress || "—",
        callingstationid: s.callingstationid || s.callingStationId || s.macAddress || "—",
        acctstarttime: s.acctstarttime || s.acctStartTime || s.startTime || null,
        acctstoptime: s.acctstoptime || s.acctStopTime || null,
        acctterminatecause: s.acctterminatecause || s.acctTerminateCause || null,
        acctsessiontime: Number(s.acctsessiontime ?? s.acctSessionTime ?? s.sessionTime ?? 0) || 0,
        downloadedBytes,
        uploadedBytes,
        customerName: matched?.name || s.customerName || username,
        customerId: matched?.id,
        customerUniqueId: matched?.uid,
      }
    })
  }

  const loadSessions = useCallback(async () => {
    setLoading(true)
    try {
      const [sessRes, custRes] = await Promise.allSettled([
        apiRequest<any>("/customer/sessions?limit=500", { suppressToast: true }),
        apiRequest<any>("/customer?limit=500", { suppressToast: true }),
      ])

      const custByUsername = new Map<string, { id: number; name: string; uid: string }>()
      if (custRes.status === "fulfilled") {
        const list = Array.isArray(custRes.value)
          ? custRes.value
          : Array.isArray(custRes.value?.data)
            ? custRes.value.data
            : []
        for (const c of list) {
          const fullName = [c.firstName, c.lastName].filter(Boolean).join(" ").trim() || c.customerUniqueId || ""
          const usernames = [
            c.username,
            c.radiusUsername,
            ...(Array.isArray(c.connectionUsers) ? c.connectionUsers.map((u: any) => u.username) : []),
          ].filter(Boolean)
          for (const u of usernames) {
            custByUsername.set(String(u).toLowerCase(), { id: c.id, name: fullName, uid: c.customerUniqueId })
          }
        }
      }

      const payload = sessRes.status === "fulfilled" ? sessRes.value : {}
      const rawActive = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.sessions)
          ? payload.sessions
          : Array.isArray(payload?.data)
            ? payload.data
            : []
      const rawRecent = Array.isArray(payload?.recentSessions) ? payload.recentSessions : []
      const rawOnts: OnlineOntRow[] = Array.isArray(payload?.onlineOnts) ? payload.onlineOnts : []

      const normalizedActive = normalizeRadiusList(rawActive, custByUsername)
      const normalizedRecent = normalizeRadiusList(rawRecent, custByUsername)

      setSessions(normalizedActive)
      setRecentSessions(normalizedRecent)
      setOnlineOnts(rawOnts)

      if (!didAutoSelectTab) {
        if (normalizedActive.length > 0) {
          setActiveTab("radius")
        } else if (rawOnts.length > 0) {
          setActiveTab("onts")
        } else if (normalizedRecent.length > 0) {
          setActiveTab("recent")
        }
        setDidAutoSelectTab(true)
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load active sessions")
    } finally {
      setLoading(false)
    }
  }, [didAutoSelectTab])

  useEffect(() => {
    void loadSessions()
    const timer = setInterval(() => void loadSessions(), 30000)
    return () => clearInterval(timer)
  }, [loadSessions])

  const nasOptions = useMemo(() => {
    const source = activeTab === "recent" ? recentSessions : sessions
    return Array.from(new Set(source.map((s) => s.nasipaddress).filter((x): x is string => Boolean(x && x !== "—"))))
  }, [sessions, recentSessions, activeTab])

  const filterRadius = useCallback(
    (rows: RadiusSession[]) => {
      const q = search.trim().toLowerCase()
      return rows.filter((s) => {
        if (nasFilter !== "ALL" && s.nasipaddress !== nasFilter) return false
        if (!q) return true
        return (
          s.username.toLowerCase().includes(q) ||
          (s.customerName || "").toLowerCase().includes(q) ||
          (s.framedipaddress || "").toLowerCase().includes(q) ||
          (s.callingstationid || "").toLowerCase().includes(q) ||
          (s.nasipaddress || "").toLowerCase().includes(q)
        )
      })
    },
    [search, nasFilter]
  )

  const filteredActive = useMemo(() => filterRadius(sessions), [sessions, filterRadius])
  const filteredRecent = useMemo(() => filterRadius(recentSessions), [recentSessions, filterRadius])

  const filteredOnts = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return onlineOnts
    return onlineOnts.filter((o) =>
      [o.customerName, o.username, o.serialNumber, o.ipAddress, o.macAddress, o.oltName, o.fsp, o.phoneNumber]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    )
  }, [onlineOnts, search])

  const chartSource = filteredActive.length > 0 ? filteredActive : filteredRecent
  const totals = useMemo(() => {
    return chartSource.reduce(
      (acc, s) => ({
        down: acc.down + s.downloadedBytes,
        up: acc.up + s.uploadedBytes,
      }),
      { down: 0, up: 0 }
    )
  }, [chartSource])

  const topTrafficChart = useMemo(() => {
    return [...chartSource]
      .sort((a, b) => b.downloadedBytes + b.uploadedBytes - (a.downloadedBytes + a.uploadedBytes))
      .slice(0, 8)
      .map((s) => ({
        name: (s.customerName || s.username).slice(0, 18),
        downloadedGB: Number((s.downloadedBytes / (1024 * 1024 * 1024)).toFixed(2)),
        uploadedGB: Number((s.uploadedBytes / (1024 * 1024 * 1024)).toFixed(2)),
      }))
  }, [chartSource])

  const handleDisconnect = async (username: string) => {
    setDisconnectingUser(username)
    try {
      await apiRequest(`/customer/disconnect/${encodeURIComponent(username)}`, { method: "POST" })
      toast.success(`Disconnect CoA sent for ${username}`)
      await loadSessions()
    } catch (err: any) {
      toast.error(err?.message || `Failed to disconnect ${username}`)
    } finally {
      setDisconnectingUser(null)
    }
  }

  const handleExportCsv = () => {
    let headers: string[]
    let rows: string[][]
    if (activeTab === "onts") {
      headers = ["Customer", "Username", "ONT Serial", "OLT", "PON Port", "IP", "RX Power (dBm)", "Uptime"]
      rows = filteredOnts.map((o) => [
        o.customerName || "",
        o.username || "",
        o.serialNumber,
        o.oltName || "",
        o.fsp || "",
        o.ipAddress || "",
        o.rxPower != null ? String(o.rxPower) : "",
        o.uptime || "",
      ])
    } else {
      const target = activeTab === "recent" ? filteredRecent : filteredActive
      headers = ["Username", "Customer", "IP Address", "MAC Address", "NAS IP", "Connected", "Duration (s)", "Downloaded", "Uploaded"]
      rows = target.map((s) => [
        s.username,
        s.customerName || "",
        s.framedipaddress || "",
        s.callingstationid || "",
        s.nasipaddress || "",
        s.acctstarttime ? formatDateTime(s.acctstarttime) : "",
        String(s.acctsessiontime || 0),
        formatBytes(s.downloadedBytes),
        formatBytes(s.uploadedBytes),
      ])
    }
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `live-sessions-${activeTab}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const renderRadiusTable = (rows: RadiusSession[], isRecent: boolean) => (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>State</TableHead>
            <TableHead>Customer / Login</TableHead>
            <TableHead>IP &amp; MAC</TableHead>
            <TableHead>NAS Router</TableHead>
            <TableHead>{isRecent ? "Last Session" : "Connected"}</TableHead>
            <TableHead>Duration</TableHead>
            <TableHead className="text-right">Downloaded</TableHead>
            <TableHead className="text-right">Uploaded</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading && rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={9} className="h-24 text-center text-xs text-muted-foreground">
                <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Loading RADIUS sessions...
              </TableCell>
            </TableRow>
          ) : rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={9} className="h-24 text-center text-xs text-muted-foreground">
                {isRecent
                  ? "No recent RADIUS accounting rows found matching your filter."
                  : "No live open PPPoE/RADIUS accounting sessions reported by FreeRADIUS right now. Check Online ONTs or Recent Accounting tabs."}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((s, idx) => {
              const isOpen = !s.acctstoptime
              return (
                <TableRow key={`${s.acctsessionid || s.radacctid || s.username}-${idx}`}>
                  <TableCell>
                    {isOpen ? (
                      <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px]">
                        <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Online
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-slate-400/40 bg-slate-500/10 text-slate-600 dark:text-slate-300 text-[11px]">
                        {s.acctterminatecause || "Ended"}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {s.customerId ? (
                      <Link href={`/customers/${s.customerId}`} className="font-medium text-primary hover:underline block">
                        {s.customerName}
                      </Link>
                    ) : (
                      <div className="font-medium">{s.customerName || s.username}</div>
                    )}
                    <div className="font-mono text-[11px] text-muted-foreground">{s.username}</div>
                  </TableCell>
                  <TableCell>
                    <div className="font-mono text-xs">{s.framedipaddress}</div>
                    <div className="font-mono text-[11px] text-muted-foreground">{s.callingstationid}</div>
                  </TableCell>
                  <TableCell>
                    <div className="font-mono text-xs">{s.nasipaddress}</div>
                    {s.nasportid && <div className="font-mono text-[10px] text-muted-foreground">{s.nasportid}</div>}
                  </TableCell>
                  <TableCell className="text-xs">
                    <div>{s.acctstarttime ? formatDateTime(s.acctstarttime) : "—"}</div>
                    {isRecent && s.acctstoptime && (
                      <div className="text-[10px] text-muted-foreground">Stopped: {formatDateTime(s.acctstoptime)}</div>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{formatSessionDuration(s.acctsessiontime)}</TableCell>
                  <TableCell className="text-right font-mono text-xs text-blue-600 dark:text-blue-400">
                    {formatBytes(s.downloadedBytes)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-emerald-600 dark:text-emerald-400">
                    {formatBytes(s.uploadedBytes)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs text-rose-600 hover:bg-rose-500/10 border-rose-500/30"
                      disabled={disconnectingUser === s.username}
                      onClick={() => void handleDisconnect(s.username)}
                    >
                      {disconnectingUser === s.username ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <>
                          <WifiOff className="mr-1 h-3.5 w-3.5" />
                          CoA Kick
                        </>
                      )}
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })
          )}
        </TableBody>
      </Table>
    </div>
  )

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Live Active Sessions"
          description="Real-time online PPPoE / RADIUS user sessions, live OLT-connected ONTs, recent accounting, and instant CoA disconnect"
          icon={Radio}
          actions={[
            {
              label: "Export CSV",
              onClick: handleExportCsv,
              variant: "outline",
              icon: <Download className="mr-1.5 h-4 w-4" />,
            },
            {
              label: "Refresh",
              onClick: () => void loadSessions(),
              variant: "outline",
              icon: <RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`} />,
            },
          ]}
        />

        {/* Customer-Style Animated KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <CustomerStyleKpiCard
            label="Live RADIUS"
            value={sessions.length}
            sublabel="Open PPPoE accounting"
            tone="emerald"
            variant="wifi"
            active={activeTab === "radius"}
            onClick={() => setActiveTab("radius")}
          />
          <CustomerStyleKpiCard
            label="Online ONTs"
            value={onlineOnts.length}
            sublabel="Live on OLT PON ports"
            tone="violet"
            variant="server"
            active={activeTab === "onts"}
            onClick={() => setActiveTab("onts")}
          />
          <CustomerStyleKpiCard
            label="Recent Accounting"
            value={recentSessions.length}
            sublabel="Unique subscribers in radacct"
            tone="amber"
            variant="activity"
            active={activeTab === "recent"}
            onClick={() => setActiveTab("recent")}
          />
          <CustomerStyleKpiCard
            label="Total Downloaded"
            value={formatBytes(totals.down)}
            sublabel={filteredActive.length > 0 ? "Active sessions" : "Recent sessions"}
            tone="cyan"
            variant="activity"
            sparkline={[4, 7, 6, 9, 11, 14]}
          />
          <CustomerStyleKpiCard
            label="Total Uploaded"
            value={formatBytes(totals.up)}
            sublabel={`${nasOptions.length} NAS router${nasOptions.length === 1 ? "" : "s"}`}
            tone="indigo"
            variant="shield"
            sparkline={[2, 4, 3, 5, 6, 8]}
          />
        </div>

        <CustomerStyleChartsRow
          trendTitle="Session Volume Snapshot"
          trendPoints={[
            { label: "RADIUS", value: sessions.length },
            { label: "ONTs", value: onlineOnts.length },
            { label: "Recent", value: recentSessions.length },
            { label: "Filtered", value: filteredActive.length },
          ]}
          donutTitle="Session & ONT Mix"
          donutSlices={[
            { label: "Active RADIUS", value: sessions.length, color: "#10b981" },
            { label: "Online ONTs", value: onlineOnts.length, color: "#7c3aed" },
            { label: "Recent radacct", value: recentSessions.length, color: "#f59e0b" },
          ]}
          barTitle="Top Traffic Subscribers (GB)"
          barItems={topTrafficChart.slice(0, 5).map((r: any, i: number) => ({
            label: r.name,
            value: Number((Number(r.downloadedGB || 0) + Number(r.uploadedGB || 0)).toFixed(2)),
            color: ["#7c3aed", "#10b981", "#0891b2", "#4f46e5", "#f59e0b"][i % 5],
          }))}
        />

        {/* Most Traffic Horizontal Bar Chart */}
        {topTrafficChart.length > 0 && (
          <CardContainer
            title={filteredActive.length > 0 ? "Most Traffic (Active RADIUS Sessions)" : "Most Traffic (Recent RADIUS Sessions)"}
            description="Top subscribers by Downloaded & Uploaded volume (GB)"
          >
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topTrafficChart} layout="vertical" margin={{ left: 20, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis type="number" unit=" GB" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="name" type="category" width={130} tick={{ fontSize: 11 }} />
                  <RechartsTooltip />
                  <Legend />
                  <Bar dataKey="downloadedGB" name="Downloaded (GB)" stackId="a" fill="#2563eb" />
                  <Bar dataKey="uploadedGB" name="Uploaded (GB)" stackId="a" fill="#10b981" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContainer>
        )}

        {/* Sessions Tabs Card */}
        <CardContainer
          title="Subscriber Session & Optical Connectivity Monitor"
          description="Switch between real-time FreeRADIUS PPPoE sessions, live OLT Online ONTs, and recent RADIUS accounting"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer, username, serial, IP, MAC, or OLT/NAS..."
                className="pl-9 h-9 text-sm"
              />
            </div>
            {activeTab !== "onts" && (
              <select
                value={nasFilter}
                onChange={(e) => setNasFilter(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 text-xs"
              >
                <option value="ALL">All NAS Routers ({nasOptions.length})</option>
                {nasOptions.map((nas) => (
                  <option key={nas} value={nas}>{nas}</option>
                ))}
              </select>
            )}
          </div>

          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
            <TabsList className="mb-4">
              <TabsTrigger value="radius" className="gap-1.5">
                <Radio className="h-3.5 w-3.5 text-emerald-500" />
                Active RADIUS
                <Badge variant="secondary" className="ml-1 text-[10px]">{filteredActive.length}</Badge>
              </TabsTrigger>
              <TabsTrigger value="onts" className="gap-1.5">
                <Cpu className="h-3.5 w-3.5 text-violet-500" />
                Online ONTs
                <Badge variant="secondary" className="ml-1 text-[10px]">{filteredOnts.length}</Badge>
              </TabsTrigger>
              <TabsTrigger value="recent" className="gap-1.5">
                <Clock className="h-3.5 w-3.5 text-amber-500" />
                Recent Accounting
                <Badge variant="secondary" className="ml-1 text-[10px]">{filteredRecent.length}</Badge>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="radius">{renderRadiusTable(filteredActive, false)}</TabsContent>

            <TabsContent value="onts">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>State</TableHead>
                      <TableHead>Customer / Login</TableHead>
                      <TableHead>ONT Serial / ID</TableHead>
                      <TableHead>OLT &amp; PON Port</TableHead>
                      <TableHead>IP / MAC</TableHead>
                      <TableHead>Optical Signal</TableHead>
                      <TableHead>Uptime</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading && onlineOnts.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="h-24 text-center text-xs text-muted-foreground">
                          <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Loading online ONTs...
                        </TableCell>
                      </TableRow>
                    ) : filteredOnts.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="h-24 text-center text-xs text-muted-foreground">
                          No online ONTs found matching your filter.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredOnts.map((o) => {
                        const rx = o.rxPower != null ? Number(o.rxPower) : null
                        const sigColor =
                          rx == null
                            ? "text-muted-foreground"
                            : rx < -27
                              ? "text-rose-600 dark:text-rose-400"
                              : rx < -24
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-emerald-600 dark:text-emerald-400"
                        return (
                          <TableRow key={String(o.id)}>
                            <TableCell>
                              <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px]">
                                <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                Online
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {o.customerId ? (
                                <Link href={`/customers/${o.customerId}`} className="font-medium text-primary hover:underline block">
                                  {o.customerName}
                                </Link>
                              ) : (
                                <div className="font-medium">{o.customerName || "Unassigned ONT"}</div>
                              )}
                              <div className="font-mono text-[11px] text-muted-foreground">
                                {o.username || o.customerUniqueId || o.phoneNumber || "—"}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Link href={`/tr069/device/${encodeURIComponent(o.serialNumber)}`} className="font-mono text-xs text-primary hover:underline block">
                                {o.serialNumber}
                              </Link>
                              {o.ontId != null && <div className="text-[10px] text-muted-foreground">ONT ID {o.ontId}</div>}
                            </TableCell>
                            <TableCell>
                              <div className="text-xs font-medium flex items-center gap-1.5">
                                <Server className="h-3.5 w-3.5 text-muted-foreground" />
                                {o.oltName || "—"}
                              </div>
                              <div className="font-mono text-[11px] text-muted-foreground">
                                {o.fsp || "—"}{o.oltIp ? ` · ${o.oltIp}` : ""}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="font-mono text-xs">{o.ipAddress || "—"}</div>
                              <div className="font-mono text-[10px] text-muted-foreground">{o.macAddress || "—"}</div>
                            </TableCell>
                            <TableCell>
                              <div className={`font-mono text-xs font-semibold flex items-center gap-1 ${sigColor}`}>
                                <Signal className="h-3.5 w-3.5" />
                                {rx != null ? `${rx.toFixed(2)} dBm` : "—"}
                              </div>
                              {o.txPower != null && (
                                <div className="font-mono text-[10px] text-muted-foreground">TX {Number(o.txPower).toFixed(2)} dBm</div>
                              )}
                            </TableCell>
                            <TableCell className="text-xs font-mono">{o.uptime || "—"}</TableCell>
                            <TableCell className="text-right">
                              {o.username ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs text-rose-600 hover:bg-rose-500/10 border-rose-500/30"
                                  disabled={disconnectingUser === o.username}
                                  onClick={() => void handleDisconnect(o.username!)}
                                >
                                  {disconnectingUser === o.username ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <>
                                      <WifiOff className="mr-1 h-3.5 w-3.5" />
                                      CoA Kick
                                    </>
                                  )}
                                </Button>
                              ) : (
                                <span className="text-[11px] text-muted-foreground">—</span>
                              )}
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            <TabsContent value="recent">{renderRadiusTable(filteredRecent, true)}</TabsContent>
          </Tabs>
        </CardContainer>
      </div>
    </DashboardLayout>
  )
}
