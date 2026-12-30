"use client"

import { useState, useEffect, useMemo } from "react"
import { useTheme } from "next-themes"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { ArrowDownRight, ArrowUpRight, Activity } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { apiRequest } from "@/lib/api"

interface TrafficPoint {
  time: string
  download: number
  upload: number
}

export function BandwidthMonitor() {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const [timeRange, setTimeRange] = useState("1h")
  const [points, setPoints] = useState<TrafficPoint[]>([])

  useEffect(() => {
    let active = true
    const fetchTraffic = async () => {
      try {
        const response = await apiRequest<any>(`/dashboard/traffic?range=${timeRange}`, { suppressToast: true })
        const payload = response?.data || response
        const labels: string[] = Array.isArray(payload?.labels) ? payload.labels : []
        const dl: number[] = Array.isArray(payload?.download) ? payload.download : []
        const ul: number[] = Array.isArray(payload?.upload) ? payload.upload : []
        if (!active) return
        setPoints(
          labels.map((label, idx) => ({
            time: label,
            download: Number(dl[idx] || 0),
            upload: Number(ul[idx] || 0),
          }))
        )
      } catch {
        if (active) setPoints([])
      }
    }
    void fetchTraffic()
    const interval = setInterval(() => void fetchTraffic(), 10000)
    return () => {
      active = false
      clearInterval(interval)
    }
  }, [timeRange])

  const summary = useMemo(() => {
    if (!points.length) return { peakDl: 0, peakUl: 0, latestDl: 0, latestUl: 0 }
    const peakDl = Math.max(...points.map((p) => p.download))
    const peakUl = Math.max(...points.map((p) => p.upload))
    const last = points[points.length - 1]
    return { peakDl, peakUl, latestDl: last.download, latestUl: last.upload }
  }, [points])

  const gridStroke = isDark ? "rgba(148,163,184,0.15)" : "rgba(15,23,42,0.08)"
  const axisColor = isDark ? "#94a3b8" : "#64748b"

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/25 bg-blue-500/10 px-2.5 py-1 text-blue-700 dark:text-blue-300 font-semibold">
            <ArrowDownRight className="h-3.5 w-3.5" />
            <span>DL: {summary.latestDl.toFixed(1)} Mbps</span>
            <span className="text-[10px] opacity-75">(Peak {summary.peakDl.toFixed(1)})</span>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-emerald-700 dark:text-emerald-300 font-semibold">
            <ArrowUpRight className="h-3.5 w-3.5" />
            <span>UL: {summary.latestUl.toFixed(1)} Mbps</span>
            <span className="text-[10px] opacity-75">(Peak {summary.peakUl.toFixed(1)})</span>
          </div>
        </div>
        <Select value={timeRange} onValueChange={setTimeRange}>
          <SelectTrigger className="w-[125px] h-8 text-xs">
            <SelectValue placeholder="Time Range" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1h">Last Hour</SelectItem>
            <SelectItem value="24h">Last 24 Hours</SelectItem>
            <SelectItem value="7d">Last 7 Days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="h-[265px] w-full">
        {points.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
            <AreaChart data={points} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="kxDlGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="kxUlGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={gridStroke} strokeDasharray="3 4" vertical={false} />
              <XAxis dataKey="time" tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} unit="M" />
              <Tooltip
                contentStyle={{
                  background: isDark ? "#0f172a" : "#ffffff",
                  border: `1px solid ${isDark ? "#334155" : "#e2e8f0"}`,
                  borderRadius: 10,
                  fontSize: 11,
                }}
                formatter={(val: any, name: any) => [`${Number(val || 0).toFixed(2)} Mbps`, name === "download" ? "Download" : "Upload"]}
              />
              <Area
                type="monotone"
                dataKey="download"
                stroke="#3b82f6"
                strokeWidth={2.2}
                fill="url(#kxDlGrad)"
                isAnimationActive={true}
                animationDuration={750}
              />
              <Area
                type="monotone"
                dataKey="upload"
                stroke="#10b981"
                strokeWidth={2.2}
                fill="url(#kxUlGrad)"
                isAnimationActive={true}
                animationDuration={750}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed bg-muted/20 p-6 text-center text-xs text-muted-foreground">
            <Activity className="h-8 w-8 mb-2 opacity-35" />
            <p className="font-medium text-foreground/80">Waiting for live RADIUS accounting traffic</p>
            <p className="mt-1 max-w-xs">Throughput streams here automatically when RADIUS accounting packets are active.</p>
          </div>
        )}
      </div>
    </div>
  )
}
