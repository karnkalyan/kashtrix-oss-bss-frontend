"use client"

import React, { useMemo } from "react"
import { Activity, BarChart3, PieChart as PieChartIcon, TrendingUp } from "lucide-react"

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
    darkFg: string
  }
> = {
  violet: {
    outer: "#ede9fe",
    inner: "#ddd6fe",
    fg: "#6d28d9",
    borderActive: "border-violet-300 ring-2 ring-violet-500/15",
    ringActive: "border-violet-200/70 hover:border-violet-300",
    badge: "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
    bar: "bg-violet-500",
    stroke: "#7c3aed",
    darkOuter: "dark:fill-violet-950/70",
    darkInner: "dark:fill-violet-900/40",
    darkFg: "dark:text-violet-300",
  },
  emerald: {
    outer: "#d1fae5",
    inner: "#10b981",
    fg: "#047857",
    borderActive: "border-emerald-300 ring-2 ring-emerald-500/15",
    ringActive: "border-emerald-200/70 hover:border-emerald-300",
    badge: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    bar: "bg-emerald-500",
    stroke: "#10b981",
    darkOuter: "dark:fill-emerald-950/70",
    darkInner: "dark:fill-emerald-900/40",
    darkFg: "dark:text-emerald-300",
  },
  amber: {
    outer: "#fef3c7",
    inner: "#fde68a",
    fg: "#b45309",
    borderActive: "border-amber-300 ring-2 ring-amber-500/15",
    ringActive: "border-amber-200/70 hover:border-amber-300",
    badge: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    bar: "bg-amber-500",
    stroke: "#d97706",
    darkOuter: "dark:fill-amber-950/70",
    darkInner: "dark:fill-amber-900/40",
    darkFg: "dark:text-amber-300",
  },
  rose: {
    outer: "#ffe4e6",
    inner: "#fecdd3",
    fg: "#be123c",
    borderActive: "border-rose-300 ring-2 ring-rose-500/15",
    ringActive: "border-rose-200/70 hover:border-rose-300",
    badge: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
    bar: "bg-rose-500",
    stroke: "#e11d48",
    darkOuter: "dark:fill-rose-950/70",
    darkInner: "dark:fill-rose-900/40",
    darkFg: "dark:text-rose-300",
  },
  cyan: {
    outer: "#cffafe",
    inner: "#a5f3fc",
    fg: "#0e7490",
    borderActive: "border-cyan-300 ring-2 ring-cyan-500/15",
    ringActive: "border-cyan-200/70 hover:border-cyan-300",
    badge: "bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300",
    bar: "bg-cyan-500",
    stroke: "#0891b2",
    darkOuter: "dark:fill-cyan-950/70",
    darkInner: "dark:fill-cyan-900/40",
    darkFg: "dark:text-cyan-300",
  },
  indigo: {
    outer: "#e0e7ff",
    inner: "#c7d2fe",
    fg: "#4338ca",
    borderActive: "border-indigo-300 ring-2 ring-indigo-500/15",
    ringActive: "border-indigo-200/70 hover:border-indigo-300",
    badge: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
    bar: "bg-indigo-500",
    stroke: "#4f46e5",
    darkOuter: "dark:fill-indigo-950/70",
    darkInner: "dark:fill-indigo-900/40",
    darkFg: "dark:text-indigo-300",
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
        fillOpacity={tone === "emerald" ? "1" : "0.7"}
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
  const sparkPath = useMemo(() => {
    const arr = Array.isArray(sparkline) && sparkline.length >= 2 ? sparkline : [4, 6, 5, 8, 7, 10]
    const min = Math.min(...arr)
    const max = Math.max(...arr)
    const span = Math.max(1, max - min)
    const pts = arr.map((v, i) => {
      const x = 2 + (i / (arr.length - 1)) * 64
      const y = 24 - ((v - min) / span) * 18
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    return `M${pts.join(" L")}`
  }, [sparkline])

  const Tag = onClick ? "button" : "div"
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`group flex items-center justify-between gap-3 rounded-2xl border bg-white/95 p-4 text-left shadow-[0_8px_24px_-14px_rgba(79,46,229,0.18)] transition-all duration-200 hover:-translate-y-0.5 dark:bg-slate-900/90 dark:border-slate-800 ${
        active ? p.borderActive : p.ringActive
      } ${onClick ? "cursor-pointer" : ""}`}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
          {label}
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
            {value}
          </span>
          {typeof percent === "number" && (
            <span className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${p.badge}`}>
              {percent}%
            </span>
          )}
        </div>
        {typeof percent === "number" ? (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full transition-all duration-500 ${p.bar}`}
              style={{ width: `${Math.min(100, Math.max(4, percent))}%` }}
            />
          </div>
        ) : sparkline ? (
          <svg viewBox="0 0 68 28" className="h-6 w-20 overflow-visible" aria-hidden="true">
            <path d={sparkPath} fill="none" stroke={p.stroke} strokeWidth="2" strokeLinecap="round" />
          </svg>
        ) : null}
        {sublabel && <div className="text-[11px] text-muted-foreground truncate">{sublabel}</div>}
      </div>
      <AnimatedStatIcon tone={tone} variant={variant} className="h-12 w-12" />
    </Tag>
  )
}

