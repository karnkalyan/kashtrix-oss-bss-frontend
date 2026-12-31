"use client"

import React, { useCallback, useEffect, useState } from "react"
import { apiRequest } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CardContainer } from "@/components/ui/card-container"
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
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from "lucide-react"
import { toast } from "react-hot-toast"

export interface OntProxyStatus {
  nodeId: string
  ontId: string
  proxyMode: string
  allowIframe: boolean
  targetFound: boolean
  allowedByPolicy: boolean
  blockedReason?: string | null
  reachable?: boolean
  diagnosis?: {
    code: string
    title: string
    summary: string
    actionHint?: string
  } | null
  target?: {
    protocol: string
    port: number
    serialNumber: string | null
    vendor: string | null
    model: string | null
    status: string | null
    lastContact?: string | null
    reachable?: boolean
    cwmpOpen?: boolean
    portProbes?: Array<{ port: number; label: string; state: string; latencyMs?: number }>
    source: string
  } | null
  tr069?: {
    supported: boolean
    enabled: boolean | null
    port?: number
    protocol?: string
    aclSourceIp?: string | null
    vendorProfile?: string
    autoWriteEnabled: boolean
    proxyServerIp?: string | null
    timerActive: boolean
    disableAt: string | null
    note?: string | null
  }
}

export interface OntProxyLogRow {
  id: number
  userId?: number | null
  nodeId: string
  ontId: string
  targetHost?: string | null
  targetPort?: number | null
  protocol?: string | null
  action: string
  statusCode?: number | null
  clientIp?: string | null
  userAgent?: string | null
  requestPath?: string | null
  method?: string | null
  reason?: string | null
  createdAt: string
  user?: {
    id: number
    name?: string | null
    email?: string | null
  } | null
}

const ACTION_BADGE_MAP: Record<string, string> = {
  LAUNCH: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300",
  ACCESS: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
  TR069_ENABLE: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
  TR069_DISABLE: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  BLOCKED: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300",
}

