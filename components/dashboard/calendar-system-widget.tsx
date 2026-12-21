"use client"

import { useState, useEffect } from "react"
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"
import type { CalendarSystem } from "@/lib/calendar-system"
import { NepaliFunctions } from "@/lib/nepaliFunctions"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function CalendarSystemWidget() {
  const { system, setViewSystem } = useCalendarSystem()
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between pb-1 border-b">
        <div className="text-xs font-medium text-muted-foreground">
          Current view: <span className="font-semibold text-foreground">{system === "BS" ? "Bikram Sambat (BS)" : "Gregorian (AD)"}</span>
        </div>
        <div className="inline-flex rounded-lg border bg-muted p-0.5">
          {(["AD", "BS"] as CalendarSystem[]).map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setViewSystem(val)}
              className={cn(
                "rounded px-2.5 py-0.5 text-xs font-semibold transition-all",
                system === val
                  ? "bg-background text-primary shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {val}
            </button>
          ))}
        </div>
      </div>
      <div>{system === "BS" ? <NepaliCalendarView /> : <GregorianCalendarView />}</div>
    </div>
  )
}

function GregorianCalendarView() {
  const [view, setView] = useState(() => new Date())
  const year = view.getFullYear()
  const month = view.getMonth()
  const today = new Date()
  const days = new Date(year, month + 1, 0).getDate()
  const blanks = new Date(year, month, 1).getDay()
  const move = (amount: number) => setView(new Date(year, month + amount, 1))

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between pb-1">
        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => move(-1)}>
          <ChevronLeft className="size-4" />
        </Button>
        <span className="text-sm font-semibold">
          {view.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </span>
        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => move(1)}>
          <ChevronRight className="size-4" />
        </Button>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-muted-foreground">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day, index) => (
          <div key={`${day}-${index}`} className="py-1">
            {day}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {Array.from({ length: blanks }, (_, index) => (
          <div key={`b-${index}`} className="h-8" />
        ))}
        {Array.from({ length: days }, (_, index) => index + 1).map((day) => {
          const active =
            day === today.getDate() &&
            month === today.getMonth() &&
            year === today.getFullYear()
          return (
            <div
              key={day}
              className={cn(
                "grid h-8 place-items-center rounded-md transition-colors",
                active
                  ? "bg-primary font-bold text-primary-foreground shadow-xs"
                  : "hover:bg-muted font-medium text-foreground"
              )}
            >
              {day}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function NepaliCalendarView() {
  const [viewYear, setViewYear] = useState<number>(2083)
  const [viewMonth, setViewMonth] = useState<number>(1)
  const [todayDate, setTodayDate] = useState<{ year: number; month: number; day: number } | null>(null)

  useEffect(() => {
    try {
      const cur = NepaliFunctions.GetCurrentBsDate()
      setTodayDate(cur)
      setViewYear(cur.year)
      setViewMonth(cur.month)
    } catch {
      setViewYear(2083)
      setViewMonth(1)
    }
  }, [])

  const handlePrevMonth = () => {
    setViewMonth((prev) => {
      if (prev === 1) {
        setViewYear((y) => y - 1)
        return 12
      }
      return prev - 1
    })
  }

  const handleNextMonth = () => {
    setViewMonth((prev) => {
      if (prev === 12) {
        setViewYear((y) => y + 1)
        return 1
      }
      return prev + 1
    })
  }

  const daysInMonth = NepaliFunctions.GetDaysInBsMonth(viewYear, viewMonth) || 30
  let startDayIndex = 0
  try {
    const adDate = NepaliFunctions.BS2AD({ year: viewYear, month: viewMonth, day: 1 })
    startDayIndex = new Date(adDate.year, adDate.month - 1, adDate.day).getDay()
  } catch {
    startDayIndex = 0
  }

  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1)
  const blanksArray = Array.from({ length: startDayIndex }, (_, i) => i)
  const monthNames = NepaliFunctions.GetBsMonths()
  const nepaliMonthNames = NepaliFunctions.GetBsMonthsInUnicode()
  const weekDaysShort = ["आइत", "सोम", "मङ्गल", "बुध", "बिही", "शुक्र", "शनि"]
  const years = Array.from({ length: 80 }, (_, i) => 2020 + i)

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between pb-1">
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handlePrevMonth}>
          <ChevronLeft className="size-4" />
        </Button>
        <div className="flex items-center gap-1.5">
          <select
            value={viewMonth}
            onChange={(e) => setViewMonth(parseInt(e.target.value, 10))}
            className="h-7 rounded border border-border bg-background px-2 text-xs font-semibold outline-none focus:ring-1 focus:ring-primary"
          >
            {nepaliMonthNames.map((name, i) => (
              <option key={i} value={i + 1}>
                {name} ({monthNames[i]})
              </option>
            ))}
          </select>
          <select
            value={viewYear}
            onChange={(e) => setViewYear(parseInt(e.target.value, 10))}
            className="h-7 rounded border border-border bg-background px-2 text-xs font-semibold outline-none focus:ring-1 focus:ring-primary"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y} BS
              </option>
            ))}
          </select>
        </div>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleNextMonth}>
          <ChevronRight className="size-4" />
        </Button>
      </div>

      <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-muted-foreground">
        {["आइत", "सोम", "मङ्ग", "बुध", "बिही", "शुक्र", "शनि"].map((day, idx) => (
          <div key={idx} className="py-1">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {blanksArray.map((_, idx) => (
          <div key={`blank-${idx}`} className="h-8" />
        ))}
        {daysArray.map((day) => {
          const isToday =
            todayDate?.year === viewYear &&
            todayDate?.month === viewMonth &&
            todayDate?.day === day

          return (
            <div
              key={day}
              className={cn(
                "grid h-8 place-items-center rounded-md transition-colors",
                isToday
                  ? "bg-primary font-bold text-primary-foreground shadow-xs"
                  : "hover:bg-muted font-medium text-foreground"
              )}
            >
              {day}
            </div>
          )
        })}
      </div>
    </div>
  )
}

