"use client"

import React, { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { apiRequest } from "@/lib/api"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"
import { toast } from "react-hot-toast"
import {
  CheckCircle2,
  Cpu,
  DownloadCloud,
  ExternalLink,
  Loader2,
  Play,
  Radio,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react"

interface BootstrapConfig {
  enabled: boolean
  presetName: string
  provisionName: string
  vlanEnabled: boolean
  defaultVlanId: number | null
  serviceType: string
  natEnabled: boolean
  ipMode: number
  pollIntervalSeconds: number
  onlyWhenMissingWanPpp: boolean
}

export function GlobalBootstrapPanel({ onPresetInstalled }: { onPresetInstalled?: () => void }) {
  const { formatDateTime } = useCalendarSystem()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [installing, setInstalling] = useState(false)
  const [scanning, setScanning] = useState(false)

  const [status, setStatus] = useState<{
    genieacsReachable: boolean
    presetInstalled: boolean
    provisionInstalled: boolean
    pendingDeviceCount: number
    presetName: string
    provisionName: string
    logs: any[]
    error?: string | null
  } | null>(null)

  const [config, setConfig] = useState<BootstrapConfig>({
    enabled: true,
    presetName: "kashtrix-global-ont-bootstrap",
    provisionName: "kashtrix-global-ont-wan-ppp",
    vlanEnabled: false,
    defaultVlanId: null,
    serviceType: "INTERNET",
    natEnabled: true,
    ipMode: 1,
    pollIntervalSeconds: 60,
    onlyWhenMissingWanPpp: true,
  })

  // Test / Single ONT Lookup & Manual Bootstrap Push
  const [testSerial, setTestSerial] = useState("")
  const [lookingUp, setLookingUp] = useState(false)
  const [lookupResult, setLookupResult] = useState<any | null>(null)
  const [pushingSerial, setPushingSerial] = useState(false)

  const loadStatus = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest<{ success: boolean; data: any }>("/services/genieacs/bootstrap/status", {
        suppressToast: true,
      })
      if (res?.success && res.data) {
        setStatus({
          genieacsReachable: Boolean(res.data.genieacsReachable),
          presetInstalled: Boolean(res.data.presetInstalled),
          provisionInstalled: Boolean(res.data.provisionInstalled),
          pendingDeviceCount: Number(res.data.pendingDeviceCount || 0),
          presetName: res.data.presetName,
          provisionName: res.data.provisionName,
          logs: Array.isArray(res.data.logs) ? res.data.logs : [],
          error: res.data.error,
        })
        if (res.data.config) {
          setConfig(res.data.config)
        }
      }
    } catch (err: any) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  const handleSaveConfig = async () => {
    setSaving(true)
    try {
      const res = await apiRequest<any>("/services/genieacs/bootstrap/config", {
        method: "POST",
        body: JSON.stringify(config),
      })
      if (res?.success) {
        toast.success("Global ONT bootstrap settings saved")
        await loadStatus()
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to save settings")
    } finally {
      setSaving(false)
    }
  }

  const handleInstallPreset = async () => {
    setInstalling(true)
    try {
      toast.loading("Installing 0 BOOTSTRAP Preset & Provision in ACS…", { id: "ztp-install" })
      const res = await apiRequest<any>("/services/genieacs/bootstrap/install", { method: "POST" })
      if (res?.success) {
        toast.success(res.message || "Global Bootstrap Preset & Provision installed!", { id: "ztp-install" })
        await loadStatus()
        onPresetInstalled?.()
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to install global bootstrap preset", { id: "ztp-install" })
    } finally {
      setInstalling(false)
    }
  }

  const handleScanNow = async () => {
    setScanning(true)
    try {
      toast.loading("Scanning bootstrapped ONTs & pushing customer WAN PPPoE…", { id: "ztp-scan" })
      const res = await apiRequest<any>("/services/genieacs/bootstrap/scan", { method: "POST" })
      if (res?.success) {
        const d = res.data || {}
        toast.success(
          `Scanned ${d.scannedDevices ?? 0} CPEs · ${d.provisioned ?? 0} provisioned · ${d.skippedCount ?? 0} skipped`,
          { id: "ztp-scan" }
        )
        await loadStatus()
      }
    } catch (err: any) {
      toast.error(err?.message || "Bootstrap scan failed", { id: "ztp-scan" })
    } finally {
      setScanning(false)
    }
  }

  const handleLookup = async () => {
    const sn = testSerial.trim()
    if (!sn) return
    setLookingUp(true)
    setLookupResult(null)
    try {
      const res = await apiRequest<any>(`/services/genieacs/bootstrap/lookup/${encodeURIComponent(sn)}`)
      setLookupResult(res)
    } catch (err: any) {
      toast.error(err?.message || "Lookup failed")
    } finally {
      setLookingUp(false)
    }
  }

  const handlePushSingle = async (force = false) => {
    const sn = testSerial.trim()
    if (!sn) return
    setPushingSerial(true)
    try {
      toast.loading(`Pushing WAN PPPoE profile to ${sn}…`, { id: "ztp-push" })
      const res = await apiRequest<any>(`/services/genieacs/bootstrap/provision/${encodeURIComponent(sn)}`, {
        method: "POST",
        body: JSON.stringify({ force }),
      })
      if (res?.success) {
        toast.success(res.message || "WAN PPPoE profile pushed!", { id: "ztp-push" })
        await loadStatus()
      } else {
        toast.error(res?.message || "Provision skipped", { id: "ztp-push" })
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to provision ONT", { id: "ztp-push" })
    } finally {
      setPushingSerial(false)
    }
  }

  return (
    <Card className="rounded-2xl border-indigo-500/25 bg-gradient-to-br from-indigo-500/[0.04] via-card to-card shadow-sm">
      <CardHeader className="pb-3 border-b flex flex-wrap flex-row items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-base font-extrabold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-500" />
              Global ONT Zero-Touch Bootstrap (Auto WAN PPPoE)
            </CardTitle>
            <Badge
              variant="outline"
              className={
                status?.presetInstalled && status?.provisionInstalled
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 text-[10px]"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-600 text-[10px]"
              }
            >
              {status?.presetInstalled && status?.provisionInstalled ? "0 BOOTSTRAP Preset Active" : "Not Installed in ACS"}
            </Badge>
            {status && status.pendingDeviceCount > 0 && (
              <Badge className="bg-pink-600 text-white text-[10px]">
                {status.pendingDeviceCount} Pending Bootstrap
              </Badge>
            )}
          </div>
          <CardDescription className="text-xs">
            Automatically creates a WAN PPPoE profile on any newly factory-reset or bootstrapped ONT by matching its TR-069 Serial Number (ASCII or 16-Hex) to the registered customer&apos;s PPPoE username, password, and VLAN.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void loadStatus()} disabled={loading} className="h-8 text-xs">
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void handleScanNow()}
            disabled={scanning}
            className="h-8 text-xs border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10"
          >
            {scanning ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Play className="mr-1.5 h-3.5 w-3.5" />}
            Run Bootstrap Scan
          </Button>
          <Button
            size="sm"
            onClick={() => void handleInstallPreset()}
            disabled={installing}
            className="h-8 text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            {installing ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <DownloadCloud className="mr-1.5 h-3.5 w-3.5" />}
            {status?.presetInstalled ? "Re-Install Global Preset" : "Install Global 0 BOOTSTRAP Preset"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-4 space-y-4">
        {/* Global Auto-Provision Controls */}
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-xl border bg-background/80 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Switch
                  checked={config.enabled}
                  onCheckedChange={(v) => setConfig((p) => ({ ...p, enabled: v }))}
                />
                <div>
                  <div className="text-xs font-bold">Auto-Provision WAN PPPoE on 0 BOOTSTRAP</div>
                  <div className="text-[11px] text-muted-foreground">
                    Background watcher checks ACS every {config.pollIntervalSeconds}s for bootstrapped CPEs
                  </div>
                </div>
              </div>
              <Button size="sm" onClick={() => void handleSaveConfig()} disabled={saving} className="h-8 text-xs">
                {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
                Save Policy
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-2 border-t text-xs">
              <div className="space-y-1">
                <Label className="text-[11px]">Service Type</Label>
                <Select value={config.serviceType} onValueChange={(v) => setConfig((p) => ({ ...p, serviceType: v }))}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INTERNET">INTERNET</SelectItem>
                    <SelectItem value="INTERNET_TR069">INTERNET_TR069</SelectItem>
                    <SelectItem value="TR069_INTERNET">TR069_INTERNET</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px]">Fallback VLAN ID</Label>
                <Input
                  type="number"
                  placeholder="Customer VLAN"
                  value={config.defaultVlanId ?? ""}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      defaultVlanId: e.target.value ? Number(e.target.value) : null,
                      vlanEnabled: Boolean(e.target.value),
                    }))
                  }
                  className="h-8 text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[11px]">IP Mode</Label>
                <Select value={String(config.ipMode)} onValueChange={(v) => setConfig((p) => ({ ...p, ipMode: Number(v) }))}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">IPv4 Only</SelectItem>
                    <SelectItem value="3">Dual Stack (IPv4/IPv6)</SelectItem>
                    <SelectItem value="2">IPv6 Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col justify-end gap-1.5">
                <label className="flex items-center gap-2 text-[11px] cursor-pointer">
                  <Switch
                    checked={config.natEnabled}
                    onCheckedChange={(v) => setConfig((p) => ({ ...p, natEnabled: v }))}
                  />
                  Enable NAT
                </label>
                <label className="flex items-center gap-2 text-[11px] cursor-pointer">
                  <Switch
                    checked={config.onlyWhenMissingWanPpp}
                    onCheckedChange={(v) => setConfig((p) => ({ ...p, onlyWhenMissingWanPpp: v }))}
                  />
                  Skip if PPP exists
                </label>
              </div>
            </div>
          </div>

          {/* Instant Serial Lookup & Push Tool */}
          <div className="lg:col-span-5 rounded-xl border bg-background/80 p-3.5 space-y-2.5">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-primary" /> Test Lookup &amp; Instant Bootstrap Push
            </div>
            <div className="flex gap-2">
              <Input
                value={testSerial}
                onChange={(e) => setTestSerial(e.target.value)}
                placeholder="ONT Serial (e.g. ALCLB2C821B2 or 414C434C…)"
                className="h-8 text-xs font-mono"
                onKeyDown={(e) => e.key === "Enter" && void handleLookup()}
              />
              <Button size="sm" variant="outline" onClick={() => void handleLookup()} disabled={lookingUp || !testSerial.trim()} className="h-8 text-xs shrink-0">
                {lookingUp ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5 mr-1" />}
                Lookup
              </Button>
            </div>

            {lookupResult && (
              <div className="rounded-lg border bg-muted/30 p-2.5 text-xs space-y-2">
                {lookupResult.found && lookupResult.data ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/customers/${lookupResult.data.customerId}`} className="font-bold text-primary hover:underline inline-flex items-center gap-1">
                        {lookupResult.data.customerName}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                      <Badge variant="outline" className="font-mono text-[10px]">{lookupResult.data.customerUniqueId}</Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-1 font-mono text-[11px]">
                      <span className="text-muted-foreground">PPPoE User:</span>
                      <span className="text-right font-semibold">{lookupResult.data.pppoeUsername || "Missing"}</span>
                      <span className="text-muted-foreground">PPPoE Pass:</span>
                      <span className="text-right">{lookupResult.data.hasPassword ? "Registered (Ready)" : "Missing"}</span>
                      <span className="text-muted-foreground">VLAN / OLT Port:</span>
                      <span className="text-right">{lookupResult.data.vlanId || config.defaultVlanId || "Untagged"} · {lookupResult.data.oltPort || "—"}</span>
                    </div>
                    <div className="flex gap-2 pt-1">
                      <Button
                        size="sm"
                        className="h-7 text-[11px] flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                        disabled={pushingSerial || !lookupResult.data.pppoeUsername || !lookupResult.data.hasPassword}
                        onClick={() => void handlePushSingle(true)}
                      >
                        {pushingSerial ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Send className="mr-1 h-3 w-3" />}
                        Push WAN PPPoE Now
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{lookupResult.message || "No customer matched this ONT serial number."}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Recent Bootstrap Activity Strip */}
        {status?.logs && status.logs.length > 0 && (
          <div className="rounded-xl border bg-background/70 p-3 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Radio className="h-3 w-3 text-emerald-500" /> Recent Bootstrap Provisioning Activity ({status.logs.length})
            </div>
            <div className="max-h-32 overflow-y-auto space-y-1.5 text-xs">
              {status.logs.slice(0, 8).map((log, i) => (
                <div key={i} className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    {log.status === "success" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                    )}
                    <span className="truncate">{log.message}</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground shrink-0 font-mono">
                    {log.timestamp ? formatDateTime(log.timestamp) : ""}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
