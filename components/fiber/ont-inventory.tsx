"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import {
  Activity,
  AlertTriangle,
  Cable,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Eye,
  Radio,
  RefreshCw,
  Search,
  Signal,
  Thermometer,
  UserCheck,
  WifiOff,
  X,
} from "lucide-react"
import { apiRequest } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"

type OntCustomer = {
  id: number
  customerUniqueId?: string
  status?: string
  name?: string
  phoneNumber?: string | null
  address?: string | null
  username?: string | null
  planName?: string | null
  splitterName?: string | null
  splitterPort?: string | null
  vlanId?: string | null
  lead?: { phoneNumber?: string }
}

type Ont = {
  id: number
  ontId: string
  serialNumber: string
  asciiSerial?: string | null
  macAddress?: string | null
  ipAddress?: string | null
  vendor?: string | null
  model?: string | null
  description?: string | null
  status: string
  servicePort: string
  fsp?: string | null
  rxPower?: number | null
  txPower?: number | null
  oltRxPower?: number | null
  temperature?: number | null
  voltage?: string | null
  biasCurrent?: string | null
  distance?: number | null
  uptime?: string | null
  lastOnline?: string | null
  lastSync?: string | null
  olt: { id: number; name: string; ipAddress: string; vendor?: string; model?: string }
  ontDetails?: {
    fsp?: string
    runState?: string
    configState?: string
    matchState?: string
    lastUpTime?: string
    lastDownTime?: string
    lastDownCause?: string
    lineProfileName?: string
    serviceProfileName?: string
    opticalDiagnostics?: Record<string, any>
  } | null
  customer?: OntCustomer | null
}

type OltOption = {
  id: number
  name: string
  ipAddress: string
  vendor?: string
  model?: string
  status?: string
}

type Response = {
  success: boolean
  data: Ont[]
  olts?: OltOption[]
  assignedCount?: number
  weakSignalCount?: number
  pagination: { page: number; limit: number; total: number; pages: number }
  summary: Array<{ status: string; count: number }>
}

function rxTone(rx?: number | null) {
  if (rx === null || rx === undefined) return "text-muted-foreground"
  if (rx < -27) return "text-rose-600 dark:text-rose-400 font-semibold"
  if (rx < -24) return "text-amber-600 dark:text-amber-400 font-semibold"
  return "text-emerald-600 dark:text-emerald-400 font-semibold"
}

