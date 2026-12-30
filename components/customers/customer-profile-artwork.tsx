"use client"

import React, { useMemo, useState } from "react"
import Link from "next/link"
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  Power,
  RefreshCw,
  Thermometer,
  Wifi,
  Zap,
} from "lucide-react"
import { Button } from "@/components/ui/button"

/**
 * Subtle atmospheric lavender wave + distant telecom towers behind the top page header.
 */
export function HeaderBackdropTowersSvg({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1200 180"
      preserveAspectRatio="none"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kpHeaderBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f5f3ff" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#ede9fe" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#ddd6fe" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id="kpWaveGrad1" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.06" />
          <stop offset="50%" stopColor="#6366f1" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.18" />
        </linearGradient>
        <linearGradient id="kpWaveGrad2" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.04" />
          <stop offset="65%" stopColor="#7c3aed" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.16" />
        </linearGradient>
      </defs>

      <rect width="1200" height="180" fill="url(#kpHeaderBgGrad)" className="dark:opacity-10" />
      <path d="M0,125 Q260,55 560,115 T1200,88 L1200,180 L0,180 Z" fill="url(#kpWaveGrad1)" />
      <path d="M0,148 Q380,90 740,142 T1200,118 L1200,180 L0,180 Z" fill="url(#kpWaveGrad2)" />

      {/* Distant small telecom tower 1 */}
      <g transform="translate(815, 58)" stroke="#7c3aed" strokeOpacity="0.28" fill="none" strokeWidth="1.4">
        <line x1="20" y1="0" x2="20" y2="10" />
        <path d="M20,10 L11,76 M20,10 L29,76" />
        <path d="M14,32 L26,32 M13,48 L27,48 M12,64 L28,64" />
        <path d="M14,32 L27,48 M26,32 L13,48 M13,48 L28,64 M27,48 L12,64" strokeWidth="1" />
        <circle cx="20" cy="4" r="2.2" fill="#7c3aed" fillOpacity="0.35" stroke="none" />
        <path d="M13,4 A9,9 0 0 1 13,12 M27,4 A9,9 0 0 0 27,12" strokeWidth="1.2" />
      </g>

      {/* Distant medium telecom tower 2 */}
      <g transform="translate(898, 42)" stroke="#6d28d9" strokeOpacity="0.45" fill="none" strokeWidth="1.6">
        <line x1="22" y1="0" x2="22" y2="14" />
        <path d="M22,14 L10,96 M22,14 L34,96" />
        <path d="M15,36 L29,36 M13,56 L31,56 M11,76 L33,76" />
        <path d="M15,36 L31,56 M29,36 L13,56 M13,56 L33,76 M31,56 L11,76" strokeWidth="1.1" />
        <circle cx="22" cy="5" r="2.8" fill="#7c3aed" fillOpacity="0.55" stroke="none" />
        <path d="M13,1 A11,11 0 0 0 13,13 M31,1 A11,11 0 0 1 31,13" strokeWidth="1.3" />
        <path d="M8,-3 A17,17 0 0 0 8,17 M36,-3 A17,17 0 0 1 36,17" strokeWidth="1.1" strokeOpacity="0.32" />
      </g>
    </svg>
  )
}

/**
 * Detailed right-side Telecom Lattice Tower + Radio Signal Waves + Lavender Hills illustration.
 */
export function HeroTelecomTowerSvg({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 156"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kpTowerWash" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ede9fe" stopOpacity="0" />
          <stop offset="45%" stopColor="#ddd6fe" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#c4b5fd" stopOpacity="0.72" />
        </linearGradient>
        <linearGradient id="kpHillBack" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#6d28d9" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id="kpHillFront" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4c1d95" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#312e81" stopOpacity="0.62" />
        </linearGradient>
        <linearGradient id="kpTowerSteel" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#6d28d9" />
          <stop offset="55%" stopColor="#4f46e5" />
          <stop offset="100%" stopColor="#312e81" />
        </linearGradient>
        <radialGradient id="kpBeaconGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#a855f7" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#7c3aed" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#7c3aed" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="260" height="156" fill="url(#kpTowerWash)" />
      <path d="M55,156 Q135,96 205,112 Q238,118 260,104 L260,156 Z" fill="url(#kpHillBack)" />
      <path d="M115,156 Q180,122 260,132 L260,156 Z" fill="url(#kpHillFront)" />

      <g fill="#312e81" fillOpacity="0.52">
        <path d="M148,156 L154,136 L160,156 Z" />
        <path d="M160,156 L167,130 L174,156 Z" />
        <path d="M226,156 L234,126 L242,156 Z" />
        <path d="M238,156 L247,120 L256,156 Z" />
        <path d="M249,156 L256,134 L262,156 Z" />
      </g>

      <g transform="translate(88, 72)" stroke="#7c3aed" strokeOpacity="0.32" strokeWidth="1.2">
        <line x1="14" y1="0" x2="14" y2="8" />
        <path d="M14,8 L7,66 M14,8 L21,66" />
        <path d="M10,28 L18,28 M9,44 L19,44 M8,58 L20,58" />
        <path d="M10,28 L19,44 M18,28 L9,44" strokeWidth="0.9" />
      </g>

      <g transform="translate(152, 8)">
        <circle cx="44" cy="18" r="24" fill="url(#kpBeaconGlow)" />
        <g stroke="#7c3aed" strokeLinecap="round" fill="none">
          <path d="M33,10 A13,13 0 0 0 33,26" strokeWidth="2" strokeOpacity="0.85" />
          <path d="M26,4 A22,22 0 0 0 26,32" strokeWidth="1.8" strokeOpacity="0.55" />
          <path d="M19,-1 A31,31 0 0 0 19,37" strokeWidth="1.5" strokeOpacity="0.3" />
          <path d="M55,10 A13,13 0 0 1 55,26" strokeWidth="2" strokeOpacity="0.85" />
          <path d="M62,4 A22,22 0 0 1 62,32" strokeWidth="1.8" strokeOpacity="0.55" />
          <path d="M69,-1 A31,31 0 0 1 69,37" strokeWidth="1.5" strokeOpacity="0.3" />
        </g>

        <line x1="44" y1="6" x2="44" y2="28" stroke="url(#kpTowerSteel)" strokeWidth="2.8" strokeLinecap="round" />
        <rect x="37" y="18" width="4" height="11" rx="1.5" fill="#4f46e5" />
        <rect x="47" y="18" width="4" height="11" rx="1.5" fill="#4f46e5" />
        <circle cx="44" cy="16" r="3.6" fill="#7c3aed" stroke="#ffffff" strokeWidth="1.4" />

        <path d="M44,24 L25,146 M44,24 L63,146" stroke="url(#kpTowerSteel)" strokeWidth="2.6" strokeLinecap="round" />
        <line x1="44" y1="28" x2="44" y2="144" stroke="#4f46e5" strokeOpacity="0.45" strokeWidth="1.2" />
        <path
          d="M39,46 L49,46 M36,66 L52,66 M33,88 L55,88 M30,112 L58,112 M27,134 L61,134"
          stroke="url(#kpTowerSteel)"
          strokeWidth="1.8"
        />
        <path
          d="M39,46 L52,66 M49,46 L36,66 M36,66 L55,88 M52,66 L33,88 M33,88 L58,112 M55,88 L30,112 M30,112 L61,134 M58,112 L27,134"
          stroke="#4f46e5"
          strokeWidth="1.35"
          strokeOpacity="0.82"
        />
        <ellipse cx="32" cy="56" rx="4.5" ry="5.5" fill="#ede9fe" stroke="#5b21b6" strokeWidth="1.6" />
        <ellipse cx="56" cy="76" rx="4" ry="5" fill="#ede9fe" stroke="#5b21b6" strokeWidth="1.5" />
      </g>
    </svg>
  )
}

