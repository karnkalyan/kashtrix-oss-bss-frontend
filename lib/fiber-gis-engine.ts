"use client"

/* ═══════════════════════════════════════════════════════════════════════════
 * Kashtrix QGIS-Grade Fiber GIS Engine
 * - Point Displacement (Anti-Overlap Spidering for co-located Splitters/ONTs)
 * - Perpendicular Offset Curved Routing (QGIS Line Offset Symbology)
 * - GPON Optical Power Budget Calculator (Class B+ / C+)
 * - OTDR Distance Fault Locator (Interpolates exact GPS coordinate along cable)
 * - Bill of Materials (BOM) & TIA-598 12-Color Core Matrix
 * - Crisp Telecom Hardware SVG Map Markers
 * ═══════════════════════════════════════════════════════════════════════════ */

export const TIA_598_COLORS = [
  { core: 1, name: "Blue", hex: "#2563eb", textLight: true },
  { core: 2, name: "Orange", hex: "#f97316", textLight: true },
  { core: 3, name: "Green", hex: "#16a34a", textLight: true },
  { core: 4, name: "Brown", hex: "#92400e", textLight: true },
  { core: 5, name: "Slate", hex: "#64748b", textLight: true },
  { core: 6, name: "White", hex: "#f8fafc", textLight: false },
  { core: 7, name: "Red", hex: "#dc2626", textLight: true },
  { core: 8, name: "Black", hex: "#0f172a", textLight: true },
  { core: 9, name: "Yellow", hex: "#eab308", textLight: false },
  { core: 10, name: "Violet", hex: "#9333ea", textLight: true },
  { core: 11, name: "Rose", hex: "#ec4899", textLight: true },
  { core: 12, name: "Aqua", hex: "#06b6d4", textLight: false },
] as const

const FIBER_COLOR_MAP: Record<string, string> = {
  blue: "#2563eb",
  orange: "#f97316",
  green: "#16a34a",
  brown: "#92400e",
  slate: "#64748b",
  grey: "#64748b",
  gray: "#64748b",
  white: "#cbd5e1",
  red: "#dc2626",
  black: "#1e293b",
  yellow: "#eab308",
  violet: "#9333ea",
  purple: "#9333ea",
  rose: "#ec4899",
  pink: "#ec4899",
  aqua: "#06b6d4",
  cyan: "#06b6d4",
  turquoise: "#06b6d4",
}

/**
 * Resolves a Splitter's configured `upstreamFiber.coreColor` (TIA-598 name or `#hex`)
 * into a crisp, visible hex color for both 2D Leaflet polylines and 3D Three.js cables.
 */
export function resolveFiberColorHex(coreColor?: string | null, fallbackHex = "#4f46e5"): string {
  const raw = String(coreColor || "").trim()
  if (!raw) return fallbackHex
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)) return raw
  const normalized = raw.toLowerCase().replace(/^core\s*\d+\s*[-:]?\s*/, "").trim()
  if (FIBER_COLOR_MAP[normalized]) return FIBER_COLOR_MAP[normalized]
  // Partial keyword match (e.g. "1 - Blue", "Dark Blue", "Light Green")
  for (const [key, hex] of Object.entries(FIBER_COLOR_MAP)) {
    if (normalized.includes(key)) return hex
  }
  // Core number fallback ("1".."12")
  const num = Number(normalized)
  if (Number.isInteger(num) && num >= 1) {
    const entry = TIA_598_COLORS[(num - 1) % TIA_598_COLORS.length]
    if (entry) return entry.name === "White" ? "#cbd5e1" : entry.hex
  }
  return fallbackHex
}

export const SPLITTER_LOSS_DB: Record<string, number> = {
  "1:2": 3.5,
  "1:4": 7.2,
  "1:8": 10.5,
  "1:16": 13.8,
  "1:32": 17.2,
  "1:64": 20.5,
}

export function haversineMeters(a: [number, number], b: [number, number]): number {
  const R = 6371000
  const dLat = ((b[0] - a[0]) * Math.PI) / 180
  const dLon = ((b[1] - a[1]) * Math.PI) / 180
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s))
}

export function calcPathMeters(pts: [number, number][]): number {
  if (!Array.isArray(pts) || pts.length < 2) return 0
  let total = 0
  for (let i = 1; i < pts.length; i += 1) {
    total += haversineMeters(pts[i - 1], pts[i])
  }
  return Math.round(total)
}

