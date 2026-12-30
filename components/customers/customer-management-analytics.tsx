"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import { TrendingUp, Users, PieChart as PieChartIcon, BarChart3 } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export interface CustomerAnalyticsPayload {
  success?: boolean
  totals?: {
    total: number
    active: number
    inactive: number
    trial: number
    suspended: number
    growthPct: number
  }
  growth?: Array<{
    month: string
    label: string
    shortLabel: string
    total: number
    active: number
    newCustomers: number
  }>
  distribution?: {
    byPackageType: Array<{ label: string; count: number; percent: number }>
    byPlan: Array<{ label: string; count: number; percent: number }>
    byBranch: Array<{ label: string; count: number; percent: number }>
    byStatus: Array<{ label: string; count: number; percent: number }>
  }
  revenue?: Array<{
    month: string
    label: string
    fullLabel: string
    revenue: number
    payments: number
    orders: number
  }>
}

export interface CustomerSummaryCounts {
  total: number
  active: number
  inactive: number
  suspended: number
  online: number
  activeConnections?: number
  matchedCustomerOnline?: number
  isBranchScoped?: boolean
}

/* ==================== Animated Pastel Radial SVG Icons ==================== */

export function AnimatedUsersIcon({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={`shrink-0 ${className}`} aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#ede9fe" className="dark:fill-violet-950/70" />
      <circle cx="24" cy="24" r="18" fill="#ddd6fe" fillOpacity="0.6" className="dark:fill-violet-900/40" />
      <g fill="#6d28d9" className="dark:fill-violet-300">
        <circle cx="24" cy="18.5" r="4.2">
          <animate attributeName="cy" values="18.5;17.6;18.5" dur="3s" repeatCount="indefinite" />
        </circle>
        <path d="M16.2 31.2c0-4 3.5-6.7 7.8-6.7s7.8 2.7 7.8 6.7c0 .8-.6 1.3-1.4 1.3H17.6c-.8 0-1.4-.5-1.4-1.3z" />
        <circle cx="15.3" cy="20.8" r="2.7" opacity="0.65" />
        <path d="M11 29.8c0-2.5 2-4.4 4.7-4.7-.7 1.2-1.1 2.7-1.1 4.4v1h-2.5c-.6 0-1.1-.3-1.1-.7z" opacity="0.6" />
        <circle cx="32.7" cy="20.8" r="2.7" opacity="0.65" />
        <path d="M37 29.8c0-2.5-2-4.4-4.7-4.7.7 1.2 1.1 2.7 1.1 4.4v1h2.5c.6 0 1.1-.3 1.1-.7z" opacity="0.6" />
      </g>
    </svg>
  )
}