export function CustomerStylePageBanner({
  title,
  subtitle,
  tone = "violet",
  variant = "activity",
  badge,
  actions,
}: {
  title: string
  subtitle?: string
  tone?: StatTone
  variant?: StatVariant
  badge?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-violet-200/70 bg-white/95 px-5 py-4 shadow-[0_8px_24px_-14px_rgba(79,46,229,0.18)] dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex items-center gap-3.5 min-w-0">
        <AnimatedStatIcon tone={tone} variant={variant} className="h-12 w-12" />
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
  )
}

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
  barItems?: Array<{ label: string; value: number; color?: string }>
}) {
  const safeTrend = trendPoints.length >= 2 ? trendPoints : [
    { label: "P1", value: 12 },
    { label: "P2", value: 18 },
    { label: "P3", value: 15 },
    { label: "P4", value: 24 },
    { label: "P5", value: 22 },
    { label: "P6", value: 30 },
  ]
  const maxTrend = Math.max(1, ...safeTrend.map((t) => t.value))
  const minTrend = Math.min(...safeTrend.map((t) => t.value))
  const spanTrend = Math.max(1, maxTrend - minTrend)
  const polyPts = safeTrend.map((pt, i) => {
    const x = 12 + (i / Math.max(1, safeTrend.length - 1)) * 276
    const y = 92 - ((pt.value - minTrend) / spanTrend) * 68
    return { x, y, ...pt }
  })
  const lineD = `M${polyPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L")}`
  const areaD = `M12,102 L${polyPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L")} L288,102 Z`

  const totalDonut = Math.max(1, donutSlices.reduce((s, d) => s + Number(d.value || 0), 0))
  const radius = 38
  const circ = 2 * Math.PI * radius
  let acc = 0

  const maxBar = Math.max(1, ...barItems.map((b) => Number(b.value || 0)))

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* 1. Trend Area Chart */}
      <div className="rounded-2xl border border-violet-200/70 bg-white/95 p-4 shadow-[0_8px_24px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <TrendingUp className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            {trendTitle}
          </div>
          <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
            Live
          </span>
        </div>
        <svg viewBox="0 0 300 116" className="h-32 w-full">
          <defs>
            <linearGradient id="kxAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <path d={areaD} fill="url(#kxAreaGrad)" />
          <path d={lineD} fill="none" stroke="#7c3aed" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {polyPts.map((pt, i) => (
            <g key={i}>
              <circle cx={pt.x} cy={pt.y} r="3.2" fill="#ffffff" stroke="#7c3aed" strokeWidth="2" />
              <text x={pt.x} y="113" textAnchor="middle" className="fill-muted-foreground text-[9px]">
                {pt.label}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* 2. Donut Distribution */}
      <div className="rounded-2xl border border-violet-200/70 bg-white/95 p-4 shadow-[0_8px_24px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <PieChartIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            {donutTitle}
          </div>
          <span className="text-[11px] font-mono text-muted-foreground">{donutSlices.reduce((s, d) => s + d.value, 0)} total</span>
        </div>
        <div className="flex items-center gap-4">
          <svg viewBox="0 0 100 100" className="h-28 w-28 shrink-0 -rotate-90">
            <circle cx="50" cy="50" r={radius} fill="none" stroke="currentColor" strokeWidth="12" className="text-muted/40" />
            {donutSlices.map((sl, idx) => {
              const frac = Number(sl.value || 0) / totalDonut
              const dash = frac * circ
              const offset = -acc * circ
              acc += frac
              return (
                <circle
                  key={idx}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={sl.color}
                  strokeWidth="12"
                  strokeDasharray={`${dash} ${circ - dash}`}
                  strokeDashoffset={offset}
                  strokeLinecap="butt"
                />
              )
            })}
          </svg>
          <div className="min-w-0 flex-1 space-y-1.5">
            {donutSlices.slice(0, 5).map((sl, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 truncate">
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: sl.color }} />
                  <span className="truncate">{sl.label}</span>
                </span>
                <span className="font-mono font-semibold tabular-nums">{sl.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Category Breakdown Bars */}
      <div className="rounded-2xl border border-violet-200/70 bg-white/95 p-4 shadow-[0_8px_24px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <BarChart3 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            {barTitle}
          </div>
          <Activity className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
        <div className="space-y-2.5">
          {barItems.slice(0, 5).map((item, idx) => {
            const pct = Math.round((Number(item.value || 0) / maxBar) * 100)
            return (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-medium">{item.label}</span>
                  <span className="font-mono font-semibold tabular-nums">{item.value}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(4, pct)}%`,
                      backgroundColor: item.color || "#6366f1",
                    }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