/**
 * QGIS Point Displacement (Anti-Overlap Intelligence):
 * Detects devices sharing identical or nearly identical coordinates (< ~10m)
 * and arranges them cleanly on a concentric micro-ring so every Splitter & ONT
 * is clearly visible and clickable without overlapping.
 */
export interface DisplacedDevice<T = any> {
  raw: T
  id: string
  originalCoords: [number, number]
  displayCoords: [number, number]
  displaced: boolean
  clusterSize: number
}

export function displaceOverlappingDevices<T extends { id: string; latitude: number; longitude: number }>(
  devices: T[]
): DisplacedDevice<T>[] {
  // Bucket by ~11m grid cell (0.0001 deg ~ 11.1m)
  const buckets = new Map<string, T[]>()
  for (const d of devices) {
    const lat = Number(d.latitude)
    const lng = Number(d.longitude)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
    const key = `${Math.round(lat * 10000)}:${Math.round(lng * 10000)}`
    const arr = buckets.get(key) || []
    arr.push(d)
    buckets.set(key, arr)
  }

  const out: DisplacedDevice<T>[] = []
  for (const group of buckets.values()) {
    if (group.length === 1) {
      const d = group[0]
      const c: [number, number] = [Number(d.latitude), Number(d.longitude)]
      out.push({ raw: d, id: d.id, originalCoords: c, displayCoords: c, displaced: false, clusterSize: 1 })
      continue
    }

    // Keep OLT/MDB anchored at center if present, fan remaining items around micro-ring
    const sorted = [...group].sort((a: any, b: any) => {
      const rank = (x: any) =>
        x.nodeType === "OLT" ? 0 : x.subKind === "MDB" ? 1 : x.nodeType === "SPLITTER" ? 2 : 3
      return rank(a) - rank(b)
    })

    const centerLat = Number(sorted[0].latitude)
    const centerLng = Number(sorted[0].longitude)
    const cosLat = Math.max(0.2, Math.cos((centerLat * Math.PI) / 180))

    sorted.forEach((d, idx) => {
      const orig: [number, number] = [Number(d.latitude), Number(d.longitude)]
      if (idx === 0 && ((d as any).nodeType === "OLT" || (d as any).subKind === "MDB")) {
        out.push({ raw: d, id: d.id, originalCoords: orig, displayCoords: orig, displaced: false, clusterSize: sorted.length })
        return
      }
      const ringIndex = idx
      const ring = Math.floor(ringIndex / 8)
      const posInRing = ringIndex % 8
      const countInRing = Math.min(8, sorted.length - ring * 8)
      const radiusMeters = 18 + ring * 16
      const angle = (2 * Math.PI * posInRing) / Math.max(1, countInRing) + ring * 0.4
      const dLat = (radiusMeters * Math.cos(angle)) / 111320
      const dLng = (radiusMeters * Math.sin(angle)) / (111320 * cosLat)
      out.push({
        raw: d,
        id: d.id,
        originalCoords: orig,
        displayCoords: [centerLat + dLat, centerLng + dLng],
        displaced: true,
        clusterSize: sorted.length,
      })
    })
  }
  return out
}

/**
 * QGIS Line Offset / Smart Curved Fiber Routing:
 * Prevents parallel fiber links from overlapping in chaotic starburst rays by
 * applying a smooth perpendicular Bezier curve offset proportional to sibling index.
 */
export function buildSmartCurvedFiberPath(
  from: [number, number],
  to: [number, number],
  curveIndex = 0,
  totalSiblings = 1
): [number, number][] {
  const dLat = to[0] - from[0]
  const dLng = to[1] - from[1]
  const dist = Math.hypot(dLat, dLng)
  if (dist < 0.00005) return [from, to]

  // Normalized perpendicular vector
  const perpLat = -dLng / dist
  const perpLng = dLat / dist

  // Subtle signed curvature so parallel routes fan cleanly without overlapping
  const spread = totalSiblings > 1 ? ((curveIndex / (totalSiblings - 1)) - 0.5) * 2 : 0
  const baseBow = totalSiblings > 1 ? spread * 0.16 : 0.07
  const offset = dist * Math.max(-0.22, Math.min(0.22, baseBow))

  const ctrlLat = (from[0] + to[0]) / 2 + perpLat * offset
  const ctrlLng = (from[1] + to[1]) / 2 + perpLng * offset

  const segments = 10
  const pts: [number, number][] = []
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments
    const inv = 1 - t
    const lat = inv * inv * from[0] + 2 * inv * t * ctrlLat + t * t * to[0]
    const lng = inv * inv * from[1] + 2 * inv * t * ctrlLng + t * t * to[1]
    pts.push([lat, lng])
  }
  return pts
}