export function AnimatedCheckIcon({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={`shrink-0 ${className}`} aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#d1fae5" className="dark:fill-emerald-950/70" />
      <circle cx="24" cy="24" r="14" fill="#10b981">
        <animate attributeName="r" values="13.5;14.5;13.5" dur="2.8s" repeatCount="indefinite" />
      </circle>
      <path
        d="M17.8 24.3l4.1 4.1 8.4-8.8"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function AnimatedHourglassIcon({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={`shrink-0 ${className}`} aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#fef3c7" className="dark:fill-amber-950/70" />
      <circle cx="24" cy="24" r="17" fill="#fde68a" fillOpacity="0.55" className="dark:fill-amber-900/40" />
      <g>
        <animateTransform
          attributeName="transform"
          type="rotate"
          values="0 24 24; 0 24 24; 180 24 24; 180 24 24"
          keyTimes="0; 0.72; 0.88; 1"
          dur="6s"
          repeatCount="indefinite"
        />
        <rect x="16" y="13" width="16" height="2.6" rx="1.3" fill="#d97706" />
        <rect x="16" y="32.4" width="16" height="2.6" rx="1.3" fill="#d97706" />
        <path
          d="M18 15.6h12v2.4c0 2.7-2.6 4.7-4.5 6 1.9 1.3 4.5 3.3 4.5 6v2.4H18V30c0-2.7 2.6-4.7 4.5-6-1.9-1.3-4.5-3.3-4.5-6v-2.4z"
          fill="#f59e0b"
          fillOpacity="0.28"
          stroke="#d97706"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M20.5 31.2h7l-3.5-3.6z" fill="#d97706" />
      </g>
    </svg>
  )
}

export function AnimatedPauseIcon({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={`shrink-0 ${className}`} aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#ffe4e6" className="dark:fill-rose-950/70" />
      <circle cx="24" cy="24" r="14" fill="#ef4444">
        <animate attributeName="opacity" values="0.92;1;0.92" dur="2.5s" repeatCount="indefinite" />
      </circle>
      <rect x="19" y="17.5" width="3.6" height="13" rx="1.6" fill="#ffffff" />
      <rect x="25.4" y="17.5" width="3.6" height="13" rx="1.6" fill="#ffffff" />
    </svg>
  )
}

export function AnimatedWifiPulseIcon({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={`shrink-0 ${className}`} aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#e0f2fe" className="dark:fill-sky-950/70" />
      <circle cx="24" cy="24" r="17" fill="#bae6fd" fillOpacity="0.55" className="dark:fill-sky-900/40" />
      <path d="M13.5 21.5a15 15 0 0 1 21 0" fill="none" stroke="#0284c7" strokeWidth="2.4" strokeLinecap="round">
        <animate attributeName="opacity" values="0.25;1;0.25" dur="2.2s" begin="0.4s" repeatCount="indefinite" />
      </path>
      <path d="M17.2 25.3a9.8 9.8 0 0 1 13.6 0" fill="none" stroke="#0284c7" strokeWidth="2.5" strokeLinecap="round">
        <animate attributeName="opacity" values="0.35;1;0.35" dur="2.2s" begin="0.2s" repeatCount="indefinite" />
      </path>
      <circle cx="24" cy="30.5" r="2.7" fill="#0284c7">
        <animate attributeName="r" values="2.4;3.2;2.4" dur="2.2s" repeatCount="indefinite" />
      </circle>
    </svg>
  )
}

export function AnimatedRadiusPulseIcon({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={`shrink-0 ${className}`} aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#f3e8ff" className="dark:fill-purple-950/70" />
      <circle cx="24" cy="24" r="17" fill="#e9d5ff" fillOpacity="0.6" className="dark:fill-purple-900/40" />
      <path
        d="M11 25h5.5l2.8-7.5 4.2 14.5 3.6-10 2.5 3H37"
        fill="none"
        stroke="#7c3aed"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="60"
      >
        <animate attributeName="stroke-dashoffset" values="60;0;0" keyTimes="0;0.55;1" dur="2.6s" repeatCount="indefinite" />
      </path>
    </svg>
  )
}

/* ==================== 6 Animated KPI Stat Widgets ==================== */

export function CustomerKpiCardsRow({
  summary,
  analytics,
  activeStatusFilter,
  activeOnlineFilter,
  onQuickFilter,
}: {
  summary: CustomerSummaryCounts | null
  analytics: CustomerAnalyticsPayload | null
  activeStatusFilter: string
  activeOnlineFilter: string
  onQuickFilter: (patch: { status?: string; onlineStatus?: string }) => void
}) {
  const total = summary?.total ?? analytics?.totals?.total ?? 0
  const active = summary?.active ?? analytics?.totals?.active ?? 0
  const inactive = summary?.inactive ?? analytics?.totals?.inactive ?? 0
  const suspended = summary?.suspended ?? analytics?.totals?.suspended ?? 0
  const onlineCms = summary?.matchedCustomerOnline ?? summary?.online ?? 0
  const radiusSessions = summary?.activeConnections ?? 0
  const growthPct = analytics?.totals?.growthPct ?? 0

  const pct = (n: number) => (total > 0 ? Number(((n / total) * 100).toFixed(1)) : 0)
  const sparkPoints = useMemo(() => {
    const arr = (analytics?.growth || []).slice(-6).map((g) => g.total)
    if (arr.length < 2) return [1, 2, 2.2, 2.8, 3.1, 3.5]
    return arr
  }, [analytics?.growth])

  const sparkPaths = useMemo(() => {
    const min = Math.min(...sparkPoints)
    const max = Math.max(...sparkPoints)
    const span = Math.max(1, max - min)
    const pts = sparkPoints.map((v, i) => {
      const x = 2 + (i / (sparkPoints.length - 1)) * 68
      const y = 26 - ((v - min) / span) * 20
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    return {
      line: `M${pts.join(" L")}`,
      area: `M2,28 L${pts.join(" L")} L70,28 Z`,
    }
  }, [sparkPoints])

  const activePct = pct(active)
  const inactivePct = pct(inactive)
  const suspendedPct = pct(suspended)
  const onlinePct = pct(onlineCms)
  const radiusPct = pct(radiusSessions)

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {/* 1. Total Customers */}
      <button
        type="button"
        onClick={() => onQuickFilter({ status: "all", onlineStatus: "all" })}
        className={`group flex items-center justify-between gap-2 rounded-2xl border bg-white/95 p-3.5 text-left shadow-[0_8px_24px_-14px_rgba(79,46,229,0.2)] transition-all hover:-translate-y-0.5 hover:border-violet-300 dark:bg-slate-900/90 dark:border-slate-800 ${
          activeStatusFilter === "all" && activeOnlineFilter === "all"
            ? "border-violet-300 ring-2 ring-violet-500/15"
            : "border-violet-200/70"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <AnimatedUsersIcon className="h-10 w-10" />
          <div className="min-w-0">
            <div className="truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">Total Customers</div>
            <div className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {total.toLocaleString()}
            </div>
            <div className={`text-[10px] font-bold ${growthPct >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500"}`}>
              {growthPct >= 0 ? "↑" : "↓"} {growthPct >= 0 ? "+" : ""}{growthPct}%
            </div>
          </div>
        </div>
        <svg viewBox="0 0 72 30" className="h-8 w-16 shrink-0 overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="cmTotalSpark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <path d={sparkPaths.area} fill="url(#cmTotalSpark)" />
          <path d={sparkPaths.line} fill="none" stroke="#7c3aed" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* 2. Active Customers */}
      <button
        type="button"
        onClick={() => onQuickFilter({ status: activeStatusFilter === "active" ? "all" : "active" })}
        className={`group flex flex-col justify-between rounded-2xl border bg-white/95 p-3.5 text-left shadow-[0_8px_24px_-14px_rgba(16,185,129,0.2)] transition-all hover:-translate-y-0.5 hover:border-emerald-300 dark:bg-slate-900/90 dark:border-slate-800 ${
          activeStatusFilter === "active" ? "border-emerald-400 ring-2 ring-emerald-500/20" : "border-violet-200/70"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <AnimatedCheckIcon className="h-10 w-10" />
            <div className="min-w-0">
              <div className="truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">Active Customers</div>
              <div className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {active.toLocaleString()}
              </div>
            </div>
          </div>
          <span className="shrink-0 text-xs font-bold text-slate-700 dark:text-slate-300">{activePct}%</span>
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950/60">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-700"
            style={{ width: `${Math.min(100, Math.max(active > 0 ? 4 : 0, activePct))}%` }}
          />
        </div>
      </button>

      {/* 3. Inactive / Expired */}
      <button
        type="button"
        onClick={() => onQuickFilter({ status: activeStatusFilter === "inactive" ? "all" : "inactive" })}
        className={`group flex flex-col justify-between rounded-2xl border bg-white/95 p-3.5 text-left shadow-[0_8px_24px_-14px_rgba(245,158,11,0.2)] transition-all hover:-translate-y-0.5 hover:border-amber-300 dark:bg-slate-900/90 dark:border-slate-800 ${
          activeStatusFilter === "inactive" ? "border-amber-400 ring-2 ring-amber-500/20" : "border-violet-200/70"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <AnimatedHourglassIcon className="h-10 w-10" />
            <div className="min-w-0">
              <div className="truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">Inactive / Expired</div>
              <div className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {inactive.toLocaleString()}
              </div>
            </div>
          </div>
          <span className="shrink-0 text-xs font-bold text-slate-700 dark:text-slate-300">{inactivePct}%</span>
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-amber-100 dark:bg-amber-950/60">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400 transition-all duration-700"
            style={{ width: `${Math.min(100, Math.max(inactive > 0 ? 4 : 0, inactivePct))}%` }}
          />
        </div>
      </button>

      {/* 4. Suspended */}
      <button
        type="button"
        onClick={() => onQuickFilter({ status: activeStatusFilter === "suspended" ? "all" : "suspended" })}
        className={`group flex flex-col justify-between rounded-2xl border bg-white/95 p-3.5 text-left shadow-[0_8px_24px_-14px_rgba(244,63,94,0.2)] transition-all hover:-translate-y-0.5 hover:border-rose-300 dark:bg-slate-900/90 dark:border-slate-800 ${
          activeStatusFilter === "suspended" ? "border-rose-400 ring-2 ring-rose-500/20" : "border-violet-200/70"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <AnimatedPauseIcon className="h-10 w-10" />
            <div className="min-w-0">
              <div className="truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">Suspended</div>
              <div className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {suspended.toLocaleString()}
              </div>
            </div>
          </div>
          <span className="shrink-0 text-xs font-bold text-slate-700 dark:text-slate-300">{suspendedPct}%</span>
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-rose-100 dark:bg-rose-950/60">
          <div
            className="h-full rounded-full bg-gradient-to-r from-rose-500 to-pink-500 transition-all duration-700"
            style={{ width: `${Math.min(100, Math.max(suspended > 0 ? 4 : 0, suspendedPct))}%` }}
          />
        </div>
      </button>

      {/* 5. Online (CMS) */}
      <button
        type="button"
        onClick={() => onQuickFilter({ onlineStatus: activeOnlineFilter === "online" ? "all" : "online" })}
        className={`group flex flex-col justify-between rounded-2xl border bg-white/95 p-3.5 text-left shadow-[0_8px_24px_-14px_rgba(14,165,233,0.2)] transition-all hover:-translate-y-0.5 hover:border-sky-300 dark:bg-slate-900/90 dark:border-slate-800 ${
          activeOnlineFilter === "online" ? "border-sky-400 ring-2 ring-sky-500/20" : "border-violet-200/70"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <AnimatedWifiPulseIcon className="h-10 w-10" />
            <div className="min-w-0">
              <div className="truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">Online (CMS)</div>
              <div className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {onlineCms.toLocaleString()}
              </div>
            </div>
          </div>
          <span className="shrink-0 text-xs font-bold text-slate-700 dark:text-slate-300">{onlinePct}%</span>
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-sky-100 dark:bg-sky-950/60">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-all duration-700"
            style={{ width: `${Math.min(100, Math.max(onlineCms > 0 ? 4 : 0, onlinePct))}%` }}
          />
        </div>
      </button>

      {/* 6. RADIUS Sessions */}
      <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-white/95 p-3.5 shadow-[0_8px_24px_-14px_rgba(124,58,237,0.2)] transition-all hover:-translate-y-0.5 hover:border-violet-300 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <AnimatedRadiusPulseIcon className="h-10 w-10" />
            <div className="min-w-0">
              <div className="truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">RADIUS Sessions</div>
              <div className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {radiusSessions.toLocaleString()}
              </div>
            </div>
          </div>
          <span className="shrink-0 text-xs font-bold text-slate-700 dark:text-slate-300">{radiusPct}%</span>
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-violet-100 dark:bg-violet-950/60">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-600 to-indigo-500 transition-all duration-700"
            style={{ width: `${Math.min(100, Math.max(radiusSessions > 0 ? 4 : 0, radiusPct))}%` }}
          />
        </div>
      </div>
    </div>
  )
}

/* ==================== 3-Column Real-Data Animated Charts Row ==================== */

function formatCompactNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}K`
  return String(Math.round(n))
}

const DONUT_COLORS = ["#6d28d9", "#38bdf8", "#f59e0b", "#10b981", "#ec4899", "#94a3b8"]

export function CustomerAnalyticsChartsRow({
  analytics,
  loading = false,
  totalFallback = 0,
}: {
  analytics: CustomerAnalyticsPayload | null
  loading?: boolean
  totalFallback?: number
}) {
  const [growthRange, setGrowthRange] = useState<"1M" | "3M" | "6M" | "1Y">("6M")
  const [hoveredGrowthIdx, setHoveredGrowthIdx] = useState<number | null>(null)
  const growthChartBoxRef = useRef<HTMLDivElement>(null)
  const [growthChartWidth, setGrowthChartWidth] = useState<number>(620)
  const [distMode, setDistMode] = useState<"byPackageType" | "byPlan" | "byStatus" | "byBranch">("byPackageType")
  const [hoveredDonutIdx, setHoveredDonutIdx] = useState<number | null>(null)
  const [revRange, setRevRange] = useState<"6M" | "1Y" | "3M">("6M")
  const [hoveredRevIdx, setHoveredRevIdx] = useState<number | null>(null)

  useEffect(() => {
    const el = growthChartBoxRef.current
    if (!el) return
    const update = () => {
      const w = Math.round(el.clientWidth)
      if (w >= 260) setGrowthChartWidth(w)
    }
    update()
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(update)
      ro.observe(el)
      return () => ro.disconnect()
    }
    window.addEventListener("resize", update)
    return () => window.removeEventListener("resize", update)
  }, [])

  // 1. Customer Growth Trend data
  const growthSeries = useMemo(() => {
    const all = analytics?.growth || []
    const sliceLen = growthRange === "1M" ? 2 : growthRange === "3M" ? 3 : growthRange === "6M" ? 6 : 12
    return all.slice(-sliceLen)
  }, [analytics?.growth, growthRange])

  const maxGrowth = useMemo(() => {
    const peak = Math.max(10, ...growthSeries.map((d) => d.total))
    const step = peak >= 10000 ? 5000 : peak >= 1000 ? 500 : peak >= 100 ? 50 : 10
    return Math.ceil((peak * 1.15) / step) * step
  }, [growthSeries])

  // 2. Subscription Distribution data
  const distItems = useMemo(() => {
    const src = analytics?.distribution?.[distMode] || []
    if (src.length === 0 && distMode === "byPackageType" && (analytics?.distribution?.byPlan?.length || 0) > 0) {
      return analytics!.distribution!.byPlan
    }
    return src
  }, [analytics?.distribution, distMode])

  const donutTotal = useMemo(() => {
    const sum = distItems.reduce((s, d) => s + d.count, 0)
    return sum || analytics?.totals?.total || totalFallback || 0
  }, [distItems, analytics?.totals?.total, totalFallback])

  const donutSegments = useMemo(() => {
    const radius = 50
    const circumference = 2 * Math.PI * radius
    let offset = 0
    return distItems.map((item, idx) => {
      const frac = donutTotal > 0 ? item.count / donutTotal : 0
      const segLen = Math.max(0, frac * circumference)
      const seg = {
        ...item,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
        dasharray: `${segLen.toFixed(2)} ${(circumference - segLen).toFixed(2)}`,
        dashoffset: -offset,
      }
      offset += segLen
      return seg
    })
  }, [distItems, donutTotal])

  // 3. Revenue Overview data
  const revSeries = useMemo(() => {
    const all = analytics?.revenue || []
    const sliceLen = revRange === "3M" ? 3 : revRange === "6M" ? 6 : 12
    return all.slice(-sliceLen)
  }, [analytics?.revenue, revRange])

  const maxRev = useMemo(() => {
    const peak = Math.max(1000, ...revSeries.map((r) => Math.max(r.revenue, r.payments)))
    const mag = Math.pow(10, Math.floor(Math.log10(peak)))
    return Math.ceil((peak * 1.15) / (mag / 2)) * (mag / 2)
  }, [revSeries])

  // Responsive SVG coords for Growth chart (fills 100% of card width cleanly with zero distortion!)
  const gw = Math.max(360, growthChartWidth)
  const gh = 185
  const padL = 44
  const padR = 18
  const padT = 22
  const padB = 28
  const plotW = gw - padL - padR
  const plotH = gh - padT - padB
  const gx = (i: number) => padL + (i / Math.max(1, growthSeries.length - 1)) * plotW
  const gy = (val: number) => padT + plotH - (val / Math.max(1, maxGrowth)) * plotH

  const totalLine = growthSeries.map((d, i) => `${gx(i)},${gy(d.total)}`).join(" ")
  const activeLine = growthSeries.map((d, i) => `${gx(i)},${gy(d.active)}`).join(" ")
  const totalArea = growthSeries.length
    ? `${padL},${padT + plotH} ${totalLine} ${gx(growthSeries.length - 1)},${padT + plotH}`
    : ""

  const activeTooltipIdx =
    hoveredGrowthIdx !== null
      ? hoveredGrowthIdx
      : growthSeries.length > 0
        ? Math.floor(growthSeries.length / 2)
        : null

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* 1. Customer Growth Trend */}
      <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-white/95 p-4 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.18)] dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/12 text-violet-600 dark:text-violet-300">
              <TrendingUp className="h-4 w-4" />
            </span>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Customer Growth Trend</h3>
          </div>
          <div className="flex items-center gap-1 rounded-full bg-violet-50/90 p-0.5 dark:bg-slate-800">
            {(["1M", "3M", "6M", "1Y"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setGrowthRange(r)
                  setHoveredGrowthIdx(null)
                }}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-all ${
                  growthRange === r
                    ? "bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-end gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#6d28d9]" /> Total
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#c4b5fd]" /> Active
          </span>
        </div>

        <div ref={growthChartBoxRef} className="relative mt-1 w-full">
          {loading && growthSeries.length === 0 ? (
            <div className="h-[185px] animate-pulse rounded-xl bg-violet-50/60 dark:bg-slate-800/50" />
          ) : (
            <svg viewBox={`0 0 ${gw} ${gh}`} width="100%" height={gh} className="block h-[185px] w-full overflow-visible">
              <defs>
                <linearGradient id="cmGrowthFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[0, 0.333, 0.666, 1].map((t, idx) => {
                const y = padT + plotH * (1 - t)
                const val = maxGrowth * t
                return (
                  <g key={idx}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={gw - padR}
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeDasharray="3 3"
                    />
                    <text x={padL - 8} y={y + 3.5} textAnchor="end" className="fill-slate-400 text-[10px] font-medium">
                      {formatCompactNum(val)}
                    </text>
                  </g>
                )
              })}

              {totalArea && <polygon points={totalArea} fill="url(#cmGrowthFill)" />}

              {activeLine && (
                <polyline
                  points={activeLine}
                  fill="none"
                  stroke="#a78bfa"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {totalLine && (
                <polyline
                  points={totalLine}
                  fill="none"
                  stroke="#6d28d9"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {growthSeries.map((d, i) => {
                const cx = gx(i)
                const cy = gy(d.total)
                const isSelected = activeTooltipIdx === i
                return (
                  <g
                    key={d.month}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredGrowthIdx(i)}
                    onMouseLeave={() => setHoveredGrowthIdx(null)}
                  >
                    {isSelected && (
                      <line
                        x1={cx}
                        y1={padT}
                        x2={cx}
                        y2={padT + plotH}
                        stroke="#7c3aed"
                        strokeOpacity="0.25"
                        strokeDasharray="3 3"
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 5 : 3.5}
                      fill="#6d28d9"
                      stroke="#ffffff"
                      strokeWidth="2"
                      className="transition-all"
                    />
                    <circle cx={cx} cy={cy} r="14" fill="transparent" />
                    <text
                      x={cx}
                      y={gh - 6}
                      textAnchor="middle"
                      className="fill-slate-500 text-[10px] font-medium dark:fill-slate-400"
                    >
                      {growthSeries.length > 6 ? d.shortLabel : d.label}
                    </text>
                  </g>
                )
              })}

              {activeTooltipIdx !== null && growthSeries[activeTooltipIdx] && (() => {
                const pt = growthSeries[activeTooltipIdx]
                const rawX = gx(activeTooltipIdx)
                const boxW = 148
                const boxX = Math.max(padL, Math.min(gw - padR - boxW, rawX - boxW / 2))
                const boxY = Math.max(2, gy(pt.total) - 46)
                return (
                  <g className="pointer-events-none">
                    <rect
                      x={boxX}
                      y={boxY}
                      width={boxW}
                      height="36"
                      rx="9"
                      fill="#ffffff"
                      stroke="#ddd6fe"
                      strokeWidth="1.2"
                      className="dark:fill-slate-900 dark:stroke-slate-700"
                    />
                    <text x={boxX + 10} y={boxY + 14} className="fill-slate-500 text-[10px] font-semibold">
                      {pt.label}
                    </text>
                    <text x={boxX + 10} y={boxY + 28} className="fill-slate-900 text-[11px] font-extrabold dark:fill-white">
                      {pt.total.toLocaleString()} Customers
                    </text>
                  </g>
                )
              })()}
            </svg>
          )}
        </div>
      </div>

      {/* 2. Subscription Distribution (Animated Donut Chart) */}
      <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-white/95 p-4 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.18)] dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/12 text-violet-600 dark:text-violet-300">
              <Users className="h-4 w-4" />
            </span>
            <h3 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">Subscription Distribution</h3>
          </div>
          <Select value={distMode} onValueChange={(v) => setDistMode(v as any)}>
            <SelectTrigger className="h-7 w-[138px] rounded-lg border-violet-200/80 bg-white text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-900">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="byPackageType">By Package Type</SelectItem>
              <SelectItem value="byPlan">By Top Plans</SelectItem>
              <SelectItem value="byStatus">By Status</SelectItem>
              <SelectItem value="byBranch">By Branch</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="mt-3 flex flex-1 flex-col items-center justify-center gap-4 sm:flex-row">
          <div className="relative flex h-[156px] w-[156px] shrink-0 items-center justify-center">
            <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90">
              <circle
                cx="66"
                cy="66"
                r="50"
                fill="none"
                stroke="currentColor"
                strokeWidth="17"
                className="text-slate-100 dark:text-slate-800"
              />
              {donutSegments.map((seg, idx) => (
                <circle
                  key={`${seg.label}-${idx}`}
                  cx="66"
                  cy="66"
                  r="50"
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hoveredDonutIdx === idx ? 20 : 17}
                  strokeDasharray={seg.dasharray}
                  strokeDashoffset={seg.dashoffset}
                  className="cursor-pointer transition-all duration-500"
                  onMouseEnter={() => setHoveredDonutIdx(idx)}
                  onMouseLeave={() => setHoveredDonutIdx(null)}
                />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <div className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {hoveredDonutIdx !== null && donutSegments[hoveredDonutIdx]
                  ? donutSegments[hoveredDonutIdx].count.toLocaleString()
                  : donutTotal.toLocaleString()}
              </div>
              <div className="max-w-[78px] truncate text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                {hoveredDonutIdx !== null && donutSegments[hoveredDonutIdx]
                  ? donutSegments[hoveredDonutIdx].label
                  : "Total"}
              </div>
            </div>
          </div>

          <div className="w-full min-w-0 flex-1 space-y-2.5">
            {donutSegments.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <PieChartIcon className="h-4 w-4 text-violet-400" /> No distribution data
              </div>
            ) : (
              donutSegments.slice(0, 5).map((seg, idx) => (
                <div
                  key={`${seg.label}-${idx}`}
                  onMouseEnter={() => setHoveredDonutIdx(idx)}
                  onMouseLeave={() => setHoveredDonutIdx(null)}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1 transition-colors ${
                    hoveredDonutIdx === idx ? "bg-violet-50/80 dark:bg-slate-800/70" : ""
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: seg.color }} />
                    <span className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200" title={seg.label}>
                      {seg.label}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-extrabold text-slate-900 dark:text-white">
                    {seg.percent}%
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 3. Revenue Overview (Animated Grouped Bar Chart) */}
      <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-white/95 p-4 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.18)] dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/12 text-violet-600 dark:text-violet-300">
              <BarChart3 className="h-4 w-4" />
            </span>
            <h3 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">Revenue Overview</h3>
          </div>
          <Select value={revRange} onValueChange={(v) => setRevRange(v as any)}>
            <SelectTrigger className="h-7 w-[98px] rounded-lg border-violet-200/80 bg-white text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-900">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="6M">Last 6M</SelectItem>
              <SelectItem value="1Y">This Year</SelectItem>
              <SelectItem value="3M">Last 3M</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="mt-1.5 flex items-center justify-end gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#6d28d9]" /> Revenue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#c4b5fd]" /> Payments
          </span>
        </div>

        <div className="relative mt-2 flex h-[176px] flex-col justify-end">
          {hoveredRevIdx !== null && revSeries[hoveredRevIdx] && (
            <div className="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 rounded-xl border border-violet-200 bg-white/95 px-2.5 py-1.5 text-[10px] shadow-md dark:border-slate-700 dark:bg-slate-900">
              <div className="font-bold text-slate-900 dark:text-white">{revSeries[hoveredRevIdx].fullLabel}</div>
              <div className="font-mono text-violet-700 dark:text-violet-300">
                Rev: NPR {revSeries[hoveredRevIdx].revenue.toLocaleString()}
              </div>
              <div className="font-mono text-emerald-600 dark:text-emerald-400">
                Paid: NPR {revSeries[hoveredRevIdx].payments.toLocaleString()}
              </div>
            </div>
          )}

          <div className="flex h-[146px] items-end gap-2">
            {/* Y-axis ticks */}
            <div className="flex h-full flex-col justify-between pb-5 text-right text-[10px] font-medium text-slate-400">
              <span>{formatCompactNum(maxRev)}</span>
              <span>{formatCompactNum(maxRev / 2)}</span>
              <span>0</span>
            </div>

            {/* Grouped Bars */}
            <div className="relative flex flex-1 h-full items-end justify-between gap-1.5 border-b border-slate-200/80 pb-0.5 dark:border-slate-800">
              <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-slate-200/70 dark:border-slate-800" />
              <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200/70 dark:border-slate-800" />

              {revSeries.map((r, idx) => {
                const revH = Math.max(r.revenue > 0 ? 6 : 2, (r.revenue / maxRev) * 100)
                const payH = Math.max(r.payments > 0 ? 6 : 2, (r.payments / maxRev) * 100)
                return (
                  <div
                    key={r.month}
                    onMouseEnter={() => setHoveredRevIdx(idx)}
                    onMouseLeave={() => setHoveredRevIdx(null)}
                    className="group flex h-full flex-1 cursor-pointer flex-col items-center justify-end"
                  >
                    <div className="flex h-[122px] w-full items-end justify-center gap-0.5 px-0.5">
                      <div
                        className="w-2.5 sm:w-3 rounded-t-md bg-gradient-to-t from-[#5b3ff2] to-[#7c3aed] transition-all duration-700 group-hover:brightness-110"
                        style={{ height: `${revH}%` }}
                      />
                      <div
                        className="w-2.5 sm:w-3 rounded-t-md bg-gradient-to-t from-[#a78bfa] to-[#ddd6fe] transition-all duration-700 group-hover:brightness-105 dark:from-violet-500/60 dark:to-violet-400/70"
                        style={{ height: `${payH}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* X-axis month labels */}
          <div className="mt-1.5 flex items-center pl-8 justify-between gap-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
            {revSeries.map((r) => (
              <span key={r.month} className="flex-1 truncate text-center">
                {r.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
