"use client"

import { useState, useEffect, use, useCallback } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { CustomerStyleKpiCard } from "@/components/ui/customer-style-kit"
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Cable,
  ChevronRight,
  Copy,
  Database,
  Globe,
  Home,
  LayoutDashboard,
  ListChecks,
  Network,
  Power,
  RefreshCw,
  Router,
  Settings,
  Terminal,
  UploadCloud,
  User,
  Users,
  Wifi,
} from "lucide-react"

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
import { opticalPowerState } from "@/components/tr069/optical-power-indicator"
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
  macAddress?: string | null
  firmwareVersion?: string | null
  username: string
  customerId?: number | null
  customerUniqueId?: string | null
  status: string
  signal: string
  rxPower?: number | null
  oltRxPower?: number | null
  oltName?: string | null
  lastContact: string
  uptime: string
  ProductClass: string
  Manufacturer: string
  SerialNumber: string
  OUI: string
  lead?: { firstName: string; lastName: string } | null
}

function relativeTime(value?: string | null) {
  if (!value || value === "N/A") return "Never"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "N/A"
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  if (seconds < 60) return `${seconds}s ago`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  return `${Math.floor(seconds / 86400)}d ago`
}

export default function TR069DevicePage({ params }: PageProps) {
  const { formatDateTime } = useCalendarSystem()
  const router = useRouter()
  const resolvedParams = use(params)
  const id = String(resolvedParams?.id ?? "")

  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null)
  const [deviceInfo, setDeviceInfo] = useState<any | null>(null)
  const [oltOntFallback, setOltOntFallback] = useState<any | null>(null)
  const [acsMissing, setAcsMissing] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const tabs = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "wan", label: "WAN Connections", icon: Globe },
    { key: "wifi", label: "WiFi Config", icon: Wifi },
    { key: "wifi-map", label: "WiFi Map", icon: Network },
    { key: "lan", label: "LAN / Ethernet", icon: Cable },
    { key: "connected", label: "Connected Devices", icon: Users },
    { key: "firmware", label: "Firmware Engine", icon: UploadCloud },
    { key: "operations", label: "Operations", icon: ListChecks },
    { key: "diagnostics", label: "Diagnostics", icon: Terminal },
    { key: "parameters", label: "Parameters", icon: Database },
    { key: "config", label: "ACS Config", icon: Settings },
  ]

  const [activeTab, setActiveTab] = useState("overview")

  const copyValue = async (label: string, val?: string | null) => {
    if (!val || val === "N/A") return
    try {
      await navigator.clipboard.writeText(val)
      toast.success(`${label} copied`)
    } catch {
      toast.error("Copy failed")
    }
  }

  const fetchDeviceData = useCallback(
    async (refresh = false) => {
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
            for (let i = 0; i < 4; i += 1)
              hex += compact.charCodeAt(i).toString(16).padStart(2, "0").toUpperCase()
            return hex + compact.slice(4)
          }
          return null
        }
        const candidateSerials = Array.from(
          new Set([normId, upperId, hexToAscii(upperId), asciiToHex(upperId)].filter(Boolean) as string[])
        )

        const [devicesRes, infoRes, ontRes] = await Promise.all([
          // Targeted server search instead of limit=1000 so devices past index 1000 always resolve
          apiRequest<{ success: boolean; devices?: Device[] }>(
            `/tr069-devices?search=${encodeURIComponent(normId)}&limit=10&includeStats=false`,
            { suppressToast: true }
          ).catch(() => null),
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
            ) ||
            ontRes.data[0] ||
            null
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
              ) || devicesRes.devices[0] || null
            : null

        if (match) {
          setSelectedDevice({
            ...match,
            ipAddress: realInfo?.ipAddress || match.ipAddress || ontMatch?.ipAddress || "N/A",
            macAddress: realInfo?.macAddress || match.macAddress || null,
            firmwareVersion: realInfo?.softwareVersion || match.firmwareVersion || null,
            uptime: infoRes?.data?.uptime || match.uptime || ontMatch?.uptime || "N/A",
            lastContact: infoRes?.data?.lastContact || match.lastContact || ontMatch?.lastSync || "N/A",
          })
        } else {
          setSelectedDevice({
            id: ontMatch?.id || 0,
            device: `CPE-${normId.slice(-8).toUpperCase()}`,
            ipAddress: realInfo?.ipAddress || ontMatch?.ipAddress || "N/A",
            macAddress: realInfo?.macAddress || ontMatch?.macAddress || null,
            firmwareVersion: realInfo?.softwareVersion || null,
            username: realInfo?.connectionRequestUsername || ontMatch?.customer?.username || "N/A",
            customerId: ontMatch?.customer?.id || null,
            status: infoRes?.data?.status?.toLowerCase() || ontMatch?.status?.toLowerCase() || "offline",
            signal: ontMatch?.rxPower != null ? `${Number(ontMatch.rxPower).toFixed(2)} dBm` : "N/A",
            rxPower: ontMatch?.rxPower ?? null,
            lastContact: infoRes?.data?.lastContact || ontMatch?.lastSync || "N/A",
            uptime: infoRes?.data?.uptime || ontMatch?.uptime || "N/A",
            ProductClass: infoRes?.data?.productClass || ontMatch?.model || "ONT",
            Manufacturer:
              infoRes?.data?.manufacturer ||
              ontMatch?.vendor ||
              (upperId.startsWith("ALCL") ? "Nokia / Alcatel-Lucent" : "CPE"),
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
    },
    [id]
  )

  useEffect(() => {
    void fetchDeviceData()
  }, [fetchDeviceData])

  const rebootDevice = async () => {
    try {
      toast.loading("Sending reboot command...", { id: "reboot" })
      const res = await apiRequest<any>(`/services/genieacs/devices/${encodeURIComponent(id)}/reboot`, {
        method: "POST",
      }).catch(() => ({ success: false }))
      if (res.success) toast.success("Reboot command sent successfully", { id: "reboot" })
      else toast.error("ACS did not accept the reboot request", { id: "reboot" })
    } catch {
      toast.error("Failed to send reboot command", { id: "reboot" })
    }
  }

  const refreshDevice = async () => {
    try {
      setIsRefreshing(true)
      toast.loading("Refreshing CPE parameters over CWMP...", { id: "refresh" })
      const res = await apiRequest<any>(
        `/services/genieacs/devices/${encodeURIComponent(id)}/parameters?refresh=true&page=1&limit=25`,
        { suppressToast: true }
      ).catch(() => ({ success: false }))
      if (res.success) {
        await fetchDeviceData(false)
        toast.success("Basic info, WAN, LAN, WiFi, and parameter views refreshed", { id: "refresh" })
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
        <div className="flex flex-col items-center justify-center h-96 gap-3">
          <div className="h-11 w-11 animate-spin rounded-full border-2 border-violet-200 border-t-violet-600" />
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
            Loading CPE workspace...
          </p>
        </div>
      </DashboardLayout>
    )
  }

  const isOnline = String(selectedDevice.status || "").toLowerCase() === "online"
  const resolvedIp = deviceInfo?.deviceInfo?.ipAddress || selectedDevice.ipAddress || "N/A"
  const resolvedMac =
    deviceInfo?.deviceInfo?.macAddress ||
    deviceInfo?.deviceInfo?.parameters?.["MACAddress"] ||
    selectedDevice.macAddress ||
    "N/A"
  const resolvedFw =
    deviceInfo?.deviceInfo?.softwareVersion ||
    deviceInfo?.deviceInfo?.firmwareVersion ||
    selectedDevice.firmwareVersion ||
    "N/A"
  const resolvedHw = deviceInfo?.deviceInfo?.hardwareVersion || "N/A"
  const resolvedModel =
    `${deviceInfo?.deviceInfo?.manufacturer || selectedDevice.Manufacturer || ""} ${deviceInfo?.deviceInfo?.modelName || selectedDevice.ProductClass || ""}`.trim() ||
    "ONT / CPE"
  const resolvedUptime = deviceInfo?.uptime || selectedDevice.uptime || "N/A"
  const resolvedLastContact =
    deviceInfo?.lastContact && deviceInfo.lastContact !== "N/A"
      ? deviceInfo.lastContact
      : selectedDevice.lastContact !== "N/A"
        ? selectedDevice.lastContact
        : null

  const numericRx = (() => {
    const fromAcs = deviceInfo?.deviceInfo?.rxPower
    if (fromAcs != null && fromAcs !== "N/A") {
      const m = String(fromAcs).match(/-?\d+(?:\.\d+)?/)
      if (m) return Number(m[0])
    }
    if (selectedDevice.rxPower != null) return Number(selectedDevice.rxPower)
    if (oltOntFallback?.rxPower != null) return Number(oltOntFallback.rxPower)
    return null
  })()
  const rxState = opticalPowerState(numericRx)
  const rxPercent = numericRx != null ? Math.max(0, Math.min(100, Math.round(((numericRx + 35) / 25) * 100))) : 0

  const linkedCustomerId = selectedDevice.customerId || oltOntFallback?.customer?.id || null
  const linkedCustomerName = selectedDevice.lead
    ? `${selectedDevice.lead.firstName} ${selectedDevice.lead.lastName}`.trim()
    : oltOntFallback?.customer?.name || selectedDevice.customerUniqueId || null

  const fallbackDbMetrics = {
    rxPower: numericRx,
    macAddress: resolvedMac,
    ipAddress: resolvedIp,
    firmwareVersion: resolvedFw,
    hardwareVersion: resolvedHw,
    manufacturer: deviceInfo?.deviceInfo?.manufacturer || selectedDevice.Manufacturer,
    modelName: deviceInfo?.deviceInfo?.modelName || selectedDevice.ProductClass,
    oui: selectedDevice.OUI,
    serialNumber: selectedDevice.SerialNumber,
  }

  return (
    <DashboardLayout>
      <div className="space-y-5 pb-10">
        {/* Breadcrumb + Hero Profile Card (Customer Profile Style) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-[0_10px_30px_-18px_rgba(79,46,229,0.22)] dark:border-slate-800 dark:bg-slate-900/90 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <Link href="/dashboard/overview" className="inline-flex items-center gap-1 hover:text-violet-600">
              <Home className="h-3 w-3" />
            </Link>
            <ChevronRight className="h-3 w-3 opacity-60" />
            <Link href="/tr069" className="hover:text-violet-600">
              ACS Control Center
            </Link>
            <ChevronRight className="h-3 w-3 opacity-60" />
            <span className="font-mono text-violet-600 dark:text-violet-400">{selectedDevice.SerialNumber}</span>
          </div>

          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-start gap-4 min-w-0">
              <div className="relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-violet-600 text-white shadow-lg shadow-violet-600/25">
                <Router className="h-7 w-7" />
                <span
                  className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-white dark:border-slate-900 ${
                    isOnline ? "bg-emerald-500" : "bg-rose-500"
                  }`}
                />
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-mono text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
                    {selectedDevice.SerialNumber}
                  </h1>
                  <Badge
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      isOnline
                        ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${isOnline ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`} />
                    {isOnline ? "Online" : selectedDevice.status || "Offline"}
                  </Badge>
                  {resolvedFw !== "N/A" && (
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {resolvedFw.trim()}
                    </Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{resolvedModel}</span>
                  <span>•</span>
                  <span className="font-mono">OUI: {selectedDevice.OUI || "—"}</span>
                  {linkedCustomerName && (
                    <>
                      <span>•</span>
                      {linkedCustomerId ? (
                        <Link
                          href={`/customers/${linkedCustomerId}`}
                          className="inline-flex items-center gap-1 font-semibold text-violet-600 hover:underline"
                        >
                          <User className="h-3.5 w-3.5" />
                          {linkedCustomerName}
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                          <User className="h-3.5 w-3.5" />
                          {linkedCustomerName}
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button variant="outline" size="sm" onClick={() => router.push("/tr069")} className="h-9 rounded-xl text-xs font-semibold">
                <ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Back
              </Button>
              <OntProxyLaunchButton nodeId="tr069" ontId={selectedDevice.SerialNumber} />
              <Button
                variant="outline"
                size="sm"
                onClick={rebootDevice}
                className="h-9 rounded-xl border-amber-500/30 text-amber-700 hover:bg-amber-500/10 dark:text-amber-400 text-xs font-semibold"
              >
                <Power className="h-3.5 w-3.5 mr-1.5" /> Reboot
              </Button>
              <Button
                size="sm"
                onClick={refreshDevice}
                disabled={isRefreshing}
                className="h-9 rounded-xl bg-violet-600 text-white hover:bg-violet-700 text-xs font-semibold shadow-sm"
              >
                <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isRefreshing ? "animate-spin" : ""}`} />
                Refresh All
              </Button>
            </div>
          </div>

          {/* Identity Strip */}
          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3.5 dark:border-slate-800 sm:grid-cols-3 lg:grid-cols-6 text-xs">
            {[
              { label: "IPv4 Address", value: resolvedIp, mono: true, copy: true },
              { label: "MAC Address", value: resolvedMac, mono: true, copy: true },
              { label: "Hardware", value: resolvedHw, mono: false },
              { label: "Uptime", value: resolvedUptime, mono: false },
              { label: "OLT Source", value: oltOntFallback?.olt?.name || selectedDevice.oltName || "—", mono: false },
              { label: "Last Inform", value: resolvedLastContact ? formatDateTime(resolvedLastContact) : "Never", mono: false },
            ].map((item) => (
              <div key={item.label} className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {item.label}
                </div>
                <div className="mt-0.5 flex items-center gap-1 min-w-0">
                  <span className={`truncate font-semibold text-foreground ${item.mono ? "font-mono" : ""}`}>
                    {item.value}
                  </span>
                  {item.copy && item.value !== "N/A" && (
                    <button
                      type="button"
                      onClick={() => copyValue(item.label, item.value)}
                      className="text-muted-foreground hover:text-violet-600 shrink-0"
                      title={`Copy ${item.label}`}
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Context notice if CWMP live cache is unavailable */}
        {acsMissing && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <div className="font-semibold text-foreground">
                  Live CWMP session not currently responding — displaying cached ACS &amp; OLT inventory telemetry.
                </div>
                {oltOntFallback && (
                  <div className="font-mono text-[11px] text-muted-foreground mt-0.5">
                    OLT: {oltOntFallback.olt?.name || "—"} ({oltOntFallback.fsp || oltOntFallback.servicePort || "—"}) · RX:{" "}
                    {oltOntFallback.rxPower != null ? `${Number(oltOntFallback.rxPower).toFixed(2)} dBm` : "—"} · TX:{" "}
                    {oltOntFallback.txPower != null ? `${Number(oltOntFallback.txPower).toFixed(2)} dBm` : "—"}
                  </div>
                )}
              </div>
            </div>
            {linkedCustomerId && (
              <Button size="sm" variant="outline" className="h-8 rounded-xl text-xs" onClick={() => router.push(`/customers/${linkedCustomerId}`)}>
                Open Customer Profile
              </Button>
            )}
          </div>
        )}

        {/* 5 Customer-Style Animated KPI Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <CustomerStyleKpiCard
            label="Connection State"
            value={isOnline ? "Online" : "Offline"}
            sublabel={resolvedLastContact ? `Inform ${relativeTime(resolvedLastContact)}` : "No Inform"}
            tone={isOnline ? "emerald" : "rose"}
            variant="wifi"
            percent={isOnline ? 100 : 12}
          />
          <CustomerStyleKpiCard
            label="Optical RX Power"
            value={numericRx != null ? `${numericRx.toFixed(2)} dBm` : "N/A"}
            sublabel={
              rxState === "good"
                ? "Healthy optical signal"
                : rxState === "warning"
                  ? "Marginal (-25..-27 dBm)"
                  : rxState === "critical"
                    ? "Weak / Critical (<-27)"
                    : "Awaiting RX readout"
            }
            tone={rxState === "good" ? "emerald" : rxState === "warning" ? "amber" : rxState === "critical" ? "rose" : "violet"}
            variant="activity"
            percent={numericRx != null ? rxPercent : undefined}
          />
          <CustomerStyleKpiCard
            label="Device Uptime"
            value={resolvedUptime}
            sublabel={isOnline ? "Active session" : "Last recorded"}
            tone="cyan"
            variant="server"
          />
          <CustomerStyleKpiCard
            label="Firmware Build"
            value={resolvedFw !== "N/A" ? resolvedFw.trim().slice(0, 14) : "N/A"}
            sublabel={`Spec: ${deviceInfo?.deviceInfo?.specVersion || "TR-069 / CWMP"}`}
            tone="violet"
            variant="shield"
          />
          <CustomerStyleKpiCard
            label="ACS Health"
            value={resolvedLastContact ? "Synced" : "Pending"}
            sublabel={resolvedLastContact ? relativeTime(resolvedLastContact) : "Never reported"}
            tone={resolvedLastContact ? "indigo" : "amber"}
            variant="check"
          />
        </div>

        {/* Sleek Horizontal Pill Tab Bar */}
        <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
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
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? "bg-violet-600 text-white shadow-sm shadow-violet-600/20"
                      : "text-muted-foreground hover:bg-slate-100 hover:text-foreground dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Active Tab Workspace */}
        <div className="w-full min-w-0 space-y-5">
          {activeTab === "overview" && (
            <TR069DeviceDetails deviceId={id} deviceInfo={deviceInfo} fallbackDevice={fallbackDbMetrics} />
          )}
          {activeTab === "wan" && <TR069DeviceWanConnections deviceId={id} />}
          {activeTab === "wifi" && <TR069DeviceWifi deviceId={id} />}
          {activeTab === "wifi-map" && <WifiClientTopology deviceId={id} />}
          {activeTab === "lan" && <TR069DeviceLanInfo deviceId={id} />}
          {activeTab === "connected" && <TR069DeviceNeighbors deviceId={id} />}
          {activeTab === "firmware" && <TR069DeviceFirmware deviceId={id} />}
          {activeTab === "operations" && (
            <div className="space-y-5">
              <CardContainer
                title="TR-069 Remote CWMP Operations"
                description="Trigger real-time CWMP provisioning actions directly on this CPE"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    type="button"
                    onClick={refreshDevice}
                    disabled={isRefreshing}
                    className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 text-left hover:border-violet-400 hover:bg-violet-50/40 transition-all dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="h-10 w-10 rounded-xl bg-violet-500/10 text-violet-600 flex items-center justify-center">
                      <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
                    </div>
                    <div className="font-semibold text-sm">Summon / Refresh All</div>
                    <div className="text-xs text-muted-foreground">Pull latest DeviceInfo, WAN, LAN, WiFi &amp; Optical parameters</div>
                  </button>

                  <button
                    type="button"
                    onClick={rebootDevice}
                    className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 text-left hover:border-amber-400 hover:bg-amber-50/40 transition-all dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="h-10 w-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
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
                        const res = await apiRequest<any>(
                          `/services/genieacs/devices/${encodeURIComponent(id)}/factory-reset`,
                          { method: "POST" }
                        ).catch(() => ({ success: false }))
                        if (res?.success) toast.success("Factory reset queued on ACS", { id: "freset" })
                        else toast.error(res?.message || "ACS rejected factory reset", { id: "freset" })
                      } catch {
                        toast.error("Factory reset request failed", { id: "freset" })
                      }
                    }}
                    className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 text-left hover:border-rose-400 hover:bg-rose-50/40 transition-all dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                    <div className="font-semibold text-sm">Factory Reset</div>
                    <div className="text-xs text-muted-foreground">Restore CPE to factory defaults via CWMP</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("parameters")}
                    className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 text-left hover:border-emerald-400 hover:bg-emerald-50/40 transition-all dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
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
            <div className="space-y-5">
              <CardContainer
                title="ACS Management Server & CWMP Configuration"
                description="Live TR-069 Inform, Connection Request, and ACS registration metadata for this CPE"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {[
                    {
                      label: "Connection Request URL",
                      value: deviceInfo?.deviceInfo?.connectionRequestUrl || deviceInfo?.deviceInfo?.connectionRequestURL || `http://${resolvedIp}:7547`,
                    },
                    {
                      label: "Connection Request User",
                      value: deviceInfo?.deviceInfo?.connectionRequestUsername || selectedDevice.username || "N/A",
                    },
                    {
                      label: "Periodic Inform Interval",
                      value: deviceInfo?.deviceInfo?.periodicInformInterval ? `${deviceInfo.deviceInfo.periodicInformInterval}s` : "Default (300s)",
                    },
                    {
                      label: "Manufacturer / OUI",
                      value: `${deviceInfo?.deviceInfo?.manufacturer || selectedDevice.Manufacturer} (${selectedDevice.OUI})`,
                    },
                    {
                      label: "Product Class & Spec",
                      value: `${deviceInfo?.deviceInfo?.modelName || selectedDevice.ProductClass} · ${deviceInfo?.deviceInfo?.specVersion || "TR-098/TR-181"}`,
                    },
                    {
                      label: "Provisioning Code",
                      value: deviceInfo?.deviceInfo?.provisioningCode || "—",
                    },
                  ].map((field) => (
                    <div key={field.label} className="rounded-xl border border-slate-200/70 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40 p-3.5 space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{field.label}</div>
                      <div className="font-mono font-semibold break-all text-foreground">{field.value}</div>
                    </div>
                  ))}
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
