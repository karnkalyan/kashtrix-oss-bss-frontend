"use client"

import { useState, useEffect, use, useCallback } from "react"
import { useTheme } from "next-themes"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import {
  Activity, Wifi, RefreshCw, ChevronLeft, ChevronRight, Search, ArrowLeft,
  Router, Power, CheckCircle, AlertTriangle, ShieldAlert, Cloud, Lock, Settings, MoreVertical, Cpu,
  LayoutDashboard, Globe, Network, Cable, Users, UploadCloud, ListChecks, Terminal, Database, SlidersHorizontal
} from "lucide-react"

// Import full workable TR-069 configuration tab components
import { TR069DeviceWifi } from "@/components/tr069/device-wifi"
import { WifiClientTopology } from "@/components/tr069/wifi-client-topology"
import { TR069DeviceWanConnections } from "@/components/tr069/device-wan-connections"
import { TR069DeviceLanInfo } from "@/components/tr069/device-lan"
import { TR069DeviceNeighbors } from "@/components/tr069/device-neighbors"
import { TR069DeviceDiagnostics } from "@/components/tr069/device-diagnostics"
import { TR069DeviceDetails } from "@/components/tr069/device-details"
import { TR069DeviceFirmware } from "@/components/tr069/device-firmware"
import { TR069DeviceParameters } from "@/components/tr069/device-parameters"
import { TR069DeviceSpeedTest } from "@/components/tr069/device-speed-test"
import { OntProxyLaunchButton, OntProxyPanel } from "@/components/tr069/ont-proxy-panel"
import { CardContainer } from "@/components/ui/card-container"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"

import { apiRequest } from "@/lib/api"
import { toast } from "react-hot-toast"

interface PageProps {
  params: Promise<{ id: string }>
}

type Device = {
  id: number
  device: string
  ipAddress: string
  username: string
  status: string
  signal: string
  lastContact: string
  uptime: string
  ProductClass: string
  Manufacturer: string
  SerialNumber: string
  OUI: string
}

