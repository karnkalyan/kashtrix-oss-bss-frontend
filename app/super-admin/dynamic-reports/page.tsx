"use client"

import React, { useState, useEffect, useCallback, useMemo } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DynamicWidgetsRenderer } from "@/components/reports/dynamic-widgets-renderer"
import { apiRequest, getDynamicBaseUrl } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import { toast } from "react-hot-toast"
import {
  ArrowLeft,
  Columns,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  LayoutDashboard,
  Loader2,
  Play,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
} from "lucide-react"

type FieldDef = { key: string; label: string; type: "string" | "number" | "date" | "boolean" }
type DataSourceMeta = { key: string; label: string; fields: FieldDef[] }
type DashboardComponentMeta = { key: string; dashboard: string; label: string }
type OperatorMeta = { key: string; label: string }
type ConditionRule = { field: string; operator: string; value: string; valueTo?: string }

type ReportTemplate = {
  id: number
  ispId: number
  name: string
  description: string
  dataSource: string
  conditions: { logic: "AND" | "OR"; rules: ConditionRule[] }
  columns: string[]
  dashboardWidgets: string[]
  sortField: string
  sortDirection: "asc" | "desc"
  isActive: boolean
  isVisibleToIsp: boolean
}

export default function SuperAdminDynamicReportsBuilderPage() {
  const { isPlatformSuperAdmin, loading: authLoading } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [running, setRunning] = useState(false)
  const [exporting, setExporting] = useState<string | null>(null)

  const [dataSources, setDataSources] = useState<DataSourceMeta[]>([])
  const [dashboardComponents, setDashboardComponents] = useState<DashboardComponentMeta[]>([])
  const [operators, setOperators] = useState<OperatorMeta[]>([])
  const [templates, setTemplates] = useState<ReportTemplate[]>([])

  const [editingId, setEditingId] = useState<number | null>(null)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [dataSource, setDataSource] = useState("customers")
  const [logic, setLogic] = useState<"AND" | "OR">("AND")
  const [rules, setRules] = useState<ConditionRule[]>([])
  const [selectedColumns, setSelectedColumns] = useState<string[]>([])
  const [dashboardWidgets, setDashboardWidgets] = useState<string[]>([])
  const [sortField, setSortField] = useState("")
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc")
  const [isActive, setIsActive] = useState(true)
  const [isVisibleToIsp, setIsVisibleToIsp] = useState(true)

  const [previewResult, setPreviewResult] = useState<{
    name: string
    columns: { key: string; label: string }[]
    totalCount: number
    rows: Record<string, any>[]
    widgetsData?: Record<string, any>
  } | null>(null)

  const activeSourceMeta = useMemo(
    () => dataSources.find((d) => d.key === dataSource) || dataSources[0],
    [dataSources, dataSource]
  )

  const componentsByDashboard = useMemo(() => {
    const map = new Map<string, DashboardComponentMeta[]>()
    for (const c of dashboardComponents) {
      if (!map.has(c.dashboard)) map.set(c.dashboard, [])
      map.get(c.dashboard)!.push(c)
    }
    return Array.from(map.entries())
  }, [dashboardComponents])

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [metaRes, tplRes] = await Promise.all([
        apiRequest<{
          success: boolean
          data: {
            dataSources: DataSourceMeta[]
            dashboardComponents: DashboardComponentMeta[]
            operators: OperatorMeta[]
          }
        }>("/custom-reports/metadata"),
        apiRequest<{ success: boolean; data: ReportTemplate[] }>("/custom-reports/templates"),
      ])

      const sources = metaRes?.data?.dataSources || []
      setDataSources(sources)
      setDashboardComponents(metaRes?.data?.dashboardComponents || [])
      setOperators(metaRes?.data?.operators || [])
      setTemplates(tplRes?.data || [])

      if (sources.length > 0 && selectedColumns.length === 0) {
        setSelectedColumns(sources[0].fields.slice(0, 8).map((f) => f.key))
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Dynamic Report Builder")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!authLoading && isPlatformSuperAdmin) {
      loadAll()
    } else if (!authLoading) {
      setLoading(false)
    }
  }, [authLoading, isPlatformSuperAdmin, loadAll])

  const handleSelectSource = (srcKey: string) => {
    setDataSource(srcKey)
    const src = dataSources.find((d) => d.key === srcKey)
    if (src) {
      setSelectedColumns(src.fields.slice(0, 9).map((f) => f.key))
      setRules([])
      setSortField("")
    }
    setPreviewResult(null)
  }

  const resetNew = () => {
    setEditingId(null)
    setName("")
    setDescription("")
    setRules([])
    setDashboardWidgets([])
    setSortField("")
    setSortDirection("desc")
    setIsActive(true)
    setIsVisibleToIsp(true)
    setPreviewResult(null)
    if (activeSourceMeta) {
      setSelectedColumns(activeSourceMeta.fields.slice(0, 8).map((f) => f.key))
    }
  }

  const loadTemplateIntoBuilder = (tpl: ReportTemplate) => {
    setEditingId(tpl.id)
    setName(tpl.name)
    setDescription(tpl.description || "")
    setDataSource(tpl.dataSource)
    setLogic(tpl.conditions?.logic === "OR" ? "OR" : "AND")
    setRules(Array.isArray(tpl.conditions?.rules) ? tpl.conditions.rules : [])
    setSelectedColumns(Array.isArray(tpl.columns) ? tpl.columns : [])
    setDashboardWidgets(Array.isArray(tpl.dashboardWidgets) ? tpl.dashboardWidgets : [])
    setSortField(tpl.sortField || "")
    setSortDirection(tpl.sortDirection === "asc" ? "asc" : "desc")
    setIsActive(tpl.isActive)
    setIsVisibleToIsp(tpl.isVisibleToIsp)
    setPreviewResult(null)
  }

  const addCondition = () => {
    const defaultField = activeSourceMeta?.fields?.[0]?.key || "id"
    setRules((prev) => [...prev, { field: defaultField, operator: "equals", value: "", valueTo: "" }])
  }

  const updateCondition = (index: number, patch: Partial<ConditionRule>) => {
    setRules((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  }

  const removeCondition = (index: number) => {
    setRules((prev) => prev.filter((_, i) => i !== index))
  }

  const toggleColumn = (colKey: string) => {
    setSelectedColumns((prev) =>
      prev.includes(colKey) ? prev.filter((c) => c !== colKey) : [...prev, colKey]
    )
  }

  const toggleWidget = (widgetKey: string) => {
    setDashboardWidgets((prev) =>
      prev.includes(widgetKey) ? prev.filter((w) => w !== widgetKey) : [...prev, widgetKey]
    )
  }

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Please enter a Report Template Name")
      return
    }
    setSaving(true)
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        dataSource,
        conditions: { logic, rules },
        columns: selectedColumns,
        dashboardWidgets,
        sortField,
        sortDirection,
        isActive,
        isVisibleToIsp,
      }
      if (editingId) {
        const res = await apiRequest<{ success: boolean; data: ReportTemplate }>(
          `/custom-reports/templates/${editingId}`,
          { method: "PUT", body: JSON.stringify(payload) }
        )
        toast.success("Dynamic report template updated")
        if (res?.data) setEditingId(res.data.id)
      } else {
        const res = await apiRequest<{ success: boolean; data: ReportTemplate }>(
          "/custom-reports/templates",
          { method: "POST", body: JSON.stringify(payload) }
        )
        toast.success("Dynamic report template created")
        if (res?.data) setEditingId(res.data.id)
      }
      await loadAll()
    } catch (err: any) {
      toast.error(err?.message || "Failed to save dynamic report")
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteTemplate = async (id: number) => {
    try {
      await apiRequest(`/custom-reports/templates/${id}`, { method: "DELETE" })
      toast.success("Template deleted")
      if (editingId === id) resetNew()
      await loadAll()
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete template")
    }
  }

  const handleRunPreview = async () => {
    setRunning(true)
    try {
      const res = await apiRequest<{
        success: boolean
        data: {
          name: string
          columns: { key: string; label: string }[]
          totalCount: number
          rows: Record<string, any>[]
          widgetsData?: Record<string, any>
        }
      }>("/custom-reports/execute", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim() || "Live Dynamic Report",
          description: description.trim(),
          dataSource,
          conditions: { logic, rules },
          columns: selectedColumns,
          dashboardWidgets,
          sortField,
          sortDirection,
          format: "json",
        }),
      })
      if (res?.data) {
        setPreviewResult(res.data)
        toast.success(`Matched ${res.data.totalCount} record(s)`)
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to execute dynamic report")
    } finally {
      setRunning(false)
    }
  }

  const handleExportPreview = async (fmt: "csv" | "excel" | "pdf") => {
    setExporting(fmt)
    try {
      const base = getDynamicBaseUrl().replace(/\/+$/, "")
      const response = await fetch(`${base}/custom-reports/execute?format=${fmt}`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "x-selected-branch-id": typeof window !== "undefined" ? localStorage.getItem("selected-branch-id") || "" : "",
        },
        body: JSON.stringify({
          name: name.trim() || "Live Dynamic Report",
          description: description.trim(),
          dataSource,
          conditions: { logic, rules },
          columns: selectedColumns,
          dashboardWidgets,
          sortField,
          sortDirection,
          format: fmt,
        }),
      })
      if (!response.ok) throw new Error("Export failed")
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      const ext = fmt === "excel" ? "xlsx" : fmt
      a.download = `${(name.trim() || dataSource).toLowerCase().replace(/[^a-z0-9]+/g, "_")}.${ext}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success(`Exported ${fmt.toUpperCase()}`)
    } catch (err: any) {
      toast.error(err?.message || "Export failed")
    } finally {
      setExporting(null)
    }
  }

  if (authLoading || loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Loading Dynamic Report Builder...</span>
        </div>
      </DashboardLayout>
    )
  }

  if (!isPlatformSuperAdmin) {
    return (
      <DashboardLayout>
        <CardContainer className="mx-auto mt-10 max-w-lg p-8 text-center">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-destructive" />
          <h2 className="text-lg font-semibold">Access Restricted</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Dynamic Report Builder is exclusively available to the Software Team Super Admin account.
          </p>
        </CardContainer>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/super-admin/customization">
            <Button type="button" variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft className="h-4 w-4" /> Back to Platform Setup
            </Button>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={resetNew}>
              <Plus className="mr-1.5 h-4 w-4" /> New Template
            </Button>
            <Button type="button" variant="outline" onClick={handleRunPreview} disabled={running}>
              {running ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Play className="mr-1.5 h-4 w-4" />}
              Run Live Preview
            </Button>
            <Button type="button" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
              {editingId ? "Update Template" : "Save Template"}
            </Button>
          </div>
        </div>

        <PageHeader
          title="Dynamic Report & Dashboard Builder (Super Admin)"
          description="Create custom customer & operational reports with dynamic AND/OR filter conditions, column projection, and live components from every dashboard."
        />

        {/* Saved Templates Strip */}
        <CardContainer className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold">Saved Custom Report Templates ({templates.length})</div>
            <Link href="/reports/custom">
              <Button type="button" variant="ghost" size="sm" className="text-xs">
                Open Super Admin Custom Reports &rarr;
              </Button>
            </Link>
          </div>
          {templates.length === 0 ? (
            <p className="text-xs text-muted-foreground">No custom report templates saved yet. Build one below and click Save Template.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs ${
                    editingId === tpl.id ? "border-primary bg-primary/10" : "bg-muted/30"
                  }`}
                >
                  <button
                    type="button"
                    className="font-medium hover:underline text-left"
                    onClick={() => loadTemplateIntoBuilder(tpl)}
                  >
                    {tpl.name}
                  </button>
                  <Badge variant="outline" className="text-[10px]">{tpl.dataSource}</Badge>
                  {!tpl.isVisibleToIsp && <Badge variant="secondary" className="text-[10px]">Hidden from ISP</Badge>}
                  <button
                    type="button"
                    onClick={() => handleDeleteTemplate(tpl.id)}
                    className="text-muted-foreground hover:text-destructive"
                    title="Delete template"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContainer>

        {/* Core Config */}
        <CardContainer className="p-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Report Name *</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Expiring Customers with Unpaid Invoices"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Primary Data Source *</Label>
              <Select value={dataSource} onValueChange={handleSelectSource}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose data source" />
                </SelectTrigger>
                <SelectContent>
                  {dataSources.map((src) => (
                    <SelectItem key={src.key} value={src.key}>
                      {src.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short purpose note"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium">
              <Switch checked={isActive} onCheckedChange={setIsActive} />
              Template Active
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <Switch checked={isVisibleToIsp} onCheckedChange={setIsVisibleToIsp} />
              Visible in Super Admin Custom Reports (`/reports/custom`)
            </label>
          </div>
        </CardContainer>

        {/* Dynamic Filter Conditions */}
        <CardContainer className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-primary" />
              <div>
                <h3 className="text-base font-semibold">Dynamic Conditions Builder</h3>
                <p className="text-xs text-muted-foreground">
                  Combine any rules dynamically. For date fields you can use YYYY-MM-DD or tokens like `today`, `yesterday`, `last_7_days`, `last_30_days`, `this_month`, `next_7_days`.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Select value={logic} onValueChange={(v) => setLogic(v === "OR" ? "OR" : "AND")}>
                <SelectTrigger className="w-[150px] h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="AND">Match ALL (AND)</SelectItem>
                  <SelectItem value="OR">Match ANY (OR)</SelectItem>
                </SelectContent>
              </Select>
              <Button type="button" size="sm" variant="outline" onClick={addCondition}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Condition
              </Button>
            </div>
          </div>

          {rules.length === 0 ? (
            <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
              No conditions added — all rows from {activeSourceMeta?.label} will be included. Click &ldquo;Add Condition&rdquo; to filter dynamically.
            </div>
          ) : (
            <div className="space-y-2.5">
              {rules.map((rule, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-2 rounded-lg border bg-muted/20 p-3 md:grid-cols-12 md:items-center">
                  <div className="md:col-span-3">
                    <Select value={rule.field} onValueChange={(val) => updateCondition(idx, { field: val })}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Field" />
                      </SelectTrigger>
                      <SelectContent>
                        {(activeSourceMeta?.fields || []).map((f) => (
                          <SelectItem key={f.key} value={f.key}>
                            {f.label} ({f.type})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="md:col-span-3">
                    <Select value={rule.operator} onValueChange={(val) => updateCondition(idx, { operator: val })}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Operator" />
                      </SelectTrigger>
                      <SelectContent>
                        {operators.map((op) => (
                          <SelectItem key={op.key} value={op.key}>
                            {op.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {!["is_empty", "is_not_empty", "is_true", "is_false"].includes(rule.operator) && (
                    <div className={rule.operator === "between" ? "md:col-span-2" : "md:col-span-5"}>
                      <Input
                        className="h-8 text-xs"
                        value={rule.value}
                        onChange={(e) => updateCondition(idx, { value: e.target.value })}
                        placeholder="Value (or today / last_7_days)"
                      />
                    </div>
                  )}

                  {rule.operator === "between" && (
                    <div className="md:col-span-3">
                      <Input
                        className="h-8 text-xs"
                        value={rule.valueTo || ""}
                        onChange={(e) => updateCondition(idx, { valueTo: e.target.value })}
                        placeholder="End value"
                      />
                    </div>
                  )}

                  <div className="md:col-span-1 flex justify-end">
                    <Button type="button" variant="ghost" size="sm" onClick={() => removeCondition(idx)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContainer>

        {/* Columns + Sorting */}
        <CardContainer className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Columns className="h-4 w-4 text-primary" />
              <div>
                <h3 className="text-base font-semibold">Output Columns &amp; Sorting</h3>
                <p className="text-xs text-muted-foreground">Choose exact fields to render in the table and exports.</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={sortField || "__none__"} onValueChange={(v) => setSortField(v === "__none__" ? "" : v)}>
                <SelectTrigger className="w-[180px] h-8 text-xs">
                  <SelectValue placeholder="Sort by..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Default Order</SelectItem>
                  {(activeSourceMeta?.fields || []).map((f) => (
                    <SelectItem key={f.key} value={f.key}>{f.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={sortDirection} onValueChange={(v) => setSortDirection(v === "asc" ? "asc" : "desc")}>
                <SelectTrigger className="w-[130px] h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="desc">Descending</SelectItem>
                  <SelectItem value="asc">Ascending</SelectItem>
                </SelectContent>
              </Select>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setSelectedColumns((activeSourceMeta?.fields || []).map((f) => f.key))}
              >
                Select All
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {(activeSourceMeta?.fields || []).map((f) => {
              const checked = selectedColumns.includes(f.key)
              return (
                <label
                  key={f.key}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs cursor-pointer ${
                    checked ? "border-primary bg-primary/5" : ""
                  }`}
                >
                  <input type="checkbox" checked={checked} onChange={() => toggleColumn(f.key)} />
                  <span className="truncate">{f.label}</span>
                </label>
              )
            })}
          </div>
        </CardContainer>

        {/* Dashboard Components Picker */}
        <CardContainer className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LayoutDashboard className="h-4 w-4 text-primary" />
              <div>
                <h3 className="text-base font-semibold">
                  Include Components From All Dashboards ({dashboardWidgets.length} selected)
                </h3>
                <p className="text-xs text-muted-foreground">
                  Attach live KPI cards &amp; breakdowns from Overview, Main, Today&apos;s, Expiring, Customer, Finance, NAS, Tickets/Tasks, and System Info dashboards.
                </p>
              </div>
            </div>
            {dashboardWidgets.length > 0 && (
              <Button type="button" size="sm" variant="outline" onClick={() => setDashboardWidgets([])}>
                Clear Components
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {componentsByDashboard.map(([dashName, items]) => (
              <div key={dashName} className="rounded-xl border p-3.5 space-y-2">
                <div className="text-xs font-semibold text-primary">{dashName}</div>
                {items.map((comp) => {
                  const checked = dashboardWidgets.includes(comp.key)
                  return (
                    <label key={comp.key} className="flex items-start gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={checked}
                        onChange={() => toggleWidget(comp.key)}
                      />
                      <span>{comp.label}</span>
                    </label>
                  )
                })}
              </div>
            ))}
          </div>
        </CardContainer>

        {/* Live Preview */}
        {previewResult && (
          <div className="space-y-4">
            <CardContainer className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-base font-semibold">{previewResult.name}</div>
                <div className="text-xs text-muted-foreground">
                  Showing {previewResult.rows.length} of {previewResult.totalCount} matched records
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => handleExportPreview("csv")} disabled={exporting !== null}>
                  <Download className="mr-1.5 h-3.5 w-3.5" /> CSV
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleExportPreview("excel")} disabled={exporting !== null}>
                  <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5 text-emerald-600" /> Excel
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleExportPreview("pdf")} disabled={exporting !== null}>
                  <FileText className="mr-1.5 h-3.5 w-3.5 text-rose-600" /> PDF
                </Button>
              </div>
            </CardContainer>

            <DynamicWidgetsRenderer widgetsData={previewResult.widgetsData} />

            <CardContainer className="p-0 overflow-hidden">
              <div className="overflow-x-auto max-h-[520px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {previewResult.columns.map((c) => (
                        <TableHead key={c.key} className="whitespace-nowrap text-xs">
                          {c.label}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewResult.rows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={Math.max(previewResult.columns.length, 1)} className="text-center py-8 text-muted-foreground">
                          No rows matched your conditions.
                        </TableCell>
                      </TableRow>
                    ) : (
                      previewResult.rows.map((r, ri) => (
                        <TableRow key={ri}>
                          {previewResult.columns.map((c) => (
                            <TableCell key={c.key} className="text-xs whitespace-nowrap">
                              {typeof r[c.key] === "boolean"
                                ? r[c.key] ? "Yes" : "No"
                                : String(r[c.key] ?? "")}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContainer>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
