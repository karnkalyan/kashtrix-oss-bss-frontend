"use client"

import type React from "react"

import { Card, CardContent } from "@/components/ui/card"
import { ArrowUpIcon, ArrowDownIcon, MinusIcon } from "lucide-react"

interface StatsDisplayProps {
  title: string
  value: string
  icon: React.ReactNode
  iconColor: string
  change?: {
    value: number
    type: "increase" | "decrease" | "neutral"
  }
  subtitle?: string
  forceDarkMode?: boolean
}

export function StatsDisplay({
  title,
  value,
  icon,
  iconColor,
  change,
  subtitle,
}: StatsDisplayProps) {
  const getChangeIcon = () => {
    switch (change?.type) {
      case "increase":
        return <ArrowUpIcon className="h-3 w-3 text-[var(--status-success)]" />
      case "decrease":
        return <ArrowDownIcon className="h-3 w-3 text-[var(--status-danger)]" />
      default:
        return <MinusIcon className="h-3 w-3 text-slate-400" />
    }
  }

  const getChangeColor = () => {
    switch (change?.type) {
      case "increase":
        return "text-[var(--status-success)]"
      case "decrease":
        return "text-[var(--status-danger)]"
      default:
        return "text-muted-foreground"
    }
  }

  return (
    <Card className="overflow-hidden rounded-2xl border-slate-200/80 bg-white/95 shadow-[0_6px_20px_-14px_rgba(79,46,229,0.18)] transition-all duration-200 hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900/90">
      <CardContent className="p-3.5 space-y-2.5">
        <div className="flex items-center gap-3">
          {/* Signature Customer-Management LEFT Pastel Radial Icon */}
          <div
            className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform duration-200 group-hover/card:scale-105"
            style={{
              backgroundColor: `${iconColor}22`,
              boxShadow: `0 0 0 4px ${iconColor}12`,
            }}
          >
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full shadow-sm"
              style={{ backgroundColor: iconColor }}
            >
              {icon}
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-muted-foreground truncate">{title}</p>
            <div className="flex items-baseline justify-between gap-2 mt-0.5">
              <p className="data-value text-xl font-bold tracking-tight tabular-nums text-foreground truncate">{value}</p>
              {change && (
                <span className={`inline-flex items-center text-[11px] font-semibold shrink-0 ${getChangeColor()}`}>
                  {getChangeIcon()}
                  <span className="ml-0.5">{change.value}%</span>
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-[10.5px] text-muted-foreground truncate mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>

        {/* Thin Colored Bottom Progress Accent */}
        <div className="h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: change ? `${Math.min(100, Math.max(12, Math.abs(change.value)))}%` : "100%",
              backgroundColor: iconColor,
            }}
          />
        </div>
      </CardContent>
    </Card>
  )
}