/**
 * GPON / XGS-PON Optical Power Budget Calculator (FiberQ / QGIS Standard)
 */
export interface OpticalBudgetInput {
  distanceMeters: number
  wavelengthNm?: 1310 | 1490 | 1550
  splitterRatios: string[] // e.g. ["1:4", "1:8"]
  spliceCount?: number
  connectorCount?: number
  oltTxDbm?: number
  safetyMarginDb?: number
}

export interface OpticalBudgetResult {
  distanceKm: number
  fiberLossDb: number
  splitterLossDb: number
  spliceLossDb: number
  connectorLossDb: number
  safetyMarginDb: number
  totalAttenuationDb: number
  expectedRxDbm: number
  classBPlusPass: boolean // max 28 dB loss / RX >= -27 dBm
  classCPlusPass: boolean // max 32 dB loss / RX >= -30 dBm
  status: "EXCELLENT" | "GOOD" | "WARNING" | "FAIL"
}

export function calculateOpticalBudget(input: OpticalBudgetInput): OpticalBudgetResult {
  const distanceKm = Math.max(0, (input.distanceMeters || 0) / 1000)
  const wl = input.wavelengthNm || 1490
  const attenuationPerKm = wl === 1310 ? 0.35 : wl === 1550 ? 0.2 : 0.25
  const fiberLossDb = Number((distanceKm * attenuationPerKm).toFixed(2))
  const splitterLossDb = Number(
    (input.splitterRatios || []).reduce((sum, ratio) => sum + (SPLITTER_LOSS_DB[ratio] ?? 10.5), 0).toFixed(2)
  )
  const spliceLossDb = Number(((input.spliceCount ?? 2) * 0.1).toFixed(2))
  const connectorLossDb = Number(((input.connectorCount ?? 4) * 0.3).toFixed(2))
  const safetyMarginDb = Number((input.safetyMarginDb ?? 2.0).toFixed(2))
  const totalAttenuationDb = Number(
    (fiberLossDb + splitterLossDb + spliceLossDb + connectorLossDb + safetyMarginDb).toFixed(2)
  )
  const oltTx = input.oltTxDbm ?? 3.5
  const expectedRxDbm = Number((oltTx - totalAttenuationDb).toFixed(2))

  const classBPlusPass = expectedRxDbm >= -27 && totalAttenuationDb <= 28
  const classCPlusPass = expectedRxDbm >= -30 && totalAttenuationDb <= 32
  const status =
    expectedRxDbm >= -22
      ? "EXCELLENT"
      : expectedRxDbm >= -26
        ? "GOOD"
        : expectedRxDbm >= -28
          ? "WARNING"
          : "FAIL"

  return {
    distanceKm: Number(distanceKm.toFixed(3)),
    fiberLossDb,
    splitterLossDb,
    spliceLossDb,
    connectorLossDb,
    safetyMarginDb,
    totalAttenuationDb,
    expectedRxDbm,
    classBPlusPass,
    classCPlusPass,
    status,
  }
}

/**
 * OTDR Fault Locator: given a polyline path and an OTDR fault distance in meters,
 * returns the exact interpolated [lat, lng] coordinate where the break/event lies.
 */
