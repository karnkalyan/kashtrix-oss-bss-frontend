"use client"
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useMemo, useState } from "react"
import {
  Activity,
  AlarmClock,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  CircleGauge,
  Clock3,
  Filter,
  MapPin,
  MoreVertical,
  Network,
  RefreshCw,
  Search,
  Server,
  Split,
  Terminal,
  Thermometer,
  Users,
  Wifi,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"

type OltRecord = Record<string, any>

type ModernOverviewProps = {
  olts: OltRecord[]
  stats: any
  selectedOlt?: OltRecord | null
  onSelect: (olt: OltRecord) => void
  onOpenDetails: (olt: OltRecord) => void
  onOpenOnts: (olt: OltRecord) => void
  onOpenSplitters: (olt: OltRecord) => void
  onTerminal: (olt: OltRecord) => void
}

const number = (value: unknown) => {
  const parsed = Number(String(value ?? "").replaceAll(",", "").match(/-?\d+(?:\.\d+)?/)?.[0] || 0)
  return Number.isFinite(parsed) ? parsed : 0
}

const status = (olt: OltRecord) => String(olt.status || "offline").toLowerCase()
const totalPorts = (olt: OltRecord) => number(olt.totalPorts ?? olt.portCount ?? olt.portStatistics?.total ?? olt.capabilities?.totalPorts)
const usedPorts = (olt: OltRecord) => number(olt.usedPorts ?? olt.portStatistics?.used ?? olt.usedPortCount)
const utilization = (olt: OltRecord) => {
  const tp = totalPorts(olt)
  return tp > 0 ? Math.round((usedPorts(olt) / tp) * 1000) / 10 : 0
}
const subscribers = (olt: OltRecord) => number(olt.totalSubscribers ?? olt.subscribers ?? olt.activeSubscribers ?? olt._count?.onts ?? olt.ontCount)
const onts = (olt: OltRecord) => number(olt.totalONTs ?? olt.totalOnts ?? olt.ontCount ?? olt._count?.onts ?? olt.activeSubscribers)
const boards = (olt: OltRecord) => number(olt.serviceBoards?.length ?? olt.boardCount ?? olt._count?.serviceBoards)

const lastSeen = (olt: OltRecord) => {
  const value = olt.lastSeen || olt.lastSeenAt || olt.lastSync || olt.updatedAt
  if (!value) return "Never"
  const elapsed = Date.now() - new Date(value).getTime()
  if (!Number.isFinite(elapsed) || elapsed < 0) return new Date(value).toLocaleString()
  const minutes = Math.floor(elapsed / 60000)
  if (minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes} mins ago`
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`
}

const palette = {
  violet: "bg-primary/10 text-primary",
  emerald: "bg-emerald-500/10 text-emerald-600",
  blue: "bg-blue-500/10 text-blue-600",
  amber: "bg-amber-500/10 text-amber-600",
  cyan: "bg-cyan-500/10 text-cyan-600",
  rose: "bg-rose-500/10 text-rose-600",
}

export function OLTManagementSummary({ olts, stats }: { olts: OltRecord[]; stats: any }) {
  const list = Array.isArray(olts) ? olts : []
  const total = number(stats?.total) || list.length
  const online = number(stats?.active) || list.filter(item => status(item) === "online").length
  const inactive = Math.max(0, total - online)
  const portTotal = number(stats?.portStatistics?.total) || list.reduce((s, o) => s + totalPorts(o), 0)
  const portUsed = number(stats?.portStatistics?.used) || list.reduce((s, o) => s + usedPorts(o), 0)
  const portFree = Math.max(0, portTotal - portUsed)
  const portUsagePct = portTotal > 0 ? ((portUsed / portTotal) * 100).toFixed(1) : "0.0"
  const subscriberTotal = number(stats?.totalSubscribers) || list.reduce((sum, item) => sum + subscribers(item), 0)
  const offlineCount = list.filter(item => status(item) !== "online").length
  const alerts = number(stats?.alerts) || offlineCount

  const cards = [
    { label: "Total OLTs", value: total, hint: `${online} Active • ${inactive} Inactive`, icon: Server, color: "violet" },
    { label: "Active OLTs", value: online, hint: `${total ? Math.round((online / total) * 100) : 0}% of total`, icon: CheckCircle2, color: "emerald" },
    { label: "Total Ports", value: portTotal.toLocaleString(), hint: `${portUsed} Used • ${portFree} Free`, icon: Network, color: "blue" },
    { label: "Port Usage", value: `${portUsagePct}%`, hint: `${portUsed} / ${portTotal} Ports`, icon: CircleGauge, color: "amber" },
    { label: "ONTs / Subs", value: subscriberTotal.toLocaleString(), hint: "Across all OLTs", icon: Users, color: "cyan" },
    { label: "Health Alerts", value: alerts, hint: offlineCount > 0 ? `${offlineCount} Offline / Alert` : "All OLTs healthy", icon: AlarmClock, color: "rose" },
  ]
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map(item => (
        <Card key={item.label} className="border-slate-200/80 bg-card p-4 shadow-sm dark:border-slate-800 rounded-2xl">
          <div className="flex items-start gap-3">
            <div className={`rounded-xl p-2.5 ${palette[item.color as keyof typeof palette]}`}>
              <item.icon className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">{item.label}</div>
              <div className="mt-0.5 font-extrabold text-xl text-slate-900 dark:text-white tracking-tight">{item.value}</div>
              <div className="mt-1 truncate text-[10px] font-medium text-muted-foreground">{item.hint}</div>
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}

export function OLTSelectedDeviceBanner({ olt, onDetails, onTerminal }: { olt: OltRecord | null; onDetails: () => void; onTerminal: () => void }) {
  if (!olt) return null
  const online = status(olt) === "online"
  return (
    <Card className="overflow-hidden border-slate-200/80 bg-gradient-to-r from-violet-500/[0.07] via-card to-card shadow-sm dark:border-slate-800 rounded-2xl">
      <div className="grid items-center gap-4 p-4 lg:grid-cols-[minmax(260px,1.5fr)_repeat(4,minmax(110px,0.7fr))_auto]">
        <button className="flex min-w-0 items-center gap-4 text-left" onClick={onDetails}>
          <span className="rounded-2xl bg-primary/10 p-3 text-primary"><Server className="size-6" /></span>
          <span className="min-w-0">
            <span className="flex items-center gap-2"><span className="truncate text-base font-bold">{olt.name}</span><Badge className={online ? "border-emerald-200 bg-emerald-500/10 text-emerald-700" : "border-red-200 bg-red-500/10 text-red-700"}>{status(olt)}</Badge></span>
            <span className="mt-1 block truncate text-[10px] text-muted-foreground">{olt.model || "Unknown model"} · {olt.vendor || "Unknown vendor"} · <span className="font-mono">{olt.ipAddress}</span></span>
          </span>
        </button>
        <BannerFact label="Location" value={olt.location?.site || olt.site || olt.region || "—"} />
        <BannerFact label="Uptime" value={olt.uptime || "—"} />
        <BannerFact label="Last Sync" value={lastSeen(olt)} />
        <BannerFact label="Software" value={olt.firmwareVersion || olt.softwareVersion || "—"} />
        <Button variant="outline" size="sm" onClick={onTerminal} className="rounded-xl"><Terminal className="mr-2 size-4" />Terminal</Button>
      </div>
    </Card>
  )
}

export function OLTModernOverview({ olts, stats, selectedOlt, onSelect, onOpenDetails, onOpenOnts, onTerminal }: ModernOverviewProps) {
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "online" | "offline">("all")

  const activeOlts = Array.isArray(olts) ? olts : []
  const filtered = useMemo(
    () =>
      activeOlts.filter(olt => {
        if (statusFilter === "online" && status(olt) !== "online") return false
        if (statusFilter === "offline" && status(olt) === "online") return false
        return `${olt.name} ${olt.ipAddress} ${olt.vendor} ${olt.model}`.toLowerCase().includes(query.toLowerCase())
      }),
    [activeOlts, query, statusFilter]
  )
  const primary = selectedOlt || activeOlts.find(o => o.isPrimary) || activeOlts.find(o => status(o) === "online") || activeOlts[0] || null

  const online = activeOlts.filter(o => status(o) === "online").length
  const maintenance = activeOlts.filter(o => status(o) === "maintenance").length
  const offline = activeOlts.filter(o => status(o) === "offline").length
  const unreachable = Math.max(0, activeOlts.length - online - maintenance - offline)
  const total = activeOlts.length
  const pct = (v: number) => (total > 0 ? `${((v / total) * 100).toFixed(1)}%` : "0.0%")
  const maxUtil = activeOlts.length > 0 ? Math.max(...activeOlts.map(utilization)) : 0
  const offlineAlarms = activeOlts.filter(o => status(o) !== "online")

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      {/* Main Column (8 cols) */}
      <div className="space-y-6 xl:col-span-8">
        {/* Network Summary & Hero Primary OLT Card */}
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Network Summary Card */}
          <Card className="p-4 lg:col-span-4 rounded-2xl border-slate-100 dark:border-slate-800 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b pb-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-slate-200">
                  <Activity className="size-4 text-sky-500" /> Network Summary
                </div>
                <Badge className={`border-0 text-[9px] font-bold ${offline > 0 ? "bg-amber-500/10 text-amber-600" : "bg-emerald-500/10 text-emerald-600"}`}>
                  {offline > 0 ? `${offline} Offline` : "All Operational"}
                </Badge>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
                <SummaryDot color="bg-emerald-500" label="Online" value={online} />
                <SummaryDot color="bg-amber-500" label="In Maintenance" value={maintenance} />
                <SummaryDot color="bg-rose-500" label="Offline" value={offline} />
                <SummaryDot color="bg-slate-400" label="Unreachable" value={unreachable} />
              </div>
            </div>
          </Card>

          {/* Hero Primary OLT Card */}
          <Card className="relative overflow-hidden border-purple-500/20 bg-gradient-to-r from-purple-600/15 via-indigo-500/10 to-card p-5 lg:col-span-8 rounded-2xl shadow-sm">
            {primary ? (
              <div className="relative flex h-full flex-col justify-between gap-4">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge className="bg-purple-600 text-white border-0 text-[9px] font-extrabold px-2">SELECTED OLT</Badge>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">{primary.name}</h2>
                      <Badge className={`text-[9px] font-bold ${status(primary) === "online" ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" : "bg-rose-500/10 text-rose-600 border-rose-500/20"}`}>
                        {status(primary) === "online" ? "Online" : status(primary)}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground font-medium">
                      {primary.vendor || "OLT"} {primary.model || ""} • <span className="font-mono text-slate-800 dark:text-slate-200">{primary.ipAddress}</span>
                    </div>
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => onOpenDetails(primary)} className="rounded-xl" title="Inspect OLT Details">
                    <MoreVertical className="size-4" />
                  </Button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2">
                  <HeroFact icon={MapPin} label="Location" value={primary.location?.site || primary.region || "—"} />
                  <HeroFact icon={Clock3} label="Uptime" value={primary.uptime || "—"} />
                  <HeroFact icon={RefreshCw} label="Last Sync" value={lastSeen(primary)} />
                  <HeroFact icon={Thermometer} label="Health / Temp" value={primary.temperature ? `${primary.temperature}°C` : status(primary) === "online" ? "Healthy" : "Offline"} />
                </div>

                <div className="flex flex-wrap gap-2 pt-1 border-t border-purple-500/10">
                  <Badge variant="outline" className="bg-card text-xs font-semibold px-2.5 py-1 rounded-lg">{boards(primary)} Boards</Badge>
                  <Badge variant="outline" className="bg-card text-xs font-semibold px-2.5 py-1 rounded-lg">{totalPorts(primary)} Ports</Badge>
                  <Badge variant="outline" className="bg-card text-xs font-semibold px-2.5 py-1 rounded-lg">{onts(primary)} ONTs</Badge>
                  <Badge variant="outline" className="bg-card text-xs font-bold text-indigo-600 dark:text-indigo-400 px-2.5 py-1 rounded-lg">{utilization(primary)}% Port Usage</Badge>
                </div>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center py-8 text-xs text-muted-foreground">
                No OLTs registered yet. Add an OLT to begin monitoring.
              </div>
            )}
          </Card>
        </div>

        {/* OLT Inventory Table Card */}
        <Card className="overflow-hidden rounded-2xl border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">OLT Inventory ({filtered.length})</h3>
              <p className="text-[11px] text-muted-foreground">Manage and view status across your optical access terminals</p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-48">
                <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
                <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search OLTs..." className="h-8 pl-8 text-xs rounded-xl" />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs rounded-xl"
                onClick={() => setStatusFilter(prev => prev === "all" ? "online" : prev === "online" ? "offline" : "all")}
              >
                <Filter className="size-3 mr-1" />
                {statusFilter === "all" ? "All" : statusFilter === "online" ? "Online" : "Offline"}
              </Button>
            </div>
          </div>

          <div className="divide-y">
            {filtered.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-muted-foreground">
                No OLTs match your current search or filter.
              </div>
            ) : (
              filtered.map(olt => {
                const isSelected = String(primary?.id) === String(olt.id)
                const isOnline = status(olt) === "online"
                const portPct = utilization(olt)
                return (
                  <div key={olt.id} className={`grid items-center gap-3 px-5 py-3 text-xs transition-colors md:grid-cols-[minmax(200px,1.5fr)_1.2fr_60px_60px_80px_90px_28px] ${isSelected ? "bg-purple-500/[0.04]" : "hover:bg-muted/30"}`}>
                    <button className="flex min-w-0 items-center gap-3 text-left" onClick={() => onSelect(olt)}>
                      <span className={`size-2.5 rounded-full ${isOnline ? "bg-emerald-500" : "bg-rose-500"}`} />
                      <span className="rounded-xl bg-purple-500/10 p-2 text-purple-600 dark:text-purple-400"><Server className="size-4" /></span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-extrabold text-slate-800 dark:text-slate-100">{olt.name}</span>
                          {olt.isPrimary && <Badge className="bg-purple-500/10 text-purple-600 border-purple-500/20 text-[8px] font-bold px-1 py-0">Primary</Badge>}
                          <Badge className={`text-[8px] font-bold px-1 py-0 ${isOnline ? "bg-emerald-500/10 text-emerald-600" : "bg-rose-500/10 text-rose-600"}`}>{isOnline ? "Online" : "Offline"}</Badge>
                        </span>
                        <span className="block truncate text-[10px] text-muted-foreground">{olt.vendor || "OLT"} {olt.model || ""} • {olt.ipAddress}</span>
                      </span>
                    </button>

                    <div>
                      <div className="mb-1 flex justify-between text-[10px]">
                        <span className="text-muted-foreground font-semibold">Port Usage</span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{portPct}%</span>
                      </div>
                      <Progress value={portPct} className="h-1.5" indicatorClassName="bg-purple-600" />
                    </div>

                    <div>
                      <div className="font-extrabold text-slate-800 dark:text-slate-200">{boards(olt)}</div>
                      <div className="text-[9px] text-muted-foreground">Boards</div>
                    </div>

                    <button onClick={() => onOpenOnts(olt)} className="text-left hover:text-primary">
                      <div className="font-extrabold text-slate-800 dark:text-slate-200">{onts(olt)}</div>
                      <div className="text-[9px] text-muted-foreground">ONTs</div>
                    </button>

                    <div>
                      <div className="font-extrabold text-slate-800 dark:text-slate-200">{subscribers(olt)}</div>
                      <div className="text-[9px] text-muted-foreground">Subscribers</div>
                    </div>

                    <div>
                      <div className="font-extrabold text-slate-800 dark:text-slate-200">{lastSeen(olt)}</div>
                      <div className="text-[9px] text-muted-foreground">Last seen</div>
                    </div>

                    <Button size="icon" variant="ghost" className="size-7 rounded-lg" onClick={() => onTerminal(olt)} title="Open terminal">
                      <Terminal className="size-3.5" />
                    </Button>
                  </div>
                )
              })
            )}
          </div>
        </Card>

        {/* Port Utilization by OLT & Live Sync Activity */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-4 rounded-2xl border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="mb-3 flex items-center justify-between border-b pb-2">
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">Port Utilization by OLT</div>
              <Badge variant="outline" className="text-[9px] font-bold">{activeOlts.length} OLTs</Badge>
            </div>
            <div className="space-y-3 pt-1">
              {activeOlts.slice(0, 6).map(olt => (
                <div key={olt.id}>
                  <div className="mb-1 flex justify-between text-[10px]">
                    <span className="truncate font-extrabold text-slate-800 dark:text-slate-200">{olt.name}</span>
                    <span className="font-mono text-muted-foreground">{utilization(olt)}% • {usedPorts(olt)}/{totalPorts(olt)}</span>
                  </div>
                  <Progress value={utilization(olt)} className="h-2" indicatorClassName="bg-purple-600" />
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4 rounded-2xl border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="mb-3 flex items-center justify-between border-b pb-2">
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">Recent OLT Activity</div>
              <Badge variant="outline" className="text-[9px] font-bold">Live DB</Badge>
            </div>
            <div className="space-y-3 pt-1 text-xs">
              {activeOlts.slice(0, 4).map(olt => (
                <div key={olt.id} className="flex gap-3 items-center">
                  <div className={`rounded-xl p-2 ${status(olt) === "online" ? "bg-emerald-500/10 text-emerald-600" : "bg-rose-500/10 text-rose-600"}`}>
                    {status(olt) === "online" ? <Wifi className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-800 dark:text-slate-200">
                      {olt.name} ({status(olt) === "online" ? "Synced" : "Offline"})
                    </div>
                    <div className="truncate text-[10px] text-muted-foreground">
                      {olt.ipAddress} • {onts(olt)} ONTs • {lastSeen(olt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Right Column Cards (4 cols) */}
      <div className="space-y-6 xl:col-span-4">
        {/* OLT Distribution Donut */}
        <Card className="p-4 rounded-2xl border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between border-b pb-2">
            <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">OLT Distribution</div>
            <Badge variant="outline" className="text-[9px] font-bold">{total} Total</Badge>
          </div>
          <div className="mt-4 flex items-center justify-center gap-6">
            <div className="grid size-32 place-items-center rounded-full border-8 border-emerald-500/80 font-mono text-center">
              <div>
                <div className="font-extrabold text-xl text-slate-900 dark:text-white">{total}</div>
                <div className="text-[8px] text-muted-foreground font-bold uppercase">Total OLTs</div>
              </div>
            </div>
            <div className="space-y-2 text-xs">
              <Legend color="bg-emerald-500" label="Online" value={online} percent={pct(online)} />
              <Legend color="bg-amber-500" label="Maintenance" value={maintenance} percent={pct(maintenance)} />
              <Legend color="bg-rose-500" label="Offline" value={offline} percent={pct(offline)} />
            </div>
          </div>
        </Card>

        {/* Port Utilization Trend */}
        <Card className="p-4 rounded-2xl border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between border-b pb-2">
            <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">Port Utilization Peak</div>
            <Badge variant="outline" className="text-[9px] font-bold">Live</Badge>
          </div>
          <div className="mt-4 h-36 rounded-xl bg-gradient-to-b from-purple-500/10 to-transparent p-3">
            <svg viewBox="0 0 400 120" className="h-full w-full text-purple-600 dark:text-purple-400" preserveAspectRatio="none">
              <path d="M0,90 Q70,80 140,65 T280,30 T400,45" fill="none" stroke="currentColor" strokeWidth="3" />
            </svg>
          </div>
          <div className="text-center font-mono text-base font-extrabold text-purple-600 dark:text-purple-400 mt-2">{maxUtil.toFixed(1)}% peak utilization</div>
        </Card>

        {/* Active vs Inactive & Maintenance */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Card className="p-4 rounded-2xl border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-2">Active vs Inactive</div>
            <div className="flex items-center gap-4">
              <div className="grid size-14 place-items-center rounded-full border-4 border-emerald-500 font-mono font-bold text-lg">{online}</div>
              <div className="text-[11px] space-y-1">
                <div><span className="text-emerald-500 font-bold">●</span> Active <span className="font-bold">{online} ({pct(online)})</span></div>
                <div><span className="text-rose-500 font-bold">●</span> Inactive <span className="font-bold">{Math.max(0, total - online)} ({pct(Math.max(0, total - online))})</span></div>
              </div>
            </div>
          </Card>

          <Card className="p-4 rounded-2xl border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200 mb-2">Maintenance</div>
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-rose-500/10 p-2.5 text-rose-600"><Split className="size-5" /></span>
              <div>
                <span className="block font-mono text-xl font-extrabold text-slate-900 dark:text-white">{maintenance}</span>
                <span className="block text-[10px] text-muted-foreground font-semibold">OLT in maintenance</span>
              </div>
            </div>
          </Card>
        </div>

        {/* Live Alarms */}
        <Card className="p-4 rounded-2xl border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="mb-3 flex items-center justify-between border-b pb-2">
            <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">OLT Alerts</div>
            <Badge className="bg-rose-500/10 text-rose-600 border-rose-500/20 text-[9px] font-bold">{offlineAlarms.length} Active</Badge>
          </div>
          <div className="space-y-3 text-xs">
            {offlineAlarms.length === 0 ? (
              <div className="text-[11px] text-emerald-600 font-medium">All registered OLTs are online and reachable.</div>
            ) : (
              offlineAlarms.slice(0, 4).map(o => (
                <div key={o.id} className="flex items-start gap-2.5">
                  <AlertTriangle className="size-4 text-rose-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      {o.name} <Badge className="bg-rose-500/10 text-rose-600 text-[8px] font-bold">{status(o)}</Badge>
                    </div>
                    <div className="text-[10px] text-muted-foreground">{o.ipAddress} • Last seen {lastSeen(o)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Last Sync Status */}
        <Card className="p-4 rounded-2xl border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="mb-3 border-b pb-2">
            <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">Last Sync Status</div>
          </div>
          <div className="space-y-2 text-xs">
            {activeOlts.slice(0, 6).map(o => (
              <div key={o.id} className="flex justify-between items-center">
                <span className="flex items-center gap-2 font-medium truncate">
                  <span className={`size-2 rounded-full ${status(o) === "online" ? "bg-emerald-500" : "bg-rose-500"}`} />
                  <span className="truncate">{o.name}</span>
                </span>
                <span className="text-[10px] text-muted-foreground shrink-0 ml-2">{lastSeen(o)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}

export function OLTModernAnalytics({ olts }: { olts: OltRecord[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-5 rounded-2xl">
        <div className="mb-5 flex items-center gap-2 text-sm font-semibold"><BarChart3 className="size-4 text-purple-600" />Capacity Analytics</div>
        <div className="space-y-4">{olts.map(olt => <div key={olt.id}><div className="mb-1 flex justify-between text-xs"><span>{olt.name}</span><span>{utilization(olt)}%</span></div><Progress value={utilization(olt)} className="h-2" indicatorClassName="bg-purple-600" /></div>)}</div>
      </Card>
      <Card className="p-5 rounded-2xl">
        <div className="mb-5 flex items-center gap-2 text-sm font-semibold"><Users className="size-4 text-cyan-600" />Subscriber Distribution</div>
        <div className="space-y-3">{olts.map(olt => <div key={olt.id} className="flex items-center justify-between rounded-xl border p-3"><div><div className="text-xs font-semibold">{olt.name}</div><div className="text-[10px] text-muted-foreground">{olt.ipAddress}</div></div><div className="font-mono text-lg font-bold">{subscribers(olt).toLocaleString()}</div></div>)}</div>
      </Card>
    </div>
  )
}

function SummaryDot({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-[10px] font-semibold text-muted-foreground"><span className={`size-2 rounded-full ${color}`} />{label}</div>
      <div className="mt-1 font-mono text-xl font-extrabold text-slate-800 dark:text-slate-100">{value}</div>
    </div>
  )
}
function HeroFact({ icon: Icon, label, value }: { icon: typeof MapPin; label: string; value: unknown }) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="size-4 text-purple-600 dark:text-purple-400" />
      <div>
        <div className="text-[9px] font-bold text-muted-foreground uppercase">{label}</div>
        <div className="max-w-28 truncate text-[11px] font-extrabold text-slate-800 dark:text-slate-100">{String(value)}</div>
      </div>
    </div>
  )
}
function BannerFact({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="min-w-0 border-l pl-4">
      <div className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 truncate text-xs font-bold text-slate-800 dark:text-slate-200">{String(value)}</div>
    </div>
  )
}
function Legend({ color, label, value, percent }: { color: string; label: string; value: number; percent: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className={`size-2.5 rounded-full ${color}`} />
      <span className="w-24 font-medium text-slate-700 dark:text-slate-300">{label}</span>
      <span className="font-mono font-bold text-slate-900 dark:text-white">{value} ({percent})</span>
    </div>
  )
}
