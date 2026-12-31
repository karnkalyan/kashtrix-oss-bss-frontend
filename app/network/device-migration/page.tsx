"use client"

import React, { useCallback, useEffect, useState } from "react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { apiRequest } from "@/lib/api"
import { toast } from "react-hot-toast"
import {
  CustomerStyleChartsRow,
  CustomerStyleKpiCard,
} from "@/components/ui/customer-style-kit"
import { SearchableSelect } from "@/components/ui/searchable-select"
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Copy,
  Download,
  Layers,
  Loader2,
  Pencil,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
} from "lucide-react"

interface OltOption {
  id: number
  name: string
  vendor: string
  model: string
  ipAddress: string
  status: string
  detectedTech: string
  ontCount: number
  serviceBoards: Array<{ id: number; slot: number; type: string; portCount: number; usedPorts: number }>
  profiles: Array<{ id: number; profileId: string; name: string; type: string }>
  vlans: Array<{ id: number; vlanId: number; name?: string | null; gemIndex?: number | null; vlanType?: string | null }>
}

interface FieldSchema {
  key: string
  label: string
  required: boolean
  placeholder?: string
  defaultable?: boolean
  perOnt?: boolean
}

interface ServicePortItem {
  name: string
  vlan: string
  userVlan: string
  gemPort: string
  tagTransform: string
  rxTable?: string
  txTable?: string
  uniPort?: string
}

interface IdentifierResolution {
  serialNumber?: string
  rawResolvedSn?: string
  macAddress?: string
  sourceMacColon?: string
  sourceMacDotted?: string
  tr069Mac?: string
  tr069Sn?: string
  matchType: string
  macOffset?: number
  manufacturer?: string
  modelName?: string
}

interface ResolutionSummary {
  triggered: boolean
  direction: "EPON_TO_GPON" | "GPON_TO_EPON" | "NONE"
  totalChecked: number
  resolvedCount: number
  unresolvedCount: number
  bySource: Record<string, number>
  liveAcsError?: string
}

interface PlannedOnt {
  sourceOntDbId: number
  serialNumber: string
  rawSourceSerial?: string
  snAutoFormatted?: boolean
  macAddress: string
  sourceEponMac?: string
  sourceMacColon?: string
  identifierResolution?: IdentifierResolution | null
  fsp: string
  ontId: string
  lineProfileId: string
  serviceProfileId: string
  gemPort: string
  vlan: string
  servicePorts: ServicePortItem[]
  servicePortSource?: string
  onuProfile: string
  description: string
  sourcePort: string
  sourceStatus: string
  missingFields: string[]
  fieldErrors: string[]
  isValid: boolean
  cliLines: string[]
}

interface MigrationPlan {
  sourceTech: string
  targetTech: string
  schemaKey: string
  schema: {
    label: string
    tech: string
    supportsMultiServicePort?: boolean
    requiresGemPort?: boolean
    requiresServicePorts?: boolean
    fields: FieldSchema[]
  }
  boardWarnings: string[]
  snPattern?: {
    label: string
    defaultFormat: string
    example: string
    altExample?: string
    separator: string
    rule: string
  }
  snAutoFormattedCount?: number
  resolutionSummary?: ResolutionSummary | null
  detectedDefaults?: {
    lineProfileId?: string
    serviceProfileId?: string
    servicePorts?: ServicePortItem[]
  }
  totalOnts: number
  totalServicePorts: number
  readyCount: number
  incompleteCount: number
  allValid: boolean
  plannedOnts: PlannedOnt[]
  generatedCli: string
}

function formatResolutionSource(matchType: string, macOffset?: number): string {
  switch (matchType) {
    case "tr069-exact-mac":
      return "TR-069 Exact MAC"
    case "tr069-sn-tail8":
      return "TR-069 SN Tail"
    case "tr069-mac-offset":
      return `TR-069 MAC (${macOffset && macOffset > 0 ? "+" : ""}${macOffset ?? "±"})`
    case "tr069-by-sn":
      return "TR-069 by PON SN"
    case "customer-device-exact-mac":
      return "Customer Device MAC"
    case "customer-device-sn-tail8":
      return "Customer Device SN Tail"
    case "customer-device-mac-offset":
      return `Customer Device (${macOffset && macOffset > 0 ? "+" : ""}${macOffset ?? "±"})`
    case "customer-device-by-sn":
      return "Customer Device SN"
    case "inventory-exact-mac":
    case "inventory-sn-tail8":
    case "inventory-mac-offset":
    case "inventory-by-sn":
      return "Inventory Match"
    case "live-genieacs-mac":
      return "Live ACS"
    default:
      return matchType
  }
}

interface MigrationJobRow {
  id: number
  sourceVendor: string
  targetVendor: string
  sourceTech: string
  targetTech: string
  mode: string
  totalOnts: number
  migratedCount: number
  failedCount: number
  status: string
  generatedCli?: string | null
  createdAt: string
}

const EMPTY_SERVICE_PORT: ServicePortItem = {
  name: "",
  vlan: "",
  userVlan: "",
  gemPort: "1",
  tagTransform: "translate",
  rxTable: "",
  txTable: "",
}

