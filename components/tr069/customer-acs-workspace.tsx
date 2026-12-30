"use client"

import React, { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { apiRequest } from "@/lib/api"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"
import { toast } from "react-hot-toast"
import {
  AlertTriangle,
  Cable,
  Database,
  ExternalLink,
  Globe,
  LayoutDashboard,
  Loader2,
  Network,
  Power,
  RefreshCw,
  Router,
  Terminal,
  UploadCloud,
  Users,
  Wifi,
} from "lucide-react"
import { TR069DeviceDetails } from "@/components/tr069/device-details"
import { TR069DeviceWanConnections } from "@/components/tr069/device-wan-connections"
import { TR069DeviceWifi } from "@/components/tr069/device-wifi"
import { WifiClientTopology } from "@/components/tr069/wifi-client-topology"
import { TR069DeviceLanInfo } from "@/components/tr069/device-lan"
import { TR069DeviceNeighbors } from "@/components/tr069/device-neighbors"
import { TR069DeviceFirmware } from "@/components/tr069/device-firmware"
import { TR069DeviceDiagnostics } from "@/components/tr069/device-diagnostics"
import { TR069DeviceParameters } from "@/components/tr069/device-parameters"
import { OntProxyLaunchButton } from "@/components/tr069/ont-proxy-panel"

interface CustomerAcsWorkspaceProps {
  serialNumber: string
  onRebootRequest?: () => void
  rebooting?: boolean
}

const ACS_TABS = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "wan", label: "WAN Connections", icon: Globe },
  { key: "wifi", label: "WiFi Config", icon: Wifi },
  { key: "wifi-map", label: "WiFi Map", icon: Network },
  { key: "lan", label: "LAN / Ethernet", icon: Cable },
  { key: "connected", label: "Connected Devices", icon: Users },
  { key: "firmware", label: "Firmware", icon: UploadCloud },
  { key: "diagnostics", label: "Diagnostics", icon: Terminal },
  { key: "parameters", label: "All Parameters", icon: Database },
] as const