export function locateOtdrPointOnPath(
  pathPts: [number, number][],
  targetMeters: number
): { coords: [number, number]; clampedMeters: number; totalMeters: number } | null {
  if (!Array.isArray(pathPts) || pathPts.length < 2) return null
  const totalMeters = calcPathMeters(pathPts)
  if (totalMeters <= 0) return { coords: pathPts[0], clampedMeters: 0, totalMeters: 0 }

  const clamped = Math.max(0, Math.min(targetMeters, totalMeters))
  let walked = 0
  for (let i = 1; i < pathPts.length; i += 1) {
    const seg = haversineMeters(pathPts[i - 1], pathPts[i])
    if (walked + seg >= clamped || i === pathPts.length - 1) {
      const ratio = seg > 0 ? Math.max(0, Math.min(1, (clamped - walked) / seg)) : 0
      const lat = pathPts[i - 1][0] + (pathPts[i][0] - pathPts[i - 1][0]) * ratio
      const lng = pathPts[i - 1][1] + (pathPts[i][1] - pathPts[i - 1][1]) * ratio
      return { coords: [lat, lng], clampedMeters: Math.round(clamped), totalMeters }
    }
    walked += seg
  }
  return { coords: pathPts[pathPts.length - 1], clampedMeters: totalMeters, totalMeters }
}

/**
 * Automated QGIS-style Bill of Materials (BOM) generator
 */
export interface FiberBomItem {
  category: string
  item: string
  unit: string
  quantity: number
  unitCostNpr: number
  totalCostNpr: number
}

export function buildFiberBom(
  autoDevices: any[],
  customNodes: any[],
  routes: any[],
  autoConnections: any[]
): { items: FiberBomItem[]; grandTotalNpr: number; totalMeters: number } {
  const cableBuckets = new Map<string, number>()
  let totalMeters = 0

  for (const r of routes || []) {
    const key = `${r.cableType || "DISTRIBUTION"} ${r.coreCount || 12}F Fiber Cable`
    const m = Math.round(Number(r.lengthMeters || 0))
    totalMeters += m
    cableBuckets.set(key, (cableBuckets.get(key) || 0) + m)
  }

  let autoDropMeters = 0
  for (const c of autoConnections || []) {
    if (c.tier === "drop" && Array.isArray(c.from) && Array.isArray(c.to)) {
      autoDropMeters += Math.round(haversineMeters(c.from, c.to))
    }
  }
  if (autoDropMeters > 0) {
    cableBuckets.set("FTTH 1F/2F Drop Cable (Auto Links)", autoDropMeters)
    totalMeters += autoDropMeters
  }

  const items: FiberBomItem[] = []
  for (const [label, meters] of cableBuckets.entries()) {
    const rate = label.includes("TRUNK") ? 85 : label.includes("Drop") ? 18 : 48
    items.push({
      category: "Optical Cable",
      item: label,
      unit: "m",
      quantity: meters,
      unitCostNpr: rate,
      totalCostNpr: meters * rate,
    })
  }

  const olts = autoDevices.filter((d) => d.nodeType === "OLT").length
  const mdbs = autoDevices.filter((d) => d.nodeType === "SPLITTER" && d.subKind === "MDB").length
  const fdbs = autoDevices.filter((d) => d.nodeType === "SPLITTER" && d.subKind !== "MDB").length
  const onts = autoDevices.filter((d) => d.nodeType === "ONT").length
  const customSplitters = customNodes.filter((n) => ["SPLITTER", "FDB", "MDB", "COUPLER"].includes(String(n.nodeType).toUpperCase())).length
  const customPoles = customNodes.filter((n) => ["POLE", "TOWER"].includes(String(n.nodeType).toUpperCase())).length
  const customClosures = customNodes.filter((n) => ["JOINT_BOX", "ODF", "MANHOLE"].includes(String(n.nodeType).toUpperCase())).length

  const pushHw = (category: string, item: string, qty: number, unitCostNpr: number) => {
    if (qty <= 0) return
    items.push({ category, item, unit: "pcs", quantity: qty, unitCostNpr, totalCostNpr: qty * unitCostNpr })
  }

  pushHw("Active Core", "OLT Chassis (Mapped)", olts, 185000)
  pushHw("Passive PON", "Master Distribution Box (MDB / Primary Splitter)", mdbs, 4500)
  pushHw("Passive PON", "Fiber Distribution Box (FDB / FAT Secondary Splitter)", fdbs + customSplitters, 2600)
  pushHw("Civil / Plant", "Utility Poles / Towers (Custom GIS)", customPoles, 12000)
  pushHw("Civil / Plant", "Splice Closures / Joint Boxes / ODF", customClosures, 3800)
  pushHw("CPE", "Subscriber ONT Terminals + Fast Connectors", onts, 3200)

  const grandTotalNpr = items.reduce((s, i) => s + i.totalCostNpr, 0)
  return { items, grandTotalNpr, totalMeters }
}

