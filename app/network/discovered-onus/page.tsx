"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Loader2,
  Radar,
  RefreshCw,
  Router,
  Search,
  Server,
} from "lucide-react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { apiRequest } from "@/lib/api"
import { toast } from "react-hot-toast"

interface OltItem {
  id: number
  name: string
  ipAddress: string
  vendor?: string
  model?: string
  status?: string
}

interface DiscoveredOnu {
  fsp: string
  sn: string
  asciiSn?: string
  vendor?: string
  model?: string
  equipmentId?: string
  softwareVersion?: string
  autofindTime?: string
  password?: string
  raw?: any
}

function toAsciiSn(sn: string): string {
  const compact = String(sn || "").trim().toUpperCase().replace(/[:\-.\s]/g, "")
  if (/^[0-9A-F]{16}$/.test(compact)) {
    try {
      let ascii = ""
      for (let i = 0; i < 8; i += 2) {
        ascii += String.fromCharCode(parseInt(compact.slice(i, i + 2), 16))
      }
      if (/^[A-Z0-9]{4}$/.test(ascii)) return ascii + compact.slice(8)
    } catch {}
  }
  return sn
}

function normalizeAutofindResponse(payload: any): DiscoveredOnu[] {
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload?.onts)
        ? payload.onts
        : Array.isArray(payload?.result)
          ? payload.result
          : []
  return list
    .filter((item: any) => item && typeof item === "object")
    .map((item: any) => {
      const fsp =
        item.fsp ||
        item.port ||
        item.ponPort ||
        (item.frame !== undefined && item.slot !== undefined && item.port !== undefined
          ? `${item.frame}/${item.slot}/${item.port}`
          : "—")
      const sn = String(item.sn || item.serial || item.serialNumber || item.ontSn || item.mac || "").trim()
      return {
        fsp: String(fsp),
        sn,
        asciiSn: toAsciiSn(sn),
        vendor: item.vendor || item.vendorId || item.ontVendor || "—",
        model: item.model || item.equipmentId || item.ontEquipmentId || "—",
        equipmentId: item.equipmentId || item.ontEquipmentId || "—",
        softwareVersion: item.softwareVersion || item.ontMainSoftVersion || "—",
        autofindTime: item.autofindTime || item.discoveredAt || item.time || "—",
        password: item.password || item.loid || "",
        raw: item,
      }
    })
    .filter((item: DiscoveredOnu) => Boolean(item.sn))
}

