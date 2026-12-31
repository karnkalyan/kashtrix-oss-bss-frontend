"use client"

import React, { useCallback, useEffect, useState } from "react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CustomerStyleKpiCard } from "@/components/ui/customer-style-kit"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { apiRequest, getDynamicBaseUrl } from "@/lib/api"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"
import { toast } from "react-hot-toast"
import {
  CheckCircle2,
  Download,
  Eye,
  FileCode2,
  HardDrive,
  Loader2,
  RefreshCw,
  Search,
  Server,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react"

interface BackupDevice {
  deviceSource: string
  deviceId: number
  name: string
  vendor: string
  model: string
  host: string
  port: number
  status: string
  lastBackup?: {
    id: number
    status: string
    createdAt: string
    sizeBytes: number
    filename: string
  } | null
}

interface BackupRecord {
  id: number
  deviceSource: string
  deviceId: number
  deviceName: string
  vendor?: string | null
  host?: string | null
  method: string
  filename: string
  sizeBytes: number
  checksum?: string | null
  status: string
  errorMessage?: string | null
  configPreview?: string | null
  createdAt: string
}

function formatBytes(bytes: number) {
  if (!bytes || bytes <= 0) return "0 B"
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function HardwareConfigBackupsPage() {
  const { formatDateTime } = useCalendarSystem()
  const [devices, setDevices] = useState<BackupDevice[]>([])
  const [backups, setBackups] = useState<BackupRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [triggeringKey, setTriggeringKey] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [sourceFilter, setSourceFilter] = useState("ALL")

  const [viewerOpen, setViewerOpen] = useState(false)
  const [viewerTitle, setViewerTitle] = useState("")
  const [viewerContent, setViewerContent] = useState("")
  const [viewerLoading, setViewerLoading] = useState(false)

  const [manualOpen, setManualOpen] = useState(false)
  const [manualTarget, setManualTarget] = useState<BackupDevice | null>(null)
  const [manualConfigText, setManualConfigText] = useState("")
  const [savingManual, setSavingManual] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("limit", "50")
      if (sourceFilter !== "ALL") params.set("deviceSource", sourceFilter)
      if (search.trim()) params.set("search", search.trim())

      const [devRes, bkpRes] = await Promise.all([
        apiRequest<{ success: boolean; data: BackupDevice[] }>("/hardware-backups/devices", { suppressToast: true }),
        apiRequest<{ success: boolean; data: BackupRecord[] }>(`/hardware-backups?${params.toString()}`, { suppressToast: true }),
      ])
      setDevices(Array.isArray(devRes?.data) ? devRes.data : [])
      setBackups(Array.isArray(bkpRes?.data) ? bkpRes.data : [])
    } catch (err: any) {
      toast.error(err?.message || "Failed to load hardware backups")
    } finally {
      setLoading(false)
    }
  }, [sourceFilter, search])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const triggerLiveBackup = async (dev: BackupDevice) => {
    const key = `${dev.deviceSource}:${dev.deviceId}`
    setTriggeringKey(key)
    try {
      const res = await apiRequest<{ success: boolean; message?: string }>("/hardware-backups/trigger", {
        method: "POST",
        body: JSON.stringify({ deviceSource: dev.deviceSource, deviceId: dev.deviceId }),
        suppressToast: true,
      })
      if (res?.success) {
        toast.success(res.message || `Backed up ${dev.name}`)
      } else {
        toast.error(res?.message || `Live SSH backup failed for ${dev.name}`)
      }
      await loadData()
    } catch (err: any) {
      toast.error(err?.message || "Backup request failed")
    } finally {
      setTriggeringKey(null)
    }
  }

  const saveManualSnapshot = async () => {
    if (!manualTarget || !manualConfigText.trim()) {
      toast.error("Paste configuration text before saving.")
      return
    }
    setSavingManual(true)
    try {
      const res = await apiRequest<{ success: boolean; message?: string }>("/hardware-backups/trigger", {
        method: "POST",
        body: JSON.stringify({
          deviceSource: manualTarget.deviceSource,
          deviceId: manualTarget.deviceId,
          manualConfigText,
        }),
      })
      if (res?.success) {
        toast.success("Manual config snapshot saved.")
        setManualOpen(false)
        setManualConfigText("")
        await loadData()
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to save snapshot")
    } finally {
      setSavingManual(false)
    }
  }

  const viewBackup = async (bkp: BackupRecord) => {
    setViewerTitle(`${bkp.deviceName} — ${bkp.filename}`)
    setViewerContent("")
    setViewerOpen(true)
    setViewerLoading(true)
    try {
      const res = await apiRequest<{ success: boolean; data?: { content?: string } }>(`/hardware-backups/${bkp.id}/content`)
      setViewerContent(res?.data?.content || "(Empty configuration)")
    } catch (err: any) {
      setViewerContent(`Error loading backup: ${err?.message || "Unknown error"}`)
    } finally {
      setViewerLoading(false)
    }
  }

  const downloadBackup = async (bkp: BackupRecord) => {
    try {
      const base = getDynamicBaseUrl().replace(/\/+$/, "")
      const token =
        typeof window !== "undefined"
          ? localStorage.getItem("accessToken") || localStorage.getItem("token") || ""
          : ""
      const headers: Record<string, string> = {}
      if (token) headers["Authorization"] = `Bearer ${token}`
      const res = await fetch(`${base}/hardware-backups/${bkp.id}/download`, {
        method: "GET",
        headers,
        credentials: "include",
      })
      if (!res.ok) {
        const errText = await res.text().catch(() => "")
        throw new Error(errText || `Download failed (${res.status})`)
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = bkp.filename || `backup-${bkp.id}.cfg`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      toast.success(`Downloaded ${bkp.filename}`)
    } catch (err: any) {
      toast.error(err?.message || "Failed to download backup file")
    }
  }

  const deleteBackup = async (id: number) => {
    try {
      await apiRequest(`/hardware-backups/${id}`, { method: "DELETE" })
      toast.success("Backup deleted")
      await loadData()
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete backup")
    }
  }

  const successCount = backups.filter((b) => b.status === "SUCCESS").length

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Hardware Config Backups"
          description="Pull running configurations from OLTs, MikroTik routers, switches, and firewalls over SSH/CLI, archive versions, inspect diffs, and download backup files."
          icon={HardDrive}
          actions={[
            {
              label: "Refresh",
              onClick: () => void loadData(),
              variant: "outline",
              icon: <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />,
            },
          ]}
        />

        {/* Customer-Management Style Summary KPIs */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <CustomerStyleKpiCard
            label="Managed Hardware Devices"
            value={devices.length}
            sublabel="OLTs, routers, switches & firewalls"
            tone="violet"
            variant="server"
          />
          <CustomerStyleKpiCard
            label="Successful Snapshots"
            value={successCount}
            percent={backups.length > 0 ? Math.round((successCount / backups.length) * 100) : 0}
            sublabel="Verified config archives"
            tone="emerald"
            variant="check"
          />
          <CustomerStyleKpiCard
            label="Total Stored Files"
            value={backups.length}
            sublabel="Ready for diff & download"
            tone="cyan"
            variant="shield"
          />
        </div>

        {/* Devices Ready for Backup */}
        <CardContainer
          title="Hardware Devices"
          description="Click Backup Now to pull the live running configuration via SSH, or upload an offline snapshot."
        >
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Device</TableHead>
                  <TableHead>Type / Vendor</TableHead>
                  <TableHead>Host</TableHead>
                  <TableHead>Last Backup</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-xs text-muted-foreground">
                      <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Loading hardware devices...
                    </TableCell>
                  </TableRow>
                ) : devices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-20 text-center text-xs text-muted-foreground">
                      No OLTs or managed network devices found.
                    </TableCell>
                  </TableRow>
                ) : (
                  devices.map((dev) => {
                    const key = `${dev.deviceSource}:${dev.deviceId}`
                    const isBusy = triggeringKey === key
                    return (
                      <TableRow key={key}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Server className="h-4 w-4 text-primary" />
                            <div>
                              <div className="font-medium text-sm">{dev.name}</div>
                              <div className="text-[11px] text-muted-foreground">{dev.model}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[11px]">
                            {dev.deviceSource} · {dev.vendor}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {dev.host}:{dev.port}
                        </TableCell>
                        <TableCell className="text-xs">
                          {dev.lastBackup ? (
                            <div className="space-y-0.5">
                              <Badge
                                variant="outline"
                                className={
                                  dev.lastBackup.status === "SUCCESS"
                                    ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                                    : "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                                }
                              >
                                {dev.lastBackup.status} · {formatBytes(dev.lastBackup.sizeBytes)}
                              </Badge>
                              <div className="text-[11px] text-muted-foreground">
                                {formatDateTime(dev.lastBackup.createdAt)}
                              </div>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">Never backed up</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setManualTarget(dev)
                                setManualConfigText("")
                                setManualOpen(true)
                              }}
                              className="h-8 text-xs gap-1"
                            >
                              <Upload className="h-3.5 w-3.5" /> Archive Manual
                            </Button>
                            <Button
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void triggerLiveBackup(dev)}
                              className="h-8 text-xs gap-1"
                            >
                              {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileCode2 className="h-3.5 w-3.5" />}
                              Backup Now
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContainer>

        {/* Backup Archive Table */}
        <CardContainer
          title="Configuration Backup Archive"
          description="Inspect or download archived configuration files."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search backups..."
                  className="h-8 w-48 pl-8 text-xs"
                />
              </div>
              <Select value={sourceFilter} onValueChange={setSourceFilter}>
                <SelectTrigger className="h-8 w-36 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Sources</SelectItem>
                  <SelectItem value="OLT">OLT</SelectItem>
                  <SelectItem value="MANAGED_DEVICE">Managed Device</SelectItem>
                </SelectContent>
              </Select>
            </div>
          }
        >
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Filename</TableHead>
                  <TableHead>Device / Host</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Captured At</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {backups.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-xs text-muted-foreground">
                      No configuration backups archived yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  backups.map((b) => (
                    <TableRow key={b.id} className="text-xs">
                      <TableCell className="font-mono font-semibold">{b.filename}</TableCell>
                      <TableCell>
                        <div className="font-medium">{b.deviceName}</div>
                        <div className="text-[11px] text-muted-foreground font-mono">
                          {b.vendor} · {b.host}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-[10px]">
                          {b.method}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {b.status === "SUCCESS" ? (
                          <Badge variant="outline" className="gap-1 border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" /> Success
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="gap-1 border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300" title={b.errorMessage || ""}>
                            <XCircle className="h-3 w-3" /> Failed
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-mono">{formatBytes(b.sizeBytes)}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDateTime(b.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          {b.status === "SUCCESS" && (
                            <>
                              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => void viewBackup(b)} title="View Config">
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                              <Button size="icon" variant="ghost" className="h-7 w-7 text-primary" onClick={() => downloadBackup(b)} title="Download File">
                                <Download className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => void deleteBackup(b.id)} title="Delete Backup">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContainer>
      </div>

      {/* Config Viewer Modal */}
      <Dialog open={viewerOpen} onOpenChange={setViewerOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="font-mono text-sm">{viewerTitle}</DialogTitle>
            <DialogDescription>Captured hardware running configuration snapshot.</DialogDescription>
          </DialogHeader>
          {viewerLoading ? (
            <div className="flex items-center justify-center py-12 text-xs text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading configuration...
            </div>
          ) : (
            <pre className="max-h-[65vh] overflow-auto rounded-lg border bg-muted/30 p-4 font-mono text-xs leading-relaxed">
              {viewerContent}
            </pre>
          )}
        </DialogContent>
      </Dialog>

      {/* Manual Config Snapshot Modal */}
      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Archive Manual Config — {manualTarget?.name}</DialogTitle>
            <DialogDescription>
              Paste exported running configuration (e.g. from console/TFTP) to store and download versioned backups.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Configuration Text</Label>
              <Textarea
                rows={10}
                value={manualConfigText}
                onChange={(e) => setManualConfigText(e.target.value)}
                placeholder="Paste OLT / Router running-config here..."
                className="font-mono text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setManualOpen(false)}>Cancel</Button>
              <Button onClick={() => void saveManualSnapshot()} disabled={savingManual}>
                {savingManual ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                Save Backup
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  )
}
