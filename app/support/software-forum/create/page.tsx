"use client"

import React, { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { apiRequest } from "@/lib/api"
import { compressImageToWebp } from "@/lib/imageCompression"
import { useAuth } from "@/contexts/AuthContext"
import { toast } from "react-hot-toast"
import {
  ArrowLeft,
  Bug,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Send,
  ShieldAlert,
  X,
} from "lucide-react"

interface StagedImage {
  id: string
  file: File
  previewUrl: string
  displayName: string
}

const MODULE_OPTIONS = [
  "Customers & Subscribers",
  "Billing & Invoices",
  "Recharge & Renewal",
  "Accounting Integration",
  "Payment Gateways (eSewa / Khalti / NepalPay)",
  "Inventory & Stock Management",
  "OLT / ONT / Fiber Network",
  "RADIUS & Provisioning",
  "Reports & Exports",
  "Support Tickets & Tasks",
  "Users, Roles & Permissions",
  "Dashboards & UI",
  "Other",
]

const FREQUENCY_OPTIONS = [
  "Always (Every Time)",
  "Intermittent (Sometimes)",
  "Occurred Once",
  "Specific Branch / Customer Only",
]

const ISSUE_TYPES = [
  { value: "URGENT", label: "Urgent", hint: "Service down / critical blocker" },
  { value: "HIGH", label: "High Priority", hint: "Major workflow impacted" },
  { value: "CASUAL", label: "Casual", hint: "General operational question or minor issue" },
  { value: "LOW", label: "Low", hint: "Cosmetic or minor inconvenience" },
  { value: "BUG", label: "Software Bug", hint: "Unexpected error or broken logic" },
  { value: "ENHANCEMENT", label: "Enhancement", hint: "Workflow or usability improvement" },
  { value: "FEATURE_REQUEST", label: "Feature Request", hint: "New improvement or workflow idea" },
]

export default function CreateSoftwareIssuePage() {
  const router = useRouter()
  const { user, hasPermission, isPlatformSuperAdmin } = useAuth()
  const canCreate =
    isPlatformSuperAdmin ||
    hasPermission("nav_support_software_forum") ||
    hasPermission("support_software_forum_create")

  const [title, setTitle] = useState("")
  const [moduleName, setModuleName] = useState("")
  const [issueType, setIssueType] = useState("CASUAL")
  const [frequency, setFrequency] = useState("Always (Every Time)")
  const [pageUrl, setPageUrl] = useState("")
  const [referenceContext, setReferenceContext] = useState("")
  const [description, setDescription] = useState("")
  const [scenario, setScenario] = useState("")
  const [expectedBehavior, setExpectedBehavior] = useState("")
  const [actualBehavior, setActualBehavior] = useState("")
  const [stagedFiles, setStagedFiles] = useState<StagedImage[]>([])
  const [preparingImages, setPreparingImages] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleImageSelect = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    setPreparingImages(true)
    try {
      const files = Array.from(fileList).filter((f) => f.type.startsWith("image/")).slice(0, 10)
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
      setStagedFiles((prev) => [...prev, ...processed].slice(0, 10))
    } finally {
      setPreparingImages(false)
    }
  }

  const removeImage = (id: string) => {
    setStagedFiles((prev) => {
      const target = prev.find((p) => p.id === id)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((p) => p.id !== id)
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    if (!title.trim() || title.trim().length < 3) {
      toast.error("Please enter a clear case title (at least 3 characters).")
      return
    }
    if (!description.trim() || description.trim().length < 5) {
      toast.error("Please enter a detailed description of the issue.")
      return
    }

    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append("title", title.trim())
      fd.append("issueType", issueType)
      fd.append("description", description.trim())
      if (moduleName) fd.append("moduleName", moduleName)
      if (frequency) fd.append("frequency", frequency)
      if (pageUrl.trim()) fd.append("pageUrl", pageUrl.trim())
      if (referenceContext.trim()) fd.append("referenceContext", referenceContext.trim())
      if (scenario.trim()) fd.append("scenario", scenario.trim())
      if (expectedBehavior.trim()) fd.append("expectedBehavior", expectedBehavior.trim())
      if (actualBehavior.trim()) fd.append("actualBehavior", actualBehavior.trim())
      if (typeof window !== "undefined") {
        fd.append(
          "environmentInfo",
          `Origin: ${window.location.origin} | Screen: ${window.screen?.width}x${window.screen?.height} | User: ${user?.email || ""}`
        )
      }
      stagedFiles.forEach((sf) => fd.append("screenshots", sf.file))

      const res = await apiRequest<{ success: boolean; data?: { id: number } }>("/software-support", {
        method: "POST",
        body: fd,
      })

      stagedFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl))
      toast.success("Software support issue created and submitted.")
      if (res?.data?.id) {
        router.push(`/support/software-forum/${res.data.id}`)
      } else {
        router.push("/support/software-forum")
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to create software support issue")
    } finally {
      setSubmitting(false)
    }
  }

  if (!canCreate) {
    return (
      <DashboardLayout>
        <CardContainer className="mx-auto mt-10 max-w-lg p-8 text-center">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-destructive" />
          <h2 className="text-lg font-semibold">Access Restricted</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            You do not have permission to create software support issues.
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/support/software-forum">Back to Software Support Forum</Link>
          </Button>
        </CardContainer>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="w-full space-y-6">
        <PageHeader
          title="Create Software Support Issue"
          description="Provide clear details, steps, and optional screenshots so our software support team can diagnose and resolve the issue quickly."
          actions={[
            {
              label: "Back to Forum",
              href: "/support/software-forum",
              variant: "outline",
              icon: <ArrowLeft className="mr-2 h-4 w-4" />,
            },
          ]}
        />

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Summary & Classification */}
          <CardContainer
            title="1. Issue Summary & Classification"
            description="Give your case a clear title and categorize the area and urgency."
          >
            <div className="space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="ssf-title">Case Title *</Label>
                <Input
                  id="ssf-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Discount calculation mismatch when renewing annual package"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Affected Module / Section</Label>
                  <Select value={moduleName} onValueChange={setModuleName}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select module" />
                    </SelectTrigger>
                    <SelectContent>
                      {MODULE_OPTIONS.map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Issue Type / Priority *</Label>
                  <Select value={issueType} onValueChange={setIssueType}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ISSUE_TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          {t.label} — {t.hint}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>How Often Does It Happen?</Label>
                  <Select value={frequency} onValueChange={setFrequency}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FREQUENCY_OPTIONS.map((f) => (
                        <SelectItem key={f} value={f}>
                          {f}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ssf-page-url">Affected Page URL / Screen (Optional)</Label>
                  <Input
                    id="ssf-page-url"
                    value={pageUrl}
                    onChange={(e) => setPageUrl(e.target.value)}
                    placeholder="e.g. /finance/invoices or /customers/26185"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ssf-reference">Customer Username / Invoice No. / Reference ID (Optional)</Label>
                  <Input
                    id="ssf-reference"
                    value={referenceContext}
                    onChange={(e) => setReferenceContext(e.target.value)}
                    placeholder="e.g. anet-26162, INV-11245, OLT-Charikot"
                  />
                </div>
              </div>
            </div>
          </CardContainer>

          {/* Section 2: Detailed Description & Scenario */}
          <CardContainer
            title="2. Detailed Description & Reproduction Scenario"
            description="Explain what happened and the exact steps to reproduce the problem."
          >
            <div className="space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="ssf-description">Detailed Description *</Label>
                <Textarea
                  id="ssf-description"
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the issue clearly, including any error message shown on screen..."
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ssf-scenario">Scenario Where Issue Arises (Step-by-Step)</Label>
                <Textarea
                  id="ssf-scenario"
                  rows={4}
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value)}
                  placeholder={"1. Go to ...\n2. Select ...\n3. Click ... and observe the error"}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ssf-expected">Expected Result (Optional)</Label>
                  <Textarea
                    id="ssf-expected"
                    rows={3}
                    value={expectedBehavior}
                    onChange={(e) => setExpectedBehavior(e.target.value)}
                    placeholder="What should happen normally..."
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ssf-actual">Actual Result Observed (Optional)</Label>
                  <Textarea
                    id="ssf-actual"
                    rows={3}
                    value={actualBehavior}
                    onChange={(e) => setActualBehavior(e.target.value)}
                    placeholder="What actually happened instead..."
                  />
                </div>
              </div>
            </div>
          </CardContainer>

          {/* Section 3: Screenshots (Optional) */}
          <CardContainer
            title="3. Screenshots (Optional)"
            description="Attach up to 10 screenshots showing the issue or error screen."
          >
            <div className="space-y-4">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border/80 bg-muted/15 p-6 text-center transition-colors hover:border-primary/50 hover:bg-muted/30">
                <ImagePlus className="mb-2 h-7 w-7 text-muted-foreground" />
                <span className="text-sm font-medium">
                  Click to upload screenshots (Multiple files supported)
                </span>
                <span className="mt-1 text-xs text-muted-foreground">
                  Supports PNG, JPG, JPEG, WebP images
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleImageSelect(e.target.files)}
                />
              </label>

              {preparingImages && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Preparing selected screenshots...
                </div>
              )}

              {stagedFiles.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {stagedFiles.map((sf) => (
                    <div key={sf.id} className="relative overflow-hidden rounded-lg border bg-muted/20 p-1.5">
                      <img
                        src={sf.previewUrl}
                        alt={sf.displayName}
                        className="h-28 w-full rounded object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(sf.id)}
                        className="absolute right-2 top-2 rounded-full bg-black/75 p-1 text-white hover:bg-black"
                        aria-label="Remove screenshot"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                      <div className="mt-1.5 truncate px-1 text-[11px] text-muted-foreground">
                        {sf.displayName}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContainer>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Submitted issues are tracked through Opened, On Progress, Review, and Closed stages.
            </div>
            <div className="flex items-center gap-3">
              <Button type="button" variant="outline" onClick={() => router.push("/support/software-forum")}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || preparingImages}>
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting Issue...
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-4 w-4" /> Submit Software Issue
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </DashboardLayout>
  )
}
