"use client"

import React, { useState, useEffect, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog"
import { apiRequest, buildApiAssetUrl } from "@/lib/api"
import { compressImageToWebp } from "@/lib/imageCompression"
import { useAuth } from "@/contexts/AuthContext"
import { toast } from "react-hot-toast"
import {
  ArrowLeft,
  Bug,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  Globe,
  Hash,
  ImagePlus,
  Layers,
  Lightbulb,
  Loader2,
  Lock,
  Mail,
  Plus,
  Repeat,
  Send,
  ShieldAlert,
  Sparkles,
  User,
  Wrench,
  X,
} from "lucide-react"

interface ScreenshotItem {
  url: string
  filename: string
  originalName?: string
}

interface ForumComment {
  id: number
  issueId: number
  userId: number
  comment: string
  statusFrom?: string | null
  statusTo?: string | null
  attachments?: ScreenshotItem[]
  createdAt: string
  user?: {
    id: number
    name: string | null
    email: string
    isPlatformSuperAdmin?: boolean
    role?: { name: string } | null
  }
}

interface SoftwareIssueDetail {
  id: number
  ticketNumber: string
  title: string
  moduleName?: string | null
  frequency?: string | null
  referenceContext?: string | null
  description: string
  scenario?: string | null
  expectedBehavior?: string | null
  actualBehavior?: string | null
  environmentInfo?: string | null
  issueType: string
  status: string
  pageUrl?: string | null
  screenshots: ScreenshotItem[]
  emailSent?: boolean
  emailError?: string | null
  createdAt: string
  updatedAt: string
  closedAt?: string | null
  isp?: { id: number; companyName: string } | null
  branch?: { id: number; name: string; code: string } | null
  createdBy?: { id: number; name: string | null; email: string; isPlatformSuperAdmin?: boolean } | null
  comments?: ForumComment[]
}

interface StagedImage {
  id: string
  file: File
  previewUrl: string
  displayName: string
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

export default function SoftwareIssueDetailPage() {
  const params = useParams()
  const router = useRouter()
  const issueId = String(params?.id || "")
  const { hasPermission, isPlatformSuperAdmin } = useAuth()

  const canView =
    isPlatformSuperAdmin ||
    hasPermission("nav_support_software_forum") ||
    hasPermission("support_software_forum_view")
  const canReply =
    isPlatformSuperAdmin ||
    hasPermission("nav_support_software_forum") ||
    hasPermission("support_software_forum_reply")
  const canUpdateStatus =
    isPlatformSuperAdmin ||
    hasPermission("nav_support_software_forum") ||
    hasPermission("support_software_forum_status")

  const [issue, setIssue] = useState<SoftwareIssueDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [replyText, setReplyText] = useState("")
  const [replyFiles, setReplyFiles] = useState<StagedImage[]>([])
  const [postingReply, setPostingReply] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [statusNote, setStatusNote] = useState("")
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  const fetchDetail = useCallback(async () => {
    if (!issueId || !canView) return
    setLoading(true)
    try {
      const res = await apiRequest<{ success: boolean; data: SoftwareIssueDetail }>(
        `/software-support/${issueId}`
      )
      if (res?.data) setIssue(res.data)
    } catch (err: any) {
      toast.error(err?.message || "Failed to load issue details")
    } finally {
      setLoading(false)
    }
  }, [issueId, canView])

  useEffect(() => {
    fetchDetail()
  }, [fetchDetail])

  const handleStageReplyImages = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/")).slice(0, 5)
    const processed: StagedImage[] = []
    for (const orig of files) {
      const optimized = await compressImageToWebp(orig, { maxDimension: 1600, targetBytes: 420 * 1024 })
      processed.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file: optimized,
        previewUrl: URL.createObjectURL(optimized),
        displayName: orig.name,
      })
    }
    setReplyFiles((prev) => [...prev, ...processed].slice(0, 5))
  }

  const removeReplyFile = (id: string) => {
    setReplyFiles((prev) => {
      const target = prev.find((p) => p.id === id)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((p) => p.id !== id)
    })
  }

  const handleStatusChange = async (newStatus: string) => {
    if (!issue || issue.status === newStatus) return
    if (issue.status === "CLOSED") {
      toast.error("Closed tickets are locked and cannot be reopened.")
      return
    }
    const allowed = ALLOWED_STATUS_TRANSITIONS[issue.status] || []
    if (!allowed.includes(newStatus)) {
      toast.error(`Cannot move ticket from ${STATUS_META[issue.status]?.label || issue.status} to ${STATUS_META[newStatus]?.label || newStatus}.`)
      return
    }
    setUpdatingStatus(true)
    try {
      await apiRequest(`/software-support/${issue.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: newStatus,
          note: statusNote.trim() || undefined,
        }),
      })
      setStatusNote("")
      toast.success(`Issue status updated to ${STATUS_META[newStatus]?.label || newStatus}`)
      await fetchDetail()
    } catch (err: any) {
      toast.error(err?.message || "Failed to update status")
    } finally {
      setUpdatingStatus(false)
    }
  }

  const handlePostReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!issue || !replyText.trim()) return
    setPostingReply(true)
    try {
      const fd = new FormData()
      fd.append("comment", replyText.trim())
      replyFiles.forEach((rf) => fd.append("screenshots", rf.file))

      await apiRequest(`/software-support/${issue.id}/comments`, {
        method: "POST",
        body: fd,
      })

      replyFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl))
      setReplyText("")
      setReplyFiles([])
      await fetchDetail()
      toast.success("Reply posted.")
    } catch (err: any) {
      toast.error(err?.message || "Failed to post reply")
    } finally {
      setPostingReply(false)
    }
  }

  if (!canView) {
    return (
      <DashboardLayout>
        <CardContainer className="mx-auto mt-10 max-w-lg p-8 text-center">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-destructive" />
          <h2 className="text-lg font-semibold">Access Restricted</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            You do not have permission to view Software Support tickets.
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/support/software-forum">Back to Software Support Forum</Link>
          </Button>
        </CardContainer>
      </DashboardLayout>
    )
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Loading software issue details...</span>
        </div>
      </DashboardLayout>
    )
  }

  if (!issue) {
    return (
      <DashboardLayout>
        <CardContainer className="mx-auto mt-10 max-w-lg p-8 text-center">
          <h2 className="text-lg font-semibold">Issue Not Found</h2>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/support/software-forum">Back to Software Support Forum</Link>
          </Button>
        </CardContainer>
      </DashboardLayout>
    )
  }

  const st = STATUS_META[issue.status] || STATUS_META.OPENED
  const tp = TYPE_META[issue.issueType] || TYPE_META.CASUAL
  const TypeIcon = tp.icon

  return (
    <DashboardLayout>
      <div className="w-full space-y-6">
        <PageHeader
          title={`${issue.ticketNumber} — ${issue.title}`}
          description={`Submitted by ${issue.createdBy?.name || issue.createdBy?.email || "User"} • ${formatDateTime(issue.createdAt)}`}
          actions={[
            {
              label: "Back to Forum",
              href: "/support/software-forum",
              variant: "outline",
              icon: <ArrowLeft className="mr-2 h-4 w-4" />,
            },
            {
              label: "Report New Issue",
              onClick: () => router.push("/support/software-forum/create"),
              icon: <Plus className="mr-2 h-4 w-4" />,
            },
          ]}
        />

        {/* Status Control & Classification Strip */}
        <CardContainer className="p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className={`gap-1 ${tp.className}`}>
                <TypeIcon className="h-3.5 w-3.5" />
                {tp.label}
              </Badge>
              <Badge variant="outline" className={st.className}>
                {issue.status === "CLOSED" && <CheckCircle2 className="mr-1 h-3.5 w-3.5" />}
                {st.label}
              </Badge>
              {issue.moduleName && (
                <Badge variant="outline" className="font-normal">
                  Module: {issue.moduleName}
                </Badge>
              )}
              {issue.branch?.name && (
                <Badge variant="outline" className="font-normal">
                  Branch: {issue.branch.name}
                </Badge>
              )}
            </div>

            {issue.status === "CLOSED" ? (
              <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Lock className="h-3.5 w-3.5" />
                Ticket Closed & Locked — Status cannot be reopened or moved backward.
              </div>
            ) : canUpdateStatus ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Input
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Optional note when changing status..."
                  className="h-9 w-full text-xs sm:w-[250px]"
                />
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                    Change Status:
                  </span>
                  <Select
                    value={issue.status}
                    disabled={updatingStatus}
                    onValueChange={handleStatusChange}
                  >
                    <SelectTrigger className={`h-9 w-[190px] text-xs font-semibold ${st.className}`}>
                      <SelectValue placeholder="Select status" />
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
                  {updatingStatus && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                </div>
              </div>
            ) : null}
          </div>
        </CardContainer>

        {/* Complete Ticket Metadata Grid */}
        <CardContainer
          title="Ticket Summary & Metadata"
          description="Complete structured information recorded for this support ticket."
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border bg-muted/15 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <Hash className="h-3.5 w-3.5" /> Ticket Number
              </div>
              <p className="mt-1 font-mono text-sm font-semibold">{issue.ticketNumber}</p>
            </div>

            <div className="rounded-lg border bg-muted/15 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <Layers className="h-3.5 w-3.5" /> Affected Module / Section
              </div>
              <p className="mt-1 text-sm font-medium">{issue.moduleName || "Not specified"}</p>
            </div>

            <div className="rounded-lg border bg-muted/15 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <Repeat className="h-3.5 w-3.5" /> Occurrence Frequency
              </div>
              <p className="mt-1 text-sm font-medium">{issue.frequency || "Not specified"}</p>
            </div>

            <div className="rounded-lg border bg-muted/15 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <FileText className="h-3.5 w-3.5" /> Reference / Customer / Invoice
              </div>
              <p className="mt-1 font-mono text-sm font-medium">
                {issue.referenceContext || "Not specified"}
              </p>
            </div>

            <div className="rounded-lg border bg-muted/15 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <User className="h-3.5 w-3.5" /> Submitted By
              </div>
              <p className="mt-1 text-sm font-medium">
                {issue.createdBy?.name || "System User"}
              </p>
              {issue.createdBy?.email && (
                <p className="truncate text-xs text-muted-foreground">{issue.createdBy.email}</p>
              )}
            </div>

            <div className="rounded-lg border bg-muted/15 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <Building2 className="h-3.5 w-3.5" /> Organization & Branch
              </div>
              <p className="mt-1 text-sm font-medium">
                {issue.isp?.companyName || "Organization"}
              </p>
              <p className="text-xs text-muted-foreground">
                {issue.branch?.name
                  ? `${issue.branch.name}${issue.branch.code ? ` (${issue.branch.code})` : ""}`
                  : "Global / Head Office"}
              </p>
            </div>

            <div className="rounded-lg border bg-muted/15 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <Globe className="h-3.5 w-3.5" /> Affected Page URL / Screen
              </div>
              <p className="mt-1 break-all font-mono text-xs font-medium">
                {issue.pageUrl || "Not specified"}
              </p>
            </div>

            <div className="rounded-lg border bg-muted/15 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" /> Timestamps
              </div>
              <p className="mt-1 text-xs">
                <span className="text-muted-foreground">Created:</span>{" "}
                <span className="font-medium">{formatDateTime(issue.createdAt)}</span>
              </p>
              <p className="mt-0.5 text-xs">
                <span className="text-muted-foreground">Updated:</span>{" "}
                <span className="font-medium">{formatDateTime(issue.updatedAt)}</span>
              </p>
              {issue.closedAt && (
                <p className="mt-0.5 text-xs">
                  <span className="text-muted-foreground">Closed:</span>{" "}
                  <span className="font-medium text-emerald-600 dark:text-emerald-400">
                    {formatDateTime(issue.closedAt)}
                  </span>
                </p>
              )}
            </div>
          </div>

          {isPlatformSuperAdmin && (issue.environmentInfo || issue.emailError || typeof issue.emailSent === "boolean") && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed bg-muted/10 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail className="h-3.5 w-3.5" />
                <span>
                  Email Dispatch:{" "}
                  <strong className={issue.emailSent ? "text-emerald-600" : "text-amber-600"}>
                    {issue.emailSent ? "Sent" : "Pending / Failed"}
                  </strong>
                  {issue.emailError ? ` (${issue.emailError})` : ""}
                </span>
              </div>
              {issue.environmentInfo && (
                <div className="font-mono text-[11px] text-muted-foreground">
                  {issue.environmentInfo}
                </div>
              )}
            </div>
          )}
        </CardContainer>

        {/* Detailed Issue Information */}
        <CardContainer title="Issue Details & Reproduction">
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Detailed Description
              </h4>
              <div className="whitespace-pre-wrap rounded-lg border bg-muted/10 p-4 text-sm leading-relaxed">
                {issue.description}
              </div>
            </div>

            <div className="space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Scenario Where Issue Arises (Step-by-Step)
              </h4>
              <div className="whitespace-pre-wrap rounded-lg border bg-muted/10 p-4 text-sm leading-relaxed">
                {issue.scenario || (
                  <span className="italic text-muted-foreground">No step-by-step scenario provided.</span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Expected Result
                </h4>
                <div className="whitespace-pre-wrap rounded-lg border bg-muted/10 p-4 text-sm leading-relaxed">
                  {issue.expectedBehavior || (
                    <span className="italic text-muted-foreground">Not specified.</span>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Actual Result Observed
                </h4>
                <div className="whitespace-pre-wrap rounded-lg border bg-muted/10 p-4 text-sm leading-relaxed">
                  {issue.actualBehavior || (
                    <span className="italic text-muted-foreground">Not specified.</span>
                  )}
                </div>
              </div>
            </div>

            {issue.screenshots?.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Attached Screenshots ({issue.screenshots.length})
                </h4>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {issue.screenshots.map((shot, idx) => {
                    const src = buildApiAssetUrl(shot.url)
                    return (
                      <button
                        key={`${shot.url}-${idx}`}
                        type="button"
                        onClick={() => setLightboxUrl(src)}
                        className="group overflow-hidden rounded-lg border bg-muted/20 text-left"
                      >
                        <img
                          src={src}
                          alt={shot.originalName || shot.filename}
                          className="h-32 w-full object-cover transition-transform group-hover:scale-105"
                        />
                        <div className="truncate px-2 py-1 text-[11px] text-muted-foreground">
                          {shot.originalName || shot.filename}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </CardContainer>

        {/* Discussion Thread */}
        <CardContainer
          title={`Discussion & Activity Thread (${issue.comments?.length || 0})`}
          description="Track status updates, investigation notes, and follow-up screenshots."
        >
          <div className="space-y-4">
            <div className="space-y-3">
              {(issue.comments || []).length === 0 ? (
                <p className="text-sm text-muted-foreground italic">No forum replies yet.</p>
              ) : (
                (issue.comments || []).map((c) => {
                  const fromLabel = c.statusFrom ? STATUS_META[c.statusFrom]?.label || c.statusFrom : ""
                  const toLabel = c.statusTo ? STATUS_META[c.statusTo]?.label || c.statusTo : ""
                  return (
                    <div key={c.id} className="rounded-lg border bg-muted/15 p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">
                            {c.user?.name || c.user?.email || "User"}
                          </span>
                          {c.user?.isPlatformSuperAdmin && (
                            <Badge variant="outline" className="text-[10px] bg-primary/15 text-primary border-primary/30">
                              <Sparkles className="mr-1 h-2.5 w-2.5" /> Software Team
                            </Badge>
                          )}
                          {c.statusTo && (
                            <Badge variant="outline" className="text-[10px]">
                              {fromLabel} → {toLabel}
                            </Badge>
                          )}
                        </div>
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {formatDateTime(c.createdAt)}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap text-sm">{c.comment}</p>
                      {c.attachments && c.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {c.attachments.map((att, i) => {
                            const src = buildApiAssetUrl(att.url)
                            return (
                              <button
                                key={`${att.url}-${i}`}
                                type="button"
                                onClick={() => setLightboxUrl(src)}
                                className="overflow-hidden rounded border"
                              >
                                <img src={src} alt={att.filename} className="h-20 w-28 object-cover" />
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>

            {issue.status === "CLOSED" ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed bg-muted/20 p-4 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-2 font-medium text-foreground">
                  <Lock className="h-4 w-4 text-emerald-600" />
                  This ticket is closed and locked. New replies are disabled.
                </span>
                <Button asChild size="sm" variant="outline">
                  <Link href="/support/software-forum/create">
                    <Plus className="mr-1.5 h-3.5 w-3.5" /> Create New Issue Ticket
                  </Link>
                </Button>
              </div>
            ) : canReply ? (
              <form onSubmit={handlePostReply} className="space-y-3 border-t pt-4">
                <Textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a forum update, troubleshooting note, or reply..."
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs hover:bg-muted/40">
                    <ImagePlus className="h-3.5 w-3.5" />
                    Attach Screenshots
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => handleStageReplyImages(e.target.files)}
                    />
                  </label>
                  <Button type="submit" size="sm" disabled={postingReply || !replyText.trim()}>
                    {postingReply ? (
                      <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="mr-2 h-3.5 w-3.5" />
                    )}
                    Post Reply
                  </Button>
                </div>
                {replyFiles.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {replyFiles.map((rf) => (
                      <div key={rf.id} className="relative rounded border p-1">
                        <img src={rf.previewUrl} alt={rf.displayName} className="h-16 w-24 rounded object-cover" />
                        <button
                          type="button"
                          onClick={() => removeReplyFile(rf.id)}
                          className="absolute -right-1 -top-1 rounded-full bg-black/80 p-0.5 text-white"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </form>
            ) : null}
          </div>
        </CardContainer>
      </div>

      <Dialog open={Boolean(lightboxUrl)} onOpenChange={(open) => !open && setLightboxUrl(null)}>
        <DialogContent className="max-w-4xl">
          {lightboxUrl && (
            <img src={lightboxUrl} alt="Screenshot preview" className="max-h-[80vh] w-full rounded object-contain" />
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  )
}
