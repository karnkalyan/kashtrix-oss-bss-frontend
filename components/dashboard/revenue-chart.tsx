"use client"

import { useEffect, useMemo, useState } from "react"
import { useTheme } from "next-themes"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { BarChart3, Loader2, TrendingDown, TrendingUp, Activity } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

export function RevenueChart() {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const [billingData, setBillingData] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [chartType, setChartType] = useState<"area" | "bar">("area")

  useEffect(() => {
    async function fetchBillingStats() {
      try {
        const { apiRequest } = await import("@/lib/api")
        const response = await apiRequest("/dashboard/revenue-overview", { suppressToast: true })
        const rows = response?.data || response
        setBillingData(Array.isArray(rows) ? rows : [])
      } catch (error) {
        console.error("Failed to fetch billing stats:", error)
      } finally {
        setLoading(false)
      }
    }
    fetchBillingStats()
  }, [])

  const stats = useMemo(() => {
    const total = billingData.reduce((sum, item) => sum + Number(item.revenue || 0), 0)
    const average = billingData.length ? total / billingData.length : 0
    const peak = billingData.reduce((max, item) => Math.max(max, Number(item.revenue || 0)), 0)
    let growthPct: number | null = null
    if (billingData.length >= 2) {
      const prev = Number(billingData[billingData.length - 2]?.revenue || 0)
      const curr = Number(billingData[billingData.length - 1]?.revenue || 0)
      if (prev > 0) growthPct = Math.round(((curr - prev) / prev) * 100)
    }
    return { total, average, peak, growthPct }
  }, [billingData])

  const money = (value: number) => `NPR ${Math.round(value).toLocaleString()}`
  const gridStroke = isDark ? "rgba(148,163,184,0.16)" : "rgba(15,23,42,0.09)"
  const axisColor = isDark ? "#94a3b8" : "#64748b"
  const tooltipStyle = {
    background: isDark ? "#0f172a" : "#ffffff",
    border: `1px solid ${isDark ? "#334155" : "#e2e8f0"}`,
    borderRadius: 10,
    color: isDark ? "#f8fafc" : "#0f172a",
    fontSize: 12,
    boxShadow: "0 10px 25px rgba(15,23,42,0.14)",
  }

  return (
    <Card className="overflow-hidden border-border/80">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 border-b px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="text-sm font-semibold">Revenue &amp; Collections</CardTitle>
            {stats.growthPct !== null && (
              <Badge
                variant="outline"
                className={
                  stats.growthPct >= 0
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[10px] gap-0.5"
                    : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30 text-[10px] gap-0.5"
                }
              >
                {stats.growthPct >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {stats.growthPct >= 0 ? "+" : ""}
                {stats.growthPct}%
              </Badge>
            )}
          </div>
          <CardDescription className="mt-0.5 text-[11px]">Collected payments in Nepal Rupees (NPR)</CardDescription>
        </div>
        <div className="inline-flex rounded-lg border bg-muted/50 p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setChartType("area")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors ${
              chartType === "area" ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Activity className="h-3 w-3" /> Area
          </button>
          <button
            type="button"
            onClick={() => setChartType("bar")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors ${
              chartType === "bar" ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <BarChart3 className="h-3 w-3" /> Bar
          </button>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="h-[280px] min-h-0 min-w-0 px-3 pb-2 pt-4 sm:h-[300px]">
          {loading ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="size-6 animate-spin text-primary" />
            </div>
          ) : billingData.length ? (
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              {chartType === "area" ? (
                <AreaChart data={billingData} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="kxRevGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={gridStroke} strokeDasharray="3 4" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value) => (value >= 1000 ? `${Math.round(value / 1000)}K` : String(value))}
                  />
                  <Tooltip
                    cursor={{ stroke: "#10b981", strokeDasharray: "3 3" }}
                    contentStyle={tooltipStyle}
                    formatter={(value: any) => [money(Number(value || 0)), "Collected Revenue"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fill="url(#kxRevGradient)"
                    dot={{ r: 3.5, fill: "#10b981", strokeWidth: 2, stroke: isDark ? "#0f172a" : "#ffffff" }}
                    activeDot={{ r: 6, fill: "#10b981" }}
                    isAnimationActive={true}
                    animationDuration={850}
                  />
                </AreaChart>
              ) : (
                <BarChart data={billingData} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="kxRevBarGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.7} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={gridStroke} strokeDasharray="3 4" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value) => (value >= 1000 ? `${Math.round(value / 1000)}K` : String(value))}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: any) => [money(Number(value || 0)), "Collected Revenue"]}
                  />
                  <Bar
                    dataKey="revenue"
                    fill="url(#kxRevBarGradient)"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={true}
                    animationDuration={750}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              No paid revenue found for this period.
            </div>
          )}
        </div>

        <div className="grid border-t sm:grid-cols-3 bg-muted/20">
          <Metric label="Total Collected" value={money(stats.total)} accent="text-emerald-600 dark:text-emerald-400" />
          <Metric label="Period Average" value={money(stats.average)} accent="text-indigo-600 dark:text-indigo-400" />
          <Metric label="Peak Period" value={money(stats.peak)} accent="text-sky-600 dark:text-sky-400" />
        </div>
      </CardContent>
    </Card>
  )
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="border-b border-border px-4 py-2.5 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`mt-0.5 truncate font-data text-sm font-bold ${accent || "text-foreground"}`}>{value}</p>
    </div>
  )
}