export default function DeviceMigrationPage() {
  const [olts, setOlts] = useState<OltOption[]>([])
  const [jobs, setJobs] = useState<MigrationJobRow[]>([])
  const [loadingOlts, setLoadingOlts] = useState(true)

  const [sourceOltId, setSourceOltId] = useState<string>("")
  const [targetOltId, setTargetOltId] = useState<string>("")
  const [targetTech, setTargetTech] = useState<string>("AUTO")

  const [defaults, setDefaults] = useState<Record<string, any>>({
    fsp: "",
    lineProfileId: "",
    serviceProfileId: "",
    onuProfile: "",
    autoAssignOntId: false,
    overrideSyncedServicePorts: false,
  })
  const [defaultServicePorts, setDefaultServicePorts] = useState<ServicePortItem[]>([])
  const [servicePortsDirty, setServicePortsDirty] = useState(false)

  const [customOverrides, setCustomOverrides] = useState<Record<string, Record<string, any>>>({})
  const [selectedOntIds, setSelectedOntIds] = useState<number[]>([])

  const [plan, setPlan] = useState<MigrationPlan | null>(null)
  const [validating, setValidating] = useState(false)
  const [queryingLiveAcs, setQueryingLiveAcs] = useState(false)
  const [syncingPorts, setSyncingPorts] = useState(false)
  const [executing, setExecuting] = useState(false)

  // Per-ONT service-ports editor modal
  const [editingPortsOnt, setEditingPortsOnt] = useState<PlannedOnt | null>(null)
  const [editingPortsDraft, setEditingPortsDraft] = useState<ServicePortItem[]>([])

  const loadInitial = useCallback(async () => {
    setLoadingOlts(true)
    try {
      const [oltRes, jobRes] = await Promise.all([
        apiRequest<{ success: boolean; data: OltOption[] }>("/device-migrations/olts", { suppressToast: true }),
        apiRequest<{ success: boolean; data: MigrationJobRow[] }>("/device-migrations/jobs", { suppressToast: true }),
      ])
      setOlts(Array.isArray(oltRes?.data) ? oltRes.data : [])
      setJobs(Array.isArray(jobRes?.data) ? jobRes.data : [])
    } catch (err: any) {
      toast.error(err?.message || "Failed to load OLTs")
    } finally {
      setLoadingOlts(false)
    }
  }, [])

  useEffect(() => {
    void loadInitial()
  }, [loadInitial])

  const runValidation = useCallback(
    async (
      overrideDefaults?: Record<string, any>,
      overrideCustom?: Record<string, Record<string, any>>,
      overrideServicePorts?: ServicePortItem[],
      forceUseServicePorts?: boolean,
      useLiveAcs = false
    ) => {
      if (!sourceOltId || !targetOltId) {
        toast.error("Select both Source OLT and Target OLT first.")
        return
      }
      if (useLiveAcs) setQueryingLiveAcs(true)
      else setValidating(true)
      try {
        const activeSpList = overrideServicePorts ?? defaultServicePorts
        const shouldSendServicePorts = forceUseServicePorts ?? servicePortsDirty
        const payloadDefaults = {
          ...(overrideDefaults ?? defaults),
          ...(shouldSendServicePorts && activeSpList.length > 0 ? { servicePorts: activeSpList } : {}),
        }

        const res = await apiRequest<{ success: boolean; data: MigrationPlan }>("/device-migrations/validate", {
          method: "POST",
          body: JSON.stringify({
            sourceOltId: Number(sourceOltId),
            targetOltId: Number(targetOltId),
            targetTech: targetTech === "AUTO" ? undefined : targetTech,
            selectedOntIds: selectedOntIds.length > 0 ? selectedOntIds : undefined,
            defaults: payloadDefaults,
            customOverrides: overrideCustom ?? customOverrides,
            useLiveAcs,
          }),
        })
        if (res?.data) {
          setPlan(res.data)
          // Persist live ACS resolved serials into customOverrides so Execute keeps them without re-querying ACS
          if (useLiveAcs) {
            const liveHits = (res.data.plannedOnts || []).filter(
              (o) => o.identifierResolution?.matchType === "live-genieacs-mac" && o.serialNumber
            )
            if (liveHits.length > 0) {
              setCustomOverrides((prev) => {
                const next = { ...prev }
                for (const hit of liveHits) {
                  next[String(hit.sourceOntDbId)] = {
                    ...(next[String(hit.sourceOntDbId)] || {}),
                    serialNumber: hit.serialNumber,
                  }
                }
                return next
              })
              toast.success(`Live ACS resolved ${liveHits.length} additional PON Serial Number(s).`)
            } else if (res.data.resolutionSummary?.liveAcsError) {
              toast.error(`Live ACS lookup error: ${res.data.resolutionSummary.liveAcsError}`)
            } else {
              toast("No additional unresolved EPON MACs found in live ACS.")
            }
          }
          // Hydrate detected multi-service-ports on first fetch (before user manually edits them)
          if (!shouldSendServicePorts && Array.isArray(res.data.detectedDefaults?.servicePorts)) {
            setDefaultServicePorts(res.data.detectedDefaults.servicePorts)
          }
        }
      } catch (err: any) {
        toast.error(err?.message || "Validation failed")
      } finally {
        setValidating(false)
        setQueryingLiveAcs(false)
      }
    },
    [sourceOltId, targetOltId, targetTech, selectedOntIds, defaults, customOverrides, defaultServicePorts, servicePortsDirty]
  )

  const handleSyncLiveServicePorts = async () => {
    if (!sourceOltId) {
      toast.error("Select a Source OLT first.")
      return
    }
    setSyncingPorts(true)
    try {
      const res = await apiRequest<{ success: boolean; message?: string; error?: string }>(
        `/device-migrations/source/${sourceOltId}/sync-service-ports`,
        { method: "POST", suppressToast: true }
      )
      if (res?.success) {
        toast.success(res.message || "Synced live service-ports from Source OLT")
        if (targetOltId) {
          await runValidation(defaults, customOverrides, defaultServicePorts, false)
        }
      } else {
        toast.error(res?.error || "Failed to sync live service-ports")
      }
    } catch (err: any) {
      toast.error(err?.message || "SSH service-port sync failed")
    } finally {
      setSyncingPorts(false)
    }
  }

  const handleCustomFieldChange = (ontDbId: number, fieldKey: string, value: string) => {
    setCustomOverrides((prev) => ({
      ...prev,
      [String(ontDbId)]: {
        ...(prev[String(ontDbId)] || {}),
        [fieldKey]: value,
      },
    }))
  }

  const handleAddDefaultServicePort = () => {
    setServicePortsDirty(true)
    setDefaultServicePorts((prev) => [
      ...prev,
      {
        ...EMPTY_SERVICE_PORT,
        name: `Service ${prev.length + 1}`,
        gemPort: String(prev.length + 1),
      },
    ])
  }

  const handleUpdateDefaultServicePort = (index: number, field: keyof ServicePortItem, value: string) => {
    setServicePortsDirty(true)
    setDefaultServicePorts((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row
        const updated = { ...row, [field]: value }
        if (field === "vlan" && (!row.userVlan || row.userVlan === row.vlan)) {
          updated.userVlan = value
        }
        return updated
      })
    )
  }

  const handleRemoveDefaultServicePort = (index: number) => {
    setServicePortsDirty(true)
    setDefaultServicePorts((prev) => prev.filter((_, idx) => idx !== index))
  }

  const openOntServicePortsModal = (row: PlannedOnt) => {
    setEditingPortsOnt(row)
    const initial =
      Array.isArray(customOverrides[String(row.sourceOntDbId)]?.servicePorts) &&
      customOverrides[String(row.sourceOntDbId)].servicePorts.length > 0
        ? customOverrides[String(row.sourceOntDbId)].servicePorts
        : row.servicePorts && row.servicePorts.length > 0
          ? row.servicePorts
          : [{ ...EMPTY_SERVICE_PORT, name: "Internet", gemPort: "1" }]
    setEditingPortsDraft(initial.map((sp: ServicePortItem) => ({ ...sp })))
  }

  const saveOntServicePortsModal = async () => {
    if (!editingPortsOnt) return
    const cleaned = editingPortsDraft.filter((sp) => sp.vlan.trim() !== "" || sp.gemPort.trim() !== "")
    const nextCustom = {
      ...customOverrides,
      [String(editingPortsOnt.sourceOntDbId)]: {
        ...(customOverrides[String(editingPortsOnt.sourceOntDbId)] || {}),
        servicePorts: cleaned,
      },
    }
    setCustomOverrides(nextCustom)
    setEditingPortsOnt(null)
    await runValidation(defaults, nextCustom, defaultServicePorts, servicePortsDirty)
  }

  const handleExecute = async (mode: "DRY_RUN" | "EXECUTE") => {
    if (!sourceOltId || !targetOltId) return
    setExecuting(true)
    try {
      const payloadDefaults = {
        ...defaults,
        ...(servicePortsDirty && defaultServicePorts.length > 0 ? { servicePorts: defaultServicePorts } : {}),
      }
      const res = await apiRequest<{ success: boolean; message?: string; data?: { plan?: MigrationPlan } }>(
        "/device-migrations/execute",
        {
          method: "POST",
          body: JSON.stringify({
            sourceOltId: Number(sourceOltId),
            targetOltId: Number(targetOltId),
            targetTech: targetTech === "AUTO" ? undefined : targetTech,
            selectedOntIds: selectedOntIds.length > 0 ? selectedOntIds : undefined,
            defaults: payloadDefaults,
            customOverrides,
            mode,
          }),
          suppressToast: true,
        }
      )
      if (res?.data?.plan) setPlan(res.data.plan)
      if (res?.success) {
        toast.success(res.message || "Migration completed")
        await loadInitial()
      } else {
        toast.error(res?.message || "Migration blocked — check missing required fields")
      }
    } catch (err: any) {
      toast.error(err?.message || "Migration execution failed")
    } finally {
      setExecuting(false)
    }
  }

  const downloadCliScript = (cli: string, filename = "olt-migration.cli.txt") => {
    const blob = new Blob([cli], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  const copyCliScript = async (cli: string) => {
    try {
      await navigator.clipboard.writeText(cli)
      toast.success("CLI script copied to clipboard")
    } catch {
      toast.error("Failed to copy CLI script")
    }
  }

  const sourceOlt = olts.find((o) => String(o.id) === sourceOltId)
  const targetOlt = olts.find((o) => String(o.id) === targetOltId)
  const requiresGem = plan ? plan.schema.requiresGemPort !== false : true
  const requiresServicePorts = plan ? plan.schema.requiresServicePorts !== false : true
  const cliLineCount = plan?.generatedCli ? plan.generatedCli.split("\n").length : 0

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="OLT & Device Migration Engine"
          description="Migrate ONTs across OLT vendors & PON technologies (e.g. VSOL ↔ BDCOM, BDCOM EPON → Huawei GPON) with multi-service-port / multi-GEM / multi-VLAN mapping, strict validation, per-ONT overrides, and vendor CLI generation."
          icon={ArrowRightLeft}
          breadcrumbs={[
            { label: "Network & Optical Plant", href: "/fiber/map" },
            { label: "OLT / Device Migration" },
          ]}
          actions={[
            {
              label: "Refresh OLTs",
              onClick: () => void loadInitial(),
              variant: "outline",
              icon: <RefreshCw className={`mr-2 h-4 w-4 ${loadingOlts ? "animate-spin" : ""}`} />,
            },
          ]}
        />

        {/* Customer-Management Style KPI Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <CustomerStyleKpiCard
            label="Available OLTs"
            value={olts.length}
            sublabel={`${olts.reduce((s, o) => s + Number(o.ontCount || 0), 0)} total ONTs indexed`}
            tone="violet"
            variant="server"
            sparkline={[Math.max(1, olts.length - 2), Math.max(1, olts.length - 1), olts.length, olts.length]}
          />
          <CustomerStyleKpiCard
            label="Source ONTs Loaded"
            value={plan ? plan.totalOnts : sourceOlt?.ontCount ?? 0}
            percent={plan ? Math.round((plan.readyCount / Math.max(1, plan.totalOnts)) * 100) : 0}
            sublabel={plan ? `${plan.readyCount} ready · ${plan.incompleteCount} missing` : "Select OLTs & validate"}
            tone="emerald"
            variant="check"
          />
          <CustomerStyleKpiCard
            label="Service Ports Planned"
            value={plan ? plan.totalServicePorts : defaultServicePorts.length}
            sublabel={plan?.snPattern ? `${plan.snPattern.label}: ${plan.snPattern.example}` : "Multi-VLAN / GEM mapping"}
            tone="cyan"
            variant="wifi"
          />
          <CustomerStyleKpiCard
            label="Auto-Formatted SNs"
            value={plan?.snAutoFormattedCount ?? 0}
            percent={plan && plan.totalOnts > 0 ? Math.round(((plan.snAutoFormattedCount ?? 0) / plan.totalOnts) * 100) : 0}
            sublabel={plan?.snPattern?.separator === "" ? 'Stripped ":" for target OLT' : "Vendor pattern normalized"}
            tone="amber"
            variant="shield"
          />
        </div>

        <CustomerStyleChartsRow
          trendTitle="Migration Jobs & Readiness"
          trendPoints={
            jobs.length >= 2
              ? jobs.slice(0, 6).reverse().map((j) => ({ label: `#${j.id}`, value: j.totalOnts }))
              : [
                  { label: "OLTs", value: olts.length },
                  { label: "Loaded", value: plan?.totalOnts ?? 0 },
                  { label: "Ready", value: plan?.readyCount ?? 0 },
                  { label: "Ports", value: plan?.totalServicePorts ?? 0 },
                ]
          }
          donutTitle="ONT Validation Mix"
          donutSlices={[
            { label: "Ready ONTs", value: plan?.readyCount ?? olts.length, color: "#7c3aed" },
            { label: "Incomplete", value: plan?.incompleteCount ?? 0, color: "#e11d48" },
            { label: "SN Reformatted", value: plan?.snAutoFormattedCount ?? 0, color: "#f59e0b" },
          ]}
          barTitle="Top OLTs by ONT Count"
          barItems={[...olts]
            .sort((a, b) => Number(b.ontCount || 0) - Number(a.ontCount || 0))
            .slice(0, 5)
            .map((o, i) => ({
              label: o.name.length > 10 ? `…${o.name.slice(-9)}` : o.name,
              fullLabel: `${o.name} (${o.vendor})`,
              value: o.ontCount,
              color: ["#7c3aed", "#4f46e5", "#0891b2", "#10b981", "#f59e0b"][i % 5],
            }))}
        />

        {/* Step 1: Source -> Target OLT Selection */}
        <CardContainer
          title="1. Select Source & Target OLT"
          description="Fetches all ONTs, VLANs, GEM ports, and port details from the Source OLT and validates against Target OLT service boards and technology rules."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4 items-end">
            <div className="space-y-1.5">
              <Label>Source OLT (From)</Label>
              <SearchableSelect
                value={sourceOltId}
                onValueChange={(v) => {
                  const next = Array.isArray(v) ? v[0] || "" : v
                  setSourceOltId(next)
                  setPlan(null)
                  setCustomOverrides({})
                  setSelectedOntIds([])
                  setDefaultServicePorts([])
                  setServicePortsDirty(false)
                }}
                placeholder="Choose Source OLT"
                searchPlaceholder="Search OLT name, vendor, IP…"
                options={olts.map((o) => ({
                  value: String(o.id),
                  label: `${o.name} (${o.vendor} · ${o.detectedTech} · ${o.ontCount} ONTs)`,
                  keywords: `${o.name} ${o.vendor} ${o.model} ${o.ipAddress} ${o.detectedTech}`,
                }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Target OLT (To)</Label>
              <SearchableSelect
                value={targetOltId}
                onValueChange={(v) => {
                  const next = Array.isArray(v) ? v[0] || "" : v
                  setTargetOltId(next)
                  setPlan(null)
                  setDefaultServicePorts([])
                  setServicePortsDirty(false)
                }}
                placeholder="Choose Target OLT"
                searchPlaceholder="Search target OLT name, vendor, IP…"
                options={olts.map((o) => ({
                  value: String(o.id),
                  label: `${o.name} (${o.vendor} · ${o.detectedTech})`,
                  keywords: `${o.name} ${o.vendor} ${o.model} ${o.ipAddress} ${o.detectedTech}`,
                }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Target PON Technology</Label>
              <Select value={targetTech} onValueChange={setTargetTech}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="AUTO">Auto-detect ({targetOlt?.detectedTech || "GPON"})</SelectItem>
                  <SelectItem value="GPON">GPON (SN + F/S/P + Line/Srv Profile + Multi GEM/VLAN)</SelectItem>
                  <SelectItem value="EPON">EPON (MAC + Port + Multi VLAN)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                className="flex-1"
                onClick={() => void runValidation(defaults, customOverrides, defaultServicePorts, false)}
                disabled={validating || !sourceOltId || !targetOltId}
              >
                {validating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
                Fetch ONTs & Validate
              </Button>
              {sourceOltId && (
                <Button
                  variant="outline"
                  size="icon"
                  title="Sync Live Service-Ports from Source OLT via SSH (display service-port all)"
                  onClick={() => void handleSyncLiveServicePorts()}
                  disabled={syncingPorts}
                >
                  {syncingPorts ? <Loader2 className="h-4 w-4 animate-spin" /> : <Server className="h-4 w-4" />}
                </Button>
              )}
            </div>
          </div>

          {sourceOlt && targetOlt && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border bg-muted/20 p-3 text-xs">
              <Badge variant="outline">
                {sourceOlt.name} ({sourceOlt.vendor} {sourceOlt.detectedTech})
              </Badge>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
              <Badge variant="default">
                {targetOlt.name} ({targetOlt.vendor} {targetTech === "AUTO" ? targetOlt.detectedTech : targetTech})
              </Badge>
              {targetOlt.serviceBoards.length > 0 && (
                <span className="text-muted-foreground">
                  Target Service Boards:{" "}
                  {targetOlt.serviceBoards.map((b) => `Slot ${b.slot} (${b.type}, ${b.portCount}P)`).join(" · ")}
                </span>
              )}
              {sourceOlt.vlans.length > 0 && (
                <span className="text-muted-foreground">
                  Source OLT VLANs:{" "}
                  {sourceOlt.vlans
                    .map((v) => `${v.name || "VLAN"} (${v.vlanId}${v.gemIndex ? `/GEM ${v.gemIndex}` : ""})`)
                    .join(" · ")}
                </span>
              )}
            </div>
          )}
        </CardContainer>

        {/* Step 2: Defaults + Multi-Service-Port (VLAN & GEM) Builder */}
        {plan && (
          <>
            {plan.boardWarnings.length > 0 && (
              <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200 space-y-1">
                {plan.boardWarnings.map((w, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Conditional Cross-Technology TR-069 MAC <-> PON Serial Auto-Resolution Banner */}
            {plan.resolutionSummary?.triggered && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs dark:border-indigo-900/70 dark:bg-indigo-950/30 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600/15 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-indigo-950 dark:text-indigo-100">
                          Conditional TR-069 Auto-Resolution Active
                        </span>
                        <Badge variant="secondary" className="font-mono text-[10px] bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200">
                          {plan.resolutionSummary.direction === "EPON_TO_GPON"
                            ? "EPON MAC → GPON PON Serial"
                            : "GPON PON Serial → EPON MAC"}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-indigo-900/80 dark:text-indigo-200/80">
                        {plan.resolutionSummary.direction === "EPON_TO_GPON"
                          ? "EPON OLTs only store MAC addresses (xxxx.xxxx.xxxx / 0000.xxxx.xxxx.xxxx), while GPON requires a valid PON Serial Number. Normalized MACs to TR-069 xx:xx:xx:xx:xx:xx format (including dual-mode XPON +1..+4 WAN/LAN MAC offset & 8-hex SN tail matching) and auto-converted ASCII SNs to target OLT format."
                          : "GPON OLTs identify ONTs by PON Serial Number, while EPON requires MAC authentication. Looked up device MACs via TR-069 / Inventory and auto-formatted them for the target EPON OLT."}
                      </p>
                    </div>
                  </div>

                  {plan.resolutionSummary.direction === "EPON_TO_GPON" &&
                    plan.resolutionSummary.unresolvedCount > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs border-indigo-300 bg-background hover:bg-indigo-50 dark:border-indigo-700"
                        onClick={() =>
                          void runValidation(defaults, customOverrides, defaultServicePorts, servicePortsDirty, true)
                        }
                        disabled={queryingLiveAcs || validating}
                      >
                        {queryingLiveAcs ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Radio className="mr-1.5 h-3.5 w-3.5 text-indigo-600" />
                        )}
                        Lookup Unresolved in Live ACS
                      </Button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[10px]">
                    Resolved: {plan.resolutionSummary.resolvedCount} / {plan.resolutionSummary.totalChecked}
                  </Badge>
                  {plan.resolutionSummary.unresolvedCount > 0 && (
                    <Badge variant="outline" className="border-amber-400 bg-amber-100/70 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200 text-[10px]">
                      Unresolved: {plan.resolutionSummary.unresolvedCount} (manual SN/MAC required)
                    </Badge>
                  )}
                  {Object.entries(plan.resolutionSummary.bySource || {}).map(([src, cnt]) => (
                    <Badge key={src} variant="outline" className="text-[10px] font-mono bg-background/80">
                      {formatResolutionSource(src)}: {cnt}
                    </Badge>
                  ))}
                  {plan.resolutionSummary.liveAcsError && (
                    <span className="text-[11px] text-rose-600 dark:text-rose-400">
                      Live ACS warning: {plan.resolutionSummary.liveAcsError}
                    </span>
                  )}
                </div>
              </div>
            )}

            <CardContainer
              title={`2. Default Profiles & Multi-Service-Port / VLAN / GEM Mappings (${plan.schema.label})`}
              description="Configure OLT profiles and ALL service-ports (e.g. Internet PPP VLAN + ACS/TR-069 VLAN + IPTV + VoIP) applied per ONT, or customize individual ONTs in Step 3."
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleSyncLiveServicePorts()}
                    disabled={syncingPorts}
                  >
                    {syncingPorts ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Server className="mr-1.5 h-3.5 w-3.5" />}
                    Sync Live Service-Ports (SSH)
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => void runValidation(defaults, customOverrides, defaultServicePorts, true)}
                    disabled={validating}
                  >
                    {validating ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />}
                    Apply Defaults & Re-Validate
                  </Button>
                </div>
              }
            >
              <div className="space-y-5">
                {/* Base profile & port defaults */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {plan.schema.fields
                    .filter((f) => f.defaultable)
                    .map((field) => (
                      <div key={field.key} className="space-y-1">
                        <Label className="text-xs">
                          {field.label} {field.required && <span className="text-rose-500">*</span>}
                        </Label>
                        <Input
                          value={defaults[field.key] || ""}
                          onChange={(e) => setDefaults((prev) => ({ ...prev, [field.key]: e.target.value }))}
                          placeholder={field.placeholder}
                          className="h-8 text-xs font-mono"
                        />
                      </div>
                    ))}
                  {plan.targetTech === "GPON" && (
                    <div className="space-y-1">
                      <Label className="text-xs">
                        Target SN Pattern ({plan.snPattern?.label || plan.schema.label})
                      </Label>
                      <Select
                        value={defaults.snFormat || "auto"}
                        onValueChange={(v) => setDefaults((prev) => ({ ...prev, snFormat: v }))}
                      >
                        <SelectTrigger className="h-8 text-xs font-mono">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="auto">
                            Auto ({plan.snPattern?.example || "HWTC0D588C9C"})
                          </SelectItem>
                          <SelectItem value="ascii12">
                            12-char no &quot;:&quot; (HWTC0D588C9C)
                          </SelectItem>
                          <SelectItem value="hex16">
                            16-hex (485754430D588C9C)
                          </SelectItem>
                          <SelectItem value="colon4_8">
                            Colon 4:8 (HWTC:0D588C9C)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="flex flex-col justify-end gap-1.5 pb-1">
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <Checkbox
                        checked={Boolean(defaults.autoAssignOntId)}
                        onCheckedChange={(checked) =>
                          setDefaults((prev) => ({ ...prev, autoAssignOntId: Boolean(checked) }))
                        }
                      />
                      Auto-assign sequential ONT IDs (0..N)
                    </label>
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <Checkbox
                        checked={Boolean(defaults.overrideSyncedServicePorts)}
                        onCheckedChange={(checked) =>
                          setDefaults((prev) => ({ ...prev, overrideSyncedServicePorts: Boolean(checked) }))
                        }
                      />
                      Force global service-ports over SSH-synced ONT ports
                    </label>
                  </div>
                </div>

                {/* Multi-Service-Port (VLAN + GEM) Builder */}
                <div className="rounded-xl border bg-muted/15 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-primary" />
                      <div>
                        <div className="text-xs font-semibold">
                          Service Ports / VLAN &amp; GEM Port Mappings ({defaultServicePorts.length})
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          Every row below generates a dedicated{" "}
                          <code className="rounded bg-muted px-1">service-port</code> command per ONT (e.g. PPP VLAN 528 / GEM 1 + ACS VLAN 527 / GEM 6 + IPTV / VoIP).
                        </p>
                      </div>
                    </div>
                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={handleAddDefaultServicePort}>
                      <Plus className="mr-1 h-3.5 w-3.5" /> Add Service Port
                    </Button>
                  </div>

                  {defaultServicePorts.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                      {requiresServicePorts ? (
                        <>
                          No service-ports configured yet. Click <strong>Add Service Port</strong> to define VLAN{requiresGem ? " & GEM" : ""} mappings.
                        </>
                      ) : (
                        <>
                          No service-ports configured — <strong>optional for {plan.schema.label}</strong>. Clean{" "}
                          <code className="rounded bg-muted px-1">gpon bind-onu</code> commands will be generated, or click{" "}
                          <strong>Add Service Port</strong> to append per-UNI VLAN bindings.
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b text-left text-[11px] text-muted-foreground">
                            <th className="py-1.5 pr-2 font-medium">Service Label</th>
                            <th className="py-1.5 px-2 font-medium">S-VLAN *</th>
                            <th className="py-1.5 px-2 font-medium">User-VLAN</th>
                            {requiresGem && <th className="py-1.5 px-2 font-medium">GEM Port *</th>}
                            <th className="py-1.5 px-2 font-medium">Tag Transform</th>
                            <th className="py-1.5 px-2 font-medium">RX / TX Table (opt)</th>
                            <th className="py-1.5 pl-2 text-right font-medium">Remove</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {defaultServicePorts.map((sp, idx) => (
                            <tr key={idx}>
                              <td className="py-1.5 pr-2">
                                <Input
                                  value={sp.name}
                                  onChange={(e) => handleUpdateDefaultServicePort(idx, "name", e.target.value)}
                                  placeholder="PPP / ACS / IPTV"
                                  className="h-7 text-xs min-w-[120px]"
                                />
                              </td>
                              <td className="py-1.5 px-2">
                                <Input
                                  value={sp.vlan}
                                  onChange={(e) => handleUpdateDefaultServicePort(idx, "vlan", e.target.value)}
                                  placeholder="528"
                                  className="h-7 w-24 text-xs font-mono"
                                />
                              </td>
                              <td className="py-1.5 px-2">
                                <div className="flex items-center gap-1">
                                  <Input
                                    value={sp.userVlan}
                                    onChange={(e) => handleUpdateDefaultServicePort(idx, "userVlan", e.target.value)}
                                    placeholder="528 or untagged"
                                    className="h-7 w-24 text-xs font-mono"
                                  />
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={sp.userVlan?.toLowerCase() === "untagged" ? "default" : "outline"}
                                    className="h-7 px-1.5 text-[10px]"
                                    title="Toggle Huawei user-vlan untagged"
                                    onClick={() =>
                                      handleUpdateDefaultServicePort(
                                        idx,
                                        "userVlan",
                                        sp.userVlan?.toLowerCase() === "untagged" ? sp.vlan || "" : "untagged"
                                      )
                                    }
                                  >
                                    Untag
                                  </Button>
                                </div>
                              </td>
                              {requiresGem && (
                                <td className="py-1.5 px-2">
                                  <Input
                                    value={sp.gemPort}
                                    onChange={(e) => handleUpdateDefaultServicePort(idx, "gemPort", e.target.value)}
                                    placeholder="1"
                                    className="h-7 w-20 text-xs font-mono"
                                  />
                                </td>
                              )}
                              <td className="py-1.5 px-2">
                                <Select
                                  value={sp.tagTransform || "translate"}
                                  onValueChange={(v) => handleUpdateDefaultServicePort(idx, "tagTransform", v)}
                                >
                                  <SelectTrigger className="h-7 w-32 text-xs font-mono">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="translate">translate</SelectItem>
                                    <SelectItem value="transparent">transparent</SelectItem>
                                    <SelectItem value="default">default</SelectItem>
                                    <SelectItem value="add-double">add-double</SelectItem>
                                    <SelectItem value="translate-and-add">translate-and-add</SelectItem>
                                  </SelectContent>
                                </Select>
                              </td>
                              <td className="py-1.5 px-2">
                                <div className="flex items-center gap-1">
                                  <Input
                                    value={sp.rxTable || ""}
                                    onChange={(e) => handleUpdateDefaultServicePort(idx, "rxTable", e.target.value)}
                                    placeholder="RX"
                                    className="h-7 w-14 text-xs font-mono"
                                  />
                                  <span className="text-muted-foreground">/</span>
                                  <Input
                                    value={sp.txTable || ""}
                                    onChange={(e) => handleUpdateDefaultServicePort(idx, "txTable", e.target.value)}
                                    placeholder="TX"
                                    className="h-7 w-14 text-xs font-mono"
                                  />
                                </div>
                              </td>
                              <td className="py-1.5 pl-2 text-right">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7 text-rose-500 hover:text-rose-600"
                                  onClick={() => handleRemoveDefaultServicePort(idx)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </CardContainer>

            {/* Step 3: Per-ONT Custom Values & Validation Table */}
            <CardContainer
              title={`3. Per-ONT Validation & Custom Overrides (${plan.readyCount}/${plan.totalOnts} Ready · ${plan.totalServicePorts} Service Ports)`}
              description={
                plan.incompleteCount > 0
                  ? `${plan.incompleteCount} ONT(s) are missing compulsory fields — update defaults above or enter custom values per ONT below.`
                  : `All ${plan.totalOnts} ONTs and ${plan.totalServicePorts} service-port mappings passed target OLT & service board validation.`
              }
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={plan.allValid ? "default" : "destructive"}>
                    {plan.allValid ? "All Valid" : `${plan.incompleteCount} Incomplete`}
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void runValidation(defaults, customOverrides, defaultServicePorts, servicePortsDirty)}
                    disabled={validating}
                  >
                    Re-Validate Table
                  </Button>
                </div>
              }
            >
              <div className="overflow-x-auto max-h-[500px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[82px]">Status</TableHead>
                      <TableHead className="w-[90px]">Source Port</TableHead>
                      {plan.schema.fields.map((f) => (
                        <TableHead key={f.key} className="min-w-[125px] text-xs">
                          {f.label} {f.required && <span className="text-rose-500">*</span>}
                        </TableHead>
                      ))}
                      <TableHead className="min-w-[230px] text-xs">
                        Service Ports (VLAN{requiresGem ? " / GEM" : ""}) {requiresServicePorts ? <span className="text-rose-500">*</span> : <span className="text-muted-foreground font-normal">(opt)</span>}
                      </TableHead>
                      <TableHead className="min-w-[160px]">Validation</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {plan.plannedOnts.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={plan.schema.fields.length + 4} className="h-24 text-center text-xs text-muted-foreground">
                          No ONTs found on the selected Source OLT.
                        </TableCell>
                      </TableRow>
                    ) : (
                      plan.plannedOnts.map((row) => (
                        <TableRow key={row.sourceOntDbId} className={!row.isValid ? "bg-rose-500/5" : ""}>
                          <TableCell>
                            {row.isValid ? (
                              <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-emerald-700 text-[10px] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                                Ready
                              </Badge>
                            ) : (
                              <Badge variant="destructive" className="text-[10px]">
                                Missing
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">{row.sourcePort}</TableCell>
                          {plan.schema.fields.map((f) => {
                            const isMissing = row.missingFields.includes(f.key)
                            const val =
                              customOverrides[String(row.sourceOntDbId)]?.[f.key] ??
                              (row as any)[f.key] ??
                              ""
                            const showSnResolution =
                              f.key === "serialNumber" && plan.resolutionSummary?.direction === "EPON_TO_GPON"
                            const showMacResolution =
                              f.key === "macAddress" && plan.resolutionSummary?.direction === "GPON_TO_EPON"
                            return (
                              <TableCell key={f.key} className="align-top">
                                <Input
                                  value={val}
                                  onChange={(e) => handleCustomFieldChange(row.sourceOntDbId, f.key, e.target.value)}
                                  placeholder={f.placeholder}
                                  className={`h-7 text-xs font-mono ${isMissing ? "border-rose-500 ring-1 ring-rose-500/40" : ""}`}
                                />
                                {f.key === "serialNumber" && row.snAutoFormatted && row.rawSourceSerial && (
                                  <div className="mt-1 flex items-center gap-1 text-[9.5px]">
                                    <Badge
                                      variant="outline"
                                      className="px-1.5 py-0 text-[9px] font-mono border-violet-300 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-300"
                                    >
                                      {row.rawSourceSerial} → {row.serialNumber}
                                    </Badge>
                                  </div>
                                )}
                                {showSnResolution && row.identifierResolution && (
                                  <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                                    <Badge
                                      variant="outline"
                                      className="px-1.5 py-0 text-[9px] border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                                      title={`Source EPON MAC: ${row.sourceEponMac || row.sourceMacColon} · TR-069 MAC: ${row.identifierResolution.tr069Mac || "N/A"} · Raw SN: ${row.identifierResolution.rawResolvedSn || row.serialNumber}`}
                                    >
                                      {formatResolutionSource(
                                        row.identifierResolution.matchType,
                                        row.identifierResolution.macOffset
                                      )}
                                    </Badge>
                                    {row.sourceEponMac && (
                                      <span className="font-mono text-muted-foreground truncate max-w-[130px]" title={`EPON MAC: ${row.sourceEponMac} (${row.sourceMacColon})`}>
                                        {row.sourceEponMac}
                                      </span>
                                    )}
                                  </div>
                                )}
                                {showSnResolution && !row.identifierResolution && row.sourceEponMac && (
                                  <div
                                    className="mt-1 font-mono text-[10px] text-amber-600 dark:text-amber-400 truncate max-w-[180px]"
                                    title={`EPON MAC ${row.sourceEponMac} (${row.sourceMacColon}) not found in TR-069 — enter GPON PON SN manually`}
                                  >
                                    EPON MAC: {row.sourceEponMac} (no TR-069 match)
                                  </div>
                                )}
                                {showMacResolution && row.identifierResolution && (
                                  <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                                    <Badge
                                      variant="outline"
                                      className="px-1.5 py-0 text-[9px] border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                                    >
                                      {formatResolutionSource(row.identifierResolution.matchType)}
                                    </Badge>
                                    {row.identifierResolution.tr069Sn && (
                                      <span className="font-mono text-muted-foreground">
                                        SN: {row.identifierResolution.tr069Sn}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </TableCell>
                            )
                          })}
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1">
                              {row.servicePorts.length === 0 ? (
                                requiresServicePorts ? (
                                  <Badge variant="destructive" className="text-[10px]">
                                    No Service Ports
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-[10px] text-muted-foreground">
                                    Bind-only (opt)
                                  </Badge>
                                )
                              ) : (
                                row.servicePorts.map((sp, spIdx) => (
                                  <Badge
                                    key={spIdx}
                                    variant="secondary"
                                    className="font-mono text-[10px] px-1.5 py-0.5"
                                    title={`${sp.name} · S-VLAN ${sp.vlan} · U-VLAN ${sp.userVlan} · GEM ${sp.gemPort} · ${sp.tagTransform}`}
                                  >
                                    {sp.name && !sp.name.startsWith("VLAN ") ? `${sp.name}: ` : ""}V{sp.vlan}
                                    {requiresGem && sp.gemPort ? `/G${sp.gemPort}` : ""}
                                  </Badge>
                                ))
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 px-1.5 text-[10px] text-primary"
                                onClick={() => openOntServicePortsModal(row)}
                              >
                                <Pencil className="mr-1 h-3 w-3" /> Edit ({row.servicePorts.length})
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell className="text-[11px]">
                            {row.isValid ? (
                              <span className="text-emerald-600 dark:text-emerald-400">
                                Valid ({row.servicePorts.length} port{row.servicePorts.length === 1 ? "" : "s"})
                              </span>
                            ) : (
                              <div className="space-y-0.5 text-rose-600 dark:text-rose-400">
                                {row.missingFields.length > 0 && (
                                  <div>Missing: {row.missingFields.join(", ")}</div>
                                )}
                                {row.fieldErrors.map((e, i) => (
                                  <div key={i}>{e}</div>
                                ))}
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContainer>

            {/* Step 4: CLI Script & Execution */}
            <CardContainer
              title={`4. Generated Vendor CLI Script & Execution (${plan.readyCount} ONTs · ${plan.totalServicePorts} Service Ports · ${cliLineCount} Lines)`}
              description="Review every generated ONT registration and multi-VLAN / multi-GEM service-port command, copy/download the script, or push directly to the Target OLT via SSH."
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => void copyCliScript(plan.generatedCli)}>
                    <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy CLI
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadCliScript(
                        plan.generatedCli,
                        `migration-${sourceOlt?.name || "src"}-to-${targetOlt?.name || "dst"}.txt`
                      )
                    }
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" /> Download CLI Script
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={executing || !plan.allValid}
                    onClick={() => void handleExecute("DRY_RUN")}
                  >
                    <Terminal className="mr-1.5 h-3.5 w-3.5" /> Save Validated Dry-Run
                  </Button>
                  <Button size="sm" disabled={executing || !plan.allValid} onClick={() => void handleExecute("EXECUTE")}>
                    {executing ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Play className="mr-1.5 h-3.5 w-3.5" />}
                    Execute Live on Target OLT
                  </Button>
                </div>
              }
            >
              <pre className="max-h-[480px] overflow-auto rounded-lg border bg-muted/30 p-4 font-mono text-xs leading-relaxed whitespace-pre">
                {plan.generatedCli}
              </pre>
            </CardContainer>
          </>
        )}

        {/* Migration Job History */}
        <CardContainer title="Migration History" description="Previously validated and executed OLT migration jobs.">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Job #</TableHead>
                  <TableHead>Route</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead>ONTs</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Script</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-20 text-center text-xs text-muted-foreground">
                      No migration jobs recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  jobs.map((j) => (
                    <TableRow key={j.id} className="text-xs">
                      <TableCell className="font-mono font-semibold">MIG-{j.id}</TableCell>
                      <TableCell>
                        {j.sourceVendor} ({j.sourceTech}) → {j.targetVendor} ({j.targetTech})
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-[10px]">
                          {j.mode}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {j.migratedCount}/{j.totalOnts}
                      </TableCell>
                      <TableCell>
                        <Badge variant={j.status === "FAILED" ? "destructive" : "outline"} className="text-[10px]">
                          {j.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{new Date(j.createdAt).toLocaleString()}</TableCell>
                      <TableCell className="text-right">
                        {j.generatedCli && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs"
                            onClick={() => downloadCliScript(j.generatedCli!, `migration-job-${j.id}.txt`)}
                          >
                            <Download className="mr-1 h-3 w-3" /> CLI
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContainer>
      </div>

      {/* Per-ONT Multi-Service-Port Custom Override Dialog */}
      <Dialog open={Boolean(editingPortsOnt)} onOpenChange={(open) => !open && setEditingPortsOnt(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              Edit Service Ports — {editingPortsOnt?.description} ({editingPortsOnt?.serialNumber || editingPortsOnt?.macAddress})
            </DialogTitle>
            <DialogDescription>
              Add, modify, or remove individual VLAN, User-VLAN, GEM Port, and tag-transform rules for this specific ONT.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 max-h-[60vh] overflow-y-auto">
            {editingPortsDraft.map((sp, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-end rounded-lg border p-2.5 bg-muted/20">
                <div className="col-span-3 space-y-1">
                  <Label className="text-[11px]">Service Label</Label>
                  <Input
                    value={sp.name}
                    onChange={(e) =>
                      setEditingPortsDraft((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r))
                      )
                    }
                    placeholder="PPP / ACS / IPTV"
                    className="h-7 text-xs"
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-[11px]">S-VLAN *</Label>
                  <Input
                    value={sp.vlan}
                    onChange={(e) =>
                      setEditingPortsDraft((prev) =>
                        prev.map((r, i) =>
                          i === idx
                            ? {
                                ...r,
                                vlan: e.target.value,
                                userVlan: !r.userVlan || r.userVlan === r.vlan ? e.target.value : r.userVlan,
                              }
                            : r
                        )
                      )
                    }
                    placeholder="528"
                    className="h-7 text-xs font-mono"
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-[11px]">User-VLAN</Label>
                  <div className="flex items-center gap-1">
                    <Input
                      value={sp.userVlan}
                      onChange={(e) =>
                        setEditingPortsDraft((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, userVlan: e.target.value } : r))
                        )
                      }
                      placeholder="528 / untagged"
                      className="h-7 text-xs font-mono"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant={sp.userVlan?.toLowerCase() === "untagged" ? "default" : "outline"}
                      className="h-7 px-1.5 text-[10px] shrink-0"
                      title="Toggle user-vlan untagged"
                      onClick={() =>
                        setEditingPortsDraft((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? { ...r, userVlan: r.userVlan?.toLowerCase() === "untagged" ? r.vlan || "" : "untagged" }
                              : r
                          )
                        )
                      }
                    >
                      Untag
                    </Button>
                  </div>
                </div>
                {requiresGem && (
                  <div className="col-span-2 space-y-1">
                    <Label className="text-[11px]">GEM Port *</Label>
                    <Input
                      value={sp.gemPort}
                      onChange={(e) =>
                        setEditingPortsDraft((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, gemPort: e.target.value } : r))
                        )
                      }
                      placeholder="1"
                      className="h-7 text-xs font-mono"
                    />
                  </div>
                )}
                <div className={requiresGem ? "col-span-2 space-y-1" : "col-span-4 space-y-1"}>
                  <Label className="text-[11px]">Tag Transform</Label>
                  <Select
                    value={sp.tagTransform || "translate"}
                    onValueChange={(v) =>
                      setEditingPortsDraft((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, tagTransform: v } : r))
                      )
                    }
                  >
                    <SelectTrigger className="h-7 text-xs font-mono">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="translate">translate</SelectItem>
                      <SelectItem value="transparent">transparent</SelectItem>
                      <SelectItem value="default">default</SelectItem>
                      <SelectItem value="add-double">add-double</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-1 flex justify-end">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-rose-500"
                    onClick={() => setEditingPortsDraft((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}

            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setEditingPortsDraft((prev) => [
                  ...prev,
                  { ...EMPTY_SERVICE_PORT, name: `Service ${prev.length + 1}`, gemPort: String(prev.length + 1) },
                ])
              }
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Service Port
            </Button>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingPortsOnt(null)}>
              Cancel
            </Button>
            <Button onClick={() => void saveOntServicePortsModal()}>Save &amp; Re-Validate</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  )
}
