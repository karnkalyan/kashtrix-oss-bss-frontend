"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { apiRequest } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import {
  DEFAULT_TIMEZONE,
  formatSystemDate,
  formatSystemDateTime,
  formatSystemTime,
  type CalendarSystem,
} from "@/lib/calendar-system"

interface CalendarContextValue {
  system: CalendarSystem
  timezone: string
  setViewSystem: (system: CalendarSystem) => void
  setTimezone: (tz: string) => void
  formatDate: (value: string | Date | null | undefined, options?: { pretty?: boolean }) => string
  formatDateTime: (value: string | Date | null | undefined, options?: { pretty?: boolean }) => string
  formatTime: (value: string | Date | null | undefined) => string
  loading: boolean
}

const CalendarContext = createContext<CalendarContextValue>({
  system: "AD",
  timezone: DEFAULT_TIMEZONE,
  setViewSystem: () => undefined,
  setTimezone: () => undefined,
  formatDate: (v) => formatSystemDate(v),
  formatDateTime: (v) => formatSystemDateTime(v),
  formatTime: (v) => formatSystemTime(v),
  loading: true,
})

export function CalendarSystemProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const [system, setSystem] = useState<CalendarSystem>("AD")
  const [timezone, setTimezoneState] = useState<string>(DEFAULT_TIMEZONE)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const cachedSystem = localStorage.getItem("calendar-system-preference") as CalendarSystem
    if (cachedSystem === "AD" || cachedSystem === "BS") {
      setSystem(cachedSystem)
    }
    const cachedTz = localStorage.getItem("system-timezone-preference")
    if (cachedTz) {
      setTimezoneState(cachedTz)
    }
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      setLoading(false)
      return
    }
    apiRequest<{ system?: string; timezone?: string }>("/settings/calendar-system", { suppressToast: true })
      .then((settings) => {
        const fetchedSystem = String(settings?.system || "AD").toUpperCase() === "BS" ? "BS" : "AD"
        const fetchedTz = String(settings?.timezone || DEFAULT_TIMEZONE).trim() || DEFAULT_TIMEZONE
        setSystem(fetchedSystem)
        setTimezoneState(fetchedTz)
        localStorage.setItem("calendar-system-preference", fetchedSystem)
        localStorage.setItem("system-timezone-preference", fetchedTz)
      })
      .finally(() => setLoading(false))
  }, [user, authLoading])

  useEffect(() => {
    const saved = (event: Event) => {
      const detail = (event as CustomEvent).detail || {}
      const calVal = String(detail.defaultCalendarSystem || "").toUpperCase()
      if (calVal === "AD" || calVal === "BS") {
        setSystem(calVal)
        localStorage.setItem("calendar-system-preference", calVal)
      }
      if (detail.timezone && String(detail.timezone).trim()) {
        const tz = String(detail.timezone).trim()
        setTimezoneState(tz)
        localStorage.setItem("system-timezone-preference", tz)
      }
    }
    window.addEventListener("system-settings-saved", saved)
    return () => window.removeEventListener("system-settings-saved", saved)
  }, [])

  const setViewSystem = useCallback((newSystem: CalendarSystem) => {
    setSystem(newSystem)
    localStorage.setItem("calendar-system-preference", newSystem)
  }, [])

  const setTimezone = useCallback((newTz: string) => {
    const clean = String(newTz || DEFAULT_TIMEZONE).trim() || DEFAULT_TIMEZONE
    setTimezoneState(clean)
    localStorage.setItem("system-timezone-preference", clean)
  }, [])

  const formatDate = useCallback(
    (value: string | Date | null | undefined, options?: { pretty?: boolean }) =>
      formatSystemDate(value, system, timezone, options),
    [system, timezone]
  )

  const formatDateTime = useCallback(
    (value: string | Date | null | undefined, options?: { pretty?: boolean }) =>
      formatSystemDateTime(value, system, timezone, options),
    [system, timezone]
  )

  const formatTime = useCallback(
    (value: string | Date | null | undefined) => formatSystemTime(value, timezone),
    [timezone]
  )

  const value = useMemo(
    () => ({ system, timezone, setViewSystem, setTimezone, formatDate, formatDateTime, formatTime, loading }),
    [system, timezone, setViewSystem, setTimezone, formatDate, formatDateTime, formatTime, loading]
  )

  return <CalendarContext.Provider value={value}>{children}</CalendarContext.Provider>
}

export const useCalendarSystem = () => useContext(CalendarContext)