export function CustomerAcsWorkspace({
  serialNumber,
  onRebootRequest,
  rebooting = false,
}: CustomerAcsWorkspaceProps) {
  const { formatDateTime } = useCalendarSystem()
  const [activeTab, setActiveTab] = useState<string>("overview")
  const [deviceInfo, setDeviceInfo] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [notFoundInAcs, setNotFoundInAcs] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const fetchInfo = useCallback(async (forceRefresh = false) => {
    const cleanSn = String(serialNumber || "").trim()
    if (!cleanSn) {
      setDeviceInfo(null)
      setNotFoundInAcs(true)
      setLoading(false)
      return
    }
    setLoading(true)
    setNotFoundInAcs(false)
    try {
      const res = await apiRequest<{ success: boolean; data?: any }>(
        `/services/genieacs/devices/${encodeURIComponent(cleanSn)}/deviceinfo${forceRefresh ? "?refresh=true" : ""}`,
        { suppressToast: true }
      )
      if (res?.success && res.data) {
        setDeviceInfo(res.data)
        setNotFoundInAcs(false)
      } else {
        setDeviceInfo(null)
        setNotFoundInAcs(true)
      }
    } catch {
      setDeviceInfo(null)
      setNotFoundInAcs(true)
    } finally {
      setLoading(false)
    }
  }, [serialNumber])

  // Reset stale state immediately whenever serialNumber changes (fixes cross-customer/cross-device wrong ACS info!)
  useEffect(() => {
    setDeviceInfo(null)
    setNotFoundInAcs(false)
    setActiveTab("overview")
    void fetchInfo(false)
  }, [serialNumber, fetchInfo])

  const handleRefreshAll = async () => {
    setRefreshing(true)
    try {
      await apiRequest<any>(
        `/services/genieacs/devices/${encodeURIComponent(serialNumber)}/parameters?refresh=true&page=1&limit=25`,
        { suppressToast: true }
      ).catch(() => null)
      await fetchInfo(true)
      toast.success("ACS parameters refreshed")
    } finally {
      setRefreshing(false)
    }
  }

  const info = deviceInfo?.deviceInfo || {}
  const resolvedSerial = deviceInfo?.serialNumber || info.serialNumber || serialNumber
  const status = loading
    ? "Loading"
    : notFoundInAcs
      ? "Not in ACS"
      : String(deviceInfo?.status || "Offline")
  const isOnline = status.toLowerCase() === "online"
  const resolvedIp =
    deviceInfo?.ipAddress ||
    info.ipAddress ||
    deviceInfo?.wanConnections?.[0]?.externalIPAddress ||
    deviceInfo?.wanConnections?.[0]?.ipAddress ||
    "N/A"
  const resolvedModel =
    [info.manufacturer || deviceInfo?.manufacturer, info.modelName || deviceInfo?.productClass]
      .filter((v) => v && v !== "N/A")
      .join(" ") || "CPE Device"

  return (
    <div className="space-y-4">
      {/* Modern Kashtrix Lavender/Indigo TR-069 Device Header Card */}
      <div className="rounded-2xl border border-violet-200/75 bg-gradient-to-r from-violet-50/70 via-white to-indigo-50/40 p-4 shadow-sm dark:border-slate-800 dark:from-violet-950/30 dark:via-slate-900 dark:to-slate-900">
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
          <div className="flex flex-wrap items-center gap-4 flex-1">
            <div className="h-11 w-11 bg-violet-500/15 border border-violet-500/25 rounded-2xl flex items-center justify-center shrink-0">
              {loading ? (
                <Loader2 className="h-5 w-5 text-violet-600 animate-spin" />
              ) : (
                <Router className="h-5 w-5 text-violet-600 dark:text-violet-400" />
              )}
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold font-mono text-slate-900 dark:text-white">{resolvedSerial}</span>
                <Badge
                  className={
                    isOnline
                      ? "rounded-full bg-emerald-500 text-white border-0 text-[10px] font-bold uppercase px-2.5"
                      : notFoundInAcs
                        ? "rounded-full bg-amber-500 text-white border-0 text-[10px] font-bold uppercase px-2.5"
                        : "rounded-full bg-rose-500 text-white border-0 text-[10px] font-bold uppercase px-2.5"
                  }
                >
                  {status}
                </Badge>
              </div>
              <span className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">TR-069 CPE Serial</span>
            </div>

            <div className="h-8 w-px bg-violet-200/70 dark:bg-slate-800 hidden md:block" />

            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">{resolvedModel}</div>
              <span className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">Hardware Model</span>
            </div>

            <div className="h-8 w-px bg-violet-200/70 dark:bg-slate-800 hidden md:block" />

            <div>
              <div className="text-xs font-bold font-mono text-slate-900 dark:text-white">{resolvedIp}</div>
              <span className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">WAN / Mgmt IP</span>
            </div>

            <div className="h-8 w-px bg-violet-200/70 dark:bg-slate-800 hidden md:block" />

            <div>
              <div className="text-xs font-bold font-mono text-slate-900 dark:text-white">{deviceInfo?.uptime || "N/A"}</div>
              <span className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">Uptime</span>
            </div>

            <div className="h-8 w-px bg-violet-200/70 dark:bg-slate-800 hidden md:block" />

            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {deviceInfo?.lastContact && deviceInfo.lastContact !== "N/A"
                  ? formatDateTime(deviceInfo.lastContact)
                  : "N/A"}
              </div>
              <span className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">Last ACS Contact</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto justify-end border-t border-violet-100 dark:border-slate-800 xl:border-t-0 pt-3 xl:pt-0">
            <OntProxyLaunchButton nodeId="tr069" ontId={serialNumber} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleRefreshAll()}
              disabled={refreshing}
              className="h-8 text-xs font-semibold rounded-xl border-violet-200 hover:bg-violet-50 dark:border-slate-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 mr-1.5 text-violet-600 ${refreshing ? "animate-spin" : ""}`} />
              Refresh ACS
            </Button>
            {onRebootRequest && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRebootRequest}
                disabled={rebooting}
                className="h-8 text-xs font-semibold rounded-xl border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10"
              >
                <Power className="h-3.5 w-3.5 mr-1.5" />
                Reboot
              </Button>
            )}
            <Link href={`/tr069/device/${encodeURIComponent(serialNumber)}`}>
              <Button type="button" size="sm" className="h-8 text-xs font-semibold rounded-xl bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] text-white">
                <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Full View
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {notFoundInAcs && !loading && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <strong>CPE `{serialNumber}` is not registered in ACS yet.</strong> Verify the serial number matches the CPE&apos;s TR-069 Inform serial or check that CWMP (port 7547) is reachable from the ONT.
          </div>
        </div>
      )}

      {/* Horizontal Violet Pill Tab Strip */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-violet-200/70 bg-violet-50/60 p-1 scrollbar-none dark:border-slate-800 dark:bg-slate-900/70">
        {ACS_TABS.map((t) => {
          const Icon = t.icon
          const active = activeTab === t.key
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                active
                  ? "bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] text-white shadow-sm"
                  : "text-slate-600 hover:text-violet-700 hover:bg-white/80 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/60"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* Active TR-069 Tab Workspace (keyed by serialNumber so switching ONTs NEVER leaks stale state!) */}
      <div key={serialNumber} className="min-w-0">
        {activeTab === "overview" && <TR069DeviceDetails deviceId={serialNumber} deviceInfo={deviceInfo} />}
        {activeTab === "wan" && <TR069DeviceWanConnections deviceId={serialNumber} />}
        {activeTab === "wifi" && <TR069DeviceWifi deviceId={serialNumber} />}
        {activeTab === "wifi-map" && <WifiClientTopology deviceId={serialNumber} />}
        {activeTab === "lan" && <TR069DeviceLanInfo deviceId={serialNumber} />}
        {activeTab === "connected" && <TR069DeviceNeighbors deviceId={serialNumber} />}
        {activeTab === "firmware" && <TR069DeviceFirmware deviceId={serialNumber} />}
        {activeTab === "diagnostics" && <TR069DeviceDiagnostics deviceId={serialNumber} />}
        {activeTab === "parameters" && <TR069DeviceParameters deviceId={serialNumber} />}
      </div>
    </div>
  )
}
