"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { deviceApi } from "@/lib/device-management"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"
import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  Cpu,
  HardDrive,
  Pause,
  Play,
  Radio,
  RefreshCw,
} from "lucide-react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts"

interface LivePortRow {
  name: string
  status: "up" | "down"
  speed?: string
  rxBps: number
  txBps: number
}

interface TrafficSample {
  time: string
  rxKbps: number
  txKbps: number
}

function formatBps(bps: number): string {
  const n = Number(bps || 0)
  if (!Number.isFinite(n) || n <= 0) return "0 bps"
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} Gbps`
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)} Mbps`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)} kbps`
  return `${Math.round(n)} bps`
}

function extractInterfaces(payload: any): LivePortRow[] {
  const raw =
    Array.isArray(payload?.interfaces) ? payload.interfaces
    : Array.isArray(payload?.data?.interfaces) ? payload.data.interfaces
    : Array.isArray(payload?.rows) ? payload.rows
    : Array.isArray(payload?.view?.rows) ? payload.view.rows
    : Array.isArray(payload?.data?.rows) ? payload.data.rows
    : []

  return raw
    .map((item: any) => {
      const name = String(item.name || item.ifName || item.interface || item.port || "").trim()
      if (!name) return null
      const st = String(item.operStatus || item.status || item.state || (item.running ? "up" : "down")).toLowerCase()
      const status: "up" | "down" = st === "up" || st === "online" || st === "running" || st === "connected" || st === "1" ? "up" : "down"
      const rxBps = Number(item.rxBps ?? item.rxRateBps ?? item.rxBitsPerSecond ?? item.rxRate ?? 0) || 0
      const txBps = Number(item.txBps ?? item.txRateBps ?? item.txBitsPerSecond ?? item.txRate ?? 0) || 0
      return {
        name,
        status,
        speed: item.speed || item.speedLabel || undefined,
        rxBps,
        txBps,
      } satisfies LivePortRow
    })
    .filter(Boolean) as LivePortRow[]
}

export function DeviceLiveTelemetryPanel({ deviceId, deviceName }: { deviceId: number; deviceName: string }) {
  const { formatTime } = useCalendarSystem()
  const [liveEnabled, setLiveEnabled] = useState(true)
  const [polling, setPolling] = useState(false)
  const [ports, setPorts] = useState<LivePortRow[]>([])
  const [selectedPort, setSelectedPort] = useState<string>("ALL")
  const [history, setHistory] = useState<TrafficSample[]>([])
  const [cpuPct, setCpuPct] = useState<number | null>(null)
  const [memPct, setMemPct] = useState<number | null>(null)

  const pollNow = useCallback(async () => {
    setPolling(true)
    try {
      const [ifaceRes, sysRes] = await Promise.allSettled([
        deviceApi.module(deviceId, "interfaces"),
        deviceApi.module(deviceId, "dashboard"),
      ])

      let nextPorts: LivePortRow[] = []
      if (ifaceRes.status === "fulfilled") {
        nextPorts = extractInterfaces(ifaceRes.value?.data || ifaceRes.value)
        setPorts(nextPorts)
      }

      if (sysRes.status === "fulfilled") {
        const d: any = sysRes.value?.data || sysRes.value || {}
        const cpu = Number(d.cpuLoad ?? d.cpu ?? d.metrics?.cpu ?? d.summary?.cpu)
        const mem = Number(d.memoryUsage ?? d.memory ?? d.metrics?.memory ?? d.summary?.memory)
        if (Number.isFinite(cpu)) setCpuPct(Math.min(100, Math.max(0, Math.round(cpu))))
        if (Number.isFinite(mem)) setMemPct(Math.min(100, Math.max(0, Math.round(mem))))
      }

      const targetPorts = selectedPort === "ALL" ? nextPorts : nextPorts.filter((p) => p.name === selectedPort)
      const totalRx = targetPorts.reduce((s, p) => s + p.rxBps, 0)
      const totalTx = targetPorts.reduce((s, p) => s + p.txBps, 0)
      const label = formatTime(new Date())

      setHistory((prev) => [
        ...prev.slice(-23),
        {
          time: label,
          rxKbps: Number((totalRx / 1000).toFixed(2)),
          txKbps: Number((totalTx / 1000).toFixed(2)),
        },
      ])
    } catch {
      // handled gracefully
    } finally {
      setPolling(false)
    }
  }, [deviceId, selectedPort, formatTime])

  useEffect(() => {
    void pollNow()
  }, [pollNow])

  useEffect(() => {
    if (!liveEnabled) return
    const timer = setInterval(() => void pollNow(), 5000)
    return () => clearInterval(timer)
  }, [liveEnabled, pollNow])

  const upCount = ports.filter((p) => p.status === "up").length
  const activePorts = selectedPort === "ALL" ? ports : ports.filter((p) => p.name === selectedPort)
  const currentRx = activePorts.reduce((s, p) => s + p.rxBps, 0)
  const currentTx = activePorts.reduce((s, p) => s + p.txBps, 0)
  const peakPortBps = Math.max(1, ...ports.map((p) => Math.max(p.rxBps, p.txBps)))

  const topActivePorts = useMemo(
    () => [...ports].sort((a, b) => (b.status === "up" ? 1 : 0) - (a.status === "up" ? 1 : 0) || (b.rxBps + b.txBps) - (a.rxBps + a.txBps)),
    [ports]
  )

  return (
    <div className="space-y-4">
      {/* Live Animated KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3.5 bg-gradient-to-br from-blue-600 to-indigo-700 text-white border-0 shadow-sm">
          <div className="flex items-center justify-between text-xs opacity-90">
            <span>Live RX Throughput</span>
            <ArrowDownToLine className="h-4 w-4" />
          </div>
          <div className="text-xl font-extrabold font-mono mt-1">{formatBps(currentRx)}</div>
          <div className="text-[10px] opacity-80 mt-0.5">{selectedPort === "ALL" ? "All Interfaces" : `Port: ${selectedPort}`}</div>
        </Card>

        <Card className="p-3.5 bg-gradient-to-br from-emerald-600 to-teal-700 text-white border-0 shadow-sm">
          <div className="flex items-center justify-between text-xs opacity-90">
            <span>Live TX Throughput</span>
            <ArrowUpFromLine className="h-4 w-4" />
          </div>
          <div className="text-xl font-extrabold font-mono mt-1">{formatBps(currentTx)}</div>
          <div className="text-[10px] opacity-80 mt-0.5">{liveEnabled ? "Polling every 5s" : "Paused"}</div>
        </Card>

        <Card className="p-3.5 bg-gradient-to-br from-violet-600 to-purple-700 text-white border-0 shadow-sm">
          <div className="flex items-center justify-between text-xs opacity-90">
            <span>Interfaces Up / Total</span>
            <Activity className="h-4 w-4" />
          </div>
          <div className="text-xl font-extrabold font-mono mt-1">
            {upCount} / {ports.length}
          </div>
          <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
            <div className="h-full bg-white rounded-full transition-all duration-500" style={{ width: `${ports.length ? Math.round((upCount / ports.length) * 100) : 0}%` }} />
          </div>
        </Card>

        <Card className="p-3.5 bg-gradient-to-br from-amber-500 to-orange-600 text-white border-0 shadow-sm">
          <div className="flex items-center justify-between text-xs opacity-90">
            <span>CPU / Memory</span>
            <Cpu className="h-4 w-4" />
          </div>
          <div className="text-xl font-extrabold font-mono mt-1">
            {cpuPct != null ? `${cpuPct}%` : "—"} <span className="text-sm opacity-80">/ {memPct != null ? `${memPct}%` : "—"}</span>
          </div>
          <div className="text-[10px] opacity-80 mt-0.5 flex items-center gap-1">
            <HardDrive className="h-3 w-3" /> {deviceName}
          </div>
        </Card>
      </div>

      {/* Live Animated Traffic Area Chart + Interactive Port Flow Faceplate */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="p-4 xl:col-span-2 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Radio className={`h-4 w-4 ${liveEnabled ? "text-emerald-500 animate-pulse" : "text-muted-foreground"}`} />
                Real-Time Animated Traffic Flow ({selectedPort === "ALL" ? "Aggregate" : selectedPort})
              </h3>
              <p className="text-[11px] text-muted-foreground">Live rolling SNMP / interface RX &amp; TX kbps</p>
            </div>
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => setLiveEnabled((v) => !v)}>
                {liveEnabled ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                {liveEnabled ? "Live (5s)" : "Paused"}
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => void pollNow()} disabled={polling}>
                <RefreshCw className={`h-3 w-3 ${polling ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history}>
                <defs>
                  <linearGradient id="devRxGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="devTxGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" opacity={0.28} />
                <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                <YAxis unit=" kbps" tick={{ fontSize: 10 }} />
                <Tooltip />
                <Area type="monotone" dataKey="rxKbps" name="RX (kbps)" stroke="#2563eb" fill="url(#devRxGrad)" strokeWidth={2.5} isAnimationActive={true} />
                <Area type="monotone" dataKey="txKbps" name="TX (kbps)" stroke="#10b981" fill="url(#devTxGrad)" strokeWidth={2.5} isAnimationActive={true} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Interactive Animated Port Faceplate */}
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold">Live Port Status &amp; Flow</h3>
              <p className="text-[11px] text-muted-foreground">Click any port to isolate traffic graph</p>
            </div>
            {selectedPort !== "ALL" && (
              <Button size="sm" variant="ghost" className="h-6 text-[10px] px-2" onClick={() => setSelectedPort("ALL")}>
                Show All
              </Button>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
            {topActivePorts.length > 0 ? (
              topActivePorts.map((p) => {
                const isUp = p.status === "up"
                const isSel = selectedPort === p.name
                const barPct = Math.min(100, Math.round((Math.max(p.rxBps, p.txBps) / peakPortBps) * 100))
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => setSelectedPort(isSel ? "ALL" : p.name)}
                    className={`w-full rounded-lg border p-2 text-left transition-all ${
                      isSel
                        ? "border-primary bg-primary/10 shadow-sm"
                        : "hover:bg-muted/50 border-border/70"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={`h-2 w-2 rounded-full shrink-0 ${isUp ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`} />
                        <span className="font-mono font-semibold truncate">{p.name}</span>
                      </div>
                      <Badge variant="outline" className={`text-[9px] uppercase ${isUp ? "border-emerald-500/40 text-emerald-600" : "text-muted-foreground"}`}>
                        {p.status}
                      </Badge>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] font-mono text-muted-foreground">
                      <span>↓ {formatBps(p.rxBps)}</span>
                      <span>↑ {formatBps(p.txBps)}</span>
                    </div>
                    <div className="mt-1 h-1 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${isUp ? "bg-gradient-to-r from-blue-500 to-emerald-500" : "bg-slate-400"}`}
                        style={{ width: `${isUp ? Math.max(barPct, 6) : 0}%` }}
                      />
                    </div>
                  </button>
                )
              })
            ) : (
              <div className="text-center py-10 text-xs text-muted-foreground">
                No SNMP/interface metrics reported yet for this device.
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