/**
 * Crisp inline SVG hardware icons for Leaflet markers (OLT, MDB, FDB/Splitter,
 * Splice Closure, Pole, and unmistakable Customer ONT Wi-Fi Router icon).
 */
export type TelecomIconKind = "olt" | "mdb" | "fdb" | "ont" | "pole" | "closure"

const SVG_GLYPHS: Record<TelecomIconKind, string> = {
  // Server rack / OLT icon
  olt: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="7" rx="1.5"/><rect x="2" y="14" width="20" height="7" rx="1.5"/><line x1="6" y1="6.5" x2="6.01" y2="6.5"/><line x1="6" y1="17.5" x2="6.01" y2="17.5"/><line x1="10" y1="6.5" x2="18" y2="6.5"/><line x1="10" y1="17.5" x2="18" y2="17.5"/></svg>`,
  // Main Distribution Cabinet / MDB
  mdb: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 7h6"/><path d="M9 12h6"/><path d="M9 17h3"/><circle cx="15" cy="17" r="1" fill="white"/></svg>`,
  // Optical Splitter / FDB branching prism
  fdb: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="12" r="2.5"/><circle cx="19" cy="5" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7.5 12H12l5-7"/><path d="M12 12h5"/><path d="M12 12l5 7"/></svg>`,
  // Customer ONT / Home Wi-Fi Router (unmistakably an ONT!)
  ont: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 16.5h.01"/><path d="M11 16.5h.01"/><path d="M16 13V7"/><path d="M12.5 9.5a5 5 0 0 1 7 0"/><path d="M10 7a8.5 8.5 0 0 1 12 0"/></svg>`,
  // Utility Pole
  pole: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="2" x2="12" y2="22"/><line x1="5" y1="7" x2="19" y2="7"/><line x1="7" y1="12" x2="17" y2="12"/></svg>`,
  // Splice Closure / Joint Box
  closure: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="6" width="14" height="12" rx="6"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/><line x1="12" y1="9" x2="12" y2="15"/></svg>`,
}