export default function DiscoveredOnusPage() {
  const [olts, setOlts] = useState<OltItem[]>([])
  const [selectedOltId, setSelectedOltId] = useState<string>("")
  const [discovered, setDiscovered] = useState<DiscoveredOnu[]>([])
  const [loadingOlts, setLoadingOlts] = useState(true)
  const [scanning, setScanning] = useState(false)
  const [search, setSearch] = useState("")
  const [scanError, setScanError] = useState<string | null>(null)
  const [lastScannedAt, setLastScannedAt] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        setLoadingOlts(true)
        const res = await apiRequest<any>("/olt", { suppressToast: true })
        const list: OltItem[] = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : []
        if (!active) return
        setOlts(list)
        const firstOnline = list.find((o) => String(o.status || "").toLowerCase() === "online") || list[0]
        if (firstOnline) setSelectedOltId(String(firstOnline.id))
      } catch (err: any) {
        if (active) toast.error(err?.message || "Could not load OLT list")
      } finally {
        if (active) setLoadingOlts(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const runAutofind = useCallback(async (oltIdStr: string) => {
    if (!oltIdStr) return
    setScanning(true)
    setScanError(null)
    try {
      const res = await apiRequest<any>(`/device/${oltIdStr}/action`, {
        method: "POST",
        body: JSON.stringify({ action: "autofind", params: [] }),
        suppressToast: true,
      })
      const items = normalizeAutofindResponse(res?.data ?? res)
      setDiscovered(items)
      setLastScannedAt(new Date().toLocaleTimeString())
      if (items.length > 0) {
        toast.success(`Discovered ${items.length} unconfigured ONU(s) on selected OLT`)
      } else {
        toast.success("Autofind completed — no unconfigured ONUs waiting on this OLT")
      }
    } catch (err: any) {
      setDiscovered([])
      setScanError(err?.message || "Could not connect to OLT for live autofind scan.")
    } finally {
      setScanning(false)
    }
  }, [])

  useEffect(() => {
    if (selectedOltId) {
      void runAutofind(selectedOltId)
    }
  }, [selectedOltId, runAutofind])

  const selectedOlt = olts.find((o) => String(o.id) === selectedOltId) || null
  const q = search.trim().toLowerCase()
  const filtered = discovered.filter((d) => {
    if (!q) return true
    return (
      d.sn.toLowerCase().includes(q) ||
      String(d.asciiSn || "").toLowerCase().includes(q) ||
      d.fsp.toLowerCase().includes(q) ||
      String(d.vendor || "").toLowerCase().includes(q) ||
      String(d.model || "").toLowerCase().includes(q)
    )
  })

  return (
    <DashboardLayout>
      <div className="w-full space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Radar className="h-6 w-6 text-primary" /> Discovered / Autofind ONUs
            </h1>
            <p className="text-sm text-muted-foreground">
              Select an OLT to run live GPON/EPON autofind and discover unconfigured ONUs ready for provisioning.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={selectedOltId} onValueChange={setSelectedOltId} disabled={loadingOlts || scanning}>
              <SelectTrigger className="w-64 h-9 text-xs">
                <SelectValue placeholder={loadingOlts ? "Loading OLTs…" : "Select OLT to scan"} />
              </SelectTrigger>
              <SelectContent>
                {olts.map((o) => (
                  <SelectItem key={o.id} value={String(o.id)}>
                    {o.name} ({o.ipAddress}) {o.vendor ? `· ${o.vendor}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              className="h-9 gap-1.5"
              onClick={() => void runAutofind(selectedOltId)}
              disabled={!selectedOltId || scanning}
            >
              {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {scanning ? "Scanning OLT…" : "Scan Autofind ONUs"}
            </Button>
          </div>
        </div>

        {/* Selected OLT Summary Strip */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-l-4 border-l-indigo-500">
            <CardContent className="p-3.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Selected OLT</div>
                <div className="mt-1 text-sm font-bold truncate max-w-[180px]">{selectedOlt?.name || "None"}</div>
                <div className="text-[11px] font-mono text-muted-foreground">{selectedOlt?.ipAddress || "—"}</div>
              </div>
              <Server className="h-5 w-5 text-indigo-500 shrink-0" />
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-emerald-500">
            <CardContent className="p-3.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Discovered ONUs</div>
                <div className="mt-1 text-2xl font-bold font-data text-emerald-600 dark:text-emerald-400">{discovered.length}</div>
              </div>
              <Cpu className="h-5 w-5 text-emerald-500 shrink-0" />
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-sky-500">
            <CardContent className="p-3.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">OLT Vendor / Model</div>
                <div className="mt-1 text-sm font-semibold">{selectedOlt?.vendor || "—"} {selectedOlt?.model || ""}</div>
              </div>
              <Router className="h-5 w-5 text-sky-500 shrink-0" />
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-amber-500">
            <CardContent className="p-3.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Last Scan</div>
                <div className="mt-1 text-sm font-mono font-semibold">{lastScannedAt || (scanning ? "Scanning…" : "—")}</div>
              </div>
              <CheckCircle2 className="h-5 w-5 text-amber-500 shrink-0" />
            </CardContent>
          </Card>
        </div>

        {/* Discovered ONUs Table */}
        <Card>
          <CardHeader className="p-3.5 border-b flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-sm font-semibold">
              Autofind Unconfigured ONUs ({filtered.length})
            </CardTitle>
            <div className="flex items-center gap-2">
              <div className="relative w-64">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter SN, F/S/P, vendor, model…"
                  className="h-8 pl-8 text-xs"
                />
              </div>
              <Link href="/network/onts">
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1">
                  <ExternalLink className="h-3 w-3" /> All ONUs
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {scanError && (
              <div className="m-3 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{scanError}</span>
              </div>
            )}
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>F/S/P Port</TableHead>
                    <TableHead>Serial Number (ASCII / Hex)</TableHead>
                    <TableHead>Vendor / Equipment Model</TableHead>
                    <TableHead>Firmware / Software</TableHead>
                    <TableHead>Autofind Time</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {scanning ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-28 text-center text-muted-foreground">
                        <Loader2 className="h-5 w-5 animate-spin inline mr-2 text-primary" />
                        Running live autofind on {selectedOlt?.name || "selected OLT"}…
                      </TableCell>
                    </TableRow>
                  ) : filtered.length > 0 ? (
                    filtered.map((onu, idx) => (
                      <TableRow key={`${onu.fsp}-${onu.sn}-${idx}`}>
                        <TableCell className="font-mono text-xs font-semibold">{onu.fsp}</TableCell>
                        <TableCell>
                          <div className="font-mono text-xs font-semibold">{onu.asciiSn || onu.sn}</div>
                          {onu.asciiSn && onu.asciiSn !== onu.sn && (
                            <div className="font-mono text-[10px] text-muted-foreground">{onu.sn}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="font-medium">{onu.vendor}</span>
                          {onu.model && onu.model !== "—" && (
                            <span className="text-muted-foreground"> · {onu.model}</span>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">{onu.softwareVersion}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">{onu.autofindTime}</TableCell>
                        <TableCell className="text-right">
                          <Link href={`/fiber/olt?oltId=${selectedOltId}&autofindSn=${encodeURIComponent(onu.sn)}&fsp=${encodeURIComponent(onu.fsp)}`}>
                            <Button size="sm" variant="outline" className="h-7 text-xs gap-1">
                              Provision on OLT
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={6} className="h-28 text-center text-muted-foreground text-xs">
                        No unconfigured ONUs discovered on {selectedOlt?.name || "this OLT"}. Connect a new ONT and click &ldquo;Scan Autofind ONUs&rdquo;.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