export function KpiGlowBadge({
  tone,
  children,
}: {
  tone: "purple" | "teal" | "sky" | "amber"
  children: React.ReactNode
}) {
  const styles: Record<typeof tone, string> = {
    purple: "bg-violet-500/12 text-violet-600 dark:text-violet-300 ring-violet-500/15",
    teal: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 ring-emerald-500/15",
    sky: "bg-sky-500/12 text-sky-600 dark:text-sky-300 ring-sky-500/15",
    amber: "bg-amber-500/15 text-amber-600 dark:text-amber-300 ring-amber-500/20",
  }
  return (
    <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ring-4 ${styles[tone]}`}>
      {children}
    </div>
  )
}

/**
 * Unified Kashtrix Next-Gen Tab Banner used across all Customer Profile tabs
 * (Billing, Devices, Usage, Realtime, Documents, Radius, NetTV, Accounting, Support, Notes, Audit, SMS).
 */
export function ProfileTabBanner({
  icon,
  tone = "purple",
  title,
  description,
  stats = [],
  actions,
}: {
  icon: React.ReactNode
  tone?: "purple" | "teal" | "sky" | "amber"
  title: string
  description: string
  stats?: Array<{ label: string; value: string; tone?: "default" | "emerald" | "rose" | "amber" | "violet" }>
  actions?: React.ReactNode
}) {
  const pillColor: Record<string, string> = {
    default: "bg-white/90 text-slate-800 border-violet-200/70 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700",
    emerald: "bg-emerald-500/12 text-emerald-700 border-emerald-500/25 dark:text-emerald-300",
    rose: "bg-rose-500/12 text-rose-700 border-rose-500/25 dark:text-rose-300",
    amber: "bg-amber-500/12 text-amber-700 border-amber-500/25 dark:text-amber-300",
    violet: "bg-violet-500/12 text-violet-700 border-violet-500/25 dark:text-violet-300",
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-violet-200/70 bg-gradient-to-r from-violet-50/80 via-white to-indigo-50/50 p-4 shadow-[0_8px_28px_-16px_rgba(79,46,229,0.18)] dark:border-slate-800 dark:from-violet-950/30 dark:via-slate-900 dark:to-slate-900 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-center gap-3.5 min-w-0">
        <KpiGlowBadge tone={tone}>{icon}</KpiGlowBadge>
        <div className="min-w-0">
          <h3 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">{title}</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 truncate">{description}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {stats.map((s) => (
          <div
            key={s.label}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${pillColor[s.tone || "default"]}`}
          >
            <span className="text-[10px] font-medium opacity-75">{s.label}:</span>
            <span className="font-mono font-bold">{s.value}</span>
          </div>
        ))}
        {actions}
      </div>
    </div>
  )
}

/**
 * Overview-matched Kashtrix Section Card: identical rounded-2xl violet-glow surface,
 * header icon + bold title + optional badge/action slot used across ALL Customer Profile tabs.
 */
export function ProfileSectionCard({
  icon,
  title,
  subtitle,
  badge,
  badgeTone = "violet",
  actions,
  className = "",
  bodyClassName = "",
  children,
}: {
  icon?: React.ReactNode
  title: string
  subtitle?: string
  badge?: string
  badgeTone?: "violet" | "emerald" | "rose" | "amber" | "sky" | "slate"
  actions?: React.ReactNode
  className?: string
  bodyClassName?: string
  children: React.ReactNode
}) {
  const badgeStyles: Record<string, string> = {
    violet: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
    emerald: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    rose: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
    amber: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
    sky: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
    slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  }

  return (
    <div
      className={`rounded-2xl border border-violet-200/70 bg-white/95 p-5 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90 ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-violet-100/80 pb-3 dark:border-slate-800">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon && (
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">{title}</h3>
              {badge && (
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badgeStyles[badgeTone]}`}>
                  {badge}
                </span>
              )}
            </div>
            {subtitle && <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className={bodyClassName}>{children}</div>
    </div>
  )
}

