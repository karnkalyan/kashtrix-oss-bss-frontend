"use client"

import { useEffect, useState } from "react"
import { Copy, Cpu, Globe, HardDrive, Radio, Signal, Thermometer } from "lucide-react"
import { toast } from "react-hot-toast"
import { CircularProgress } from "@/components/ui/circular-progress"
import { apiRequest } from "@/lib/api"
import { Badge } from "@/components/ui/badge"
import { opticalPowerState } from "./optical-power-indicator"

interface TR069DeviceDetailsProps {
  deviceId: string
  deviceInfo?: any
  fallbackDevice?: {
    rxPower?: number | null
    macAddress?: string | null
    ipAddress?: string | null
    firmwareVersion?: string | null
    hardwareVersion?: string | null
    manufacturer?: string | null
    modelName?: string | null
    oui?: string | null
    serialNumber?: string | null
  }
}

export function TR069DeviceDetails({ deviceId, deviceInfo, fallbackDevice }: TR069DeviceDetailsProps) {
  const safeDeviceId = String(deviceId ?? "")
  const [fetchedDeviceInfo, setFetchedDeviceInfo] = useState<any>(null)
  const resolvedDeviceInfo = deviceInfo || fetchedDeviceInfo

  useEffect(() => {
    setFetchedDeviceInfo(null)
    if (!deviceInfo && safeDeviceId) {
      apiRequest<{ success: boolean; data?: any }>(
        `/services/genieacs/devices/${encodeURIComponent(safeDeviceId)}/deviceinfo`,
        { suppressToast: true }
      )
        .then((res) => {
          if (res?.success && res?.data) {
            setFetchedDeviceInfo(res.data)
          }
        })
        .catch(() => null)
    }
  }, [safeDeviceId, deviceInfo])

  const realDetails = resolvedDeviceInfo?.deviceInfo

  const memTotalKb = realDetails?.memoryTotal ? Number(realDetails.memoryTotal) : 0
  const memFreeKb = realDetails?.memoryFree ? Number(realDetails.memoryFree) : 0
  const memoryAvailable = memTotalKb > 0
  let memTotalStr = "N/A"
  let memUsedStr = "N/A"
  let memUsagePct = 0
  if (memoryAvailable) {
    const totalMb = Number((memTotalKb / 1024).toFixed(1))
    const freeMb = Number((memFreeKb / 1024).toFixed(1))
    const usedMb = Math.max(0, Number((totalMb - freeMb).toFixed(1)))
    memTotalStr = `${totalMb} MB`
    memUsedStr = `${usedMb} MB`
    memUsagePct = Math.round((usedMb / totalMb) * 100)
  }

  let cpuTempStr = "N/A"
  if (realDetails?.cpuTemp && realDetails.cpuTemp !== "N/A") {
    const temp = parseFloat(realDetails.cpuTemp)
    if (Number.isFinite(temp)) cpuTempStr = `${temp.toFixed(1)}°C`
  }

  const rxNum = (() => {
    if (realDetails?.rxPower && realDetails.rxPower !== "N/A") {
      const m = String(realDetails.rxPower).match(/-?\d+(?:\.\d+)?/)
      if (m) return Number(m[0])
    }
    if (fallbackDevice?.rxPower != null && Number.isFinite(Number(fallbackDevice.rxPower))) {
      return Number(fallbackDevice.rxPower)
    }
    return null
  })()
  const rxState = opticalPowerState(rxNum)
  const rxPowerPct = rxNum != null ? Math.max(4, Math.min(100, Math.round(((rxNum + 35) / 25) * 100))) : 0
  const rxStroke =
    rxState === "good" ? "rgb(16, 185, 129)" : rxState === "warning" ? "rgb(245, 158, 11)" : rxState === "critical" ? "rgb(244, 63, 94)" : "rgb(148, 163, 184)"

  const cpuUsageRaw = Number(realDetails?.cpuUsage)
  const cpuUsageAvailable = Number.isFinite(cpuUsageRaw) && realDetails?.cpuUsage !== "N/A"

  const wanIp =
    resolvedDeviceInfo?.wanConnections?.[0]?.externalIPAddress ||
    resolvedDeviceInfo?.wanConnections?.[0]?.ipAddress ||
    realDetails?.ipAddress ||
    fallbackDevice?.ipAddress ||
    "N/A"

  let managementIp = realDetails?.ipAddress || fallbackDevice?.ipAddress || "N/A"
  if (realDetails?.connectionRequestURL) {
    try {
      const url = new URL(realDetails.connectionRequestURL)
      managementIp = url.hostname || managementIp
    } catch {
      /* ignore parse error */
    }
  }

  const copyText = async (label: string, value: string) => {
    if (!value || value === "N/A") return
    try {
      await navigator.clipboard.writeText(value)
      toast.success(`${label} copied`)
    } catch {
      toast.error("Failed to copy")
    }
  }

  const specRows = [
    { label: "Serial Number", value: realDetails?.serialNumber || fallbackDevice?.serialNumber || safeDeviceId || "N/A", mono: true, copy: true },
    { label: "Manufacturer", value: realDetails?.manufacturer || fallbackDevice?.manufacturer || "N/A" },
    { label: "Model / Product Class", value: realDetails?.modelName || realDetails?.productClass || fallbackDevice?.modelName || "N/A" },
    { label: "MAC Address", value: realDetails?.macAddress || realDetails?.parameters?.["MACAddress"] || fallbackDevice?.macAddress || "N/A", mono: true, copy: true },
    { label: "WAN IP Address", value: wanIp, mono: true, copy: true },
    { label: "Management IP", value: managementIp, mono: true, copy: true },
    { label: "Hardware Version", value: realDetails?.hardwareVersion || fallbackDevice?.hardwareVersion || "N/A" },
    { label: "Software / Firmware", value: realDetails?.softwareVersion || fallbackDevice?.firmwareVersion || "N/A", mono: true },
    { label: "Manufacturer OUI", value: realDetails?.manufacturerOUI || fallbackDevice?.oui || "N/A", mono: true },
    { label: "TR-069 Spec Version", value: realDetails?.specVersion || "TR-069 / CWMP" },
    { label: "ACS Server URL", value: realDetails?.acsUrl || "N/A", mono: true, copy: true },
    {
      label: "First Use Date",
      value: realDetails?.firstUseDate ? new Date(realDetails.firstUseDate).toLocaleString() : "N/A",
    },
  ]

  const wanRows = (resolvedDeviceInfo?.wanConnections || []).map((conn: any) => {
    const isUp = conn.connectionStatus === "Connected" || conn.connectionStatus === "Up"
    return {
      name: conn.name || `WAN ${conn.connectionIndex || ""}`.trim(),
      status: isUp ? "Up" : "Down",
      isUp,
      type: conn.connectionType || "WAN",
      ip: conn.externalIPAddress || conn.ipAddress || "—",
      vlan: conn.vlanId || conn.vlan || null,
    }
  })

  return (
    <div className="space-y-5">
      {/* Live Resource & Optical Rings */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-foreground">Realtime System Telemetry &amp; Optical Health</h3>
            <p className="text-xs text-muted-foreground">Live CPU, memory pool, thermal sensor, and optical RX power readings.</p>
          </div>
          <Badge variant="outline" className="text-[10px] font-semibold">
            {resolvedDeviceInfo ? "Live CWMP" : "Cached DB Fallback"}
          </Badge>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <CircularProgress value={cpuUsageAvailable ? cpuUsageRaw : 0} color="rgb(124, 58, 237)">
              <span className="text-lg font-bold tabular-nums">
                {cpuUsageAvailable ? `${cpuUsageRaw}%` : "N/A"}
              </span>
            </CircularProgress>
            <span className="mt-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
              <Cpu className="h-3.5 w-3.5 text-violet-600" /> CPU Load
            </span>
            <span className="text-[10.5px] text-muted-foreground mt-0.5">
              {cpuUsageAvailable ? "Reporting via CWMP" : "Parameter unmapped"}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <CircularProgress value={memoryAvailable ? memUsagePct : 0} color="rgb(14, 165, 233)">
              <span className="text-lg font-bold tabular-nums">
                {memoryAvailable ? `${memUsagePct}%` : "N/A"}
              </span>
            </CircularProgress>
            <span className="mt-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
              <HardDrive className="h-3.5 w-3.5 text-sky-600" /> Memory Pool
            </span>
            <span className="text-[10.5px] text-muted-foreground mt-0.5">
              {memoryAvailable ? `${memUsedStr} / ${memTotalStr}` : "Memory unmapped"}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <CircularProgress value={rxPowerPct} color={rxStroke}>
              <span className="text-xs font-bold tabular-nums">
                {rxNum != null ? `${rxNum.toFixed(1)}` : "N/A"}
              </span>
            </CircularProgress>
            <span className="mt-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
              <Signal className="h-3.5 w-3.5 text-emerald-600" /> Optical RX
            </span>
            <span className="text-[10.5px] text-muted-foreground mt-0.5">
              {rxNum != null ? `${rxNum.toFixed(2)} dBm (target -25..-15)` : "No RX reported"}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-amber-500/10 border border-amber-500/20">
              <Thermometer className="h-7 w-7 text-amber-600" />
            </div>
            <span className="mt-2 text-lg font-bold tabular-nums text-foreground">{cpuTempStr}</span>
            <span className="text-xs font-bold uppercase tracking-wider text-foreground">Thermal State</span>
            <span className="text-[10.5px] text-muted-foreground mt-0.5">
              {cpuTempStr !== "N/A" ? "Live sensor reading" : "Sensor unmapped"}
            </span>
          </div>
        </div>
      </div>

      {/* 2-Column Hardware Identity & Active WAN Interfaces */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 space-y-4">
          <div className="flex items-center gap-2 border-b pb-3">
            <Radio className="h-4 w-4 text-violet-600" />
            <div>
              <h3 className="text-sm font-bold text-foreground">Hardware &amp; Protocol Specifications</h3>
              <p className="text-xs text-muted-foreground">Identifiers, firmware build, and TR-069 endpoints.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {specRows.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/35"
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {item.label}
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span
                    className={`truncate text-xs font-semibold text-foreground ${item.mono ? "font-mono" : ""}`}
                    title={item.value}
                  >
                    {item.value}
                  </span>
                  {item.copy && item.value !== "N/A" && (
                    <button
                      type="button"
                      onClick={() => copyText(item.label, item.value)}
                      className="text-muted-foreground hover:text-violet-600 shrink-0"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-sky-600" />
              <div>
                <h3 className="text-sm font-bold text-foreground">Active WAN Interfaces</h3>
                <p className="text-xs text-muted-foreground">Dynamic WAN bindings synced via ACS.</p>
              </div>
            </div>
            <Badge variant="outline" className="text-[10px] font-semibold">
              {wanRows.length} total
            </Badge>
          </div>

          {wanRows.length > 0 ? (
            <div className="space-y-2.5">
              {wanRows.map((row: any, idx: number) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-xs font-bold text-foreground">{row.name}</span>
                      {row.vlan && (
                        <Badge variant="outline" className="text-[9.5px] font-mono px-1.5 py-0">
                          VLAN {row.vlan}
                        </Badge>
                      )}
                    </div>
                    <div className="text-[11px] text-muted-foreground">{row.type}</div>
                    <div className="font-mono text-xs font-semibold text-foreground">{row.ip}</div>
                  </div>
                  <Badge
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      row.isUp
                        ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {row.status}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
              <Globe className="h-8 w-8 text-muted-foreground/40 mb-2" />
              <p className="text-xs font-medium text-muted-foreground">
                No WAN instances returned by CWMP yet.
              </p>
              <p className="text-[11px] text-muted-foreground/80 mt-0.5">
                Use <strong>Refresh All</strong> above to pull live WAN connections.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