export function OntInventory() {
  const { formatDateTime } = useCalendarSystem()
  const [records, setRecords] = useState<Ont[]>([])
  const [olts, setOlts] = useState<OltOption[]>([])
  const [pageSize, setPageSize] = useState(10)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 })
  const [summary, setSummary] = useState<Response["summary"]>([])
  const [assignedCount, setAssignedCount] = useState(0)
  const [weakSignalCount, setWeakSignalCount] = useState(0)
  const [search, setSearch] = useState("")
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState("all")
  const [oltId, setOltId] = useState("all")
  const [assignmentFilter, setAssignmentFilter] = useState<"all" | "assigned" | "unassigned">("all")
  const [selectedOnt, setSelectedOnt] = useState<Ont | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = useCallback(async (page = 1) => {
    try {
      setLoading(true)
      const params = new URLSearchParams({ page: String(page), limit: String(pageSize), status })
      if (query) params.set("search", query)
      if (oltId && oltId !== "all") params.set("oltId", oltId)
      const response = await apiRequest<Response>(`/network-operations/onts?${params}`, { suppressToast: true })
      setRecords(response.data || [])
      if (Array.isArray(response.olts)) setOlts(response.olts)
      setPagination(response.pagination || { page: 1, limit: pageSize, total: 0, pages: 1 })
      setSummary(response.summary || [])
      setAssignedCount(Number(response.assignedCount || 0))
      setWeakSignalCount(Number(response.weakSignalCount || 0))
      setError("")
    } catch (cause: any) {
      setError(cause?.message || "ONU inventory could not be loaded.")
    } finally {
      setLoading(false)
    }
  }, [query, status, oltId, pageSize])

  useEffect(() => {
    void load(1)
  }, [load])

  const total = summary.reduce((sum, item) => sum + item.count, 0)
  const onlineCount = summary.find((s) => String(s.status).toLowerCase() === "online")?.count || 0
  const offlineCount = summary.find((s) => String(s.status).toLowerCase() === "offline")?.count || 0

  const displayedRecords = records.filter((ont) => {
    if (assignmentFilter === "assigned") return Boolean(ont.customer)
    if (assignmentFilter === "unassigned") return !ont.customer
    return true
  })

  return (
    <div className="w-full space-y-4">
      {/* KPI Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="border-l-4 border-l-indigo-500">
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Total ONUs</div>
              <div className="mt-1 text-2xl font-bold font-data">{total}</div>
            </div>
            <div className="h-9 w-9 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Cpu className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-emerald-500">
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Online</div>
              <div className="mt-1 text-2xl font-bold font-data text-emerald-600 dark:text-emerald-400">{onlineCount}</div>
            </div>
            <div className="h-9 w-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-rose-500">
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Offline</div>
              <div className="mt-1 text-2xl font-bold font-data text-rose-600 dark:text-rose-400">{offlineCount}</div>
            </div>
            <div className="h-9 w-9 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <WifiOff className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-sky-500">
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Assigned (Page)</div>
              <div className="mt-1 text-2xl font-bold font-data text-sky-600 dark:text-sky-400">{assignedCount}</div>
            </div>
            <div className="h-9 w-9 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <UserCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Weak Optical</div>
              <div className="mt-1 text-2xl font-bold font-data text-amber-600 dark:text-amber-400">{weakSignalCount}</div>
            </div>
            <div className="h-9 w-9 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Inventory Table */}
      <Card>
        <CardHeader className="p-3.5 border-b">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CardTitle className="text-sm font-semibold">ONU / ONT Optical Inventory</CardTitle>
              <Badge variant="outline" className="text-[11px]">{displayedRecords.length} shown</Badge>
            </div>
            <div className="flex flex-wrap flex-1 justify-end gap-2">
              <form
                className="relative min-w-[200px] max-w-xs flex-1"
                onSubmit={(event) => {
                  event.preventDefault()
                  setQuery(search.trim())
                }}
              >
                <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
                <Input
                  className="h-9 pl-8 text-xs"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Serial (ASCII/Hex), Port, IP, Description…"
                />
              </form>
              <Select value={oltId} onValueChange={setOltId}>
                <SelectTrigger className="h-9 w-44 text-xs">
                  <SelectValue placeholder="All OLTs" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All OLTs ({olts.length})</SelectItem>
                  {olts.map((o) => (
                    <SelectItem key={o.id} value={String(o.id)}>
                      {o.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="h-9 w-28 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All status</SelectItem>
                  {summary.map((item) => (
                    <SelectItem key={item.status} value={item.status}>
                      {item.status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={assignmentFilter} onValueChange={(v: any) => setAssignmentFilter(v)}>
                <SelectTrigger className="h-9 w-32 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All ONUs</SelectItem>
                  <SelectItem value="assigned">Assigned</SelectItem>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                </SelectContent>
              </Select>
              <Button size="icon" variant="outline" className="h-9 w-9" onClick={() => load(pagination.page)} title="Refresh inventory">
                <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {error && (
            <div className="m-3 rounded-md border border-destructive/30 bg-destructive/5 p-2.5 text-xs text-destructive">
              {error}
            </div>
          )}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="whitespace-nowrap">
                  <TableHead>ONU Serial / ID</TableHead>
                  <TableHead>OLT / PON Port</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Optical (RX / TX / OLT)</TableHead>
                  <TableHead>Assigned Customer</TableHead>
                  <TableHead>Last Sync</TableHead>
                  <TableHead className="text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayedRecords.length ? (
                  displayedRecords.map((ont) => {
                    const isOnline = String(ont.status).toLowerCase() === "online"
                    return (
                      <TableRow key={ont.id} className="hover:bg-muted/40">
                        <TableCell>
                          <div className="font-mono text-xs font-semibold">
                            {ont.asciiSerial || ont.serialNumber}
                          </div>
                          <div className="font-mono text-[10px] text-muted-foreground">
                            {ont.asciiSerial && ont.asciiSerial !== ont.serialNumber ? `${ont.serialNumber} · ` : ""}
                            ID {ont.ontId}
                            {ont.description ? ` · ${ont.description}` : ""}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-medium">{ont.olt.name}</div>
                          <div className="font-mono text-[10px] text-muted-foreground">
                            {ont.fsp || ont.servicePort} · {ont.olt.ipAddress}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              isOnline
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[10px]"
                                : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30 text-[10px]"
                            }
                          >
                            {ont.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-[11px] whitespace-nowrap">
                          <div className={rxTone(ont.rxPower)}>
                            RX: {ont.rxPower !== null && ont.rxPower !== undefined ? `${Number(ont.rxPower).toFixed(2)} dBm` : "—"}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            TX: {ont.txPower !== null && ont.txPower !== undefined ? `${Number(ont.txPower).toFixed(2)} dBm` : "—"}
                            {ont.oltRxPower !== null && ont.oltRxPower !== undefined ? ` · OLT: ${Number(ont.oltRxPower).toFixed(2)} dBm` : ""}
                            {ont.distance !== null && ont.distance !== undefined ? ` · ${ont.distance} m` : ""}
                          </div>
                        </TableCell>
                        <TableCell>
                          {ont.customer ? (
                            <div className="space-y-0.5">
                              <Link
                                href={`/customers/${ont.customer.id}`}
                                className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
                              >
                                {ont.customer.name}
                                <ExternalLink className="h-3 w-3" />
                              </Link>
                              <div className="text-[10px] font-mono text-muted-foreground">
                                {ont.customer.customerUniqueId}
                                {ont.customer.username ? ` · ${ont.customer.username}` : ""}
                                {ont.customer.phoneNumber ? ` · ${ont.customer.phoneNumber}` : ""}
                              </div>
                              {(ont.customer.planName || ont.customer.splitterName) && (
                                <div className="text-[10px] text-muted-foreground truncate max-w-[220px]">
                                  {ont.customer.planName || ""}
                                  {ont.customer.splitterName ? ` · ${ont.customer.splitterName}${ont.customer.splitterPort ? ` (P${ont.customer.splitterPort})` : ""}` : ""}
                                </div>
                              )}
                            </div>
                          ) : (
                            <Badge variant="outline" className="text-[10px] text-muted-foreground">
                              Unassigned
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {ont.lastSync ? formatDateTime(ont.lastSync) : "Never"}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-[11px] gap-1"
                              onClick={() => setSelectedOnt(ont)}
                            >
                              <Eye className="h-3 w-3" /> Inspect
                            </Button>
                            <Link href={`/tr069/device/${encodeURIComponent(ont.asciiSerial || ont.serialNumber)}`}>
                              <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" title="Open in TR-069 ACS">
                                <Radio className="h-3.5 w-3.5" />
                              </Button>
                            </Link>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                      {loading ? "Loading ONUs…" : "No matching ONUs."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t p-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))}>
                <SelectTrigger className="h-8 w-20 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[10, 25, 50, 100].map((n) => (
                    <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span>
                Showing {pagination.total === 0 ? 0 : (pagination.page - 1) * pageSize + 1}–{Math.min(pagination.page * pageSize, pagination.total)} of {pagination.total} ONUs
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="outline" className="h-8 px-2.5" disabled={pagination.page <= 1 || loading} onClick={() => load(1)}>
                First
              </Button>
              <Button size="sm" variant="outline" className="h-8 px-2.5" disabled={pagination.page <= 1 || loading} onClick={() => load(pagination.page - 1)}>
                Previous
              </Button>
              <span className="px-2 font-medium text-foreground">
                Page {pagination.page} of {Math.max(pagination.pages, 1)}
              </span>
              <Button size="sm" variant="outline" className="h-8 px-2.5" disabled={pagination.page >= pagination.pages || loading} onClick={() => load(pagination.page + 1)}>
                Next
              </Button>
              <Button size="sm" variant="outline" className="h-8 px-2.5" disabled={pagination.page >= pagination.pages || loading} onClick={() => load(Math.max(pagination.pages, 1))}>
                Last
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Rich ONT & Customer Details Inspector Dialog */}
      <Dialog open={Boolean(selectedOnt)} onOpenChange={(o) => !o && setSelectedOnt(null)}>
        <DialogContent className="max-w-2xl">
          {selectedOnt && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-primary" />
                  <span>{selectedOnt.asciiSerial || selectedOnt.serialNumber}</span>
                  <Badge
                    variant="outline"
                    className={
                      String(selectedOnt.status).toLowerCase() === "online"
                        ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                        : "bg-rose-500/10 text-rose-600 border-rose-500/30"
                    }
                  >
                    {selectedOnt.status}
                  </Badge>
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4 text-xs">
                {/* Optical Diagnostics Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-lg border bg-muted/20 p-2.5">
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1"><Signal className="h-3 w-3" /> ONT RX</div>
                    <div className={`text-sm font-mono mt-1 ${rxTone(selectedOnt.rxPower)}`}>
                      {selectedOnt.rxPower != null ? `${Number(selectedOnt.rxPower).toFixed(2)} dBm` : "—"}
                    </div>
                  </div>
                  <div className="rounded-lg border bg-muted/20 p-2.5">
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1"><Activity className="h-3 w-3" /> ONT TX</div>
                    <div className="text-sm font-mono font-semibold mt-1 text-sky-600 dark:text-sky-400">
                      {selectedOnt.txPower != null ? `${Number(selectedOnt.txPower).toFixed(2)} dBm` : "—"}
                    </div>
                  </div>
                  <div className="rounded-lg border bg-muted/20 p-2.5">
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1"><Cable className="h-3 w-3" /> OLT RX</div>
                    <div className="text-sm font-mono font-semibold mt-1">
                      {selectedOnt.oltRxPower != null ? `${Number(selectedOnt.oltRxPower).toFixed(2)} dBm` : "—"}
                    </div>
                  </div>
                  <div className="rounded-lg border bg-muted/20 p-2.5">
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1"><Thermometer className="h-3 w-3" /> Temp / Dist</div>
                    <div className="text-sm font-mono font-semibold mt-1">
                      {selectedOnt.temperature != null ? `${selectedOnt.temperature}°C` : "—"} · {selectedOnt.distance != null ? `${selectedOnt.distance}m` : "—"}
                    </div>
                  </div>
                </div>

                {/* Hardware & OLT Details */}
                <div className="rounded-lg border p-3 grid grid-cols-2 gap-x-6 gap-y-1.5">
                  <span className="text-muted-foreground">Hex Serial</span>
                  <span className="font-mono text-right">{selectedOnt.serialNumber}</span>
                  <span className="text-muted-foreground">ASCII Serial</span>
                  <span className="font-mono text-right">{selectedOnt.asciiSerial || "—"}</span>
                  <span className="text-muted-foreground">OLT / Management IP</span>
                  <span className="font-mono text-right">{selectedOnt.olt.name} ({selectedOnt.olt.ipAddress})</span>
                  <span className="text-muted-foreground">F/S/P &amp; ONT ID</span>
                  <span className="font-mono text-right">{selectedOnt.fsp || selectedOnt.servicePort} · ID {selectedOnt.ontId}</span>
                  <span className="text-muted-foreground">Voltage / Bias Current</span>
                  <span className="font-mono text-right">{selectedOnt.voltage || "—"} / {selectedOnt.biasCurrent || "—"}</span>
                  <span className="text-muted-foreground">Run / Config State</span>
                  <span className="font-mono text-right">{selectedOnt.ontDetails?.runState || selectedOnt.status} / {selectedOnt.ontDetails?.configState || "—"}</span>
                  {selectedOnt.ontDetails?.lastDownCause && (
                    <>
                      <span className="text-muted-foreground">Last Down Cause</span>
                      <span className="font-mono text-right text-amber-600">{selectedOnt.ontDetails.lastDownCause}</span>
                    </>
                  )}
                  <span className="text-muted-foreground">Description</span>
                  <span className="text-right truncate">{selectedOnt.description || "—"}</span>
                </div>

                {/* Linked Customer Details */}
                <div className="rounded-lg border p-3 space-y-2">
                  <div className="font-semibold text-xs flex items-center justify-between">
                    <span className="flex items-center gap-1.5"><UserCheck className="h-3.5 w-3.5 text-primary" /> Assigned Customer</span>
                    {selectedOnt.customer && (
                      <Link href={`/customers/${selectedOnt.customer.id}`}>
                        <Button size="sm" className="h-7 text-xs gap-1">
                          <ExternalLink className="h-3 w-3" /> Open Customer Profile
                        </Button>
                      </Link>
                    )}
                  </div>
                  {selectedOnt.customer ? (
                    <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                      <span className="text-muted-foreground">Customer Name</span>
                      <span className="font-semibold text-right">{selectedOnt.customer.name}</span>
                      <span className="text-muted-foreground">Customer ID / Username</span>
                      <span className="font-mono text-right">{selectedOnt.customer.customerUniqueId} · {selectedOnt.customer.username || "—"}</span>
                      <span className="text-muted-foreground">Phone</span>
                      <span className="font-mono text-right">{selectedOnt.customer.phoneNumber || "—"}</span>
                      <span className="text-muted-foreground">Plan</span>
                      <span className="text-right">{selectedOnt.customer.planName || "—"}</span>
                      <span className="text-muted-foreground">Splitter / Port</span>
                      <span className="font-mono text-right">
                        {selectedOnt.customer.splitterName ? `${selectedOnt.customer.splitterName}${selectedOnt.customer.splitterPort ? ` (Port ${selectedOnt.customer.splitterPort})` : ""}` : "—"}
                      </span>
                      <span className="text-muted-foreground">Address</span>
                      <span className="text-right truncate">{selectedOnt.customer.address || "—"}</span>
                    </div>
                  ) : (
                    <p className="text-muted-foreground">This ONT is not currently linked to any customer record.</p>
                  )}
                </div>

                <div className="flex justify-end gap-2">
                  <Link href={`/tr069/device/${encodeURIComponent(selectedOnt.asciiSerial || selectedOnt.serialNumber)}`}>
                    <Button size="sm" variant="outline" className="gap-1.5">
                      <Radio className="h-3.5 w-3.5" /> Open in TR-069 ACS
                    </Button>
                  </Link>
                  <Button size="sm" variant="secondary" onClick={() => setSelectedOnt(null)}>
                    Close
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
