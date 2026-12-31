"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CustomerStyleKpiCard } from "@/components/ui/customer-style-kit"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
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
import { apiRequest } from "@/lib/api"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"
import { toast } from "react-hot-toast"
import {
  Activity,
  AlertTriangle,
  Cable,
  ChevronLeft,
  ChevronRight,
  Copy,
  Cpu,
  ExternalLink,
  Eye,
  Gauge,
  Loader2,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  Signal,
  Thermometer,
  UserCheck,
} from "lucide-react"

export default function OntAnalyticsPage() {
  const { formatDateTime } = useCalendarSystem()
  const [tab, setTab] = useState<"signal" | "duplicates" | "planning" | "outages">("signal")
  const [loading, setLoading] = useState(true)
  const [oltFilter, setOltFilter] = useState("ALL")
  const [bucketFilter, setBucketFilter] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [selectedOnt, setSelectedOnt] = useState<any | null>(null)

  const [signalData, setSignalData] = useState<any>(null)
  const [dupData, setDupData] = useState<any>(null)
  const [planData, setPlanData] = useState<any>(null)
  const [outageData, setOutageData] = useState<any>(null)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const qs = oltFilter !== "ALL" ? `?oltId=${encodeURIComponent(oltFilter)}` : ""
      const [sig, dup, pln, out] = await Promise.all([
        apiRequest<any>(`/network-analytics/ont-signal-strength${qs}`, { suppressToast: true }).catch(() => null),
        apiRequest<any>("/network-analytics/duplicated-onts", { suppressToast: true }).catch(() => null),
        apiRequest<any>("/network-analytics/pon-planning", { suppressToast: true }).catch(() => null),
        apiRequest<any>("/network-analytics/outages-summary", { suppressToast: true }).catch(() => null),
      ])
      setSignalData(sig)
      setDupData(dup)
      setPlanData(pln)
      setOutageData(out)
    } catch (err: any) {
      toast.error(err?.message || "Failed to load ONT analytics")
    } finally {
      setLoading(false)
    }
  }, [oltFilter])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  useEffect(() => {
    setPage(1)
  }, [search, bucketFilter, oltFilter, pageSize])

  const buckets = Array.isArray(signalData?.buckets) ? signalData.buckets : []
  const maxBucket = Math.max(1, ...buckets.map((b: any) => Number(b.count || 0)))

  const filteredSignalRows = useMemo(() => {
    return (signalData?.data || []).filter((r: any) => {
      if (bucketFilter && r.bucket !== bucketFilter) return false
      const q = search.trim().toLowerCase()
      if (!q) return true
      return (
        String(r.serialNumber || "").toLowerCase().includes(q) ||
        String(r.asciiSerial || "").toLowerCase().includes(q) ||
        String(r.customerName || "").toLowerCase().includes(q) ||
        String(r.username || "").toLowerCase().includes(q) ||
        String(r.description || "").toLowerCase().includes(q) ||
        String(r.oltName || "").toLowerCase().includes(q) ||
        String(r.ponPort || "").toLowerCase().includes(q)
      )
    })
  }, [signalData, bucketFilter, search])

  const totalPages = Math.max(1, Math.ceil(filteredSignalRows.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const paginatedRows = filteredSignalRows.slice((safePage - 1) * pageSize, safePage * pageSize)

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="ONT Signal & PON Analytics"
          description="Optical signal distribution, duplicated ONT detection, PON capacity planning, and live outage intelligence."
          icon={Activity}
          actions={[
            {
              label: "Refresh",
              onClick: () => void loadAll(),
              variant: "outline",
              icon: <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />,
            },
          ]}
        />

        {/* Workspace Tab Bar */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border bg-card p-1.5">
          {[
            { key: "signal", label: "Signal Strength", icon: Radio },
            { key: "duplicates", label: `Duplicated ONTs (${dupData?.summary?.duplicateCount ?? 0})`, icon: Copy },
            { key: "planning", label: "PON Capacity & Checks", icon: Gauge },
            { key: "outages", label: `Active Outages (${outageData?.summary?.openOutages ?? 0})`, icon: ShieldAlert },
          ].map((item) => {
            const Icon = item.icon
            const active = tab === item.key
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key as any)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            )
          })}
        </div>

        {/* Tab 1: Signal Strength */}
        {tab === "signal" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <CustomerStyleKpiCard
                label="Total ONTs"
                value={signalData?.summary?.total ?? 0}
                sublabel="Optical telemetry rows"
                tone="violet"
                variant="server"
              />
              <CustomerStyleKpiCard
                label="Good (-8 to -24 dBm)"
                value={signalData?.summary?.good ?? 0}
                percent={(signalData?.summary?.total ?? 0) > 0 ? Math.round(((signalData?.summary?.good ?? 0) / signalData.summary.total) * 100) : 0}
                sublabel="Healthy signal range"
                tone="emerald"
                variant="check"
              />
              <CustomerStyleKpiCard
                label="Borderline (-24 to -27)"
                value={signalData?.summary?.borderline ?? 0}
                percent={(signalData?.summary?.total ?? 0) > 0 ? Math.round(((signalData?.summary?.borderline ?? 0) / signalData.summary.total) * 100) : 0}
                sublabel="Monitor attenuation"
                tone="amber"
                variant="wifi"
              />
              <CustomerStyleKpiCard
                label="Weak / Bad (< -27 dBm)"
                value={signalData?.summary?.bad ?? 0}
                percent={(signalData?.summary?.total ?? 0) > 0 ? Math.round(((signalData?.summary?.bad ?? 0) / signalData.summary.total) * 100) : 0}
                sublabel="Dispatch field check"
                tone="rose"
                variant="alert"
              />
            </div>

            <CardContainer
              title="ONTs at Each Signal Level (dBm)"
              description="Click any bar to filter the table below. Ordered weakest signal first."
              action={
                <Select value={oltFilter} onValueChange={setOltFilter}>
                  <SelectTrigger className="h-8 w-44 text-xs">
                    <SelectValue placeholder="All OLTs" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All OLTs</SelectItem>
                    {(signalData?.olts || []).map((o: any) => (
                      <SelectItem key={o.id} value={String(o.id)}>
                        {o.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
            >
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-6 pt-2">
                {buckets.map((b: any) => {
                  const pct = Math.max(8, Math.round((b.count / maxBucket) * 100))
                  const active = bucketFilter === b.key
                  const color =
                    b.health === "bad"
                      ? "bg-rose-500"
                      : b.health === "borderline"
                        ? "bg-amber-500"
                        : "bg-primary"
                  return (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setBucketFilter(active ? null : b.key)}
                      className={`flex flex-col items-center justify-end rounded-lg border p-3 transition ${
                        active ? "border-primary bg-primary/10" : "hover:bg-muted/30"
                      }`}
                    >
                      <div className="mb-2 text-sm font-bold">{b.count}</div>
                      <div className="flex h-24 w-full items-end justify-center">
                        <div className={`w-10 rounded-t-md ${color}`} style={{ height: `${pct}%` }} />
                      </div>
                      <div className="mt-2 text-center text-[11px] text-muted-foreground">{b.label}</div>
                    </button>
                  )
                })}
              </div>
            </CardContainer>

            <CardContainer
              title={`ONT Optical Readings (${filteredSignalRows.length})`}
              description="Click any customer name to open profile, or click ONT serial / Inspect for full optical & TR-069 details."
              action={
                <div className="flex flex-wrap items-center gap-2">
                  {bucketFilter && (
                    <Button size="sm" variant="ghost" onClick={() => setBucketFilter(null)} className="h-8 text-xs">
                      Clear Bucket
                    </Button>
                  )}
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search serial, customer, port..."
                      className="h-8 w-56 pl-8 text-xs"
                    />
                  </div>
                </div>
              }
            >
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Serial Number</TableHead>
                      <TableHead>Customer / Desc</TableHead>
                      <TableHead>OLT &amp; PON Port</TableHead>
                      <TableHead>RX / TX Power</TableHead>
                      <TableHead>Health</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="h-24 text-center text-xs text-muted-foreground">
                          <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Loading readings...
                        </TableCell>
                      </TableRow>
                    ) : paginatedRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="h-20 text-center text-xs text-muted-foreground">
                          No matching ONTs.
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedRows.map((r: any) => (
                        <TableRow key={r.id} className="text-xs hover:bg-muted/40">
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => setSelectedOnt(r)}
                              className="font-mono font-semibold text-primary hover:underline text-left block"
                            >
                              {r.asciiSerial || r.serialNumber}
                            </button>
                            {r.asciiSerial && r.asciiSerial !== r.serialNumber && (
                              <div className="font-mono text-[10px] text-muted-foreground">{r.serialNumber}</div>
                            )}
                          </TableCell>
                          <TableCell>
                            {r.customerId ? (
                              <div>
                                <Link
                                  href={`/customers/${r.customerId}`}
                                  className="font-semibold text-primary hover:underline inline-flex items-center gap-1"
                                >
                                  {r.customerName || r.description}
                                  <ExternalLink className="h-3 w-3" />
                                </Link>
                                <div className="font-mono text-[10px] text-muted-foreground">
                                  {r.customerUniqueId}
                                  {r.username ? ` · ${r.username}` : ""}
                                </div>
                              </div>
                            ) : (
                              <span>{r.description || "Unassigned"}</span>
                            )}
                          </TableCell>
                          <TableCell className="font-mono">
                            <div>{r.oltName}</div>
                            <div className="text-[10px] text-muted-foreground">{r.ponPort} · ONT {r.ontId}</div>
                          </TableCell>
                          <TableCell className="font-mono">
                            <div className="font-semibold">
                              {r.rxPower !== null ? `${Number(r.rxPower).toFixed(2)} dBm` : "—"}
                            </div>
                            {r.txPower !== null && (
                              <div className="text-[10px] text-muted-foreground">TX {Number(r.txPower).toFixed(2)} dBm</div>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                r.health === "bad"
                                  ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                                  : r.health === "borderline"
                                    ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                                    : "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                              }
                            >
                              {r.health}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={String(r.status).toLowerCase() === "online" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600" : "border-rose-500/30 bg-rose-500/10 text-rose-600"}>
                              {r.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <Button size="sm" variant="outline" className="h-7 px-2 text-[11px] gap-1" onClick={() => setSelectedOnt(r)}>
                                <Eye className="h-3 w-3" /> Details
                              </Button>
                              <Link href={`/tr069/device/${encodeURIComponent(r.asciiSerial || r.serialNumber)}`}>
                                <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" title="Open TR-069 Device Page">
                                  <Radio className="h-3.5 w-3.5" />
                                </Button>
                              </Link>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Standard Pagination Bar */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <span>Rows per page:</span>
                  <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))}>
                    <SelectTrigger className="h-8 w-20 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[10, 25, 50, 100].map((n) => (
                        <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span>
                    Showing {filteredSignalRows.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredSignalRows.length)} of {filteredSignalRows.length}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" className="h-8 px-2.5" disabled={safePage <= 1} onClick={() => setPage(1)}>
                    First
                  </Button>
                  <Button size="sm" variant="outline" className="h-8 px-2" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="px-2 font-medium text-foreground">
                    Page {safePage} of {totalPages}
                  </span>
                  <Button size="sm" variant="outline" className="h-8 px-2" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="outline" className="h-8 px-2.5" disabled={safePage >= totalPages} onClick={() => setPage(totalPages)}>
                    Last
                  </Button>
                </div>
              </div>
            </CardContainer>
          </div>
        )}

        {/* Tab 2: Duplicated ONTs */}
        {tab === "duplicates" && (
          <CardContainer
            title="Duplicated ONTs"
            description="Same ONT serial registered in more than one OLT/PON port (usually left behind after a customer move)."
          >
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Serial Number</TableHead>
                    <TableHead>Places</TableHead>
                    <TableHead>Where Registered</TableHead>
                    <TableHead>Last Seen</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!(dupData?.data || []).length ? (
                    <TableRow>
                      <TableCell colSpan={4} className="h-24 text-center text-xs text-muted-foreground">
                        No duplicated ONT registrations detected.
                      </TableCell>
                    </TableRow>
                  ) : (
                    dupData.data.map((d: any) => (
                      <TableRow key={d.serialNumber} className="text-xs">
                        <TableCell>
                          <Link href={`/tr069/device/${encodeURIComponent(d.serialNumber)}`} className="font-mono font-semibold text-primary hover:underline">
                            {d.serialNumber}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <Badge variant="destructive">{d.placeCount}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1.5">
                            {d.places.map((p: any) => (
                              <Badge key={p.id} variant="outline" className="font-mono text-[11px]">
                                {p.oltName} · {p.ponPort} (ONT {p.ontId})
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDateTime(d.lastSeen)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContainer>
        )}

        {/* Tab 3: PON Planning & Checks */}
        {tab === "planning" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(planData?.checks || []).map((c: any) => (
                <CardContainer key={c.key} className="p-4">
                  <div className="text-xs text-muted-foreground">{c.label}</div>
                  <div className="mt-1 text-2xl font-bold">{c.count}</div>
                </CardContainer>
              ))}
            </div>

            <CardContainer
              title="ONTs per PON Port (Fill Level)"
              description="Normal GPON split carries 64 ONTs per port (up to 128 max)."
            >
              <div className="space-y-3">
                {(planData?.ponPorts || []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">No PON port assignments found.</p>
                ) : (
                  planData.ponPorts.map((p: any) => {
                    const pct = Math.min(100, Math.round((p.ontCount / 128) * 100))
                    const barColor =
                      p.state === "OVER_64"
                        ? "bg-rose-500"
                        : p.state === "BUSY"
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                    return (
                      <div key={p.key} className="rounded-lg border p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold">
                            {p.oltName} · <span className="font-mono">{p.ponPort}</span>
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold">{p.ontCount} / 128 ONTs</span>
                            <Badge variant={p.state === "OVER_64" ? "destructive" : "outline"} className="text-[10px]">
                              {p.state === "OVER_64" ? "Over 64" : p.state === "BUSY" ? "Busy" : `Room (${p.roomTo64} to 64)`}
                            </Badge>
                          </div>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </CardContainer>
          </div>
        )}

        {/* Tab 4: Active Outages */}
        {tab === "outages" && (
          <CardContainer
            title="Active Outages & Probable Fiber Cuts"
            description="Detects unreachable OLTs/devices and PON ports with 3+ simultaneous offline ONTs."
          >
            {(outageData?.data || []).length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                No active outages detected across OLTs, PON ports, or managed devices.
              </div>
            ) : (
              <div className="space-y-2.5">
                {outageData.data.map((o: any) => (
                  <div
                    key={o.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <AlertTriangle
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          o.severity === "CRITICAL" ? "text-rose-500" : "text-amber-500"
                        }`}
                      />
                      <div>
                        <div className="text-sm font-semibold">{o.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {o.device} · {o.affectedCustomers} affected customer(s)
                        </div>
                      </div>
                    </div>
                    <Badge variant={o.severity === "CRITICAL" ? "destructive" : "outline"} className="text-[10px]">
                      {o.severity}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContainer>
        )}
      </div>

      {/* Complete ONT & Customer Details Inspector Dialog */}
      <Dialog open={Boolean(selectedOnt)} onOpenChange={(o) => !o && setSelectedOnt(null)}>
        <DialogContent className="max-w-2xl">
          {selectedOnt && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-primary" />
                  <span className="font-mono">{selectedOnt.asciiSerial || selectedOnt.serialNumber}</span>
                  <Badge variant="outline" className={String(selectedOnt.status).toLowerCase() === "online" ? "bg-emerald-500/10 text-emerald-600" : "bg-rose-500/10 text-rose-600"}>
                    {selectedOnt.status}
                  </Badge>
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-lg border bg-muted/20 p-2.5">
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1"><Signal className="h-3 w-3" /> ONT RX</div>
                    <div className="text-sm font-mono font-bold mt-1">
                      {selectedOnt.rxPower != null ? `${Number(selectedOnt.rxPower).toFixed(2)} dBm` : "—"}
                    </div>
                  </div>
                  <div className="rounded-lg border bg-muted/20 p-2.5">
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1"><Activity className="h-3 w-3" /> ONT TX</div>
                    <div className="text-sm font-mono font-bold mt-1 text-sky-600 dark:text-sky-400">
                      {selectedOnt.txPower != null ? `${Number(selectedOnt.txPower).toFixed(2)} dBm` : "—"}
                    </div>
                  </div>
                  <div className="rounded-lg border bg-muted/20 p-2.5">
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1"><Cable className="h-3 w-3" /> OLT RX</div>
                    <div className="text-sm font-mono font-bold mt-1">
                      {selectedOnt.oltRxPower != null ? `${Number(selectedOnt.oltRxPower).toFixed(2)} dBm` : "—"}
                    </div>
                  </div>
                  <div className="rounded-lg border bg-muted/20 p-2.5">
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1"><Thermometer className="h-3 w-3" /> Temp / Dist</div>
                    <div className="text-sm font-mono font-bold mt-1">
                      {selectedOnt.temperature != null ? `${selectedOnt.temperature}°C` : "—"} · {selectedOnt.distance != null ? `${selectedOnt.distance}m` : "—"}
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border p-3 grid grid-cols-2 gap-x-6 gap-y-1.5">
                  <span className="text-muted-foreground">Hex Serial</span>
                  <span className="font-mono text-right">{selectedOnt.serialNumber}</span>
                  <span className="text-muted-foreground">OLT / PON Port</span>
                  <span className="font-mono text-right">{selectedOnt.oltName} · {selectedOnt.ponPort} (ONT {selectedOnt.ontId})</span>
                  <span className="text-muted-foreground">IP / MAC</span>
                  <span className="font-mono text-right">{selectedOnt.ipAddress || "—"} / {selectedOnt.macAddress || "—"}</span>
                  <span className="text-muted-foreground">Description</span>
                  <span className="text-right truncate">{selectedOnt.description || "—"}</span>
                  {selectedOnt.lastDownCause && (
                    <>
                      <span className="text-muted-foreground">Last Down Cause</span>
                      <span className="text-right font-mono text-amber-600">{selectedOnt.lastDownCause}</span>
                    </>
                  )}
                  <span className="text-muted-foreground">Last Synced</span>
                  <span className="text-right">{selectedOnt.lastSync ? formatDateTime(selectedOnt.lastSync) : "—"}</span>
                </div>

                <div className="rounded-lg border p-3 space-y-2">
                  <div className="font-semibold flex items-center justify-between">
                    <span className="flex items-center gap-1.5"><UserCheck className="h-3.5 w-3.5 text-primary" /> Customer Assignment</span>
                    {selectedOnt.customerId && (
                      <Link href={`/customers/${selectedOnt.customerId}`}>
                        <Button size="sm" className="h-7 text-xs gap-1">
                          <ExternalLink className="h-3 w-3" /> Open Customer Profile
                        </Button>
                      </Link>
                    )}
                  </div>
                  {selectedOnt.customerId ? (
                    <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                      <span className="text-muted-foreground">Name</span>
                      <span className="font-semibold text-right">{selectedOnt.customerName}</span>
                      <span className="text-muted-foreground">Customer ID / Login</span>
                      <span className="font-mono text-right">{selectedOnt.customerUniqueId} · {selectedOnt.username || "—"}</span>
                      <span className="text-muted-foreground">Phone</span>
                      <span className="font-mono text-right">{selectedOnt.phoneNumber || "—"}</span>
                    </div>
                  ) : (
                    <p className="text-muted-foreground">Not linked to a customer record.</p>
                  )}
                </div>

                <div className="flex justify-end gap-2">
                  <Link href={`/tr069/device/${encodeURIComponent(selectedOnt.asciiSerial || selectedOnt.serialNumber)}`}>
                    <Button size="sm" variant="outline" className="gap-1.5">
                      <Radio className="h-3.5 w-3.5" /> Open Full TR-069 Device Page
                    </Button>
                  </Link>
                  <Button size="sm" variant="secondary" onClick={() => setSelectedOnt(null)}>Close</Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  )
}