export function createTelecomSvgIcon(
  kind: TelecomIconKind,
  opts: { isDark?: boolean; highlighted?: boolean; online?: boolean; badgeText?: string } = {}
) {
  if (typeof window === "undefined") return null
  const L = require("leaflet")
  const { highlighted = false, online = true, badgeText } = opts

  const palette: Record<TelecomIconKind, { bg: string; border: string; size: number }> = {
    olt: { bg: "#4f46e5", border: "#312e81", size: 38 },
    mdb: { bg: "#7c3aed", border: "#4c1d95", size: 32 },
    fdb: { bg: "#0891b2", border: "#155e75", size: 28 },
    ont: { bg: online ? "#10b981" : "#e11d48", border: online ? "#065f46" : "#881337", size: 26 },
    pole: { bg: "#475569", border: "#1e293b", size: 22 },
    closure: { bg: "#d97706", border: "#78350f", size: 26 },
  }

  const p = palette[kind]
  const size = highlighted ? p.size + 6 : p.size
  const bg = highlighted ? "#ec4899" : p.bg
  const border = highlighted ? "#ffffff" : p.border
  const shapeRadius = kind === "ont" || kind === "pole" ? "50%" : kind === "olt" ? "10px" : "8px"
  const pulse = highlighted
    ? "box-shadow:0 0 0 5px rgba(236,72,153,0.38),0 3px 10px rgba(0,0,0,0.35);animation:pulse 1.4s ease-in-out infinite;"
    : "box-shadow:0 2px 8px rgba(0,0,0,0.3);"

  const badgeHtml = badgeText
    ? `<span style="position:absolute;bottom:-13px;left:50%;transform:translateX(-50%);white-space:nowrap;background:rgba(15,23,42,0.88);color:#fff;font-size:9px;font-weight:700;padding:1px 4px;border-radius:4px;font-family:Inter,system-ui,sans-serif;letter-spacing:0.2px;pointer-events:none;">${badgeText}</span>`
    : ""

  const html = `<div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;background:${bg};border:2px solid ${border};border-radius:${shapeRadius};${pulse}">${SVG_GLYPHS[kind]}${badgeHtml}</div>`

  return L.divIcon({
    html,
    className: "kashtrix-telecom-marker",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

/**
 * Crisp numbered vertex dot for Route Drawing & Distance Measurement
 * (replaces bulky ONT/POLE icons when marking points on the map).
 */
export function createVertexDotIcon(index: number, color = "#ec4899") {
  if (typeof window === "undefined") return null
  const L = require("leaflet")
  return L.divIcon({
    className: "fiber-vertex-dot",
    html: `<div style="width:20px;height:20px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.45);color:#ffffff;font-size:10px;font-weight:800;font-family:Inter,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;line-height:1;">${index + 1}</div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  })
}

export interface DetailedMeasurement {
  totalMeters: number
  straightLineMeters: number
  recommendedCableMeters: number
  segments: Array<{ index: number; meters: number; from: [number, number]; to: [number, number] }>
  loss1310Db: number
  loss1490Db: number
  loss1550Db: number
}

export function computeDetailedMeasurement(pts: [number, number][]): DetailedMeasurement {
  const segments: DetailedMeasurement["segments"] = []
  let totalMeters = 0
  for (let i = 1; i < pts.length; i += 1) {
    const m = Math.round(haversineMeters(pts[i - 1], pts[i]))
    totalMeters += m
    segments.push({ index: i, meters: m, from: pts[i - 1], to: pts[i] })
  }
  const straightLineMeters = pts.length >= 2 ? Math.round(haversineMeters(pts[0], pts[pts.length - 1])) : 0
  const km = totalMeters / 1000
  const connectorMargin = pts.length >= 2 ? 0.2 : 0
  return {
    totalMeters,
    straightLineMeters,
    recommendedCableMeters: Math.ceil(totalMeters * 1.1),
    segments,
    loss1310Db: Number((km * 0.35 + connectorMargin).toFixed(2)),
    loss1490Db: Number((km * 0.25 + connectorMargin).toFixed(2)),
    loss1550Db: Number((km * 0.2 + connectorMargin).toFixed(2)),
  }
}

const ROAD_ROUTE_MEM_CACHE = new Map<string, [number, number][]>()

function roadCacheKey(waypoints: [number, number][]): string {
  return waypoints.map(([la, lo]) => `${la.toFixed(5)},${lo.toFixed(5)}`).join("|")
}

/**
 * Snaps a list of geographic waypoints to real OSM roads via OSRM,
 * caching results in memory + sessionStorage and gracefully falling back
 * to the original waypoints if offline or rate-limited.
 */
export async function fetchRoadSnappedRoute(waypoints: [number, number][]): Promise<[number, number][]> {
  if (!Array.isArray(waypoints) || waypoints.length < 2) return waypoints
  const key = roadCacheKey(waypoints)
  const mem = ROAD_ROUTE_MEM_CACHE.get(key)
  if (mem) return mem

  if (typeof window !== "undefined") {
    try {
      const saved = window.sessionStorage.getItem(`kx-road:${key}`)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length >= 2) {
          ROAD_ROUTE_MEM_CACHE.set(key, parsed)
          return parsed
        }
      }
    } catch {}
  }

  try {
    const coordsStr = waypoints.map(([la, lo]) => `${lo.toFixed(6)},${la.toFixed(6)}`).join(";")
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5500)
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${coordsStr}?overview=full&geometries=geojson`,
      { signal: controller.signal }
    )
    clearTimeout(timer)
    if (!res.ok) return waypoints
    const json = await res.json()
    const rawCoords: [number, number][] = json?.routes?.[0]?.geometry?.coordinates
    if (Array.isArray(rawCoords) && rawCoords.length >= 2) {
      const snapped: [number, number][] = [
        waypoints[0],
        ...rawCoords.map(([lng, lat]) => [lat, lng] as [number, number]),
        waypoints[waypoints.length - 1],
      ]
      ROAD_ROUTE_MEM_CACHE.set(key, snapped)
      if (typeof window !== "undefined") {
        try { window.sessionStorage.setItem(`kx-road:${key}`, JSON.stringify(snapped)) } catch {}
      }
      return snapped
    }
  } catch {
    // Graceful fallback if OSRM unavailable
  }
  return waypoints
}
