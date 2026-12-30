"use client"

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { apiRequest } from "@/lib/api"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "react-hot-toast"
import {
  Activity,
  AlertTriangle,
  ArrowRightLeft,
  Cable,
  HardDrive,
  LayoutGrid,
  Link2,
  Loader2,
  Maximize2,
  Plus,
  Radio,
  RefreshCw,
  Router,
  Save,
  Search,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react"

interface TopologyDevice {
  key: string
  id: number
  source: "managed-device" | "olt"
  name: string
  host: string
  deviceType: string
  vendor: string
  model: string
  status: "online" | "offline" | "maintenance"
  lastSeenAt?: string | null
  totalPorts?: number
  usedPorts?: number
  totalSubscribers?: number
  activeSubscribers?: number
  defaultPorts?: string[]
}

interface TopologyLink {
  id: string
  fromDeviceKey: string
  fromPort: string
  toDeviceKey: string
  toPort: string
  label?: string
  linkType: string
  capacityMbps: number
  createdAt?: string
}

interface LivePortStat {
  name: string
  status: "up" | "down" | "unknown"
  speed?: string
  rxBps: number
  txBps: number
}

interface AnimatedNocTopologyProps {
  compact?: boolean
  showCharts?: boolean
}

function formatBps(bps: number): string {
  const n = Number(bps || 0)
  if (!Number.isFinite(n) || n <= 0) return "0 bps"
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} Gbps`
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)} Mbps`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)} kbps`
  return `${Math.round(n)} bps`
}

function parseInterfaceList(payload: any): LivePortStat[] {
  const raw =
    Array.isArray(payload) ? payload
    : Array.isArray(payload?.data?.interfaces) ? payload.data.interfaces
    : Array.isArray(payload?.interfaces) ? payload.interfaces
    : Array.isArray(payload?.data?.rows) ? payload.data.rows
    : Array.isArray(payload?.data) ? payload.data
    : []

  return raw
    .map((item: any) => {
      const name = String(item.name || item.ifName || item.interface || item.port || "").trim()
      if (!name) return null
      const rawSt = String(item.operStatus || item.status || item.state || (item.running === true ? "up" : item.running === false ? "down" : "")).toLowerCase()
      const status: "up" | "down" | "unknown" =
        rawSt === "up" || rawSt === "online" || rawSt === "running" || rawSt === "connected" || rawSt === "1"
          ? "up"
          : rawSt === "down" || rawSt === "offline" || rawSt === "disabled" || rawSt === "2"
            ? "down"
            : "unknown"
      const rxBps = Number(item.rxBps ?? item.rxRateBps ?? item.rxBitsPerSecond ?? item.rx_bps ?? item.rxRate ?? 0) || 0
      const txBps = Number(item.txBps ?? item.txRateBps ?? item.txBitsPerSecond ?? item.tx_bps ?? item.txRate ?? 0) || 0
      return {
        name,
        status,
        speed: item.speed || item.speedLabel || item.ifSpeed || undefined,
        rxBps,
        txBps,
      } satisfies LivePortStat
    })
    .filter(Boolean) as LivePortStat[]
}

function computeAutoPositions(devices: TopologyDevice[], links: TopologyLink[]): Record<string, { x: number; y: number }> {
  const connectedKeys = new Set<string>()
  links.forEach((l) => {
    connectedKeys.add(l.fromDeviceKey)
    connectedKeys.add(l.toDeviceKey)
  })
  const activeDevices = devices.filter((d) => connectedKeys.has(d.key))
  const count = activeDevices.length
  const out: Record<string, { x: number; y: number }> = {}
  if (count === 0) return out

  const cx = 540
  const cy = 285
  if (count === 1) {
    out[activeDevices[0].key] = { x: cx, y: cy }
    return out
  }
  if (count === 2) {
    out[activeDevices[0].key] = { x: 280, y: cy }
    out[activeDevices[1].key] = { x: 800, y: cy }
    return out
  }

  // Place routers/switches closer to center/top and OLTs around a spacious ellipse
  const rx = Math.min(410, 175 + count * 30)
  const ry = Math.min(205, 115 + count * 14)
  activeDevices.forEach((dev, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / count
    out[dev.key] = {
      x: Math.round(cx + rx * Math.cos(angle)),
      y: Math.round(cy + ry * Math.sin(angle)),
    }
  })
  return out
}

export function AnimatedNocTopology({ compact = false }: AnimatedNocTopologyProps) {
  const { formatDateTime } = useCalendarSystem()
  const svgRef = useRef<SVGSVGElement | null>(null)

  const [loading, setLoading] = useState(true)
  const [pollingSnmp, setPollingSnmp] = useState(false)
  const [devices, setDevices] = useState<TopologyDevice[]>([])
  const [links, setLinks] = useState<TopologyLink[]>([])
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({})
  const [positionsDirty, setPositionsDirty] = useState(false)
  const [liveInterfacesByKey, setLiveInterfacesByKey] = useState<Record<string, LivePortStat[]>>({})
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  // UI selection & controls
  const [selectedDeviceKey, setSelectedDeviceKey] = useState<string | null>(null)
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<"status" | "load">("status")
  const [search, setSearch] = useState("")
  const [zoom, setZoom] = useState(1)
  const [draggingKey, setDraggingKey] = useState<string | null>(null)

  // Add Connection Modal State
  const [addOpen, setAddOpen] = useState(false)
  const [savingLink, setSavingLink] = useState(false)
  const [fromDeviceKey, setFromDeviceKey] = useState("")
  const [fromPort, setFromPort] = useState("")
  const [toDeviceKey, setToDeviceKey] = useState("")
  const [toPort, setToPort] = useState("")
  const [linkLabel, setLinkLabel] = useState("")
  const [linkType, setLinkType] = useState("10G_SFP_FIBER")
  const [capacityMbps, setCapacityMbps] = useState("1000")
  const [loadingFromPorts, setLoadingFromPorts] = useState(false)
  const [loadingToPorts, setLoadingToPorts] = useState(false)

  const deviceByKey = useMemo(() => new Map(devices.map((d) => [d.key, d])), [devices])

  // Fetch real live SNMP/SSH interfaces for a specific device
  const fetchInterfacesForDevice = useCallback(async (dev: TopologyDevice): Promise<LivePortStat[]> => {
    if (dev.source === "managed-device") {
      try {
        const res = await apiRequest<any>(`/managed-devices/${dev.id}/modules/interfaces`, { suppressToast: true })
        const parsed = parseInterfaceList(res)
        if (parsed.length > 0) {
          setLiveInterfacesByKey((prev) => ({ ...prev, [dev.key]: parsed }))
          return parsed
        }
      } catch {
        // ignore offline/unreachable device gracefully
      }
      return []
    }
    // OLT: synthesize ports from service boards or fetch /olt/:id/ports
    try {
      const res = await apiRequest<any>(`/olt/${dev.id}/ports`, { suppressToast: true })
      const parsed = parseInterfaceList(res)
      if (parsed.length > 0) {
        setLiveInterfacesByKey((prev) => ({ ...prev, [dev.key]: parsed }))
        return parsed
      }
    } catch {
      // fallback to defaultPorts
    }
    const fallback: LivePortStat[] = (dev.defaultPorts || []).map((name) => ({
      name,
      status: dev.status === "online" ? "up" : "down",
      rxBps: 0,
      txBps: 0,
    }))
    setLiveInterfacesByKey((prev) => ({ ...prev, [dev.key]: fallback }))
    return fallback
  }, [])

  // Poll SNMP telemetry for all devices participating in user-defined links
  const pollConnectedDevicesTelemetry = useCallback(
    async (allDevices: TopologyDevice[], activeLinks: TopologyLink[]) => {
      const keys = new Set<string>()
      activeLinks.forEach((l) => {
        keys.add(l.fromDeviceKey)
        keys.add(l.toDeviceKey)
      })
      if (keys.size === 0) return
      setPollingSnmp(true)
      try {
        const targets = allDevices.filter((d) => keys.has(d.key))
        await Promise.allSettled(targets.map((d) => fetchInterfacesForDevice(d)))
        setLastUpdated(new Date())
      } finally {
        setPollingSnmp(false)
      }
    },
    [fetchInterfacesForDevice]
  )

  const loadTopology = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest<{
        success: boolean
        data: {
          devices: TopologyDevice[]
          links: TopologyLink[]
          positions: Record<string, { x: number; y: number }>
        }
      }>("/network-operations/topology", { suppressToast: true })
      if (res?.success && res.data) {
        const devs = Array.isArray(res.data.devices) ? res.data.devices : []
        const lnks = Array.isArray(res.data.links) ? res.data.links : []
        const savedPos = res.data.positions && typeof res.data.positions === "object" ? res.data.positions : {}
        const autoPos = computeAutoPositions(devs, lnks)
        const mergedPos: Record<string, { x: number; y: number }> = {}
        for (const k of Object.keys(autoPos)) {
          mergedPos[k] = savedPos[k] || autoPos[k]
        }
        setDevices(devs)
        setLinks(lnks)
        setPositions(mergedPos)
        setPositionsDirty(false)
        setLastUpdated(new Date())
        void pollConnectedDevicesTelemetry(devs, lnks)
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load NOC topology")
    } finally {
      setLoading(false)
    }
  }, [pollConnectedDevicesTelemetry])

  useEffect(() => {
    void loadTopology()
  }, [loadTopology])

  // Refresh live SNMP port traffic every 20s for connected devices
  useEffect(() => {
    if (links.length === 0 || devices.length === 0) return
    const timer = setInterval(() => {
      void pollConnectedDevicesTelemetry(devices, links)
    }, 20000)
    return () => clearInterval(timer)
  }, [devices, links, pollConnectedDevicesTelemetry])

  // Load port dropdowns automatically when selecting From / To device in modal
  useEffect(() => {
    if (!addOpen || !fromDeviceKey) return
    const dev = deviceByKey.get(fromDeviceKey)
    if (!dev) return
    setLoadingFromPorts(true)
    void fetchInterfacesForDevice(dev).finally(() => setLoadingFromPorts(false))
  }, [addOpen, fromDeviceKey, deviceByKey, fetchInterfacesForDevice])

  useEffect(() => {
    if (!addOpen || !toDeviceKey) return
    const dev = deviceByKey.get(toDeviceKey)
    if (!dev) return
    setLoadingToPorts(true)
    void fetchInterfacesForDevice(dev).finally(() => setLoadingToPorts(false))
  }, [addOpen, toDeviceKey, deviceByKey, fetchInterfacesForDevice])

  // Compute connected nodes & enriched live link metrics from REAL SNMP data
  const connectedDevices = useMemo(() => {
    const keys = new Set<string>()
    links.forEach((l) => {
      keys.add(l.fromDeviceKey)
      keys.add(l.toDeviceKey)
    })
    return devices.filter((d) => keys.has(d.key))
  }, [devices, links])

  const enrichedLinks = useMemo(() => {
    return links.map((link) => {
      const fromDev = deviceByKey.get(link.fromDeviceKey)
      const toDev = deviceByKey.get(link.toDeviceKey)
      const fromIfaces = liveInterfacesByKey[link.fromDeviceKey] || []
      const toIfaces = liveInterfacesByKey[link.toDeviceKey] || []
      const fromPortObj = fromIfaces.find((p) => p.name.toLowerCase() === link.fromPort.toLowerCase()) || null
      const toPortObj = toIfaces.find((p) => p.name.toLowerCase() === link.toPort.toLowerCase()) || null

      const devicesOnline = fromDev?.status === "online" && toDev?.status === "online"
      const portExplicitlyDown = fromPortObj?.status === "down" || toPortObj?.status === "down"
      const isUp = devicesOnline && !portExplicitlyDown

      const rxBps = Math.max(fromPortObj?.rxBps || 0, toPortObj?.txBps || 0)
      const txBps = Math.max(fromPortObj?.txBps || 0, toPortObj?.rxBps || 0)
      const peakBps = Math.max(rxBps, txBps)
      const capBps = Math.max(10e6, (Number(link.capacityMbps) || 1000) * 1e6)
      const loadPct = isUp && peakBps > 0 ? Math.min(100, Math.round((peakBps / capBps) * 100)) : 0

      return {
        ...link,
        fromDev,
        toDev,
        fromPortObj,
        toPortObj,
        isUp,
        rxBps,
        txBps,
        loadPct,
      }
    })
  }, [links, deviceByKey, liveInterfacesByKey])

  const selectedDevice = selectedDeviceKey ? deviceByKey.get(selectedDeviceKey) || null : null
  const selectedLink = selectedLinkId ? enrichedLinks.find((l) => l.id === selectedLinkId) || null : null

  const openAddConnectionModal = (presetFromKey?: string) => {
    setFromDeviceKey(presetFromKey || devices[0]?.key || "")
    setFromPort("")
    setToDeviceKey(devices.find((d) => d.key !== (presetFromKey || devices[0]?.key))?.key || "")
    setToPort("")
    setLinkLabel("")
    setLinkType("10G_SFP_FIBER")
    setCapacityMbps("1000")
    setAddOpen(true)
  }

  const handleCreateLink = async () => {
    if (!fromDeviceKey || !toDeviceKey) {
      return toast.error("Select both Source Device and Target Device")
    }
    if (fromDeviceKey === toDeviceKey && fromPort.trim() === toPort.trim()) {
      return toast.error("Cannot connect a device port to itself")
    }
    setSavingLink(true)
    try {
      const res = await apiRequest<{ success: boolean; data: TopologyLink }>("/network-operations/topology/links", {
        method: "POST",
        body: JSON.stringify({
          fromDeviceKey,
          fromPort: fromPort.trim() || "uplink",
          toDeviceKey,
          toPort: toPort.trim() || "uplink",
          label: linkLabel.trim(),
          linkType,
          capacityMbps: Number(capacityMbps) || 1000,
        }),
      })
      if (res?.data) {
        toast.success("Device connectivity link created")
        setAddOpen(false)
        await loadTopology()
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to create connection")
    } finally {
      setSavingLink(false)
    }
  }

  const handleDeleteLink = async (linkId: string) => {
    try {
      await apiRequest(`/network-operations/topology/links/${encodeURIComponent(linkId)}`, { method: "DELETE" })
      setSelectedLinkId(null)
      toast.success("Connection removed")
      await loadTopology()
    } catch (err: any) {
      toast.error(err?.message || "Failed to remove connection")
    }
  }

  const handleSaveLayout = async () => {
    try {
      await apiRequest("/network-operations/topology/positions", {
        method: "PUT",
        body: JSON.stringify({ positions }),
      })
      setPositionsDirty(false)
      toast.success("Topology layout saved")
    } catch (err: any) {
      toast.error(err?.message || "Failed to save layout")
    }
  }

  const handleAutoArrange = () => {
    const arranged = computeAutoPositions(devices, links)
    setPositions(arranged)
    setPositionsDirty(true)
    toast.success("Nodes auto-arranged — click Save Layout to persist")
  }

  // SVG node dragging
  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingKey || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 1080
    const y = ((e.clientY - rect.top) / rect.height) * 570
    setPositions((prev) => ({
      ...prev,
      [draggingKey]: {
        x: Math.max(70, Math.min(1010, Math.round(x))),
        y: Math.max(55, Math.min(510, Math.round(y))),
      },
    }))
    setPositionsDirty(true)
  }

  const fromPortsList = liveInterfacesByKey[fromDeviceKey] || (deviceByKey.get(fromDeviceKey)?.defaultPorts || []).map((name) => ({ name, status: "unknown" as const, rxBps: 0, txBps: 0 }))
  const toPortsList = liveInterfacesByKey[toDeviceKey] || (deviceByKey.get(toDeviceKey)?.defaultPorts || []).map((name) => ({ name, status: "unknown" as const, rxBps: 0, txBps: 0 }))

  const onlineLinksCount = enrichedLinks.filter((l) => l.isUp).length
  const downLinksCount = enrichedLinks.filter((l) => !l.isUp).length

  return (
    <CardContainer
      title="Interactive NOC Connectivity Topology (Live SNMP & Ports)"
      description="Create real device-to-device port connections (Router, Switch, Firewall, OLT). Animated traffic flow & port status reflect real live SNMP/interface telemetry."
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" className="h-8 text-xs gap-1.5" onClick={() => openAddConnectionModal()}>
            <Plus className="h-3.5 w-3.5" /> Add Connection
          </Button>
          <div className="relative w-48">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find device or port..."
              className="pl-8 h-8 text-xs"
            />
          </div>
          <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs">
            <Radio className="mr-1 h-3 w-3 animate-pulse" /> {onlineLinksCount} links UP
          </Badge>
          {downLinksCount > 0 && (
            <Badge variant="outline" className="border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs">
              <AlertTriangle className="mr-1 h-3 w-3" /> {downLinksCount} DOWN
            </Badge>
          )}
          <Badge variant="outline" className="text-xs">
            {connectedDevices.length} connected / {devices.length} total devices
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("status")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium ${viewMode === "status" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"}`}
            >
              Status
            </button>
            <button
              type="button"
              onClick={() => setViewMode("load")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium ${viewMode === "load" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"}`}
            >
              Traffic
            </button>
          </div>
          <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={handleAutoArrange} disabled={connectedDevices.length === 0}>
            <LayoutGrid className="h-3.5 w-3.5" /> Auto Arrange
          </Button>
          {positionsDirty && (
            <Button size="sm" className="h-8 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => void handleSaveLayout()}>
              <Save className="h-3.5 w-3.5" /> Save Layout
            </Button>
          )}
          <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.15).toFixed(2))))}>
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}>
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setZoom(1)} title="Reset Zoom">
            <Maximize2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs gap-1"
            onClick={() => void pollConnectedDevicesTelemetry(devices, links)}
            disabled={pollingSnmp || loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${pollingSnmp || loading ? "animate-spin" : ""}`} />
            Poll SNMP
          </Button>
        </div>
      </div>

      {/* Interactive SVG Topology Canvas */}
      <div
        className={`relative w-full overflow-auto rounded-xl border bg-gradient-to-b from-slate-50/90 to-slate-100/60 dark:from-slate-950/90 dark:to-slate-900/70 ${compact ? "h-[460px]" : "h-[590px]"}`}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-35 dark:opacity-20"
          style={{
            backgroundImage: "radial-gradient(circle, currentColor 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        {loading ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" /> Loading NOC topology &amp; SNMP interfaces…
          </div>
        ) : enrichedLinks.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center p-8 max-w-md mx-auto space-y-3">
            <div className="h-14 w-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Link2 className="h-7 w-7" />
            </div>
            <h4 className="font-bold text-base">No Device Connections Defined Yet</h4>
            <p className="text-xs text-muted-foreground">
              Define real physical links between your Core Router, Switches, Firewalls, and OLTs by selecting exact interfaces/ports. Once connected, live SNMP port status &amp; animated traffic flow will automatically appear here.
            </p>
            <Button onClick={() => openAddConnectionModal()} className="gap-1.5">
              <Plus className="h-4 w-4" /> Create First Device Connection
            </Button>
          </div>
        ) : (
          <svg
            ref={svgRef}
            viewBox="0 0 1080 570"
            className="w-full h-full min-w-[880px] select-none"
            style={{ transform: `scale(${zoom})`, transformOrigin: "center" }}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={() => setDraggingKey(null)}
            onPointerLeave={() => setDraggingKey(null)}
          >
            <defs>
              <filter id="linkGlowUp" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Real User-Defined Links with Live SNMP Port Metrics & Animated Packet Flow */}
            {enrichedLinks.map((link, idx) => {
              const pA = positions[link.fromDeviceKey] || { x: 240, y: 260 }
              const pB = positions[link.toDeviceKey] || { x: 820, y: 260 }
              const dx = pB.x - pA.x
              const dy = pB.y - pA.y
              const dist = Math.max(1, Math.hypot(dx, dy))
              // Slight curve offset if multiple links connect the same pair of devices
              const samePairIdx = enrichedLinks
                .slice(0, idx)
                .filter(
                  (o) =>
                    (o.fromDeviceKey === link.fromDeviceKey && o.toDeviceKey === link.toDeviceKey) ||
                    (o.fromDeviceKey === link.toDeviceKey && o.toDeviceKey === link.fromDeviceKey)
                ).length
              const curveOffset = samePairIdx === 0 ? 0 : (samePairIdx % 2 === 1 ? 1 : -1) * Math.ceil(samePairIdx / 2) * 44
              const cx = (pA.x + pB.x) / 2 + (-dy / dist) * curveOffset
              const cy = (pA.y + pB.y) / 2 + (dx / dist) * curveOffset
              const pathD = `M ${pA.x} ${pA.y} Q ${cx} ${cy}, ${pB.x} ${pB.y}`
              const reversePathD = `M ${pB.x} ${pB.y} Q ${cx} ${cy}, ${pA.x} ${pA.y}`

              const isSelected = selectedLinkId === link.id
              const strokeColor = !link.isUp
                ? "#ef4444"
                : viewMode === "load" && link.loadPct >= 75
                  ? "#f59e0b"
                  : "#10b981"
              const hasTraffic = link.rxBps > 0 || link.txBps > 0
              const animDur = hasTraffic ? Math.max(0.9, 3.0 - Math.min(2.0, link.loadPct / 35)) : 2.8
              const midX = 0.25 * pA.x + 0.5 * cx + 0.25 * pB.x
              const midY = 0.25 * pA.y + 0.5 * cy + 0.25 * pB.y

              const pillText = !link.isUp
                ? "PORT DOWN"
                : viewMode === "load" && hasTraffic
                  ? `↓${formatBps(link.rxBps)} · ↑${formatBps(link.txBps)}`
                  : hasTraffic
                    ? `${formatBps(Math.max(link.rxBps, link.txBps))} (${link.loadPct}%)`
                    : `${link.fromPort} ↔ ${link.toPort}`
              const pillW = Math.min(210, Math.max(92, pillText.length * 6.4 + 18))

              return (
                <g
                  key={link.id}
                  onClick={() => {
                    setSelectedLinkId(link.id)
                    setSelectedDeviceKey(null)
                  }}
                  className="cursor-pointer"
                >
                  {/* Invisible fat hit-area for easy clicking */}
                  <path d={pathD} fill="none" stroke="transparent" strokeWidth="18" />
                  <path
                    d={pathD}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isSelected ? 4.5 : link.isUp ? 3 : 2.2}
                    strokeOpacity={link.isUp ? 0.85 : 0.7}
                    strokeDasharray={link.isUp ? undefined : "7 5"}
                  />

                  {/* Animated Bidirectional Live Data Packets when UP */}
                  {link.isUp && (
                    <>
                      <circle r="4.5" fill={strokeColor} filter="url(#linkGlowUp)">
                        <animateMotion dur={`${animDur.toFixed(2)}s`} repeatCount="indefinite" path={pathD} />
                      </circle>
                      <circle r="3.5" fill="#38bdf8">
                        <animateMotion dur={`${(animDur * 1.15).toFixed(2)}s`} repeatCount="indefinite" path={reversePathD} />
                      </circle>
                    </>
                  )}

                  {/* Port & Live Traffic Pill */}
                  <g transform={`translate(${midX}, ${midY})`}>
                    <rect
                      x={-pillW / 2}
                      y="-12"
                      width={pillW}
                      height="22"
                      rx="11"
                      fill={link.isUp ? "#0f172a" : "#991b1b"}
                      fillOpacity="0.92"
                      stroke={isSelected ? "#f472b6" : strokeColor}
                      strokeWidth={isSelected ? 2 : 1.2}
                    />
                    <text
                      x="0"
                      y="3"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {pillText}
                    </text>
                  </g>
                </g>
              )
            })}

            {/* Draggable Connected Device Nodes */}
            {connectedDevices.map((dev) => {
              const pos = positions[dev.key] || { x: 540, y: 285 }
              const q = search.trim().toLowerCase()
              const matches = !q || dev.name.toLowerCase().includes(q) || dev.host.toLowerCase().includes(q)
              const isSelected = selectedDeviceKey === dev.key
              const isOnline = dev.status === "online"
              const fill = dev.source === "olt" ? (isOnline ? "#4f46e5" : "#dc2626") : isOnline ? "#16a34a" : "#dc2626"
              const badge = dev.source === "olt" ? "OLT" : String(dev.deviceType || "DEV").slice(0, 4).toUpperCase()
              const upIfaces = (liveInterfacesByKey[dev.key] || []).filter((p) => p.status === "up").length
              const totalIfaces = (liveInterfacesByKey[dev.key] || []).length

              return (
                <g
                  key={dev.key}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    setDraggingKey(dev.key)
                  }}
                  onClick={(e) => {
                    e.stopPropagation()
                    setSelectedDeviceKey(dev.key)
                    setSelectedLinkId(null)
                    void fetchInterfacesForDevice(dev)
                  }}
                  className="cursor-grab active:cursor-grabbing"
                  style={{ opacity: matches ? 1 : 0.25 }}
                >
                  <circle
                    r={isSelected ? 34 : 30}
                    fill="none"
                    stroke={fill}
                    strokeWidth={isSelected ? 3 : 2}
                    strokeOpacity="0.45"
                  >
                    <animate attributeName="r" values="27;35;27" dur={isOnline ? "2.6s" : "1.3s"} repeatCount="indefinite" />
                    <animate attributeName="stroke-opacity" values="0.6;0.1;0.6" dur={isOnline ? "2.6s" : "1.3s"} repeatCount="indefinite" />
                  </circle>
                  <circle r="24" fill={fill} stroke="#ffffff" strokeWidth="3" />
                  <text x="0" y="4" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800" fontFamily="Inter, system-ui, sans-serif">
                    {badge}
                  </text>

                  {/* Clean Readable Pill Label underneath (no overlap!) */}
                  <g transform="translate(0, 38)">
                    <rect x="-78" y="-11" width="156" height="32" rx="8" fill="rgba(15,23,42,0.86)" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
                    <text x="0" y="2" textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="700">
                      {dev.name.length > 22 ? `${dev.name.slice(0, 20)}…` : dev.name}
                    </text>
                    <text x="0" y="15" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="ui-monospace, monospace">
                      {dev.host}{totalIfaces > 0 ? ` · ${upIfaces}/${totalIfaces} up` : ""}
                    </text>
                  </g>
                </g>
              )
            })}
          </svg>
        )}

        {/* Legend Overlay */}
        <div className="absolute bottom-3 left-3 rounded-lg border bg-background/95 backdrop-blur px-3 py-2 text-[11px] shadow-md space-y-1">
          <div className="font-semibold text-xs">Real-Time SNMP Topology</div>
          <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Active Link (live RX/TX flow)</div>
          <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Link / Port DOWN</div>
          <div className="text-[10px] text-muted-foreground">Drag nodes to arrange · Click link or node for live SNMP ports</div>
          {lastUpdated && <div className="text-[10px] text-muted-foreground border-t pt-1">Polled: {formatDateTime(lastUpdated)}</div>}
        </div>

        {/* Link Inspector Drawer */}
        {selectedLink && (
          <div className="absolute top-3 right-3 w-80 rounded-xl border bg-background/95 backdrop-blur p-4 shadow-2xl space-y-3 z-20">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Badge variant={selectedLink.isUp ? "default" : "destructive"} className="text-[10px] mb-1">
                  {selectedLink.isUp ? "LINK UP · LIVE" : "LINK DOWN"}
                </Badge>
                <h4 className="font-bold text-sm">{selectedLink.label || `${selectedLink.fromDev?.name || "?"} ↔ ${selectedLink.toDev?.name || "?"}`}</h4>
                <p className="text-[11px] text-muted-foreground">{selectedLink.linkType.replace(/_/g, " ")} · {selectedLink.capacityMbps} Mbps</p>
              </div>
              <button onClick={() => setSelectedLinkId(null)} className="text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-lg border bg-muted/30 p-2.5 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-muted-foreground">From Port</span>
                <span className="font-mono font-semibold">{selectedLink.fromDev?.name} ({selectedLink.fromPort})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">To Port</span>
                <span className="font-mono font-semibold">{selectedLink.toDev?.name} ({selectedLink.toPort})</span>
              </div>
              <div className="flex justify-between border-t pt-1.5">
                <span className="text-muted-foreground">Live RX Rate</span>
                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{formatBps(selectedLink.rxBps)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Live TX Rate</span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{formatBps(selectedLink.txBps)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Utilization</span>
                <span className="font-mono font-semibold">{selectedLink.loadPct}%</span>
              </div>
            </div>
            <Button size="sm" variant="destructive" className="w-full h-8 text-xs gap-1.5" onClick={() => void handleDeleteLink(selectedLink.id)}>
              <Trash2 className="h-3.5 w-3.5" /> Remove Connection
            </Button>
          </div>
        )}

        {/* Device & Live SNMP Interfaces Drawer */}
        {selectedDevice && (
          <div className="absolute top-3 right-3 w-80 rounded-xl border bg-background/95 backdrop-blur p-4 shadow-2xl space-y-3 z-20">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Badge variant="outline" className="text-[10px] uppercase mb-1">{selectedDevice.deviceType}</Badge>
                <h4 className="font-bold text-sm">{selectedDevice.name}</h4>
                <p className="font-mono text-xs text-muted-foreground">{selectedDevice.host}</p>
              </div>
              <button onClick={() => setSelectedDeviceKey(null)} className="text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Live SNMP Interfaces List */}
            <div className="rounded-lg border bg-muted/20 p-2 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Live Interfaces ({(liveInterfacesByKey[selectedDevice.key] || []).length})
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1 text-[11px]">
                {(liveInterfacesByKey[selectedDevice.key] || []).length > 0 ? (
                  (liveInterfacesByKey[selectedDevice.key] || []).slice(0, 20).map((p) => (
                    <div key={p.name} className="flex items-center justify-between gap-2 px-1.5 py-1 rounded bg-background/80">
                      <span className="font-mono font-semibold truncate">{p.name}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {(p.rxBps > 0 || p.txBps > 0) && (
                          <span className="font-mono text-[10px] text-muted-foreground">
                            ↓{formatBps(p.rxBps)}
                          </span>
                        )}
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${p.status === "up" ? "bg-emerald-500/15 text-emerald-600" : p.status === "down" ? "bg-rose-500/15 text-rose-500" : "bg-muted text-muted-foreground"}`}>
                          {p.status}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-muted-foreground py-2 text-center">No live SNMP interfaces returned.</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" className="w-full h-7 text-xs gap-1" onClick={() => openAddConnectionModal(selectedDevice.key)}>
                <Plus className="h-3 w-3" /> Connect To Another Device
              </Button>
              {selectedDevice.source === "managed-device" ? (
                <Link href={`/network/devices/${selectedDevice.id}`} className="flex-1">
                  <Button size="sm" variant="outline" className="w-full h-7 text-xs gap-1">
                    <Activity className="h-3 w-3" /> Graphs &amp; Ports
                  </Button>
                </Link>
              ) : (
                <Link href="/olt" className="flex-1">
                  <Button size="sm" variant="outline" className="w-full h-7 text-xs gap-1">
                    <Router className="h-3 w-3" /> Open OLT
                  </Button>
                </Link>
              )}
              <Link href="/network/config-backups" className="flex-1">
                <Button size="sm" variant="outline" className="w-full h-7 text-xs gap-1">
                  <HardDrive className="h-3 w-3" /> Backups
                </Button>
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Add Real Device-to-Device Connection Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowRightLeft className="h-5 w-5 text-primary" />
              Create Device-to-Device Connection
            </DialogTitle>
            <DialogDescription>
              Select Source &amp; Target devices and their exact physical interfaces/ports. Live SNMP status &amp; traffic will animate automatically on the topology.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Source Device (From)</Label>
                <select
                  value={fromDeviceKey}
                  onChange={(e) => { setFromDeviceKey(e.target.value); setFromPort("") }}
                  className="w-full h-9 rounded-md border bg-background px-2.5 text-xs"
                >
                  <option value="">Select source device…</option>
                  {devices.map((d) => (
                    <option key={d.key} value={d.key}>
                      [{d.source === "olt" ? "OLT" : d.deviceType.toUpperCase()}] {d.name} ({d.host})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center justify-between">
                  <span>Source Port / Interface</span>
                  {loadingFromPorts && <Loader2 className="h-3 w-3 animate-spin" />}
                </Label>
                <Input
                  list="noc-from-ports"
                  value={fromPort}
                  onChange={(e) => setFromPort(e.target.value)}
                  placeholder="e.g. sfp-sfpplus1 or GE0/0/1"
                  className="h-9 text-xs font-mono"
                />
                <datalist id="noc-from-ports">
                  {fromPortsList.map((p) => (
                    <option key={p.name} value={p.name}>{p.name} ({p.status})</option>
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Target Device (To)</Label>
                <select
                  value={toDeviceKey}
                  onChange={(e) => { setToDeviceKey(e.target.value); setToPort("") }}
                  className="w-full h-9 rounded-md border bg-background px-2.5 text-xs"
                >
                  <option value="">Select target device…</option>
                  {devices.map((d) => (
                    <option key={d.key} value={d.key}>
                      [{d.source === "olt" ? "OLT" : d.deviceType.toUpperCase()}] {d.name} ({d.host})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center justify-between">
                  <span>Target Port / Interface</span>
                  {loadingToPorts && <Loader2 className="h-3 w-3 animate-spin" />}
                </Label>
                <Input
                  list="noc-to-ports"
                  value={toPort}
                  onChange={(e) => setToPort(e.target.value)}
                  placeholder="e.g. Uplink-10G-0/1 or ether1"
                  className="h-9 text-xs font-mono"
                />
                <datalist id="noc-to-ports">
                  {toPortsList.map((p) => (
                    <option key={p.name} value={p.name}>{p.name} ({p.status})</option>
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Link Type</Label>
                <select value={linkType} onChange={(e) => setLinkType(e.target.value)} className="w-full h-9 rounded-md border bg-background px-2 text-xs">
                  <option value="10G_SFP_FIBER">10G SFP+ Fiber</option>
                  <option value="1G_FIBER_UPLINK">1G Fiber Uplink</option>
                  <option value="GPON_FEEDER">GPON Feeder</option>
                  <option value="ETHERNET_TRUNK">Ethernet Trunk</option>
                  <option value="BGP_PEERING">BGP / Transit</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Capacity (Mbps)</Label>
                <Input type="number" value={capacityMbps} onChange={(e) => setCapacityMbps(e.target.value)} className="h-9 text-xs font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Label (optional)</Label>
                <Input value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} placeholder="Core → Kalanki OLT" className="h-9 text-xs" />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleCreateLink()} disabled={savingLink} className="gap-1.5">
              {savingLink ? <Loader2 className="h-4 w-4 animate-spin" /> : <Cable className="h-4 w-4" />}
              Create Connection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </CardContainer>
  )
}
