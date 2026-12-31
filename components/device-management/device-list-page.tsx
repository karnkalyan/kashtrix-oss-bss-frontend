"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Edit,
  ExternalLink,
  Flame,
  HardDrive,
  Layers,
  Loader2,
  MoreHorizontal,
  Network,
  Plus,
  RefreshCw,
  Router,
  Search,
  Server,
  Shield,
  Terminal as TerminalIcon,
  Trash2,
  WifiOff,
  Wrench,
} from "lucide-react"
import toast from "react-hot-toast"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/contexts/AuthContext"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"
import { DEVICE_TYPES, deviceApi, type DeviceType, type ManagedDevice } from "@/lib/device-management"
import { DeviceForm } from "./device-form"
import { DeviceStatusBadge } from "./device-status-badge"
import { XTermTerminal } from "@/components/terminal/xterm-terminal"
import {
  CustomerStyleChartsRow,
  CustomerStyleKpiCard,
  CustomerStylePageBanner,
} from "@/components/ui/customer-style-kit"

type CategoryKey = "all" | "olt" | "router" | "switch" | "firewall" | "server"

const CATEGORIES: Array<{ key: CategoryKey; label: string; icon: any; types: DeviceType[] }> = [
  { key: "all", label: "All Categories", icon: Layers, types: [] },
  { key: "olt", label: "OLTs", icon: Cpu, types: ["huawei-olt", "nokia-olt", "bdcom", "cdata", "vsol"] },
  { key: "router", label: "Routers & BNG", icon: Router, types: ["mikrotik", "nokia-bng", "juniper-bras"] },
  { key: "switch", label: "Switches", icon: Network, types: ["cisco", "juniper-switch"] },
  { key: "firewall", label: "Firewalls", icon: Shield, types: ["fortiget-firewall", "alto-palo", "sophos"] },
  { key: "server", label: "Servers", icon: HardDrive, types: ["linux-server"] },
]

function getCategoryForType(dt: string): CategoryKey {
  for (const cat of CATEGORIES) {
    if (cat.types.includes(dt as DeviceType)) return cat.key
  }
  return "server"
}

