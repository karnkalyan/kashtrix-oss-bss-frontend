"use client"

import React, { useMemo } from "react"
import Link from "next/link"
import { Activity, BarChart3, ChevronRight, Home, PieChart as PieChartIcon, TrendingUp } from "lucide-react"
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

export type StatTone = "violet" | "emerald" | "amber" | "rose" | "cyan" | "indigo"
export type StatVariant =
  | "users"
  | "check"
  | "alert"
  | "wrench"
  | "server"
  | "wallet"
  | "ticket"
  | "wifi"
  | "shield"
  | "activity"

const TONE_PALETTE: Record<
  StatTone,
  {
    outer: string
    inner: string
    fg: string
    borderActive: string
    ringActive: string
    badge: string
    bar: string
    stroke: string
    darkOuter: string
    darkInner: string
  }
> = {
  violet: {
    outer: "#ede9fe",
    inner: "#ddd6fe",
    fg: "#6d28d9",
    borderActive: "border-violet-400 ring-2 ring-violet-500/15",
    ringActive: "border-violet-200/70 hover:border-violet-300",
    badge: "text-violet-700 dark:text-violet-300",
    bar: "bg-violet-600",
    stroke: "#7c3aed",
    darkOuter: "dark:fill-violet-950/70",
    darkInner: "dark:fill-violet-900/40",
  },
  emerald: {
    outer: "#d1fae5",
    inner: "#10b981",
    fg: "#047857",
    borderActive: "border-emerald-400 ring-2 ring-emerald-500/15",
    ringActive: "border-slate-200/80 hover:border-emerald-300",
    badge: "text-emerald-700 dark:text-emerald-400",
    bar: "bg-emerald-500",
    stroke: "#10b981",
    darkOuter: "dark:fill-emerald-950/70",
    darkInner: "dark:fill-emerald-900/40",
  },
  amber: {
    outer: "#fef3c7",
    inner: "#fde68a",
    fg: "#b45309",
    borderActive: "border-amber-400 ring-2 ring-amber-500/15",
    ringActive: "border-slate-200/80 hover:border-amber-300",
    badge: "text-amber-700 dark:text-amber-400",
    bar: "bg-amber-500",
    stroke: "#d97706",
    darkOuter: "dark:fill-amber-950/70",
    darkInner: "dark:fill-amber-900/40",
  },
  rose: {
    outer: "#ffe4e6",
    inner: "#fecdd3",
    fg: "#be123c",
    borderActive: "border-rose-400 ring-2 ring-rose-500/15",
    ringActive: "border-slate-200/80 hover:border-rose-300",
    badge: "text-rose-700 dark:text-rose-400",
    bar: "bg-rose-500",
    stroke: "#e11d48",
    darkOuter: "dark:fill-rose-950/70",
    darkInner: "dark:fill-rose-900/40",
  },
  cyan: {
    outer: "#cffafe",
    inner: "#a5f3fc",
    fg: "#0e7490",
    borderActive: "border-cyan-400 ring-2 ring-cyan-500/15",
    ringActive: "border-slate-200/80 hover:border-cyan-300",
    badge: "text-cyan-700 dark:text-cyan-400",
    bar: "bg-cyan-500",
    stroke: "#0891b2",
    darkOuter: "dark:fill-cyan-950/70",
    darkInner: "dark:fill-cyan-900/40",
  },
  indigo: {
    outer: "#e0e7ff",
    inner: "#c7d2fe",
    fg: "#4338ca",
    borderActive: "border-indigo-400 ring-2 ring-indigo-500/15",
    ringActive: "border-slate-200/80 hover:border-indigo-300",
    badge: "text-indigo-700 dark:text-indigo-400",
    bar: "bg-indigo-500",
    stroke: "#4f46e5",
    darkOuter: "dark:fill-indigo-950/70",
    darkInner: "dark:fill-indigo-900/40",
  },
}

