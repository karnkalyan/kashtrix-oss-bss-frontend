"use client"

import React, { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { usePlatformCustomization } from "@/contexts/PlatformCustomizationContext"
import { toast } from "react-hot-toast"
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Play,
  Search,
  ShieldAlert,
  SlidersHorizontal,
} from "lucide-react"

type TemplateItem = {
  id: number
  name: string
  description: string
  dataSource: string
  dashboardWidgets: string[]
}

export default function CustomDynamicReportsPage() {
  const { isPlatformSuperAdmin, hasPermission, loading: authLoading } = useAuth()
  const { isPageItemPermitted, getPageOverride } = usePlatformCustomization()
  const override = getPageOverride("/reports/custom")

  const canShowWidgets = isPageItemPermitted("reports_custom", "dashboardWidgets")
  const canShowTable = isPageItemPermitted("reports_custom", "dataTable")
  const canExport =
    isPlatformSuperAdmin ||
    (isPageItemPermitted("reports_custom", "export") &&
      hasPermission("export_data") &&
      !hasPermission("customer_disable_excel_export_report"))

  const [templates, setTemplates] = useState<TemplateItem[]>([])
  const [selectedId, setSelectedId] = useState<string>("")
  const [loadingTemplates, setLoadingTemplates] = useState(true)
  const [running, setRunning] = useState(false)
  const [exporting, setExporting] = useState<string | null>(null)

  const [search, setSearch] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

  const [result, setResult] = useState<{
    name: string
    description: string
    dataSource: string
    columns: { key: string; label: string }[]
    totalCount: number
    rows: Record<string, any>[]
    widgetsData?: Record<string, any>
  } | null>(null)

  const loadTemplates = useCallback(async () => {
    if (!isPlatformSuperAdmin) return
    setLoadingTemplates(true)
    try {
      const res = await apiRequest<{ success: boolean; data: TemplateItem[] }>("/custom-reports/templates")
      const list = res?.data || []
      setTemplates(list)
      if (list.length > 0 && !selectedId) {
        setSelectedId(String(list[0].id))
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load dynamic reports")
    } finally {
      setLoadingTemplates(false)
    }
  }, [selectedId, isPlatformSuperAdmin])

  useEffect(() => {
    if (!authLoading && isPlatformSuperAdmin) {
      loadTemplates()
    }
  }, [authLoading, isPlatformSuperAdmin, loadTemplates])

  const runSelectedReport = useCallback(
    async (tplId?: string) => {
      const id = tplId || selectedId
      if (!id) return
      setRunning(true)
      try {
        const qs = new URLSearchParams({ format: "json" })
        if (search.trim()) qs.set("search", search.trim())
        if (startDate) qs.set("startDate", startDate)
        if (endDate) qs.set("endDate", endDate)
        const res = await apiRequest<{ success: boolean; data: typeof result }>(
          `/custom-reports/templates/${id}/run?${qs.toString()}`
        )
        if (res?.data) {
          setResult(res.data)
        }
      } catch (err: any) {
        toast.error(err?.message || "Failed to run report")
      } finally {
        setRunning(false)
      }
    },
    [selectedId, search, startDate, endDate]
  )

  useEffect(() => {
    if (selectedId) {
      runSelectedReport(selectedId)
    }
  }, [selectedId])

  const handleExport = async (fmt: "csv" | "excel" | "pdf") => {
    if (!selectedId) return
    setExporting(fmt)
    try {
      const qs = new URLSearchParams({ format: fmt })
      if (search.trim()) qs.set("search", search.trim())
      if (startDate) qs.set("startDate", startDate)
      if (endDate) qs.set("endDate", endDate)
      const base = getDynamicBaseUrl().replace(/\/+$/, "")
      const response = await fetch(`${base}/custom-reports/templates/${selectedId}/run?${qs.toString()}`, {
        method: "GET",
        credentials: "include",
        headers: {
          "x-selected-branch-id": typeof window !== "undefined" ? localStorage.getItem("selected-branch-id") || "" : "",
        },
      })
      if (!response.ok) throw new Error("Failed to export custom report")
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      const ext = fmt === "excel" ? "xlsx" : fmt
      a.download = `custom_report_${selectedId}.${ext}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success(`Exported ${fmt.toUpperCase()}`)
    } catch (err: any) {
      toast.error(err?.message || "Failed to export")
    } finally {
      setExporting(null)
    }
  }

  if (authLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Loading...</span>
        </div>
      </DashboardLayout>
    )
  }

  if (!isPlatformSuperAdmin) {
    return (
      <DashboardLayout>
        <CardContainer className="mx-auto mt-10 max-w-lg p-8 text-center">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-destructive" />
          <h2 className="text-lg font-semibold">Super Admin Access Only</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Dynamic Custom Reports are strictly restricted to Software Team Super Admin.
          </p>
        </CardContainer>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="w-full px-4 py-6 space-y-6">
        <PageHeader
          title={override?.title || "Dynamic Custom Reports"}
          description={override?.description || "Run dynamic reports configured with live dashboard KPIs, breakdowns, and filtered records."}
          actions={[
            { label: "Reports Hub", href: "/reports", variant: "outline" },
            ...(isPlatformSuperAdmin
              ? [
                  {
                    label: "Open Report Builder",
                    href: "/super-admin/dynamic-reports",
                    icon: <SlidersHorizontal className="h-4 w-4" />,
                  },
                ]
              : []),
          ]}
        />

        <CardContainer className="p-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Select Report Template</Label>
              <Select value={selectedId} onValueChange={(v) => setSelectedId(v)}>
                <SelectTrigger>
                  <SelectValue placeholder={loadingTemplates ? "Loading..." : "Choose a custom report"} />
                </SelectTrigger>
                <SelectContent>
                  {templates.map((t) => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Dashboard Widget Start Date</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label>Dashboard Widget End Date</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label>Quick Search</Label>
              <div className="relative flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter rows..."
                  />
                </div>
                <Button type="button" onClick={() => runSelectedReport()} disabled={running || !selectedId}>
                  {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </div>

          {canExport && selectedId && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <BarChart3 className="h-4 w-4" />
                {result ? `${result.totalCount} record(s) matched` : "Select a template to generate"}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => handleExport("csv")} disabled={exporting !== null}>
                  <Download className="mr-1.5 h-3.5 w-3.5" /> CSV
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleExport("excel")} disabled={exporting !== null}>
                  <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5 text-emerald-600" /> Excel
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleExport("pdf")} disabled={exporting !== null}>
                  <FileText className="mr-1.5 h-3.5 w-3.5 text-rose-600" /> PDF
                </Button>
              </div>
            </div>
          )}
        </CardContainer>

        {!loadingTemplates && templates.length === 0 && (
          <CardContainer className="p-8 text-center space-y-3">
            <div className="text-sm font-medium">No Custom Reports Configured Yet</div>
            <p className="text-xs text-muted-foreground">
              Ask the Software Team Super Admin to create and publish a dynamic report template.
            </p>
            {isPlatformSuperAdmin && (
              <Link href="/super-admin/dynamic-reports">
                <Button size="sm">Create in Dynamic Report Builder</Button>
              </Link>
            )}
          </CardContainer>
        )}

        {running ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="mr-2 h-6 w-6 animate-spin text-primary" />
            <span className="text-sm text-muted-foreground">Generating dynamic report...</span>
          </div>
        ) : result ? (
          <div className="space-y-4">
            {result.description && (
              <div className="text-xs text-muted-foreground">{result.description}</div>
            )}

            {canShowWidgets && <DynamicWidgetsRenderer widgetsData={result.widgetsData} />}

            {canShowTable && (
              <CardContainer
                title={
                  <span className="flex items-center gap-2">
                    <span>{result.name}</span>
                    <Badge variant="outline">{result.totalCount} rows</Badge>
                  </span> as any
                }
                className="p-0"
              >
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {result.columns.map((c) => (
                          <TableHead key={c.key} className="whitespace-nowrap text-xs">
                            {c.label}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {result.rows.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={Math.max(result.columns.length, 1)} className="text-center py-10 text-muted-foreground">
                            No matching records found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        result.rows.map((r, ri) => (
                          <TableRow key={ri}>
                            {result.columns.map((c) => (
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
            )}
          </div>
        ) : null}
      </div>
    </DashboardLayout>
  )
}
