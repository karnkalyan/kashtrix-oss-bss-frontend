"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { apiRequest } from "@/lib/api"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Gauge,
  Radio,
  RefreshCw,
  Server,
  Signal,
  WifiOff,
} from "lucide-react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
} from "recharts"

export default function MonitoringDashboardPage() {
  const { formatDateTime } = useCalendarSystem()
  const [loading, setLoading] = useState(true)
  const [nocData, setNocData] = useState<any>(null)
  const [signalData, setSignalData] = useState<any>(null)
  const [outagesData, setOutagesData] = useState<any>(null)

  const loadTelemetry = useCallback(async () => {
    setLoading(true)
    try {
      const [noc, sig, out] = await Promise.all([
        apiRequest<any>("/network-operations/dashboard", { suppressToast: true }).catch(() => null),
        apiRequest<any>("/network-analytics/ont-signal-strength", { suppressToast: true }).catch(() => null),
        apiRequest<any>("/network-analytics/outages-summary", { suppressToast: true }).catch(() => null),
      ])
      setNocData(noc?.data || noc)
      setSignalData(sig)
      setOutagesData(out)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadTelemetry()
    const t = setInterval(() => void loadTelemetry(), 30000)
    return () => clearInterval(t)
  }, [loadTelemetry])

  const buckets = useMemo(() => {
    return (signalData?.buckets || []).map((b: any) => ({
      range: b.label.replace(" dBm", ""),
      count: Number(b.count || 0),
    }))
  }, [signalData])

  const statusTimeline = useMemo(() => {
    const events = Array.isArray(nocData?.recentEvents) ? nocData.recentEvents : []
    return events.slice(0, 15).reverse().map((e: any, idx: number) => ({
      slot: e.checkedAt ? new Date(e.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : `#${idx + 1}`,
      latencyMs: Number(e.latencyMs || 0),
      name: e.device?.name || `Node #${e.deviceId}`,
    }))
  }, [nocData])

  const weakOnts = useMemo(() => {
    return (signalData?.data || []).filter((r: any) => r.health === "bad" || r.health === "borderline").slice(0, 12)
  }, [signalData])

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Telemetry & SNMP Performance Monitor"
          description="Real-time ICMP/SNMP latency polling, optical signal degradation alerts, and probable fiber-cut detection"
          icon={Gauge}
          actions={[
            {
              label: "Open NOC Topology",
              href: "/noc/dashboard",
              variant: "outline",
            },
            {
              label: "Refresh Telemetry",
              onClick: () => void loadTelemetry(),
              variant: "outline",
              icon: <RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`} />,
            },
          ]}
        />

        {/* Telemetry Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-l-4 border-l-emerald-500">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-muted-foreground">Healthy Optical ONTs</div>
                <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                  {signalData?.summary?.good ?? 0}
                </div>
                <div className="text-[11px] text-muted-foreground">-8 to -24 dBm optimal</div>
              </div>
              <Signal className="h-6 w-6 text-emerald-500" />
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-amber-500">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-muted-foreground">Weak / Borderline ONTs</div>
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                  {(signalData?.summary?.borderline ?? 0) + (signalData?.summary?.bad ?? 0)}
                </div>
                <div className="text-[11px] text-muted-foreground">Below -24 dBm threshold</div>
              </div>
              <AlertTriangle className="h-6 w-6 text-amber-500" />
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-rose-500">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-muted-foreground">Active Outage Alarms</div>
                <div className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                  {outagesData?.summary?.openOutages ?? 0}
                </div>
                <div className="text-[11px] text-muted-foreground">Detected PON / node drops</div>
              </div>
              <WifiOff className="h-6 w-6 text-rose-500" />
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-indigo-500">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-muted-foreground">Polled Devices</div>
                <div className="text-2xl font-bold mt-1">
                  {nocData?.summary?.online ?? 0} / {nocData?.summary?.nodes ?? 0}
                </div>
                <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <Radio className="h-3 w-3 text-emerald-500 animate-pulse" /> Auto-refresh 30s
                </div>
              </div>
              <Server className="h-6 w-6 text-indigo-500" />
            </CardContent>
          </Card>
        </div>

        {/* Charts Row */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="rounded-2xl shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Activity className="h-4 w-4 text-indigo-500" /> Optical RX Signal Distribution (dBm)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={buckets}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="range" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <RechartsTooltip />
                    <Bar dataKey="count" name="ONT Count" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Gauge className="h-4 w-4 text-emerald-500" /> Device Health Check Latency (ms)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {statusTimeline.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={statusTimeline}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                      <XAxis dataKey="slot" tick={{ fontSize: 10 }} />
                      <YAxis unit="ms" tick={{ fontSize: 11 }} />
                      <RechartsTooltip />
                      <Area type="monotone" dataKey="latencyMs" name="Latency (ms)" stroke="#10b981" fill="#10b981" fillOpacity={0.2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex flex-col items-center justify-center text-xs text-muted-foreground gap-2">
                  <CheckCircle2 className="h-8 w-8 text-emerald-500/60" />
                  <span>Waiting for next SNMP/ICMP probe cycle…</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Weak Signal Watchlist & Active Outages */}
        <div className="grid gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-7 rounded-2xl shadow-sm">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Cpu className="h-4 w-4 text-amber-500" /> Optical Attenuation Watchlist ({weakOnts.length})
              </CardTitle>
              <Button asChild size="sm" variant="ghost" className="h-7 text-xs">
                <Link href="/network/ont-analytics">Full Analytics →</Link>
              </Button>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ONT Serial</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>OLT / Port</TableHead>
                    <TableHead className="text-right">RX Power</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {weakOnts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="h-24 text-center text-xs text-muted-foreground">
                        All monitored ONTs are within healthy optical signal thresholds.
                      </TableCell>
                    </TableRow>
                  ) : (
                    weakOnts.map((r: any) => (
                      <TableRow key={r.id} className="text-xs">
                        <TableCell>
                          <Link href={`/tr069/device/${encodeURIComponent(r.asciiSerial || r.serialNumber)}`} className="font-mono font-semibold text-primary hover:underline">
                            {r.asciiSerial || r.serialNumber}
                          </Link>
                        </TableCell>
                        <TableCell>
                          {r.customerId ? (
                            <Link href={`/customers/${r.customerId}`} className="font-medium hover:underline">
                              {r.customerName}
                            </Link>
                          ) : (
                            r.description
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-[11px]">{r.oltName} · {r.ponPort}</TableCell>
                        <TableCell className="text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                          {Number(r.rxPower).toFixed(2)} dBm
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5 rounded-2xl shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-500" /> Live Outage &amp; Alarm Feed
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {(outagesData?.data || []).length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  Zero active outages detected right now.
                </div>
              ) : (
                outagesData.data.slice(0, 8).map((o: any) => (
                  <div key={o.id} className="rounded-xl border p-3 flex items-start justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold">{o.title}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        {o.device} · {o.affectedCustomers} customer(s) affected
                      </div>
                    </div>
                    <Badge variant={o.severity === "CRITICAL" ? "destructive" : "outline"} className="text-[10px] shrink-0">
                      {o.severity}
                    </Badge>
                  </div>
                ))
              )}
              {nocData?.generatedAt && (
                <div className="text-right text-[10px] text-muted-foreground pt-2">
                  Last probe: {formatDateTime(nocData.generatedAt)}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  )
}
