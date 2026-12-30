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
  Map as MapIcon,
  Minus,
  Plus,
  Rotate3D,
  RotateCcw,
  Ruler,
  Satellite,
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
  const bw = compact ? 4.4 : 5.6
  const bh = compact ? 0.78 : 0.98
  sprite.scale.set(bw, bh, 1)
  sprite.userData.baseScale = [bw, bh]
  return sprite
}

export default function Fiber3DScene({
  displacedDevices,
  autoConnections,
  customNodes,
  routes,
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
  const [selectedItem, setSelectedItem] = useState<any | null>(null)
  const [selectedHierarchy, setSelectedHierarchy] = useState<HierarchySummary | null>(null)
  const [selectedCableId, setSelectedCableId] = useState<string | null>(null)
  const selectedCableIdRef = useRef<string | null>(null)
  selectedCableIdRef.current = selectedCableId
  const [hoveredName, setHoveredName] = useState<string | null>(null)
  const [tileLoading, setTileLoading] = useState(false)
  const [zoomHud, setZoomHud] = useState<{ altMeters: number; lodZoom: number }>({ altMeters: 850, lodZoom: 14 })
  const cableHighlightGroupRef = useRef<THREE.Group | null>(null)
  const cableMetaByIdRef = useRef<Map<string, { pts3D: THREE.Vector3[]; colorHex: number; payload: any }>>(new Map())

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

  const bounds = useMemo(() => {
    const pts: [number, number][] = []
    visibleDevices.forEach((d) => pts.push(d.displayCoords))
    visibleCustomNodes.forEach((n) => pts.push([Number(n.latitude), Number(n.longitude)]))
    visibleRoutes.forEach((r) => {
      if (Array.isArray(r.pathJson)) {
        r.pathJson.forEach((pt: [number, number]) => pts.push(pt))
      }
    })
    if (pts.length === 0) {
      return { minLat: 27.67, maxLat: 27.71, minLng: 85.23, maxLng: 85.28, centerLat: 27.6905, centerLng: 85.255, spanDeg: 0.04 }
    }
    let minLat = Infinity
    let maxLat = -Infinity
    let minLng = Infinity
    let maxLng = -Infinity
    for (const [la, lo] of pts) {
      if (!Number.isFinite(la) || !Number.isFinite(lo)) continue
      if (la < minLat) minLat = la
      if (la > maxLat) maxLat = la
      if (lo < minLng) minLng = lo
      if (lo > maxLng) maxLng = lo
    }
    const centerLat = (minLat + maxLat) / 2
    const centerLng = (minLng + maxLng) / 2
    const spanDeg = Math.max(0.012, Math.max(maxLat - minLat, maxLng - minLng))
    return { minLat, maxLat, minLng, maxLng, centerLat, centerLng, spanDeg }
  }, [visibleDevices, visibleCustomNodes, visibleRoutes])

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
            coreColor: backConn.coreColor || dev.details?.upstreamCoreColor || null,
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
      setSelectedHierarchy(focusTarget.hierarchy ?? computeLocalHierarchy(focusTarget.item))
    }
    if (!projectFnRef.current || !cameraRef.current || !controlsRef.current) return
    const [x, z] = projectFnRef.current(focusTarget.lat, focusTarget.lng)
    if (!Number.isFinite(x) || !Number.isFinite(z)) return

    const endTarget = new THREE.Vector3(x, 0.8, z)
    const endPos = new THREE.Vector3(x + 4.5, 9.5, z + 12)
    flyAnimRef.current = { endPos, endTarget, active: true }
    lastCameraRef.current = {
      pos: [endPos.x, endPos.y, endPos.z],
      target: [endTarget.x, endTarget.y, endTarget.z],
    }

    if (selectionRingRef.current) {
      selectionRingRef.current.position.set(x, 0.12, z)
      selectionRingRef.current.visible = true
    }
    if (selectionBeamRef.current) {
      selectionBeamRef.current.position.set(x, 3.2, z)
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
    const pinGeo = new THREE.SphereGeometry(0.6, 12, 12)
    const pinMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.7 })

    measurePts3D.forEach(([la, lo], idx) => {
      const [x, z] = proj(la, lo)
      const pt = new THREE.Vector3(x, 1.8, z)
      vecs.push(pt)
      const pin = new THREE.Mesh(pinGeo, pinMat)
      pin.position.copy(pt)
      grp.add(pin)

      const label = makeTextSprite(`P${idx + 1}`, "#ffffff", "rgba(217,119,6,0.95)", true)
      if (label) {
        label.scale.set(4.5, 1.0, 1)
        label.position.set(x, 3.8, z)
        grp.add(label)
      }
    })

    if (vecs.length >= 2) {
      const curve = new THREE.CatmullRomCurve3(vecs)
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, Math.max(12, vecs.length * 10), 0.24, 8, false),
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

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(isDark ? "#0b1120" : "#dbeafe")
    scene.fog = new THREE.FogExp2(isDark ? "#0b1120" : "#dbeafe", 0.0004)

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.08, 6000)
    if (lastCameraRef.current) {
      camera.position.set(...lastCameraRef.current.pos)
    } else {
      camera.position.set(0, 145, 185)
    }
    cameraRef.current = camera

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    container.innerHTML = ""
    container.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.enablePan = true
    controls.screenSpacePanning = false
    controls.panSpeed = 2.0
    controls.zoomSpeed = 1.65
    controls.rotateSpeed = 0.78
    controls.maxPolarAngle = Math.PI / 2 - 0.02
    controls.minDistance = 0.8
    controls.maxDistance = 1800
    if (lastCameraRef.current) {
      controls.target.set(...lastCameraRef.current.target)
    } else {
      controls.target.set(0, 0.8, 0)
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

    const hemi = new THREE.HemisphereLight(0xffffff, isDark ? 0x1e293b : 0x64748b, 1.05)
    scene.add(hemi)

    const sun = new THREE.DirectionalLight(0xffffff, 1.05)
    sun.position.set(220, 360, 180)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.camera.near = 10
    sun.shadow.camera.far = 1400
    const dShadow = 520
    sun.shadow.camera.left = -dShadow
    sun.shadow.camera.right = dShadow
    sun.shadow.camera.top = dShadow
    sun.shadow.camera.bottom = -dShadow
    scene.add(sun)

    const WORLD_SIZE = 1050
    let zoom = bounds.spanDeg < 0.018 ? 15 : bounds.spanDeg < 0.065 ? 14 : 13
    const calcTileRange = (z: number) => {
      const txMin = Math.floor(lon2tile(bounds.minLng, z)) - 2
      const txMax = Math.floor(lon2tile(bounds.maxLng, z)) + 3
      const tyMin = Math.floor(lat2tile(bounds.maxLat, z)) - 2
      const tyMax = Math.floor(lat2tile(bounds.minLat, z)) + 3
      return { txMin, txMax, tyMin, tyMax, cols: txMax - txMin, rows: tyMax - tyMin }
    }
    let range = calcTileRange(zoom)
    while ((range.cols > 11 || range.rows > 11) && zoom > 11) {
      zoom -= 1
      range = calcTileRange(zoom)
    }
    const side = Math.max(9, Math.min(11, Math.max(range.cols, range.rows)))
    const centerTx = Math.floor(lon2tile(bounds.centerLng, zoom))
    const centerTy = Math.floor(lat2tile(bounds.centerLat, zoom))
    const half = Math.floor(side / 2)
    const minTx = centerTx - half
    const maxTx = minTx + side
    const minTy = centerTy - half
    const maxTy = minTy + side

    const west = tile2lon(minTx, zoom)
    const east = tile2lon(maxTx, zoom)
    const north = tile2lat(minTy, zoom)
    const south = tile2lat(maxTy, zoom)

    const project = (lat: number, lng: number): [number, number] => {
      const u = (lng - west) / (east - west)
      const v = (north - lat) / (north - south)
      return [(u - 0.5) * WORLD_SIZE, (v - 0.5) * WORLD_SIZE]
    }
    const unproject = (x: number, z: number): [number, number] => {
      const u = x / WORLD_SIZE + 0.5
      const v = z / WORLD_SIZE + 0.5
      const lng = west + u * (east - west)
      const lat = north - v * (north - south)
      return [lat, lng]
    }
    projectFnRef.current = project
    unprojectFnRef.current = unproject

    const skirtMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_SIZE * 4, WORLD_SIZE * 4),
      new THREE.MeshStandardMaterial({ color: isDark ? 0x0f172a : 0xdbe5d6, roughness: 1, metalness: 0 })
    )
    skirtMesh.rotation.x = -Math.PI / 2
    skirtMesh.position.y = -0.35
    scene.add(skirtMesh)

    const groundCanvas = document.createElement("canvas")
    const TILE_PX = 256
    groundCanvas.width = side * TILE_PX
    groundCanvas.height = side * TILE_PX
    const gCtx = groundCanvas.getContext("2d")
    if (gCtx) {
      gCtx.fillStyle = isDark ? "#0f172a" : "#e2e8f0"
      gCtx.fillRect(0, 0, groundCanvas.width, groundCanvas.height)
    }
    const groundTex = new THREE.CanvasTexture(groundCanvas)
    groundTex.minFilter = THREE.LinearMipmapLinearFilter
    groundTex.magFilter = THREE.LinearFilter
    groundTex.anisotropy = renderer.capabilities.getMaxAnisotropy()
    const groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.94, metalness: 0.02 })
    )
    groundMesh.rotation.x = -Math.PI / 2
    groundMesh.receiveShadow = true
    scene.add(groundMesh)

    // Dynamic High-Resolution Street-Level LOD Tile Overlay (9x9 grid fills entire viewport crisply at z=16/17/18/19!)
    const DETAIL_SIDE = 9
    const detailCanvas = document.createElement("canvas")
    detailCanvas.width = DETAIL_SIDE * TILE_PX
    detailCanvas.height = DETAIL_SIDE * TILE_PX
    const dCtx = detailCanvas.getContext("2d")
    const detailTex = new THREE.CanvasTexture(detailCanvas)
    detailTex.minFilter = THREE.LinearMipmapLinearFilter
    detailTex.magFilter = THREE.LinearFilter
    detailTex.anisotropy = renderer.capabilities.getMaxAnisotropy()
    const detailMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({
        map: detailTex,
        roughness: 0.94,
        metalness: 0.02,
        transparent: true,
        opacity: 1,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    )
    detailMesh.rotation.x = -Math.PI / 2
    detailMesh.position.y = 0.03
    detailMesh.receiveShadow = true
    detailMesh.visible = false
    scene.add(detailMesh)

    const tileImageCache = new Map<string, HTMLImageElement>()
    let lastDetailKey = ""
    let detailTimer: number | null = null
    let detailReqId = 0

    // Real-world meters per 3D world unit so Altitude HUD feels accurate
    const worldSpanMeters = haversineMeters([north, west], [north, east])
    const metersPerUnit = Math.max(0.5, worldSpanMeters / WORLD_SIZE)

    const loadHighResDetailPatch = (targetLat: number, targetLng: number, targetZoom: number) => {
      const cTx = Math.floor(lon2tile(targetLng, targetZoom))
      const cTy = Math.floor(lat2tile(targetLat, targetZoom))
      const key = `${groundStyle}:${targetZoom}:${cTx}:${cTy}`
      if (key === lastDetailKey) return
      lastDetailKey = key

      const dHalf = Math.floor(DETAIL_SIDE / 2)
      const dMinTx = cTx - dHalf
      const dMaxTx = dMinTx + DETAIL_SIDE
      const dMinTy = cTy - dHalf
      const dMaxTy = dMinTy + DETAIL_SIDE

      const dWest = tile2lon(dMinTx, targetZoom)
      const dEast = tile2lon(dMaxTx, targetZoom)
      const dNorth = tile2lat(dMinTy, targetZoom)
      const dSouth = tile2lat(dMaxTy, targetZoom)

      const [x1, z1] = project(dNorth, dWest)
      const [x2, z2] = project(dSouth, dEast)
      const patchW = Math.abs(x2 - x1)
      const patchH = Math.abs(z2 - z1)
      if (!Number.isFinite(patchW) || !Number.isFinite(patchH) || patchW <= 0.05 || patchH <= 0.05) return

      const reqId = ++detailReqId
      const promises: Promise<void>[] = []

      for (let dx = 0; dx < DETAIL_SIDE; dx += 1) {
        for (let dy = 0; dy < DETAIL_SIDE; dy += 1) {
          const tx = dMinTx + dx
          const ty = dMinTy + dy
          const url =
            groundStyle === "satellite"
              ? `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${targetZoom}/${ty}/${tx}`
              : `https://tile.openstreetmap.org/${targetZoom}/${tx}/${ty}.png`
          const cached = tileImageCache.get(url)
          if (cached) {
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
        if (cancelled || reqId !== detailReqId || !dCtx) return
        dCtx.clearRect(0, 0, detailCanvas.width, detailCanvas.height)
        let drawn = 0
        for (let dx = 0; dx < DETAIL_SIDE; dx += 1) {
          for (let dy = 0; dy < DETAIL_SIDE; dy += 1) {
            const tx = dMinTx + dx
            const ty = dMinTy + dy
            const url =
              groundStyle === "satellite"
                ? `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${targetZoom}/${ty}/${tx}`
                : `https://tile.openstreetmap.org/${targetZoom}/${tx}/${ty}.png`
            const img = tileImageCache.get(url)
            if (img) {
              dCtx.drawImage(img, dx * TILE_PX, dy * TILE_PX, TILE_PX, TILE_PX)
              drawn += 1
            }
          }
        }
        if (drawn > 0) {
          detailMesh.position.set((x1 + x2) / 2, 0.03, (z1 + z2) / 2)
          detailMesh.scale.set(patchW, patchH, 1)
          detailTex.needsUpdate = true
          detailMesh.visible = true
        }
      })
    }

    const scheduleDetailUpdate = () => {
      if (detailTimer !== null) window.clearTimeout(detailTimer)
      detailTimer = window.setTimeout(() => {
        const dist = camera.position.distanceTo(controls.target)
        const targetZoom = dist < 12 ? 19 : dist < 34 ? 18 : dist < 90 ? 17 : dist < 210 ? 16 : zoom
        setZoomHud({ altMeters: Math.max(2, Math.round(camera.position.y * metersPerUnit)), lodZoom: targetZoom })
        if (targetZoom <= zoom) {
          detailMesh.visible = false
          lastDetailKey = ""
          return
        }
        const [tLat, tLng] = unproject(controls.target.x, controls.target.z)
        if (Number.isFinite(tLat) && Number.isFinite(tLng)) {
          loadHighResDetailPatch(tLat, tLng, targetZoom)
        }
      }, 150)
    }

    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 1.05, 32),
      new THREE.MeshBasicMaterial({ color: 0xec4899, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    )
    selRing.rotation.x = -Math.PI / 2
    selRing.position.y = 0.12
    selRing.visible = false
    scene.add(selRing)
    selectionRingRef.current = selRing

    const selBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.12, 6.4, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xec4899, transparent: true, opacity: 0.34, side: THREE.DoubleSide })
    )
    selBeam.position.y = 3.2
    selBeam.visible = false
    scene.add(selBeam)
    selectionBeamRef.current = selBeam

    if (activeFocusCoordsRef.current) {
      const [fx, fz] = project(activeFocusCoordsRef.current[0], activeFocusCoordsRef.current[1])
      if (Number.isFinite(fx) && Number.isFinite(fz)) {
        selRing.position.set(fx, 0.12, fz)
        selRing.visible = true
        selBeam.position.set(fx, 3.2, fz)
        selBeam.visible = true
      }
    }

    const measureGroup = new THREE.Group()
    scene.add(measureGroup)
    measureGroupRef.current = measureGroup

    let cancelled = false
    setTileLoading(true)
    const tilePromises: Promise<void>[] = []
    for (let dx = 0; dx < side; dx += 1) {
      for (let dy = 0; dy < side; dy += 1) {
        const tx = minTx + dx
        const ty = minTy + dy
        const url =
          groundStyle === "satellite"
            ? `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${ty}/${tx}`
            : `https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`
        tilePromises.push(
          new Promise<void>((resolve) => {
            const img = new Image()
            img.crossOrigin = "anonymous"
            img.onload = () => {
              if (!cancelled && gCtx) {
                gCtx.drawImage(img, dx * TILE_PX, dy * TILE_PX, TILE_PX, TILE_PX)
                groundTex.needsUpdate = true
              }
              resolve()
            }
            img.onerror = () => resolve()
            img.src = url
          })
        )
      }
    }
    Promise.all(tilePromises).finally(() => {
      if (!cancelled) setTileLoading(false)
    })

    const pickables: THREE.Object3D[] = []
    const deviceGroups: THREE.Group[] = []
    const labelSprites: THREE.Sprite[] = []

    // Sleek, street-proportioned telecom assets (scaled uniformly on X/Y/Z — zero skyscraper distortion!)
    const poleGeo = new THREE.CylinderGeometry(0.045, 0.062, 1.35, 10)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.35 })
    const fdbBoxGeo = new THREE.BoxGeometry(0.26, 0.32, 0.2)
    const mdbBoxGeo = new THREE.BoxGeometry(0.4, 0.48, 0.28)
    const oltTowerGeo = new THREE.BoxGeometry(0.9, 2.4, 0.9)
    const oltCollarGeo = new THREE.BoxGeometry(0.98, 0.2, 0.98)
    const houseGeo = new THREE.BoxGeometry(0.46, 0.38, 0.46)
    const roofGeo = new THREE.ConeGeometry(0.37, 0.24, 4)
    const beaconGeo = new THREE.SphereGeometry(0.13, 12, 12)

    const oltMat = new THREE.MeshStandardMaterial({ color: 0x4f46e5, emissive: 0x312e81, emissiveIntensity: 0.28, roughness: 0.35 })
    const mdbMat = new THREE.MeshStandardMaterial({ color: 0x7c3aed, emissive: 0x4c1d95, emissiveIntensity: 0.28, roughness: 0.38 })
    const fdbMat = new THREE.MeshStandardMaterial({ color: 0x0891b2, emissive: 0x155e75, emissiveIntensity: 0.25, roughness: 0.38 })
    const hlMat = new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.65, roughness: 0.25 })
    const houseMat = new THREE.MeshStandardMaterial({ color: isDark ? 0x475569 : 0xf8fafc, roughness: 0.6 })
    const roofMat = new THREE.MeshStandardMaterial({ color: isDark ? 0x64748b : 0x94a3b8, roughness: 0.65 })
    const onlineLedMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.9 })
    const offlineLedMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0xe11d48, emissiveIntensity: 0.9 })

    const hasTrace = Boolean(highlightedNodeIds && highlightedNodeIds.size > 0)

    visibleDevices.forEach((item, idx) => {
      const dev = item.raw
      const [x, z] = project(item.displayCoords[0], item.displayCoords[1])
      if (Math.abs(x) > WORLD_SIZE * 0.52 || Math.abs(z) > WORLD_SIZE * 0.52) return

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
        tower.position.y = 1.2
        tower.castShadow = true
        tower.userData = pickData
        group.add(tower)
        pickables.push(tower)

        const collar = new THREE.Mesh(oltCollarGeo, isOnline ? onlineLedMat : offlineLedMat)
        collar.position.y = 2.25
        group.add(collar)

        if (labelMode !== "off") {
          const sp = makeTextSprite(`OLT · ${dev.name}`, "#ffffff", "rgba(79,70,229,0.95)", false)
          if (sp) {
            sp.position.set(x, 3.1, z)
            sp.userData.baseY = 3.1
            scene.add(sp)
            labelSprites.push(sp)
          }
        }
      } else if (kind === "SPLITTER") {
        const pole = new THREE.Mesh(poleGeo, poleMat)
        pole.position.y = 0.675
        pole.castShadow = true
        pole.userData = pickData
        group.add(pole)
        pickables.push(pole)

        const box = new THREE.Mesh(isMdb ? mdbBoxGeo : fdbBoxGeo, isHighlighted ? hlMat : isMdb ? mdbMat : fdbMat)
        box.position.y = isMdb ? 1.48 : 1.38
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
            const by = isMdb ? 2.2 : 1.95
            sp.position.set(x, by, z)
            sp.userData.baseY = by
            scene.add(sp)
            labelSprites.push(sp)
          }
        }
      } else {
        const house = new THREE.Mesh(houseGeo, isHighlighted ? hlMat : houseMat)
        house.position.y = 0.19
        house.castShadow = true
        house.userData = pickData
        group.add(house)
        pickables.push(house)

        const roof = new THREE.Mesh(roofGeo, roofMat)
        roof.position.y = 0.5
        roof.rotation.y = Math.PI / 4
        roof.userData = pickData
        group.add(roof)
        pickables.push(roof)

        const beacon = new THREE.Mesh(beaconGeo, isOnline ? onlineLedMat : offlineLedMat)
        beacon.position.y = 0.72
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
            sp.position.set(x, 1.35, z)
            sp.userData.baseY = 1.35
            scene.add(sp)
            labelSprites.push(sp)
          }
        }
      }

      scene.add(group)
      deviceGroups.push(group)
    })

    visibleCustomNodes.forEach((node) => {
      const [x, z] = project(Number(node.latitude), Number(node.longitude))
      if (Math.abs(x) > WORLD_SIZE * 0.52 || Math.abs(z) > WORLD_SIZE * 0.52) return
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
      pole.position.y = 0.675
      pole.userData = pickData
      group.add(pole)
      pickables.push(pole)

      const cap = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.45 })
      )
      cap.position.y = 1.52
      cap.userData = pickData
      group.add(cap)
      pickables.push(cap)

      if (labelMode === "all") {
        const sp = makeTextSprite(`${node.nodeType} · ${node.name}`, "#ffffff", "rgba(217,119,6,0.94)", true)
        if (sp) {
          sp.position.set(x, 2.2, z)
          sp.userData.baseY = 2.2
          scene.add(sp)
          labelSprites.push(sp)
        }
      }
      scene.add(group)
      deviceGroups.push(group)
    })

    // Group ALL fiber cables so their vertical elevation tracks uniform deviceGroups scale seamlessly!
    const cablesGroup = new THREE.Group()
    scene.add(cablesGroup)
    const cableHighlightGroup = new THREE.Group()
    cablesGroup.add(cableHighlightGroup)
    cableHighlightGroupRef.current = cableHighlightGroup
    const cableMetaById = new Map<string, { pts3D: THREE.Vector3[]; colorHex: number; payload: any }>()
    cableMetaByIdRef.current = cableMetaById

    const cableHitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    const pulseTrackers: Array<{ curve: THREE.CatmullRomCurve3; mesh: THREE.Mesh; speed: number; offset: number }> = []
    const pulseGeo = new THREE.SphereGeometry(0.11, 8, 8)
    const pulseMatCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    const pulseMatPink = new THREE.MeshBasicMaterial({ color: 0xf472b6 })

    const renderSelectedCableHighlight = (cableId: string | null) => {
      while (cableHighlightGroup.children.length > 0) {
        const ch = cableHighlightGroup.children[0]
        cableHighlightGroup.remove(ch)
      }
      if (!cableId) return
      const meta = cableMetaById.get(cableId)
      if (!meta || meta.pts3D.length < 2) return
      const curve = new THREE.CatmullRomCurve3(meta.pts3D)
      const segs = Math.max(16, Math.min(96, meta.pts3D.length * 6))
      const glowTube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, segs, 0.13, 10, false),
        new THREE.MeshStandardMaterial({
          color: 0xff2e93,
          emissive: 0xff2e93,
          emissiveIntensity: 0.95,
          roughness: 0.2,
          metalness: 0.15,
        })
      )
      cableHighlightGroup.add(glowTube)

      // Start & End anchor beacons on the selected cable so user sees exact actual path endpoints
      const pinGeo = new THREE.SphereGeometry(0.24, 14, 14)
      const startPin = new THREE.Mesh(pinGeo, new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.9 }))
      startPin.position.copy(meta.pts3D[0])
      cableHighlightGroup.add(startPin)

      const endPin = new THREE.Mesh(pinGeo, new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.9 }))
      endPin.position.copy(meta.pts3D[meta.pts3D.length - 1])
      cableHighlightGroup.add(endPin)

      // Midpoint distance badge along the actual wire
      const midPt = curve.getPointAt(0.5)
      const distLabel = meta.payload?.details?.pathLength
        ? `${meta.payload.name} (${meta.payload.details.pathLength})`
        : meta.payload?.name || "Selected Fiber"
      const sp = makeTextSprite(distLabel, "#ffffff", "rgba(219,39,119,0.96)", false)
      if (sp) {
        sp.position.set(midPt.x, midPt.y + 1.15, midPt.z)
        cableHighlightGroup.add(sp)
      }
    }

    const add3DCable = (
      cableId: string,
      pts3D: THREE.Vector3[],
      colorHex: number,
      radius: number,
      dimmed: boolean,
      animate = false,
      pulseMat = pulseMatCyan,
      cablePayload?: any,
      midCoords?: [number, number]
    ) => {
      if (pts3D.length < 2) return
      const curve = new THREE.CatmullRomCurve3(pts3D)
      const tubularSegs = Math.max(10, Math.min(64, pts3D.length * 4))
      const tubeGeo = new THREE.TubeGeometry(curve, tubularSegs, radius, 7, false)
      // Solid opaque crisp cables by default (ZERO washed-out translucent fading!); only dim slightly when another trace is active
      const tubeMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: dimmed ? 0.08 : 0.34,
        roughness: 0.32,
        metalness: 0.14,
        transparent: dimmed,
        opacity: dimmed ? 0.42 : 1.0,
      })
      const tube = new THREE.Mesh(tubeGeo, tubeMat)
      cablesGroup.add(tube)

      if (cablePayload) {
        cableMetaById.set(cableId, { pts3D, colorHex, payload: cablePayload })
        // Dedicated generous invisible click-hit tube so thin wires are effortless to hover & click!
        const hitTube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, Math.max(8, Math.min(36, pts3D.length * 2)), Math.max(0.28, radius * 4.5), 6, false),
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

      if (animate && pulseTrackers.length < 64) {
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

    visibleConnections.slice(0, 500).forEach((conn) => {
      const fromPt = conn.resolvedFrom || conn.from
      const toPt = conn.resolvedTo || conn.to
      if (!Array.isArray(fromPt) || !Array.isArray(toPt)) return

      const isHL = Boolean(highlightedConnIds?.has(conn.id))
      const y1 = conn.tier === "backbone" ? 2.1 : conn.tier === "distribution" ? 1.48 : 1.38
      const y2 = conn.tier === "drop" ? 0.72 : 1.38
      const fallbackHex = conn.tier === "backbone" ? "#6366f1" : conn.tier === "distribution" ? "#8b5cf6" : "#10b981"
      const resolvedHexStr = isHL ? "#ec4899" : conn.coreColor ? resolveFiberColorHex(conn.coreColor, fallbackHex) : fallbackHex
      const color = new THREE.Color(resolvedHexStr).getHex()
      const radius = isHL ? 0.088 : conn.tier === "backbone" ? 0.068 : conn.tier === "distribution" ? 0.052 : 0.042
      const dimmed = hasTrace && !isHL

      // Prefer exact road-snapped path -> else smart anti-overlap curvedPath -> else gentle sag span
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
        const vecs = sampled.map((pt: [number, number], idx: number) => {
          const [rx, rz] = project(pt[0], pt[1])
          const t = idx / Math.max(1, sampled.length - 1)
          const arch = Math.sin(t * Math.PI) * 0.14
          const y = idx === 0 ? y1 : idx === sampled.length - 1 ? y2 : y1 * (1 - t) + y2 * t + arch
          return new THREE.Vector3(rx, y, rz)
        })
        add3DCable(
          conn.id,
          vecs,
          color,
          radius,
          dimmed,
          isHL || (!hasTrace && conn.tier === "backbone"),
          isHL ? pulseMatPink : pulseMatCyan,
          cablePayload,
          midGeoPt
        )
      } else {
        const [fx, fz] = project(fromPt[0], fromPt[1])
        const [tx, tz] = project(toPt[0], toPt[1])
        if (Math.abs(fx) > WORLD_SIZE * 0.52 || Math.abs(tx) > WORLD_SIZE * 0.52) return
        const midSag = Math.max(0.75, (y1 + y2) / 2 - 0.18)
        const mid = new THREE.Vector3((fx + tx) / 2, midSag, (fz + tz) / 2)
        add3DCable(
          conn.id,
          [new THREE.Vector3(fx, y1, fz), mid, new THREE.Vector3(tx, y2, tz)],
          color,
          radius,
          dimmed,
          isHL || (!hasTrace && conn.tier === "backbone"),
          isHL ? pulseMatPink : pulseMatCyan,
          cablePayload,
          midGeoPt
        )
      }
    })

    visibleRoutes.forEach((rt) => {
      const pathPts = Array.isArray(rt.pathJson) ? rt.pathJson : []
      if (pathPts.length < 2) return
      const vecs = pathPts.map((pt: [number, number]) => {
        const [rx, rz] = project(pt[0], pt[1])
        return new THREE.Vector3(rx, 1.7, rz)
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
        0.085,
        false,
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

    // Re-apply cable highlight if a cable was already selected across re-renders
    if (selectedCableIdRef.current) {
      renderSelectedCableHighlight(selectedCableIdRef.current)
    }

    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2()
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    let pointerDownPos = { x: 0, y: 0 }
    let groundPanActive = false
    let groundPanLastPt = new THREE.Vector3()
    let groundPanPrevEnable = true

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
      // Reject extreme horizon intersections far behind/beyond camera
      const dist = camera.position.distanceTo(out)
      const camDist = camera.position.distanceTo(controls.target)
      return Number.isFinite(dist) && dist < Math.max(2400, camDist * 14)
    }

    const pickGroundOrDeviceCoords = (e: MouseEvent): [number, number] | null => {
      castRay(e)
      const devHits = raycaster.intersectObjects(pickables, false)
      if (devHits.length > 0 && devHits[0].object?.userData?.coords) {
        return devHits[0].object.userData.coords
      }
      const planeHit = new THREE.Vector3()
      if (intersectGroundPlane(e, planeHit)) {
        return unproject(planeHit.x, planeHit.z)
      }
      const groundHits = raycaster.intersectObject(groundMesh, false)
      if (groundHits.length > 0) {
        const p = groundHits[0].point
        return unproject(p.x, p.z)
      }
      return null
    }

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY }
      // True 1:1 ground-plane drag panning in Move mode (left-drag) or Right-drag in Rotate mode or Shift+Left-drag
      const wantsGroundPan =
        (navModeRef.current === "pan" && e.button === 0 && !e.altKey) ||
        (navModeRef.current === "orbit" && (e.button === 2 || (e.button === 0 && (e.shiftKey || e.ctrlKey))))
      if (wantsGroundPan) {
        const hit = new THREE.Vector3()
        if (intersectGroundPlane(e, hit)) {
          flyAnimRef.current.active = false
          groundPanActive = true
          groundPanLastPt.copy(hit)
          groundPanPrevEnable = controls.enabled
          controls.enabled = false
          renderer.domElement.setPointerCapture?.(e.pointerId)
          renderer.domElement.style.cursor = "grabbing"
          e.stopImmediatePropagation()
        }
      }
    }
    const onPointerMove = (e: PointerEvent) => {
      if (groundPanActive) {
        const curPt = new THREE.Vector3()
        if (intersectGroundPlane(e, curPt)) {
          const dx = groundPanLastPt.x - curPt.x
          const dz = groundPanLastPt.z - curPt.z
          const maxStep = Math.max(40, camera.position.distanceTo(controls.target) * 0.45)
          const clampedDx = THREE.MathUtils.clamp(dx, -maxStep, maxStep)
          const clampedDz = THREE.MathUtils.clamp(dz, -maxStep, maxStep)
          if (Number.isFinite(clampedDx) && Number.isFinite(clampedDz)) {
            camera.position.x += clampedDx
            camera.position.z += clampedDz
            controls.target.x += clampedDx
            controls.target.z += clampedDz
            lastCameraRef.current = {
              pos: [camera.position.x, camera.position.y, camera.position.z],
              target: [controls.target.x, controls.target.y, controls.target.z],
            }
            scheduleDetailUpdate()
          }
          // Re-intersect after camera moved so anchor stays locked under cursor
          intersectGroundPlane(e, groundPanLastPt)
        }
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
      // Prefer node hit over cable hit when overlapping right at a pole, otherwise pick the cable!
      const chosenHit = hits.find((h) => !h.object?.userData?.isCable) || hits[0]
      if (chosenHit && chosenHit.object?.userData?.payload) {
        const ud = chosenHit.object.userData
        const nextItem = { ...ud.payload, coords: ud.coords }
        setSelectedItem(nextItem)
        if (ud.isCable && ud.cableId) {
          setSelectedCableId(ud.cableId)
          setSelectedHierarchy(null)
          renderSelectedCableHighlight(ud.cableId)
          if (selectionRingRef.current) selectionRingRef.current.visible = false
          if (selectionBeamRef.current) selectionBeamRef.current.visible = false
        } else {
          setSelectedCableId(null)
          renderSelectedCableHighlight(null)
          setSelectedHierarchy(computeLocalHierarchy(nextItem))
          activeFocusCoordsRef.current = ud.coords
          if (ud.worldPos) {
            if (selectionRingRef.current) {
              selectionRingRef.current.position.set(ud.worldPos.x, 0.12, ud.worldPos.z)
              selectionRingRef.current.visible = true
            }
            if (selectionBeamRef.current) {
              selectionBeamRef.current.position.set(ud.worldPos.x, 3.2, ud.worldPos.z)
              selectionBeamRef.current.visible = true
            }
          }
        }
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
      const nextDist = Math.max(4.5, curOffset.length() * 0.5)
      curOffset.setLength(nextDist)
      const nextTarget = new THREE.Vector3(hit.x, 0.6, hit.z)
      const nextPos = nextTarget.clone().add(curOffset)
      nextPos.y = Math.max(2.2, nextPos.y)
      flyAnimRef.current = { endPos: nextPos, endTarget: nextTarget, active: true }
      scheduleDetailUpdate()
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
    const clock = new THREE.Clock()
    const forward = new THREE.Vector3()
    const right = new THREE.Vector3()
    const moveVec = new THREE.Vector3()

    const animate = () => {
      animId = requestAnimationFrame(animate)
      const delta = Math.min(clock.getDelta(), 0.05)
      const elapsed = clock.elapsedTime

      if (flyAnimRef.current.active) {
        const alpha = Math.min(1, delta * 6.5)
        camera.position.lerp(flyAnimRef.current.endPos, alpha)
        controls.target.lerp(flyAnimRef.current.endTarget, alpha)
        if (
          camera.position.distanceTo(flyAnimRef.current.endPos) < 0.35 &&
          controls.target.distanceTo(flyAnimRef.current.endTarget) < 0.35
        ) {
          camera.position.copy(flyAnimRef.current.endPos)
          controls.target.copy(flyAnimRef.current.endTarget)
          flyAnimRef.current.active = false
        }
      }

      const keys = keysPressedRef.current
      if (keys.size > 0) {
        flyAnimRef.current.active = false
        camera.getWorldDirection(forward)
        forward.y = 0
        forward.normalize()
        right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize()

        const camDist = camera.position.distanceTo(controls.target)
        const panStep = Math.max(45, camDist * 0.85) * delta
        moveVec.set(0, 0, 0)
        if (keys.has("w") || keys.has("arrowup")) moveVec.addScaledVector(forward, panStep)
        if (keys.has("s") || keys.has("arrowdown")) moveVec.addScaledVector(forward, -panStep)
        if (keys.has("d") || keys.has("arrowright")) moveVec.addScaledVector(right, panStep)
        if (keys.has("a") || keys.has("arrowleft")) moveVec.addScaledVector(right, -panStep)

        if (moveVec.lengthSq() > 0) {
          camera.position.add(moveVec)
          controls.target.add(moveVec)
          scheduleDetailUpdate()
        }
      }

      for (const p of pulseTrackers) {
        const t = (elapsed * p.speed + p.offset) % 1
        p.curve.getPointAt(t, p.mesh.position)
      }

      // Uniform Ratio-Based Zoom LOD Scaling (X=Y=Z) + matched cable Y-elevation — ZERO distortion, ZERO crowding!
      const camDist = camera.position.distanceTo(controls.target)
      const assetScale = THREE.MathUtils.clamp(camDist / 75, 0.22, 1.65)
      for (const grp of deviceGroups) {
        grp.scale.set(assetScale, assetScale, assetScale)
      }
      cablesGroup.scale.y = assetScale
      const lblFactor = THREE.MathUtils.clamp(camDist / 60, 0.16, 1.5)
      for (const sp of labelSprites) {
        const base = (sp.userData.baseScale as [number, number]) || [4.4, 0.78]
        sp.scale.set(base[0] * lblFactor, base[1] * lblFactor, 1)
        if (typeof sp.userData.baseY === "number") {
          sp.position.y = sp.userData.baseY * assetScale + 0.35 * lblFactor
        }
      }
      if (selectionRingRef.current && selectionRingRef.current.visible) {
        const pulse = (1 + Math.sin(elapsed * 4) * 0.14) * assetScale
        selectionRingRef.current.scale.set(pulse, pulse, 1)
      }
      if (selectionBeamRef.current && selectionBeamRef.current.visible) {
        selectionBeamRef.current.scale.set(assetScale, assetScale, assetScale)
        selectionBeamRef.current.position.y = 3.2 * assetScale
      }

      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    // Trigger street-level crisp LOD tiles on initial view & whenever camera stops moving/zooming
    controls.addEventListener("change", scheduleDetailUpdate)
    scheduleDetailUpdate()

    return () => {
      cancelled = true
      if (detailTimer !== null) window.clearTimeout(detailTimer)
      cancelAnimationFrame(animId)
      controls.removeEventListener("change", scheduleDetailUpdate)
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
  }, [visibleDevices, visibleCustomNodes, visibleConnections, visibleRoutes, bounds, groundStyle, labelMode, isDark, highlightedNodeIds, highlightedConnIds])

  const setCameraPreset = (preset: "iso" | "top" | "low") => {
    const cam = cameraRef.current
    const ctrl = controlsRef.current
    if (!cam || !ctrl) return
    flyAnimRef.current.active = false
    if (preset === "iso") {
      cam.position.set(0, 145, 185)
      ctrl.target.set(0, 0.8, 0)
    } else if (preset === "top") {
      cam.position.set(0, 380, 10)
      ctrl.target.set(0, 0, 0)
    } else {
      // True street-level inspection angle centered on current target
      const tx = ctrl.target.x
      const tz = ctrl.target.z
      cam.position.set(tx + 14, 7.5, tz + 18)
      ctrl.target.set(tx, 0.7, tz)
    }
    ctrl.update()
  }

  const focusSelectedCable = () => {
    const cam = cameraRef.current
    const ctrl = controlsRef.current
    if (!cam || !ctrl || !selectedCableId) return
    const meta = cableMetaByIdRef.current.get(selectedCableId)
    if (!meta || meta.pts3D.length < 2) return
    const box = new THREE.Box3()
    for (const p of meta.pts3D) box.expandByPoint(p)
    const center = new THREE.Vector3()
    const size = new THREE.Vector3()
    box.getCenter(center)
    box.getSize(size)
    const span = Math.max(8, Math.max(size.x, size.z) * 1.45)
    const endTarget = new THREE.Vector3(center.x, 0.8, center.z)
    const endPos = new THREE.Vector3(center.x + span * 0.45, Math.max(6, span * 0.65), center.z + span * 0.75)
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
    const step = Math.max(25, camDist * 0.28)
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
    const newLen = Math.max(0.9, Math.min(1600, dir.length() * factor))
    dir.setLength(newLen)
    cam.position.copy(ctrl.target).add(dir)
    ctrl.update()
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
        <Badge variant="outline" className="font-mono text-[10px] px-2 h-6 bg-muted/40">
          Alt {zoomHud.altMeters >= 1000 ? `${(zoomHud.altMeters / 1000).toFixed(1)}km` : `${zoomHud.altMeters}m`} · Z{zoomHud.lodZoom}
        </Badge>
        {tileLoading && <span className="text-[10px] text-muted-foreground ml-1">Loading tiles…</span>}
      </div>

      {hoveredName && (
        <div className={`pointer-events-none absolute top-[116px] ${hudLeftClass} z-20 rounded-lg border px-2.5 py-1 text-[11px] font-semibold shadow-md transition-all ${solidSurface}`}>
          {navMode === "measure" ? "Snap point to: " : "Click to inspect: "}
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
              ? "Left-drag: Move Map (1:1) · Double-click: Fly Here · Right-drag: Rotate · WASD/Arrows: Pan"
              : "Left-drag: Rotate 3D · Right-drag / Shift+Drag: Move Map · Double-click: Fly Here · WASD/Arrows: Pan"}
        </div>
        <div className="flex flex-wrap gap-3 pt-0.5">
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" /> OLT</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-violet-600" /> MDB</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-cyan-600" /> FDB</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> ONT Online</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> ONT Offline</span>
        </div>
      </div>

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
          <Button size="icon" variant="outline" className="h-7 w-9" onClick={() => zoomBy(0.75)} title="Zoom In">
            <Plus className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="outline" className="h-7 w-9" onClick={() => zoomBy(1.33)} title="Zoom Out">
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
            </div>
            <button
              onClick={() => {
                setSelectedItem(null)
                setSelectedHierarchy(null)
                setSelectedCableId(null)
                activeFocusCoordsRef.current = null
                if (selectionRingRef.current) selectionRingRef.current.visible = false
                if (selectionBeamRef.current) selectionBeamRef.current.visible = false
                if (cableHighlightGroupRef.current) {
                  while (cableHighlightGroupRef.current.children.length > 0) {
                    cableHighlightGroupRef.current.remove(cableHighlightGroupRef.current.children[0])
                  }
                }
              }}
              className="text-muted-foreground hover:text-foreground"
            >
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
