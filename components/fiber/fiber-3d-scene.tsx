"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  CheckCircle2,
  Compass,
  ExternalLink,
  GitBranch,
  Hand,
  Layers,
  Loader2,
  Mail,
  Map as MapIcon,
  MessageSquare,
  Minus,
  Phone,
  Plus,
  RefreshCw,
  Rotate3D,
  RotateCcw,
  Ruler,
  Satellite,
  Send,
  ShieldAlert,
  UserCheck,
  UserPlus,
  Wrench,
  X,
} from "lucide-react"
import {
  computeDetailedMeasurement,
  haversineMeters,
  resolveFiberColorHex,
  type DisplacedDevice,
} from "@/lib/fiber-gis-engine"

export interface Fiber3DLayerFlags {
  olt: boolean
  mdb: boolean
  fdb: boolean
  ont: boolean
  pole: boolean
  backbone: boolean
  distribution: boolean
  drop: boolean
  customNodes: boolean
  customRoutes: boolean
}

export interface HierarchySegment {
  fromLabel: string
  toLabel: string
  tier: "drop" | "distribution" | "backbone"
  distanceMeters: number
  meta?: string
  coreColor?: string | null
}

export interface HierarchySummary {
  segments: HierarchySegment[]
  totalMeters: number
  estimatedLossDb: number
}

interface Fiber3DSceneProps {
  displacedDevices: DisplacedDevice<any>[]
  autoConnections: any[]
  customNodes: any[]
  routes: any[]
  kmzFeatures?: any[]
  aiFieldStaff?: any[]
  onDispatchAiFieldStaff?: (payload: any) => Promise<any>
  onInteractAiFieldStaff?: (payload: {
    agentId: number
    mode: "call" | "message" | "email"
    message: string
    subject?: string
  }) => Promise<any>
  onCreateAiFieldStaff?: (payload: {
    name: string
    fieldLevel: "SENIOR" | "JUNIOR" | "SUPPORTER"
    fieldArea: string
    fieldTeam?: string
    voipExtension?: string
  }) => Promise<any>
  onAssignAiFieldArea?: (
    agentId: number,
    payload: { fieldArea: string; fieldLevel?: "SENIOR" | "JUNIOR" | "SUPPORTER"; fieldTeam?: string }
  ) => Promise<any>
  onRefreshAiFieldStaff?: () => void
  layers: Fiber3DLayerFlags
  isDark: boolean
  sidebarOpen?: boolean
  highlightedNodeIds?: Set<string>
  highlightedConnIds?: Set<string>
  focusTarget?: { lat: number; lng: number; item?: any; hierarchy?: HierarchySummary | null; nonce: number } | null
  initialBasemap?: "street" | "satellite"
  onExit3D: () => void
  onFocusIn2D?: (lat: number, lng: number) => void
  onStartRouteFrom?: (lat: number, lng: number, name: string) => void
}

function lon2tile(lon: number, zoom: number) {
  return ((lon + 180) / 360) * Math.pow(2, zoom)
}
function lat2tile(lat: number, zoom: number) {
  const rad = (lat * Math.PI) / 180
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * Math.pow(2, zoom)
}
function tile2lon(x: number, zoom: number) {
  return (x / Math.pow(2, zoom)) * 360 - 180
}
function tile2lat(y: number, zoom: number) {
  const n = Math.PI - (2 * Math.PI * y) / Math.pow(2, zoom)
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))
}

function formatDist(meters: number) {
  if (!Number.isFinite(meters) || meters <= 0) return "0 m"
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`
}

function pickLodZoomFromAlt(altMeters: number): number {
  if (altMeters < 110) return 19
  if (altMeters < 260) return 18
  if (altMeters < 620) return 17
  if (altMeters < 1450) return 16
  if (altMeters < 3400) return 15
  if (altMeters < 7800) return 14
  if (altMeters < 18000) return 13
  if (altMeters < 42000) return 12
  return 11
}

function makeTextSprite(text: string, color = "#ffffff", bg = "rgba(15,23,42,0.92)", compact = true) {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")
  if (!ctx) return null
  canvas.width = 512
  canvas.height = 84
  ctx.font = "700 28px Inter, system-ui, sans-serif"
  const label = text.length > 26 ? `${text.slice(0, 24)}…` : text
  const metrics = ctx.measureText(label)
  const padX = 24
  const boxW = Math.min(492, Math.max(120, metrics.width + padX * 2))
  const boxX = (512 - boxW) / 2

  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.roundRect(boxX, 12, boxW, 56, 16)
  ctx.fill()
  ctx.strokeStyle = "rgba(255,255,255,0.34)"
  ctx.lineWidth = 2.5
  ctx.stroke()

  ctx.fillStyle = color
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillText(label, 256, 40)

  const tex = new THREE.CanvasTexture(canvas)
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.anisotropy = 4
  tex.needsUpdate = true
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
  const sprite = new THREE.Sprite(mat)
  const bw = compact ? 18 : 24
  const bh = compact ? 3.2 : 4.2
  sprite.scale.set(bw, bh, 1)
  sprite.userData.baseScale = [bw, bh]
  return sprite
}

/**
 * Generates an inline SVG-rendered 3D Character Uniform / AI Visor Sprite Texture
 * for each live AI Field Staff engineer.
 */
function makeSvgAiAgentBadgeTexture(vestColor: string, accentColor: string, isFault: boolean): THREE.CanvasTexture {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0f172a" stop-opacity="0.96"/>
          <stop offset="100%" stop-color="#1e293b" stop-opacity="0.96"/>
        </linearGradient>
      </defs>
      <circle cx="128" cy="128" r="120" fill="url(#bg)" stroke="${isFault ? "#f43f5e" : accentColor}" stroke-width="10"/>
      <!-- Hard Hat -->
      <path d="M74 96 C74 58, 182 58, 182 96 Z" fill="#facc15" stroke="#ca8a04" stroke-width="4"/>
      <rect x="66" y="92" width="124" height="14" rx="7" fill="#eab308"/>
      <!-- AI Visor Face -->
      <rect x="86" y="106" width="84" height="44" rx="16" fill="#0f172a" stroke="#38bdf8" stroke-width="4"/>
      <circle cx="110" cy="128" r="7" fill="#22d3ee"/>
      <circle cx="146" cy="128" r="7" fill="#22d3ee"/>
      <!-- High-Vis Safety Vest -->
      <path d="M64 218 L78 156 L178 156 L192 218 Z" fill="${vestColor}" stroke="#ffffff" stroke-width="4"/>
      <rect x="92" y="158" width="14" height="58" fill="#fef08a" opacity="0.9"/>
      <rect x="150" y="158" width="14" height="58" fill="#fef08a" opacity="0.9"/>
      <!-- Fiber / OTDR Chest Indicator -->
      <circle cx="128" cy="186" r="12" fill="${isFault ? "#ef4444" : "#10b981"}" stroke="#ffffff" stroke-width="3"/>
    </svg>
  `.trim()

  const tex = new THREE.Texture()
  const img = new Image()
  img.onload = () => {
    tex.image = img
    tex.needsUpdate = true
  }
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  return tex
}

interface CableRecord {
  id: string
  pts3D: THREE.Vector3[]
  colorHex: number
  tubeMesh: THREE.Mesh
  baseOpacity: number
  baseEmissiveIntensity: number
  payload: any
}