function formatShortTime(val?: string | null) {
  if (!val) return "—"
  const d = new Date(val)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleString(undefined, {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
}

function renderHttpStatusBadge(status?: OntProxyStatus | null) {
  if (!status) return null
  if (!status.targetFound) {
    return (
      <Badge variant="outline" className="text-[10px] border-slate-300 text-muted-foreground">
        No IP
      </Badge>
    )
  }
  if (!status.allowedByPolicy) {
    return (
      <Badge variant="outline" className="text-[10px] border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
        Blocked
      </Badge>
    )
  }
  const acsStatus = String(status.target?.status || "").toLowerCase()
  if (acsStatus === "offline" || acsStatus === "down") {
    return (
      <Badge
        variant="outline"
        title={status.diagnosis?.summary || "ONT is currently offline in ACS"}
        className="text-[10px] border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
      >
        ONT Offline
      </Badge>
    )
  }
  const enabled = status.tr069?.enabled
  if (enabled === false) {
    return (
      <Badge
        variant="outline"
        title={status.diagnosis?.summary || "TR-069 HTTP remote management is disabled"}
        className="text-[10px] border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
      >
        HTTP OFF
      </Badge>
    )
  }
  if (status.target?.reachable === true) {
    return (
      <Badge
        variant="outline"
        title={`Live TCP probe succeeded on ${status.target.protocol.toUpperCase()} :${status.target.port}`}
        className="text-[10px] border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
      >
        Reachable :{status.target.port}
      </Badge>
    )
  }
  if (status.target?.reachable === false) {
    return (
      <Badge
        variant="outline"
        title={status.diagnosis?.summary || "ONT is online in ACS but web ports are unreachable from proxy server"}
        className="text-[10px] border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
      >
        Unreachable
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="text-[10px] border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300">
      Proxy Ready
    </Badge>
  )
}

interface OntProxyLaunchButtonProps {
  nodeId: string
  ontId: string
  onLaunched?: () => void
}

export function OntProxyLaunchButton({ nodeId, ontId, onLaunched }: OntProxyLaunchButtonProps) {
  const [status, setStatus] = useState<OntProxyStatus | null>(null)
  const [launching, setLaunching] = useState(false)

  useEffect(() => {
    if (!nodeId || !ontId) return
    let active = true
    apiRequest<{ success: boolean; data: OntProxyStatus }>(
      `/ont-proxy/${encodeURIComponent(nodeId)}/${encodeURIComponent(ontId)}/status`,
      { suppressToast: true }
    )
      .then((res) => {
        if (active && res?.success && res.data) {
          setStatus(res.data)
        }
      })
      .catch(() => {
        // silent status probe
      })
    return () => {
      active = false
    }
  }, [nodeId, ontId])

  const handleLaunch = async () => {
    if (!nodeId || !ontId || launching) return
    setLaunching(true)
    try {
      const res = await apiRequest<{
        success: boolean
        proxyUrl?: string
        error?: string
        reason?: string
      }>(`/ont-proxy/${encodeURIComponent(nodeId)}/${encodeURIComponent(ontId)}/launch`, {
        method: "POST",
        suppressToast: true,
      })
      if (!res?.success || !res.proxyUrl) {
        toast.error(res?.reason || res?.error || "Failed to launch ONT Web UI proxy")
        return
      }
      window.open(res.proxyUrl, "_blank", "noopener,noreferrer")
      toast.success("Opened ONT Web UI in a new tab")
      onLaunched?.()
    } catch (err: any) {
      toast.error(err?.message || "Failed to launch ONT Web UI proxy")
    } finally {
      setLaunching(false)
    }
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      {renderHttpStatusBadge(status)}
      <Button
        variant="default"
        size="sm"
        onClick={handleLaunch}
        disabled={launching || (status !== null && (!status.targetFound || !status.allowedByPolicy))}
        title={
          status?.blockedReason ||
          (status?.target
            ? `Open via proxy (${status.target.protocol.toUpperCase()} :${status.target.port})`
            : "Open customer ONT Web UI through Kashtrix reverse proxy")
        }
        className="text-xs font-bold h-9 rounded-xl shadow-sm gap-1.5"
      >
        {launching ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <ExternalLink className="h-3.5 w-3.5" />
        )}
        Open Web UI
      </Button>
    </div>
  )
}

interface OntProxyPanelProps {
  nodeId: string
  ontId: string
}

export function OntProxyPanel({ nodeId, ontId }: OntProxyPanelProps) {
  const [status, setStatus] = useState<OntProxyStatus | null>(null)
  const [loadingStatus, setLoadingStatus] = useState(true)
  const [logs, setLogs] = useState<OntProxyLogRow[]>([])
  const [loadingLogs, setLoadingLogs] = useState(true)
  const [actionFilter, setActionFilter] = useState("ALL")
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 })
  const [launching, setLaunching] = useState(false)
  const [togglingTr069, setTogglingTr069] = useState(false)
  const [autoDisableMinutes, setAutoDisableMinutes] = useState("30")

  const fetchStatus = useCallback(async () => {
    if (!nodeId || !ontId) return
    setLoadingStatus(true)
    try {
      const res = await apiRequest<{ success: boolean; data: OntProxyStatus }>(
        `/ont-proxy/${encodeURIComponent(nodeId)}/${encodeURIComponent(ontId)}/status`,
        { suppressToast: true }
      )
      if (res?.success && res.data) setStatus(res.data)
    } catch {
      setStatus(null)
    } finally {
      setLoadingStatus(false)
    }
  }, [nodeId, ontId])

  const fetchLogs = useCallback(async () => {
    if (!nodeId || !ontId) return
    setLoadingLogs(true)
    try {
      const params = new URLSearchParams()
      params.set("nodeId", nodeId)
      params.set("ontId", ontId)
      params.set("page", String(page))
      params.set("limit", "10")
      if (actionFilter !== "ALL") params.set("action", actionFilter)
      const res = await apiRequest<{
        success: boolean
        data: OntProxyLogRow[]
        pagination?: { page: number; limit: number; total: number; totalPages: number }
      }>(`/ont-proxy/logs?${params.toString()}`, { suppressToast: true })
      setLogs(Array.isArray(res?.data) ? res.data : [])
      if (res?.pagination) setPagination(res.pagination)
    } catch {
      setLogs([])
    } finally {
      setLoadingLogs(false)
    }
  }, [nodeId, ontId, page, actionFilter])

  useEffect(() => {
    void fetchStatus()
  }, [fetchStatus])

  useEffect(() => {
    void fetchLogs()
  }, [fetchLogs])

  const handleLaunch = async () => {
    setLaunching(true)
    try {
      const res = await apiRequest<{
        success: boolean
        proxyUrl?: string
        error?: string
        reason?: string
      }>(`/ont-proxy/${encodeURIComponent(nodeId)}/${encodeURIComponent(ontId)}/launch`, {
        method: "POST",
        suppressToast: true,
      })
      if (!res?.success || !res.proxyUrl) {
        toast.error(res?.reason || res?.error || "Failed to launch ONT Web UI")
        return
      }
      window.open(res.proxyUrl, "_blank", "noopener,noreferrer")
      toast.success("ONT Web UI launched in a new tab")
      void fetchLogs()
    } catch (err: any) {
      toast.error(err?.message || "Failed to launch ONT Web UI")
    } finally {
      setLaunching(false)
    }
  }

  const handleEnableTr069 = async () => {
    setTogglingTr069(true)
    try {
      const mins = Number(autoDisableMinutes)
      const res = await apiRequest<{ success: boolean; error?: string; aclSourceIp?: string }>(
        `/ont-proxy/${encodeURIComponent(nodeId)}/${encodeURIComponent(ontId)}/tr069/enable`,
        {
          method: "POST",
          body: JSON.stringify({
            autoDisableMs: mins > 0 ? mins * 60 * 1000 : 0,
          }),
          suppressToast: true,
        }
      )
      if (!res?.success) {
        toast.error(res?.error || "Failed to enable HTTP remote access")
        return
      }
      toast.success(`HTTP remote access queued (ACL: ${res.aclSourceIp || "proxy IP"})`)
      await Promise.all([fetchStatus(), fetchLogs()])
    } catch (err: any) {
      toast.error(err?.message || "Failed to enable HTTP remote access")
    } finally {
      setTogglingTr069(false)
    }
  }

  const handleDisableTr069 = async () => {
    setTogglingTr069(true)
    try {
      const res = await apiRequest<{ success: boolean; error?: string }>(
        `/ont-proxy/${encodeURIComponent(nodeId)}/${encodeURIComponent(ontId)}/tr069/disable`,
        {
          method: "POST",
          suppressToast: true,
        }
      )
      if (!res?.success) {
        toast.error(res?.error || "Failed to disable HTTP remote access")
        return
      }
      toast.success("HTTP remote access disable task queued")
      await Promise.all([fetchStatus(), fetchLogs()])
    } catch (err: any) {
      toast.error(err?.message || "Failed to disable HTTP remote access")
    } finally {
      setTogglingTr069(false)
    }
  }

  const tr069 = status?.tr069

  return (
    <CardContainer
      title="ONT Web UI Proxy & Access Logs"
      description="Open the router admin page securely through Kashtrix using single-use tickets, SSRF protection, and TR-069 HTTP ACL control."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void fetchStatus()
              void fetchLogs()
            }}
            className="h-8 gap-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${(loadingStatus || loadingLogs) ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={handleLaunch}
            disabled={launching || (status !== null && (!status.targetFound || !status.allowedByPolicy))}
            className="h-8 gap-1.5 text-xs"
          >
            {launching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ExternalLink className="h-3.5 w-3.5" />}
            Open Web UI
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Status & TR-069 Remote Access Strip */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-lg border bg-muted/20 p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5" /> Proxy Endpoint
              </span>
              {renderHttpStatusBadge(status)}
            </div>
            <div className="text-xs font-mono font-semibold text-foreground truncate">
              /router-proxy/{nodeId}/{ontId}/
            </div>
            <div className="text-[11px] text-muted-foreground">
              {status?.target
                ? `${status.target.protocol.toUpperCase()} port ${status.target.port} • Source: ${status.target.source}`
                : status?.blockedReason || (loadingStatus ? "Checking..." : "Target unresolved")}
            </div>
          </div>

          <div className="rounded-lg border bg-muted/20 p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                {status?.allowedByPolicy ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-500" />
                )}
                TR-069 HTTP Access
              </span>
              <Badge variant="outline" className="text-[10px]">
                {tr069?.vendorProfile || "auto"}
              </Badge>
            </div>
            <div className="text-xs font-semibold text-foreground">
              {tr069?.enabled === true
                ? "Enabled"
                : tr069?.enabled === false
                  ? "Disabled"
                  : tr069?.supported === false
                    ? "Not exposed by CPE"
                    : "Unknown / Unverified"}
            </div>
            <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>ACL: {tr069?.aclSourceIp || tr069?.proxyServerIp || "Proxy IP required"}</span>
              {tr069?.timerActive && tr069.disableAt && (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                  <Clock className="h-3 w-3" /> Auto-off {formatShortTime(tr069.disableAt)}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-lg border bg-muted/20 p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <span>On-Demand TR-069 Control</span>
              <Badge variant="outline" className="text-[10px]">
                Auto: {tr069?.autoWriteEnabled ? "ON" : "OFF"}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Select value={autoDisableMinutes} onValueChange={setAutoDisableMinutes}>
                <SelectTrigger className="h-8 w-[108px] text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">Auto-off 15m</SelectItem>
                  <SelectItem value="30">Auto-off 30m</SelectItem>
                  <SelectItem value="60">Auto-off 60m</SelectItem>
                  <SelectItem value="0">Manual off</SelectItem>
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant="outline"
                disabled={togglingTr069 || !tr069?.supported}
                onClick={handleEnableTr069}
                className="h-8 text-[11px] gap-1"
              >
                <Unlock className="h-3 w-3 text-emerald-500" />
                Enable
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={togglingTr069 || !tr069?.supported}
                onClick={handleDisableTr069}
                className="h-8 text-[11px] gap-1"
              >
                <Lock className="h-3 w-3 text-amber-500" />
                Disable
              </Button>
            </div>
          </div>
        </div>

        {/* Logs Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="text-xs font-semibold text-foreground">
            Proxy Access Logs ({pagination.total})
          </div>
          <Select
            value={actionFilter}
            onValueChange={(val) => {
              setActionFilter(val)
              setPage(1)
            }}
          >
            <SelectTrigger className="h-8 w-[160px] text-xs">
              <SelectValue placeholder="All Actions" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Actions</SelectItem>
              <SelectItem value="LAUNCH">LAUNCH</SelectItem>
              <SelectItem value="ACCESS">ACCESS</SelectItem>
              <SelectItem value="TR069_ENABLE">TR069_ENABLE</SelectItem>
              <SelectItem value="TR069_DISABLE">TR069_DISABLE</SelectItem>
              <SelectItem value="BLOCKED">BLOCKED</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Compact Audit Table */}
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[145px]">Time</TableHead>
                <TableHead className="w-[125px]">Action</TableHead>
                <TableHead className="min-w-[140px]">User</TableHead>
                <TableHead className="w-[130px]">Target Host</TableHead>
                <TableHead className="w-[75px]">Status</TableHead>
                <TableHead className="w-[120px]">Client IP</TableHead>
                <TableHead className="min-w-[180px]">Path / Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadingLogs ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center text-xs text-muted-foreground">
                    <Loader2 className="mr-2 inline h-3.5 w-3.5 animate-spin" />
                    Loading proxy access logs...
                  </TableCell>
                </TableRow>
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center text-xs text-muted-foreground">
                    No proxy activity recorded for this device yet.
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((row) => (
                  <TableRow key={row.id} className="text-xs">
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatShortTime(row.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-semibold ${ACTION_BADGE_MAP[row.action] || ACTION_BADGE_MAP.ACCESS}`}
                      >
                        {row.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="truncate max-w-[160px]">
                      {row.user?.name || row.user?.email || (row.userId ? `User #${row.userId}` : "System")}
                    </TableCell>
                    <TableCell className="font-mono text-[11px]">
                      {row.targetHost ? `${row.targetHost}${row.targetPort ? `:${row.targetPort}` : ""}` : "—"}
                    </TableCell>
                    <TableCell className="font-mono text-[11px]">
                      {row.statusCode ?? "—"}
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-muted-foreground">
                      {row.clientIp || "—"}
                    </TableCell>
                    <TableCell className="max-w-[240px] truncate text-[11px] text-muted-foreground" title={row.reason || row.requestPath || ""}>
                      {row.reason || row.requestPath || "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Compact Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} entries)
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2"
                disabled={pagination.page <= 1 || loadingLogs}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2"
                disabled={pagination.page >= pagination.totalPages || loadingLogs}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </CardContainer>
  )
}