export default function TR069DevicePage({ params }: PageProps) {
  const { resolvedTheme } = useTheme()
  const { formatDateTime } = useCalendarSystem()
  const isDarkMode = resolvedTheme === "dark"
  const router = useRouter()
  const resolvedParams = use(params)
  const id = String(resolvedParams?.id ?? "")

  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null)
  const [deviceInfo, setDeviceInfo] = useState<any | null>(null)
  const [oltOntFallback, setOltOntFallback] = useState<any | null>(null)
  const [acsMissing, setAcsMissing] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)

  // Workspace tabs list with dedicated icons
  const tabs = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "wan", label: "WAN Connections", icon: Globe },
    { key: "wifi", label: "WiFi Config", icon: Wifi },
    { key: "wifi-map", label: "WiFi Map", icon: Network },
    { key: "lan", label: "LAN / Ethernet", icon: Cable },
    { key: "connected", label: "Connected Devices", icon: Users },
    { key: "firmware", label: "Firmware Engine", icon: UploadCloud },
    { key: "operations", label: "TR-069 Operations", icon: ListChecks },
    { key: "diagnostics", label: "Diagnostics Hub", icon: Terminal },
    { key: "parameters", label: "All Parameters", icon: Database },
    { key: "config", label: "ACS Configuration", icon: Settings }
  ]

  const [activeTab, setActiveTab] = useState("overview")

  const fetchDeviceData = useCallback(async (refresh = false) => {
    try {
      setIsLoading(true)
      const normId = decodeURIComponent(id).trim()
      const upperId = normId.toUpperCase()
      const hexToAscii = (val: string) => {
        const compact = val.replace(/[:\-.\s]/g, "")
        if (/^[0-9A-F]{16}$/.test(compact)) {
          let out = ""
          for (let i = 0; i < 8; i += 2) {
            const code = parseInt(compact.slice(i, i + 2), 16)
            if (code >= 32 && code <= 126) out += String.fromCharCode(code)
            else return null
          }
          return out + compact.slice(8)
        }
        return null
      }
      const asciiToHex = (val: string) => {
        const compact = val.replace(/[:\-.\s]/g, "")
        if (/^[A-Z0-9]{4}[0-9A-F]{8}$/.test(compact)) {
          let hex = ""
          for (let i = 0; i < 4; i += 1) hex += compact.charCodeAt(i).toString(16).padStart(2, "0").toUpperCase()
          return hex + compact.slice(4)
        }
        return null
      }
      const candidateSerials = Array.from(
        new Set([normId, upperId, hexToAscii(upperId), asciiToHex(upperId)].filter(Boolean) as string[])
      )

      const [devicesRes, infoRes, ontRes] = await Promise.all([
        apiRequest<{ success: boolean; devices?: Device[] }>("/tr069-devices?limit=1000", { suppressToast: true }).catch(() => null),
        apiRequest<{ success: boolean; data?: any }>(
          `/services/genieacs/devices/${encodeURIComponent(normId)}/deviceinfo${refresh ? "?refresh=true" : ""}`,
          { suppressToast: true }
        ).catch(() => null),
        apiRequest<{ success: boolean; data?: any[] }>(
          `/network-operations/onts?search=${encodeURIComponent(normId)}&limit=5`,
          { suppressToast: true }
        ).catch(() => null),
      ])

      const ontMatch = Array.isArray(ontRes?.data)
        ? ontRes.data.find((o: any) =>
            candidateSerials.some(
              (s) =>
                String(o.serialNumber || "").toUpperCase() === s ||
                String(o.asciiSerial || "").toUpperCase() === s
            )
          ) || ontRes.data[0] || null
        : null
      setOltOntFallback(ontMatch)

      if (infoRes && infoRes.success && infoRes.data) {
        setDeviceInfo(infoRes.data)
        setAcsMissing(false)
      } else {
        setAcsMissing(true)
      }

      const realInfo = infoRes?.data?.deviceInfo
      const match =
        devicesRes?.success && Array.isArray(devicesRes.devices)
          ? devicesRes.devices.find((d) =>
              candidateSerials.includes(String(d.SerialNumber || "").toUpperCase())
            )
          : null

      if (match) {
        setSelectedDevice({
          ...match,
          ipAddress: realInfo?.ipAddress || match.ipAddress || ontMatch?.ipAddress || "N/A",
          uptime: infoRes?.data?.uptime || match.uptime || ontMatch?.uptime || "N/A",
          lastContact: infoRes?.data?.lastContact || match.lastContact || ontMatch?.lastSync || "N/A",
        })
      } else {
        setSelectedDevice({
          id: ontMatch?.id || 0,
          device: `CPE-${normId.slice(-8).toUpperCase()}`,
          ipAddress: realInfo?.ipAddress || ontMatch?.ipAddress || "N/A",
          username: realInfo?.connectionRequestUsername || ontMatch?.customer?.username || "N/A",
          status: infoRes?.data?.status?.toLowerCase() || ontMatch?.status?.toLowerCase() || "offline",
          signal: ontMatch?.rxPower != null ? `${Number(ontMatch.rxPower).toFixed(2)} dBm` : "N/A",
          lastContact: infoRes?.data?.lastContact || ontMatch?.lastSync || "N/A",
          uptime: infoRes?.data?.uptime || ontMatch?.uptime || "N/A",
          ProductClass: infoRes?.data?.productClass || ontMatch?.model || "ONT",
          Manufacturer: infoRes?.data?.manufacturer || ontMatch?.vendor || (upperId.startsWith("ALCL") ? "Nokia / Alcatel-Lucent" : "CPE"),
          SerialNumber: ontMatch?.asciiSerial || normId,
          OUI: infoRes?.data?.oui || upperId.slice(0, 6),
        })
      }
    } catch (e) {
      console.error("Error fetching device details:", e)
      setSelectedDevice({
        id: 0,
        device: `CPE-${id.slice(-8).toUpperCase()}`,
        ipAddress: "N/A",
        username: "N/A",
        status: "offline",
        signal: "N/A",
        lastContact: "N/A",
        uptime: "N/A",
        ProductClass: "ONT",
        Manufacturer: "CPE",
        SerialNumber: id,
        OUI: "N/A",
      })
    } finally {
      setIsLoading(false)
    }
  }, [id])

  useEffect(() => {
    void fetchDeviceData()
  }, [fetchDeviceData])

  const rebootDevice = async () => {
    try {
      toast.loading("Sending reboot command...", { id: "reboot" })
      const res = await apiRequest<any>(`/services/genieacs/devices/${id}/reboot`, { method: "POST" }).catch(() => ({ success: false }))
      if (res.success) {
        toast.success("Reboot command sent successfully", { id: "reboot" })
      } else {
        toast.error("ACS did not accept the reboot request", { id: "reboot" })
      }
    } catch {
      toast.error("Failed to send reboot command", { id: "reboot" })
    }
  }

  const refreshDevice = async () => {
    try {
      setIsRefreshing(true)
      toast.loading("Refreshing all supported CPE parameters over CWMP...", { id: "refresh" })
      const res = await apiRequest<any>(
        `/services/genieacs/devices/${encodeURIComponent(id)}/parameters?refresh=true&page=1&limit=25`,
        { suppressToast: true }
      ).catch(() => ({ success: false }))
      if (res.success) {
        await fetchDeviceData(false)
        toast.success("Basic info, WAN, LAN, WiFi, clients, and parameter views refreshed", { id: "refresh" })
      } else {
        toast.error("ACS could not refresh the device parameter roots", { id: "refresh" })
      }
    } catch {
      toast.error("Failed to refresh device cache", { id: "refresh" })
    } finally {
      setIsRefreshing(false)
    }
  }

  if (isLoading || !selectedDevice) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center h-96">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
          <p className="mt-4 text-xs font-bold text-muted-foreground uppercase tracking-widest">Resolving CPE parameters...</p>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 pb-8">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">ACS Device Details</h1>
            <p className="text-xs text-muted-foreground mt-1">
              Comprehensive overview and real-time status of TR-069 device ({selectedDevice.SerialNumber})
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => router.push("/tr069")} className="border-indigo-500/20 hover:bg-indigo-500/10 text-xs font-bold h-9 rounded-xl shadow-sm">
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to Device List
          </Button>
        </div>

        {/* OLT Optical & ACS Status Banner when CPE has not yet checked into GenieACS CWMP */}
        {(acsMissing || oltOntFallback) && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
              <div>
                <div className="font-semibold text-foreground">
                  {acsMissing
                    ? "CPE is not currently reporting over TR-069 CWMP — displaying live OLT optical & inventory record."
                    : "Matched with OLT GPON Optical Inventory"}
                </div>
                {oltOntFallback && (
                  <div className="text-muted-foreground font-mono text-[11px] mt-0.5">
                    OLT: {oltOntFallback.olt?.name || "—"} ({oltOntFallback.fsp || oltOntFallback.servicePort || "—"}) ·
                    RX: {oltOntFallback.rxPower != null ? `${Number(oltOntFallback.rxPower).toFixed(2)} dBm` : "—"} ·
                    TX: {oltOntFallback.txPower != null ? `${Number(oltOntFallback.txPower).toFixed(2)} dBm` : "—"}
                    {oltOntFallback.customer?.name ? ` · Customer: ${oltOntFallback.customer.name}` : ""}
                  </div>
                )}
              </div>
            </div>
            {oltOntFallback?.customer?.id && (
              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => router.push(`/customers/${oltOntFallback.customer.id}`)}>
                Open Customer Profile
              </Button>
            )}
          </div>
        )}

        {/* Top Banner (Device Info Header block) */}
        <div className="rounded-2xl border bg-card p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border-slate-100/80 dark:border-slate-800/80">
          <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
            <div className="flex flex-wrap items-center gap-6 flex-1">
              <div className="h-12 w-12 bg-indigo-500/10 border border-indigo-500/25 rounded-2xl flex items-center justify-center flex-shrink-0">
                <Router className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-lg font-extrabold text-slate-800 dark:text-slate-100">{selectedDevice.SerialNumber}</span>
                  <Badge className={`${selectedDevice.status?.toLowerCase() === "online" ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" : "bg-slate-500/10 text-slate-500 border-slate-500/20"} border text-[9px] font-bold uppercase rounded-full px-2`}>
                    {selectedDevice.status || "Unknown"}
                  </Badge>
                </div>
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Device ID</span>
              </div>

              <div className="h-8 w-px bg-border hidden md:block" />

              <div className="space-y-1">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{deviceInfo?.deviceInfo?.manufacturer || selectedDevice.Manufacturer} {deviceInfo?.deviceInfo?.modelName || selectedDevice.ProductClass}</div>
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">Model</span>
              </div>

              <div className="h-8 w-px bg-border hidden md:block" />

              <div className="space-y-1">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{deviceInfo?.deviceInfo?.ipAddress || selectedDevice.ipAddress}</div>
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">IP Address</span>
              </div>

              <div className="h-8 w-px bg-border hidden md:block" />

              <div className="space-y-1">
                <div className="text-xs font-bold font-mono text-slate-800 dark:text-slate-200">{deviceInfo?.deviceInfo?.macAddress || deviceInfo?.deviceInfo?.parameters?.["MACAddress"] || "N/A"}</div>
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">MAC Address</span>
              </div>

              <div className="h-8 w-px bg-border hidden md:block" />

              <div className="space-y-1">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{deviceInfo?.uptime || selectedDevice.uptime}</div>
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">Uptime</span>
              </div>

              <div className="h-8 w-px bg-border hidden md:block" />

              <div className="space-y-1">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {deviceInfo?.lastContact && deviceInfo.lastContact !== "N/A"
                    ? formatDateTime(deviceInfo.lastContact)
                    : "N/A"}
                </div>
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">Last Contact</span>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full xl:w-auto justify-end border-t xl:border-t-0 pt-4 xl:pt-0">
              <OntProxyLaunchButton nodeId="tr069" ontId={selectedDevice.SerialNumber} />
              <Button variant="outline" size="sm" onClick={rebootDevice} className="border-indigo-500/20 hover:bg-indigo-500/10 text-xs font-bold h-9 rounded-xl">
                <Power className="h-4 w-4 mr-1.5 text-indigo-500" /> Reboot
              </Button>
              <Button variant="outline" size="sm" onClick={refreshDevice} disabled={isRefreshing} className="border-indigo-500/20 hover:bg-indigo-500/10 text-xs font-bold h-9 rounded-xl">
                <RefreshCw className={`h-4 w-4 mr-1.5 text-indigo-500 ${isRefreshing ? "animate-spin" : ""}`} /> Refresh All
              </Button>
              <Button variant="outline" size="icon" className="h-9 w-9 rounded-xl border-indigo-500/20 hover:bg-indigo-500/10 text-muted-foreground">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Metrics Row (5 Cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="flex items-center gap-4 p-4 rounded-2xl border bg-card shadow-[0_8px_30px_rgb(0,0,0,0.04)] border-slate-100/80 dark:border-slate-800/80 hover:shadow-md transition-all duration-300">
            <div className="h-10 w-10 rounded-full bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center flex-shrink-0">
              <Wifi className="h-5 w-5 text-emerald-500" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Connection Status</span>
              <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-0.5">{selectedDevice.status || "Unknown"}</div>
              <span className="text-[9px] text-muted-foreground font-semibold">{selectedDevice.lastContact && selectedDevice.lastContact !== "N/A" ? `Last inform ${formatDateTime(selectedDevice.lastContact)}` : "No Inform timestamp"}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 p-4 rounded-2xl border bg-card shadow-[0_8px_30px_rgb(0,0,0,0.04)] border-slate-100/80 dark:border-slate-800/80 hover:shadow-md transition-all duration-300">
            <div className="h-10 w-10 rounded-full bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center flex-shrink-0">
              <Activity className="h-5 w-5 text-indigo-500" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">TR-069 Status</span>
              <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-0.5">{selectedDevice.lastContact && selectedDevice.lastContact !== "N/A" ? "Reporting" : "Unavailable"}</div>
              <span className="text-[9px] text-muted-foreground font-semibold">Based on latest ACS Inform</span>
            </div>
          </div>

          <div className="flex items-center gap-4 p-4 rounded-2xl border bg-card shadow-[0_8px_30px_rgb(0,0,0,0.04)] border-slate-100/80 dark:border-slate-800/80 hover:shadow-md transition-all duration-300">
            <div className="h-10 w-10 rounded-full bg-amber-500/10 border border-amber-500/25 flex items-center justify-center flex-shrink-0">
              <Router className="h-5 w-5 text-amber-500" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Hardware Version</span>
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100 mt-0.5">{deviceInfo?.deviceInfo?.hardwareVersion || "N/A"}</div>
              <span className="text-[9px] text-muted-foreground font-semibold">OUI: {selectedDevice?.OUI || "N/A"}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 p-4 rounded-2xl border bg-card shadow-[0_8px_30px_rgb(0,0,0,0.04)] border-slate-100/80 dark:border-slate-800/80 hover:shadow-md transition-all duration-300">
            <div className="h-10 w-10 rounded-full bg-purple-500/10 border border-purple-500/25 flex items-center justify-center flex-shrink-0">
              <Cpu className="h-5 w-5 text-purple-500" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Firmware Version</span>
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100 mt-0.5">{deviceInfo?.deviceInfo?.softwareVersion || deviceInfo?.deviceInfo?.firmwareVersion || "N/A"}</div>
              <span className="text-[9px] text-muted-foreground font-semibold">Spec: {deviceInfo?.deviceInfo?.specVersion || "TR-069"}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 p-4 rounded-2xl border bg-card shadow-sm hover:shadow-md transition-all duration-300">
            <div className="h-10 w-10 rounded-full bg-rose-500/10 border border-rose-500/25 flex items-center justify-center flex-shrink-0">
              <ShieldAlert className="h-5 w-5 text-rose-500" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Alarms</span>
              <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-0.5">0 Active</div>
              <span className="text-[9px] text-muted-foreground font-semibold">No active fault</span>
            </div>
          </div>
        </div>

        {/* Top Horizontal Tab Menu */}
        <div className="rounded-xl border bg-card p-1.5 shadow-sm">
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-thin" role="tablist">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-state={isActive ? "active" : "inactive"}
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Full-Width Active Tab Workspace (Each tab has its own distinct view) */}
        <div className="w-full min-w-0 space-y-6">
          {activeTab === "overview" && (
            <TR069DeviceDetails deviceId={id} deviceInfo={deviceInfo} />
          )}
          {activeTab === "wan" && <TR069DeviceWanConnections deviceId={id} />}
          {activeTab === "wifi" && <TR069DeviceWifi deviceId={id} />}
          {activeTab === "wifi-map" && <WifiClientTopology deviceId={id} />}
          {activeTab === "lan" && <TR069DeviceLanInfo deviceId={id} />}
          {activeTab === "connected" && <TR069DeviceNeighbors deviceId={id} />}
          {activeTab === "firmware" && <TR069DeviceFirmware deviceId={id} />}
          {activeTab === "operations" && (
            <div className="space-y-6">
              <CardContainer
                title="TR-069 Remote CWMP Operations"
                description="Trigger real-time CWMP provisioning actions directly on this CPE"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    type="button"
                    onClick={refreshDevice}
                    disabled={isRefreshing}
                    className="flex flex-col items-start gap-2 rounded-xl border bg-card p-4 text-left hover:border-indigo-500/50 hover:bg-indigo-500/5 transition-all"
                  >
                    <div className="h-9 w-9 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                      <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
                    </div>
                    <div className="font-semibold text-sm">Summon / Refresh All</div>
                    <div className="text-xs text-muted-foreground">Pull latest DeviceInfo, WAN, LAN, WiFi &amp; Optical parameters</div>
                  </button>

                  <button
                    type="button"
                    onClick={rebootDevice}
                    className="flex flex-col items-start gap-2 rounded-xl border bg-card p-4 text-left hover:border-amber-500/50 hover:bg-amber-500/5 transition-all"
                  >
                    <div className="h-9 w-9 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                      <Power className="h-4 w-4" />
                    </div>
                    <div className="font-semibold text-sm">Reboot CPE</div>
                    <div className="text-xs text-muted-foreground">Send CWMP Reboot RPC and wait for reconnect</div>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Factory reset CPE ${selectedDevice.SerialNumber}? This wipes local router settings.`)) return
                      try {
                        toast.loading("Sending factory reset command...", { id: "freset" })
                        const res = await apiRequest<any>(`/services/genieacs/devices/${encodeURIComponent(id)}/factory-reset`, { method: "POST" }).catch(() => ({ success: false }))
                        if (res?.success) toast.success("Factory reset queued on ACS", { id: "freset" })
                        else toast.error(res?.message || "ACS rejected factory reset", { id: "freset" })
                      } catch {
                        toast.error("Factory reset request failed", { id: "freset" })
                      }
                    }}
                    className="flex flex-col items-start gap-2 rounded-xl border bg-card p-4 text-left hover:border-rose-500/50 hover:bg-rose-500/5 transition-all"
                  >
                    <div className="h-9 w-9 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                    <div className="font-semibold text-sm">Factory Reset</div>
                    <div className="text-xs text-muted-foreground">Restore CPE to factory defaults via CWMP</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("parameters")}
                    className="flex flex-col items-start gap-2 rounded-xl border bg-card p-4 text-left hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all"
                  >
                    <div className="h-9 w-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                      <Database className="h-4 w-4" />
                    </div>
                    <div className="font-semibold text-sm">Parameter Editor</div>
                    <div className="text-xs text-muted-foreground">Inspect &amp; write raw TR-098 / TR-181 values</div>
                  </button>
                </div>
              </CardContainer>

              <TR069DeviceSpeedTest deviceId={id} />
            </div>
          )}
          {activeTab === "diagnostics" && <TR069DeviceDiagnostics deviceId={id} />}
          {activeTab === "parameters" && <TR069DeviceParameters deviceId={id} />}
          {activeTab === "config" && (
            <div className="space-y-6">
              <CardContainer
                title="ACS Management Server & CWMP Configuration"
                description="Live TR-069 Inform, Connection Request, and ACS registration metadata for this CPE"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                  <div className="rounded-xl border bg-muted/20 p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Connection Request URL</div>
                    <div className="font-mono font-semibold break-all">{deviceInfo?.deviceInfo?.connectionRequestUrl || `http://${selectedDevice.ipAddress}:7547`}</div>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Connection Request User</div>
                    <div className="font-mono font-semibold">{deviceInfo?.deviceInfo?.connectionRequestUsername || selectedDevice.username || "N/A"}</div>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Periodic Inform Interval</div>
                    <div className="font-mono font-semibold">{deviceInfo?.deviceInfo?.periodicInformInterval ? `${deviceInfo.deviceInfo.periodicInformInterval}s` : "Default (300s)"}</div>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Manufacturer / OUI</div>
                    <div className="font-mono font-semibold">{deviceInfo?.deviceInfo?.manufacturer || selectedDevice.Manufacturer} ({selectedDevice.OUI})</div>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Product Class &amp; Spec</div>
                    <div className="font-mono font-semibold">{deviceInfo?.deviceInfo?.modelName || selectedDevice.ProductClass} · {deviceInfo?.deviceInfo?.specVersion || "TR-098/TR-181"}</div>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Provisioning Code</div>
                    <div className="font-mono font-semibold">{deviceInfo?.deviceInfo?.provisioningCode || "—"}</div>
                  </div>
                </div>
              </CardContainer>

              <OntProxyPanel nodeId="tr069" ontId={id} />
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
