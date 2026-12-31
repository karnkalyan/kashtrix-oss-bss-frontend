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
    <Card className="overflow-hidden rounded-2xl border-violet-200/70 bg-white/95 shadow-[0_8px_24px_-14px_rgba(79,46,229,0.18)] transition-all duration-200 hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900/90">
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground truncate">{title}</p>
            <p className="data-value mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-foreground">{value}</p>

            {(change || subtitle) && (
              <div className="flex items-center mt-1.5">
                {change && (
                  <div className="flex items-center">
                    {getChangeIcon()}
                    <span className={`text-xs font-semibold ml-1 ${getChangeColor()}`}>{change.value}%</span>
                  </div>
                )}

                {subtitle && (
                  <span
                    className={`text-[11px] text-muted-foreground truncate ${change ? "ml-2" : ""}`}
                  >
                    {subtitle}
                  </span>
                )}
              </div>
            )}
          </div>

          <div
            className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full shadow-sm transition-transform duration-200 group-hover/card:scale-105"
            style={{
              backgroundColor: `${iconColor}20`,
              boxShadow: `0 0 0 5px ${iconColor}12`,
            }}
          >
            <div
              className="flex h-9 w-9 items-center justify-center rounded-full shadow-sm"
              style={{ backgroundColor: iconColor }}
            >
              {icon}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
