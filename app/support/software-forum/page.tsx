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
  Eye,
  Flame,
  FolderOpen,
  LayoutDashboard,
  Lightbulb,
  Loader2,
  Lock,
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
  scenario?: string | null
  issueType: string
  status: string
  moduleName?: string | null
  pageUrl?: string | null
  referenceContext?: string | null
  frequency?: string | null
  screenshots?: Array<{ url: string; filename?: string; originalName?: string }>
  createdAt: string
  updatedAt: string
  closedAt?: string | null
  isp?: { id: number; companyName?: string | null } | null
  branch?: { id: number; name?: string | null; code?: string | null } | null
  createdBy?: { id: number; name?: string | null; email?: string | null; isPlatformSuperAdmin?: boolean } | null
  _count?: { comments: number }
}

interface DashboardSummary {
  total: number
  opened: number
  onProgress: number
  review: number
  closed: number
  urgent: number
  byType?: {
    URGENT: number
    BUG: number
    ENHANCEMENT: number
    FEATURE_REQUEST: number
    CASUAL: number
  }
  ispBreakdown?: Array<{
    ispId: number
    companyName: string
    total: number
    open: number
    urgent: number
  }>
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

const TYPE_META: Record<string, { label: string; className: string; icon: React.ComponentType<{ className?: string }> }> = {
  URGENT: {
    label: "Urgent",
    className: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300",
    icon: Flame,
  },
  HIGH: {
    label: "High Priority",
    className: "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-300",
    icon: Flame,
  },
  BUG: {
    label: "Software Bug",
    className: "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300",
    icon: Bug,
  },
  ENHANCEMENT: {
    label: "Enhancement",
    className: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300",
    icon: Wrench,
  },
  FEATURE_REQUEST: {
    label: "Feature Request",
    className: "border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-800 dark:bg-purple-950/50 dark:text-purple-300",
    icon: Lightbulb,
  },
  CASUAL: {
    label: "Casual",
    className: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
    icon: Sparkles,
  },
  LOW: {
    label: "Low",
    className: "border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300",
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

export default function SoftwareSupportForumPage() {
  const { hasPermission, isPlatformSuperAdmin } = useAuth()

  const canView =
    isPlatformSuperAdmin ||
    hasPermission("nav_support_software_forum") ||
    hasPermission("support_software_forum_view")
  const canCreate =
    isPlatformSuperAdmin ||
    hasPermission("nav_support_software_forum") ||
    hasPermission("support_software_forum_create")
  const canUpdateStatus =
    isPlatformSuperAdmin ||
    hasPermission("nav_support_software_forum") ||
    hasPermission("support_software_forum_status")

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

  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [typeFilter, setTypeFilter] = useState("ALL")
  const [scope, setScope] = useState<"isp" | "all">("isp")
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)

  const loadIssues = useCallback(async () => {
    if (!canView) return
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("page", String(page))
      params.set("limit", String(limit))
      if (statusFilter !== "ALL") params.set("status", statusFilter)
      if (typeFilter !== "ALL") params.set("issueType", typeFilter)
      if (search.trim()) params.set("search", search.trim())
      if (isPlatformSuperAdmin && scope === "all") params.set("scope", "all")

      const res = await apiRequest<{
        success: boolean
        data: SoftwareIssueRow[]
        summary?: DashboardSummary | null
        pagination?: PaginationMeta
      }>(`/software-support?${params.toString()}`)

      setIssues(Array.isArray(res?.data) ? res.data : [])
      setSummary(isPlatformSuperAdmin ? res?.summary || null : null)
      if (res?.pagination) {
        setPagination(res.pagination)
      } else {
        const count = Array.isArray(res?.data) ? res.data.length : 0
        setPagination({ page: 1, limit, total: count, totalPages: 1 })
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load software support issues")
    } finally {
      setLoading(false)
    }
  }, [canView, page, limit, statusFilter, typeFilter, search, isPlatformSuperAdmin, scope])

  useEffect(() => {
    loadIssues()
  }, [loadIssues])

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1)
      setSearch(searchInput)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  const handleStatusChange = async (issueId: number, nextStatus: string) => {
    if (!canUpdateStatus) return
    setUpdatingId(issueId)
    try {
      await apiRequest(`/software-support/${issueId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      })
      toast.success(`Ticket status updated to ${STATUS_META[nextStatus]?.label || nextStatus}`)
      await loadIssues()
    } catch (err: any) {
      toast.error(err?.message || "Failed to update ticket status")
    } finally {
      setUpdatingId(null)
    }
  }

  const handleClearFilters = () => {
    setSearchInput("")
    setSearch("")
    setStatusFilter("ALL")
    setTypeFilter("ALL")
    setPage(1)
  }

  if (!canView) {
    return (
      <DashboardLayout>
        <CardContainer className="mx-auto mt-10 max-w-lg p-8 text-center">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-destructive" />
          <h2 className="text-lg font-semibold">Access Restricted</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            You do not have permission to view the Software Support Forum.
          </p>
        </CardContainer>
      </DashboardLayout>
    )
  }

  const startRow = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1
  const endRow = Math.min(pagination.total, pagination.page * pagination.limit)

  return (
    <DashboardLayout>
      <div className="w-full space-y-6">
        <PageHeader
          title="Software Support Forum"
          description="Submit, track, and collaborate on software issues, bugs, and feature requests."
          actions={[
            ...(isPlatformSuperAdmin
              ? [
                  {
                    label: "Super Admin Dashboard",
                    href: "/super-admin/software-support",
                    variant: "outline" as const,
                    icon: <LayoutDashboard className="mr-2 h-4 w-4" />,
                  },
                ]
              : []),
            ...(canCreate
              ? [
                  {
                    label: "New Issue Ticket",
                    href: "/support/software-forum/create",
                    icon: <Plus className="mr-2 h-4 w-4" />,
                  },
                ]
              : []),
          ]}
        />

        {/* Dedicated Dashboard: strictly visible ONLY to Software Team Super Admin */}
        {isPlatformSuperAdmin && (
          <div className="space-y-4 rounded-xl border bg-card/70 p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <LayoutDashboard className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">Software Team Super Admin Dashboard</h2>
                  <p className="text-xs text-muted-foreground">
                    Platform-wide ticket queue metrics across {scope === "all" ? "all ISPs" : "current ISP"}.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={scope === "isp" ? "default" : "outline"}
                  onClick={() => {
                    setScope("isp")
                    setPage(1)
                  }}
                >
                  Current ISP
                </Button>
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
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <CardContainer className="p-3.5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Total Tickets</span>
                  <FolderOpen className="h-4 w-4 text-slate-500" />
                </div>
                <p className="mt-1.5 text-2xl font-bold">{summary?.total ?? 0}</p>
              </CardContainer>

              <CardContainer className="p-3.5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Opened</span>
                  <AlertTriangle className="h-4 w-4 text-sky-500" />
                </div>
                <p className="mt-1.5 text-2xl font-bold text-sky-600 dark:text-sky-400">
                  {summary?.opened ?? 0}
                </p>
              </CardContainer>

              <CardContainer className="p-3.5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>On Progress</span>
                  <Clock className="h-4 w-4 text-amber-500" />
                </div>
                <p className="mt-1.5 text-2xl font-bold text-amber-600 dark:text-amber-400">
                  {summary?.onProgress ?? 0}
                </p>
              </CardContainer>

              <CardContainer className="p-3.5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>In Review</span>
                  <Eye className="h-4 w-4 text-violet-500" />
                </div>
                <p className="mt-1.5 text-2xl font-bold text-violet-600 dark:text-violet-400">
                  {summary?.review ?? 0}
                </p>
              </CardContainer>

              <CardContainer className="p-3.5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Closed</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="mt-1.5 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {summary?.closed ?? 0}
                </p>
              </CardContainer>

              <CardContainer className="p-3.5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Urgent Open</span>
                  <Flame className="h-4 w-4 text-rose-500" />
                </div>
                <p className="mt-1.5 text-2xl font-bold text-rose-600 dark:text-rose-400">
                  {summary?.urgent ?? 0}
                </p>
              </CardContainer>
            </div>

            {summary?.ispBreakdown && summary.ispBreakdown.length > 0 && scope === "all" && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="font-medium text-muted-foreground flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5" /> By Organization:
                </span>
                {summary.ispBreakdown.map((item) => (
                  <Badge key={item.ispId} variant="outline" className="gap-1.5 py-1">
                    <span className="font-medium">{item.companyName}</span>
                    <span className="text-muted-foreground">
                      {item.open} open / {item.total} total
                    </span>
                    {item.urgent > 0 && (
                      <span className="rounded bg-rose-500/15 px-1 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                        {item.urgent} urgent
                      </span>
                    )}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Filter Bar */}
        <CardContainer className="p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by ticket #, title, module, customer/invoice ref, or description..."
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                  <SelectItem value="URGENT">Urgent</SelectItem>
                  <SelectItem value="HIGH">High Priority</SelectItem>
                  <SelectItem value="BUG">Software Bug</SelectItem>
                  <SelectItem value="ENHANCEMENT">Enhancement</SelectItem>
                  <SelectItem value="FEATURE_REQUEST">Feature Request</SelectItem>
                  <SelectItem value="CASUAL">Casual</SelectItem>
                  <SelectItem value="LOW">Low</SelectItem>
                </SelectContent>
              </Select>

              {(searchInput || statusFilter !== "ALL" || typeFilter !== "ALL") && (
                <Button variant="ghost" size="sm" onClick={handleClearFilters}>
                  Clear
                </Button>
              )}

              <Button variant="outline" size="icon" onClick={loadIssues} title="Refresh tickets">
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </div>
        </CardContainer>

        {/* Paginated Ticket List Table */}
        <CardContainer className="overflow-hidden p-0">
          <div className="w-full overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[135px]">Ticket #</TableHead>
                  <TableHead className="min-w-[260px]">Issue & Module</TableHead>
                  <TableHead className="w-[155px]">Type / Priority</TableHead>
                  <TableHead className="w-[205px]">Status</TableHead>
                  <TableHead className="min-w-[180px]">Submitted By / Org</TableHead>
                  <TableHead className="w-[115px] text-center">Activity</TableHead>
                  <TableHead className="w-[165px]">Created</TableHead>
                  <TableHead className="w-[100px] text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-40 text-center">
                      <div className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading software support tickets...
                      </div>
                    </TableCell>
                  </TableRow>
                ) : issues.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-40 text-center">
                      <div className="space-y-2">
                        <p className="text-sm font-medium">No software support issues found</p>
                        <p className="text-xs text-muted-foreground">
                          Try clearing your filters or create a new issue ticket.
                        </p>
                        {canCreate && (
                          <Button asChild size="sm" className="mt-1">
                            <Link href="/support/software-forum/create">
                              <Plus className="mr-1.5 h-3.5 w-3.5" /> Create Issue Ticket
                            </Link>
                          </Button>
                        )}
                      </div>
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
                              {issue.frequency && (
                                <span className="text-[11px] text-muted-foreground">
                                  • {issue.frequency}
                                </span>
                              )}
                            </div>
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
                          ) : canUpdateStatus ? (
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
                          ) : (
                            <Badge variant="outline" className={stMeta.className}>
                              {stMeta.label}
                            </Badge>
                          )}
                        </TableCell>

                        <TableCell className="align-top text-xs">
                          <div className="font-medium text-foreground">
                            {issue.createdBy?.name || "System User"}
                          </div>
                          {issue.createdBy?.email && (
                            <div className="truncate max-w-[180px] text-muted-foreground">
                              {issue.createdBy.email}
                            </div>
                          )}
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {issue.isp?.companyName || (issue.isp?.id ? `ISP #${issue.isp.id}` : "Organization")}
                            {issue.branch?.name ? ` • ${issue.branch.name}` : ""}
                          </div>
                        </TableCell>

                        <TableCell className="align-top text-center">
                          <div className="inline-flex items-center gap-3 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1" title="Replies / Notes">
                              <MessageSquare className="h-3.5 w-3.5" />
                              {commentCount}
                            </span>
                            <span className="inline-flex items-center gap-1" title="Attached Screenshots">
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

          {/* Pagination Footer */}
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
