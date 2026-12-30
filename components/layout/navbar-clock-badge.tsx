"use client"

import { useEffect, useState } from "react"
import { Calendar, Clock } from "lucide-react"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"

export function NavbarClockBadge({ compact = false }: { compact?: boolean }) {
  const { system, timezone, formatDate } = useCalendarSystem()
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setNow(new Date())
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  if (!now) return null

  let timeStr = ""
  try {
    timeStr = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(now)
  } catch {
    timeStr = now.toLocaleTimeString()
  }

  const dateStr = formatDate(now, { pretty: true })

  return (
    <div
      className="hidden lg:inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border/70 bg-card/90 px-2.5 text-[11px] font-medium shadow-sm whitespace-nowrap"
      title={`Current ${system} date & time (${timezone})`}
    >
      <Calendar className="h-3 w-3 text-indigo-500 shrink-0" />
      <span className="font-semibold whitespace-nowrap">{dateStr}</span>
      {!compact && (
        <>
          <span className="text-muted-foreground/60">·</span>
          <Clock className="h-3 w-3 text-emerald-500 shrink-0" />
          <span className="font-mono font-semibold tabular-nums whitespace-nowrap">{timeStr}</span>
          <span className="rounded bg-indigo-500/10 px-1 py-0.5 text-[9px] font-bold text-indigo-600 dark:text-indigo-400">
            {system}
          </span>
        </>
      )}
    </div>
  )
}