/**
 * Overview-matched KPI Tile with pastel glow icon, bold value, subtitle, and right-side sparkline/visual.
 */
export function ProfileKpiCard({
  icon,
  tone = "purple",
  label,
  value,
  valueClassName = "text-slate-900 dark:text-white",
  subtitle,
  sparkTone,
  sparkValues,
  rightSlot,
}: {
  icon: React.ReactNode
  tone?: "purple" | "teal" | "sky" | "amber"
  label: string
  value: React.ReactNode
  valueClassName?: string
  subtitle?: React.ReactNode
  sparkTone?: "rose" | "emerald" | "sky" | "violet"
  sparkValues?: number[]
  rightSlot?: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200/70 bg-white/95 px-4 py-3.5 shadow-[0_8px_28px_-16px_rgba(79,46,229,0.16)] transition-shadow hover:shadow-[0_12px_32px_-16px_rgba(79,46,229,0.24)] dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex min-w-0 items-center gap-3.5">
        <KpiGlowBadge tone={tone}>{icon}</KpiGlowBadge>
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</div>
          <div className={`truncate text-lg font-extrabold tracking-tight ${valueClassName}`}>{value}</div>
          {subtitle && <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</div>}
        </div>
      </div>
      {rightSlot ?? (sparkTone ? <KpiSparklineSvg tone={sparkTone} values={sparkValues} /> : null)}
    </div>
  )
}

/**
 * Overview-matched structured two-column detail row.
 */
export function ProfileDetailRow({
  label,
  value,
  mono = false,
  highlight = false,
  className = "",
}: {
  label: string
  value: React.ReactNode
  mono?: boolean
  highlight?: boolean
  className?: string
}) {
  return (
    <div
      className={`flex items-center justify-between gap-4 border-b border-dashed border-slate-100 py-2 text-[13px] last:border-0 dark:border-slate-800/80 ${className}`}
    >
      <span className="shrink-0 text-slate-500 dark:text-slate-400">{label}</span>
      <span
        className={`min-w-0 truncate text-right font-semibold ${
          highlight
            ? "text-violet-600 dark:text-violet-400"
            : "text-slate-900 dark:text-slate-100"
        } ${mono ? "font-mono text-xs" : ""}`}
      >
        {value}
      </span>
    </div>
  )
}

/**
 * Converts raw audit log JSON payloads (e.g. {"action":"Updated","resource":"Customer"} or {"id":36,"customerTypeId":1})
 * into crisp, human-readable summaries for Overview Recent Activity and the Audit Logs tab.
 */
export function formatAuditLogSummary(log: any): {
  title: string
  metaPairs: Array<{ key: string; value: string }>
} {
  const rawAction = String(log?.action || "Activity").replace(/_/g, " ").trim()
  const prettyAction = rawAction
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())

  let parsed: Record<string, any> | null = null
  const rawDetails = log?.details ?? log?.description
  if (rawDetails && typeof rawDetails === "object" && !Array.isArray(rawDetails)) {
    parsed = rawDetails
  } else if (typeof rawDetails === "string") {
    const trimmed = rawDetails.trim()
    if ((trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
      try {
        const obj = JSON.parse(trimmed)
        if (obj && typeof obj === "object" && !Array.isArray(obj)) parsed = obj
      } catch {
        // leave as plain text
      }
    } else if (trimmed.length > 0 && !trimmed.startsWith("{")) {
      return { title: trimmed, metaPairs: [] }
    }
  }

  const metaPairs: Array<{ key: string; value: string }> = []
  if (parsed) {
    const ignoreKeys = new Set(["password", "passwordHash", "token", "refreshToken"])
    for (const [k, v] of Object.entries(parsed)) {
      if (ignoreKeys.has(k) || v === null || v === undefined || v === "") continue
      const label = k
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
      const valStr = typeof v === "object" ? JSON.stringify(v) : String(v)
      if (valStr.length <= 120) {
        metaPairs.push({ key: label, value: valStr })
      }
    }

    if (typeof parsed.message === "string" && parsed.message.trim()) {
      return { title: parsed.message.trim(), metaPairs }
    }
    if (typeof parsed.summary === "string" && parsed.summary.trim()) {
      return { title: parsed.summary.trim(), metaPairs }
    }
    if (parsed.action && parsed.resource) {
      const target = parsed.field || parsed.packageName || parsed.status || ""
      return {
        title: `${String(parsed.action)} ${String(parsed.resource)}${target ? ` (${target})` : ""}`,
        metaPairs,
      }
    }
    const meaningfulKeys = Object.keys(parsed).filter((k) => !["id", "ispId", "method", "path", "url"].includes(k))
    if (meaningfulKeys.length > 0) {
      const fieldList = meaningfulKeys
        .slice(0, 3)
        .map((k) => k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " "))
        .join(", ")
      return {
        title: `${prettyAction}: ${fieldList}${meaningfulKeys.length > 3 ? ` +${meaningfulKeys.length - 3} more` : ""}`,
        metaPairs,
      }
    }
  }

  return { title: prettyAction || "Account activity recorded", metaPairs }
}