export default function Fiber3DScene({
  displacedDevices,
  autoConnections,
  customNodes,
  routes,
  kmzFeatures = [],
  aiFieldStaff = [],
  onDispatchAiFieldStaff,
  onInteractAiFieldStaff,
  onCreateAiFieldStaff,
  onAssignAiFieldArea,
  onRefreshAiFieldStaff,
  layers,
  isDark,
  sidebarOpen = true,
  highlightedNodeIds,
  highlightedConnIds,
  focusTarget = null,
  initialBasemap = "satellite",
  onExit3D,
  onFocusIn2D,
  onStartRouteFrom,
}: Fiber3DSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const selectionRingRef = useRef<THREE.Mesh | null>(null)
  const selectionBeamRef = useRef<THREE.Mesh | null>(null)
  const measureGroupRef = useRef<THREE.Group | null>(null)
  const chainHighlightGroupRef = useRef<THREE.Group | null>(null)
  const cableRecordsRef = useRef<Map<string, CableRecord>>(new Map())
  const applyHighlightFnRef = useRef<((primaryIds: Set<string>, secondaryIds?: Set<string>) => void) | null>(null)
  const projectFnRef = useRef<((lat: number, lng: number) => [number, number]) | null>(null)
  const unprojectFnRef = useRef<((x: number, z: number) => [number, number]) | null>(null)
  const keysPressedRef = useRef<Set<string>>(new Set())

  const lastCameraRef = useRef<{ pos: [number, number, number]; target: [number, number, number] } | null>(null)
  const flyAnimRef = useRef<{
    endPos: THREE.Vector3
    endTarget: THREE.Vector3
    active: boolean
  }>({ endPos: new THREE.Vector3(), endTarget: new THREE.Vector3(), active: false })
  const activeFocusCoordsRef = useRef<[number, number] | null>(null)

  const [groundStyle, setGroundStyle] = useState<"street" | "satellite">(initialBasemap)
  const [navMode, setNavMode] = useState<"pan" | "orbit" | "measure">("pan")
  const navModeRef = useRef<"pan" | "orbit" | "measure">("pan")
  navModeRef.current = navMode

  const [labelMode, setLabelMode] = useState<"smart" | "all" | "off">("smart")
  const [showAiCrew, setShowAiCrew] = useState(true)
  const [dispatchingAgentId, setDispatchingAgentId] = useState<number | null>(null)
  const [lastDispatchReport, setLastDispatchReport] = useState<Record<number, string>>({})
  const agentPosByIdRef = useRef<Map<number, { x: number; z: number }>>(new Map())
  const [liveActionOverrides, setLiveActionOverrides] = useState<Record<number, string>>({})
  const liveActionOverridesRef = useRef<Record<number, string>>({})
  liveActionOverridesRef.current = liveActionOverrides
  const [interactTab, setInteractTab] = useState<"overview" | "call" | "message" | "email" | "assign">("overview")
  const [interactMsg, setInteractMsg] = useState("")
  const [interactSubject, setInteractSubject] = useState("")
  const [interacting, setInteracting] = useState(false)
  const [interactFeedback, setInteractFeedback] = useState<string | null>(null)
  const [agentThreads, setAgentThreads] = useState<
    Record<number, Array<{ id: string; mode: string; userText: string; replyText: string; time: string }>>
  >({})
  const aiFieldStaffRef = useRef<any[]>(aiFieldStaff)
  aiFieldStaffRef.current = aiFieldStaff
  const aiAgentTrackersRef = useRef<any[]>([])
  const [assignAreaInput, setAssignAreaInput] = useState("")
  const [assignLevelInput, setAssignLevelInput] = useState<"SENIOR" | "JUNIOR" | "SUPPORTER">("JUNIOR")
  const [showCreateStaffModal, setShowCreateStaffModal] = useState(false)
  const [newStaffName, setNewStaffName] = useState("")
  const [newStaffLevel, setNewStaffLevel] = useState<"SENIOR" | "JUNIOR" | "SUPPORTER">("JUNIOR")
  const [newStaffArea, setNewStaffArea] = useState("Kalanki")
  const [newStaffExt, setNewStaffExt] = useState("")
  const [creatingStaff, setCreatingStaff] = useState(false)
  const [selectedItem, setSelectedItem] = useState<any | null>(null)
  const [selectedHierarchy, setSelectedHierarchy] = useState<HierarchySummary | null>(null)
  const [selectedCableId, setSelectedCableId] = useState<string | null>(null)
  const [activeTraceSummary, setActiveTraceSummary] = useState<{ upstreamCount: number; downstreamCount: number } | null>(null)
  const [hoveredName, setHoveredName] = useState<string | null>(null)
  const [tileLoading, setTileLoading] = useState(false)
  const [zoomHud, setZoomHud] = useState<{ altMeters: number; lodZoom: number }>({ altMeters: 420, lodZoom: 17 })

  const [measurePts3D, setMeasurePts3D] = useState<[number, number][]>([])
  const [measureDone3D, setMeasureDone3D] = useState(false)
  const measureDoneRef = useRef(false)
  measureDoneRef.current = measureDone3D
  const [ctxMenu3D, setCtxMenu3D] = useState<{ x: number; y: number; coords: [number, number] } | null>(null)

  const detailedMeasure3D = useMemo(() => computeDetailedMeasurement(measurePts3D), [measurePts3D])

  const visibleDevices = useMemo(() => {
    return displacedDevices.filter((item) => {
      const dev = item.raw
      const kind = String(dev.nodeType || "ONT").toUpperCase()
      const isMdb = kind === "SPLITTER" && String(dev.subKind || "").toUpperCase() === "MDB"
      if (kind === "OLT") return layers.olt
      if (kind === "SPLITTER") return isMdb ? layers.mdb : layers.fdb
      return layers.ont
    })
  }, [displacedDevices, layers])

  const visibleCustomNodes = useMemo(
    () => (layers.customNodes ? customNodes : []),
    [customNodes, layers.customNodes]
  )

  const visibleRoutes = useMemo(
    () => (layers.customRoutes ? routes : []),
    [routes, layers.customRoutes]
  )

  const visibleConnections = useMemo(() => {
    return autoConnections.filter((c) => {
      if (c.tier === "backbone") return layers.backbone
      if (c.tier === "distribution") return layers.distribution
      return layers.drop
    })
  }, [autoConnections, layers])

  // True Metric Projection Origin = Median (p50) of devices so outlier districts NEVER crush local street scale!
  const origin = useMemo(() => {
    const lats: number[] = []
    const lngs: number[] = []
    visibleDevices.forEach((d) => {
      const [la, lo] = d.displayCoords
      if (Number.isFinite(la) && Number.isFinite(lo)) {
        lats.push(la)
        lngs.push(lo)
      }
    })
    if (lats.length === 0) {
      visibleCustomNodes.forEach((n) => {
        const la = Number(n.latitude)
        const lo = Number(n.longitude)
        if (Number.isFinite(la) && Number.isFinite(lo)) {
          lats.push(la)
          lngs.push(lo)
        }
      })
    }
    if (lats.length === 0) {
      return { lat: 27.6905, lng: 85.255 }
    }
    lats.sort((a, b) => a - b)
    lngs.sort((a, b) => a - b)
    const mid = Math.floor(lats.length / 2)
    return { lat: lats[mid], lng: lngs[mid] }
  }, [visibleDevices, visibleCustomNodes])

  // Compute BOTH upstream (to OLT) and downstream (to child splitters / ONTs) connection IDs for ANY clicked device!
  const computeDeviceConnectionChain = (dev: any): { upstream: Set<string>; downstream: Set<string> } => {
    const upstream = new Set<string>()
    const downstream = new Set<string>()
    if (!dev) return { upstream, downstream }

    const kind = String(dev.nodeType || "").toUpperCase()
    if (kind === "ONT") {
      const dropConn = autoConnections.find(
        (c) =>
          c.tier === "drop" &&
          ((dev.customerUniqueId && c.customerUniqueId === dev.customerUniqueId) ||
            (dev.dbId && c.customerId === dev.dbId) ||
            (dev.name && c.toName === dev.name))
      )
      if (dropConn) {
        upstream.add(dropConn.id)
        if (dropConn.splitterId) {
          const distConn = autoConnections.find((c) => c.tier === "distribution" && c.splitterId === dropConn.splitterId)
          if (distConn) {
            upstream.add(distConn.id)
            const mdbDev = displacedDevices.find(
              (d) =>
                d.raw.nodeType === "SPLITTER" &&
                (d.raw.name === distConn.fromName || d.raw.details?.splitterId === distConn.fromName)
            )?.raw
            if (mdbDev?.dbId) {
              const backConn = autoConnections.find((c) => c.tier === "backbone" && c.splitterId === mdbDev.dbId)
              if (backConn) upstream.add(backConn.id)
            }
          } else {
            const backConn = autoConnections.find((c) => c.tier === "backbone" && c.splitterId === dropConn.splitterId)
            if (backConn) upstream.add(backConn.id)
          }
        }
      }
    } else if (kind === "SPLITTER") {
      const spDbId = dev.dbId
      const spName = dev.name
      const spCode = dev.details?.splitterId
      // Upstream: FDB -> MDB -> OLT (or MDB -> OLT)
      const distConn = autoConnections.find((c) => c.tier === "distribution" && c.splitterId === spDbId)
      if (distConn) {
        upstream.add(distConn.id)
        const mdbDev = displacedDevices.find(
          (d) =>
            d.raw.nodeType === "SPLITTER" &&
            (d.raw.name === distConn.fromName || d.raw.details?.splitterId === distConn.fromName)
        )?.raw
        if (mdbDev?.dbId) {
          const backConn = autoConnections.find((c) => c.tier === "backbone" && c.splitterId === mdbDev.dbId)
          if (backConn) upstream.add(backConn.id)
        }
      } else {
        const backConn = autoConnections.find((c) => c.tier === "backbone" && c.splitterId === spDbId)
        if (backConn) upstream.add(backConn.id)
      }
      // Downstream: child splitters & connected ONT drops from this splitter
      for (const c of autoConnections) {
        if (c.tier === "drop" && (c.splitterId === spDbId || (spName && c.fromName === spName))) {
          downstream.add(c.id)
        } else if (
          c.tier === "distribution" &&
          ((spName && c.fromName === spName) || (spCode && c.fromName === spCode))
        ) {
          downstream.add(c.id)
        }
      }
    } else if (kind === "OLT") {
      for (const c of autoConnections) {
        if (c.oltId === dev.dbId || (dev.name && c.fromName === dev.name)) {
          downstream.add(c.id)
        }
      }
    }

    return { upstream, downstream }
  }

  const computeLocalHierarchy = (dev: any): HierarchySummary | null => {
    if (!dev) return null
    const segments: HierarchySegment[] = []
    const findDevCoords = (id?: string, name?: string): [number, number] | null => {
      const m = displacedDevices.find(
        (d) => (id && d.raw.id === id) || (name && (d.raw.name === name || d.raw.details?.splitterId === name))
      )
      return m ? m.displayCoords : null
    }

    const calcConnMeters = (conn: any, fallbackFrom: [number, number] | null, fallbackTo: [number, number] | null) => {
      if (Array.isArray(conn?.roadPath) && conn.roadPath.length >= 2) {
        let sum = 0
        for (let i = 1; i < conn.roadPath.length; i += 1) {
          sum += haversineMeters(conn.roadPath[i - 1], conn.roadPath[i])
        }
        return Math.round(sum)
      }
      const f = conn?.resolvedFrom || conn?.from || fallbackFrom
      const t = conn?.resolvedTo || conn?.to || fallbackTo
      if (Array.isArray(f) && f.length >= 2 && Array.isArray(t) && t.length >= 2) {
        return Math.round(haversineMeters([Number(f[0]), Number(f[1])], [Number(t[0]), Number(t[1])]))
      }
      return 0
    }

    if (String(dev.nodeType || "").toUpperCase() === "ONT" && dev.customerUniqueId) {
      const dropConn = autoConnections.find((c) => c.tier === "drop" && c.customerUniqueId === dev.customerUniqueId)
      if (dropConn) {
        const splitterDev = dropConn.splitterId
          ? displacedDevices.find((d) => d.raw.id === `splitter-${dropConn.splitterId}`)?.raw
          : null
        const dropMeters = calcConnMeters(dropConn, null, dev.coords || null)
        segments.push({
          fromLabel: dev.name || "Customer ONT",
          toLabel: splitterDev?.name || dropConn.fromName || "Splitter (FDB)",
          tier: "drop",
          distanceMeters: dropMeters,
          meta: dev.splitterPort ? `Port ${dev.splitterPort}` : "Drop",
          coreColor: dropConn.coreColor || null,
        })

        if (dropConn.splitterId) {
          const distConn = autoConnections.find((c) => c.tier === "distribution" && c.splitterId === dropConn.splitterId)
          if (distConn) {
            const mdbDev = displacedDevices.find(
              (d) => d.raw.nodeType === "SPLITTER" && (d.raw.name === distConn.fromName || d.raw.details?.splitterId === distConn.fromName)
            )?.raw
            segments.push({
              fromLabel: splitterDev?.name || "FDB",
              toLabel: mdbDev?.name || distConn.fromName || "Master (MDB)",
              tier: "distribution",
              distanceMeters: calcConnMeters(distConn, findDevCoords(mdbDev?.id), findDevCoords(splitterDev?.id)),
              meta: "FDB → MDB",
              coreColor: distConn.coreColor || splitterDev?.details?.upstreamCoreColor || null,
            })
            if (mdbDev?.dbId) {
              const backConn = autoConnections.find((c) => c.tier === "backbone" && c.splitterId === mdbDev.dbId)
              if (backConn) {
                segments.push({
                  fromLabel: mdbDev.name,
                  toLabel: backConn.fromName || dev.details?.olt || "OLT",
                  tier: "backbone",
                  distanceMeters: calcConnMeters(backConn, null, findDevCoords(mdbDev.id)),
                  meta: mdbDev.details?.oltPort ? `PON ${mdbDev.details.oltPort}` : "MDB → OLT",
                  coreColor: backConn.coreColor || mdbDev.details?.upstreamCoreColor || null,
                })
              }
            }
          } else {
            const backConn = autoConnections.find((c) => c.tier === "backbone" && c.splitterId === dropConn.splitterId)
            if (backConn) {
              segments.push({
                fromLabel: splitterDev?.name || "Splitter",
                toLabel: backConn.fromName || dev.details?.olt || "OLT",
                tier: "backbone",
                distanceMeters: calcConnMeters(backConn, null, findDevCoords(splitterDev?.id)),
                meta: "Splitter → OLT",
                coreColor: backConn.coreColor || null,
              })
            }
          }
        }
      }
    } else if (String(dev.nodeType || "").toUpperCase() === "SPLITTER" && dev.dbId) {
      const distConn = autoConnections.find((c) => c.tier === "distribution" && c.splitterId === dev.dbId)
      if (distConn) {
        const mdbDev = displacedDevices.find(
          (d) => d.raw.nodeType === "SPLITTER" && (d.raw.name === distConn.fromName || d.raw.details?.splitterId === distConn.fromName)
        )?.raw
        segments.push({
          fromLabel: dev.name,
          toLabel: mdbDev?.name || distConn.fromName || "Master (MDB)",
          tier: "distribution",
          distanceMeters: calcConnMeters(distConn, findDevCoords(mdbDev?.id), dev.coords || null),
          meta: "FDB → MDB",
          coreColor: distConn.coreColor || dev.details?.upstreamCoreColor || null,
        })
        if (mdbDev?.dbId) {
          const backConn = autoConnections.find((c) => c.tier === "backbone" && c.splitterId === mdbDev.dbId)
          if (backConn) {
            segments.push({
              fromLabel: mdbDev.name,
              toLabel: backConn.fromName || "OLT",
              tier: "backbone",
              distanceMeters: calcConnMeters(backConn, null, findDevCoords(mdbDev.id)),
              meta: "MDB → OLT",
              coreColor: backConn.coreColor || null,
            })
          }
        }
      } else {
        const backConn = autoConnections.find((c) => c.tier === "backbone" && c.splitterId === dev.dbId)
        if (backConn) {
          segments.push({
            fromLabel: dev.name,
            toLabel: backConn.fromName || "OLT",
            tier: "backbone",
            distanceMeters: calcConnMeters(backConn, null, dev.coords || null),
            meta: "MDB → OLT",
            coreColor: backConn.coreColor || null,
          })
        }
      }
    }

    if (segments.length === 0) return null
    const totalMeters = segments.reduce((acc, s) => acc + s.distanceMeters, 0)
    const estimatedLossDb = Number(((totalMeters / 1000) * 0.25).toFixed(2))
    return { segments, totalMeters, estimatedLossDb }
  }

  useEffect(() => {
    const ctrl = controlsRef.current
    if (!ctrl) return
    if (navMode === "orbit") {
      ctrl.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      }
    } else {
      ctrl.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE,
      }
    }
  }, [navMode])

  useEffect(() => {
    if (!focusTarget) return
    activeFocusCoordsRef.current = [focusTarget.lat, focusTarget.lng]
    if (focusTarget.item) {
      setSelectedItem(focusTarget.item)
      setSelectedCableId(null)
      setSelectedHierarchy(focusTarget.hierarchy ?? computeLocalHierarchy(focusTarget.item))
      const chain = computeDeviceConnectionChain(focusTarget.item)
      applyHighlightFnRef.current?.(chain.upstream, chain.downstream)
      setActiveTraceSummary(
        chain.upstream.size + chain.downstream.size > 0
          ? { upstreamCount: chain.upstream.size, downstreamCount: chain.downstream.size }
          : null
      )
    }
    if (!projectFnRef.current || !cameraRef.current || !controlsRef.current) return
    const [x, z] = projectFnRef.current(focusTarget.lat, focusTarget.lng)
    if (!Number.isFinite(x) || !Number.isFinite(z)) return

    // Fly cleanly to 75m street-level inspection view of the focused ONT/Splitter!
    const endTarget = new THREE.Vector3(x, 4, z)
    const endPos = new THREE.Vector3(x + 42, 68, z + 78)
    flyAnimRef.current = { endPos, endTarget, active: true }
    lastCameraRef.current = {
      pos: [endPos.x, endPos.y, endPos.z],
      target: [endTarget.x, endTarget.y, endTarget.z],
    }

    if (selectionRingRef.current) {
      selectionRingRef.current.position.set(x, 0.35, z)
      selectionRingRef.current.visible = true
    }
    if (selectionBeamRef.current) {
      selectionBeamRef.current.position.set(x, 16, z)
      selectionBeamRef.current.visible = true
    }
  }, [focusTarget])

  useEffect(() => {
    const grp = measureGroupRef.current
    const proj = projectFnRef.current
    if (!grp || !proj) return
    while (grp.children.length > 0) {
      grp.remove(grp.children[0])
    }
    if (measurePts3D.length === 0) return

    const vecs: THREE.Vector3[] = []
    const pinGeo = new THREE.SphereGeometry(1.6, 12, 12)
    const pinMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.7 })

    measurePts3D.forEach(([la, lo], idx) => {
      const [x, z] = proj(la, lo)
      const pt = new THREE.Vector3(x, 5, z)
      vecs.push(pt)
      const pin = new THREE.Mesh(pinGeo, pinMat)
      pin.position.copy(pt)
      grp.add(pin)

      const label = makeTextSprite(`P${idx + 1}`, "#ffffff", "rgba(217,119,6,0.95)", true)
      if (label) {
        label.position.set(x, 11, z)
        grp.add(label)
      }
    })

    if (vecs.length >= 2) {
      const curve = new THREE.CatmullRomCurve3(vecs)
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, Math.max(12, vecs.length * 10), 0.65, 8, false),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.55 })
      )
      grp.add(tube)
    }
  }, [measurePts3D])

  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    const width = container.clientWidth || 1000
    const height = container.clientHeight || 640

    // TRUE METRIC PROJECTION: 1 Three.js world unit = 1 REAL-WORLD METER!
    const metersPerDegLat = 111320
    const metersPerDegLng = 111320 * Math.cos((origin.lat * Math.PI) / 180)
    const project = (lat: number, lng: number): [number, number] => [
      (lng - origin.lng) * metersPerDegLng,
      -(lat - origin.lat) * metersPerDegLat,
    ]
    const unproject = (x: number, z: number): [number, number] => [
      origin.lat - z / metersPerDegLat,
      origin.lng + x / metersPerDegLng,
    ]
    projectFnRef.current = project
    unprojectFnRef.current = unproject

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(isDark ? "#0b1120" : "#dbeafe")
    scene.fog = new THREE.FogExp2(isDark ? "#0b1120" : "#dbeafe", 0.000018)

    // Near 1.5m -> Far 250km so street closeups (8m) AND full district views (100km) both render razor sharp!
    const camera = new THREE.PerspectiveCamera(45, width / height, 1.5, 250000)
    if (lastCameraRef.current) {
      camera.position.set(...lastCameraRef.current.pos)
    } else {
      camera.position.set(0, 380, 520)
    }
    cameraRef.current = camera

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", logarithmicDepthBuffer: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    container.innerHTML = ""
    container.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.enablePan = true
    controls.screenSpacePanning = false
    controls.panSpeed = 1.6
    controls.zoomSpeed = 1.45
    controls.rotateSpeed = 0.75
    controls.maxPolarAngle = Math.PI / 2 - 0.025
    controls.minDistance = 8 // 8 real meters — true street-level closeup!
    controls.maxDistance = 120000 // 120 km nationwide view
    if (lastCameraRef.current) {
      controls.target.set(...lastCameraRef.current.target)
    } else {
      controls.target.set(0, 3, 0)
    }
    controls.mouseButtons =
      navModeRef.current === "orbit"
        ? { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
        : { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }
    controlsRef.current = controls

    const onControlStart = () => {
      flyAnimRef.current.active = false
    }
    const onControlChange = () => {
      lastCameraRef.current = {
        pos: [camera.position.x, camera.position.y, camera.position.z],
        target: [controls.target.x, controls.target.y, controls.target.z],
      }
    }
    controls.addEventListener("start", onControlStart)
    controls.addEventListener("change", onControlChange)

    const hemi = new THREE.HemisphereLight(0xffffff, isDark ? 0x1e293b : 0x64748b, 1.1)
    scene.add(hemi)

    const sun = new THREE.DirectionalLight(0xffffff, 1.0)
    sun.position.set(600, 1200, 500)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.camera.near = 50
    sun.shadow.camera.far = 4000
    const dShadow = 1400
    sun.shadow.camera.left = -dShadow
    sun.shadow.camera.right = dShadow
    sun.shadow.camera.top = dShadow
    sun.shadow.camera.bottom = -dShadow
    scene.add(sun)

    // Wide ground base backdrop
    const skirtMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(400000, 400000),
      new THREE.MeshStandardMaterial({ color: isDark ? 0x0f172a : 0xcbd5c0, roughness: 1, metalness: 0 })
    )
    skirtMesh.rotation.x = -Math.PI / 2
    skirtMesh.position.y = -0.6
    scene.add(skirtMesh)

    // ─── SEAMLESS 2-TIER DYNAMIC HD TILE ENGINE (ALWAYS COVERS ENTIRE VIEWPORT AT Z11–Z19!) ───
    const TILE_PX = 256
    const tileImageCache = new Map<string, HTMLImageElement>()
    let cancelled = false

    const createTileLayer = (gridSide: number, yPos: number, polyOffset: number) => {
      const canvas = document.createElement("canvas")
      canvas.width = gridSide * TILE_PX
      canvas.height = gridSide * TILE_PX
      const ctx = canvas.getContext("2d")
      const tex = new THREE.CanvasTexture(canvas)
      tex.minFilter = THREE.LinearMipmapLinearFilter
      tex.magFilter = THREE.LinearFilter
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.94,
          metalness: 0.02,
          polygonOffset: true,
          polygonOffsetFactor: polyOffset,
        })
      )
      mesh.rotation.x = -Math.PI / 2
      mesh.position.y = yPos
      mesh.receiveShadow = true
      mesh.visible = false
      scene.add(mesh)
      return { canvas, ctx, tex, mesh, gridSide, lastKey: "", reqId: 0 }
    }

    // Wide background ring (7x7 at z-2) + Sharp foreground viewport (7x7 at exact z = 11..19)
    const wideLayer = createTileLayer(7, -0.25, 2)
    const sharpLayer = createTileLayer(7, 0.0, -1)

    const loadTileLayer = (
      layer: ReturnType<typeof createTileLayer>,
      targetLat: number,
      targetLng: number,
      targetZoom: number,
      showSpinner = false
    ) => {
      const zClamped = Math.max(10, Math.min(19, targetZoom))
      const cTx = Math.floor(lon2tile(targetLng, zClamped))
      const cTy = Math.floor(lat2tile(targetLat, zClamped))
      const key = `${groundStyle}:${zClamped}:${cTx}:${cTy}`
      if (key === layer.lastKey) return
      layer.lastKey = key

      const half = Math.floor(layer.gridSide / 2)
      const minTx = cTx - half
      const maxTx = minTx + layer.gridSide
      const minTy = cTy - half
      const maxTy = minTy + layer.gridSide

      const west = tile2lon(minTx, zClamped)
      const east = tile2lon(maxTx, zClamped)
      const north = tile2lat(minTy, zClamped)
      const south = tile2lat(maxTy, zClamped)

      const [x1, z1] = project(north, west)
      const [x2, z2] = project(south, east)
      const patchW = Math.abs(x2 - x1)
      const patchH = Math.abs(z2 - z1)
      if (!Number.isFinite(patchW) || !Number.isFinite(patchH) || patchW < 1 || patchH < 1) return

      const reqId = ++layer.reqId
      if (showSpinner) setTileLoading(true)
      const promises: Promise<void>[] = []

      for (let dx = 0; dx < layer.gridSide; dx += 1) {
        for (let dy = 0; dy < layer.gridSide; dy += 1) {
          const tx = minTx + dx
          const ty = minTy + dy
          const url =
            groundStyle === "satellite"
              ? `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zClamped}/${ty}/${tx}`
              : `https://tile.openstreetmap.org/${zClamped}/${tx}/${ty}.png`
          if (tileImageCache.has(url)) {
            promises.push(Promise.resolve())
          } else {
            promises.push(
              new Promise<void>((resolve) => {
                const img = new Image()
                img.crossOrigin = "anonymous"
                img.onload = () => {
                  tileImageCache.set(url, img)
                  resolve()
                }
                img.onerror = () => resolve()
                img.src = url
              })
            )
          }
        }
      }

      Promise.all(promises).then(() => {
        if (cancelled) return
        if (showSpinner) setTileLoading(false)
        if (reqId !== layer.reqId || !layer.ctx) return
        layer.ctx.fillStyle = isDark ? "#0f172a" : "#cbd5c0"
        layer.ctx.fillRect(0, 0, layer.canvas.width, layer.canvas.height)
        let drawn = 0
        for (let dx = 0; dx < layer.gridSide; dx += 1) {
          for (let dy = 0; dy < layer.gridSide; dy += 1) {
            const tx = minTx + dx
            const ty = minTy + dy
            const url =
              groundStyle === "satellite"
                ? `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zClamped}/${ty}/${tx}`
                : `https://tile.openstreetmap.org/${zClamped}/${tx}/${ty}.png`
            const img = tileImageCache.get(url)
            if (img) {
              layer.ctx.drawImage(img, dx * TILE_PX, dy * TILE_PX, TILE_PX, TILE_PX)
              drawn += 1
            }
          }
        }
        if (drawn > 0) {
          layer.mesh.position.set((x1 + x2) / 2, layer.mesh.position.y, (z1 + z2) / 2)
          layer.mesh.scale.set(patchW, patchH, 1)
          layer.tex.needsUpdate = true
          layer.mesh.visible = true
        }
      })
    }

    let tileUpdateTimer: number | null = null
    const scheduleTileUpdate = () => {
      if (tileUpdateTimer !== null) window.clearTimeout(tileUpdateTimer)
      tileUpdateTimer = window.setTimeout(() => {
        const altMeters = Math.max(4, Math.round(camera.position.y))
        const targetZoom = pickLodZoomFromAlt(altMeters)
        setZoomHud({ altMeters, lodZoom: targetZoom })
        const [tLat, tLng] = unproject(controls.target.x, controls.target.z)
        if (Number.isFinite(tLat) && Number.isFinite(tLng)) {
          loadTileLayer(wideLayer, tLat, tLng, Math.max(10, targetZoom - 2), false)
          loadTileLayer(sharpLayer, tLat, tLng, targetZoom, true)
        }
      }, 120)
    }

    // Selection marker ring & beam (real-world meter scale)
    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 5.2, 32),
      new THREE.MeshBasicMaterial({ color: 0xec4899, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    )
    selRing.rotation.x = -Math.PI / 2
    selRing.position.y = 0.35
    selRing.visible = false
    scene.add(selRing)
    selectionRingRef.current = selRing

    const selBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.55, 32, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xec4899, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    )
    selBeam.position.y = 16
    selBeam.visible = false
    scene.add(selBeam)
    selectionBeamRef.current = selBeam

    if (activeFocusCoordsRef.current) {
      const [fx, fz] = project(activeFocusCoordsRef.current[0], activeFocusCoordsRef.current[1])
      if (Number.isFinite(fx) && Number.isFinite(fz)) {
        selRing.position.set(fx, 0.35, fz)
        selRing.visible = true
        selBeam.position.set(fx, 16, fz)
        selBeam.visible = true
      }
    }

    const measureGroup = new THREE.Group()
    scene.add(measureGroup)
    measureGroupRef.current = measureGroup

    // ─── REAL-WORLD METRIC TELECOM ASSETS (1 unit = 1 meter! Clean, natural, ZERO overlapping blocks!) ───
    const pickables: THREE.Object3D[] = []
    const labelSprites: THREE.Sprite[] = []

    const poleGeo = new THREE.CylinderGeometry(0.18, 0.28, 9.0, 10)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.35 })
    const fdbBoxGeo = new THREE.BoxGeometry(1.4, 1.8, 1.0)
    const mdbBoxGeo = new THREE.BoxGeometry(2.1, 2.6, 1.4)
    const oltTowerGeo = new THREE.BoxGeometry(5.2, 13.0, 5.2)
    const oltCollarGeo = new THREE.BoxGeometry(5.6, 1.1, 5.6)
    const houseGeo = new THREE.BoxGeometry(3.2, 2.5, 3.2)
    const roofGeo = new THREE.ConeGeometry(2.6, 1.6, 4)
    const beaconGeo = new THREE.SphereGeometry(0.75, 12, 12)

    const oltMat = new THREE.MeshStandardMaterial({ color: 0x4f46e5, emissive: 0x312e81, emissiveIntensity: 0.28, roughness: 0.35 })
    const mdbMat = new THREE.MeshStandardMaterial({ color: 0x7c3aed, emissive: 0x4c1d95, emissiveIntensity: 0.28, roughness: 0.38 })
    const fdbMat = new THREE.MeshStandardMaterial({ color: 0x0891b2, emissive: 0x155e75, emissiveIntensity: 0.25, roughness: 0.38 })
    const hlMat = new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.65, roughness: 0.25 })
    const houseMat = new THREE.MeshStandardMaterial({ color: isDark ? 0x475569 : 0xf8fafc, roughness: 0.6 })
    const roofMat = new THREE.MeshStandardMaterial({ color: isDark ? 0x64748b : 0x94a3b8, roughness: 0.65 })
    const onlineLedMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.9 })
    const offlineLedMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0xe11d48, emissiveIntensity: 0.9 })

    visibleDevices.forEach((item, idx) => {
      const dev = item.raw
      const [x, z] = project(item.displayCoords[0], item.displayCoords[1])
      if (!Number.isFinite(x) || !Number.isFinite(z)) return

      const kind = String(dev.nodeType || "ONT").toUpperCase()
      const isMdb = kind === "SPLITTER" && String(dev.subKind || "").toUpperCase() === "MDB"
      const isOnline = ["online", "active"].includes(String(dev.status || "").toLowerCase())
      const isHighlighted = Boolean(highlightedNodeIds?.has(dev.id))
      const isSelectedNode = Boolean(selectedItem && selectedItem.id === dev.id)

      const group = new THREE.Group()
      group.position.set(x, 0, z)
      const pickData = { payload: dev, coords: item.displayCoords, worldPos: new THREE.Vector3(x, 0, z) }

      if (kind === "OLT") {
        const tower = new THREE.Mesh(oltTowerGeo, isHighlighted ? hlMat : oltMat)
        tower.position.y = 6.5
        tower.castShadow = true
        tower.userData = pickData
        group.add(tower)
        pickables.push(tower)

        const collar = new THREE.Mesh(oltCollarGeo, isOnline ? onlineLedMat : offlineLedMat)
        collar.position.y = 12.4
        group.add(collar)

        if (labelMode !== "off") {
          const sp = makeTextSprite(`OLT · ${dev.name}`, "#ffffff", "rgba(79,70,229,0.95)", false)
          if (sp) {
            sp.position.set(x, 16.5, z)
            sp.userData.baseY = 16.5
            scene.add(sp)
            labelSprites.push(sp)
          }
        }
      } else if (kind === "SPLITTER") {
        const pole = new THREE.Mesh(poleGeo, poleMat)
        pole.position.y = 4.5
        pole.castShadow = true
        pole.userData = pickData
        group.add(pole)
        pickables.push(pole)

        const box = new THREE.Mesh(isMdb ? mdbBoxGeo : fdbBoxGeo, isHighlighted ? hlMat : isMdb ? mdbMat : fdbMat)
        box.position.y = isMdb ? 9.6 : 9.0
        box.castShadow = true
        box.userData = pickData
        group.add(box)
        pickables.push(box)

        const showThisLabel =
          labelMode === "all"
            ? isMdb || isHighlighted || isSelectedNode
            : labelMode === "smart" && (isHighlighted || isSelectedNode)
        if (showThisLabel) {
          const sp = makeTextSprite(
            `${isMdb ? "MDB" : "FDB"} · ${dev.name}`,
            "#ffffff",
            isHighlighted ? "rgba(219,39,119,0.96)" : isMdb ? "rgba(124,58,237,0.94)" : "rgba(8,145,178,0.94)",
            true
          )
          if (sp) {
            const by = isMdb ? 13.5 : 12.2
            sp.position.set(x, by, z)
            sp.userData.baseY = by
            scene.add(sp)
            labelSprites.push(sp)
          }
        }
      } else {
        const house = new THREE.Mesh(houseGeo, isHighlighted ? hlMat : houseMat)
        house.position.y = 1.25
        house.castShadow = true
        house.userData = pickData
        group.add(house)
        pickables.push(house)

        const roof = new THREE.Mesh(roofGeo, roofMat)
        roof.position.y = 3.3
        roof.rotation.y = Math.PI / 4
        roof.userData = pickData
        group.add(roof)
        pickables.push(roof)

        const beacon = new THREE.Mesh(beaconGeo, isOnline ? onlineLedMat : offlineLedMat)
        beacon.position.y = 4.65
        beacon.userData = pickData
        group.add(beacon)
        pickables.push(beacon)

        const showOntLabel =
          labelMode === "all"
            ? idx < 60
            : labelMode === "smart" && (isHighlighted || isSelectedNode)
        if (showOntLabel) {
          const sp = makeTextSprite(
            dev.name,
            "#ffffff",
            isHighlighted ? "rgba(219,39,119,0.96)" : isOnline ? "rgba(16,185,129,0.95)" : "rgba(225,29,72,0.95)",
            true
          )
          if (sp) {
            sp.position.set(x, 7.6, z)
            sp.userData.baseY = 7.6
            scene.add(sp)
            labelSprites.push(sp)
          }
        }
      }

      scene.add(group)
    })

    visibleCustomNodes.forEach((node) => {
      const [x, z] = project(Number(node.latitude), Number(node.longitude))
      if (!Number.isFinite(x) || !Number.isFinite(z)) return
      const group = new THREE.Group()
      group.position.set(x, 0, z)
      const pickData = {
        payload: {
          id: `custom-${node.id}`,
          source: "CUSTOM_GIS",
          nodeType: node.nodeType,
          name: node.name,
          status: "active",
          details: { ratio: node.splitterRatio, ports: node.portCount, address: node.address },
        },
        coords: [Number(node.latitude), Number(node.longitude)],
        worldPos: new THREE.Vector3(x, 0, z),
      }
      const pole = new THREE.Mesh(poleGeo, poleMat)
      pole.position.y = 4.5
      pole.userData = pickData
      group.add(pole)
      pickables.push(pole)

      const cap = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.6),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.45 })
      )
      cap.position.y = 10.2
      cap.userData = pickData
      group.add(cap)
      pickables.push(cap)

      if (labelMode === "all") {
        const sp = makeTextSprite(`${node.nodeType} · ${node.name}`, "#ffffff", "rgba(217,119,6,0.94)", true)
        if (sp) {
          sp.position.set(x, 14, z)
          sp.userData.baseY = 14
          scene.add(sp)
          labelSprites.push(sp)
        }
      }
      scene.add(group)
    })

    // ─── NATURAL ROUND METRIC AERIAL FIBER CABLES + INSTANT CLICK-TO-TRACE HIGHLIGHTING ───
    const cablesGroup = new THREE.Group()
    scene.add(cablesGroup)
    const chainHighlightGroup = new THREE.Group()
    scene.add(chainHighlightGroup)
    chainHighlightGroupRef.current = chainHighlightGroup

    const cableRecords = new Map<string, CableRecord>()
    cableRecordsRef.current = cableRecords

    const cableHitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    const pulseTrackers: Array<{ curve: THREE.CatmullRomCurve3; mesh: THREE.Mesh; speed: number; offset: number }> = []
    const pulseGeo = new THREE.SphereGeometry(0.45, 8, 8)
    const pulseMatCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    const pulseMatPink = new THREE.MeshBasicMaterial({ color: 0xf472b6 })

    // Instant 0ms highlight updater — lights up upstream (magenta) + downstream (cyan) chains & fades background!
    const applyConnectionHighlight = (primaryIds: Set<string>, secondaryIds: Set<string> = new Set()) => {
      while (chainHighlightGroup.children.length > 0) {
        chainHighlightGroup.remove(chainHighlightGroup.children[0])
      }
      const anyActive = primaryIds.size > 0 || secondaryIds.size > 0

      cableRecords.forEach((rec, cid) => {
        const mat = rec.tubeMesh.material as THREE.MeshStandardMaterial
        const isPrimary = primaryIds.has(cid)
        const isSecondary = !isPrimary && secondaryIds.has(cid)
        if (!anyActive) {
          mat.transparent = false
          mat.opacity = 1.0
          mat.emissiveIntensity = rec.baseEmissiveIntensity
        } else if (isPrimary || isSecondary) {
          mat.transparent = false
          mat.opacity = 1.0
          mat.emissiveIntensity = 0.75
        } else {
          mat.transparent = true
          mat.opacity = 0.18
          mat.emissiveIntensity = 0.04
        }
        mat.needsUpdate = true
      })

      const drawGlowTube = (cid: string, glowHex: number, pinHex: number, showMidBadge: boolean) => {
        const rec = cableRecords.get(cid)
        if (!rec || rec.pts3D.length < 2) return
        const lifted = rec.pts3D.map((p) => new THREE.Vector3(p.x, p.y + 0.35, p.z))
        const curve = new THREE.CatmullRomCurve3(lifted)
        const segs = Math.max(16, Math.min(96, lifted.length * 5))
        const glowMesh = new THREE.Mesh(
          new THREE.TubeGeometry(curve, segs, 0.22, 8, false),
          new THREE.MeshStandardMaterial({
            color: glowHex,
            emissive: glowHex,
            emissiveIntensity: 0.95,
            roughness: 0.2,
            metalness: 0.1,
          })
        )
        chainHighlightGroup.add(glowMesh)

        const pinGeo = new THREE.SphereGeometry(1.15, 12, 12)
        const startPin = new THREE.Mesh(pinGeo, new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.9 }))
        startPin.position.copy(lifted[0])
        chainHighlightGroup.add(startPin)

        const endPin = new THREE.Mesh(pinGeo, new THREE.MeshStandardMaterial({ color: pinHex, emissive: pinHex, emissiveIntensity: 0.9 }))
        endPin.position.copy(lifted[lifted.length - 1])
        chainHighlightGroup.add(endPin)

        if (showMidBadge) {
          const midPt = curve.getPointAt(0.5)
          const labelTxt = rec.payload?.details?.pathLength
            ? `${rec.payload.name} (${rec.payload.details.pathLength})`
            : rec.payload?.name || "Fiber Link"
          const sp = makeTextSprite(labelTxt, "#ffffff", "rgba(219,39,119,0.96)", false)
          if (sp) {
            sp.position.set(midPt.x, midPt.y + 4.5, midPt.z)
            chainHighlightGroup.add(sp)
          }
        }
      }

      primaryIds.forEach((cid) => drawGlowTube(cid, 0xff2e93, 0xec4899, primaryIds.size <= 3))
      secondaryIds.forEach((cid) => drawGlowTube(cid, 0x06b6d4, 0x0891b2, false))
    }
    applyHighlightFnRef.current = applyConnectionHighlight

    const add3DCable = (
      cableId: string,
      pts3D: THREE.Vector3[],
      colorHex: number,
      radius: number,
      animate = false,
      pulseMat = pulseMatCyan,
      cablePayload?: any,
      midCoords?: [number, number]
    ) => {
      if (pts3D.length < 2) return
      const curve = new THREE.CatmullRomCurve3(pts3D)
      const tubularSegs = Math.max(10, Math.min(56, pts3D.length * 4))
      const tubeGeo = new THREE.TubeGeometry(curve, tubularSegs, radius, 8, false)
      const baseEmissiveIntensity = 0.28
      const tubeMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: baseEmissiveIntensity,
        roughness: 0.34,
        metalness: 0.14,
        transparent: false,
        opacity: 1.0,
      })
      const tube = new THREE.Mesh(tubeGeo, tubeMat)
      cablesGroup.add(tube)

      if (cablePayload) {
        cableRecords.set(cableId, {
          id: cableId,
          pts3D,
          colorHex,
          tubeMesh: tube,
          baseOpacity: 1.0,
          baseEmissiveIntensity,
          payload: cablePayload,
        })
        // Invisible hit tube (2.2m radius) so slender natural aerial cables are effortless to hover & click!
        const hitTube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, Math.max(8, Math.min(28, pts3D.length * 2)), Math.max(1.8, radius * 6), 6, false),
          cableHitMat
        )
        const midVec = curve.getPointAt(0.5)
        hitTube.userData = {
          isCable: true,
          cableId,
          payload: cablePayload,
          coords: midCoords || unproject(midVec.x, midVec.z),
          worldPos: midVec.clone(),
        }
        cablesGroup.add(hitTube)
        pickables.push(hitTube)
      }

      if (animate && pulseTrackers.length < 56) {
        const pMesh = new THREE.Mesh(pulseGeo, pulseMat)
        cablesGroup.add(pMesh)
        pulseTrackers.push({
          curve,
          mesh: pMesh,
          speed: 0.18 + Math.random() * 0.12,
          offset: Math.random(),
        })
      }
    }

    const tierLaneCounters: Record<string, number> = {}
    visibleConnections.slice(0, 500).forEach((conn, connIdx) => {
      const fromPt = conn.resolvedFrom || conn.from
      const toPt = conn.resolvedTo || conn.to
      if (!Array.isArray(fromPt) || !Array.isArray(toPt)) return

      const laneKey = `${conn.tier}-${conn.fromName || conn.oltId || "root"}`
      const laneIdx = tierLaneCounters[laneKey] || 0
      tierLaneCounters[laneKey] = laneIdx + 1

      // Distinct pole-rack vertical & lateral separation (in real meters) -> ZERO overlap / ZERO Z-fighting!
      const rackLevel = (connIdx % 7) - 3
      const strandYOffset = rackLevel * 0.42
      const strandLatOffset = ((laneIdx % 5) - 2) * 0.85

      const y1Base = conn.tier === "backbone" ? 11.4 : conn.tier === "distribution" ? 9.6 : 8.8
      const y2Base = conn.tier === "drop" ? 4.5 : conn.tier === "distribution" ? 8.8 : 9.6
      const y1 = y1Base + (conn.tier === "drop" ? 0 : strandYOffset * 0.5)
      const y2 = y2Base + (conn.tier === "drop" ? 0 : strandYOffset * 0.5)

      const fallbackHex = conn.tier === "backbone" ? "#6366f1" : conn.tier === "distribution" ? "#8b5cf6" : "#10b981"
      const resolvedHexStr = conn.coreColor ? resolveFiberColorHex(conn.coreColor, fallbackHex) : fallbackHex
      const color = new THREE.Color(resolvedHexStr).getHex()
      const radius = conn.tier === "backbone" ? 0.14 : conn.tier === "distribution" ? 0.095 : 0.065

      const rawPath: [number, number][] =
        Array.isArray(conn.roadPath) && conn.roadPath.length >= 2
          ? conn.roadPath
          : Array.isArray(conn.curvedPath) && conn.curvedPath.length >= 2
            ? conn.curvedPath
            : [fromPt, toPt]

      let pathMeters = 0
      for (let i = 1; i < rawPath.length; i += 1) {
        pathMeters += haversineMeters(rawPath[i - 1], rawPath[i])
      }
      const directMeters = haversineMeters(fromPt, toPt)
      const loss1490 = Number(((pathMeters / 1000) * 0.25).toFixed(2))
      const midGeoPt = rawPath[Math.floor(rawPath.length / 2)] || fromPt

      const cablePayload = {
        id: `cable-${conn.id}`,
        cableId: conn.id,
        isCable: true,
        source: "FIBER_CABLE",
        nodeType: "CABLE",
        subKind: String(conn.tier || "fiber").toUpperCase(),
        name: conn.label || `${conn.fromName || "Source"} → ${conn.toName || "Target"}`,
        status: conn.status || "active",
        coords: midGeoPt,
        details: {
          from: conn.fromName || "Source",
          to: conn.toName || "Target",
          tier: String(conn.tier || "fiber").toUpperCase(),
          upstreamCoreColor: conn.coreColor || (conn.tier === "backbone" ? "Indigo" : conn.tier === "distribution" ? "Violet" : "Emerald"),
          pathType: Array.isArray(conn.roadPath) && conn.roadPath.length >= 2 ? "Road-Snapped Route" : "Curved Fiber Span",
          pathLength: formatDist(pathMeters),
          directSpan: formatDist(directMeters),
          recommendedReel: formatDist(Math.round(pathMeters * 1.1)),
          estAttenuation1490: `-${loss1490} dB`,
          waypoints: `${rawPath.length} pts`,
          ...(conn.splitterPort ? { splitterPort: `Port ${conn.splitterPort}` } : {}),
          ...(conn.oltPort ? { oltPort: String(conn.oltPort) } : {}),
          ...(conn.rxPower != null ? { rxPower: `${conn.rxPower} dBm` } : {}),
        },
      }

      if (rawPath.length > 2) {
        const step = Math.max(1, Math.floor(rawPath.length / 28))
        const sampled = rawPath.filter((_: any, i: number) => i === 0 || i === rawPath.length - 1 || i % step === 0)
        const [sx0, sz0] = project(sampled[0][0], sampled[0][1])
        const [ex0, ez0] = project(sampled[sampled.length - 1][0], sampled[sampled.length - 1][1])
        const dirLen = Math.hypot(ex0 - sx0, ez0 - sz0) || 1
        const perpX = -(ez0 - sz0) / dirLen
        const perpZ = (ex0 - sx0) / dirLen

        const vecs = sampled.map((pt: [number, number], idx: number) => {
          const [rx, rz] = project(pt[0], pt[1])
          const t = idx / Math.max(1, sampled.length - 1)
          const env = Math.sin(t * Math.PI)
          const naturalSag = -env * 0.9
          const y = idx === 0 ? y1 : idx === sampled.length - 1 ? y2 : y1 * (1 - t) + y2 * t + strandYOffset * env + naturalSag
          return new THREE.Vector3(rx + perpX * strandLatOffset * env, Math.max(3.2, y), rz + perpZ * strandLatOffset * env)
        })
        add3DCable(conn.id, vecs, color, radius, conn.tier === "backbone", pulseMatCyan, cablePayload, midGeoPt)
      } else {
        const [fx, fz] = project(fromPt[0], fromPt[1])
        const [tx, tz] = project(toPt[0], toPt[1])
        if (!Number.isFinite(fx) || !Number.isFinite(tx)) return
        const dirLen = Math.hypot(tx - fx, tz - fz) || 1
        const perpX = -(tz - fz) / dirLen
        const perpZ = (tx - fx) / dirLen
        const midSag = Math.max(3.5, (y1 + y2) / 2 - 1.1 + strandYOffset)
        const mid = new THREE.Vector3((fx + tx) / 2 + perpX * strandLatOffset, midSag, (fz + tz) / 2 + perpZ * strandLatOffset)
        add3DCable(
          conn.id,
          [new THREE.Vector3(fx, y1, fz), mid, new THREE.Vector3(tx, y2, tz)],
          color,
          radius,
          conn.tier === "backbone",
          pulseMatCyan,
          cablePayload,
          midGeoPt
        )
      }
    })

    visibleRoutes.forEach((rt, rtIdx) => {
      const pathPts = Array.isArray(rt.pathJson) ? rt.pathJson : []
      if (pathPts.length < 2) return
      const routeY = 10.5 + (rtIdx % 5) * 0.5
      const vecs = pathPts.map((pt: [number, number]) => {
        const [rx, rz] = project(pt[0], pt[1])
        return new THREE.Vector3(rx, routeY, rz)
      })
      let meters = Number(rt.lengthMeters || 0)
      if (!meters) {
        for (let i = 1; i < pathPts.length; i += 1) meters += haversineMeters(pathPts[i - 1], pathPts[i])
      }
      const midGeoPt = pathPts[Math.floor(pathPts.length / 2)] || pathPts[0]
      const routeId = `route-${rt.id}`
      const hex = rt.color ? new THREE.Color(String(rt.color)).getHex() : 0xec4899
      add3DCable(
        routeId,
        vecs,
        hex,
        0.16,
        true,
        pulseMatPink,
        {
          id: routeId,
          cableId: routeId,
          isCable: true,
          source: "GIS_ROUTE",
          nodeType: "ROUTE",
          subKind: String(rt.cableType || "TRUNK"),
          name: rt.name || `Fiber Route #${rt.id}`,
          status: "active",
          coords: midGeoPt,
          details: {
            cableType: rt.cableType || "TRUNK",
            cores: `${rt.usedCores || 0}/${rt.coreCount || 24} cores`,
            installType: rt.installType || "Aerial",
            pathLength: formatDist(meters),
            recommendedReel: formatDist(Math.round(meters * 1.1)),
            estAttenuation1490: `-${((meters / 1000) * 0.25).toFixed(2)} dB`,
            waypoints: `${pathPts.length} pts`,
          },
        },
        midGeoPt
      )
    })

    // Render Imported KMZ / KML routes & markers in 3D when KMZ layer is ON
    if (Array.isArray(kmzFeatures) && kmzFeatures.length > 0) {
      kmzFeatures.slice(0, 400).forEach((feat, kIdx) => {
        if (feat.type === "Line" && Array.isArray(feat.path) && feat.path.length >= 2) {
          const step = Math.max(1, Math.floor(feat.path.length / 32))
          const sampled = feat.path.filter((_: any, i: number) => i === 0 || i === feat.path.length - 1 || i % step === 0)
          const vecs = sampled.map((pt: [number, number]) => {
            const [rx, rz] = project(Number(pt[0]), Number(pt[1]))
            return new THREE.Vector3(rx, 6.2 + (kIdx % 3) * 0.25, rz)
          })
          const kmzId = `kmz-line-${feat._key || kIdx}`
          let meters = 0
          for (let i = 1; i < feat.path.length; i += 1) meters += haversineMeters(feat.path[i - 1], feat.path[i])
          const midPt = feat.path[Math.floor(feat.path.length / 2)]
          add3DCable(
            kmzId,
            vecs,
            0x14b8a6,
            0.12,
            false,
            pulseMatCyan,
            {
              id: kmzId,
              cableId: kmzId,
              isCable: true,
              source: "KMZ_IMPORT",
              nodeType: "KMZ_ROUTE",
              subKind: feat._fileName || "KMZ",
              name: feat.name || `KMZ Path #${kIdx + 1}`,
              status: "active",
              coords: midPt,
              details: {
                file: feat._fileName || "Imported KMZ",
                pathLength: formatDist(meters),
                waypoints: `${feat.path.length} pts`,
              },
            },
            midPt
          )
        } else if (feat.type === "Point" && Array.isArray(feat.coords)) {
          const [px, pz] = project(Number(feat.coords[0]), Number(feat.coords[1]))
          if (!Number.isFinite(px) || !Number.isFinite(pz)) return
          const marker = new THREE.Mesh(
            new THREE.CylinderGeometry(0.45, 0.45, 4.5, 8),
            new THREE.MeshStandardMaterial({ color: 0x14b8a6, emissive: 0x0f766e, emissiveIntensity: 0.35 })
          )
          marker.position.set(px, 2.25, pz)
          marker.userData = {
            payload: {
              id: `kmz-pt-${feat._key || kIdx}`,
              source: "KMZ_IMPORT",
              nodeType: "KMZ_NODE",
              subKind: feat._fileName || "KMZ",
              name: feat.name || `KMZ Point #${kIdx + 1}`,
              status: "active",
              coords: feat.coords,
              details: { file: feat._fileName || "Imported KMZ" },
            },
            coords: feat.coords,
            worldPos: new THREE.Vector3(px, 0, pz),
          }
          scene.add(marker)
          pickables.push(marker)
        }
      })
    }

    // Apply initial external trace highlight (from 2D sidebar ONT selection)
    if (highlightedConnIds && highlightedConnIds.size > 0) {
      applyConnectionHighlight(highlightedConnIds)
    }

    // ─── 3D SVG-TEXTURED AI FIELD STAFF CHARACTERS (REAL PATROL & FAULT DISPATCH) ───
    interface AiAgentTracker {
      agentId: number
      liveAction: string
      group: THREE.Group
      leftArm: THREE.Mesh
      rightArm: THREE.Mesh
      leftLeg: THREE.Mesh
      rightLeg: THREE.Mesh
      scanRing: THREE.Mesh
      phoneProp: THREE.Group
      emailProp: THREE.Group
      chatProp: THREE.Group
      splicerSpark: THREE.Mesh
      actionSprites: Record<string, THREE.Sprite>
      waypoints3D: THREE.Vector3[]
      wpIndex: number
      wpProgress: number
      isDispatched: boolean
      speedMetersPerSec: number
    }
    const aiAgentTrackers: AiAgentTracker[] = []
    aiAgentTrackersRef.current = aiAgentTrackers
    agentPosByIdRef.current.clear()

    const currentStaffList = aiFieldStaffRef.current
    if (showAiCrew && Array.isArray(currentStaffList) && currentStaffList.length > 0) {
      const legGeo = new THREE.BoxGeometry(0.42, 1.35, 0.42)
      const armGeo = new THREE.BoxGeometry(0.36, 1.25, 0.36)
      const torsoGeo = new THREE.BoxGeometry(1.15, 1.45, 0.65)
      const headGeo = new THREE.SphereGeometry(0.52, 14, 14)
      const helmetGeo = new THREE.SphereGeometry(0.6, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)
      const visorGeo = new THREE.BoxGeometry(0.76, 0.24, 0.25)
      const tabletGeo = new THREE.BoxGeometry(0.65, 0.45, 0.08)
      const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.6 })
      const helmetMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.25, roughness: 0.3 })
      const visorMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.85 })
      const tabletMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.45 })

      currentStaffList.forEach((agent, aIdx) => {
        const isFault = agent.state === "DISPATCHED_FAULT"
        const [ax, az] = project(Number(agent.latitude), Number(agent.longitude))
        if (!Number.isFinite(ax) || !Number.isFinite(az)) return

        const wpList: THREE.Vector3[] = Array.isArray(agent.patrolWaypoints)
          ? agent.patrolWaypoints
              .map((pt: [number, number]) => {
                const [wx, wz] = project(Number(pt[0]), Number(pt[1]))
                return Number.isFinite(wx) && Number.isFinite(wz) ? new THREE.Vector3(wx, 0, wz) : null
              })
              .filter(Boolean)
          : []
        if (wpList.length === 0) wpList.push(new THREE.Vector3(ax, 0, az))

        const agentGroup = new THREE.Group()
        agentGroup.position.set(ax, 0, az)
        // Slight scale-up so 3D technicians are cleanly visible at street & district altitudes
        agentGroup.scale.set(2.1, 2.1, 2.1)

        const agentPayload = {
          id: `ai-staff-${agent.agentId}`,
          isAiFieldStaff: true,
          source: "AI_FIELD_STAFF",
          nodeType: "AI_ENGINEER",
          subKind: isFault ? "INSPECTING FAULT" : "MONITORING",
          name: agent.name,
          status: agent.state,
          coords: [Number(agent.latitude), Number(agent.longitude)] as [number, number],
          agentData: agent,
          details: {
            role: agent.role,
            department: agent.department,
            sector: agent.sectorName,
            task: agent.currentTaskLabel,
            monitoredSplitters: agent.monitoredCounts?.splitters ?? 0,
            monitoredOnts: agent.monitoredCounts?.onts ?? 0,
            sectorIssues: agent.monitoredCounts?.issuesCount ?? 0,
          },
        }
        const pickData = { payload: agentPayload, coords: agentPayload.coords, worldPos: new THREE.Vector3(ax, 0, az) }

        const vestColor = agent.vestColor || "#0891b2"
        const accentColor = agent.accentColor || "#22d3ee"
        const vestMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(vestColor),
          emissive: new THREE.Color(vestColor),
          emissiveIntensity: 0.25,
          roughness: 0.45,
        })

        // Legs
        const leftLeg = new THREE.Mesh(legGeo, pantsMat)
        leftLeg.position.set(-0.28, 0.68, 0)
        leftLeg.castShadow = true
        leftLeg.userData = pickData
        agentGroup.add(leftLeg)
        pickables.push(leftLeg)

        const rightLeg = new THREE.Mesh(legGeo, pantsMat)
        rightLeg.position.set(0.28, 0.68, 0)
        rightLeg.castShadow = true
        rightLeg.userData = pickData
        agentGroup.add(rightLeg)
        pickables.push(rightLeg)

        // Safety Vest Torso
        const torso = new THREE.Mesh(torsoGeo, vestMat)
        torso.position.set(0, 2.08, 0)
        torso.castShadow = true
        torso.userData = pickData
        agentGroup.add(torso)
        pickables.push(torso)

        // Arms + OTDR Tablet in right hand
        const leftArm = new THREE.Mesh(armGeo, vestMat)
        leftArm.position.set(-0.8, 2.05, 0)
        leftArm.userData = pickData
        agentGroup.add(leftArm)
        pickables.push(leftArm)

        const rightArm = new THREE.Mesh(armGeo, vestMat)
        rightArm.position.set(0.8, 2.05, 0)
        rightArm.userData = pickData
        agentGroup.add(rightArm)

        const tablet = new THREE.Mesh(tabletGeo, tabletMat)
        tablet.position.set(0, -0.58, 0.24)
        tablet.rotation.x = -0.5
        rightArm.add(tablet)

        // Head + Hard Hat + Glowing AI Visor
        const head = new THREE.Mesh(headGeo, skinMat)
        head.position.set(0, 3.22, 0)
        head.userData = pickData
        agentGroup.add(head)
        pickables.push(head)

        const helmet = new THREE.Mesh(helmetGeo, helmetMat)
        helmet.position.set(0, 3.36, 0)
        helmet.userData = pickData
        agentGroup.add(helmet)
        pickables.push(helmet)

        const visor = new THREE.Mesh(visorGeo, visorMat)
        visor.position.set(0, 3.24, 0.45)
        agentGroup.add(visor)

        // Crisp SVG Portrait Badge floating beside/above technician
        const svgTex = makeSvgAiAgentBadgeTexture(vestColor, accentColor, isFault)
        const svgBadge = new THREE.Sprite(new THREE.SpriteMaterial({ map: svgTex, transparent: true, depthTest: false }))
        svgBadge.position.set(0, 4.95, 0)
        svgBadge.scale.set(1.75, 1.75, 1)
        svgBadge.userData = pickData
        agentGroup.add(svgBadge)
        pickables.push(svgBadge)

        // Ground Radar / Inspection Halo Ring
        const scanRing = new THREE.Mesh(
          new THREE.RingGeometry(1.1, 1.45, 32),
          new THREE.MeshBasicMaterial({
            color: isFault ? 0xf43f5e : 0x10b981,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.78,
          })
        )
        scanRing.rotation.x = -Math.PI / 2
        scanRing.position.y = 0.08
        agentGroup.add(scanRing)

        // 3D Live Action Props (Phone call, Email check, Chat bubble, Fiber splicer spark)
        const phoneProp = new THREE.Group()
        const phoneBody = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.34, 0.06),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x06b6d4, emissiveIntensity: 0.75 })
        )
        const callWave = new THREE.Mesh(
          new THREE.RingGeometry(0.28, 0.38, 20),
          new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
        )
        callWave.position.set(0.12, 0.15, 0)
        callWave.rotation.y = Math.PI / 2
        phoneProp.add(phoneBody, callWave)
        phoneProp.position.set(0.56, 3.15, 0.18)
        phoneProp.visible = false
        agentGroup.add(phoneProp)

        const emailProp = new THREE.Group()
        const envBody = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.44, 0.06),
          new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.85 })
        )
        emailProp.add(envBody)
        emailProp.position.set(0, 2.55, 0.95)
        emailProp.visible = false
        agentGroup.add(emailProp)

        const chatProp = new THREE.Group()
        const chatBubble = new THREE.Mesh(
          new THREE.BoxGeometry(0.7, 0.42, 0.14),
          new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x34d399, emissiveIntensity: 0.85 })
        )
        chatProp.add(chatBubble)
        chatProp.position.set(-0.95, 3.55, 0.25)
        chatProp.visible = false
        agentGroup.add(chatProp)

        const splicerSpark = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.95 })
        )
        splicerSpark.position.set(0.35, 1.85, 0.85)
        splicerSpark.visible = false
        agentGroup.add(splicerSpark)

        // Floating Status Pill Label
        if (labelMode !== "off") {
          const shortName = agent.name.replace(/\s*AI\s*Agent/i, "").replace(/\s*Specialist/i, "").trim()
          const levelTag = agent.fieldLevel === "SENIOR" ? "SR" : agent.fieldLevel === "SUPPORTER" ? "SUP" : "JR"
          const areaTag = agent.fieldArea ? ` · ${agent.fieldArea}` : ""
          const pillText = isFault ? `${shortName} (${levelTag})${areaTag} · FAULT` : `${shortName} (${levelTag})${areaTag}`
          const pill = makeTextSprite(
            pillText,
            "#ffffff",
            isFault ? "rgba(225,29,72,0.94)" : "rgba(5,150,105,0.94)",
            true
          )
          if (pill) {
            pill.position.set(ax, 13.8, az)
            scene.add(pill)
            labelSprites.push(pill)
            // Keep pill attached in world coords via agentGroup.userData.pillSprite
            agentGroup.userData.pillSprite = pill
          }
        }

        const actionSprites: Record<string, THREE.Sprite> = {}
        const actionDefs: Array<[string, string, string]> = [
          ["ON_CALL", "📞 ON CALL", "rgba(8,145,178,0.96)"],
          ["MESSAGING_CHAT", "💬 REPLYING CHAT", "rgba(5,150,105,0.96)"],
          ["CHECKING_EMAIL", "📧 READING EMAIL", "rgba(217,119,6,0.96)"],
          ["WORKING_SPLICING", "⚡ SPLICING FIBER", "rgba(225,29,72,0.96)"],
        ]
        for (const [key, txt, bg] of actionDefs) {
          const sp = makeTextSprite(txt, "#ffffff", bg, true)
          if (sp) {
            sp.position.set(0, 7.6, 0)
            sp.scale.set(9.5, 1.9, 1)
            sp.visible = false
            agentGroup.add(sp)
            actionSprites[key] = sp
          }
        }

        scene.add(agentGroup)
        agentPosByIdRef.current.set(Number(agent.agentId), { x: ax, z: az })
        aiAgentTrackers.push({
          agentId: Number(agent.agentId),
          liveAction: String(agent.liveAction || "PATROLLING"),
          group: agentGroup,
          leftArm,
          rightArm,
          leftLeg,
          rightLeg,
          scanRing,
          phoneProp,
          emailProp,
          chatProp,
          splicerSpark,
          actionSprites,
          waypoints3D: wpList,
          wpIndex: aIdx % wpList.length,
          wpProgress: 0,
          isDispatched: isFault,
          speedMetersPerSec: 8 + (aIdx % 3) * 2.5,
        })
      })
    }

    // ─── INTERACTION: SILK-SMOOTH ZERO-VIBRATION PAN + CLICK-TO-TRACE ONT/SPLITTER/OLT/CABLE ───
    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2()
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    let pointerDownPos = { x: 0, y: 0 }
    let groundPanActive = false
    let panLastClient = { x: 0, y: 0 }
    let groundPanPrevEnable = true
    const panPending = new THREE.Vector3()
    const panForward = new THREE.Vector3()
    const panRight = new THREE.Vector3()
    const upVec = new THREE.Vector3(0, 1, 0)

    const castRay = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(mouse, camera)
    }

    const intersectGroundPlane = (e: MouseEvent, out: THREE.Vector3): boolean => {
      castRay(e)
      const hit = raycaster.ray.intersectPlane(groundPlane, out)
      if (!hit) return false
      const dist = camera.position.distanceTo(out)
      const camDist = camera.position.distanceTo(controls.target)
      return Number.isFinite(dist) && dist < Math.max(80000, camDist * 14)
    }

    const pickGroundOrDeviceCoords = (e: MouseEvent): [number, number] | null => {
      castRay(e)
      const devHits = raycaster.intersectObjects(pickables, false)
      const best = devHits.find((h) => !h.object?.userData?.isCable) || devHits[0]
      if (best && best.object?.userData?.coords) {
        return best.object.userData.coords
      }
      const planeHit = new THREE.Vector3()
      if (intersectGroundPlane(e, planeHit)) {
        return unproject(planeHit.x, planeHit.z)
      }
      return null
    }

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY }
      const wantsGroundPan =
        (navModeRef.current === "pan" && e.button === 0 && !e.altKey) ||
        (navModeRef.current === "orbit" && (e.button === 2 || (e.button === 0 && (e.shiftKey || e.ctrlKey))))
      if (wantsGroundPan) {
        flyAnimRef.current.active = false
        panPending.set(0, 0, 0)
        groundPanActive = true
        panLastClient = { x: e.clientX, y: e.clientY }
        groundPanPrevEnable = controls.enabled
        controls.enabled = false
        controls.enableDamping = false
        renderer.domElement.setPointerCapture?.(e.pointerId)
        renderer.domElement.style.cursor = "grabbing"
        e.stopImmediatePropagation()
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      if (groundPanActive) {
        const dxPx = e.clientX - panLastClient.x
        const dyPx = e.clientY - panLastClient.y
        panLastClient = { x: e.clientX, y: e.clientY }
        if (dxPx === 0 && dyPx === 0) return

        camera.getWorldDirection(panForward)
        panForward.y = 0
        if (panForward.lengthSq() < 1e-6) panForward.set(0, 0, -1)
        panForward.normalize()
        panRight.crossVectors(panForward, upVec).normalize()

        const camDist = Math.max(8, camera.position.distanceTo(controls.target))
        const viewH = Math.max(1, renderer.domElement.clientHeight)
        const unitsPerPx = (2 * camDist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))) / viewH

        panPending.addScaledVector(panRight, -dxPx * unitsPerPx)
        panPending.addScaledVector(panForward, dyPx * unitsPerPx)
        scheduleTileUpdate()
        return
      }
      if (e.buttons !== 0) return
      castRay(e)
      const hits = raycaster.intersectObjects(pickables, false)
      const hoverHit = hits.find((h) => !h.object?.userData?.isCable) || hits[0]
      if (hoverHit && hoverHit.object?.userData?.payload) {
        const pl = hoverHit.object.userData.payload
        renderer.domElement.style.cursor = navModeRef.current === "measure" ? "crosshair" : "pointer"
        if (pl.isCable) {
          const len = pl.details?.pathLength ? ` · ${pl.details.pathLength}` : ""
          setHoveredName(`Cable: ${pl.name}${len}`)
        } else {
          setHoveredName(pl.name || null)
        }
      } else {
        renderer.domElement.style.cursor = navModeRef.current === "measure" ? "crosshair" : ""
        setHoveredName(null)
      }
    }

    const onPointerUp = (e: PointerEvent) => {
      if (groundPanActive) {
        groundPanActive = false
        controls.enabled = groundPanPrevEnable
        controls.enableDamping = true
        renderer.domElement.releasePointerCapture?.(e.pointerId)
        renderer.domElement.style.cursor = ""
      }
      if (e.button !== 0) return
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return
      setCtxMenu3D(null)

      if (navModeRef.current === "measure") {
        const coords = pickGroundOrDeviceCoords(e)
        if (coords) {
          if (measureDoneRef.current) {
            setMeasureDone3D(false)
            setMeasurePts3D([coords])
          } else {
            setMeasurePts3D((prev) => [...prev, coords])
          }
        }
        return
      }

      castRay(e)
      const hits = raycaster.intersectObjects(pickables, false)
      const chosenHit = hits.find((h) => !h.object?.userData?.isCable) || hits[0]
      if (chosenHit && chosenHit.object?.userData?.payload) {
        const ud = chosenHit.object.userData
        const nextItem = { ...ud.payload, coords: ud.coords }
        setSelectedItem(nextItem)
        if (nextItem.isAiFieldStaff && nextItem.agentData) {
          setInteractTab("overview")
          setInteractFeedback(null)
          setAssignAreaInput(nextItem.agentData.fieldArea || nextItem.agentData.sectorName || "")
          setAssignLevelInput((nextItem.agentData.fieldLevel || "JUNIOR") as "SENIOR" | "JUNIOR" | "SUPPORTER")
          const livePos = agentPosByIdRef.current.get(Number(nextItem.agentData.agentId))
          if (livePos) {
            flyAnimRef.current = {
              endTarget: new THREE.Vector3(livePos.x, 4, livePos.z),
              endPos: new THREE.Vector3(livePos.x + 28, 30, livePos.z + 40),
              active: true,
            }
          }
        }

        if (ud.isCable && ud.cableId) {
          setSelectedCableId(ud.cableId)
          setSelectedHierarchy(null)
          setActiveTraceSummary(null)
          applyConnectionHighlight(new Set([ud.cableId]))
          if (selectionRingRef.current) selectionRingRef.current.visible = false
          if (selectionBeamRef.current) selectionBeamRef.current.visible = false
        } else {
          setSelectedCableId(null)
          setSelectedHierarchy(computeLocalHierarchy(nextItem))
          // IMMEDIATELY highlight this clicked Splitter / ONT / OLT's complete upstream + downstream connection paths!
          const chain = computeDeviceConnectionChain(nextItem)
          applyConnectionHighlight(chain.upstream, chain.downstream)
          setActiveTraceSummary(
            chain.upstream.size + chain.downstream.size > 0
              ? { upstreamCount: chain.upstream.size, downstreamCount: chain.downstream.size }
              : null
          )
          activeFocusCoordsRef.current = ud.coords
          if (ud.worldPos) {
            if (selectionRingRef.current) {
              selectionRingRef.current.position.set(ud.worldPos.x, 0.35, ud.worldPos.z)
              selectionRingRef.current.visible = true
            }
            if (selectionBeamRef.current) {
              selectionBeamRef.current.position.set(ud.worldPos.x, 16, ud.worldPos.z)
              selectionBeamRef.current.visible = true
            }
          }
        }
      } else {
        // Clicking empty ground clears active selection/highlight cleanly
        setSelectedItem(null)
        setSelectedHierarchy(null)
        setSelectedCableId(null)
        setActiveTraceSummary(null)
        applyConnectionHighlight(new Set())
        if (selectionRingRef.current) selectionRingRef.current.visible = false
        if (selectionBeamRef.current) selectionBeamRef.current.visible = false
      }
    }

    const onContextMenu = (e: MouseEvent) => {
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return
      e.preventDefault()
      const coords = pickGroundOrDeviceCoords(e)
      if (coords) {
        setCtxMenu3D({ x: e.clientX, y: e.clientY, coords })
      }
    }

    const onDoubleClick = (e: MouseEvent) => {
      if (navModeRef.current === "measure") return
      const hit = new THREE.Vector3()
      if (!intersectGroundPlane(e, hit)) return
      const curOffset = new THREE.Vector3().subVectors(camera.position, controls.target)
      const nextDist = Math.max(24, curOffset.length() * 0.48)
      curOffset.setLength(nextDist)
      const nextTarget = new THREE.Vector3(hit.x, 3, hit.z)
      const nextPos = nextTarget.clone().add(curOffset)
      nextPos.y = Math.max(12, nextPos.y)
      flyAnimRef.current = { endPos: nextPos, endTarget: nextTarget, active: true }
      scheduleTileUpdate()
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return
      const k = e.key.toLowerCase()
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        keysPressedRef.current.add(k)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.key.toLowerCase())
    }

    renderer.domElement.addEventListener("pointerdown", onPointerDown, true)
    renderer.domElement.addEventListener("pointermove", onPointerMove)
    renderer.domElement.addEventListener("pointerup", onPointerUp)
    renderer.domElement.addEventListener("pointercancel", onPointerUp)
    renderer.domElement.addEventListener("dblclick", onDoubleClick)
    renderer.domElement.addEventListener("contextmenu", onContextMenu)
    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("keyup", onKeyUp)

    const onResize = () => {
      if (!container) return
      const w = container.clientWidth || 1000
      const h = container.clientHeight || 640
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    window.addEventListener("resize", onResize)

    let animId = 0
    let prevPerfMs = performance.now()
    const startPerfMs = prevPerfMs
    const forward = new THREE.Vector3()
    const right = new THREE.Vector3()
    const moveVec = new THREE.Vector3()

    const animate = () => {
      animId = requestAnimationFrame(animate)
      const nowMs = performance.now()
      const delta = Math.min((nowMs - prevPerfMs) / 1000, 0.05)
      prevPerfMs = nowMs
      const elapsed = (nowMs - startPerfMs) / 1000

      if (flyAnimRef.current.active) {
        const alpha = Math.min(1, delta * 6.5)
        camera.position.lerp(flyAnimRef.current.endPos, alpha)
        controls.target.lerp(flyAnimRef.current.endTarget, alpha)
        if (
          camera.position.distanceTo(flyAnimRef.current.endPos) < 0.8 &&
          controls.target.distanceTo(flyAnimRef.current.endTarget) < 0.8
        ) {
          camera.position.copy(flyAnimRef.current.endPos)
          controls.target.copy(flyAnimRef.current.endTarget)
          flyAnimRef.current.active = false
          scheduleTileUpdate()
        }
      }

      if (panPending.lengthSq() > 1e-4) {
        const panAlpha = Math.min(1, delta * 20)
        const stepX = panPending.x * panAlpha
        const stepZ = panPending.z * panAlpha
        camera.position.x += stepX
        camera.position.z += stepZ
        controls.target.x += stepX
        controls.target.z += stepZ
        panPending.x -= stepX
        panPending.z -= stepZ
        if (panPending.lengthSq() < 1e-3) panPending.set(0, 0, 0)
        lastCameraRef.current = {
          pos: [camera.position.x, camera.position.y, camera.position.z],
          target: [controls.target.x, controls.target.y, controls.target.z],
        }
      }

      const keys = keysPressedRef.current
      if (keys.size > 0) {
        flyAnimRef.current.active = false
        camera.getWorldDirection(forward)
        forward.y = 0
        forward.normalize()
        right.crossVectors(forward, upVec).normalize()

        const camDist = camera.position.distanceTo(controls.target)
        const panStep = Math.max(30, camDist * 0.85) * delta
        moveVec.set(0, 0, 0)
        if (keys.has("w") || keys.has("arrowup")) moveVec.addScaledVector(forward, panStep)
        if (keys.has("s") || keys.has("arrowdown")) moveVec.addScaledVector(forward, -panStep)
        if (keys.has("d") || keys.has("arrowright")) moveVec.addScaledVector(right, panStep)
        if (keys.has("a") || keys.has("arrowleft")) moveVec.addScaledVector(right, -panStep)

        if (moveVec.lengthSq() > 0) {
          camera.position.add(moveVec)
          controls.target.add(moveVec)
          scheduleTileUpdate()
        }
      }

      for (const p of pulseTrackers) {
        const t = (elapsed * p.speed + p.offset) % 1
        p.curve.getPointAt(t, p.mesh.position)
      }

      // Animate 3D SVG AI Field Staff characters — patrol, splice, call, email & chat in real time!
      for (let i = 0; i < aiAgentTrackers.length; i += 1) {
        const ag = aiAgentTrackers[i]
        const activeAction =
          liveActionOverridesRef.current[ag.agentId] ||
          ag.liveAction ||
          "PATROLLING"

        const isOnCall = activeAction === "ON_CALL"
        const isEmail = activeAction === "CHECKING_EMAIL"
        const isChat = activeAction === "MESSAGING_CHAT"
        const isSplicing = activeAction === "WORKING_SPLICING"

        ag.phoneProp.visible = isOnCall
        ag.emailProp.visible = isEmail
        ag.chatProp.visible = isChat
        ag.splicerSpark.visible = isSplicing

        if (ag.actionSprites) {
          for (const [k, sp] of Object.entries(ag.actionSprites)) {
            const shouldShow =
              (k === "ON_CALL" && isOnCall) ||
              (k === "MESSAGING_CHAT" && isChat) ||
              (k === "CHECKING_EMAIL" && isEmail) ||
              (k === "WORKING_SPLICING" && isSplicing && !isOnCall && !isChat && !isEmail)
            sp.visible = shouldShow
            if (shouldShow) {
              sp.position.y = 7.4 + Math.sin(elapsed * 4.5 + i) * 0.28
            }
          }
        }
        const rMatColor = ag.scanRing.material as THREE.MeshBasicMaterial
        if (isOnCall) rMatColor.color.setHex(0x06b6d4)
        else if (isChat) rMatColor.color.setHex(0x10b981)
        else if (isEmail) rMatColor.color.setHex(0xf59e0b)
        else if (isSplicing) rMatColor.color.setHex(0xf43f5e)
        else rMatColor.color.setHex(0x10b981)

        if (isOnCall || isEmail || isChat) {
          // Pause patrol while actively handling Call / Email / Chat so 3D posture is clearly visible
          ag.leftLeg.rotation.x = 0
          ag.rightLeg.rotation.x = 0
          if (isOnCall) {
            ag.rightArm.rotation.x = -2.15 + Math.sin(elapsed * 5) * 0.05
            ag.leftArm.rotation.x = -0.25
            ag.phoneProp.scale.setScalar(1 + Math.sin(elapsed * 9) * 0.12)
            ag.group.rotation.y += delta * 0.45
          } else if (isEmail) {
            ag.rightArm.rotation.x = -0.95 + Math.sin(elapsed * 4) * 0.08
            ag.leftArm.rotation.x = -0.95 - Math.sin(elapsed * 4) * 0.08
            ag.emailProp.position.y = 2.55 + Math.sin(elapsed * 5) * 0.15
          } else {
            ag.rightArm.rotation.x = -0.85 + Math.sin(elapsed * 11) * 0.15
            ag.leftArm.rotation.x = -0.85 - Math.sin(elapsed * 11) * 0.15
            ag.chatProp.position.y = 3.55 + Math.sin(elapsed * 6) * 0.16
          }
        } else if (ag.waypoints3D.length >= 2) {
          const fromWp = ag.waypoints3D[ag.wpIndex % ag.waypoints3D.length]
          const toWp = ag.waypoints3D[(ag.wpIndex + 1) % ag.waypoints3D.length]
          const segLen = Math.max(8, fromWp.distanceTo(toWp))
          const speed = isSplicing ? ag.speedMetersPerSec * 0.72 : ag.speedMetersPerSec
          ag.wpProgress += (speed * delta) / segLen
          if (ag.wpProgress >= 1) {
            ag.wpProgress = 0
            ag.wpIndex = (ag.wpIndex + 1) % ag.waypoints3D.length
          }
          const nx = THREE.MathUtils.lerp(fromWp.x, toWp.x, ag.wpProgress)
          const nz = THREE.MathUtils.lerp(fromWp.z, toWp.z, ag.wpProgress)
          ag.group.position.set(nx, 0, nz)
          agentPosByIdRef.current.set(ag.agentId, { x: nx, z: nz })
          const angle = Math.atan2(toWp.x - fromWp.x, toWp.z - fromWp.z)
          ag.group.rotation.y = angle
          if (ag.group.userData.pillSprite) {
            ag.group.userData.pillSprite.position.set(nx, 13.8, nz)
          }
          const gait = Math.sin(elapsed * 6.5 + i) * 0.45
          ag.leftLeg.rotation.x = gait
          ag.rightLeg.rotation.x = -gait
          ag.leftArm.rotation.x = -gait * 0.75
          ag.rightArm.rotation.x = isSplicing ? -0.55 + Math.sin(elapsed * 8 + i) * 0.25 : gait * 0.45 - 0.35
        } else {
          const inspectSwing = Math.sin(elapsed * 3.5 + i) * 0.18
          ag.rightArm.rotation.x = -0.65 + inspectSwing
          ag.leftArm.rotation.x = -0.2
          ag.group.rotation.y = Math.sin(elapsed * 0.9 + i) * 0.55
        }

        if (isSplicing) {
          const sparkScale = 0.65 + Math.abs(Math.sin(elapsed * 18 + i)) * 0.95
          ag.splicerSpark.scale.setScalar(sparkScale)
        }
        const ringPulse = 1 + ((elapsed * 1.1 + i * 0.25) % 1) * 1.25
        ag.scanRing.scale.set(ringPulse, ringPulse, 1)
        const rMat = ag.scanRing.material as THREE.MeshBasicMaterial
        rMat.opacity = Math.max(0.12, 0.85 - ((elapsed * 1.1 + i * 0.25) % 1) * 0.72)
      }

      const camDist = camera.position.distanceTo(controls.target)
      const lblFactor = THREE.MathUtils.clamp(camDist / 240, 0.25, 2.6)
      for (const sp of labelSprites) {
        const base = (sp.userData.baseScale as [number, number]) || [18, 3.2]
        sp.scale.set(base[0] * lblFactor, base[1] * lblFactor, 1)
      }
      for (const ch of chainHighlightGroup.children) {
        if (ch instanceof THREE.Sprite) {
          const base = (ch.userData.baseScale as [number, number]) || [24, 4.2]
          ch.scale.set(base[0] * lblFactor, base[1] * lblFactor, 1)
        }
      }
      if (selectionRingRef.current && selectionRingRef.current.visible) {
        const pulse = 1 + Math.sin(elapsed * 4) * 0.14
        selectionRingRef.current.scale.set(pulse, pulse, 1)
      }

      if (!groundPanActive) {
        controls.update()
      }
      renderer.render(scene, camera)
    }
    animate()

    controls.addEventListener("change", scheduleTileUpdate)
    scheduleTileUpdate()

    return () => {
      cancelled = true
      if (tileUpdateTimer !== null) window.clearTimeout(tileUpdateTimer)
      cancelAnimationFrame(animId)
      controls.removeEventListener("change", scheduleTileUpdate)
      controls.removeEventListener("start", onControlStart)
      controls.removeEventListener("change", onControlChange)
      window.removeEventListener("resize", onResize)
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("keyup", onKeyUp)
      renderer.domElement.removeEventListener("pointerdown", onPointerDown, true)
      renderer.domElement.removeEventListener("pointermove", onPointerMove)
      renderer.domElement.removeEventListener("pointerup", onPointerUp)
      renderer.domElement.removeEventListener("pointercancel", onPointerUp)
      renderer.domElement.removeEventListener("dblclick", onDoubleClick)
      renderer.domElement.removeEventListener("contextmenu", onContextMenu)
      controls.dispose()
      renderer.dispose()
    }
  }, [visibleDevices, visibleCustomNodes, visibleConnections, visibleRoutes, kmzFeatures, showAiCrew, origin, groundStyle, labelMode, isDark, highlightedNodeIds, highlightedConnIds])

  // Sync liveAction / fault state onto existing 3D agents WITHOUT rebuilding the scene
  useEffect(() => {
    const byId = new Map<number, any>()
    for (const a of aiFieldStaff) byId.set(Number(a.agentId), a)
    for (const tr of aiAgentTrackersRef.current) {
      const fresh = byId.get(tr.agentId)
      if (fresh) {
        tr.liveAction = String(fresh.liveAction || "PATROLLING")
        tr.isDispatched = fresh.state === "DISPATCHED_FAULT"
      }
    }
  }, [aiFieldStaff])

  const setCameraPreset = (preset: "iso" | "top" | "low") => {
    const cam = cameraRef.current
    const ctrl = controlsRef.current
    if (!cam || !ctrl) return
    flyAnimRef.current.active = false
    const tx = ctrl.target.x
    const tz = ctrl.target.z
    if (preset === "iso") {
      cam.position.set(0, 380, 520)
      ctrl.target.set(0, 3, 0)
    } else if (preset === "top") {
      cam.position.set(tx, 950, tz + 25)
      ctrl.target.set(tx, 0, tz)
    } else {
      // Crisp 45m street-level perspective right over current focus
      cam.position.set(tx + 55, 34, tz + 72)
      ctrl.target.set(tx, 4, tz)
    }
    ctrl.update()
  }

  const focusSelectedCable = () => {
    const cam = cameraRef.current
    const ctrl = controlsRef.current
    if (!cam || !ctrl || !selectedCableId) return
    const rec = cableRecordsRef.current.get(selectedCableId)
    if (!rec || rec.pts3D.length < 2) return
    const box = new THREE.Box3()
    for (const p of rec.pts3D) box.expandByPoint(p)
    const center = new THREE.Vector3()
    const size = new THREE.Vector3()
    box.getCenter(center)
    box.getSize(size)
    const span = Math.max(45, Math.max(size.x, size.z) * 1.4)
    const endTarget = new THREE.Vector3(center.x, 4, center.z)
    const endPos = new THREE.Vector3(center.x + span * 0.45, Math.max(35, span * 0.65), center.z + span * 0.75)
    flyAnimRef.current = { endPos, endTarget, active: true }
  }

  const panBy = (dxDir: number, dzDir: number) => {
    const cam = cameraRef.current
    const ctrl = controlsRef.current
    if (!cam || !ctrl) return
    flyAnimRef.current.active = false
    const forward = new THREE.Vector3()
    cam.getWorldDirection(forward)
    forward.y = 0
    forward.normalize()
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize()
    const camDist = cam.position.distanceTo(ctrl.target)
    const step = Math.max(25, camDist * 0.3)
    const offset = new THREE.Vector3().addScaledVector(right, dxDir * step).addScaledVector(forward, dzDir * step)
    cam.position.add(offset)
    ctrl.target.add(offset)
    ctrl.update()
  }

  const zoomBy = (factor: number) => {
    const cam = cameraRef.current
    const ctrl = controlsRef.current
    if (!cam || !ctrl) return
    flyAnimRef.current.active = false
    const dir = new THREE.Vector3().subVectors(cam.position, ctrl.target)
    const newLen = Math.max(8, Math.min(120000, dir.length() * factor))
    dir.setLength(newLen)
    cam.position.copy(ctrl.target).add(dir)
    ctrl.update()
  }

  const clearSelection = () => {
    setSelectedItem(null)
    setSelectedHierarchy(null)
    setSelectedCableId(null)
    setActiveTraceSummary(null)
    activeFocusCoordsRef.current = null
    applyHighlightFnRef.current?.(new Set())
    if (selectionRingRef.current) selectionRingRef.current.visible = false
    if (selectionBeamRef.current) selectionBeamRef.current.visible = false
  }

  const hudLeftClass = sidebarOpen ? "left-[368px]" : "left-4"
  const solidSurface = isDark
    ? "bg-slate-950 border-slate-800 text-slate-100"
    : "bg-white border-slate-200 text-slate-900"

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div
        ref={mountRef}
        className={`w-full h-full ${
          navMode === "measure"
            ? "cursor-crosshair"
            : navMode === "pan"
              ? "cursor-move"
              : "cursor-grab active:cursor-grabbing"
        }`}
      />

      <div className={`absolute top-16 ${hudLeftClass} z-20 flex flex-wrap items-center gap-1.5 rounded-xl border px-3 py-2 shadow-xl transition-all duration-300 max-w-[calc(100%-384px)] ${solidSurface}`}>
        <Badge className="bg-violet-600 text-white text-[10px] gap-1">
          <Box className="h-3 w-3" /> 3D GIS
        </Badge>
        <div className="h-4 w-px bg-border mx-0.5" />

        <Button size="sm" variant={navMode === "pan" ? "default" : "outline"} className="h-7 text-[11px] gap-1 px-2" onClick={() => setNavMode("pan")}>
          <Hand className="h-3 w-3" /> Move
        </Button>
        <Button size="sm" variant={navMode === "orbit" ? "default" : "outline"} className="h-7 text-[11px] gap-1 px-2" onClick={() => setNavMode("orbit")}>
          <Rotate3D className="h-3 w-3" /> Rotate
        </Button>
        <Button
          size="sm"
          variant={navMode === "measure" ? "default" : "outline"}
          className="h-7 text-[11px] gap-1 px-2"
          onClick={() => {
            setNavMode((m) => (m === "measure" ? "pan" : "measure"))
            setMeasureDone3D(false)
          }}
        >
          <Ruler className="h-3 w-3" /> Measure
        </Button>

        <div className="h-4 w-px bg-border mx-0.5" />
        <Button size="sm" variant={groundStyle === "satellite" ? "default" : "outline"} className="h-7 text-[11px] gap-1 px-2" onClick={() => setGroundStyle("satellite")}>
          <Satellite className="h-3 w-3" /> Sat
        </Button>
        <Button size="sm" variant={groundStyle === "street" ? "default" : "outline"} className="h-7 text-[11px] gap-1 px-2" onClick={() => setGroundStyle("street")}>
          <MapIcon className="h-3 w-3" /> Map
        </Button>
        <div className="h-4 w-px bg-border mx-0.5" />
        <Button size="sm" variant="outline" className="h-7 text-[11px] px-2" onClick={() => setCameraPreset("iso")}>Iso</Button>
        <Button size="sm" variant="outline" className="h-7 text-[11px] px-2" onClick={() => setCameraPreset("top")}>Top</Button>
        <Button size="sm" variant="outline" className="h-7 text-[11px] px-2" onClick={() => setCameraPreset("low")}>Street</Button>
        <Button
          size="sm"
          variant={labelMode !== "off" ? "secondary" : "outline"}
          className="h-7 text-[11px] px-2 gap-1"
          onClick={() => setLabelMode((m) => (m === "smart" ? "all" : m === "all" ? "off" : "smart"))}
        >
          <Layers className="h-3 w-3" />
          {labelMode === "smart" ? "Labels: Smart" : labelMode === "all" ? "Labels: All" : "Labels: Off"}
        </Button>
        <Button size="sm" variant="outline" className="h-7 text-[11px] px-2 gap-1" onClick={onExit3D}>
          <RotateCcw className="h-3 w-3" /> 2D
        </Button>
        <Button
          size="sm"
          variant={showAiCrew ? "default" : "outline"}
          className={`h-7 text-[11px] px-2 gap-1 ${showAiCrew ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""}`}
          onClick={() => setShowAiCrew((v) => !v)}
          title="Toggle live 3D AI Field Staff characters"
        >
          <UserCheck className="h-3 w-3" />
          AI Crew ({aiFieldStaff.length})
        </Button>
        <Badge variant="outline" className="font-mono text-[10px] px-2 h-6 bg-muted/40">
          Alt {zoomHud.altMeters >= 1000 ? `${(zoomHud.altMeters / 1000).toFixed(1)}km` : `${zoomHud.altMeters}m`} · Z{zoomHud.lodZoom}
        </Badge>
        {tileLoading && <span className="text-[10px] text-muted-foreground ml-1">HD tiles…</span>}
      </div>

      {hoveredName && (
        <div className={`pointer-events-none absolute top-[116px] ${hudLeftClass} z-20 rounded-lg border px-2.5 py-1 text-[11px] font-semibold shadow-md transition-all ${solidSurface}`}>
          {navMode === "measure" ? "Snap point to: " : "Click to trace & inspect: "}
          <span className="text-indigo-500">{hoveredName}</span>
        </div>
      )}

      {ctxMenu3D && (
        <div
          className={`fixed z-[2100] w-56 rounded-xl border p-1.5 shadow-2xl text-xs space-y-0.5 ${solidSurface}`}
          style={{
            left: Math.min(ctxMenu3D.x, (typeof window !== "undefined" ? window.innerWidth : 1200) - 240),
            top: Math.min(ctxMenu3D.y, (typeof window !== "undefined" ? window.innerHeight : 800) - 180),
          }}
        >
          <div className="px-2.5 py-1 border-b text-[10px] font-mono text-muted-foreground">
            {ctxMenu3D.coords[0].toFixed(5)}, {ctxMenu3D.coords[1].toFixed(5)}
          </div>
          <button
            type="button"
            onClick={() => {
              setNavMode("measure")
              setMeasureDone3D(false)
              setMeasurePts3D([ctxMenu3D.coords])
              setCtxMenu3D(null)
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-amber-500 hover:text-white transition-colors text-left font-medium"
          >
            <Ruler className="h-3.5 w-3.5" /> Start Measurement Here
          </button>
          {navMode === "measure" && measurePts3D.length >= 2 && !measureDone3D && (
            <button
              type="button"
              onClick={() => {
                setMeasureDone3D(true)
                setCtxMenu3D(null)
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors text-left font-semibold"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Complete ({detailedMeasure3D.totalMeters}m)
            </button>
          )}
          {measurePts3D.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMeasurePts3D([])
                setMeasureDone3D(false)
                setCtxMenu3D(null)
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors text-left text-muted-foreground"
            >
              <X className="h-3.5 w-3.5" /> Clear Measurement
            </button>
          )}
        </div>
      )}

      {(navMode === "measure" || measurePts3D.length > 0) && (
        <div className={`absolute top-16 right-4 z-30 w-80 rounded-xl border p-3.5 shadow-2xl space-y-2.5 ${solidSurface}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <Ruler className="h-3.5 w-3.5 text-amber-500" />
              {measureDone3D ? "3D Route Measurement Complete" : "3D Distance Measurement"}
            </span>
            <button
              onClick={() => {
                setMeasurePts3D([])
                setMeasureDone3D(false)
                if (navMode === "measure") setNavMode("pan")
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="text-[10px] text-muted-foreground">
            {measureDone3D
              ? `Measured ${measurePts3D.length} points in 3D space.`
              : `Left-click ground or devices to mark points (${measurePts3D.length} marked). Right-click or press Complete when done.`}
          </p>
          <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-2.5 text-xs">
            <div>
              <div className="text-[10px] text-muted-foreground">Total Distance</div>
              <div className="font-mono font-bold">{formatDist(detailedMeasure3D.totalMeters)}</div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">Direct / +10% Reel</div>
              <div className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                {detailedMeasure3D.straightLineMeters}m / {detailedMeasure3D.recommendedCableMeters}m
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">Loss 1310 / 1490nm</div>
              <div className="font-mono font-bold text-amber-600 dark:text-amber-400">
                {detailedMeasure3D.loss1310Db} / {detailedMeasure3D.loss1490Db} dB
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">Loss 1550nm</div>
              <div className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                {detailedMeasure3D.loss1550Db} dB
              </div>
            </div>
          </div>
          {detailedMeasure3D.segments.length > 0 && (
            <div className="rounded-lg border bg-muted/20 p-2 max-h-24 overflow-y-auto space-y-0.5 font-mono text-[10.5px]">
              {detailedMeasure3D.segments.map((s) => (
                <div key={s.index} className="flex justify-between">
                  <span className="text-muted-foreground">P{s.index} → P{s.index + 1}</span>
                  <span className="font-semibold">{s.meters} m</span>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-1.5">
            {!measureDone3D && (
              <Button size="sm" className="h-7 text-[11px] flex-1 bg-emerald-600 hover:bg-emerald-700 text-white gap-1" disabled={measurePts3D.length < 2} onClick={() => setMeasureDone3D(true)}>
                <CheckCircle2 className="h-3 w-3" /> Complete
              </Button>
            )}
            <Button size="sm" variant="outline" className="h-7 text-[11px] px-2" disabled={measurePts3D.length === 0} onClick={() => { setMeasureDone3D(false); setMeasurePts3D((p) => p.slice(0, -1)) }}>
              Undo
            </Button>
            <Button size="sm" variant="outline" className="h-7 text-[11px] px-2" disabled={measurePts3D.length === 0} onClick={() => { setMeasureDone3D(false); setMeasurePts3D([]) }}>
              Clear
            </Button>
          </div>
        </div>
      )}

      <div className={`absolute bottom-6 ${hudLeftClass} z-20 rounded-xl border px-3.5 py-2.5 shadow-xl text-[11px] space-y-1 transition-all duration-300 ${solidSurface}`}>
        <div className="font-bold text-xs flex items-center gap-1.5 mb-0.5">
          <Compass className="h-3.5 w-3.5 text-violet-500" /> 3D Navigation &amp; Assets
        </div>
        <div className="text-[10px] text-muted-foreground">
          {navMode === "measure"
            ? "Click points/devices to measure · Right-click to Complete · WASD/Arrows to Pan"
            : navMode === "pan"
              ? "Left-drag: Move Map · Click any ONT/Splitter/Wire: Highlight Path · Double-click: Zoom In · Right-drag: Rotate"
              : "Left-drag: Rotate 3D · Right-drag / Shift+Drag: Move Map · Click any ONT/Splitter/Wire: Highlight Path"}
        </div>
        <div className="flex flex-wrap gap-3 pt-0.5">
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" /> OLT</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-violet-600" /> MDB</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-cyan-600" /> FDB</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> ONT Online</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> ONT Offline</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-pink-500" /> Upstream Trace</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-cyan-400" /> Downstream Links</span>
        </div>
      </div>

      {showAiCrew && (
        <div className={`absolute bottom-[106px] ${hudLeftClass} z-20 flex flex-wrap items-center gap-1.5 max-w-[calc(100%-390px)] transition-all duration-300`}>
          {aiFieldStaff.map((agent) => {
            const isFault = agent.state === "DISPATCHED_FAULT"
            const isSelected = selectedItem?.id === `ai-staff-${agent.agentId}`
            const liveAction = liveActionOverrides[agent.agentId] || agent.liveAction || "PATROLLING"
            const levelShort = agent.fieldLevel === "SENIOR" ? "SR" : agent.fieldLevel === "SUPPORTER" ? "SUP" : "JR"
            const actionEmoji =
              liveAction === "ON_CALL"
                ? "📞"
                : liveAction === "CHECKING_EMAIL"
                  ? "📧"
                  : liveAction === "MESSAGING_CHAT"
                    ? "💬"
                    : liveAction === "WORKING_SPLICING"
                      ? "⚡"
                      : ""
            return (
              <button
                key={agent.agentId}
                type="button"
                onClick={() => {
                  const coords: [number, number] = [Number(agent.latitude), Number(agent.longitude)]
                  setSelectedItem({
                    id: `ai-staff-${agent.agentId}`,
                    isAiFieldStaff: true,
                    source: "AI_FIELD_STAFF",
                    nodeType: "AI_ENGINEER",
                    subKind: isFault ? "INSPECTING FAULT" : "MONITORING",
                    name: agent.name,
                    status: agent.state,
                    coords,
                    agentData: agent,
                    details: {
                      level: agent.fieldLevel || "JUNIOR",
                      area: agent.fieldArea || agent.sectorName,
                      team: agent.fieldTeam || "Field Team",
                      ext: agent.voipExtension || "—",
                      liveAction,
                      monitoredSplitters: agent.monitoredCounts?.splitters ?? 0,
                      monitoredOnts: agent.monitoredCounts?.onts ?? 0,
                      sectorIssues: agent.monitoredCounts?.issuesCount ?? 0,
                    },
                  })
                  setInteractTab("overview")
                  setInteractFeedback(null)
                  setAssignAreaInput(agent.fieldArea || agent.sectorName || "")
                  setAssignLevelInput((agent.fieldLevel || "JUNIOR") as "SENIOR" | "JUNIOR" | "SUPPORTER")
                  setSelectedCableId(null)
                  setSelectedHierarchy(null)
                  setActiveTraceSummary(null)
                  const livePos = agentPosByIdRef.current.get(Number(agent.agentId))
                  if (livePos && cameraRef.current && controlsRef.current) {
                    flyAnimRef.current = {
                      endTarget: new THREE.Vector3(livePos.x, 4, livePos.z),
                      endPos: new THREE.Vector3(livePos.x + 28, 30, livePos.z + 40),
                      active: true,
                    }
                  } else if (projectFnRef.current && cameraRef.current && controlsRef.current) {
                    const [fx, fz] = projectFnRef.current(coords[0], coords[1])
                    if (Number.isFinite(fx) && Number.isFinite(fz)) {
                      flyAnimRef.current = {
                        endTarget: new THREE.Vector3(fx, 4, fz),
                        endPos: new THREE.Vector3(fx + 28, 30, fz + 40),
                        active: true,
                      }
                    }
                  }
                }}
                className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10.5px] font-semibold shadow-md transition-all ${
                  isSelected
                    ? "border-pink-500 bg-pink-600 text-white"
                    : isDark
                      ? "bg-slate-950/95 border-slate-800 text-slate-100 hover:border-slate-600"
                      : "bg-white/95 border-slate-200 text-slate-900 hover:border-slate-400"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${isFault ? "bg-rose-500 animate-pulse" : "bg-emerald-500"}`}
                />
                {actionEmoji && <span className="text-[11px]">{actionEmoji}</span>}
                <span className="truncate max-w-[125px]">
                  {agent.name.replace(/\s*AI\s*Agent/i, "").replace(/\s*Specialist/i, "").trim()}
                </span>
                <span className="rounded bg-black/15 px-1 text-[9px] font-mono">{levelShort}</span>
                {agent.fieldArea && (
                  <span className="opacity-75 text-[9.5px] truncate max-w-[65px]">{agent.fieldArea}</span>
                )}
              </button>
            )
          })}
          {onCreateAiFieldStaff && (
            <button
              type="button"
              onClick={() => setShowCreateStaffModal(true)}
              className="flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-600 text-white px-2.5 py-1 text-[10.5px] font-semibold shadow-md hover:bg-indigo-700"
            >
              <UserPlus className="h-3 w-3" /> Add Field Staff
            </button>
          )}
          {onRefreshAiFieldStaff && (
            <button
              type="button"
              onClick={onRefreshAiFieldStaff}
              title="Refresh live AI Field Staff telemetry"
              className={`rounded-lg border p-1.5 shadow-md ${solidSurface}`}
            >
              <RefreshCw className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      {showCreateStaffModal && onCreateAiFieldStaff && (
        <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/50 p-4">
          <div className={`w-full max-w-md rounded-xl border p-4 shadow-2xl space-y-3 ${solidSurface}`}>
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-indigo-500" />
                Deploy Virtual Field Staff Agent
              </div>
              <button type="button" onClick={() => setShowCreateStaffModal(false)} className="text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div>
                <label className="block text-[11px] font-medium mb-1">Agent Name *</label>
                <input
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="e.g. Kalanki Field Tech 4"
                  className="w-full rounded-md border bg-background px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium mb-1">Role Level</label>
                  <select
                    value={newStaffLevel}
                    onChange={(e) => setNewStaffLevel(e.target.value as "SENIOR" | "JUNIOR" | "SUPPORTER")}
                    className="w-full rounded-md border bg-background px-2 py-1.5 text-xs"
                  >
                    <option value="SENIOR">SENIOR (Lead)</option>
                    <option value="JUNIOR">JUNIOR (Tech)</option>
                    <option value="SUPPORTER">SUPPORTER (Crew)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">Area / Sector *</label>
                  <input
                    value={newStaffArea}
                    onChange={(e) => setNewStaffArea(e.target.value)}
                    placeholder="Kalanki, Chandragiri..."
                    className="w-full rounded-md border bg-background px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">VoIP Extension (optional)</label>
                <input
                  value={newStaffExt}
                  onChange={(e) => setNewStaffExt(e.target.value)}
                  placeholder="Auto-assign if blank (e.g. 8116)"
                  className="w-full rounded-md border bg-background px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setShowCreateStaffModal(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
                disabled={creatingStaff || !newStaffName.trim() || !newStaffArea.trim()}
                onClick={async () => {
                  setCreatingStaff(true)
                  try {
                    await onCreateAiFieldStaff({
                      name: newStaffName.trim(),
                      fieldLevel: newStaffLevel,
                      fieldArea: newStaffArea.trim(),
                      fieldTeam: `${newStaffArea.trim()} Team`,
                      voipExtension: newStaffExt.trim() || undefined,
                    })
                    setNewStaffName("")
                    setNewStaffExt("")
                    setShowCreateStaffModal(false)
                  } finally {
                    setCreatingStaff(false)
                  }
                }}
              >
                {creatingStaff ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                Create &amp; Deploy
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className={`absolute bottom-6 right-4 z-20 flex flex-col items-center gap-1.5 rounded-xl border p-2 shadow-xl ${solidSurface}`}>
        <div className="grid grid-cols-3 gap-1">
          <div />
          <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => panBy(0, 1)} title="Move North (W / ↑)">
            <ArrowUp className="h-3.5 w-3.5" />
          </Button>
          <div />
          <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => panBy(-1, 0)} title="Move West (A / ←)">
            <ArrowLeft className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="secondary" className="h-7 w-7" onClick={() => setCameraPreset("iso")} title="Reset View">
            <Compass className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => panBy(1, 0)} title="Move East (D / →)">
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
          <div />
          <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => panBy(0, -1)} title="Move South (S / ↓)">
            <ArrowDown className="h-3.5 w-3.5" />
          </Button>
          <div />
        </div>
        <div className="flex items-center gap-1 pt-1 border-t border-border/60 w-full justify-center">
          <Button size="icon" variant="outline" className="h-7 w-9" onClick={() => zoomBy(0.7)} title="Zoom In">
            <Plus className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="outline" className="h-7 w-9" onClick={() => zoomBy(1.42)} title="Zoom Out">
            <Minus className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {selectedItem && !(navMode === "measure" || measurePts3D.length > 0) && (
        <div className={`absolute top-16 right-4 z-30 w-[340px] max-h-[calc(100vh-140px)] overflow-y-auto rounded-xl border p-4 shadow-2xl space-y-3 ${solidSurface}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <Badge variant="outline" className="text-[10px] uppercase mb-1">
                {selectedItem.source} · {selectedItem.subKind || selectedItem.nodeType}
              </Badge>
              <h4 className="font-bold text-sm">{selectedItem.name}</h4>
              {activeTraceSummary && (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {activeTraceSummary.upstreamCount > 0 && (
                    <Badge className="bg-pink-600 text-white text-[9.5px] px-1.5 py-0">
                      {activeTraceSummary.upstreamCount} Upstream Highlighted
                    </Badge>
                  )}
                  {activeTraceSummary.downstreamCount > 0 && (
                    <Badge className="bg-cyan-600 text-white text-[9.5px] px-1.5 py-0">
                      {activeTraceSummary.downstreamCount} Downstream Highlighted
                    </Badge>
                  )}
                </div>
              )}
            </div>
            <button onClick={clearSelection} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs rounded-lg border bg-muted/40 p-2.5">
            {selectedItem.coords && (
              <>
                <span className="text-muted-foreground">Coordinates</span>
                <span className="font-mono text-right">{selectedItem.coords[0].toFixed(5)}, {selectedItem.coords[1].toFixed(5)}</span>
              </>
            )}
            {selectedItem.details &&
              Object.entries(selectedItem.details)
                .filter(([, v]) => v != null && v !== "")
                .slice(0, 10)
                .map(([k, v]) => (
                  <React.Fragment key={k}>
                    <span className="text-muted-foreground capitalize truncate">{k.replace(/([A-Z])/g, " $1")}</span>
                    {k === "upstreamCoreColor" ? (
                      <span className="font-mono text-right inline-flex items-center justify-end gap-1.5">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full border border-black/25 shrink-0"
                          style={{ backgroundColor: resolveFiberColorHex(String(v), "#6366f1") }}
                        />
                        {String(v)}
                      </span>
                    ) : (
                      <span className="font-mono text-right truncate" title={String(v)}>{String(v)}</span>
                    )}
                  </React.Fragment>
                ))}
          </div>

          {selectedItem.isAiFieldStaff && selectedItem.agentData && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2.5 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {selectedItem.agentData.fieldLevel || "JUNIOR"} · {selectedItem.agentData.fieldArea || selectedItem.agentData.sectorName}
                </span>
                <Badge
                  className={`text-[9.5px] ${
                    selectedItem.agentData.state === "DISPATCHED_FAULT"
                      ? "bg-rose-600 text-white"
                      : "bg-emerald-600 text-white"
                  }`}
                >
                  {liveActionOverrides[selectedItem.agentData.agentId] || selectedItem.agentData.liveAction || "PATROLLING"}
                </Badge>
              </div>

              <div className="grid grid-cols-5 gap-1">
                {(
                  [
                    { id: "overview", label: "Issues", icon: Wrench },
                    { id: "call", label: "Call", icon: Phone },
                    { id: "message", label: "Chat", icon: MessageSquare },
                    { id: "email", label: "Email", icon: Mail },
                    { id: "assign", label: "Area", icon: MapIcon },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setInteractTab(t.id)
                        setInteractFeedback(null)
                      }}
                      className={`flex flex-col items-center justify-center gap-0.5 rounded-md border py-1 text-[9.5px] font-semibold transition-colors ${
                        interactTab === t.id
                          ? "border-indigo-500 bg-indigo-600 text-white"
                          : "bg-background/80 hover:border-indigo-400"
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      {t.label}
                    </button>
                  )
                })}
              </div>

              {interactTab === "overview" && (
                <>
                  {Array.isArray(selectedItem.agentData.activeIssues) && selectedItem.agentData.activeIssues.length > 0 ? (
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {selectedItem.agentData.activeIssues.map((iss: any) => (
                        <button
                          key={iss.id}
                          type="button"
                          onClick={() => {
                            if (projectFnRef.current && cameraRef.current && controlsRef.current) {
                              const [ix, iz] = projectFnRef.current(Number(iss.latitude), Number(iss.longitude))
                              if (Number.isFinite(ix) && Number.isFinite(iz)) {
                                flyAnimRef.current = {
                                  endTarget: new THREE.Vector3(ix, 3, iz),
                                  endPos: new THREE.Vector3(ix + 28, 36, iz + 42),
                                  active: true,
                                }
                              }
                            }
                          }}
                          className="w-full text-left rounded-md border bg-background/85 px-2 py-1.5 text-[10.5px] hover:border-indigo-500 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-semibold truncate">{iss.title}</span>
                            <Badge
                              variant={iss.severity === "CRITICAL" || iss.severity === "HIGH" ? "destructive" : "secondary"}
                              className="text-[9px] px-1 py-0 shrink-0"
                            >
                              {iss.severity}
                            </Badge>
                          </div>
                          <div className="text-[9.5px] text-muted-foreground flex items-center justify-between mt-0.5">
                            <span>{iss.kind.replace(/_/g, " ")} · {iss.status}</span>
                            <span className="text-indigo-500 font-medium">Fly to →</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px] text-muted-foreground">
                      No open faults in this sector — continuously monitoring splitters &amp; ONTs.
                    </div>
                  )}

                  {lastDispatchReport[selectedItem.agentData.agentId] && (
                    <div className="rounded-md border border-indigo-500/30 bg-indigo-500/10 p-2 text-[10.5px] text-indigo-950 dark:text-indigo-200">
                      <div className="font-semibold mb-0.5">Latest Live Inspection Report:</div>
                      <div>{lastDispatchReport[selectedItem.agentData.agentId]}</div>
                    </div>
                  )}

                  {onDispatchAiFieldStaff && (
                    <Button
                      size="sm"
                      className="w-full h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                      disabled={dispatchingAgentId === selectedItem.agentData.agentId}
                      onClick={async () => {
                        const ag = selectedItem.agentData
                        const topIssue = ag.activeIssues?.[0] || null
                        setDispatchingAgentId(ag.agentId)
                        setLiveActionOverrides((p) => ({ ...p, [ag.agentId]: "WORKING_SPLICING" }))
                        window.setTimeout(() => {
                          setLiveActionOverrides((prev) => {
                            if (prev[ag.agentId] !== "WORKING_SPLICING") return prev
                            const next = { ...prev }
                            delete next[ag.agentId]
                            return next
                          })
                        }, 15000)
                        try {
                          const res = await onDispatchAiFieldStaff({
                            agentId: ag.agentId,
                            sectorName: ag.fieldArea || ag.sectorName,
                            targetType: topIssue?.kind || "SECTOR",
                            customerId: topIssue?.customerId || null,
                            ticketId: topIssue?.ticketId || null,
                            serialNumber: topIssue?.serialNumber || null,
                            issueSummary: topIssue?.title || ag.sectorName,
                            latitude: topIssue?.latitude || ag.latitude,
                            longitude: topIssue?.longitude || ag.longitude,
                          })
                          if (res?.data?.resultSummary) {
                            const ceoMsg = res.data.escalatedToCeo
                              ? ` [Escalated to CEO AI #${res.data.ceoApprovalId}]`
                              : ""
                            setLastDispatchReport((prev) => ({
                              ...prev,
                              [ag.agentId]: `${res.data.resultSummary}${ceoMsg}`,
                            }))
                          }
                        } finally {
                          setDispatchingAgentId(null)
                        }
                      }}
                    >
                      {dispatchingAgentId === selectedItem.agentData.agentId ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <UserCheck className="h-3 w-3" />
                      )}
                      Run Live AI Field Check
                    </Button>
                  )}
                </>
              )}

              {(interactTab === "call" || interactTab === "message" || interactTab === "email") && (
                <div className="space-y-1.5 text-xs">
                  {interactTab === "email" && (
                    <input
                      value={interactSubject}
                      onChange={(e) => setInteractSubject(e.target.value)}
                      placeholder="Email / Ticket Subject"
                      className="w-full rounded-md border bg-background px-2 py-1 text-[11px]"
                    />
                  )}
                  <textarea
                    rows={2}
                    value={interactMsg}
                    onChange={(e) => setInteractMsg(e.target.value)}
                    placeholder={
                      interactTab === "call"
                        ? `Call brief for ext ${selectedItem.agentData.voipExtension || "VoIP"}...`
                        : interactTab === "message"
                          ? "Direct chat instruction to this Field Agent..."
                          : "Email / Support Ticket details for this Field Agent..."
                    }
                    className="w-full rounded-md border bg-background px-2 py-1 text-[11px]"
                  />
                  <Button
                    size="sm"
                    className="w-full h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white gap-1"
                    disabled={interacting || !onInteractAiFieldStaff}
                    onClick={async () => {
                      if (!onInteractAiFieldStaff) return
                      const ag = selectedItem.agentData
                      const actionMap = {
                        call: "ON_CALL",
                        message: "MESSAGING_CHAT",
                        email: "CHECKING_EMAIL",
                      } as const
                      const sentText = interactMsg.trim() || (interactTab === "call" ? "Live voice status check" : interactSubject.trim() || "Field status check")
                      setLiveActionOverrides((p) => ({ ...p, [ag.agentId]: actionMap[interactTab] }))
                      setInteracting(true)
                      try {
                        const res = await onInteractAiFieldStaff({
                          agentId: ag.agentId,
                          mode: interactTab,
                          subject: interactSubject.trim() || undefined,
                          message: sentText,
                        })
                        const replyText =
                          res?.reply ||
                          res?.data?.reply ||
                          res?.transcript ||
                          res?.message ||
                          `Acknowledged via ${interactTab.toUpperCase()}`
                        setInteractFeedback(replyText)
                        setAgentThreads((prev) => ({
                          ...prev,
                          [ag.agentId]: [
                            ...(prev[ag.agentId] || []),
                            {
                              id: `${Date.now()}`,
                              mode: interactTab,
                              userText: sentText,
                              replyText,
                              time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
                            },
                          ],
                        }))
                        setInteractMsg("")
                        setInteractSubject("")
                        const activeAgentId = ag.agentId
                        window.setTimeout(() => {
                          setLiveActionOverrides((prev) => {
                            if (!(activeAgentId in prev)) return prev
                            const next = { ...prev }
                            delete next[activeAgentId]
                            return next
                          })
                        }, interactTab === "call" ? 14000 : 9000)
                      } finally {
                        setInteracting(false)
                      }
                    }}
                  >
                    {interacting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                    {interactTab === "call"
                      ? `Call Ext ${selectedItem.agentData.voipExtension || "Agent"}`
                      : interactTab === "message"
                        ? "Send Chat Message"
                        : "Send Email / Ticket"}
                  </Button>
                </div>
              )}

              {interactTab === "assign" && (
                <div className="space-y-1.5 text-xs">
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="block text-[10px] text-muted-foreground mb-0.5">Area / Sector</label>
                      <input
                        value={assignAreaInput}
                        onChange={(e) => setAssignAreaInput(e.target.value)}
                        placeholder="Kalanki, Chandragiri..."
                        className="w-full rounded-md border bg-background px-2 py-1 text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-muted-foreground mb-0.5">Field Level</label>
                      <select
                        value={assignLevelInput}
                        onChange={(e) => setAssignLevelInput(e.target.value as "SENIOR" | "JUNIOR" | "SUPPORTER")}
                        className="w-full rounded-md border bg-background px-1.5 py-1 text-[11px]"
                      >
                        <option value="SENIOR">SENIOR</option>
                        <option value="JUNIOR">JUNIOR</option>
                        <option value="SUPPORTER">SUPPORTER</option>
                      </select>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    className="w-full h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                    disabled={interacting || !onAssignAiFieldArea || !assignAreaInput.trim()}
                    onClick={async () => {
                      if (!onAssignAiFieldArea) return
                      const ag = selectedItem.agentData
                      setInteracting(true)
                      try {
                        await onAssignAiFieldArea(ag.agentId, {
                          fieldArea: assignAreaInput.trim(),
                          fieldLevel: assignLevelInput,
                          fieldTeam: `${assignAreaInput.trim()} Team`,
                        })
                        setInteractFeedback(`Reassigned to ${assignAreaInput.trim()} (${assignLevelInput})`)
                      } finally {
                        setInteracting(false)
                      }
                    }}
                  >
                    {interacting ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                    Save Area &amp; Level Assignment
                  </Button>
                </div>
              )}

              {Array.isArray(agentThreads[selectedItem.agentData.agentId]) &&
                agentThreads[selectedItem.agentData.agentId].length > 0 && (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto rounded-md border bg-background/80 p-2">
                    {agentThreads[selectedItem.agentData.agentId].map((msg) => (
                      <div key={msg.id} className="space-y-1 border-b last:border-b-0 pb-1.5 last:pb-0 text-[10.5px]">
                        <div className="flex items-center justify-between text-[9.5px] text-muted-foreground">
                          <span className="font-semibold uppercase text-indigo-500">{msg.mode}</span>
                          <span>{msg.time}</span>
                        </div>
                        <div className="rounded bg-indigo-500/10 px-2 py-1 font-medium text-foreground">
                          You: {msg.userText}
                        </div>
                        <div className="rounded bg-emerald-500/10 px-2 py-1 whitespace-pre-wrap text-foreground">
                          {msg.replyText}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

              {interactFeedback &&
                !(agentThreads[selectedItem.agentData.agentId]?.length > 0) && (
                  <div className="rounded-md border border-cyan-500/30 bg-cyan-500/10 p-2 text-[10.5px] whitespace-pre-wrap">
                    {interactFeedback}
                  </div>
                )}
            </div>
          )}

          {selectedHierarchy && selectedHierarchy.segments.length > 0 && (
            <div className="rounded-lg border border-indigo-500/25 bg-indigo-500/5 p-2.5 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
                  <GitBranch className="h-3.5 w-3.5" /> Connection Hierarchy
                </span>
                <span className="font-mono text-xs text-foreground">
                  Total: {formatDist(selectedHierarchy.totalMeters)}
                </span>
              </div>
              <div className="space-y-1.5">
                {selectedHierarchy.segments.map((seg, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 rounded-md border bg-background/80 px-2 py-1.5 text-[11px]">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">
                        {seg.fromLabel} → {seg.toLabel}
                      </div>
                      <div className="text-[10px] text-muted-foreground flex items-center gap-1.5">
                        <span className="uppercase">{seg.tier}</span>
                        {seg.meta && <span>· {seg.meta}</span>}
                        {seg.coreColor && (
                          <span className="inline-flex items-center gap-1">
                            · <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: resolveFiberColorHex(seg.coreColor, "#6366f1") }} />
                            {seg.coreColor}
                          </span>
                        )}
                      </div>
                    </div>
                    <Badge variant="secondary" className="font-mono text-[10px] shrink-0">
                      {formatDist(seg.distanceMeters)}
                    </Badge>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1 border-t border-indigo-500/15">
                <span>Est. Fiber Attenuation (1490nm)</span>
                <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">-{selectedHierarchy.estimatedLossDb} dB</span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 pt-1">
            {selectedItem.isCable && (
              <Button
                size="sm"
                className="flex-1 h-7 text-xs bg-pink-600 hover:bg-pink-700 text-white"
                onClick={focusSelectedCable}
              >
                Frame Full Wire Path
              </Button>
            )}
            {selectedItem.customerId && (
              <a
                href={`/customers/${selectedItem.customerId}`}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-md bg-primary text-primary-foreground px-2.5 py-1.5 text-xs font-semibold hover:opacity-90"
              >
                <ExternalLink className="h-3 w-3" /> Customer Profile
              </a>
            )}
            {selectedItem.coords && onFocusIn2D && (
              <Button
                size="sm"
                variant="outline"
                className="flex-1 h-7 text-xs"
                onClick={() => {
                  onFocusIn2D(selectedItem.coords[0], selectedItem.coords[1])
                  onExit3D()
                }}
              >
                Locate in 2D
              </Button>
            )}
            {selectedItem.coords && onStartRouteFrom && (
              <Button
                size="sm"
                variant="outline"
                className="w-full h-7 text-xs"
                onClick={() => {
                  onStartRouteFrom(selectedItem.coords[0], selectedItem.coords[1], selectedItem.name)
                  onExit3D()
                }}
              >
                Draw Fiber Route From Here (2D)
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
