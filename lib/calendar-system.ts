import { NepaliFunctions } from "@/lib/nepaliFunctions"

export type CalendarSystem = "AD" | "BS"

export const DEFAULT_TIMEZONE = "Asia/Kathmandu"

export const BS_MONTH_NAMES = [
  "Baisakh",
  "Jestha",
  "Ashadh",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
]

const FALLBACK_TIMEZONES = [
  "Asia/Kathmandu",
  "UTC",
  "Asia/Kolkata",
  "Asia/Dhaka",
  "Asia/Thimphu",
  "Asia/Karachi",
  "Asia/Colombo",
  "Asia/Dubai",
  "Asia/Riyadh",
  "Asia/Qatar",
  "Asia/Singapore",
  "Asia/Bangkok",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Shanghai",
  "Asia/Hong_Kong",
  "Asia/Manila",
  "Asia/Jakarta",
  "Asia/Kuala_Lumpur",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Amsterdam",
  "Europe/Moscow",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Sao_Paulo",
  "Australia/Sydney",
  "Pacific/Auckland",
  "Africa/Nairobi",
  "Africa/Johannesburg",
]

export interface TimezoneOption {
  value: string
  label: string
  offset: string
}

let cachedTimezones: TimezoneOption[] | null = null

function getOffsetLabel(timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "shortOffset",
    }).formatToParts(new Date())
    const tzPart = parts.find((p) => p.type === "timeZoneName")?.value || "UTC"
    return tzPart.replace("GMT", "UTC")
  } catch {
    return "UTC"
  }
}

export function getAllTimezones(): TimezoneOption[] {
  if (cachedTimezones) return cachedTimezones
  let rawZones: string[] = []
  try {
    if (typeof Intl !== "undefined" && typeof (Intl as any).supportedValuesOf === "function") {
      rawZones = (Intl as any).supportedValuesOf("timeZone")
    }
  } catch {
    rawZones = []
  }
  const unique = Array.from(new Set(["Asia/Kathmandu", "UTC", ...rawZones, ...FALLBACK_TIMEZONES]))
  cachedTimezones = unique.map((tz) => {
    const offset = getOffsetLabel(tz)
    return {
      value: tz,
      offset,
      label: `(${offset}) ${tz.replace(/_/g, " ")}`,
    }
  })
  return cachedTimezones
}

export function getSystemCalendar(): CalendarSystem {
  if (typeof window === "undefined") return "AD"
  const cached = localStorage.getItem("calendar-system-preference")
  return cached === "BS" ? "BS" : "AD"
}

export function getSystemTimezone(): string {
  if (typeof window === "undefined") return DEFAULT_TIMEZONE
  return localStorage.getItem("system-timezone-preference") || DEFAULT_TIMEZONE
}

function extractDatePartsInTimezone(date: Date, timeZone: string): { year: number; month: number; day: number } {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date)
    const year = Number(parts.find((p) => p.type === "year")?.value)
    const month = Number(parts.find((p) => p.type === "month")?.value)
    const day = Number(parts.find((p) => p.type === "day")?.value)
    if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
      return { year, month, day }
    }
  } catch {
    // fallback below
  }
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() }
}

export function adToBs(value?: string | Date | null, timeZone?: string): string {
  if (!value) return ""
  // If already plain YYYY-MM-DD AD string, convert directly without timezone shifting
  if (typeof value === "string") {
    const plain = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (plain) {
      try {
        const result = NepaliFunctions.AD2BS({
          year: Number(plain[1]),
          month: Number(plain[2]),
          day: Number(plain[3]),
        })
        return `${result.year}-${String(result.month).padStart(2, "0")}-${String(result.day).padStart(2, "0")}`
      } catch {
        return ""
      }
    }
  }
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const tz = timeZone || getSystemTimezone()
  const { year, month, day } = extractDatePartsInTimezone(date, tz)
  try {
    const result = NepaliFunctions.AD2BS({ year, month, day })
    return `${result.year}-${String(result.month).padStart(2, "0")}-${String(result.day).padStart(2, "0")}`
  } catch {
    return ""
  }
}

export function adToBsPretty(value?: string | Date | null, timeZone?: string): string {
  const bs = adToBs(value, timeZone)
  const m = bs.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return bs
  const monthName = BS_MONTH_NAMES[Number(m[2]) - 1] || m[2]
  return `${Number(m[3])} ${monthName} ${m[1]}`
}

export function bsToAd(value?: string | null): string {
  const match = String(value || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return ""
  try {
    const result = NepaliFunctions.BS2AD({
      year: Number(match[1]),
      month: Number(match[2]),
      day: Number(match[3]),
    })
    return `${result.year}-${String(result.month).padStart(2, "0")}-${String(result.day).padStart(2, "0")}`
  } catch {
    return ""
  }
}

/**
 * Ensures any date string (BS year >= 2050 or AD YYYY-MM-DD) is returned as AD YYYY-MM-DD
 * for APIs requiring Gregorian AD dates (e.g., RADIUS Expiration attribute, DB filters).
 */
export function toAdIsoDate(value?: string | Date | null): string {
  if (!value) return ""
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return ""
    const { year, month, day } = extractDatePartsInTimezone(value, getSystemTimezone())
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
  }
  const str = String(value).trim()
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) {
    const yr = Number(m[1])
    if (yr >= 2050 && yr <= 2150) {
      return bsToAd(`${m[1]}-${m[2]}-${m[3]}`) || `${m[1]}-${m[2]}-${m[3]}`
    }
    return `${m[1]}-${m[2]}-${m[3]}`
  }
  const parsed = new Date(str)
  if (Number.isNaN(parsed.getTime())) return ""
  const { year, month, day } = extractDatePartsInTimezone(parsed, getSystemTimezone())
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

export function formatSystemTime(value: string | Date | null | undefined, timeZone?: string): string {
  if (!value) return "—"
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  const tz = timeZone || getSystemTimezone()
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(date)
  } catch {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  }
}

export function formatSystemDate(
  value: string | Date | null | undefined,
  system?: CalendarSystem,
  timeZone?: string,
  options?: { pretty?: boolean }
): string {
  if (!value) return "—"
  const currentSystem = system || getSystemCalendar()
  const tz = timeZone || getSystemTimezone()
  if (currentSystem === "BS") {
    return (options?.pretty ? adToBsPretty(value, tz) : adToBs(value, tz)) || "—"
  }
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    if (!options?.pretty) return value.trim()
    const [y, mo, d] = value.trim().split("-").map(Number)
    const dt = new Date(Date.UTC(y, mo - 1, d))
    return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric" }).format(dt)
  }
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(date)
  } catch {
    return date.toLocaleDateString()
  }
}

export function formatSystemDateTime(
  value: string | Date | null | undefined,
  system?: CalendarSystem,
  timeZone?: string,
  options?: { pretty?: boolean }
): string {
  if (!value) return "—"
  const dateStr = formatSystemDate(value, system, timeZone, options)
  if (dateStr === "—") return "—"
  const timeStr = formatSystemTime(value, timeZone)
  return timeStr === "—" ? dateStr : `${dateStr}, ${timeStr}`
}