export function AnimatedStatIcon({
  tone = "violet",
  variant = "activity",
  className = "h-11 w-11",
}: {
  tone?: StatTone
  variant?: StatVariant
  className?: string
}) {
  const p = TONE_PALETTE[tone]
  return (
    <svg viewBox="0 0 48 48" className={`shrink-0 ${className}`} aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill={p.outer} className={p.darkOuter} />
      <circle
        cx="24"
        cy="24"
        r="15.5"
        fill={tone === "emerald" ? "#10b981" : p.inner}
        fillOpacity={tone === "emerald" ? "1" : "0.75"}
        className={tone === "emerald" ? "" : p.darkInner}
      >
        <animate attributeName="r" values="14.5;16;14.5" dur="3s" repeatCount="indefinite" />
      </circle>
      {variant === "check" && (
        <path
          d="M17.5 24.3l4.2 4.2 8.6-8.9"
          fill="none"
          stroke={tone === "emerald" ? "#ffffff" : p.fg}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {variant === "alert" && (
        <g stroke={p.fg} strokeWidth="2.6" strokeLinecap="round">
          <line x1="24" y1="16.5" x2="24" y2="25.5" />
          <circle cx="24" cy="30.5" r="1.4" fill={p.fg} stroke="none" />
        </g>
      )}
      {variant === "wrench" && (
        <path
          d="M28.5 16.5a5 5 0 0 0-6.4 6.4l-6.3 6.3a1.6 1.6 0 0 0 2.3 2.3l6.3-6.3a5 5 0 0 0 6.4-6.4l-2.6 2.6-2.3-2.3z"
          fill="none"
          stroke={p.fg}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      )}
      {variant === "server" && (
        <g fill="none" stroke={p.fg} strokeWidth="2.1">
          <rect x="15.5" y="15.5" width="17" height="6.5" rx="1.8" />
          <rect x="15.5" y="25.5" width="17" height="6.5" rx="1.8" />
          <circle cx="19" cy="18.7" r="1" fill={p.fg} stroke="none" />
          <circle cx="19" cy="28.7" r="1" fill={p.fg} stroke="none" />
        </g>
      )}
      {variant === "wallet" && (
        <g fill="none" stroke={p.fg} strokeWidth="2.1" strokeLinejoin="round">
          <rect x="15" y="17.5" width="18" height="13" rx="2.5" />
          <path d="M27 22.5h6v4h-6a2 2 0 0 1 0-4z" />
        </g>
      )}
      {variant === "ticket" && (
        <path
          d="M15 19a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.5a2.2 2.2 0 0 0 0 5V29a2 2 0 0 1-2 2H17a2 2 0 0 1-2-2v-2.5a2.2 2.2 0 0 0 0-5V19z"
          fill="none"
          stroke={p.fg}
          strokeWidth="2.1"
        />
      )}
      {variant === "wifi" && (
        <g fill="none" stroke={p.fg} strokeWidth="2.2" strokeLinecap="round">
          <path d="M16.5 21.5a10.6 10.6 0 0 1 15 0" />
          <path d="M19.5 25a6.4 6.4 0 0 1 9 0" />
          <circle cx="24" cy="29.5" r="1.5" fill={p.fg} stroke="none" />
        </g>
      )}
      {variant === "shield" && (
        <path
          d="M24 15.5l8 3.2v5.8c0 4.6-3.4 8.3-8 9.8-4.6-1.5-8-5.2-8-9.8v-5.8z"
          fill="none"
          stroke={p.fg}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
      )}
      {variant === "users" && (
        <g fill={p.fg}>
          <circle cx="24" cy="18.5" r="4" />
          <path d="M16.5 30.8c0-3.8 3.3-6.4 7.5-6.4s7.5 2.6 7.5 6.4c0 .7-.6 1.2-1.3 1.2H17.8c-.7 0-1.3-.5-1.3-1.2z" />
        </g>
      )}
      {variant === "activity" && (
        <path
          d="M14.5 24.5h3.5l2.5-6.5 4.2 12 3-8.5 2 3h3.8"
          fill="none"
          stroke={p.fg}
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  )
}

/**
 * Exact Customer Management KPI Card layout:
 * - Pastel radial animated SVG icon on the LEFT
 * - Label + bold tabular value in the middle
 * - Percentage label or mini sparkline area chart on the RIGHT
 * - Crisp thin colored progress bar along the bottom
 */
export function CustomerStyleKpiCard({
  label,
  value,
  sublabel,
  percent,
  tone = "violet",
  variant = "activity",
  active = false,
  onClick,
  sparkline,
}: {
  label: string
  value: string | number
  sublabel?: string
  percent?: number
  tone?: StatTone
  variant?: StatVariant
  active?: boolean
  onClick?: () => void
  sparkline?: number[]
}) {
  const p = TONE_PALETTE[tone]
  const sparkPaths = useMemo(() => {
    const arr = Array.isArray(sparkline) && sparkline.length >= 2 ? sparkline : null
    if (!arr) return null
    const min = Math.min(...arr)
    const max = Math.max(...arr)
    const span = Math.max(1, max - min)
    const pts = arr.map((v, i) => {
      const x = 2 + (i / (arr.length - 1)) * 64
      const y = 24 - ((v - min) / span) * 18
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    return {
      line: `M${pts.join(" L")}`,
      area: `M2,28 L${pts.join(" L")} L66,28 Z`,
    }
  }, [sparkline])

  const Tag = onClick ? "button" : "div"
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`group flex flex-col justify-between gap-2.5 rounded-2xl border bg-white/95 p-3.5 text-left shadow-[0_6px_20px_-14px_rgba(79,46,229,0.18)] transition-all duration-200 hover:-translate-y-0.5 dark:bg-slate-900/90 dark:border-slate-800 ${
        active ? p.borderActive : p.ringActive
      } ${onClick ? "cursor-pointer" : ""}`}
    >
      <div className="flex items-center justify-between gap-2.5 w-full">
        <div className="flex items-center gap-2.5 min-w-0">
          <AnimatedStatIcon tone={tone} variant={variant} className="h-11 w-11" />
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-muted-foreground truncate">{label}</div>
            <div className="text-xl font-bold tracking-tight tabular-nums text-foreground leading-tight mt-0.5">
              {value}
            </div>
            {sublabel && (
              <div className={`text-[10.5px] font-medium truncate mt-0.5 ${p.badge}`}>{sublabel}</div>
            )}
          </div>
        </div>
        {typeof percent === "number" ? (
          <span className="text-xs font-semibold tabular-nums text-foreground/80 shrink-0">
            {percent}%
          </span>
        ) : sparkPaths ? (
          <svg viewBox="0 0 68 28" className="h-7 w-16 shrink-0 overflow-visible" aria-hidden="true">
            <path d={sparkPaths.area} fill={p.stroke} fillOpacity="0.18" />
            <path d={sparkPaths.line} fill="none" stroke={p.stroke} strokeWidth="2" strokeLinecap="round" />
          </svg>
        ) : null}
      </div>

      {/* Signature thin colored bottom bar */}
      <div className="h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-500 ${p.bar}`}
          style={{
            width:
              typeof percent === "number"
                ? `${Math.min(100, Math.max(percent > 0 ? 6 : 2, percent))}%`
                : "100%",
          }}
        />
      </div>
    </Tag>
  )
}

/**
 * Exact Customer Management Header Layout:
 * - Breadcrumb row with home icon & violet active crumb
 * - Solid violet rounded-xl icon badge on the left + bold title + subtitle + right-aligned actions
 */
export function CustomerStylePageBanner({
  title,
  subtitle,
  tone = "violet",
  variant = "activity",
  section,
  sectionHref,
  badge,
  actions,
}: {
  title: string
  subtitle?: string
  tone?: StatTone
  variant?: StatVariant
  section?: string
  sectionHref?: string
  badge?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className="space-y-2.5">
      {(section || title) && (
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link href="/dashboards/main" className="hover:text-foreground transition-colors inline-flex items-center">
            <Home className="h-3.5 w-3.5" />
          </Link>
          {section && (
            <>
              <ChevronRight className="h-3 w-3 opacity-60" />
              {sectionHref ? (
                <Link href={sectionHref} className="hover:text-foreground transition-colors">
                  {section}
                </Link>
              ) : (
                <span>{section}</span>
              )}
            </>
          )}
          <ChevronRight className="h-3 w-3 opacity-60" />
          <span className="font-semibold text-violet-600 dark:text-violet-400">{title}</span>
        </nav>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-[0_8px_20px_-6px_rgba(124,58,237,0.55)]">
            <AnimatedStatIcon tone={tone} variant={variant} className="h-9 w-9 brightness-110" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">{title}</h1>
              {badge}
            </div>
            {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}

/**
 * Exact Customer Management 3-Column Analytics Row:
 * - Left: Area Trend Chart with purple gradient fill, hollow circle dots & dashed grid
 * - Middle: Thick Donut Distribution with centered bold total & percentage legend
 * - Right: Rounded Dual Bar Chart
 */
export function CustomerStyleChartsRow({
  trendTitle = "Activity Trend",
  trendPoints = [],
  donutTitle = "Status Distribution",
  donutSlices = [],
  barTitle = "Category Breakdown",
  barItems = [],
}: {
  trendTitle?: string
  trendPoints?: Array<{ label: string; value: number }>
  donutTitle?: string
  donutSlices?: Array<{ label: string; value: number; color: string }>
  barTitle?: string
  barItems?: Array<{ label: string; fullLabel?: string; value: number; color?: string }>
}) {
  const safeTrend = trendPoints.length >= 2 ? trendPoints : [
    { label: "Jul", value: 12 },
    { label: "Aug", value: 18 },
    { label: "Sep", value: 15 },
    { label: "Oct", value: 24 },
    { label: "Nov", value: 22 },
    { label: "Dec", value: 30 },
  ]

  const rawTotal = donutSlices.reduce((s, d) => s + Number(d.value || 0), 0)
  const totalDonut = Math.max(1, rawTotal)
  const nonZeroDonut = donutSlices.filter((d) => Number(d.value || 0) > 0)
  const pieData = nonZeroDonut.length > 0 ? nonZeroDonut : [{ label: "No Data", value: 1, color: "#cbd5e1" }]
  const gradId = useMemo(() => `kxAreaGrad-${Math.random().toString(36).slice(2, 8)}`, [])

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 w-full">
      {/* 1. Full-Width Responsive Area Trend Chart (5 cols) */}
      <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-[0_6px_20px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90 flex flex-col">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <TrendingUp className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            {trendTitle}
          </div>
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 text-[10px] font-semibold dark:bg-slate-800">
            <span className="rounded-md px-2 py-0.5 text-muted-foreground">1M</span>
            <span className="rounded-md px-2 py-0.5 text-muted-foreground">3M</span>
            <span className="rounded-md bg-violet-600 px-2 py-0.5 text-white shadow-sm">6M</span>
            <span className="rounded-md px-2 py-0.5 text-muted-foreground">1Y</span>
          </div>
        </div>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={safeTrend} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.7} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
              <RechartsTooltip
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #ddd6fe",
                  boxShadow: "0 8px 24px -10px rgba(79,46,229,0.25)",
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="#7c3aed"
                strokeWidth={2.5}
                fill={`url(#${gradId})`}
                dot={{ r: 4, fill: "#ffffff", stroke: "#7c3aed", strokeWidth: 2.2 }}
                activeDot={{ r: 6, fill: "#7c3aed", stroke: "#ffffff", strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Thick Donut Chart with Centered Total (4 cols) */}
      <div className="lg:col-span-4 rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-[0_6px_20px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90 flex flex-col">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <PieChartIcon className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            {donutTitle}
          </div>
          <span className="rounded-lg border px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            Live Breakdown
          </span>
        </div>
        <div className="flex flex-1 items-center gap-4 min-h-[168px]">
          <div className="relative h-40 w-40 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={66}
                  paddingAngle={nonZeroDonut.length > 1 ? 2 : 0}
                  strokeWidth={0}
                >
                  {pieData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <RechartsTooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #ddd6fe",
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-bold tabular-nums leading-none">{rawTotal.toLocaleString()}</span>
              <span className="text-[10px] text-muted-foreground mt-0.5">Total</span>
            </div>
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            {donutSlices.slice(0, 5).map((sl, idx) => {
              const pct = ((Number(sl.value || 0) / totalDonut) * 100).toFixed(1)
              return (
                <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 truncate">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: sl.color }} />
                    <span className="truncate font-medium">{sl.label}</span>
                  </span>
                  <span className="font-mono text-[11px] font-semibold tabular-nums">{pct}%</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* 3. Full-Width Rounded Bar Chart (3 cols) */}
      <div className="lg:col-span-3 rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-[0_6px_20px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90 flex flex-col">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <BarChart3 className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            {barTitle}
          </div>
          <Activity className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barItems.slice(0, 6)} margin={{ top: 8, right: 6, left: -24, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.6} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                interval={0}
              />
              <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
              <RechartsTooltip
                formatter={(val: any, _name: any, props: any) => [val, props?.payload?.fullLabel || props?.payload?.label || "Count"]}
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #ddd6fe",
                  fontSize: 12,
                }}
              />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={28}>
                {barItems.slice(0, 6).map((item, idx) => (
                  <Cell key={idx} fill={item.color || ["#7c3aed", "#4f46e5", "#0891b2", "#10b981", "#f59e0b", "#ec4899"][idx % 6]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