export function KpiSparklineSvg({
  tone = "rose",
  values,
}: {
  tone?: "rose" | "emerald" | "sky" | "violet"
  values?: number[]
}) {
  const palette = {
    rose: { stroke: "#ef4444", fill: "#fca5a5" },
    emerald: { stroke: "#10b981", fill: "#6ee7b7" },
    sky: { stroke: "#3b82f6", fill: "#93c5fd" },
    violet: { stroke: "#7c3aed", fill: "#c4b5fd" },
  }[tone]
  const gradId = `kpSpark_${tone}`

  const pathData = useMemo(() => {
    if (Array.isArray(values) && values.length >= 2) {
      const maxVal = Math.max(0.0001, ...values)
      const hasNonZero = values.some((v) => v > 0)
      const pts = values.map((v, i) => {
        const x = 2 + (i / (values.length - 1)) * 92
        const y = hasNonZero ? 34 - (v / maxVal) * 24 : 33
        return `${x.toFixed(1)},${y.toFixed(1)}`
      })
      return {
        line: `M${pts.join(" L")}`,
        area: `M2,38 L${pts.join(" L")} L94,38 Z`,
      }
    }
    return {
      line: "M2,31 C16,29 24,25 36,27 C48,29 56,19 68,21 C78,23 86,15 94,18",
      area: "M2,31 C16,29 24,25 36,27 C48,29 56,19 68,21 C78,23 86,15 94,18 L94,38 L2,38 Z",
    }
  }, [values])

  return (
    <svg viewBox="0 0 96 38" className="h-9 w-24 shrink-0 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.fill} stopOpacity="0.48" />
          <stop offset="100%" stopColor={palette.fill} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={pathData.area} fill={`url(#${gradId})`} />
      <path d={pathData.line} fill="none" stroke={palette.stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function OpticalSignalBarsSvg({ rxPower }: { rxPower: number | null | undefined }) {
  const num = rxPower !== null && rxPower !== undefined && Number.isFinite(Number(rxPower)) ? Number(rxPower) : null
  const level = num === null ? 0 : num >= -20 ? 4 : num >= -24 ? 3 : num >= -27 ? 2 : 1
  const activeColor =
    level >= 3 ? "#10b981" : level === 2 ? "#f59e0b" : level === 1 ? "#ef4444" : "#94a3b8"

  return (
    <svg viewBox="0 0 42 32" className="h-8 w-10 shrink-0" aria-hidden="true">
      {[
        { x: 3, y: 20, h: 10 },
        { x: 13, y: 15, h: 15 },
        { x: 23, y: 10, h: 20 },
        { x: 33, y: 4, h: 26 },
      ].map((bar, idx) => (
        <rect
          key={idx}
          x={bar.x}
          y={bar.y}
          width="6"
          height={bar.h}
          rx="3"
          fill={idx < level ? activeColor : "#cbd5e1"}
          opacity={idx < level ? (idx === 3 ? 0.88 : 1) : 0.45}
        />
      ))}
    </svg>
  )
}

export function OltChassisIconSvg({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 56" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id="kpOltGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="48" height="48" rx="14" fill="#ede9fe" className="dark:fill-violet-950/60" />
      <rect x="11" y="16" width="34" height="24" rx="5" fill="url(#kpOltGrad)" />
      <rect x="15" y="21" width="12" height="4" rx="2" fill="#ffffff" fillOpacity="0.9" />
      <circle cx="33" cy="23" r="1.8" fill="#a7f3d0" />
      <circle cx="39" cy="23" r="1.8" fill="#fde68a" />
      <rect x="15" y="29" width="26" height="5" rx="2.5" fill="#1e1b4b" fillOpacity="0.35" />
      {[18, 23, 28, 33, 38].map((cx) => (
        <circle key={cx} cx={cx} cy="31.5" r="1.4" fill="#e0e7ff" />
      ))}
    </svg>
  )
}

export function RadiusTrendGraphicSvg({ online }: { online: boolean }) {
  return (
    <svg viewBox="0 0 112 76" fill="none" className="h-[76px] w-[112px] shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="kpRadBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f5f3ff" />
          <stop offset="100%" stopColor="#e0e7ff" />
        </linearGradient>
        <linearGradient id="kpRadBadge" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={online ? "#10b981" : "#6366f1"} />
          <stop offset="100%" stopColor={online ? "#059669" : "#7c3aed"} />
        </linearGradient>
      </defs>
      <rect width="112" height="76" rx="14" fill="url(#kpRadBg)" className="dark:opacity-20" />
      <path
        d="M8,60 Q28,36 48,46 T104,24 L104,68 L8,68 Z"
        fill={online ? "#10b981" : "#8b5cf6"}
        fillOpacity="0.16"
      />
      <rect x="64" y="24" width="36" height="32" rx="8" fill="url(#kpRadBadge)" />
      <path
        d="M72,44 L79,37 L84,41 L92,32"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function FiberOpticPlatformBanner({
  ispName,
  onLearnMore,
}: {
  ispName?: string
  onLearnMore?: () => void
}) {
  return (
    <div className="relative flex min-h-[148px] flex-col justify-between overflow-hidden rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-[#0f172a] via-[#1e1b4b] to-[#312e81] p-5 text-white shadow-md">
      <svg
        viewBox="0 0 360 180"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full select-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="kpFiber1" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#e0f2fe" stopOpacity="1" />
          </linearGradient>
          <linearGradient id="kpFiber2" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.05" />
            <stop offset="55%" stopColor="#818cf8" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#c4b5fd" stopOpacity="1" />
          </linearGradient>
          <radialGradient id="kpFiberGlow" cx="85%" cy="22%" r="48%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.55" />
            <stop offset="55%" stopColor="#6366f1" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="360" height="180" fill="url(#kpFiberGlow)" />
        <g fill="none" strokeLinecap="round">
          <path d="M90,180 C175,145 245,92 355,14" stroke="url(#kpFiber1)" strokeWidth="2.4" />
          <path d="M120,180 C198,142 260,96 360,34" stroke="url(#kpFiber2)" strokeWidth="1.9" />
          <path d="M150,180 C222,148 282,110 360,58" stroke="url(#kpFiber1)" strokeWidth="1.5" opacity="0.8" />
          <path d="M70,180 C162,130 232,74 340,0" stroke="url(#kpFiber2)" strokeWidth="1.4" opacity="0.7" />
          <path d="M185,180 C248,150 296,120 360,82" stroke="url(#kpFiber1)" strokeWidth="1.2" opacity="0.65" />
        </g>
        <circle cx="332" cy="28" r="3" fill="#ffffff" />
        <circle cx="346" cy="44" r="2.2" fill="#7dd3fc" />
        <circle cx="310" cy="48" r="2" fill="#c4b5fd" />
        <circle cx="290" cy="76" r="1.8" fill="#38bdf8" />
      </svg>

      <div className="relative z-10 max-w-[230px]">
        <div className="text-lg font-extrabold tracking-tight text-white">
          {ispName || "Kashtrix"}
        </div>
        <div className="mt-0.5 text-sm font-semibold text-indigo-100">
          Next Generation ISP Platform
        </div>
        <div className="mt-2 flex items-center gap-2 text-[11px] font-medium text-indigo-200/85">
          <span>Fast</span>
          <span>•</span>
          <span>Reliable</span>
          <span>•</span>
          <span>Secure</span>
        </div>
      </div>

      <div className="relative z-10 mt-4 flex justify-end">
        {onLearnMore ? (
          <Button
            type="button"
            size="sm"
            onClick={onLearnMore}
            className="h-8 rounded-lg bg-white text-xs font-semibold text-slate-900 shadow-sm hover:bg-indigo-50"
          >
            Fiber Topology <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
          </Button>
        ) : (
          <Link href="/fiber/map">
            <Button
              type="button"
              size="sm"
              className="h-8 rounded-lg bg-white text-xs font-semibold text-slate-900 shadow-sm hover:bg-indigo-50"
            >
              Learn More <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </Link>
        )}
      </div>
    </div>
  )
}

interface ActivityTimelineEntry {
  id: string
  timestamp: string
  title: string
  tone: "rose" | "blue" | "emerald" | "violet"
}

export interface LiveOltOpticalSnapshot {
  found?: boolean
  oltRxPower?: string | number | null
  ontRxPower?: string | number | null
  txPower?: string | number | null
  temperature?: string | null
  voltage?: string | null
  current?: string | null
  distance?: string | null
  fsp?: string | null
  ontId?: string | number | null
  oltName?: string | null
  lastSync?: string | null
}

function parseOpticalNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null
  if (typeof val === "number") return Number.isFinite(val) ? val : null
  const m = String(val).match(/-?\d+(?:\.\d+)?/)
  if (!m) return null
  const n = parseFloat(m[0])
  return Number.isFinite(n) ? n : null
}

function formatBytesShort(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B"
  const units = ["B", "KB", "MB", "GB", "TB"]
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx >= 3 ? 2 : 1)} ${units[idx]}`
}

/**
 * 100% REAL-DATA 3-column Analytics & Activity row (ZERO hardcoded/synthetic values!):
 *   1) Traffic Analytics — aggregated directly from real RADIUS accounting sessions (/services/radius/act/:username)
 *   2) Optical Signal Telemetry — real ONT Rx, OLT Rx, TX Power, Temp, Voltage, Distance from synced ACS/OLT records
 *   3) Recent Activity — real audit logs + orders + subscriptions timeline
 */
export function CustomerProfileAnalyticsRow({
  rxPower,
  txPower,
  oltPowerData,
  radiusSessions = [],
  loadingTraffic = false,
  auditLogs = [],
  orders = [],
  subscriptions = [],
  customerStatus,
  customerCreatedAt,
  formatDate,
  formatPrice,
  onViewAllActivity,
  onViewUsageTab,
}: {
  rxPower: number | null | undefined
  txPower?: number | null | undefined
  oltPowerData?: LiveOltOpticalSnapshot | null
  radiusSessions?: Array<{
    acctstarttime?: string | null
    acctupdatetime?: string | null
    acctstoptime?: string | null
    acctinputoctets?: number | string | null
    acctoutputoctets?: number | string | null
  }>
  loadingTraffic?: boolean
  auditLogs?: any[]
  orders?: any[]
  subscriptions?: any[]
  customerStatus?: string
  customerCreatedAt?: string
  formatDate: (d: string) => string
  formatPrice: (n: number) => string
  onViewAllActivity: () => void
  onViewUsageTab?: () => void
}) {
  const [trafficRange, setTrafficRange] = useState<"1D" | "7D" | "30D" | "90D">("7D")
  const [hoveredTrafficIdx, setHoveredTrafficIdx] = useState<number | null>(null)

  // Aggregate 100% REAL RADIUS session download/upload buckets
  const { trafficPoints, totalWindowDlBytes, totalWindowUlBytes, unitLabel, maxTrafficVal } = useMemo(() => {
    const now = Date.now()
    const bucketDefs: Array<{ label: string; startMs: number; endMs: number; dlBytes: number; ulBytes: number }> = []

    if (trafficRange === "1D") {
      // 8 buckets of 3 hours = 24 hours
      const step = 3 * 3600 * 1000
      for (let i = 7; i >= 0; i -= 1) {
        const endMs = now - i * step
        const startMs = endMs - step
        const d = new Date(endMs)
        bucketDefs.push({
          label: `${String(d.getHours()).padStart(2, "0")}:00`,
          startMs,
          endMs,
          dlBytes: 0,
          ulBytes: 0,
        })
      }
    } else if (trafficRange === "7D") {
      const dayMs = 86400 * 1000
      const todayEnd = new Date()
      todayEnd.setHours(23, 59, 59, 999)
      for (let i = 6; i >= 0; i -= 1) {
        const endMs = todayEnd.getTime() - i * dayMs
        const startMs = endMs - dayMs + 1
        const d = new Date(startMs)
        bucketDefs.push({
          label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          startMs,
          endMs,
          dlBytes: 0,
          ulBytes: 0,
        })
      }
    } else if (trafficRange === "30D") {
      // 6 buckets of 5 days
      const step = 5 * 86400 * 1000
      for (let i = 5; i >= 0; i -= 1) {
        const endMs = now - i * step
        const startMs = endMs - step
        const d = new Date(endMs)
        bucketDefs.push({
          label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          startMs,
          endMs,
          dlBytes: 0,
          ulBytes: 0,
        })
      }
    } else {
      // 90D: 6 buckets of 15 days
      const step = 15 * 86400 * 1000
      for (let i = 5; i >= 0; i -= 1) {
        const endMs = now - i * step
        const startMs = endMs - step
        const d = new Date(endMs)
        bucketDefs.push({
          label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          startMs,
          endMs,
          dlBytes: 0,
          ulBytes: 0,
        })
      }
    }

    let sumDl = 0
    let sumUl = 0
    for (const s of radiusSessions || []) {
      const tsStr = s.acctstoptime || s.acctupdatetime || s.acctstarttime
      if (!tsStr) continue
      const ts = new Date(tsStr).getTime()
      if (!Number.isFinite(ts)) continue
      const dl = Math.max(0, Number(s.acctoutputoctets || 0))
      const ul = Math.max(0, Number(s.acctinputoctets || 0))
      for (const b of bucketDefs) {
        if (ts >= b.startMs && ts <= b.endMs) {
          b.dlBytes += dl
          b.ulBytes += ul
          sumDl += dl
          sumUl += ul
          break
        }
      }
    }

    const peakBytes = Math.max(0, ...bucketDefs.map((b) => Math.max(b.dlBytes, b.ulBytes)))
    const useMb = peakBytes > 0 && peakBytes < 1024 * 1024 * 1024
    const divisor = useMb ? 1024 * 1024 : 1024 * 1024 * 1024
    const unit = useMb ? "MB" : "GB"

    const pts = bucketDefs.map((b) => ({
      label: b.label,
      download: Number((b.dlBytes / divisor).toFixed(2)),
      upload: Number((b.ulBytes / divisor).toFixed(2)),
      dlBytes: b.dlBytes,
      ulBytes: b.ulBytes,
    }))

    const rawPeak = Math.max(0, ...pts.map((p) => Math.max(p.download, p.upload)))
    const ceiling = rawPeak <= 0 ? 10 : rawPeak < 5 ? Math.ceil(rawPeak) : Math.ceil((rawPeak * 1.15) / 5) * 5

    return {
      trafficPoints: pts,
      totalWindowDlBytes: sumDl,
      totalWindowUlBytes: sumUl,
      unitLabel: unit,
      maxTrafficVal: ceiling,
    }
  }, [radiusSessions, trafficRange])

  const hasAnyTraffic = totalWindowDlBytes > 0 || totalWindowUlBytes > 0

  // 100% REAL Optical Readings (no fake offsets!)
  const realOntRx = parseOpticalNumber(rxPower) ?? parseOpticalNumber(oltPowerData?.ontRxPower)
  const realOltRx = parseOpticalNumber(oltPowerData?.oltRxPower)
  const realTx = parseOpticalNumber(txPower) ?? parseOpticalNumber(oltPowerData?.txPower)

  const opticalBars = useMemo(() => {
    const rows: Array<{ label: string; value: number | null; unit: string; min: number; max: number; goodMin: number; warnMin: number }> = [
      { label: "ONT RX Power", value: realOntRx, unit: "dBm", min: -32, max: -5, goodMin: -24, warnMin: -27 },
      { label: "OLT RX Power", value: realOltRx, unit: "dBm", min: -32, max: -5, goodMin: -24, warnMin: -27 },
      { label: "ONT TX Power", value: realTx, unit: "dBm", min: -2, max: 7, goodMin: 0.5, warnMin: -0.5 },
    ]
    return rows
  }, [realOntRx, realOltRx, realTx])

  // Real Recent Activity merged chronologically from auditLogs, orders, and subscriptions
  const recentActivity = useMemo<ActivityTimelineEntry[]>(() => {
    const items: Array<ActivityTimelineEntry & { sortTs: number }> = []

    for (const log of (auditLogs || []).slice(0, 8)) {
      const rawAction = String(log.action || "Activity").replace(/_/g, " ")
      const summary = formatAuditLogSummary(log)
      const tone: ActivityTimelineEntry["tone"] = /delete|suspend|inactive|disconnect|fail/i.test(rawAction)
        ? "rose"
        : /pay|paid|invoice|active|renew/i.test(rawAction)
          ? "emerald"
          : /package|update|sync|change|edit/i.test(rawAction)
            ? "blue"
            : "violet"
      const ts = log.timestamp || log.createdAt || new Date().toISOString()
      items.push({
        id: `audit-${log.id}`,
        timestamp: formatDate(ts),
        title: summary.title,
        tone,
        sortTs: new Date(ts).getTime() || 0,
      })
    }

    for (const order of (orders || []).slice(0, 4)) {
      const ts = order.orderDate || order.createdAt
      if (!ts) continue
      items.push({
        id: `order-${order.id}`,
        timestamp: formatDate(ts),
        title: order.isPaid
          ? `Payment received (${formatPrice(Number(order.totalAmount || 0))})`
          : `Order #${order.invoiceId || order.id} (${formatPrice(Number(order.totalAmount || 0))})`,
        tone: order.isPaid ? "emerald" : "blue",
        sortTs: new Date(ts).getTime() || 0,
      })
    }

    for (const sub of (subscriptions || []).slice(0, 3)) {
      const ts = sub.planStart || sub.createdAt
      if (!ts) continue
      items.push({
        id: `sub-${sub.id}`,
        timestamp: formatDate(ts),
        title: sub.isPaused
          ? "Subscription paused"
          : sub.packagePrice?.packageName
            ? `Package: ${sub.packagePrice.packageName}`
            : "Subscription provisioned",
        tone: sub.isPaused ? "rose" : "violet",
        sortTs: new Date(ts).getTime() || 0,
      })
    }

    if (items.length === 0 && customerCreatedAt) {
      items.push({
        id: "created",
        timestamp: formatDate(customerCreatedAt),
        title: `Account created (${String(customerStatus || "active").toUpperCase()})`,
        tone: String(customerStatus || "").toLowerCase() === "active" ? "emerald" : "rose",
        sortTs: new Date(customerCreatedAt).getTime() || 0,
      })
    }

    return items
      .sort((a, b) => b.sortTs - a.sortTs)
      .slice(0, 4)
      .map(({ sortTs: _s, ...rest }) => rest)
  }, [auditLogs, orders, subscriptions, customerCreatedAt, customerStatus, formatDate, formatPrice])

  // SVG coordinate helpers for Traffic chart
  const tw = 420
  const th = 152
  const padL = 42
  const padR = 14
  const padT = 14
  const padB = 26
  const plotW = tw - padL - padR
  const plotH = th - padT - padB
  const tx = (i: number) => padL + (i / Math.max(1, trafficPoints.length - 1)) * plotW
  const ty = (val: number) => padT + plotH - (val / maxTrafficVal) * plotH
  const dlPolyline = trafficPoints.map((p, i) => `${tx(i)},${ty(p.download)}`).join(" ")
  const ulPolyline = trafficPoints.map((p, i) => `${tx(i)},${ty(p.upload)}`).join(" ")
  const dlArea = `${padL},${padT + plotH} ${dlPolyline} ${tx(trafficPoints.length - 1)},${padT + plotH}`
  const ulArea = `${padL},${padT + plotH} ${ulPolyline} ${tx(trafficPoints.length - 1)},${padT + plotH}`

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* 1. Traffic Analytics — 100% Real RADIUS Accounting Data */}
      <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-white/95 p-4 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Traffic Analytics</h3>
            <span className="rounded-full bg-violet-100/80 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
              RADIUS Live
            </span>
          </div>
          <div className="flex items-center gap-1 rounded-full bg-slate-100 p-0.5 dark:bg-slate-800">
            {(["1D", "7D", "30D", "90D"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setTrafficRange(r)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-all ${
                  trafficRange === r
                    ? "bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-600 dark:text-slate-400">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {loadingTraffic
              ? "Loading RADIUS sessions..."
              : hasAnyTraffic
                ? `DL ${formatBytesShort(totalWindowDlBytes)} · UL ${formatBytesShort(totalWindowUlBytes)}`
                : "No RADIUS usage recorded in this window"}
          </span>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-blue-500" /> Download
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-pink-500" /> Upload
            </span>
          </div>
        </div>

        <div className="relative mt-1 w-full">
          <svg viewBox={`0 0 ${tw} ${th}`} className="h-[168px] w-full overflow-visible">
            <defs>
              <linearGradient id="kpDlFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
              </linearGradient>
              <linearGradient id="kpUlFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ec4899" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#ec4899" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {[0, maxTrafficVal / 3, (maxTrafficVal * 2) / 3, maxTrafficVal].map((tick, idx) => {
              const yPos = ty(tick)
              return (
                <g key={idx}>
                  <line
                    x1={padL}
                    y1={yPos}
                    x2={tw - padR}
                    y2={yPos}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                    strokeDasharray="3 3"
                  />
                  <text x={padL - 6} y={yPos + 3} textAnchor="end" className="fill-slate-400 text-[9px] font-medium">
                    {tick % 1 === 0 ? tick : tick.toFixed(1)} {unitLabel}
                  </text>
                </g>
              )
            })}

            <polygon points={dlArea} fill="url(#kpDlFill)" />
            <polygon points={ulArea} fill="url(#kpUlFill)" />
            <polyline points={dlPolyline} fill="none" stroke="#3b82f6" strokeWidth="2.3" strokeLinejoin="round" />
            <polyline points={ulPolyline} fill="none" stroke="#ec4899" strokeWidth="2.1" strokeLinejoin="round" />

            {trafficPoints.map((p, i) => (
              <g
                key={p.label + i}
                onMouseEnter={() => setHoveredTrafficIdx(i)}
                onMouseLeave={() => setHoveredTrafficIdx(null)}
                className="cursor-pointer"
              >
                <circle cx={tx(i)} cy={ty(p.download)} r={hoveredTrafficIdx === i ? 4.5 : 3} fill="#3b82f6" stroke="#fff" strokeWidth="1.5" />
                <circle cx={tx(i)} cy={ty(p.upload)} r={hoveredTrafficIdx === i ? 4.5 : 3} fill="#ec4899" stroke="#fff" strokeWidth="1.5" />
                <text x={tx(i)} y={th - 6} textAnchor="middle" className="fill-slate-400 text-[9px] font-medium">
                  {p.label}
                </text>
              </g>
            ))}
          </svg>
          {hoveredTrafficIdx !== null && trafficPoints[hoveredTrafficIdx] && (
            <div className="pointer-events-none absolute right-2 top-1 rounded-lg border bg-white/95 px-2.5 py-1 text-[11px] shadow-md dark:border-slate-700 dark:bg-slate-900/95">
              <div className="font-semibold text-slate-900 dark:text-white">{trafficPoints[hoveredTrafficIdx].label}</div>
              <div className="text-blue-600 dark:text-blue-400">DL: {formatBytesShort(trafficPoints[hoveredTrafficIdx].dlBytes)}</div>
              <div className="text-pink-600 dark:text-pink-400">UL: {formatBytesShort(trafficPoints[hoveredTrafficIdx].ulBytes)}</div>
            </div>
          )}
        </div>
        {onViewUsageTab && (
          <div className="mt-1 flex justify-end">
            <button
              type="button"
              onClick={onViewUsageTab}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-600 hover:text-violet-700 dark:text-violet-400"
            >
              Full Usage History <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {/* 2. Optical Signal Telemetry — 100% Real Synced OLT/ACS Power Readings */}
      <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-white/95 p-4 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300">
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
                <rect x="2" y="10" width="2.5" height="4" rx="1" />
                <rect x="6.5" y="7" width="2.5" height="7" rx="1" />
                <rect x="11" y="3" width="2.5" height="11" rx="1" />
              </svg>
            </span>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Optical Signal Telemetry</h3>
          </div>
          <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
            {oltPowerData?.oltName || (realOntRx !== null ? "Live Reading" : "No Sync")}
          </span>
        </div>

        <div className="mt-3 space-y-3">
          {opticalBars.map((bar) => {
            const pct =
              bar.value !== null
                ? Math.max(4, Math.min(100, ((bar.value - bar.min) / (bar.max - bar.min)) * 100))
                : 0
            const toneColor =
              bar.value === null
                ? "bg-slate-300 dark:bg-slate-700"
                : bar.value >= bar.goodMin
                  ? "bg-gradient-to-r from-emerald-500 to-teal-500"
                  : bar.value >= bar.warnMin
                    ? "bg-gradient-to-r from-amber-500 to-orange-500"
                    : "bg-gradient-to-r from-rose-500 to-red-600"
            const statusText =
              bar.value === null
                ? "N/A"
                : bar.value >= bar.goodMin
                  ? "Good"
                  : bar.value >= bar.warnMin
                    ? "Warning"
                    : "Critical"

            return (
              <div key={bar.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-400">{bar.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {bar.value !== null ? `${bar.value.toFixed(2)} ${bar.unit}` : "N/A"}
                    </span>
                    <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                      statusText === "Good"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : statusText === "Warning"
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : statusText === "Critical"
                            ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                            : "bg-slate-100 text-slate-500 dark:bg-slate-800"
                    }`}>
                      {statusText}
                    </span>
                  </div>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className={`h-full rounded-full transition-all duration-500 ${toneColor}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            )
          })}
        </div>

        {/* Real ONT Physical Diagnostics Strip (Temperature, Voltage, Current, Distance, Last Sync) */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-violet-100/80 bg-violet-50/40 p-2.5 text-[11px] dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex items-center gap-1.5">
            <Thermometer className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <span className="text-slate-500">Temp:</span>
            <strong className="font-mono text-slate-900 dark:text-white">{oltPowerData?.temperature || "N/A"}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 text-violet-500 shrink-0" />
            <span className="text-slate-500">Voltage:</span>
            <strong className="font-mono text-slate-900 dark:text-white">{oltPowerData?.voltage || "N/A"}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <span className="text-slate-500">Distance:</span>
            <strong className="font-mono text-slate-900 dark:text-white">{oltPowerData?.distance || "N/A"}</strong>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <Clock className="h-3.5 w-3.5 text-blue-500 shrink-0" />
            <span className="text-slate-500">Port:</span>
            <strong className="font-mono text-slate-900 dark:text-white truncate">
              {oltPowerData?.fsp ? `${oltPowerData.fsp}${oltPowerData.ontId !== null && oltPowerData.ontId !== undefined ? `:${oltPowerData.ontId}` : ""}` : "N/A"}
            </strong>
          </div>
          {oltPowerData?.lastSync && (
            <div className="col-span-2 border-t border-violet-200/50 pt-1 text-[10px] text-slate-500 dark:border-slate-700">
              Last Optical Sync: <span className="font-mono font-medium text-slate-700 dark:text-slate-300">{formatDate(oltPowerData.lastSync)}</span>
            </div>
          )}
        </div>
      </div>

      {/* 3. Recent Activity — Real Audit Logs + Orders + Subscriptions */}
      <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-white/95 p-4 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Recent Activity</h3>
          </div>
          <button
            type="button"
            onClick={onViewAllActivity}
            className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-700 dark:text-violet-400"
          >
            View All <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="relative mt-3 space-y-3.5 pl-4 before:absolute before:bottom-3 before:left-[5px] before:top-3 before:w-[1.5px] before:bg-slate-200 dark:before:bg-slate-700">
          {recentActivity.map((item) => {
            const dotClass =
              item.tone === "rose"
                ? "bg-rose-500"
                : item.tone === "emerald"
                  ? "bg-emerald-500"
                  : item.tone === "blue"
                    ? "bg-blue-500"
                    : "bg-violet-500"
            const iconBg =
              item.tone === "rose"
                ? "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300"
                : item.tone === "emerald"
                  ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : item.tone === "blue"
                    ? "bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300"
                    : "bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300"
            const Icon =
              item.tone === "rose"
                ? Power
                : item.tone === "emerald"
                  ? CheckCircle2
                  : item.tone === "blue"
                    ? RefreshCw
                    : Wifi

            return (
              <div key={item.id} className="relative flex items-start gap-2.5">
                <span className={`absolute -left-4 top-2.5 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${dotClass}`} />
                <div className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${iconBg}`}>
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-medium text-slate-400">{item.timestamp}</div>
                  <div className="line-clamp-2 text-xs font-semibold leading-snug text-slate-800 dark:text-slate-200">
                    {item.title}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
