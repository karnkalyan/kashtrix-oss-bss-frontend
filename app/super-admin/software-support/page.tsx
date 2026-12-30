"use client"

import React, { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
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
import { useAuth } from "@/contexts/AuthContext"
import { toast } from "react-hot-toast"
import {
  AlertTriangle,
  Bug,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Eye,
  Flame,
  FolderOpen,
  Lightbulb,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react"

interface SoftwareIssueRow {
  id: number
  ticketNumber: string
  title: string
  description: string
  issueType: string
  status: string
  moduleName?: string | null
  referenceContext?: string | null
  frequency?: string | null
  emailSent?: boolean
  screenshots?: Array<{ url: string; filename?: string; originalName?: string }>
  createdAt: string
  isp?: { id: number; companyName?: string | null } | null
  branch?: { id: number; name?: string | null; code?: string | null } | null
  createdBy?: { id: number; name?: string | null; email?: string | null; isPlatformSuperAdmin?: boolean } | null
  _count?: { comments: number }
}

interface IspBreakdownItem {
  ispId: number
  companyName: string
  total: number
  opened: number
  onProgress: number
  review: number
  closed: number
  open: number
  urgent: number
}

interface DashboardSummary {
  total: number
  opened: number
  onProgress: number
  review: number
  closed: number
  urgent: number
  emailSent?: number
  emailFailed?: number
  byType?: Record<string, number>
  ispBreakdown?: IspBreakdownItem[]
}

interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

const STATUS_META: Record<string, { label: string; className: string }> = {
  OPENED: {
    label: "Created / Opened",
    className: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300",
  },
  ON_PROGRESS: {
    label: "On Progress",
    className: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  },
  REVIEW: {
    label: "Review",
    className: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-300",
  },
  CLOSED: {
    label: "Closed",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
  },
}

const TYPE_META: Record<
  string,
  { label: string; className: string; barColor: string; icon: React.ComponentType<{ className?: string }> }
> = {
  URGENT: {
    label: "Urgent",
    className: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300",
    barColor: "bg-rose-500",
    icon: Flame,
  },
  HIGH: {
    label: "High Priority",
    className: "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-300",
    barColor: "bg-orange-500",
    icon: Flame,
  },
  BUG: {
    label: "Software Bug",
    className: "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300",
    barColor: "bg-red-500",
    icon: Bug,
  },
  ENHANCEMENT: {
    label: "Enhancement",
    className: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300",
    barColor: "bg-indigo-500",
    icon: Wrench,
  },
  FEATURE_REQUEST: {
    label: "Feature Request",
    className: "border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-800 dark:bg-purple-950/50 dark:text-purple-300",
    barColor: "bg-purple-500",
    icon: Lightbulb,
  },
  CASUAL: {
    label: "Casual",
    className: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
    barColor: "bg-slate-500",
    icon: Sparkles,
  },
  LOW: {
    label: "Low",
    className: "border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300",
    barColor: "bg-teal-500",
    icon: Sparkles,
  },
}

const STATUS_OPTIONS = [
  { value: "OPENED", label: "Created / Opened" },
  { value: "ON_PROGRESS", label: "On Progress" },
  { value: "REVIEW", label: "Review" },
  { value: "CLOSED", label: "Closed" },
]

const ALLOWED_STATUS_TRANSITIONS: Record<string, string[]> = {
  OPENED: ["ON_PROGRESS", "REVIEW", "CLOSED"],
  ON_PROGRESS: ["REVIEW", "CLOSED"],
  REVIEW: ["ON_PROGRESS", "CLOSED"],
  CLOSED: [],
}

function formatDateTime(val?: string | null) {
  if (!val) return "—"
  const d = new Date(val)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export default function SuperAdminSoftwareSupportDashboardPage() {
  const { isPlatformSuperAdmin, loading: authLoading } = useAuth()

  const [issues, setIssues] = useState<SoftwareIssueRow[]>([])
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  })
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState<number | null>(null)

  const [scope, setScope] = useState<"all" | "isp">("all")
  const [filterIspId, setFilterIspId] = useState<string>("ALL")
  const [statusFilter, setStatusFilter] = useState<string>("ALL")
  const [typeFilter, setTypeFilter] = useState<string>("ALL")
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)

  const loadDashboard = useCallback(async () => {
    if (!isPlatformSuperAdmin) return
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("page", String(page))
      params.set("limit", String(limit))
      if (scope === "all") params.set("scope", "all")
      if (scope === "all" && filterIspId !== "ALL") params.set("filterIspId", filterIspId)
      if (statusFilter !== "ALL") params.set("status", statusFilter)
      if (typeFilter !== "ALL") params.set("issueType", typeFilter)
      if (search.trim()) params.set("search", search.trim())

      const res = await apiRequest<{
        success: boolean
        data: SoftwareIssueRow[]
        summary?: DashboardSummary | null
        pagination?: PaginationMeta
      }>(`/software-support?${params.toString()}`)

      setIssues(Array.isArray(res?.data) ? res.data : [])
      setSummary(res?.summary || null)
      if (res?.pagination) {
        setPagination(res.pagination)
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Software Support dashboard")
    } finally {
      setLoading(false)
    }
  }, [isPlatformSuperAdmin, page, limit, scope, filterIspId, statusFilter, typeFilter, search])

  useEffect(() => {
    if (!authLoading && isPlatformSuperAdmin) {
      loadDashboard()
    }
  }, [authLoading, isPlatformSuperAdmin, loadDashboard])

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1)
      setSearch(searchInput)
    }, 300)
    return () => clearTimeout(t)
  }, [searchInput])

  const handleStatusChange = async (issueId: number, nextStatus: string) => {
    setUpdatingId(issueId)
    try {
      await apiRequest(`/software-support/${issueId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      })
      toast.success(`Ticket status updated to ${STATUS_META[nextStatus]?.label || nextStatus}`)
      await loadDashboard()
    } catch (err: any) {
      toast.error(err?.message || "Failed to update ticket status")
    } finally {
      setUpdatingId(null)
    }
  }

  const handleResetFilters = () => {
    setFilterIspId("ALL")
    setStatusFilter("ALL")
    setTypeFilter("ALL")
    setSearchInput("")
    setSearch("")
    setPage(1)
  }

  if (authLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-24">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Loading dashboard...</span>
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
            This Software Support Dashboard is restricted to the Software Team Super Admin.
          </p>
        </CardContainer>
      </DashboardLayout>
    )
  }

  const totalCount = summary?.total ?? 0
  const startRow = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1
  const endRow = Math.min(pagination.total, pagination.page * pagination.limit)

  return (
    <DashboardLayout>
      <div className="w-full space-y-6">
        <PageHeader
          title="Software Support Dashboard"
          description="Dedicated Software Team workspace to monitor platform-wide tickets, priorities, ISP queues, and email delivery."
          badge={{ text: "Super Admin Only", variant: "secondary" }}
          actions={[
            {
              label: "Email Setup",
              href: "/super-admin/software-email",
              variant: "outline",
              icon: <Mail className="mr-2 h-4 w-4" />,
            },
            {
              label: "Support Forum",
              href: "/support/software-forum",
              variant: "outline",
              icon: <MessageSquare className="mr-2 h-4 w-4" />,
            },
            {
              label: "New Issue Ticket",
              href: "/support/software-forum/create",
              icon: <Plus className="mr-2 h-4 w-4" />,
            },
          ]}
        />

        {/* Scope & Quick Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3.5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Crown className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold">Cross-Platform Queue Scope</p>
              <p className="text-xs text-muted-foreground">
                Viewing {scope === "all" ? "all tenant ISPs" : "currently selected ISP"}
                {scope === "all" && filterIspId !== "ALL" ? ` • Filtered to ISP #${filterIspId}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={scope === "all" ? "default" : "outline"}
              onClick={() => {
                setScope("all")
                setPage(1)
              }}
            >
              All ISPs
            </Button>
            <Button
              size="sm"
              variant={scope === "isp" ? "default" : "outline"}
              onClick={() => {
                setScope("isp")
                setFilterIspId("ALL")
                setPage(1)
              }}
            >
              Current ISP
            </Button>
            <Button size="sm" variant="outline" onClick={loadDashboard}>
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
          <button
            type="button"
            onClick={() => {
              setStatusFilter("ALL")
              setTypeFilter("ALL")
              setPage(1)
            }}
            className="text-left"
          >
            <CardContainer className="h-full p-4 transition hover:border-primary/40">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Total Tickets</span>
                <FolderOpen className="h-4 w-4 text-slate-500" />
              </div>
              <p className="mt-2 text-2xl font-bold">{summary?.total ?? 0}</p>
            </CardContainer>
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusFilter("OPENED")
              setPage(1)
            }}
            className="text-left"
          >
            <CardContainer className="h-full p-4 transition hover:border-sky-400">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Opened</span>
                <AlertTriangle className="h-4 w-4 text-sky-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-sky-600 dark:text-sky-400">
                {summary?.opened ?? 0}
              </p>
            </CardContainer>
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusFilter("ON_PROGRESS")
              setPage(1)
            }}
            className="text-left"
          >
            <CardContainer className="h-full p-4 transition hover:border-amber-400">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>On Progress</span>
                <Clock className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">
                {summary?.onProgress ?? 0}
              </p>
            </CardContainer>
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusFilter("REVIEW")
              setPage(1)
            }}
            className="text-left"
          >
            <CardContainer className="h-full p-4 transition hover:border-violet-400">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>In Review</span>
                <Eye className="h-4 w-4 text-violet-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-violet-600 dark:text-violet-400">
                {summary?.review ?? 0}
              </p>
            </CardContainer>
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusFilter("CLOSED")
              setPage(1)
            }}
            className="text-left"
          >
            <CardContainer className="h-full p-4 transition hover:border-emerald-400">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Closed</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {summary?.closed ?? 0}
              </p>
            </CardContainer>
          </button>

          <button
            type="button"
            onClick={() => {
              setTypeFilter("URGENT")
              setStatusFilter("ALL")
              setPage(1)
            }}
            className="text-left"
          >
            <CardContainer className="h-full p-4 transition hover:border-rose-400">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Urgent Open</span>
                <Flame className="h-4 w-4 text-rose-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-rose-600 dark:text-rose-400">
                {summary?.urgent ?? 0}
              </p>
            </CardContainer>
          </button>

          <CardContainer className="h-full p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Emails Sent</span>
              <Mail className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-2 text-2xl font-bold">{summary?.emailSent ?? 0}</p>
            {(summary?.emailFailed ?? 0) > 0 && (
              <p className="mt-0.5 text-[11px] text-amber-600 dark:text-amber-400">
                {summary?.emailFailed} pending/failed
              </p>
            )}
          </CardContainer>
        </div>

        {/* Analytics Panels: Organization Breakdown & Priority Breakdown */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <CardContainer
            title="Tickets by Organization (ISP)"
            description="Click any organization row to filter the ticket queue below."
          >
            {!summary?.ispBreakdown || summary.ispBreakdown.length === 0 ? (
              <p className="text-sm text-muted-foreground">No tickets recorded yet.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Organization</TableHead>
                      <TableHead className="text-right">Opened</TableHead>
                      <TableHead className="text-right">Progress</TableHead>
                      <TableHead className="text-right">Review</TableHead>
                      <TableHead className="text-right">Closed</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {summary.ispBreakdown.map((item) => {
                      const active = scope === "all" && filterIspId === String(item.ispId)
                      return (
                        <TableRow
                          key={item.ispId}
                          onClick={() => {
                            if (scope !== "all") setScope("all")
                            setFilterIspId(active ? "ALL" : String(item.ispId))
                            setPage(1)
                          }}
                          className={`cursor-pointer ${active ? "bg-primary/10" : "hover:bg-muted/40"}`}
                        >
                          <TableCell className="font-medium text-xs">
                            <div className="flex items-center gap-1.5">
                              <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                              <span>{item.companyName}</span>
                              {item.urgent > 0 && (
                                <Badge variant="destructive" className="px-1.5 py-0 text-[10px]">
                                  {item.urgent} urgent
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right text-xs text-sky-600 font-semibold">
                            {item.opened}
                          </TableCell>
                          <TableCell className="text-right text-xs text-amber-600 font-semibold">
                            {item.onProgress}
                          </TableCell>
                          <TableCell className="text-right text-xs text-violet-600 font-semibold">
                            {item.review}
                          </TableCell>
                          <TableCell className="text-right text-xs text-emerald-600 font-semibold">
                            {item.closed}
                          </TableCell>
                          <TableCell className="text-right text-xs font-bold">{item.total}</TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContainer>

          <CardContainer
            title="Issue Type & Priority Mix"
            description="Distribution across ticket classifications; click to filter the queue."
          >
            <div className="space-y-3">
              {Object.entries(TYPE_META).map(([typeKey, meta]) => {
                const count = summary?.byType?.[typeKey] ?? 0
                const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0
                const TypeIcon = meta.icon
                const active = typeFilter === typeKey
                return (
                  <button
                    key={typeKey}
                    type="button"
                    onClick={() => {
                      setTypeFilter(active ? "ALL" : typeKey)
                      setPage(1)
                    }}
                    className={`w-full rounded-lg border p-2.5 text-left transition ${
                      active ? "border-primary bg-primary/5" : "hover:bg-muted/30"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <TypeIcon className="h-3.5 w-3.5" />
                        {meta.label}
                      </span>
                      <span className="text-muted-foreground">
                        <strong className="text-foreground">{count}</strong> ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full ${meta.barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                )
              })}
            </div>
          </CardContainer>
        </div>

        {/* Queue Filters */}
        <CardContainer className="p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search tickets by ticket #, title, module, customer/invoice ref, or description..."
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {scope === "all" && summary?.ispBreakdown && summary.ispBreakdown.length > 0 && (
                <Select
                  value={filterIspId}
                  onValueChange={(v) => {
                    setFilterIspId(v)
                    setPage(1)
                  }}
                >
                  <SelectTrigger className="w-[190px]">
                    <SelectValue placeholder="All Organizations" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Organizations</SelectItem>
                    {summary.ispBreakdown.map((item) => (
                      <SelectItem key={item.ispId} value={String(item.ispId)}>
                        {item.companyName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              <Select
                value={statusFilter}
                onValueChange={(v) => {
                  setStatusFilter(v)
                  setPage(1)
                }}
              >
                <SelectTrigger className="w-[175px]">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={typeFilter}
                onValueChange={(v) => {
                  setTypeFilter(v)
                  setPage(1)
                }}
              >
                <SelectTrigger className="w-[175px]">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Types</SelectItem>
                  {Object.entries(TYPE_META).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {(filterIspId !== "ALL" || statusFilter !== "ALL" || typeFilter !== "ALL" || searchInput) && (
                <Button variant="ghost" size="sm" onClick={handleResetFilters}>
                  Clear
                </Button>
              )}
            </div>
          </div>
        </CardContainer>

        {/* Paginated Queue Table with Inline Status Dropdown */}
        <CardContainer className="overflow-hidden p-0">
          <div className="w-full overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[135px]">Ticket #</TableHead>
                  <TableHead className="min-w-[250px]">Issue & Module</TableHead>
                  <TableHead className="min-w-[160px]">Organization / Branch</TableHead>
                  <TableHead className="w-[155px]">Type / Priority</TableHead>
                  <TableHead className="w-[205px]">Status</TableHead>
                  <TableHead className="min-w-[160px]">Submitted By</TableHead>
                  <TableHead className="w-[100px] text-center">Activity</TableHead>
                  <TableHead className="w-[160px]">Created</TableHead>
                  <TableHead className="w-[95px] text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="h-40 text-center">
                      <div className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading tickets...
                      </div>
                    </TableCell>
                  </TableRow>
                ) : issues.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="h-36 text-center text-sm text-muted-foreground">
                      No matching tickets found.
                    </TableCell>
                  </TableRow>
                ) : (
                  issues.map((issue) => {
                    const stMeta = STATUS_META[issue.status] || STATUS_META.OPENED
                    const typeMeta = TYPE_META[issue.issueType] || TYPE_META.CASUAL
                    const TypeIcon = typeMeta.icon
                    const screenshotCount = Array.isArray(issue.screenshots) ? issue.screenshots.length : 0
                    const commentCount = issue._count?.comments ?? 0

                    return (
                      <TableRow key={issue.id} className="hover:bg-muted/40">
                        <TableCell className="align-top font-mono text-xs font-semibold">
                          <Link
                            href={`/support/software-forum/${issue.id}`}
                            className="inline-flex items-center rounded border bg-muted/50 px-2 py-1 text-primary hover:underline"
                          >
                            {issue.ticketNumber}
                          </Link>
                        </TableCell>

                        <TableCell className="align-top">
                          <div className="space-y-1">
                            <Link
                              href={`/support/software-forum/${issue.id}`}
                              className="line-clamp-1 font-medium text-foreground hover:text-primary hover:underline"
                            >
                              {issue.title}
                            </Link>
                            <p className="line-clamp-1 text-xs text-muted-foreground">
                              {issue.description}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {issue.moduleName && (
                                <Badge variant="outline" className="text-[11px] font-normal">
                                  {issue.moduleName}
                                </Badge>
                              )}
                              {issue.referenceContext && (
                                <Badge variant="secondary" className="text-[11px] font-normal">
                                  Ref: {issue.referenceContext}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="align-top text-xs">
                          <div className="font-medium">{issue.isp?.companyName || "ISP"}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {issue.branch?.name || "Global / Head Office"}
                          </div>
                        </TableCell>

                        <TableCell className="align-top">
                          <Badge variant="outline" className={`gap-1 ${typeMeta.className}`}>
                            <TypeIcon className="h-3 w-3" />
                            {typeMeta.label}
                          </Badge>
                        </TableCell>

                        <TableCell className="align-top">
                          {issue.status === "CLOSED" ? (
                            <Badge variant="outline" className={`gap-1 ${stMeta.className}`}>
                              <Lock className="h-3 w-3" />
                              Closed (Locked)
                            </Badge>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <Select
                                value={issue.status}
                                disabled={updatingId === issue.id}
                                onValueChange={(val) => {
                                  const allowed = ALLOWED_STATUS_TRANSITIONS[issue.status] || []
                                  if (val !== issue.status && allowed.includes(val)) {
                                    handleStatusChange(issue.id, val)
                                  }
                                }}
                              >
                                <SelectTrigger className={`h-8 w-[178px] text-xs font-medium ${stMeta.className}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {STATUS_OPTIONS.map((opt) => {
                                    const allowed = ALLOWED_STATUS_TRANSITIONS[issue.status] || []
                                    const isDisabled = opt.value !== issue.status && !allowed.includes(opt.value)
                                    return (
                                      <SelectItem key={opt.value} value={opt.value} disabled={isDisabled}>
                                        {opt.label}
                                      </SelectItem>
                                    )
                                  })}
                                </SelectContent>
                              </Select>
                              {updatingId === issue.id && (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                              )}
                            </div>
                          )}
                        </TableCell>

                        <TableCell className="align-top text-xs">
                          <div className="font-medium">{issue.createdBy?.name || "User"}</div>
                          {issue.createdBy?.email && (
                            <div className="truncate max-w-[170px] text-muted-foreground">
                              {issue.createdBy.email}
                            </div>
                          )}
                        </TableCell>

                        <TableCell className="align-top text-center">
                          <div className="inline-flex items-center gap-3 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <MessageSquare className="h-3.5 w-3.5" />
                              {commentCount}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Paperclip className="h-3.5 w-3.5" />
                              {screenshotCount}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="align-top text-xs text-muted-foreground whitespace-nowrap">
                          {formatDateTime(issue.createdAt)}
                        </TableCell>

                        <TableCell className="align-top text-right">
                          <Button asChild variant="outline" size="sm" className="h-8 gap-1.5">
                            <Link href={`/support/software-forum/${issue.id}`}>
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col gap-3 border-t bg-muted/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-muted-foreground">
              Showing <span className="font-medium text-foreground">{startRow}</span> to{" "}
              <span className="font-medium text-foreground">{endRow}</span> of{" "}
              <span className="font-medium text-foreground">{pagination.total}</span> tickets
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>Rows:</span>
                <Select
                  value={String(limit)}
                  onValueChange={(val) => {
                    setLimit(Number(val))
                    setPage(1)
                  }}
                >
                  <SelectTrigger className="h-8 w-[76px] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="mr-1 h-4 w-4" />
                  Prev
                </Button>
                <span className="px-2 text-xs font-medium">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5"
                  disabled={pagination.page >= pagination.totalPages || loading}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                >
                  Next
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </CardContainer>
      </div>
    </DashboardLayout>
  )
}