export function DeviceListPage({ deviceType }: { deviceType?: DeviceType }) {
  const { formatDateTime } = useCalendarSystem()
  const definition = deviceType
    ? DEVICE_TYPES[deviceType]
    : { label: "All Managed Devices", vendor: "network" }
  const { user, hasPermission } = useAuth()
  const [rows, setRows] = useState<ManagedDevice[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")
  const [category, setCategory] = useState<CategoryKey>("all")
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [editing, setEditing] = useState<ManagedDevice | null | undefined>(undefined)
  const [addTypePicker, setAddTypePicker] = useState<DeviceType>("huawei-olt")
  const [terminalDevice, setTerminalDevice] = useState<ManagedDevice | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const privileged = ["Administrator", "Global Manager", "Branch Admin", "Technical"].includes(user?.role?.name || "")
  const can = (permission: string) => privileged || hasPermission(permission)

  const load = useCallback(async () => {
    try {
      setLoading(true)
      setError("")
      // Fetch full list for accurate category counts & client-side category/type filtering
      const response = await deviceApi.list({
        deviceType,
        search: search || undefined,
        status: status === "all" ? undefined : status,
        page: 1,
        limit: 500,
        sortBy: "name",
        sortOrder: "asc",
      })
      setRows(response.data.items || [])
    } catch (err: any) {
      setError(err.message || "Could not load devices")
    } finally {
      setLoading(false)
    }
  }, [deviceType, search, status])

  useEffect(() => {
    if (!deviceType) return
    try {
      localStorage.setItem("device-management:last-device-type", deviceType)
    } catch {}
  }, [deviceType])

  useEffect(() => {
    const timer = setTimeout(() => void load(), 200)
    return () => clearTimeout(timer)
  }, [load])

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryKey, number> = { all: rows.length, olt: 0, router: 0, switch: 0, firewall: 0, server: 0 }
    for (const r of rows) {
      counts[getCategoryForType(r.deviceType)] += 1
    }
    return counts
  }, [rows])

  const filteredRows = useMemo(() => {
    return rows.filter((d) => {
      if (!deviceType && category !== "all") {
        const catDef = CATEGORIES.find((c) => c.key === category)
        if (catDef && !catDef.types.includes(d.deviceType)) return false
      }
      if (!deviceType && typeFilter !== "all" && d.deviceType !== typeFilter) return false
      return true
    })
  }, [rows, deviceType, category, typeFilter])

  const pages = Math.max(1, Math.ceil(filteredRows.length / pageSize))
  const safePage = Math.min(page, pages)
  const paginatedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize)

  const summary = useMemo(() => {
    return {
      total: filteredRows.length,
      online: filteredRows.filter((d) => d.status === "online").length,
      offline: filteredRows.filter((d) => d.status === "offline" || d.status === "failure").length,
      maintenance: filteredRows.filter((d) => d.status === "maintenance").length,
    }
  }, [filteredRows])

  const mutate = async (action: () => Promise<any>, message: string) => {
    try {
      await action()
      toast.success(message)
      await load()
    } catch (err: any) {
      toast.error(err.message || "Operation failed")
    }
  }

  const rememberDeviceType = (device: ManagedDevice) => {
    try {
      localStorage.setItem("device-management:last-device-type", device.deviceType)
    } catch {}
  }

  const open = (device: ManagedDevice) => {
    rememberDeviceType(device)
    window.open(
      `/network-admin/devices/${device.id}/overview?deviceType=${encodeURIComponent(device.deviceType)}`,
      "_blank",
      "noopener,noreferrer"
    )
  }

  const openTerminal = (device: ManagedDevice) => {
    rememberDeviceType(device)
    setTerminalDevice(device)
  }

  const bulk = async () => {
    try {
      setRefreshing(true)
      await deviceApi.bulkRefresh(filteredRows.map((row) => row.id))
      toast.success("Status refresh completed")
      await load()
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <CustomerStylePageBanner
          title={definition.label}
          subtitle={`${summary.total} registered ${definition.vendor} device${summary.total === 1 ? "" : "s"} grouped by category & protocol health.`}
          tone="violet"
          variant="server"
          badge={
            <Badge className="bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800">
              {summary.online}/{summary.total} Online
            </Badge>
          }
          actions={
            <>
              <Button variant="outline" size="sm" onClick={bulk} disabled={refreshing || !filteredRows.length}>
                {refreshing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                Refresh Status
              </Button>
              {can("devices_create") && (
                <Button size="sm" onClick={() => setEditing(null)}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add Device
                </Button>
              )}
            </>
          }
        />

        {/* Customer-Style Animated KPI Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <CustomerStyleKpiCard
            label="Total Devices"
            value={summary.total}
            sublabel="All monitored inventory"
            tone="violet"
            variant="server"
            active={status === "all"}
            onClick={() => { setStatus("all"); setPage(1) }}
            sparkline={[Math.max(1, summary.total - 4), Math.max(1, summary.total - 2), summary.total, summary.total]}
          />
          <CustomerStyleKpiCard
            label="Online"
            value={summary.online}
            percent={summary.total > 0 ? Math.round((summary.online / summary.total) * 100) : 0}
            sublabel="Reachable via SSH / SNMP / API"
            tone="emerald"
            variant="check"
            active={status === "online"}
            onClick={() => { setStatus("online"); setPage(1) }}
          />
          <CustomerStyleKpiCard
            label="Offline / Failure"
            value={summary.offline}
            percent={summary.total > 0 ? Math.round((summary.offline / summary.total) * 100) : 0}
            sublabel="Requires inspection"
            tone="rose"
            variant="alert"
            active={status === "offline"}
            onClick={() => { setStatus("offline"); setPage(1) }}
          />
          <CustomerStyleKpiCard
            label="Maintenance"
            value={summary.maintenance}
            percent={summary.total > 0 ? Math.round((summary.maintenance / summary.total) * 100) : 0}
            sublabel="Scheduled maintenance"
            tone="amber"
            variant="wrench"
            active={status === "maintenance"}
            onClick={() => { setStatus("maintenance"); setPage(1) }}
          />
        </div>

        {/* Customer-Style Interactive Charts Row */}
        <CustomerStyleChartsRow
          trendTitle="Device Health Snapshot"
          trendPoints={[
            { label: "Total", value: summary.total },
            { label: "Online", value: summary.online },
            { label: "OLTs", value: categoryCounts.olt },
            { label: "Routers", value: categoryCounts.router },
            { label: "Servers", value: categoryCounts.server },
            { label: "Offline", value: summary.offline },
          ]}
          donutTitle="Protocol & Status Mix"
          donutSlices={[
            { label: "Online", value: summary.online, color: "#10b981" },
            { label: "Offline / Failure", value: summary.offline, color: "#e11d48" },
            { label: "Maintenance", value: summary.maintenance, color: "#f59e0b" },
          ]}
          barTitle="Devices by Category"
          barItems={[
            { label: "Servers", value: categoryCounts.server, color: "#7c3aed" },
            { label: "OLTs", value: categoryCounts.olt, color: "#4f46e5" },
            { label: "Routers & BNG", value: categoryCounts.router, color: "#0891b2" },
            { label: "Switches", value: categoryCounts.switch, color: "#10b981" },
            { label: "Firewalls", value: categoryCounts.firewall, color: "#f59e0b" },
          ]}
        />

        {/* Category Filter Tabs (only on /device-management/all) */}
        {!deviceType && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border bg-card p-1.5">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon
              const active = category === cat.key
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => {
                    setCategory(cat.key)
                    setTypeFilter("all")
                    setPage(1)
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {cat.label}
                  <Badge variant={active ? "secondary" : "outline"} className="ml-0.5 text-[10px] px-1.5 py-0">
                    {categoryCounts[cat.key]}
                  </Badge>
                </button>
              )
            })}
          </div>
        )}

        <Card className="p-4 rounded-2xl shadow-sm">
          <div className="mb-4 flex flex-wrap gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9 h-9"
                placeholder="Search name, host, vendor, model, site…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
              />
            </div>

            {!deviceType && (
              <Select
                value={typeFilter}
                onValueChange={(v) => {
                  setTypeFilter(v)
                  setPage(1)
                }}
              >
                <SelectTrigger className="w-[190px] h-9 text-xs">
                  <SelectValue placeholder="All device types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Device Types</SelectItem>
                  {Object.entries(DEVICE_TYPES).map(([k, def]) => (
                    <SelectItem key={k} value={k}>
                      {def.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-[160px] h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {["online", "offline", "failure", "maintenance"].map((item) => (
                  <SelectItem key={item} value={item} className="capitalize">
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <State icon={<Loader2 className="h-8 w-8 animate-spin" />} text="Loading devices…" />
          ) : error ? (
            <State
              icon={<AlertTriangle className="h-8 w-8 text-destructive" />}
              text={error}
              action={
                <Button variant="outline" onClick={load}>
                  Retry
                </Button>
              }
            />
          ) : !paginatedRows.length ? (
            <State
              icon={<Server className="h-10 w-10" />}
              text="No devices match this filter."
              action={
                can("devices_create") ? (
                  <Button onClick={() => setEditing(null)}>Add the first device</Button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Device</TableHead>
                    <TableHead>Category &amp; Vendor</TableHead>
                    <TableHead>Host / IP</TableHead>
                    <TableHead>Protocol</TableHead>
                    <TableHead>Site</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Checked</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedRows.map((device) => (
                    <TableRow key={device.id} className="cursor-pointer hover:bg-muted/40" onDoubleClick={() => open(device)}>
                      <TableCell>
                        <button className="font-semibold text-primary hover:underline text-left" onClick={() => open(device)}>
                          {device.name}
                          <ExternalLink className="ml-1 inline h-3 w-3" />
                        </button>
                        <div className="text-[11px] text-muted-foreground">{device.model || "Model not set"}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-[10px] font-mono">
                          {DEVICE_TYPES[device.deviceType]?.label || device.deviceType}
                        </Badge>
                        <div className="text-[11px] text-muted-foreground mt-0.5">{device.vendor}</div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{device.host}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px] uppercase">
                          {device.preferredProtocol || device.communicationMethod}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">{device.site || device.location || "—"}</TableCell>
                      <TableCell>
                        <DeviceStatusBadge status={device.status} />
                        <div className="mt-0.5 text-[10px] text-muted-foreground">{device.enabled ? "enabled" : "disabled"}</div>
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        {device.lastCheckedAt ? formatDateTime(device.lastCheckedAt) : "Never"}
                        {device.failureReason && (
                          <div className="text-[10px] text-rose-500 truncate max-w-[180px]" title={device.failureReason}>
                            {device.failureReason}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="icon" variant="ghost">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => open(device)}>
                              <ExternalLink className="mr-2 h-4 w-4" />
                              Open admin panel
                            </DropdownMenuItem>
                            {can("devices_terminal") && (
                              <DropdownMenuItem onClick={() => openTerminal(device)}>
                                <TerminalIcon className="mr-2 h-4 w-4" />
                                Open terminal
                              </DropdownMenuItem>
                            )}
                            {can("devices_update") && (
                              <DropdownMenuItem onClick={() => setEditing(device)}>
                                <Edit className="mr-2 h-4 w-4" />
                                Edit
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => mutate(() => deviceApi.test(device.id), "Connection test completed")}>
                              Test connection
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => mutate(() => deviceApi.refresh(device.id), "Status refreshed")}>
                              Refresh status
                            </DropdownMenuItem>
                            {can("devices_update") && (
                              <>
                                <DropdownMenuItem
                                  onClick={() => {
                                    const reason = window.prompt("Maintenance reason")
                                    if (reason) void mutate(() => deviceApi.maintenance(device.id, reason), "Maintenance enabled")
                                  }}
                                >
                                  <Wrench className="mr-2 h-4 w-4" />
                                  Maintenance
                                </DropdownMenuItem>
                                {device.status === "maintenance" && (
                                  <DropdownMenuItem onClick={() => mutate(() => deviceApi.clearMaintenance(device.id), "Maintenance removed")}>
                                    Remove maintenance
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  onClick={() =>
                                    mutate(() => deviceApi.setEnabled(device.id, !device.enabled), device.enabled ? "Device disabled" : "Device enabled")
                                  }
                                >
                                  {device.enabled ? "Disable" : "Enable"}
                                </DropdownMenuItem>
                              </>
                            )}
                            <DropdownMenuSeparator />
                            {can("devices_delete") && (
                              <DropdownMenuItem
                                className="text-destructive"
                                onClick={() => {
                                  if (window.confirm(`Delete ${device.name}? This action is audited.`)) {
                                    void mutate(() => deviceApi.remove(device.id), "Device deleted")
                                  }
                                }}
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Standard Pagination Bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <Select
                value={String(pageSize)}
                onValueChange={(v) => {
                  setPageSize(Number(v))
                  setPage(1)
                }}
              >
                <SelectTrigger className="h-8 w-20 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[10, 25, 50, 100].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span>
                Showing {filteredRows.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredRows.length)} of {filteredRows.length}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={safePage <= 1} onClick={() => setPage(1)}>
                First
              </Button>
              <Button variant="outline" size="sm" disabled={safePage <= 1} onClick={() => setPage((value) => value - 1)}>
                Previous
              </Button>
              <span className="font-medium text-foreground">
                Page {safePage} of {pages}
              </span>
              <Button variant="outline" size="sm" disabled={safePage >= pages} onClick={() => setPage((value) => value + 1)}>
                Next
              </Button>
              <Button variant="outline" size="sm" disabled={safePage >= pages} onClick={() => setPage(pages)}>
                Last
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <Dialog open={editing !== undefined} onOpenChange={(o) => !o && setEditing(undefined)}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.name}` : `Add ${deviceType ? definition.label : DEVICE_TYPES[addTypePicker].label} device`}</DialogTitle>
            <DialogDescription>Credentials are encrypted and never returned to this browser after saving.</DialogDescription>
          </DialogHeader>
          {!editing && !deviceType && (
            <div className="mb-3 flex items-center gap-3 rounded-lg border bg-muted/30 p-3">
              <span className="text-xs font-semibold">Device Type:</span>
              <Select value={addTypePicker} onValueChange={(v) => setAddTypePicker(v as DeviceType)}>
                <SelectTrigger className="w-64 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(DEVICE_TYPES).map(([k, def]) => (
                    <SelectItem key={k} value={k}>
                      {def.label} ({def.vendor})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <DeviceForm
            deviceType={(editing?.deviceType || deviceType || addTypePicker)!}
            device={editing}
            onCancel={() => setEditing(undefined)}
            onSaved={() => {
              setEditing(undefined)
              void load()
            }}
          />
        </DialogContent>
      </Dialog>

      <DeviceTerminalModal device={terminalDevice} onClose={() => setTerminalDevice(null)} />
    </DashboardLayout>
  )
}

function State({ icon, text, action }: { icon: React.ReactNode; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center text-muted-foreground">
      {icon}
      <p>{text}</p>
      {action}
    </div>
  )
}

const terminalCommands: Partial<Record<DeviceType, string[]>> = {
  cisco: ["show version", "show interfaces status", "show vlan brief", "show ip interface brief"],
  mikrotik: ["/system resource print", "/interface print", "/ip route print"],
  "huawei-olt": ["display version", "display board 0", "display ont info summary 0/0", "display alarm active"],
  "nokia-bng": ["show system information", "show port", "show service active-subscribers"],
  "juniper-switch": ["show version", "show interfaces terse", "show vlans"],
  "juniper-bras": ["show version", "show interfaces terse", "show subscribers summary"],
  "linux-server": ["uptime", "free -m", "ip address"],
}

function DeviceTerminalModal({ device, onClose }: { device: ManagedDevice | null; onClose: () => void }) {
  useEffect(() => {
    if (!device) return
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.fullscreenElement) onClose()
    }
    document.addEventListener("keydown", keydown)
    return () => {
      document.removeEventListener("keydown", keydown)
      document.body.style.overflow = previous
    }
  }, [device, onClose])
  if (!device) return null
  return (
    <div
      className="terminal-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-transparent p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label={`${device.name} SSH Terminal`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="terminal-modal-panel" style={{ width: "calc(100vw - 2rem)", maxWidth: "72rem" }}>
        <XTermTerminal
          key={device.id}
          title={`${device.name} (${device.host})`}
          host={device.host}
          port={device.sshPort || device.managementPort || 22}
          deviceId={device.id}
          resourceType="managed-device"
          autoConnect
          onClose={onClose}
          className="!h-[min(720px,calc(100dvh-4rem))] w-full max-w-full"
          quickCommands={terminalCommands[device.deviceType] || ["show version", "help"]}
        />
      </div>
    </div>
  )
}
