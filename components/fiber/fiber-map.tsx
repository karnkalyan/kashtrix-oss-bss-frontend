"use client"

import { useState, useEffect, useRef, useMemo, useCallback } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import "leaflet/dist/leaflet.css"
import { Marker, Polyline, Popup, TileLayer, Tooltip as LeafletTooltip, useMap, useMapEvents } from "react-leaflet"
import { SafeMapContainer as MapContainer } from "@/components/maps/safe-map-container"
import {
    Upload, Maximize2, Minimize2, Trash2, Search, Eye, EyeOff,
    X, Plus, Folder, FolderOpen, Layers,
    Users, ChevronLeft, ChevronRight, Target, MapPin,
    MousePointer2, Route as RouteIcon, PlusCircle, Undo2, Save,
    Ruler, Download, Box, Satellite, Mountain, Map as MapIcon,
    Calculator, Crosshair, ExternalLink, Copy, Cable, Wrench,
    AlertTriangle, CheckCircle2, Loader2, GitBranch, Phone, Wifi
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { toast } from "react-hot-toast"
import { cn } from "@/lib/utils"
import { apiRequest } from "@/lib/api"
import { useTheme } from "next-themes"
import {
    TIA_598_COLORS,
    resolveFiberColorHex,
    haversineMeters,
    calcPathMeters,
    displaceOverlappingDevices,
    buildSmartCurvedFiberPath,
    calculateOpticalBudget,
    locateOtdrPointOnPath,
    buildFiberBom,
    createTelecomSvgIcon,
    createVertexDotIcon,
    computeDetailedMeasurement,
    fetchRoadSnappedRoute,
} from "@/lib/fiber-gis-engine"

const Fiber3DScene = dynamic(() => import("./fiber-3d-scene"), {
    ssr: false,
    loading: () => (
        <div className="w-full h-full flex items-center justify-center bg-slate-950 text-slate-200 text-sm">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-violet-400" /> Loading Three.js 3D Fiber GIS Engine…
        </div>
    ),
})

type MapBasemap = "street" | "dark" | "satellite" | "hybrid" | "terrain"
type GisMode = "select" | "place" | "route" | "measure"

interface ContextMenuState {
    x: number
    y: number
    lat: number
    lng: number
    target?: {
        id: string
        name: string
        nodeType: string
        customerId?: number
        customerUniqueId?: string
        raw?: any
    } | null
}

/* ───────────────────────── LEAFLET ICON FIX ───────────────────────── */
const fixLeafletIcons = () => {
    if (typeof window === "undefined") return
    const L = require("leaflet")
    delete (L.Icon.Default.prototype as any)._getIconUrl
    L.Icon.Default.mergeOptions({
        iconRetinaUrl: "/leaflet/images/marker-icon-2x.png",
        iconUrl: "/leaflet/images/marker-icon.png",
        shadowUrl: "/leaflet/images/marker-shadow.png",
    })
}

/* ─────────────────────── FIBER LINE STYLES ─────────────────────── */
const FIBER_STYLES = {
    backbone:     { weight: 3.8, opacity: 0.85, color: "#4f46e5", darkColor: "#818cf8", dash: "" },
    distribution: { weight: 2.6, opacity: 0.78, color: "#7c3aed", darkColor: "#a78bfa", dash: "" },
    drop:         { weight: 2.0, opacity: 0.82, color: "#0ea5e9", darkColor: "#38bdf8", dash: "5 4" },
    highlighted:  { weight: 5.0, opacity: 1.0,  color: "#ec4899", darkColor: "#f472b6", dash: "" },
}

/* ─────────────────────── FILE PARSER ─────────────────────── */
const parseFile = async (file: File): Promise<any[]> => {
    const ext = file.name.split(".").pop()?.toLowerCase()
    let text = ""
    if (ext === "kmz") {
        const JSZip = (await import("jszip")).default
        const zip = new JSZip()
        const data = await zip.loadAsync(await file.arrayBuffer())
        const kmlFile = Object.keys(data.files).find(f => f.endsWith(".kml"))
        text = await data.file(kmlFile!)!.async("string")
    } else text = await file.text()

    const features: any[] = []
    const xml = new DOMParser().parseFromString(text, "text/xml")
    const nodes = xml.querySelectorAll("Placemark, maplayer, Entity")
    nodes.forEach(node => {
        const name = node.querySelector("name, layername")?.textContent || "Node"
        const coordNodes = node.querySelectorAll("coordinates, point")
        if (coordNodes.length > 0) {
            const coordStr = coordNodes[0].textContent?.trim() || ""
            if (coordStr.includes(",")) {
                const parts = coordStr.split(/\s+/)
                if (parts.length === 1) {
                    const [lngStr, latStr] = parts[0].split(",")
                    const lng = parseFloat(lngStr), lat = parseFloat(latStr)
                    if (!isNaN(lat) && !isNaN(lng)) features.push({ type: "Point", coords: [lat, lng], name })
                } else {
                    const path = parts.map(p => { const [lngStr, latStr] = p.split(","); return [parseFloat(latStr), parseFloat(lngStr)] }).filter(p => !isNaN(p[0]))
                    features.push({ type: "Line", path, name })
                }
            }
        }
    })
    return features
}

/* ─────────────────────── MAP CONTROLLERS ─────────────────────── */
function MapController({
    focusPosition,
    zoom,
    invalidate,
    onMapReady,
}: {
    focusPosition: [number, number] | null
    zoom: number
    invalidate: number
    onMapReady?: (map: any) => void
}) {
    const map = useMap()
    useEffect(() => { onMapReady?.(map) }, [map, onMapReady])
    useEffect(() => { const t = setTimeout(() => map.invalidateSize(), 150); return () => clearTimeout(t) }, [map, invalidate])
    useEffect(() => {
        const t = setTimeout(() => {
            if (focusPosition) map.setView(focusPosition, zoom, { animate: true })
            else map.setZoom(zoom, { animate: true })
        }, 80)
        return () => clearTimeout(t)
    }, [map, focusPosition, zoom])
    return null
}

function MapEventCapture({
    mode,
    onMapClick,
    onEmptySelectClick,
    onMapContextMenu,
}: {
    mode: GisMode
    onMapClick: (lat: number, lng: number) => void
    onEmptySelectClick?: () => void
    onMapContextMenu: (x: number, y: number, lat: number, lng: number) => void
}) {
    useMapEvents({
        click(e) {
            if (mode !== "select") {
                onMapClick(e.latlng.lat, e.latlng.lng)
            } else {
                onEmptySelectClick?.()
            }
        },
        contextmenu(e) {
            e.originalEvent.preventDefault()
            onMapContextMenu(e.originalEvent.clientX, e.originalEvent.clientY, e.latlng.lat, e.latlng.lng)
        },
    })
    return null
}

/* ═══════════════════════ MAIN COMPONENT ═══════════════════════ */
export default function FiberGISMap() {
    const { resolvedTheme } = useTheme()
    const isDark = resolvedTheme === "dark"
    const containerRef = useRef<HTMLDivElement>(null)
    const mapInstanceRef = useRef<any>(null)

    // UI state
    const [isFullScreen, setIsFullScreen] = useState(false)
    const [panelTab, setPanelTab] = useState<"layers" | "gis" | "qgis" | "files" | "subscribers">("layers")
    const [panelOpen, setPanelOpen] = useState(true)
    const [search, setSearch] = useState("")
    const [isClient, setIsClient] = useState(false)

    // GIS interactive mode & QGIS tools
    const [gisMode, setGisMode] = useState<GisMode>("select")
    const [basemap, setBasemap] = useState<MapBasemap>("street")
    const [is3DView, setIs3DView] = useState(false)
    const [antiOverlapEnabled, setAntiOverlapEnabled] = useState<boolean>(() => {
        if (typeof window === "undefined") return true
        try {
            const saved = window.localStorage.getItem("kashtrix_fiber_anti_overlap")
            return saved !== null ? saved === "true" : true
        } catch {
            return true
        }
    })
    const [roadRoutingEnabled, setRoadRoutingEnabled] = useState<boolean>(() => {
        if (typeof window === "undefined") return false
        try {
            return window.localStorage.getItem("kashtrix_fiber_road_routing") === "true"
        } catch {
            return false
        }
    })
    const [roadRoutingBusy, setRoadRoutingBusy] = useState(false)
    const [roadPathsByConnId, setRoadPathsByConnId] = useState<Record<string, [number, number][]>>(() => {
        if (typeof window === "undefined") return {}
        try {
            const raw = window.localStorage.getItem("kashtrix_fiber_road_paths_v1")
            return raw ? JSON.parse(raw) : {}
        } catch {
            return {}
        }
    })

    useEffect(() => {
        try {
            window.localStorage.setItem("kashtrix_fiber_anti_overlap", String(antiOverlapEnabled))
        } catch { /* ignore */ }
    }, [antiOverlapEnabled])

    useEffect(() => {
        try {
            window.localStorage.setItem("kashtrix_fiber_road_routing", String(roadRoutingEnabled))
        } catch { /* ignore */ }
    }, [roadRoutingEnabled])
    const [measurePts, setMeasurePts] = useState<[number, number][]>([])
    const [measureCompleted, setMeasureCompleted] = useState(false)
    const [focus3DTarget, setFocus3DTarget] = useState<{ lat: number; lng: number; item?: any; hierarchy?: any; nonce: number } | null>(null)
    const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
    const [selectedCustomerCard, setSelectedCustomerCard] = useState<any | null>(null)

    // QGIS Optical Power Budget + OTDR Fault Locator state
    const [budgetWavelength, setBudgetWavelength] = useState<1310 | 1490 | 1550>(1490)
    const [budgetStage1, setBudgetStage1] = useState("1:4")
    const [budgetStage2, setBudgetStage2] = useState("1:8")
    const [budgetSplices, setBudgetSplices] = useState("4")
    const [budgetConnectors, setBudgetConnectors] = useState("4")
    const [budgetOltTx, setBudgetOltTx] = useState("3.5")
    const [budgetDistMeters, setBudgetDistMeters] = useState("1200")
    const [otdrRouteId, setOtdrRouteId] = useState<string>("measure")
    const [otdrDistanceMeters, setOtdrDistanceMeters] = useState<string>("250")
    const [otdrPin, setOtdrPin] = useState<{ coords: [number, number]; label: string } | null>(null)

    // GIS Inventory from DB
    const [gisInventory, setGisInventory] = useState<{
        summary?: any
        autoDevices: any[]
        autoConnections: any[]
        customNodes: any[]
        routes: any[]
    }>({
        autoDevices: [],
        autoConnections: [],
        customNodes: [],
        routes: [],
    })

    // Draft GIS forms
    const [draftPlace, setDraftPlace] = useState<{
        lat: number
        lng: number
        name: string
        nodeType: string
        splitterRatio: string
        portCount: string
        address: string
    } | null>(null)
    const [draftRoutePts, setDraftRoutePts] = useState<[number, number][]>([])
    const [draftRouteOrigin, setDraftRouteOrigin] = useState<string | null>(null)
    const [draftRouteMeta, setDraftRouteMeta] = useState({
        name: "",
        cableType: "TRUNK",
        coreCount: "24",
        usedCores: "0",
        installType: "Aerial",
        oltPort: "",
        color: "#ec4899",
    })
    const [savingGis, setSavingGis] = useState(false)

    useEffect(() => {
        setBasemap((prev) => (prev === "street" || prev === "dark") ? (isDark ? "dark" : "street") : prev)
    }, [isDark])

    // Close context menu on any click / Escape
    useEffect(() => {
        const closeMenu = () => setContextMenu(null)
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setContextMenu(null) }
        window.addEventListener("click", closeMenu)
        window.addEventListener("keydown", onKey)
        return () => {
            window.removeEventListener("click", closeMenu)
            window.removeEventListener("keydown", onKey)
        }
    }, [])

    // Map data
    const [loadingMap, setLoadingMap] = useState(true)
    const [aiFieldStaff, setAiFieldStaff] = useState<any[]>([])
    const [files, setFiles] = useState<any[]>([])
    const [categories, setCategories] = useState<{ id: string; name: string; isExpanded: boolean }[]>([])
    const [focusPosition, setFocusPosition] = useState<[number, number] | null>([27.6905, 85.255])
    const [mapZoom, setMapZoom] = useState(14)
    const [selectedCat, setSelectedCat] = useState<string | null>(null)
    const [targetCat, setTargetCat] = useState<string | null>(null)
    const [newFolderName, setNewFolderName] = useState("")
    const fileInputRef = useRef<HTMLInputElement>(null)

    // Strict Layer Visibility (every layer respects OFF!)
    const [layers, setLayers] = useState({
        olt: true,
        mdb: true,
        fdb: true,
        ont: true,
        pole: true,
        backbone: true,
        distribution: true,
        drop: true,
        customNodes: true,
        customRoutes: true,
        kmz: true,
        misc: true,
    })

    // Subscriber path trace highlight
    const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null)
    const [subscriberSearch, setSubscriberSearch] = useState("")

    /* ── fullscreen ── */
    const toggleFullScreen = () => {
        if (!containerRef.current) return
        if (!document.fullscreenElement) containerRef.current.requestFullscreen().catch(() => setIsFullScreen(true))
        else document.exitFullscreen().catch(() => setIsFullScreen(false))
    }
    useEffect(() => {
        const handler = () => setIsFullScreen(document.fullscreenElement === containerRef.current)
        document.addEventListener("fullscreenchange", handler)
        return () => document.removeEventListener("fullscreenchange", handler)
    }, [])
    useEffect(() => {
        if (!isFullScreen) return
        const handler = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                document.fullscreenElement ? document.exitFullscreen().catch(() => setIsFullScreen(false)) : setIsFullScreen(false)
            }
        }
        window.addEventListener("keydown", handler)
        return () => window.removeEventListener("keydown", handler)
    }, [isFullScreen])

    /* ── load data ── */
    const getFirstPos = (data: any[]): [number, number] | null => {
        const p = data?.find(d => d.type === "Point" && d.coords) || data?.[0]
        if (!p) return null
        if (p.type === "Point" && p.coords) return [p.coords[0], p.coords[1]]
        if (p.type === "Line" && p.path?.[0]) return [p.path[0][0], p.path[0][1]]
        return null
    }

    const refreshAiFieldStaff = useCallback(async () => {
        try {
            const res = await apiRequest<any>("/fiber-map/ai-field-staff", { suppressToast: true })
            if (res?.success && Array.isArray(res.staff)) {
                setAiFieldStaff(res.staff)
            }
        } catch { /* silent */ }
    }, [])

    const handleDispatchAiFieldStaff = useCallback(async (payload: any) => {
        const res = await apiRequest<any>("/fiber-map/ai-field-staff/dispatch", {
            method: "POST",
            body: JSON.stringify(payload),
        })
        void refreshAiFieldStaff()
        return res
    }, [refreshAiFieldStaff])

    const handleInteractAiFieldStaff = useCallback(async (payload: { agentId: number; mode: "call" | "message" | "email"; message: string; subject?: string }) => {
        const res = await apiRequest<any>("/fiber-map/ai-field-staff/interact", {
            method: "POST",
            body: JSON.stringify(payload),
        })
        void refreshAiFieldStaff()
        return res
    }, [refreshAiFieldStaff])

    const handleCreateAiFieldStaff = useCallback(async (payload: { name: string; fieldLevel: string; fieldArea: string; fieldTeam?: string; voipExtension?: string }) => {
        const res = await apiRequest<any>("/fiber-map/ai-field-staff/create", {
            method: "POST",
            body: JSON.stringify(payload),
        })
        await refreshAiFieldStaff()
        return res
    }, [refreshAiFieldStaff])

    const handleAssignAiFieldArea = useCallback(async (agentId: number, payload: { name?: string; fieldLevel?: string; fieldArea?: string; fieldTeam?: string; voipExtension?: string }) => {
        const res = await apiRequest<any>(`/fiber-map/ai-field-staff/${agentId}/assign`, {
            method: "PATCH",
            body: JSON.stringify(payload),
        })
        await refreshAiFieldStaff()
        return res
    }, [refreshAiFieldStaff])

    const loadMapData = useCallback(async () => {
        setLoadingMap(true)
        try {
            const [folderResult, gisResult, staffResult] = await Promise.allSettled([
                apiRequest<any[]>("/fiber-map/folders", { suppressToast: true }),
                apiRequest<any>("/fiber-map/gis-inventory", { suppressToast: true }),
                apiRequest<any>("/fiber-map/ai-field-staff", { suppressToast: true }),
            ])
            const data = folderResult.status === "fulfilled" && Array.isArray(folderResult.value) ? folderResult.value : []
            const gis = gisResult.status === "fulfilled" && gisResult.value?.success ? gisResult.value : null
            const staffRes = staffResult.status === "fulfilled" && staffResult.value?.success ? staffResult.value : null
            if (staffRes && Array.isArray(staffRes.staff)) {
                setAiFieldStaff(staffRes.staff)
            }
            if (gis) {
                setGisInventory({
                    summary: gis.summary,
                    autoDevices: Array.isArray(gis.autoDevices) ? gis.autoDevices : [],
                    autoConnections: Array.isArray(gis.autoConnections) ? gis.autoConnections : [],
                    customNodes: Array.isArray(gis.customNodes) ? gis.customNodes : [],
                    routes: Array.isArray(gis.routes) ? gis.routes : [],
                })
            } else if (gisResult.status === "rejected") {
                toast.error((gisResult.reason as any)?.message || "Failed to load Fiber GIS inventory")
            }

            const loadedCats = data.map((f: any) => ({ id: f.id.toString(), name: f.name, isExpanded: true }))
            setCategories(loadedCats)
            setSelectedCat(cur => (cur && loadedCats.some(c => c.id === cur)) ? cur : loadedCats[0]?.id || null)
            const allFiles: any[] = []
            data.forEach((f: any) =>
                f.files?.forEach((file: any) =>
                    allFiles.push({ id: file.id.toString(), catId: f.id.toString(), name: file.name, data: file.data || [], isVisible: true })
                )
            )
            setFiles(allFiles)
            const firstConnected = gis?.autoDevices?.find((d: any) => d.nodeType === "ONT" || d.nodeType === "OLT") || gis?.autoDevices?.[0]
            const firstKmzPos = getFirstPos(allFiles.flatMap((f: any) => f.data || []))
            const livePos = (firstConnected ? [firstConnected.latitude, firstConnected.longitude] as [number, number] : null)
                || firstKmzPos
            if (livePos) setFocusPosition(livePos)
        } catch (err: any) {
            toast.error(err?.message || "Failed to load fiber map data")
        } finally {
            setLoadingMap(false)
        }
    }, [])

    /* ── Anti-overlap spatial intelligence ── */
    const displacedAutoDevices = useMemo(() => {
        if (!antiOverlapEnabled) {
            return gisInventory.autoDevices.map((d) => {
                const c: [number, number] = [Number(d.latitude), Number(d.longitude)]
                return { raw: d, id: d.id, originalCoords: c, displayCoords: c, displaced: false, clusterSize: 1 }
            })
        }
        return displaceOverlappingDevices(gisInventory.autoDevices)
    }, [gisInventory.autoDevices, antiOverlapEnabled])

    const displayCoordByDeviceId = useMemo(() => {
        const map = new Map<string, [number, number]>()
        for (const d of displacedAutoDevices) map.set(d.id, d.displayCoords)
        return map
    }, [displacedAutoDevices])

    /* ── Smart Curved Non-Overlapping Fiber Connections ── */
    const routedAutoConnections = useMemo(() => {
        // Group sibling connections from same parent so they fan out cleanly without overlapping
        const siblingCounts = new Map<string, number>()
        const siblingSeen = new Map<string, number>()
        for (const c of gisInventory.autoConnections) {
            const parentKey = c.tier === "drop" ? `sp-${c.splitterId || c.oltId}` : `${c.tier}-${c.fromName}`
            siblingCounts.set(parentKey, (siblingCounts.get(parentKey) || 0) + 1)
        }

        return gisInventory.autoConnections.map((conn) => {
            const fromKey = conn.tier === "backbone"
                ? `olt-${conn.oltId}`
                : conn.tier === "drop" && conn.splitterId
                    ? `splitter-${conn.splitterId}`
                    : null
            const toKey = conn.tier === "drop" && conn.customerId
                ? `customer-${conn.customerId}`
                : conn.splitterId
                    ? `splitter-${conn.splitterId}`
                    : null
            const from: [number, number] = (fromKey && displayCoordByDeviceId.get(fromKey)) || conn.from
            const to: [number, number] = (toKey && displayCoordByDeviceId.get(toKey)) || conn.to

            const parentKey = conn.tier === "drop" ? `sp-${conn.splitterId || conn.oltId}` : `${conn.tier}-${conn.fromName}`
            const idx = siblingSeen.get(parentKey) || 0
            siblingSeen.set(parentKey, idx + 1)
            const total = siblingCounts.get(parentKey) || 1

            const roadPath = roadPathsByConnId[conn.id]
            const path = roadPath && roadPath.length >= 2
                ? roadPath
                : antiOverlapEnabled
                    ? buildSmartCurvedFiberPath(from, to, idx, total)
                    : [from, to]
            return { ...conn, resolvedFrom: from, resolvedTo: to, roadPath: roadPath || null, curvedPath: path }
        })
    }, [gisInventory.autoConnections, displayCoordByDeviceId, antiOverlapEnabled, roadPathsByConnId])

    /* ── Exact Single-Chain Customer Upstream Trace (NEVER turns all 400 splitters pink!) ── */
    const highlightedChain = useMemo(() => {
        const nodeIds = new Set<string>()
        const connIds = new Set<string>()
        if (!selectedCustomerId) return { nodeIds, connIds }

        const custDev = gisInventory.autoDevices.find(
            (d) => d.nodeType === "ONT" && d.customerUniqueId === selectedCustomerId
        )
        if (!custDev) return { nodeIds, connIds }
        nodeIds.add(custDev.id)

        // Find the exact drop connection for this customer
        const dropConn = gisInventory.autoConnections.find(
            (c) => c.tier === "drop" && c.customerUniqueId === selectedCustomerId
        )
        if (dropConn) {
            connIds.add(dropConn.id)
            if (dropConn.splitterId) {
                const fdbId = `splitter-${dropConn.splitterId}`
                nodeIds.add(fdbId)
                // Walk up FDB -> MDB -> OLT (exact single chain only!)
                const distConn = gisInventory.autoConnections.find(
                    (c) => c.tier === "distribution" && c.splitterId === dropConn.splitterId
                )
                if (distConn) {
                    connIds.add(distConn.id)
                    const mdbDev = gisInventory.autoDevices.find(
                        (d) => d.nodeType === "SPLITTER" && (d.name === distConn.fromName || d.details?.splitterId === distConn.fromName)
                    )
                    if (mdbDev) {
                        nodeIds.add(mdbDev.id)
                        const backConn = gisInventory.autoConnections.find(
                            (c) => c.tier === "backbone" && c.splitterId === mdbDev.dbId
                        )
                        if (backConn) {
                            connIds.add(backConn.id)
                            if (backConn.oltId) nodeIds.add(`olt-${backConn.oltId}`)
                        }
                    }
                } else {
                    const backConn = gisInventory.autoConnections.find(
                        (c) => c.tier === "backbone" && c.splitterId === dropConn.splitterId
                    )
                    if (backConn) {
                        connIds.add(backConn.id)
                        if (backConn.oltId) nodeIds.add(`olt-${backConn.oltId}`)
                    }
                }
            } else if (dropConn.oltId) {
                nodeIds.add(`olt-${dropConn.oltId}`)
            }
        }
        return { nodeIds, connIds }
    }, [selectedCustomerId, gisInventory.autoDevices, gisInventory.autoConnections])

    /* ── Compute Full Optical Connection Hierarchy & Per-Segment Distances (ONT → FDB → MDB → OLT) ── */
    const computeCustomerHierarchy = useCallback((dev: any) => {
        if (!dev) return null
        const segments: Array<{ fromLabel: string; toLabel: string; tier: "drop" | "distribution" | "backbone"; distanceMeters: number; meta?: string; coreColor?: string | null }> = []
        const calcMeters = (conn: any) => {
            if (Array.isArray(conn?.roadPath) && conn.roadPath.length >= 2) {
                let sum = 0
                for (let i = 1; i < conn.roadPath.length; i += 1) sum += haversineMeters(conn.roadPath[i - 1], conn.roadPath[i])
                return Math.round(sum)
            }
            const f = conn?.resolvedFrom || conn?.from
            const t = conn?.resolvedTo || conn?.to
            if (Array.isArray(f) && f.length >= 2 && Array.isArray(t) && t.length >= 2) {
                return Math.round(haversineMeters([Number(f[0]), Number(f[1])], [Number(t[0]), Number(t[1])]))
            }
            return 0
        }

        const dropConn = routedAutoConnections.find((c) => c.tier === "drop" && c.customerUniqueId === dev.customerUniqueId)
        if (dropConn) {
            const fdbDev = dropConn.splitterId
                ? gisInventory.autoDevices.find((d) => d.id === `splitter-${dropConn.splitterId}`)
                : null
            segments.push({
                fromLabel: dev.name || "Customer ONT",
                toLabel: fdbDev?.name || dropConn.fromName || "Slave Splitter (FDB)",
                tier: "drop",
                distanceMeters: calcMeters(dropConn),
                meta: dev.splitterPort ? `Port ${dev.splitterPort}` : "Drop Cable",
                coreColor: dropConn.coreColor || null,
            })

            if (dropConn.splitterId) {
                const distConn = routedAutoConnections.find((c) => c.tier === "distribution" && c.splitterId === dropConn.splitterId)
                if (distConn) {
                    const mdbDev = gisInventory.autoDevices.find(
                        (d) => d.nodeType === "SPLITTER" && (d.name === distConn.fromName || d.details?.splitterId === distConn.fromName)
                    )
                    segments.push({
                        fromLabel: fdbDev?.name || "FDB",
                        toLabel: mdbDev?.name || distConn.fromName || "Master Splitter (MDB)",
                        tier: "distribution",
                        distanceMeters: calcMeters(distConn),
                        meta: "FDB → MDB",
                        coreColor: distConn.coreColor || fdbDev?.details?.upstreamCoreColor || null,
                    })
                    if (mdbDev?.dbId) {
                        const backConn = routedAutoConnections.find((c) => c.tier === "backbone" && c.splitterId === mdbDev.dbId)
                        if (backConn) {
                            segments.push({
                                fromLabel: mdbDev.name,
                                toLabel: backConn.fromName || dev.details?.olt || "OLT",
                                tier: "backbone",
                                distanceMeters: calcMeters(backConn),
                                meta: mdbDev.details?.oltPort ? `PON ${mdbDev.details.oltPort}` : "MDB → OLT",
                                coreColor: backConn.coreColor || mdbDev.details?.upstreamCoreColor || null,
                            })
                        }
                    }
                } else {
                    const backConn = routedAutoConnections.find((c) => c.tier === "backbone" && c.splitterId === dropConn.splitterId)
                    if (backConn) {
                        segments.push({
                            fromLabel: fdbDev?.name || "Splitter",
                            toLabel: backConn.fromName || dev.details?.olt || "OLT",
                            tier: "backbone",
                            distanceMeters: calcMeters(backConn),
                            meta: "Splitter → OLT",
                            coreColor: backConn.coreColor || fdbDev?.details?.upstreamCoreColor || null,
                        })
                    }
                }
            }
        }
        if (segments.length === 0) return null
        const totalMeters = segments.reduce((acc, s) => acc + s.distanceMeters, 0)
        return {
            segments,
            totalMeters,
            estimatedLossDb: Number(((totalMeters / 1000) * 0.25).toFixed(2)),
        }
    }, [routedAutoConnections, gisInventory.autoDevices])

    const selectedCustomerHierarchy = useMemo(
        () => (selectedCustomerCard ? computeCustomerHierarchy(selectedCustomerCard) : null),
        [selectedCustomerCard, computeCustomerHierarchy]
    )

    /* ── OSRM Road-Snapped Fiber Routing (auto-snaps highlighted customer chain & visible links along actual roads!) ── */
    useEffect(() => {
        const targets: any[] = []
        if (highlightedChain.connIds.size > 0) {
            for (const c of routedAutoConnections) {
                if (highlightedChain.connIds.has(c.id) && !roadPathsByConnId[c.id]) {
                    targets.push(c)
                }
            }
        }
        if (roadRoutingEnabled) {
            // Prioritize drops & backbone first (up to 45 visible links per batch so OSRM stays crisp & responsive)
            const priority = routedAutoConnections
                .filter((c) => !roadPathsByConnId[c.id] && Array.isArray(c.resolvedFrom) && Array.isArray(c.resolvedTo))
                .sort((a, b) => (a.tier === "drop" ? -1 : a.tier === "backbone" ? 0 : 1) - (b.tier === "drop" ? -1 : b.tier === "backbone" ? 0 : 1))
                .slice(0, 45)
            for (const c of priority) {
                if (!targets.some((t) => t.id === c.id)) targets.push(c)
            }
        }
        if (targets.length === 0) return

        let cancelled = false
        setRoadRoutingBusy(true)
        ;(async () => {
            const batchUpdates: Record<string, [number, number][]> = {}
            const CONCURRENCY = 4
            for (let i = 0; i < targets.length; i += CONCURRENCY) {
                if (cancelled) break
                const chunk = targets.slice(i, i + CONCURRENCY)
                await Promise.all(
                    chunk.map(async (c) => {
                        const snapped = await fetchRoadSnappedRoute([c.resolvedFrom, c.resolvedTo])
                        if (snapped && snapped.length >= 2) {
                            batchUpdates[c.id] = snapped
                        }
                    })
                )
                if (!cancelled && Object.keys(batchUpdates).length > 0) {
                    const snapshot = { ...batchUpdates }
                    setRoadPathsByConnId((prev) => {
                        const merged = { ...prev, ...snapshot }
                        try {
                            const entries = Object.entries(merged).slice(-250)
                            window.localStorage.setItem("kashtrix_fiber_road_paths_v1", JSON.stringify(Object.fromEntries(entries)))
                        } catch { /* quota ignore */ }
                        return merged
                    })
                }
            }
            if (!cancelled) setRoadRoutingBusy(false)
        })()

        return () => {
            cancelled = true
        }
    }, [roadRoutingEnabled, highlightedChain, routedAutoConnections])

    const snapDraftRouteToRoad = async () => {
        if (draftRoutePts.length < 2) return toast.error("Mark at least 2 points first")
        const tId = toast.loading("Snapping fiber route along actual road path…")
        try {
            const snapped = await fetchRoadSnappedRoute(draftRoutePts)
            if (snapped && snapped.length > draftRoutePts.length) {
                setDraftRoutePts(snapped)
                toast.success(`Snapped along road (${snapped.length} vertices · ${calcPathMeters(snapped)} m)`, { id: tId })
            } else {
                toast.success("Route already follows road / OSRM unavailable for this span", { id: tId })
            }
        } catch {
            toast.error("Could not snap to road", { id: tId })
        }
    }

    const snapMeasurementToRoad = async () => {
        if (measurePts.length < 2) return toast.error("Mark at least 2 points first")
        const tId = toast.loading("Calculating road-following distance…")
        try {
            const snapped = await fetchRoadSnappedRoute(measurePts)
            if (snapped && snapped.length >= 2) {
                setMeasurePts(snapped)
                toast.success(`Snapped along road (${calcPathMeters(snapped)} m)`, { id: tId })
            }
        } catch {
            toast.error("Could not snap measurement to road", { id: tId })
        }
    }

    const detailedMeasurement = useMemo(() => computeDetailedMeasurement(measurePts), [measurePts])

    /* ── GIS interactions (Left-click snap, Right-click context menu, Route draw) ── */
    const handleGisMapClick = (lat: number, lng: number) => {
        setContextMenu(null)
        if (gisMode === "place") {
            setDraftPlace({ lat, lng, name: "", nodeType: "SPLITTER", splitterRatio: "1:8", portCount: "8", address: "" })
        } else if (gisMode === "route") {
            setDraftRoutePts(prev => [...prev, [lat, lng]])
        } else if (gisMode === "measure") {
            if (measureCompleted) {
                setMeasureCompleted(false)
                setMeasurePts([[lat, lng]])
            } else {
                setMeasurePts(prev => [...prev, [lat, lng]])
            }
        }
    }

    const handleDeviceMarkerClick = (e: any, lat: number, lng: number, label: string, dev?: any) => {
        setContextMenu(null)
        if (gisMode === "route") {
            e?.originalEvent?.stopPropagation?.()
            e?.target?.closePopup?.()
            setDraftRoutePts(prev => [...prev, [lat, lng]])
            if (!draftRouteOrigin) setDraftRouteOrigin(label)
            toast.success(`Snapped route vertex to ${label}`, { duration: 1500 })
            return
        }
        if (gisMode === "measure") {
            e?.originalEvent?.stopPropagation?.()
            e?.target?.closePopup?.()
            if (measureCompleted) {
                setMeasureCompleted(false)
                setMeasurePts([[lat, lng]])
            } else {
                setMeasurePts(prev => [...prev, [lat, lng]])
            }
            return
        }
        // Single active popup rule: clicking a Customer ONT closes any open Leaflet popup and replaces the customer modal card;
        // clicking any other device closes the open customer modal card so two popups NEVER overlap.
        if (dev && dev.nodeType === "ONT" && dev.source === "CUSTOMER_ONT") {
            mapInstanceRef.current?.closePopup?.()
            setSelectedCustomerCard({ ...dev, coords: [lat, lng] })
        } else {
            setSelectedCustomerCard(null)
        }
    }

    const handleDeviceContextMenu = (e: any, lat: number, lng: number, target: ContextMenuState["target"]) => {
        e?.originalEvent?.preventDefault?.()
        e?.originalEvent?.stopPropagation?.()
        setContextMenu({
            x: e?.originalEvent?.clientX || 260,
            y: e?.originalEvent?.clientY || 200,
            lat,
            lng,
            target,
        })
    }

    const startRouteFromNode = (lat: number, lng: number, label: string) => {
        setContextMenu(null)
        setDraftPlace(null)
        setGisMode("route")
        setDraftRouteOrigin(label)
        setDraftRoutePts([[lat, lng]])
        setDraftRouteMeta(prev => ({
            ...prev,
            name: `${label} → `,
        }))
        toast.success(`Drawing fiber route from "${label}" — click next device or map points`, { duration: 2600 })
    }

    const startMeasureFromNode = (lat: number, lng: number, label: string) => {
        setContextMenu(null)
        setGisMode("measure")
        setMeasureCompleted(false)
        setMeasurePts([[lat, lng]])
        toast.success(`Started measurement from "${label}" — click points, then right-click or click Complete`, { duration: 2400 })
    }

    const copyCoords = (lat: number, lng: number) => {
        navigator.clipboard?.writeText(`${lat.toFixed(6)}, ${lng.toFixed(6)}`).catch(() => {})
        toast.success(`Copied: ${lat.toFixed(6)}, ${lng.toFixed(6)}`)
        setContextMenu(null)
    }

    /* ── QGIS Optical Budget & BOM & OTDR calculations ── */
    const opticalBudget = useMemo(() => {
        const measureDist = calcPathMeters(measurePts)
        const dist = measureDist > 0 ? measureDist : Number(budgetDistMeters) || 0
        return calculateOpticalBudget({
            distanceMeters: dist,
            wavelengthNm: budgetWavelength,
            splitterRatios: [budgetStage1, budgetStage2].filter((x) => x !== "NONE"),
            spliceCount: Number(budgetSplices) || 0,
            connectorCount: Number(budgetConnectors) || 0,
            oltTxDbm: Number(budgetOltTx) || 3.5,
        })
    }, [measurePts, budgetDistMeters, budgetWavelength, budgetStage1, budgetStage2, budgetSplices, budgetConnectors, budgetOltTx])

    const bomSummary = useMemo(
        () => buildFiberBom(gisInventory.autoDevices, gisInventory.customNodes, gisInventory.routes, gisInventory.autoConnections),
        [gisInventory]
    )

    const runOtdrLocate = () => {
        const targetDist = Number(otdrDistanceMeters)
        if (!Number.isFinite(targetDist) || targetDist < 0) return toast.error("Enter a valid OTDR distance in meters")
        let pathPts: [number, number][] = []
        let label = "Measured Span"
        if (otdrRouteId === "measure") {
            pathPts = measurePts
        } else {
            const rt = gisInventory.routes.find((r) => String(r.id) === otdrRouteId)
            if (rt && Array.isArray(rt.pathJson)) {
                pathPts = rt.pathJson
                label = rt.name
            }
        }
        if (pathPts.length < 2) {
            return toast.error("Select a saved fiber route or measure a span with ≥2 points first")
        }
        const hit = locateOtdrPointOnPath(pathPts, targetDist)
        if (!hit) return toast.error("Could not interpolate fault point")
        setOtdrPin({
            coords: hit.coords,
            label: `OTDR Event @ ${hit.clampedMeters}m on ${label}`,
        })
        setFocusPosition(hit.coords)
        setMapZoom(18)
        toast.success(`Pinned OTDR fault at ${hit.clampedMeters}m (${hit.coords[0].toFixed(5)}, ${hit.coords[1].toFixed(5)})`)
    }

    const exportBomCsv = () => {
        const headers = ["Category", "Item", "Unit", "Quantity", "Unit Cost (NPR)", "Total Cost (NPR)"]
        const rows = bomSummary.items.map((i) => [i.category, i.item, i.unit, i.quantity, i.unitCostNpr, i.totalCostNpr])
        rows.push(["TOTAL", "Estimated Fiber Plant BOM", "", "", "", bomSummary.grandTotalNpr])
        const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n")
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `kashtrix-fiber-bom-${new Date().toISOString().slice(0, 10)}.csv`
        a.click()
        URL.revokeObjectURL(url)
        toast.success("Exported FTTH Bill of Materials (CSV)")
    }

    const exportGisGeoJson = () => {
        const features: any[] = []
        gisInventory.autoDevices.forEach((d: any) => {
            features.push({
                type: "Feature",
                geometry: { type: "Point", coordinates: [d.longitude, d.latitude] },
                properties: { id: d.id, name: d.name, source: d.source, nodeType: d.nodeType, status: d.status, ...(d.details || {}) },
            })
        })
        gisInventory.customNodes.forEach((n: any) => {
            features.push({
                type: "Feature",
                geometry: { type: "Point", coordinates: [n.longitude, n.latitude] },
                properties: { id: `node-${n.id}`, name: n.name, nodeType: n.nodeType, splitterRatio: n.splitterRatio, portCount: n.portCount, address: n.address },
            })
        })
        gisInventory.routes.forEach((r: any) => {
            const coords = (Array.isArray(r.pathJson) ? r.pathJson : []).map((pt: [number, number]) => [pt[1], pt[0]])
            if (coords.length >= 2) {
                features.push({
                    type: "Feature",
                    geometry: { type: "LineString", coordinates: coords },
                    properties: { id: `route-${r.id}`, name: r.name, cableType: r.cableType, coreCount: r.coreCount, usedCores: r.usedCores, lengthMeters: r.lengthMeters, oltPort: r.oltPort },
                })
            }
        })
        const geojson = { type: "FeatureCollection", generator: "Kashtrix Fiber GIS (QGIS Compatible)", features }
        const blob = new Blob([JSON.stringify(geojson, null, 2)], { type: "application/geo+json;charset=utf-8" })
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `kashtrix-fiber-gis-${new Date().toISOString().slice(0, 10)}.geojson`
        a.click()
        URL.revokeObjectURL(url)
        toast.success(`Exported ${features.length} GIS features as GeoJSON (QGIS ready)`)
    }

    const saveDraftPlace = async (startRouteAfter = false) => {
        if (!draftPlace || !draftPlace.name.trim()) return toast.error("Enter a device/place name")
        setSavingGis(true)
        try {
            const res = await apiRequest<any>("/fiber-map/nodes", {
                method: "POST",
                body: JSON.stringify({
                    name: draftPlace.name.trim(),
                    nodeType: draftPlace.nodeType,
                    latitude: draftPlace.lat,
                    longitude: draftPlace.lng,
                    splitterRatio: draftPlace.splitterRatio || undefined,
                    portCount: draftPlace.portCount ? Number(draftPlace.portCount) : undefined,
                    address: draftPlace.address.trim() || undefined,
                }),
            })
            if (res?.data) {
                const saved = res.data
                setGisInventory(p => ({ ...p, customNodes: [saved, ...p.customNodes] }))
                setDraftPlace(null)
                if (startRouteAfter) {
                    setGisMode("route")
                    setDraftRouteOrigin(saved.name)
                    setDraftRoutePts([[Number(saved.latitude), Number(saved.longitude)]])
                    setDraftRouteMeta(prev => ({ ...prev, name: `${saved.name} → ` }))
                    toast.success(`Saved "${saved.name}" — now click next device or point to draw route!`)
                } else {
                    setGisMode("select")
                    toast.success("GIS device/place saved")
                }
            }
        } catch (err: any) {
            toast.error(err?.message || "Failed to save GIS place")
        } finally {
            setSavingGis(false)
        }
    }

    const saveDraftRoute = async () => {
        if (draftRoutePts.length < 2) return toast.error("Click at least 2 points on the map to define a route")
        if (!draftRouteMeta.name.trim()) return toast.error("Enter a fiber route name")
        setSavingGis(true)
        try {
            const res = await apiRequest<any>("/fiber-map/routes", {
                method: "POST",
                body: JSON.stringify({
                    name: draftRouteMeta.name.trim(),
                    cableType: draftRouteMeta.cableType,
                    coreCount: Number(draftRouteMeta.coreCount) || 12,
                    usedCores: Number(draftRouteMeta.usedCores) || 0,
                    color: draftRouteMeta.color || undefined,
                    oltPort: draftRouteMeta.oltPort.trim() || undefined,
                    notes: `Install: ${draftRouteMeta.installType}${draftRouteOrigin ? ` · From: ${draftRouteOrigin}` : ""}`,
                    pathJson: draftRoutePts,
                }),
            })
            if (res?.data) {
                setGisInventory(p => ({ ...p, routes: [res.data, ...p.routes] }))
                setDraftRoutePts([])
                setDraftRouteOrigin(null)
                setDraftRouteMeta({ name: "", cableType: "TRUNK", coreCount: "24", usedCores: "0", installType: "Aerial", oltPort: "", color: "#ec4899" })
                setGisMode("select")
                toast.success("Fiber route saved")
            }
        } catch (err: any) {
            toast.error(err?.message || "Failed to save fiber route")
        } finally {
            setSavingGis(false)
        }
    }

    const deleteGisNode = async (id: number) => {
        try {
            await apiRequest(`/fiber-map/nodes/${id}`, { method: "DELETE" })
            setGisInventory(p => ({ ...p, customNodes: p.customNodes.filter(n => n.id !== id) }))
            toast.success("GIS place removed")
        } catch { toast.error("Failed to remove place") }
    }

    const deleteGisRoute = async (id: number) => {
        try {
            await apiRequest(`/fiber-map/routes/${id}`, { method: "DELETE" })
            setGisInventory(p => ({ ...p, routes: p.routes.filter(r => r.id !== id) }))
            toast.success("Fiber route removed")
        } catch { toast.error("Failed to remove route") }
    }

    /* ── init ── */
    useEffect(() => {
        const frame = window.requestAnimationFrame(() => {
            fixLeafletIcons()
            setIsClient(true)
            void loadMapData()
        })
        return () => window.cancelAnimationFrame(frame)
    }, [loadMapData])

    /* ── file management ── */
    const createFolder = async () => {
        const name = newFolderName.trim()
        if (!name) return toast.error("Folder name is required")
        try {
            const res = await apiRequest<any>("/fiber-map/folders", { method: "POST", body: JSON.stringify({ name }) })
            const cat = { id: res.id.toString(), name: res.name || name, isExpanded: true }
            setCategories(p => [...p, cat])
            setSelectedCat(cat.id)
            setNewFolderName("")
            toast.success("Folder created")
        } catch { toast.error("Failed to create folder") }
    }

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file || !targetCat) return toast.error("No folder selected")
        try {
            const data = await parseFile(file)
            const formData = new FormData()
            formData.append("mapFile", file)
            formData.append("folderId", targetCat)
            formData.append("name", file.name)
            formData.append("parsedData", JSON.stringify(data))
            const res = await apiRequest<any>("/fiber-map/files", { method: "POST", body: formData })
            setFiles(p => [...p, { id: res.id.toString(), catId: targetCat, name: file.name, data, isVisible: true }])
            setTargetCat(null)
            if (fileInputRef.current) fileInputRef.current.value = ""
            toast.success(`Loaded ${file.name} (${data.length} features)`)
        } catch { toast.error("Failed to upload") }
    }

    const removeFile = async (e: React.MouseEvent, id: string) => {
        e.stopPropagation()
        try {
            await apiRequest(`/fiber-map/files/${id}`, { method: "DELETE" })
            setFiles(p => p.filter(f => f.id !== id))
            toast.success("Removed")
        } catch { toast.error("Failed") }
    }

    const visibleKmzFeatures = useMemo(() => {
        if (!layers.kmz) return []
        return files
            .filter((f) => f.isVisible && Array.isArray(f.data))
            .flatMap((f) => f.data.map((feat: any, idx: number) => ({ ...feat, _fileName: f.name, _key: `${f.id}-${idx}` })))
    }, [files, layers.kmz])

    useEffect(() => {
        if (!is3DView) return
        const timer = window.setInterval(() => {
            void refreshAiFieldStaff()
        }, 25000)
        return () => window.clearInterval(timer)
    }, [is3DView, refreshAiFieldStaff])

    const toggleLayer = (key: keyof typeof layers) => setLayers(p => ({ ...p, [key]: !p[key] }))
    const setAllLayers = (val: boolean) => {
        setLayers({
            olt: val,
            mdb: val,
            fdb: val,
            ont: val,
            pole: val,
            backbone: val,
            distribution: val,
            drop: val,
            customNodes: val,
            customRoutes: val,
            kmz: val,
            misc: val,
        })
        if (!val) {
            setSelectedCustomerId(null)
            setSelectedCustomerCard(null)
        }
    }
    const showOnlyKmz = () => {
        setLayers({
            olt: false,
            mdb: false,
            fdb: false,
            ont: false,
            pole: true,
            backbone: false,
            distribution: false,
            drop: false,
            customNodes: false,
            customRoutes: false,
            kmz: true,
            misc: true,
        })
        setSelectedCustomerId(null)
        setSelectedCustomerCard(null)
    }

    /* ── Crisp SVG Telecom Hardware Icons (memoized per theme) ── */
    const icons = useMemo(() => {
        if (!isClient) return null
        return {
            OLT: createTelecomSvgIcon("olt", { isDark, badgeText: "OLT" }),
            MDB: createTelecomSvgIcon("mdb", { isDark, badgeText: "MDB" }),
            FDB: createTelecomSvgIcon("fdb", { isDark }),
            POLE: createTelecomSvgIcon("pole", { isDark }),
            CLOSURE: createTelecomSvgIcon("closure", { isDark }),
            ONT_ONLINE: createTelecomSvgIcon("ont", { isDark, online: true, badgeText: "ONT" }),
            ONT_OFFLINE: createTelecomSvgIcon("ont", { isDark, online: false, badgeText: "ONT" }),
            OLT_HL: createTelecomSvgIcon("olt", { isDark, highlighted: true, badgeText: "OLT" }),
            MDB_HL: createTelecomSvgIcon("mdb", { isDark, highlighted: true, badgeText: "MDB" }),
            FDB_HL: createTelecomSvgIcon("fdb", { isDark, highlighted: true, badgeText: "FDB" }),
            POLE_HL: createTelecomSvgIcon("pole", { isDark, highlighted: true }),
            ONT_HL: createTelecomSvgIcon("ont", { isDark, highlighted: true, badgeText: "ONT" }),
        }
    }, [isClient, isDark])

    /* ── layer config for panel ── */
    const layerConfig: Array<{ key: keyof typeof layers; label: string; desc: string; type: "line" | "node"; color: string }> = [
        { key: "backbone", label: "Backbone", desc: "OLT → MDB trunk fiber", type: "line", color: FIBER_STYLES.backbone.color },
        { key: "distribution", label: "Distribution", desc: "MDB → FDB branches", type: "line", color: FIBER_STYLES.distribution.color },
        { key: "drop", label: "Drop Cable", desc: "Splitter Port → Customer ONT", type: "line", color: FIBER_STYLES.drop.color },
        { key: "customRoutes", label: "Custom GIS Routes", desc: "Drawn trunk / aerial / duct routes", type: "line", color: "#ec4899" },
        { key: "kmz", label: "Imported KMZ / KML", desc: "Uploaded KMZ/KML routes & markers", type: "line", color: "#14b8a6" },
        { key: "olt", label: "OLT", desc: "Optical Line Terminal", type: "node", color: "#4f46e5" },
        { key: "mdb", label: "MDB", desc: "Master Distribution Box", type: "node", color: "#7c3aed" },
        { key: "fdb", label: "FDB / Splitter", desc: "Secondary Distribution Box", type: "node", color: "#0891b2" },
        { key: "ont", label: "ONT / Customer", desc: "Subscriber Wi-Fi ONT terminal", type: "node", color: "#10b981" },
        { key: "pole", label: "Pole / Closure", desc: "Utility poles & splice closures", type: "node", color: "#475569" },
        { key: "customNodes", label: "Custom GIS Nodes", desc: "User-placed GIS devices", type: "node", color: "#d97706" },
    ]

    /* ═══════════════════════ RENDER ═══════════════════════ */
    return (
        <div
            ref={containerRef}
            className={cn(
                "relative w-full select-none",
                isFullScreen ? "fixed inset-0 z-[9999]" : "h-[calc(100vh-3.5rem)]",
                gisMode === "route" && "fiber-cursor-draw",
                gisMode === "place" && "fiber-cursor-place",
                gisMode === "measure" && "fiber-cursor-measure"
            )}
        >
            {/* ── REAL THREE.JS WEBGL 3D FIBER MAP ── */}
            {isClient && is3DView && (
                <div className="absolute inset-0 z-[50]">
                    <Fiber3DScene
                        displacedDevices={displacedAutoDevices}
                        autoConnections={routedAutoConnections}
                        customNodes={gisInventory.customNodes}
                        routes={gisInventory.routes}
                        kmzFeatures={visibleKmzFeatures}
                        aiFieldStaff={aiFieldStaff}
                        onDispatchAiFieldStaff={handleDispatchAiFieldStaff}
                        onInteractAiFieldStaff={handleInteractAiFieldStaff}
                        onCreateAiFieldStaff={handleCreateAiFieldStaff}
                        onAssignAiFieldArea={handleAssignAiFieldArea}
                        onRefreshAiFieldStaff={refreshAiFieldStaff}
                        layers={{
                            olt: layers.olt,
                            mdb: layers.mdb,
                            fdb: layers.fdb,
                            ont: layers.ont,
                            pole: layers.pole,
                            backbone: layers.backbone,
                            distribution: layers.distribution,
                            drop: layers.drop,
                            customNodes: layers.customNodes,
                            customRoutes: layers.customRoutes,
                        }}
                        isDark={isDark}
                        sidebarOpen={panelOpen}
                        highlightedNodeIds={highlightedChain.nodeIds}
                        highlightedConnIds={highlightedChain.connIds}
                        focusTarget={focus3DTarget}
                        initialBasemap={basemap === "satellite" || basemap === "hybrid" ? "satellite" : "street"}
                        onExit3D={() => setIs3DView(false)}
                        onFocusIn2D={(lat, lng) => {
                            setFocusPosition([lat, lng])
                            setMapZoom(18)
                        }}
                        onStartRouteFrom={(lat, lng, name) => startRouteFromNode(lat, lng, name)}
                    />
                </div>
            )}

            {/* ── 2D LEAFLET FIBER GIS MAP ── */}
            {isClient && icons && !is3DView && (
                <div className={cn("absolute inset-0 z-0 overflow-hidden", basemap === "dark" && "fiber-map-dark-tiles")}>
                    <MapContainer
                        center={focusPosition || [27.6905, 85.255]}
                        zoom={mapZoom}
                        className="h-full w-full"
                        zoomControl={false}
                        style={{ height: "100%", width: "100%" }}
                    >
                        {basemap === "satellite" || basemap === "hybrid" ? (
                            <>
                                <TileLayer
                                    url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                                    attribution="&copy; Esri World Imagery"
                                    maxZoom={19}
                                />
                                {basemap === "hybrid" && (
                                    <TileLayer
                                        url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                                        attribution="&copy; Esri Labels"
                                        maxZoom={19}
                                    />
                                )}
                            </>
                        ) : basemap === "terrain" ? (
                            <TileLayer
                                url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
                                attribution="&copy; OpenTopoMap (CC-BY-SA)"
                                maxZoom={17}
                            />
                        ) : (
                            <TileLayer
                                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                                attribution="&copy; OpenStreetMap contributors"
                                maxZoom={19}
                            />
                        )}
                        <MapController
                            focusPosition={focusPosition}
                            zoom={mapZoom}
                            invalidate={isFullScreen ? 1 : 0}
                            onMapReady={(m) => { mapInstanceRef.current = m }}
                        />
                        <MapEventCapture
                            mode={gisMode}
                            onMapClick={handleGisMapClick}
                            onEmptySelectClick={() => {
                                setContextMenu(null)
                                setSelectedCustomerCard(null)
                            }}
                            onMapContextMenu={(x, y, lat, lng) => setContextMenu({ x, y, lat, lng, target: null })}
                        />

                        {/* Displaced Marker Leader Stems (Anti-Overlap Indicator) */}
                        {antiOverlapEnabled && displacedAutoDevices.map((item) => {
                            if (!item.displaced) return null
                            const kind = String(item.raw.nodeType || "ONT").toUpperCase()
                            const isMdb = kind === "SPLITTER" && String(item.raw.subKind || "").toUpperCase() === "MDB"
                            const show = kind === "OLT" ? layers.olt : kind === "SPLITTER" ? (isMdb ? layers.mdb : layers.fdb) : layers.ont
                            if (!show) return null
                            return (
                                <Polyline
                                    key={`stem-${item.id}`}
                                    positions={[item.originalCoords, item.displayCoords]}
                                    pathOptions={{ color: "#94a3b8", weight: 1.2, dashArray: "3 3", opacity: 0.65 }}
                                />
                            )
                        })}

                        {/* Auto-loaded Live Topology Fiber Connections (uses splitter upstreamFiber.coreColor!) */}
                        {routedAutoConnections.map((conn: any) => {
                            const tier = conn.tier || "drop"
                            if (tier === "backbone" && !layers.backbone) return null
                            if (tier === "distribution" && !layers.distribution) return null
                            if (tier === "drop" && !layers.drop) return null
                            const isHL = highlightedChain.connIds.has(conn.id)
                            if (search && !isHL && !String(conn.label || "").toLowerCase().includes(search.toLowerCase())) return null
                            const style = isHL ? FIBER_STYLES.highlighted : (FIBER_STYLES as any)[tier] || FIBER_STYLES.drop
                            const defaultLineColor = isDark ? style.darkColor : style.color
                            const resolvedLineColor = isHL
                                ? style.color
                                : conn.coreColor
                                    ? resolveFiberColorHex(conn.coreColor, defaultLineColor)
                                    : defaultLineColor
                            return (
                                <Polyline
                                    key={`gis-auto-conn-${conn.id}`}
                                    positions={conn.curvedPath}
                                    pathOptions={{
                                        color: resolvedLineColor,
                                        weight: isHL ? 4.8 : style.weight,
                                        opacity: isHL ? 1 : selectedCustomerId ? 0.25 : (conn.coreColor ? 0.92 : style.opacity),
                                        dashArray: style.dash || undefined,
                                    }}
                                >
                                    <Popup>
                                        <div className="p-2.5 min-w-[220px] font-sans text-xs space-y-1">
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                                                {tier === "backbone" ? "Backbone Fiber" : tier === "distribution" ? "Distribution Fiber" : "Splitter → Customer Drop"}
                                            </div>
                                            <div className="font-semibold text-sm">{conn.fromName} → {conn.toName}</div>
                                            {conn.coreColor && (
                                                <div className="flex items-center gap-1.5 text-[11px]">
                                                    <span className="text-muted-foreground">Upstream Core:</span>
                                                    <span
                                                        className="inline-block h-2.5 w-2.5 rounded-full border border-black/25 shrink-0"
                                                        style={{ backgroundColor: resolvedLineColor }}
                                                    />
                                                    <span className="font-semibold">{conn.coreColor}</span>
                                                </div>
                                            )}
                                            {conn.splitterPort && (
                                                <div className="font-mono text-[11px]">
                                                    Splitter Port: <span className="font-bold text-indigo-600 dark:text-indigo-400">Port {conn.splitterPort}</span>
                                                </div>
                                            )}
                                            {conn.oltPort && <div className="font-mono text-[11px]">OLT Port: {conn.oltPort}</div>}
                                            {conn.upstreamPort && <div className="font-mono text-[11px]">Upstream Port: {conn.upstreamPort}</div>}
                                            {conn.serialNumber && <div className="font-mono text-[11px]">ONT Serial: {conn.serialNumber}</div>}
                                            {conn.rxPower != null && <div className="font-mono text-[11px]">RX Power: {conn.rxPower} dBm</div>}
                                            {conn.status && (
                                                <div className="text-[11px]">
                                                    Status: <span className={cn("font-semibold", ["online", "active"].includes(String(conn.status).toLowerCase()) ? "text-emerald-600" : "text-rose-500")}>{conn.status}</span>
                                                </div>
                                            )}
                                        </div>
                                    </Popup>
                                </Polyline>
                            )
                        })}

                        {/* Auto-loaded Hardware Devices (OLT / MDB / FDB / Customer ONT — STRICT layer toggles + SVG icons!) */}
                        {displacedAutoDevices.map((item) => {
                            const dev = item.raw
                            const kind = String(dev.nodeType || "ONT").toUpperCase()
                            const isMdb = kind === "SPLITTER" && String(dev.subKind || "").toUpperCase() === "MDB"
                            const show = kind === "OLT"
                                ? layers.olt
                                : kind === "SPLITTER"
                                    ? (isMdb ? layers.mdb : layers.fdb)
                                    : layers.ont
                            if (!show) return null

                            const isHL = highlightedChain.nodeIds.has(dev.id)
                            if (search && !isHL) {
                                const q = search.toLowerCase()
                                const hay = `${dev.name || ""} ${dev.details?.serialNumber || ""} ${dev.details?.customerUniqueId || ""} ${dev.details?.splitterId || ""} ${dev.details?.phoneNumber || ""}`.toLowerCase()
                                if (!hay.includes(q)) return null
                            }

                            const isOnline = ["online", "active"].includes(String(dev.status || "").toLowerCase())
                            const icon = kind === "OLT"
                                ? (isHL ? icons.OLT_HL : icons.OLT)
                                : kind === "SPLITTER"
                                    ? (isMdb ? (isHL ? icons.MDB_HL : icons.MDB) : (isHL ? icons.FDB_HL : icons.FDB))
                                    : (isHL ? icons.ONT_HL : isOnline ? icons.ONT_ONLINE : icons.ONT_OFFLINE)

                            return (
                                <Marker
                                    key={`gis-auto-${dev.id}`}
                                    position={item.displayCoords}
                                    icon={icon}
                                    eventHandlers={{
                                        click: (e) => handleDeviceMarkerClick(e, item.displayCoords[0], item.displayCoords[1], dev.name, dev),
                                        contextmenu: (e) => handleDeviceContextMenu(e, item.displayCoords[0], item.displayCoords[1], {
                                            id: dev.id,
                                            name: dev.name,
                                            nodeType: kind === "SPLITTER" ? (isMdb ? "MDB" : "FDB") : kind,
                                            customerId: dev.customerId,
                                            customerUniqueId: dev.customerUniqueId,
                                            raw: dev,
                                        }),
                                    }}
                                >
                                    <LeafletTooltip direction="top" offset={[0, -14]}>
                                        <div className="text-[11px] font-semibold">
                                            {dev.name}
                                            {kind === "ONT" && dev.splitterPort ? ` · P${dev.splitterPort}` : ""}
                                            {kind === "SPLITTER" && dev.details?.ports ? ` (${dev.details.ports})` : ""}
                                        </div>
                                    </LeafletTooltip>
                                    {gisMode === "select" && !(kind === "ONT" && dev.source === "CUSTOMER_ONT") && (
                                        <Popup maxWidth={330}>
                                            <div className="p-3 min-w-[245px] max-w-[310px] font-sans">
                                                <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-border">
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                                                        {dev.source} · {kind === "SPLITTER" ? (isMdb ? "MDB" : "FDB") : kind}
                                                    </span>
                                                    <span className={cn("text-[10px] font-semibold px-1.5 py-0.5 rounded-full", isOnline ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600")}>{dev.status}</span>
                                                </div>
                                                <p className="font-semibold text-sm mb-1.5">{dev.name}</p>
                                                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                                                    <span className="text-muted-foreground">Coordinates</span>
                                                    <span className="font-mono text-right">{Number(item.originalCoords[0]).toFixed(5)}, {Number(item.originalCoords[1]).toFixed(5)}</span>
                                                    {dev.details && Object.entries(dev.details).filter(([, v]) => v != null && v !== "").map(([k, v]) => (
                                                        <span key={k} className="contents">
                                                            <span className="text-muted-foreground capitalize truncate">{k.replace(/([A-Z])/g, " $1")}</span>
                                                            <span className="font-mono text-right truncate" title={String(v)}>{String(v)}</span>
                                                        </span>
                                                    ))}
                                                </div>
                                                {Array.isArray(dev.connectedCustomers) && dev.connectedCustomers.length > 0 && (
                                                    <div className="mt-2.5 pt-2 border-t border-border">
                                                        <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                                                            Connected Customers ({dev.connectedCustomers.length})
                                                        </div>
                                                        <div className="max-h-32 overflow-y-auto space-y-1">
                                                            {dev.connectedCustomers.map((c: any) => (
                                                                <div key={`${dev.id}-cust-${c.customerId}-${c.splitterPort}`} className="flex items-center justify-between gap-2 text-[11px] bg-muted/40 rounded px-1.5 py-1">
                                                                    <div className="min-w-0 truncate">
                                                                        <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 mr-1">P{c.splitterPort}</span>
                                                                        <span className="font-medium">{c.name}</span>
                                                                    </div>
                                                                    {c.hasCoords && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setSelectedCustomerId(c.customerUniqueId)
                                                                                setFocusPosition([c.latitude, c.longitude])
                                                                                setMapZoom(18)
                                                                            }}
                                                                            className="text-[10px] text-indigo-500 hover:underline shrink-0"
                                                                        >
                                                                            Trace
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                                <div className="mt-2.5 pt-2 border-t border-border flex flex-wrap items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => startRouteFromNode(item.displayCoords[0], item.displayCoords[1], dev.name)}
                                                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1.5 text-[11px] font-semibold transition-colors"
                                                    >
                                                        <RouteIcon className="h-3 w-3" /> Draw Route
                                                    </button>
                                                    {dev.customerId && (
                                                        <Link
                                                            href={`/customers/${dev.customerId}`}
                                                            className="inline-flex items-center justify-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold hover:bg-muted"
                                                        >
                                                            <ExternalLink className="h-3 w-3" /> Profile
                                                        </Link>
                                                    )}
                                                </div>
                                            </div>
                                        </Popup>
                                    )}
                                </Marker>
                            )
                        })}

                        {/* Custom GIS Nodes/Places */}
                        {layers.customNodes && gisInventory.customNodes.map((node: any) => {
                            const t = String(node.nodeType || "").toUpperCase()
                            const icon =
                                t === "OLT" ? icons.OLT
                                : t === "MDB" || t === "ODF" ? icons.MDB
                                : t === "POLE" || t === "TOWER" ? icons.POLE
                                : t === "JOINT_BOX" || t === "MANHOLE" ? icons.CLOSURE
                                : t === "ONT" ? icons.ONT_ONLINE
                                : icons.FDB
                            if (search && !String(node.name || "").toLowerCase().includes(search.toLowerCase())) return null
                            return (
                                <Marker
                                    key={`gis-node-${node.id}`}
                                    position={[node.latitude, node.longitude]}
                                    icon={icon}
                                    eventHandlers={{
                                        click: (e) => handleDeviceMarkerClick(e, Number(node.latitude), Number(node.longitude), node.name),
                                        contextmenu: (e) => handleDeviceContextMenu(e, Number(node.latitude), Number(node.longitude), {
                                            id: `custom-${node.id}`,
                                            name: node.name,
                                            nodeType: node.nodeType,
                                            raw: node,
                                        }),
                                    }}
                                >
                                    <LeafletTooltip direction="top" offset={[0, -12]}>
                                        <span className="text-[11px] font-semibold">{node.nodeType} · {node.name}</span>
                                    </LeafletTooltip>
                                    {gisMode === "select" && (
                                        <Popup>
                                            <div className="p-3 min-w-[215px] font-sans">
                                                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 mb-1">GIS {node.nodeType}</div>
                                                <p className="font-semibold text-sm mb-1.5">{node.name}</p>
                                                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                                                    {node.splitterRatio && <><span className="text-muted-foreground">Ratio</span><span className="font-mono text-right">{node.splitterRatio}</span></>}
                                                    {node.portCount && <><span className="text-muted-foreground">Ports</span><span className="font-mono text-right">{node.usedPorts || 0}/{node.portCount}</span></>}
                                                    {node.address && <><span className="text-muted-foreground">Address</span><span className="text-right truncate">{node.address}</span></>}
                                                    <span className="text-muted-foreground">Lat/Lng</span>
                                                    <span className="font-mono text-right">{Number(node.latitude).toFixed(5)}, {Number(node.longitude).toFixed(5)}</span>
                                                </div>
                                                <div className="mt-2.5 pt-2 border-t border-border">
                                                    <button
                                                        type="button"
                                                        onClick={() => startRouteFromNode(Number(node.latitude), Number(node.longitude), node.name)}
                                                        className="w-full inline-flex items-center justify-center gap-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1.5 text-[11px] font-semibold transition-colors"
                                                    >
                                                        <RouteIcon className="h-3 w-3" /> Draw Route From Here
                                                    </button>
                                                </div>
                                            </div>
                                        </Popup>
                                    )}
                                </Marker>
                            )
                        })}

                        {/* Saved GIS Fiber Routes */}
                        {layers.customRoutes && gisInventory.routes.map((rt: any) => {
                            const pts = Array.isArray(rt.pathJson) ? rt.pathJson : []
                            if (pts.length < 2) return null
                            const ct = String(rt.cableType || "DISTRIBUTION").toUpperCase()
                            const tierStyle = ct === "TRUNK" ? FIBER_STYLES.backbone : ct === "DROP" ? FIBER_STYLES.drop : FIBER_STYLES.distribution
                            return (
                                <Polyline
                                    key={`gis-route-${rt.id}`}
                                    positions={pts}
                                    pathOptions={{
                                        color: rt.color || (isDark ? tierStyle.darkColor : tierStyle.color),
                                        weight: ct === "TRUNK" ? 5 : 3.5,
                                        opacity: 0.94,
                                    }}
                                >
                                    <Popup>
                                        <div className="p-2.5 min-w-[210px] font-sans text-xs space-y-1">
                                            <div className="font-bold text-sm">{rt.name}</div>
                                            <div className="text-muted-foreground">
                                                {rt.cableType} · {rt.coreCount}F ({rt.usedCores || 0} used) · {rt.lengthMeters >= 1000 ? `${(rt.lengthMeters / 1000).toFixed(2)} km` : `${rt.lengthMeters} m`}
                                            </div>
                                            {rt.oltPort && <div className="font-mono text-[11px]">OLT Port: {rt.oltPort}</div>}
                                            {rt.notes && <div className="text-[11px] text-muted-foreground">{rt.notes}</div>}
                                        </div>
                                    </Popup>
                                </Polyline>
                            )
                        })}

                        {/* Draft Fiber Route Preview (crisp numbered vertex points — NOT ONT icons!) */}
                        {draftRoutePts.length >= 2 && (
                            <Polyline positions={draftRoutePts} pathOptions={{ color: draftRouteMeta.color || "#ec4899", weight: 4.5, dashArray: "8 6" }} />
                        )}
                        {draftRoutePts.map((pt, idx) => {
                            const dot = createVertexDotIcon(idx, draftRouteMeta.color || "#ec4899")
                            return dot ? <Marker key={`draft-pt-${idx}`} position={pt} icon={dot} /> : null
                        })}
                        {draftPlace && (() => {
                            const pin = createVertexDotIcon(0, "#4f46e5")
                            return pin ? <Marker position={[draftPlace.lat, draftPlace.lng]} icon={pin} /> : null
                        })()}

                        {/* OTDR Fault Pin */}
                        {otdrPin && (
                            <Marker position={otdrPin.coords} icon={icons.OLT_HL}>
                                <Popup>
                                    <div className="p-2 text-xs">
                                        <div className="font-bold text-rose-600">{otdrPin.label}</div>
                                        <div className="font-mono text-[11px] mt-0.5">{otdrPin.coords[0].toFixed(6)}, {otdrPin.coords[1].toFixed(6)}</div>
                                    </div>
                                </Popup>
                            </Marker>
                        )}

                        {/* Measure / Optical Loss Ruler Preview (clean numbered amber waypoint dots!) */}
                        {measurePts.length >= 2 && (
                            <Polyline positions={measurePts} pathOptions={{ color: "#f59e0b", weight: 3.5, dashArray: measureCompleted ? undefined : "6 6" }} />
                        )}
                        {measurePts.map((pt, idx) => {
                            const dot = createVertexDotIcon(idx, "#f59e0b")
                            return dot ? <Marker key={`measure-pt-${idx}`} position={pt} icon={dot} /> : null
                        })}

                        {/* Uploaded KMZ / KML / QGS / DXF Files (strictly respects layer toggles!) */}
                        {layers.kmz && files.filter(f => f.isVisible).map(f => f.data.map((feat: any, i: number) => {
                            const tag = (feat.name || "").toLowerCase()
                            const isOlt = feat.kind === "olt" || (!feat.kind && tag.includes("olt"))
                            const isSplitter = feat.kind === "splitter" || (!feat.kind && (tag.includes("splitter") || tag.includes("mdb") || tag.includes("fdb") || tag.includes("fat") || tag.includes("master")))
                            const isMdb = feat.subKind === "mdb" || (isSplitter && (tag.includes("mdb") || tag.includes("master")))
                            const isFdb = feat.subKind === "fdb" || (isSplitter && !isMdb)
                            const isOnt = feat.kind === "ont" || (!feat.kind && (tag.includes("ont") || tag.includes("onu") || tag.includes("customer") || tag.includes("sub")))
                            const isPole = !isOlt && !isSplitter && !isOnt && (feat.kind === "pole" || (!feat.kind && (tag.includes("pole") || tag.startsWith("pl") || tag.includes(" pl") || tag.includes("-pl") || tag.includes("post"))))

                            if (feat.type === "Point" && feat.coords) {
                                let icon = icons.POLE
                                let show = layers.pole
                                if (isOlt) { icon = icons.OLT; show = layers.olt }
                                else if (isMdb) { icon = icons.MDB; show = layers.mdb }
                                else if (isFdb) { icon = icons.FDB; show = layers.fdb }
                                else if (isOnt) { icon = icons.ONT_ONLINE; show = layers.ont }
                                else if (isPole) { icon = icons.POLE; show = layers.pole }
                                else { icon = icons.POLE; show = layers.pole || layers.misc }
                                if (!show) return null
                                if (search && !tag.includes(search.toLowerCase())) return null

                                return (
                                    <Marker
                                        key={`${f.id}-p-${i}`}
                                        position={feat.coords}
                                        icon={icon}
                                        eventHandlers={{
                                            click: (e) => handleDeviceMarkerClick(e, feat.coords[0], feat.coords[1], feat.name),
                                            contextmenu: (e) => handleDeviceContextMenu(e, feat.coords[0], feat.coords[1], {
                                                id: `${f.id}-p-${i}`,
                                                name: feat.name,
                                                nodeType: isOlt ? "OLT" : isMdb ? "MDB" : isFdb ? "FDB" : isOnt ? "ONT" : "POLE",
                                            }),
                                        }}
                                    >
                                        {gisMode === "select" && (
                                            <Popup>
                                                <div className="p-3 min-w-[200px] font-sans">
                                                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                                                        KMZ · {isOlt ? "OLT" : isMdb ? "MDB" : isFdb ? "FDB" : isOnt ? "ONT" : "Pole / Waypoint"}
                                                    </div>
                                                    <p className="font-semibold text-sm mb-2">{feat.name}</p>
                                                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                                                        <span className="text-muted-foreground">Lat</span><span className="font-mono text-right">{feat.coords[0].toFixed(6)}</span>
                                                        <span className="text-muted-foreground">Lng</span><span className="font-mono text-right">{feat.coords[1].toFixed(6)}</span>
                                                    </div>
                                                    <div className="mt-2.5 pt-2 border-t border-border">
                                                        <button
                                                            type="button"
                                                            onClick={() => startRouteFromNode(feat.coords[0], feat.coords[1], feat.name)}
                                                            className="w-full inline-flex items-center justify-center gap-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1.5 text-[11px] font-semibold"
                                                        >
                                                            <RouteIcon className="h-3 w-3" /> Draw Route From Here
                                                        </button>
                                                    </div>
                                                </div>
                                            </Popup>
                                        )}
                                    </Marker>
                                )
                            }

                            if (feat.type === "Line" && feat.path) {
                                const isBackbone = tag.includes("backbone") || tag.includes("master") || tag.includes("olt") || tag.includes("trunk")
                                const isDrop = tag.includes("drop") || tag.includes("ont") || tag.includes("onu") || tag.includes("customer")
                                const tier = feat.subKind || (isBackbone ? "backbone" : isDrop ? "drop" : "distribution")

                                if (tier === "backbone" && !layers.backbone) return null
                                if (tier === "distribution" && !layers.distribution) return null
                                if (tier === "drop" && !layers.drop) return null
                                if (search && !tag.includes(search.toLowerCase())) return null
                                const style = (FIBER_STYLES as any)[tier] || FIBER_STYLES.drop
                                return (
                                    <Polyline
                                        key={`${f.id}-l-${i}`}
                                        positions={feat.path}
                                        pathOptions={{
                                            color: isDark ? style.darkColor : style.color,
                                            weight: style.weight,
                                            opacity: style.opacity,
                                            dashArray: style.dash || undefined,
                                        }}
                                    />
                                )
                            }
                            return null
                        }))}
                    </MapContainer>
                </div>
            )}

            {/* ── RIGHT-CLICK CONTEXT MENU (Device or Map) ── */}
            {contextMenu && !is3DView && (
                <div
                    className={cn(
                        "fixed z-[2000] w-60 rounded-xl border p-1.5 shadow-2xl backdrop-blur-xl text-xs space-y-0.5",
                        isDark ? "bg-slate-900/95 border-white/15 text-slate-100" : "bg-white/95 border-slate-200 text-slate-900"
                    )}
                    style={{
                        left: Math.min(contextMenu.x, (typeof window !== "undefined" ? window.innerWidth : 1200) - 255),
                        top: Math.min(contextMenu.y, (typeof window !== "undefined" ? window.innerHeight : 800) - 240),
                    }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="px-2.5 py-1.5 border-b border-border/60 mb-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                            {contextMenu.target ? `${contextMenu.target.nodeType} Actions` : "Map Actions"}
                        </div>
                        <div className="font-semibold truncate">
                            {contextMenu.target ? contextMenu.target.name : `${contextMenu.lat.toFixed(5)}, ${contextMenu.lng.toFixed(5)}`}
                        </div>
                    </div>

                    {gisMode === "measure" && measurePts.length >= 2 && !measureCompleted && (
                        <button
                            type="button"
                            onClick={() => {
                                setMeasureCompleted(true)
                                setContextMenu(null)
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors text-left font-semibold mb-1"
                        >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Complete Measurement ({calcPathMeters(measurePts)} m)
                        </button>
                    )}

                    {contextMenu.target ? (
                        <>
                            <button
                                type="button"
                                onClick={() => startRouteFromNode(contextMenu.lat, contextMenu.lng, contextMenu.target!.name)}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-indigo-600 hover:text-white transition-colors text-left font-medium"
                            >
                                <RouteIcon className="h-3.5 w-3.5" /> Draw Fiber Route From Here
                            </button>
                            <button
                                type="button"
                                onClick={() => startMeasureFromNode(contextMenu.lat, contextMenu.lng, contextMenu.target!.name)}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors text-left"
                            >
                                <Ruler className="h-3.5 w-3.5 text-amber-500" /> Measure Loss / OTDR From Here
                            </button>
                            {contextMenu.target.customerUniqueId && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedCustomerId(contextMenu.target!.customerUniqueId!)
                                        if (contextMenu.target?.raw) setSelectedCustomerCard({ ...contextMenu.target.raw, coords: [contextMenu.lat, contextMenu.lng] })
                                        setContextMenu(null)
                                    }}
                                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors text-left"
                                >
                                    <GitBranch className="h-3.5 w-3.5 text-pink-500" /> Trace Upstream (ONT → OLT)
                                </button>
                            )}
                            {contextMenu.target.customerId && (
                                <Link
                                    href={`/customers/${contextMenu.target.customerId}`}
                                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors text-left"
                                >
                                    <ExternalLink className="h-3.5 w-3.5 text-emerald-500" /> Open Customer Profile
                                </Link>
                            )}
                        </>
                    ) : (
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    setGisMode("place")
                                    setDraftPlace({ lat: contextMenu.lat, lng: contextMenu.lng, name: "", nodeType: "SPLITTER", splitterRatio: "1:8", portCount: "8", address: "" })
                                    setContextMenu(null)
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-indigo-600 hover:text-white transition-colors text-left font-medium"
                            >
                                <PlusCircle className="h-3.5 w-3.5" /> Add Device / Splitter Here
                            </button>
                            <button
                                type="button"
                                onClick={() => startRouteFromNode(contextMenu.lat, contextMenu.lng, "Map Point")}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors text-left"
                            >
                                <RouteIcon className="h-3.5 w-3.5 text-indigo-500" /> Start Drawing Fiber Route Here
                            </button>
                            <button
                                type="button"
                                onClick={() => startMeasureFromNode(contextMenu.lat, contextMenu.lng, "Map Point")}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors text-left"
                            >
                                <Ruler className="h-3.5 w-3.5 text-amber-500" /> Measure Distance / Optical Loss
                            </button>
                        </>
                    )}
                    <button
                        type="button"
                        onClick={() => copyCoords(contextMenu.lat, contextMenu.lng)}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors text-left text-muted-foreground"
                    >
                        <Copy className="h-3.5 w-3.5" /> Copy Coordinates
                    </button>
                </div>
            )}

            {/* ── CUSTOMER ONT DETAILS FLOATING MAP CARD (with full Optical Hierarchy & Segment Distances) ── */}
            {selectedCustomerCard && !is3DView && (
                <div className={cn(
                    "absolute bottom-6 left-1/2 -translate-x-1/2 z-[1002] w-[460px] max-w-[94vw] max-h-[70vh] overflow-y-auto rounded-xl border p-4 shadow-2xl space-y-2.5",
                    isDark ? "bg-slate-950 border-slate-800" : "bg-white border-slate-200"
                )}>
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className={cn(
                                "h-9 w-9 rounded-full flex items-center justify-center text-white shrink-0",
                                ["online", "active"].includes(String(selectedCustomerCard.status).toLowerCase()) ? "bg-emerald-500" : "bg-rose-500"
                            )}>
                                <Wifi className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <h4 className="font-bold text-sm truncate">{selectedCustomerCard.name}</h4>
                                    <Badge variant="outline" className="text-[10px]">{selectedCustomerCard.status}</Badge>
                                </div>
                                <p className="text-[11px] font-mono text-muted-foreground truncate">
                                    {selectedCustomerCard.customerUniqueId}
                                    {selectedCustomerCard.details?.phoneNumber ? ` · ${selectedCustomerCard.details.phoneNumber}` : ""}
                                </p>
                            </div>
                        </div>
                        <button onClick={() => setSelectedCustomerCard(null)} className="text-muted-foreground hover:text-foreground">
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs rounded-lg border bg-muted/30 p-2.5">
                        <span className="text-muted-foreground">Splitter / Port</span>
                        <span className="font-mono font-semibold text-right truncate">{selectedCustomerCard.details?.splitter || "—"}</span>
                        <span className="text-muted-foreground">OLT / PON Port</span>
                        <span className="font-mono text-right truncate">{selectedCustomerCard.details?.olt || "—"}</span>
                        <span className="text-muted-foreground">ONT Serial / Model</span>
                        <span className="font-mono text-right truncate">{selectedCustomerCard.details?.serialNumber || "—"}</span>
                        {selectedCustomerCard.details?.macAddress && (
                            <>
                                <span className="text-muted-foreground">MAC Address</span>
                                <span className="font-mono text-right truncate">{selectedCustomerCard.details.macAddress}</span>
                            </>
                        )}
                        <span className="text-muted-foreground">Optical RX / TX</span>
                        <span className="font-mono text-right text-emerald-600 dark:text-emerald-400">
                            {selectedCustomerCard.details?.rxPower || "N/A"} / {selectedCustomerCard.details?.txPower || "N/A"}
                        </span>
                        {selectedCustomerCard.coords && (
                            <>
                                <span className="text-muted-foreground">Coordinates</span>
                                <span className="font-mono text-right">
                                    {Number(selectedCustomerCard.coords[0]).toFixed(5)}, {Number(selectedCustomerCard.coords[1]).toFixed(5)}
                                </span>
                            </>
                        )}
                        {selectedCustomerCard.details?.address && (
                            <>
                                <span className="text-muted-foreground">Address</span>
                                <span className="text-right truncate" title={selectedCustomerCard.details.address}>{selectedCustomerCard.details.address}</span>
                            </>
                        )}
                    </div>

                    {/* Optical Connection Hierarchy & Per-Segment Distances */}
                    {selectedCustomerHierarchy && selectedCustomerHierarchy.segments.length > 0 && (
                        <div className="rounded-lg border border-indigo-500/25 bg-indigo-500/5 p-2.5 space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] font-bold">
                                <span className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
                                    <GitBranch className="h-3.5 w-3.5" /> Connection Hierarchy &amp; Distances
                                </span>
                                <span className="font-mono text-xs">
                                    Total: {selectedCustomerHierarchy.totalMeters >= 1000
                                        ? `${(selectedCustomerHierarchy.totalMeters / 1000).toFixed(2)} km`
                                        : `${selectedCustomerHierarchy.totalMeters} m`}
                                </span>
                            </div>
                            <div className="space-y-1">
                                {selectedCustomerHierarchy.segments.map((seg, i) => (
                                    <div key={i} className="flex items-center justify-between gap-2 rounded-md border bg-background px-2 py-1 text-[11px]">
                                        <div className="min-w-0">
                                            <div className="font-semibold truncate">{seg.fromLabel} → {seg.toLabel}</div>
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
                                            {seg.distanceMeters >= 1000 ? `${(seg.distanceMeters / 1000).toFixed(2)} km` : `${seg.distanceMeters} m`}
                                        </Badge>
                                    </div>
                                ))}
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1 border-t border-indigo-500/15">
                                <span>Est. Fiber Attenuation (1490nm)</span>
                                <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">-{selectedCustomerHierarchy.estimatedLossDb} dB</span>
                            </div>
                        </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                        {selectedCustomerCard.customerId && (
                            <Link href={`/customers/${selectedCustomerCard.customerId}`} className="flex-1">
                                <Button size="sm" className="w-full h-7 text-xs gap-1">
                                    <ExternalLink className="h-3 w-3" /> Open Full Profile
                                </Button>
                            </Link>
                        )}
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs gap-1"
                            onClick={() => {
                                setSelectedCustomerId(selectedCustomerCard.customerUniqueId)
                                toast.success(`Tracing upstream path for ${selectedCustomerCard.name}`)
                            }}
                        >
                            <GitBranch className="h-3 w-3 text-pink-500" /> Trace Path
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs gap-1"
                            onClick={() => startRouteFromNode(selectedCustomerCard.coords[0], selectedCustomerCard.coords[1], selectedCustomerCard.name)}
                        >
                            <RouteIcon className="h-3 w-3 text-indigo-500" /> Draw Drop
                        </Button>
                    </div>
                </div>
            )}

            {/* ── TOP BAR ── */}
            <div className="absolute top-4 left-4 right-4 z-[1001] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
                    <div className={cn(
                        "flex items-center gap-2 px-3.5 py-2 rounded-xl shadow-lg border backdrop-blur-xl",
                        isDark ? "bg-gray-900/85 border-white/10" : "bg-white/95 border-gray-200/60"
                    )}>
                        <MapPin className="h-4 w-4 text-indigo-500" />
                        <span className="text-xs font-bold tracking-tight">Fiber GIS</span>
                        {loadingMap ? (
                            <div className="flex items-center gap-1.5 ml-1.5 pl-2 border-l border-border text-[10px] text-muted-foreground">
                                <Loader2 className="h-3 w-3 animate-spin text-indigo-500" />
                                <span>Loading GIS…</span>
                            </div>
                        ) : gisInventory.summary && (
                            <div className="flex items-center gap-1.5 ml-1.5 pl-2 border-l border-border text-[10px] text-muted-foreground">
                                <span>{gisInventory.summary.oltsPlaced} OLT</span>·
                                <span>{gisInventory.summary.splittersPlaced} Splitters</span>·
                                <span>{gisInventory.summary.ontsPlaced} ONTs</span>·
                                <span className="font-semibold text-indigo-500">{gisInventory.summary.totalCableKm} km</span>
                            </div>
                        )}
                    </div>

                    {/* GIS Mode Toolbar */}
                    {!is3DView && (
                        <div className={cn(
                            "flex items-center gap-1 p-1 rounded-xl shadow-lg border backdrop-blur-xl",
                            isDark ? "bg-gray-900/85 border-white/10" : "bg-white/95 border-gray-200/60"
                        )}>
                            {[
                                { id: "select" as const, label: "Select", icon: MousePointer2 },
                                { id: "place" as const, label: "Add Device", icon: PlusCircle },
                                { id: "route" as const, label: "Draw Route", icon: RouteIcon },
                                { id: "measure" as const, label: "Measure / OTDR", icon: Ruler },
                            ].map(tool => {
                                const Icon = tool.icon
                                const active = gisMode === tool.id
                                return (
                                    <button
                                        key={tool.id}
                                        type="button"
                                        onClick={() => {
                                            setGisMode(tool.id)
                                            if (tool.id !== "place") setDraftPlace(null)
                                            if (tool.id !== "route") { setDraftRoutePts([]); setDraftRouteOrigin(null) }
                                            if (tool.id !== "measure") setMeasurePts([])
                                        }}
                                        className={cn(
                                            "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors",
                                            active ? "bg-indigo-600 text-white" : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                                        )}
                                    >
                                        <Icon className="h-3.5 w-3.5" />
                                        {tool.label}
                                    </button>
                                )
                            })}
                            <div className="h-5 w-px bg-border mx-0.5" />
                            <button
                                type="button"
                                onClick={exportGisGeoJson}
                                title="Export QGIS-compatible GeoJSON"
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/40"
                            >
                                <Download className="h-3.5 w-3.5" />
                                GeoJSON
                            </button>
                        </div>
                    )}

                    {/* Basemap & Real Three.js 3D Switcher */}
                    <div className={cn(
                        "flex items-center gap-1 p-1 rounded-xl shadow-lg border backdrop-blur-xl",
                        isDark ? "bg-gray-900/85 border-white/10" : "bg-white/95 border-gray-200/60"
                    )}>
                        {!is3DView && [
                            { id: "street" as const, label: "Map", icon: MapIcon },
                            { id: "satellite" as const, label: "Satellite", icon: Satellite },
                            { id: "hybrid" as const, label: "Hybrid", icon: Layers },
                            { id: "terrain" as const, label: "Terrain", icon: Mountain },
                        ].map(bm => {
                            const Icon = bm.icon
                            const active = basemap === bm.id || (bm.id === "street" && basemap === "dark")
                            return (
                                <button
                                    key={bm.id}
                                    type="button"
                                    onClick={() => setBasemap(bm.id === "street" && isDark ? "dark" : bm.id)}
                                    className={cn(
                                        "inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors",
                                        active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                                    )}
                                >
                                    <Icon className="h-3 w-3" />
                                    {bm.label}
                                </button>
                            )
                        })}
                        <button
                            type="button"
                            onClick={() => setIs3DView(v => !v)}
                            className={cn(
                                "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors",
                                is3DView ? "bg-violet-600 text-white" : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                            )}
                            title="Launch Real Three.js WebGL 3D Fiber Map"
                        >
                            <Box className="h-3.5 w-3.5" />
                            {is3DView ? "Exit 3D" : "3D WebGL"}
                        </button>
                    </div>
                </div>

                {/* Right: search + fullscreen */}
                <div className="flex items-center gap-2 pointer-events-auto">
                    {!is3DView && (
                        <div className={cn("relative", isDark ? "text-white" : "text-gray-900")}>
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                            <input
                                className={cn(
                                    "w-52 h-9 pl-8 pr-3 rounded-xl text-xs border shadow-lg backdrop-blur-xl outline-none focus:ring-2 focus:ring-indigo-500/30",
                                    isDark ? "bg-gray-900/85 border-white/10 placeholder:text-gray-500" : "bg-white/95 border-gray-200/60 placeholder:text-gray-400"
                                )}
                                placeholder="Search OLT, splitter, ONT…"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                        </div>
                    )}
                    <button
                        onClick={toggleFullScreen}
                        className={cn(
                            "h-9 w-9 flex items-center justify-center rounded-xl border shadow-lg backdrop-blur-xl transition-colors",
                            isDark ? "bg-gray-900/85 border-white/10 hover:bg-gray-800" : "bg-white/95 border-gray-200/60 hover:bg-gray-100"
                        )}
                    >
                        {isFullScreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                    </button>
                </div>
            </div>

            {/* ── SIDE PANEL (Visible in BOTH 2D & 3D Modes — clean non-clipping layout!) ── */}
            <div className={cn(
                "absolute top-16 left-4 bottom-6 z-[1001] transition-all duration-300 flex",
                !panelOpen && "-translate-x-[calc(100%+1rem)]"
            )}>
                <div className={cn(
                    "w-[340px] max-w-[88vw] rounded-xl border shadow-xl overflow-hidden flex flex-col",
                    isDark ? "bg-slate-950 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
                )}>
                    {/* Tab bar */}
                    <div className={cn("flex shrink-0 border-b", isDark ? "border-white/10" : "border-gray-200/60")}>
                        {[
                            { key: "layers" as const, icon: <Layers className="h-3.5 w-3.5" />, label: "Layers" },
                            { key: "qgis" as const, icon: <Wrench className="h-3.5 w-3.5" />, label: "QGIS" },
                            { key: "gis" as const, icon: <RouteIcon className="h-3.5 w-3.5" />, label: "Routes" },
                            { key: "files" as const, icon: <Folder className="h-3.5 w-3.5" />, label: "KMZ" },
                            { key: "subscribers" as const, icon: <Users className="h-3.5 w-3.5" />, label: "ONTs" },
                        ].map(tab => (
                            <button
                                key={tab.key}
                                onClick={() => setPanelTab(tab.key)}
                                className={cn(
                                    "flex-1 flex items-center justify-center gap-1 py-2.5 text-[10.5px] font-semibold transition-colors border-b-2 whitespace-nowrap",
                                    panelTab === tab.key
                                        ? "border-indigo-500 text-indigo-500"
                                        : "border-transparent text-muted-foreground hover:text-foreground"
                                )}
                            >
                                {tab.icon}{tab.label}
                            </button>
                        ))}
                    </div>

                    {/* Content (native scroll prevents Radix ScrollArea horizontal table clipping!) */}
                    <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
                        <div className="p-3 min-w-0">
                            {/* ── LAYERS TAB ── */}
                            {panelTab === "layers" && (
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-1.5 pb-2 border-b border-border">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Layer Control</span>
                                        <div className="flex gap-1">
                                            <button type="button" onClick={() => setAllLayers(true)} className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-semibold hover:bg-indigo-500/20">All On</button>
                                            <button type="button" onClick={showOnlyKmz} className="px-2 py-0.5 rounded bg-teal-500/10 text-teal-600 dark:text-teal-400 text-[10px] font-semibold hover:bg-teal-500/20">Only KMZ</button>
                                            <button type="button" onClick={() => setAllLayers(false)} className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[10px] font-semibold hover:bg-rose-500/20">All Off</button>
                                        </div>
                                    </div>

                                    {/* Anti-overlap intelligent spacing toggle */}
                                    <button
                                        type="button"
                                        onClick={() => setAntiOverlapEnabled(v => !v)}
                                        className={cn(
                                            "w-full flex items-center justify-between gap-2 p-2 rounded-lg border text-left text-xs",
                                            antiOverlapEnabled ? "border-indigo-500/40 bg-indigo-500/10" : "border-border opacity-60"
                                        )}
                                    >
                                        <div className="min-w-0">
                                            <div className="font-semibold text-[11px]">Smart Anti-Overlap Layout</div>
                                            <div className="text-[10px] text-muted-foreground">De-clusters stacked splitters &amp; curves parallel links</div>
                                        </div>
                                        <div className={cn("w-8 h-[18px] rounded-full relative transition-colors shrink-0", antiOverlapEnabled ? "bg-indigo-500" : "bg-muted")}>
                                            <div className={cn("absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow-sm transition-transform", antiOverlapEnabled ? "translate-x-[16px]" : "translate-x-[2px]")} />
                                        </div>
                                    </button>

                                    {/* Actual Road-Following Fiber Routing toggle */}
                                    <button
                                        type="button"
                                        onClick={() => setRoadRoutingEnabled(v => !v)}
                                        className={cn(
                                            "w-full flex items-center justify-between gap-2 p-2 rounded-lg border text-left text-xs",
                                            roadRoutingEnabled ? "border-emerald-500/40 bg-emerald-500/10" : "border-border opacity-75"
                                        )}
                                    >
                                        <div className="min-w-0">
                                            <div className="font-semibold text-[11px] flex items-center gap-1.5">
                                                Actual Road-Snapped Paths
                                                {roadRoutingBusy && <Loader2 className="h-3 w-3 animate-spin text-emerald-500" />}
                                            </div>
                                            <div className="text-[10px] text-muted-foreground">Routes undefined fiber links along OSM streets instead of straight lines</div>
                                        </div>
                                        <div className={cn("w-8 h-[18px] rounded-full relative transition-colors shrink-0", roadRoutingEnabled ? "bg-emerald-500" : "bg-muted")}>
                                            <div className={cn("absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow-sm transition-transform", roadRoutingEnabled ? "translate-x-[16px]" : "translate-x-[2px]")} />
                                        </div>
                                    </button>

                                        <div className="space-y-1">
                                            {layerConfig.map(layer => (
                                                <button
                                                    key={layer.key}
                                                    onClick={() => toggleLayer(layer.key)}
                                                    className={cn(
                                                        "w-full flex items-center gap-2.5 p-2 rounded-lg text-left transition-colors",
                                                        layers[layer.key] ? (isDark ? "bg-white/5" : "bg-gray-50") : "opacity-40"
                                                    )}
                                                >
                                                    {layer.type === "line" ? (
                                                        <div className="w-5 flex items-center justify-center shrink-0"><div className="w-5 h-[3px] rounded-full" style={{ background: layer.color }} /></div>
                                                    ) : (
                                                        <div className="w-5 flex items-center justify-center shrink-0">
                                                            <div className="w-3 h-3 rounded-sm border border-white/40" style={{ background: layer.color }} />
                                                        </div>
                                                    )}
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-xs font-medium">{layer.label}</p>
                                                        <p className="text-[10px] text-muted-foreground truncate">{layer.desc}</p>
                                                    </div>
                                                    <div className={cn("w-8 h-[18px] rounded-full relative transition-colors shrink-0", layers[layer.key] ? "bg-indigo-500" : (isDark ? "bg-white/10" : "bg-gray-200"))}>
                                                        <div className={cn("absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow-sm transition-transform", layers[layer.key] ? "translate-x-[16px]" : "translate-x-[2px]")} />
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                        <p className="text-[10px] text-muted-foreground pt-1">
                                            Tip: Right-click any device or map location for quick draw, trace, and OTDR actions.
                                        </p>
                                    </div>
                                )}

                                {/* ── QGIS FTTH ENGINEERING SUITE TAB (Optical Budget, OTDR Fault Locator, TIA-598 Matrix, BOM) ── */}
                                {panelTab === "qgis" && (
                                    <div className="space-y-4">
                                        {/* 1) GPON Optical Power Budget Calculator */}
                                        <div className="rounded-lg border p-2.5 space-y-2">
                                            <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                                <span className="text-xs font-bold flex items-center gap-1.5">
                                                    <Calculator className="h-3.5 w-3.5 text-indigo-500 shrink-0" /> GPON Optical Budget
                                                </span>
                                                <Badge
                                                    variant="outline"
                                                    className={cn(
                                                        "text-[10px] shrink-0",
                                                        opticalBudget.status === "EXCELLENT" || opticalBudget.status === "GOOD"
                                                            ? "border-emerald-500/40 text-emerald-600"
                                                            : opticalBudget.status === "WARNING"
                                                                ? "border-amber-500/40 text-amber-600"
                                                                : "border-rose-500/40 text-rose-600"
                                                    )}
                                                >
                                                    {opticalBudget.expectedRxDbm} dBm · {opticalBudget.status}
                                                </Badge>
                                            </div>
                                            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                                                <div>
                                                    <span className="text-[10px] text-muted-foreground">Distance (m)</span>
                                                    <Input
                                                        className="h-7 text-xs font-mono"
                                                        value={calcPathMeters(measurePts) > 0 ? String(calcPathMeters(measurePts)) : budgetDistMeters}
                                                        onChange={(e) => setBudgetDistMeters(e.target.value)}
                                                    />
                                                </div>
                                                <div>
                                                    <span className="text-[10px] text-muted-foreground">Wavelength</span>
                                                    <select
                                                        value={budgetWavelength}
                                                        onChange={(e) => setBudgetWavelength(Number(e.target.value) as 1310 | 1490 | 1550)}
                                                        className="w-full h-7 rounded-md border bg-background px-1.5 text-xs"
                                                    >
                                                        <option value={1310}>1310 nm (0.35 dB/km)</option>
                                                        <option value={1490}>1490 nm (0.25 dB/km)</option>
                                                        <option value={1550}>1550 nm (0.20 dB/km)</option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] text-muted-foreground">MDB Splitter</span>
                                                    <select value={budgetStage1} onChange={(e) => setBudgetStage1(e.target.value)} className="w-full h-7 rounded-md border bg-background px-1.5 text-xs">
                                                        {["NONE", "1:2", "1:4", "1:8", "1:16", "1:32"].map(r => <option key={r} value={r}>{r}</option>)}
                                                    </select>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] text-muted-foreground">FDB Splitter</span>
                                                    <select value={budgetStage2} onChange={(e) => setBudgetStage2(e.target.value)} className="w-full h-7 rounded-md border bg-background px-1.5 text-xs">
                                                        {["NONE", "1:2", "1:4", "1:8", "1:16", "1:32"].map(r => <option key={r} value={r}>{r}</option>)}
                                                    </select>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] text-muted-foreground">Splices / Conn.</span>
                                                    <div className="flex gap-1">
                                                        <Input className="h-7 text-xs font-mono" value={budgetSplices} onChange={(e) => setBudgetSplices(e.target.value)} title="Fusion Splices" />
                                                        <Input className="h-7 text-xs font-mono" value={budgetConnectors} onChange={(e) => setBudgetConnectors(e.target.value)} title="Connectors" />
                                                    </div>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] text-muted-foreground">OLT TX (dBm)</span>
                                                    <Input className="h-7 text-xs font-mono" value={budgetOltTx} onChange={(e) => setBudgetOltTx(e.target.value)} />
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-2 gap-1 text-[10px] bg-muted/40 rounded p-2 font-mono">
                                                <span>Fiber: -{opticalBudget.fiberLossDb} dB</span>
                                                <span>Splitters: -{opticalBudget.splitterLossDb} dB</span>
                                                <span>Splices/Conn: -{(opticalBudget.spliceLossDb + opticalBudget.connectorLossDb).toFixed(2)} dB</span>
                                                <span className="font-bold">Total: -{opticalBudget.totalAttenuationDb} dB</span>
                                            </div>
                                            <div className="flex items-center justify-between text-[10px]">
                                                <span className={opticalBudget.classBPlusPass ? "text-emerald-600 font-semibold" : "text-rose-500 font-semibold"}>
                                                    {opticalBudget.classBPlusPass ? "✓ GPON Class B+ Pass" : "✗ Exceeds Class B+"}
                                                </span>
                                                <span className={opticalBudget.classCPlusPass ? "text-emerald-600 font-semibold" : "text-rose-500 font-semibold"}>
                                                    {opticalBudget.classCPlusPass ? "✓ Class C+ Pass" : "✗ Exceeds C+"}
                                                </span>
                                            </div>
                                        </div>

                                        {/* 2) OTDR Fault Distance Locator */}
                                        <div className="rounded-lg border p-2.5 space-y-2">
                                            <div className="text-xs font-bold flex items-center gap-1.5">
                                                <Crosshair className="h-3.5 w-3.5 text-rose-500" /> OTDR Fault Locator
                                            </div>
                                            <select
                                                value={otdrRouteId}
                                                onChange={(e) => setOtdrRouteId(e.target.value)}
                                                className="w-full h-7 rounded-md border bg-background px-1.5 text-xs"
                                            >
                                                <option value="measure">Active Measured Span ({calcPathMeters(measurePts)} m)</option>
                                                {gisInventory.routes.map((r) => (
                                                    <option key={r.id} value={String(r.id)}>{r.name} ({r.lengthMeters} m)</option>
                                                ))}
                                            </select>
                                            <div className="flex gap-1.5">
                                                <Input
                                                    className="h-7 text-xs font-mono flex-1"
                                                    placeholder="Fault distance (m)"
                                                    value={otdrDistanceMeters}
                                                    onChange={(e) => setOtdrDistanceMeters(e.target.value)}
                                                />
                                                <Button size="sm" className="h-7 text-xs px-2.5" onClick={runOtdrLocate}>
                                                    Locate
                                                </Button>
                                            </div>
                                            {otdrPin && (
                                                <div className="flex items-center justify-between text-[10px] bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded px-2 py-1">
                                                    <span className="truncate">{otdrPin.label}</span>
                                                    <button onClick={() => setOtdrPin(null)}><X className="h-3 w-3" /></button>
                                                </div>
                                            )}
                                        </div>

                                        {/* 3) TIA-598 12-Color Core & Splice Chart */}
                                        <div className="rounded-lg border p-2.5 space-y-2">
                                            <div className="text-xs font-bold flex items-center gap-1.5">
                                                <Cable className="h-3.5 w-3.5 text-violet-500" /> TIA-598 Tube / Core Standard
                                            </div>
                                            <div className="grid grid-cols-3 gap-1">
                                                {TIA_598_COLORS.map((c) => (
                                                    <div
                                                        key={c.core}
                                                        className="rounded px-1.5 py-1 text-[10px] font-semibold border border-black/15 flex items-center justify-between min-w-0"
                                                        style={{ backgroundColor: c.hex, color: c.textLight ? "#ffffff" : "#0f172a" }}
                                                    >
                                                        <span className="shrink-0">{c.core}</span>
                                                        <span className="truncate ml-1">{c.name}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* 4) Automated Bill of Materials (BOM) */}
                                        <div className="rounded-lg border p-2.5 space-y-2">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-bold">FTTH Bill of Materials (BOM)</span>
                                                <Button size="sm" variant="outline" className="h-6 text-[10px] px-2 gap-1" onClick={exportBomCsv}>
                                                    <Download className="h-3 w-3" /> CSV
                                                </Button>
                                            </div>
                                            <div className="space-y-1 max-h-40 overflow-y-auto text-[11px]">
                                                {bomSummary.items.map((item, idx) => (
                                                    <div key={idx} className="flex items-center justify-between gap-2 py-0.5 border-b border-border/40 last:border-0">
                                                        <span className="truncate text-muted-foreground" title={item.item}>{item.item}</span>
                                                        <span className="font-mono font-semibold shrink-0">{item.quantity.toLocaleString()} {item.unit}</span>
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="flex items-center justify-between text-xs font-bold pt-1 border-t">
                                                <span>Est. Material Cost</span>
                                                <span className="text-indigo-600 dark:text-indigo-400">NPR {bomSummary.grandTotalNpr.toLocaleString()}</span>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* ── ROUTES & DEVICES TAB ── */}
                                {panelTab === "gis" && (
                                    <div className="space-y-4">
                                        <div>
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                                                Fiber Routes ({gisInventory.routes.length})
                                            </p>
                                            {gisInventory.routes.length === 0 ? (
                                                <p className="text-[11px] text-muted-foreground">Right-click any device or click &ldquo;Draw Route&rdquo; to define cables.</p>
                                            ) : (
                                                <div className="space-y-1">
                                                    {gisInventory.routes.map((rt: any) => (
                                                        <div key={rt.id} className={cn("flex items-center justify-between p-2 rounded-lg text-xs", isDark ? "bg-white/5" : "bg-gray-50")}>
                                                            <button
                                                                type="button"
                                                                className="text-left min-w-0 flex-1"
                                                                onClick={() => {
                                                                    const first = rt.pathJson?.[0]
                                                                    if (first) { setFocusPosition(first); setMapZoom(17) }
                                                                }}
                                                            >
                                                                <div className="font-medium truncate">{rt.name}</div>
                                                                <div className="text-[10px] text-muted-foreground">
                                                                    {rt.cableType} · {rt.coreCount}F · {rt.lengthMeters >= 1000 ? `${(rt.lengthMeters / 1000).toFixed(2)} km` : `${rt.lengthMeters} m`}
                                                                </div>
                                                            </button>
                                                            <button onClick={() => void deleteGisRoute(rt.id)} className="text-rose-400 hover:text-rose-500 ml-2">
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        <div>
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                                                Custom GIS Devices ({gisInventory.customNodes.length})
                                            </p>
                                            {gisInventory.customNodes.length === 0 ? (
                                                <p className="text-[11px] text-muted-foreground">Use &ldquo;Add Device&rdquo; or right-click map to place Splitters/Poles/Closures.</p>
                                            ) : (
                                                <div className="space-y-1">
                                                    {gisInventory.customNodes.map((n: any) => (
                                                        <div key={n.id} className={cn("flex items-center justify-between p-2 rounded-lg text-xs", isDark ? "bg-white/5" : "bg-gray-50")}>
                                                            <button
                                                                type="button"
                                                                className="text-left min-w-0 flex-1"
                                                                onClick={() => { setFocusPosition([n.latitude, n.longitude]); setMapZoom(18) }}
                                                            >
                                                                <div className="font-medium truncate">{n.name}</div>
                                                                <div className="text-[10px] text-muted-foreground">{n.nodeType}{n.splitterRatio ? ` · ${n.splitterRatio}` : ""}</div>
                                                            </button>
                                                            <button onClick={() => void deleteGisNode(n.id)} className="text-rose-400 hover:text-rose-500 ml-2">
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* ── KMZ / FILES TAB ── */}
                                {panelTab === "files" && (
                                    <div className="space-y-3">
                                        <div className="flex gap-2">
                                            <Input
                                                placeholder="New folder…"
                                                className="flex-1 h-8 text-xs"
                                                value={newFolderName}
                                                onChange={e => setNewFolderName(e.target.value)}
                                                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); void createFolder() } }}
                                            />
                                            <Button size="icon" className="h-8 w-8" onClick={() => void createFolder()}><Plus className="h-3.5 w-3.5" /></Button>
                                        </div>
                                        {categories.map(cat => (
                                            <div key={cat.id} className={cn("border rounded-lg overflow-hidden", isDark ? "border-white/10" : "border-gray-200/60", selectedCat === cat.id && "ring-1 ring-indigo-500/50")}>
                                                <div className={cn("flex items-center justify-between p-2.5", isDark ? "bg-white/5" : "bg-gray-50")}>
                                                    <button
                                                        className="flex items-center gap-2 text-xs font-medium flex-1 text-left"
                                                        onClick={() => { setSelectedCat(cat.id); setCategories(p => p.map(c => c.id === cat.id ? { ...c, isExpanded: !c.isExpanded } : c)) }}
                                                    >
                                                        {cat.isExpanded ? <FolderOpen className="h-3.5 w-3.5 text-indigo-500" /> : <Folder className="h-3.5 w-3.5" />}
                                                        <span className="truncate">{cat.name}</span>
                                                        <span className="text-[10px] text-muted-foreground">({files.filter(f => f.catId === cat.id).length})</span>
                                                    </button>
                                                    {!cat.id.startsWith("live") && (
                                                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => { setTargetCat(cat.id); fileInputRef.current?.click() }}>
                                                            <Upload className="h-3 w-3" />
                                                        </Button>
                                                    )}
                                                </div>
                                                {cat.isExpanded && (
                                                    <div className="p-1.5 space-y-0.5">
                                                        {files.filter(f => f.catId === cat.id).map(file => (
                                                            <div
                                                                key={file.id}
                                                                className={cn("flex items-center justify-between px-2.5 py-2 rounded-md text-xs cursor-pointer group transition-colors", isDark ? "hover:bg-white/5" : "hover:bg-gray-50", !file.isVisible && "opacity-40")}
                                                                onClick={() => setFiles(p => p.map(f => f.id === file.id ? { ...f, isVisible: !f.isVisible } : f))}
                                                            >
                                                                <div className="flex items-center gap-2 min-w-0">
                                                                    {file.isVisible ? <Eye className="h-3 w-3 text-indigo-500 shrink-0" /> : <EyeOff className="h-3 w-3 shrink-0" />}
                                                                    <span className="truncate">{file.name}</span>
                                                                    <span className="text-[10px] text-muted-foreground shrink-0">{file.data.length}</span>
                                                                </div>
                                                                {!file.readOnly && (
                                                                    <button onClick={e => removeFile(e, file.id)} className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-500">
                                                                        <Trash2 className="h-3 w-3" />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        ))}
                                                        {files.filter(f => f.catId === cat.id).length === 0 && (
                                                            <p className="text-[10px] text-muted-foreground text-center py-4">Empty folder</p>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* ── SUBSCRIBERS / ONTS TAB ── */}
                                {panelTab === "subscribers" && (
                                    <div className="space-y-3">
                                        <div className="relative">
                                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                            <Input className="pl-8 h-8 text-xs" placeholder="Search customer ONT…" value={subscriberSearch} onChange={e => setSubscriberSearch(e.target.value)} />
                                        </div>

                                        {selectedCustomerId && (
                                            <div className={cn("flex items-center justify-between p-2.5 rounded-lg border", isDark ? "bg-pink-500/10 border-pink-500/20" : "bg-pink-50 border-pink-200/40")}>
                                                <div className="min-w-0">
                                                    <p className="text-[10px] font-semibold text-pink-500 uppercase tracking-wider">Active Upstream Trace</p>
                                                    <p className="text-xs font-medium truncate">{selectedCustomerId}</p>
                                                </div>
                                                <button onClick={() => { setSelectedCustomerId(null); setSelectedCustomerCard(null) }} className="text-pink-500 hover:text-pink-600">
                                                    <X className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        )}

                                        <div className="space-y-0.5">
                                            {gisInventory.autoDevices
                                                .filter((d) => d.nodeType === "ONT")
                                                .filter((d) => {
                                                    const q = subscriberSearch.toLowerCase()
                                                    if (!q) return true
                                                    return (
                                                        String(d.name || "").toLowerCase().includes(q) ||
                                                        String(d.customerUniqueId || "").toLowerCase().includes(q) ||
                                                        String(d.details?.phoneNumber || "").includes(q) ||
                                                        String(d.details?.serialNumber || "").toLowerCase().includes(q)
                                                    )
                                                })
                                                .map((dev: any) => {
                                                    const isSelected = selectedCustomerId === dev.customerUniqueId
                                                    const disp = displayCoordByDeviceId.get(dev.id) || [dev.latitude, dev.longitude]
                                                    const isOnline = ["online", "active"].includes(String(dev.status).toLowerCase())
                                                    return (
                                                        <button
                                                            key={dev.id}
                                                            onClick={() => {
                                                                mapInstanceRef.current?.closePopup?.()
                                                                setSelectedCustomerId(dev.customerUniqueId)
                                                                setSelectedCustomerCard({ ...dev, coords: disp })
                                                                setFocusPosition(disp)
                                                                setMapZoom(18)
                                                                if (is3DView) {
                                                                    setFocus3DTarget({
                                                                        lat: disp[0],
                                                                        lng: disp[1],
                                                                        item: { ...dev, coords: disp },
                                                                        hierarchy: computeCustomerHierarchy({ ...dev, coords: disp }),
                                                                        nonce: Date.now(),
                                                                    })
                                                                }
                                                            }}
                                                            className={cn(
                                                                "w-full flex items-center justify-between p-2.5 rounded-lg text-left text-xs transition-colors",
                                                                isSelected ? (isDark ? "bg-pink-500/10" : "bg-pink-50") : (isDark ? "hover:bg-white/5" : "hover:bg-gray-50")
                                                            )}
                                                        >
                                                            <div className="min-w-0">
                                                                <p className="font-medium truncate">{dev.name}</p>
                                                                <p className="text-[10px] text-muted-foreground font-mono truncate">
                                                                    {dev.splitterName ? `${dev.splitterName}${dev.splitterPort ? ` · P${dev.splitterPort}` : ""}` : dev.customerUniqueId}
                                                                </p>
                                                            </div>
                                                            <div className="flex items-center gap-1.5 shrink-0">
                                                                <span className={cn("w-2 h-2 rounded-full", isOnline ? "bg-emerald-500" : "bg-rose-500")} />
                                                                <Target className="h-3 w-3 text-muted-foreground" />
                                                            </div>
                                                        </button>
                                                    )
                                                })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Panel toggle */}
                    <button
                        onClick={() => setPanelOpen(p => !p)}
                        className={cn(
                            "self-center -mr-3 w-6 h-10 flex items-center justify-center rounded-r-lg border border-l-0 shadow-md backdrop-blur-xl transition-colors",
                            isDark ? "bg-gray-900/85 border-white/10 hover:bg-gray-800" : "bg-white/95 border-gray-200/60 hover:bg-gray-100"
                        )}
                    >
                        {panelOpen ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                    </button>
                </div>

            {/* Zoom controls (2D Mode, bottom-right) */}
            {!is3DView && (
                <div className="absolute bottom-6 right-4 z-[1001] flex flex-col gap-0.5">
                    {[
                        { icon: "+", action: () => setMapZoom(z => Math.min(z + 1, 19)) },
                        { icon: "−", action: () => setMapZoom(z => Math.max(z - 1, 3)) },
                    ].map((btn, i) => (
                        <button
                            key={i}
                            onClick={btn.action}
                            className={cn(
                                "w-8 h-8 flex items-center justify-center text-sm font-medium rounded-lg border shadow-lg backdrop-blur-xl transition-colors",
                                isDark ? "bg-gray-900/85 border-white/10 hover:bg-gray-800" : "bg-white/95 border-gray-200/60 hover:bg-gray-100",
                                i === 0 && "rounded-b-none",
                                i === 1 && "rounded-t-none border-t-0"
                            )}
                        >
                            {btn.icon}
                        </button>
                    ))}
                </div>
            )}

            {/* Floating GIS Draft Forms (Add Device / Draw Route / Measure) */}
            {draftPlace && !is3DView && (
                <div className={cn(
                    "absolute top-16 right-4 z-[1002] w-72 rounded-xl border p-3.5 shadow-2xl backdrop-blur-xl space-y-2.5",
                    isDark ? "bg-gray-900/95 border-white/15" : "bg-white/95 border-gray-200"
                )}>
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Add GIS Device / Place</span>
                        <button onClick={() => setDraftPlace(null)} className="text-muted-foreground hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
                    </div>
                    <div className="text-[10px] font-mono text-muted-foreground">
                        Lat: {draftPlace.lat.toFixed(6)} · Lng: {draftPlace.lng.toFixed(6)}
                    </div>
                    <Input className="h-8 text-xs" placeholder="Device / Box Name (e.g. FDB-12)" value={draftPlace.name} onChange={e => setDraftPlace({ ...draftPlace, name: e.target.value })} />
                    <select
                        className="w-full h-8 rounded-md border bg-background px-2 text-xs"
                        value={draftPlace.nodeType}
                        onChange={e => setDraftPlace({ ...draftPlace, nodeType: e.target.value })}
                    >
                        {["SPLITTER", "COUPLER", "FDB", "MDB", "ODF", "JOINT_BOX", "MANHOLE", "POLE", "TOWER", "OLT", "ONT"].map(t => (
                            <option key={t} value={t}>{t}</option>
                        ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                        <Input className="h-8 text-xs" placeholder="Ratio (1:8)" value={draftPlace.splitterRatio} onChange={e => setDraftPlace({ ...draftPlace, splitterRatio: e.target.value })} />
                        <Input className="h-8 text-xs" placeholder="Ports (8)" value={draftPlace.portCount} onChange={e => setDraftPlace({ ...draftPlace, portCount: e.target.value })} />
                    </div>
                    <Input className="h-8 text-xs" placeholder="Address / Landmark (optional)" value={draftPlace.address} onChange={e => setDraftPlace({ ...draftPlace, address: e.target.value })} />
                    <div className="flex gap-1.5">
                        <Button size="sm" variant="outline" className="flex-1 h-8 text-xs gap-1" disabled={savingGis} onClick={() => void saveDraftPlace(false)}>
                            <Save className="h-3.5 w-3.5" /> Save
                        </Button>
                        <Button size="sm" className="flex-1 h-8 text-xs gap-1" disabled={savingGis} onClick={() => void saveDraftPlace(true)}>
                            <RouteIcon className="h-3.5 w-3.5" /> Save &amp; Draw
                        </Button>
                    </div>
                </div>
            )}

            {gisMode === "route" && !is3DView && (
                <div className={cn(
                    "absolute top-16 right-4 z-[1002] w-72 rounded-xl border p-3.5 shadow-2xl backdrop-blur-xl space-y-2.5",
                    isDark ? "bg-gray-900/95 border-white/15" : "bg-white/95 border-gray-200"
                )}>
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Define Fiber Route</span>
                        <button onClick={() => { setGisMode("select"); setDraftRoutePts([]); setDraftRouteOrigin(null) }} className="text-muted-foreground hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
                    </div>
                    {draftRouteOrigin && (
                        <Badge variant="secondary" className="text-[10px] w-full justify-start truncate">
                            Connected From: {draftRouteOrigin}
                        </Badge>
                    )}
                    <div className="text-[11px] text-muted-foreground">
                        Click devices (to snap) or map ({draftRoutePts.length} pts ·{" "}
                        <strong className="text-foreground">
                            {calcPathMeters(draftRoutePts) >= 1000
                                ? `${(calcPathMeters(draftRoutePts) / 1000).toFixed(2)} km`
                                : `${calcPathMeters(draftRoutePts)} m`}
                        </strong>)
                    </div>
                    <Input className="h-8 text-xs" placeholder="Route Name (e.g. Trunk-A 24F)" value={draftRouteMeta.name} onChange={e => setDraftRouteMeta({ ...draftRouteMeta, name: e.target.value })} />
                    <div className="grid grid-cols-3 gap-1.5">
                        <select className="h-8 rounded-md border bg-background px-1.5 text-[11px]" value={draftRouteMeta.cableType} onChange={e => setDraftRouteMeta({ ...draftRouteMeta, cableType: e.target.value })}>
                            {["TRUNK", "DISTRIBUTION", "FEEDER", "DROP"].map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <select className="h-8 rounded-md border bg-background px-1.5 text-[11px]" value={draftRouteMeta.coreCount} onChange={e => setDraftRouteMeta({ ...draftRouteMeta, coreCount: e.target.value })}>
                            {["2", "4", "6", "12", "24", "48", "96", "144"].map(c => <option key={c} value={c}>{c}F</option>)}
                        </select>
                        <select className="h-8 rounded-md border bg-background px-1.5 text-[11px]" value={draftRouteMeta.installType} onChange={e => setDraftRouteMeta({ ...draftRouteMeta, installType: e.target.value })}>
                            {["Aerial", "Underground", "Duct"].map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                        <Input className="h-8 text-xs" placeholder="Used Cores" value={draftRouteMeta.usedCores} onChange={e => setDraftRouteMeta({ ...draftRouteMeta, usedCores: e.target.value })} />
                        <Input className="h-8 text-xs" placeholder="OLT Port (0/1/3)" value={draftRouteMeta.oltPort} onChange={e => setDraftRouteMeta({ ...draftRouteMeta, oltPort: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                            <span>Select Core Color (TIA-598)</span>
                            <span>Est. Loss: {((calcPathMeters(draftRoutePts) / 1000) * 0.35 + 0.2).toFixed(2)} dB</span>
                        </div>
                        <div className="grid grid-cols-12 gap-0.5">
                            {TIA_598_COLORS.map(c => (
                                <button
                                    key={c.core}
                                    type="button"
                                    title={`Core ${c.core}: ${c.name}`}
                                    onClick={() => setDraftRouteMeta({ ...draftRouteMeta, color: c.hex })}
                                    className={cn("h-4 rounded-sm border", draftRouteMeta.color === c.hex ? "ring-2 ring-foreground scale-110" : "border-black/20")}
                                    style={{ backgroundColor: c.hex }}
                                />
                            ))}
                        </div>
                    </div>
                    <div className="flex gap-1.5">
                        <Button size="sm" variant="outline" className="h-8 text-[11px] flex-1 gap-1 px-2" disabled={draftRoutePts.length === 0} onClick={() => setDraftRoutePts(p => p.slice(0, -1))}>
                            <Undo2 className="h-3 w-3" /> Undo
                        </Button>
                        <Button size="sm" variant="outline" className="h-8 text-[11px] flex-1 gap-1 px-2" disabled={draftRoutePts.length < 2} onClick={() => void snapDraftRouteToRoad()} title="Snap route vertices along actual OSM roads">
                            <RouteIcon className="h-3 w-3 text-emerald-500" /> Snap Road
                        </Button>
                        <Button size="sm" className="h-8 text-[11px] flex-1 gap-1 px-2" disabled={savingGis || draftRoutePts.length < 2} onClick={() => void saveDraftRoute()}>
                            <Save className="h-3 w-3" /> Save
                        </Button>
                    </div>
                </div>
            )}

            {gisMode === "measure" && !is3DView && (
                <div className={cn(
                    "absolute top-16 right-4 z-[1002] w-80 max-w-[90vw] rounded-xl border p-3.5 shadow-2xl backdrop-blur-xl space-y-2.5",
                    isDark ? "bg-gray-900/95 border-white/15" : "bg-white/95 border-gray-200"
                )}>
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold flex items-center gap-1.5">
                            <Ruler className="h-3.5 w-3.5 text-amber-500" />
                            {measureCompleted ? "Detailed Route Measurement" : "Distance & Optical Loss Ruler"}
                        </span>
                        <button onClick={() => { setGisMode("select"); setMeasurePts([]); setMeasureCompleted(false) }} className="text-muted-foreground hover:text-foreground">
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                        {measureCompleted
                            ? `Completed ${measurePts.length}-point path measurement. Click map to start a new span.`
                            : `Click points on map or devices (${measurePts.length} marked), then click Complete or right-click.`}
                    </p>
                    <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/30 p-2.5 text-xs">
                        <div>
                            <div className="text-[10px] text-muted-foreground">Total Path Distance</div>
                            <div className="font-mono font-bold text-foreground">
                                {detailedMeasurement.totalMeters >= 1000
                                    ? `${(detailedMeasurement.totalMeters / 1000).toFixed(3)} km`
                                    : `${detailedMeasurement.totalMeters} m`}
                            </div>
                        </div>
                        <div>
                            <div className="text-[10px] text-muted-foreground">Straight-Line / +10% Reel</div>
                            <div className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                                {detailedMeasurement.straightLineMeters}m / {detailedMeasurement.recommendedCableMeters}m
                            </div>
                        </div>
                        <div>
                            <div className="text-[10px] text-muted-foreground">Loss 1310 / 1490 nm</div>
                            <div className="font-mono font-bold text-amber-600 dark:text-amber-400">
                                {detailedMeasurement.loss1310Db} / {detailedMeasurement.loss1490Db} dB
                            </div>
                        </div>
                        <div>
                            <div className="text-[10px] text-muted-foreground">Loss 1550 nm</div>
                            <div className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                {detailedMeasurement.loss1550Db} dB
                            </div>
                        </div>
                    </div>

                    {detailedMeasurement.segments.length > 0 && (
                        <div className="rounded-lg border bg-muted/20 p-2 space-y-1 max-h-28 overflow-y-auto text-[11px]">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                Segment Breakdown ({detailedMeasurement.segments.length})
                            </div>
                            {detailedMeasurement.segments.map((seg) => (
                                <div key={seg.index} className="flex items-center justify-between font-mono text-[10.5px]">
                                    <span className="text-muted-foreground">Point {seg.index} → Point {seg.index + 1}</span>
                                    <span className="font-semibold">{seg.meters >= 1000 ? `${(seg.meters / 1000).toFixed(2)} km` : `${seg.meters} m`}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                        {!measureCompleted ? (
                            <Button
                                size="sm"
                                className="h-7 text-[11px] flex-1 gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                                disabled={measurePts.length < 2}
                                onClick={() => setMeasureCompleted(true)}
                            >
                                <CheckCircle2 className="h-3 w-3" /> Complete
                            </Button>
                        ) : (
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px] flex-1 gap-1"
                                onClick={() => {
                                    setDraftRoutePts([...measurePts])
                                    setDraftRouteMeta((prev) => ({ ...prev, name: `Measured Route (${detailedMeasurement.totalMeters}m)` }))
                                    setMeasurePts([])
                                    setMeasureCompleted(false)
                                    setGisMode("route")
                                }}
                            >
                                <RouteIcon className="h-3 w-3 text-indigo-500" /> Save as Route
                            </Button>
                        )}
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] px-2 gap-1"
                            disabled={measurePts.length < 2}
                            onClick={() => void snapMeasurementToRoad()}
                            title="Snap measurement along actual road"
                        >
                            <RouteIcon className="h-3 w-3 text-emerald-500" /> Road
                        </Button>
                        <Button size="sm" variant="outline" className="h-7 text-[11px] px-2" disabled={measurePts.length === 0} onClick={() => { setMeasureCompleted(false); setMeasurePts(p => p.slice(0, -1)) }}>
                            Undo
                        </Button>
                        <Button size="sm" variant="outline" className="h-7 text-[11px] px-2" disabled={measurePts.length === 0} onClick={() => { setMeasureCompleted(false); setMeasurePts([]) }}>
                            Clear
                        </Button>
                    </div>
                </div>
            )}

            {/* Hidden upload input */}
            <input type="file" ref={fileInputRef} className="hidden" accept=".kml,.kmz,.qgs,.dxf" onChange={handleUpload} />

            {/* Custom GIS Cursors (replaces Leaflet palm hand during draw/place/measure!) & Dark Tile Filter */}
            <style jsx global>{`
                @keyframes pulse {
                    0%, 100% { transform: scale(1); }
                    50% { transform: scale(1.12); }
                }
                .fiber-map-dark-tiles .leaflet-tile-pane {
                    filter: invert(100%) hue-rotate(180deg) brightness(95%) contrast(90%);
                }
                .fiber-cursor-draw .leaflet-container,
                .fiber-cursor-draw .leaflet-grab,
                .fiber-cursor-draw .leaflet-interactive {
                    cursor: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23ec4899' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'><path d='M12 20h9'/><path d='M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z'/></svg>") 2 22, crosshair !important;
                }
                .fiber-cursor-place .leaflet-container,
                .fiber-cursor-place .leaflet-grab {
                    cursor: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%234f46e5' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'><path d='M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z'/><circle cx='12' cy='10' r='3'/></svg>") 12 22, crosshair !important;
                }
                .fiber-cursor-measure .leaflet-container,
                .fiber-cursor-measure .leaflet-grab,
                .fiber-cursor-measure .leaflet-interactive {
                    cursor: crosshair !important;
                }
            `}</style>
        </div>
    )
}
