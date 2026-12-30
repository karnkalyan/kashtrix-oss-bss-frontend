"use client"

import React, { useState, useEffect, useCallback } from "react"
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
import { apiRequest } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import { toast } from "react-hot-toast"
import {
  ArrowLeft,
  CheckCircle2,
  Crown,
  Loader2,
  Mail,
  Plus,
  RotateCcw,
  Save,
  Send,
  Server,
  ShieldAlert,
  X,
  XCircle,
} from "lucide-react"

type SoftwareEmailConfig = {
  configKey: string
  isEnabled: boolean
  fromName: string
  fromEmail: string
  replyToEmail: string
  toEmails: string[]
  ccEmails: string[]
  subjectPrefix: string
  smtpHost: string
  smtpPort: number | null
  smtpSecure: boolean | null
  smtpUser: string
  hasSmtpPass: boolean
  updatedAt?: string | null
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function parseEmailTokens(raw: string): string[] {
  return raw
    .split(/[\s,;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
}

export default function SuperAdminSoftwareEmailPage() {
  const { isPlatformSuperAdmin, loading: authLoading } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)

  const [defaults, setDefaults] = useState<SoftwareEmailConfig | null>(null)
  const [config, setConfig] = useState<SoftwareEmailConfig>({
    configKey: "SOFTWARE_SUPPORT",
    isEnabled: true,
    fromName: "Simulcast Software Support",
    fromEmail: "support@simulcast.com.np",
    replyToEmail: "support@simulcast.com.np",
    toEmails: [
      "karnkalyan@gmail.com",
      "support@simulcast.com.np",
      "bipin@simulcast.com.np",
      "kalyan@simulcast.com.np",
    ],
    ccEmails: [],
    subjectPrefix: "[Software Support]",
    smtpHost: "",
    smtpPort: null,
    smtpSecure: null,
    smtpUser: "support@simulcast.com.np",
    hasSmtpPass: false,
    updatedAt: null,
  })

  const [toInput, setToInput] = useState("")
  const [ccInput, setCcInput] = useState("")
  const [smtpPassInput, setSmtpPassInput] = useState("")
  const [clearSmtpPass, setClearSmtpPass] = useState(false)
  const [testRecipient, setTestRecipient] = useState("")
  const [testResult, setTestResult] = useState<{
    success: boolean
    message: string
    details?: string
  } | null>(null)

  const loadConfig = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest<{
        success: boolean
        data: SoftwareEmailConfig
        defaults?: SoftwareEmailConfig
      }>("/software-support/email-config")

      if (res?.data) {
        setConfig({
          ...res.data,
          toEmails: Array.isArray(res.data.toEmails) ? res.data.toEmails : [],
          ccEmails: Array.isArray(res.data.ccEmails) ? res.data.ccEmails : [],
        })
      }
      if (res?.defaults) {
        setDefaults(res.defaults)
      }
      setSmtpPassInput("")
      setClearSmtpPass(false)
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Software Support email configuration")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!authLoading && isPlatformSuperAdmin) {
      loadConfig()
    } else if (!authLoading) {
      setLoading(false)
    }
  }, [authLoading, isPlatformSuperAdmin, loadConfig])

  const addEmails = (field: "toEmails" | "ccEmails", rawInput: string) => {
    const tokens = parseEmailTokens(rawInput)
    if (tokens.length === 0) return

    const invalid = tokens.filter((email) => !EMAIL_PATTERN.test(email))
    if (invalid.length > 0) {
      toast.error(`Invalid email address: ${invalid.join(", ")}`)
      return
    }

    setConfig((prev) => {
      const existing = new Set(prev[field] || [])
      for (const t of tokens) existing.add(t)
      return { ...prev, [field]: Array.from(existing) }
    })

    if (field === "toEmails") setToInput("")
    else setCcInput("")
  }

  const removeEmail = (field: "toEmails" | "ccEmails", emailToRemove: string) => {
    setConfig((prev) => ({
      ...prev,
      [field]: (prev[field] || []).filter((e) => e !== emailToRemove),
    }))
  }

  const handleSave = async () => {
    if (!EMAIL_PATTERN.test(config.fromEmail.trim())) {
      toast.error("Please enter a valid From Email address")
      return
    }
    if (config.replyToEmail.trim() && !EMAIL_PATTERN.test(config.replyToEmail.trim())) {
      toast.error("Please enter a valid Reply-To Email address")
      return
    }
    if (config.toEmails.length === 0) {
      toast.error("At least one To recipient is required")
      return
    }

    setSaving(true)
    try {
      const res = await apiRequest<{
        success: boolean
        message?: string
        data: SoftwareEmailConfig
      }>("/software-support/email-config", {
        method: "PUT",
        body: JSON.stringify({
          isEnabled: config.isEnabled,
          fromName: config.fromName.trim(),
          fromEmail: config.fromEmail.trim().toLowerCase(),
          replyToEmail: config.replyToEmail.trim().toLowerCase(),
          toEmails: config.toEmails,
          ccEmails: config.ccEmails,
          subjectPrefix: config.subjectPrefix,
          smtpHost: config.smtpHost.trim(),
          smtpPort: config.smtpPort || null,
          smtpSecure: config.smtpSecure,
          smtpUser: config.smtpUser.trim(),
          smtpPass: smtpPassInput.trim() ? smtpPassInput : undefined,
          clearSmtpPass,
        }),
      })

      if (res?.data) {
        setConfig(res.data)
      }
      setSmtpPassInput("")
      setClearSmtpPass(false)
      toast.success(res?.message || "Software Support email setup saved")
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Software Support email setup")
    } finally {
      setSaving(false)
    }
  }

  const handleSendTest = async () => {
    if (testRecipient.trim()) {
      const list = parseEmailTokens(testRecipient)
      if (list.some((e) => !EMAIL_PATTERN.test(e))) {
        toast.error("Please enter a valid test recipient email")
        return
      }
    } else if (config.toEmails.length === 0) {
      toast.error("Add at least one To recipient or enter a Test Recipient email")
      return
    }

    setTesting(true)
    setTestResult(null)
    try {
      const res = await apiRequest<{
        success: boolean
        message?: string
        data?: {
          host?: string
          port?: number
          resolvedFrom?: string
          resolvedTo?: string[]
          resolvedCc?: string[]
          messageId?: string
        }
      }>("/software-support/email-config/test", {
        method: "POST",
        body: JSON.stringify({
          testRecipient: testRecipient.trim() || undefined,
          fromName: config.fromName.trim(),
          fromEmail: config.fromEmail.trim().toLowerCase(),
          replyToEmail: config.replyToEmail.trim().toLowerCase(),
          toEmails: config.toEmails,
          ccEmails: config.ccEmails,
          subjectPrefix: config.subjectPrefix,
          smtpHost: config.smtpHost.trim(),
          smtpPort: config.smtpPort || null,
          smtpSecure: config.smtpSecure,
          smtpUser: config.smtpUser.trim(),
          smtpPass: smtpPassInput.trim() ? smtpPassInput : undefined,
          clearSmtpPass,
        }),
      })

      const detailLines = [
        res?.data?.resolvedFrom ? `From: ${res.data.resolvedFrom}` : "",
        res?.data?.resolvedTo?.length ? `To: ${res.data.resolvedTo.join(", ")}` : "",
        res?.data?.resolvedCc?.length ? `CC: ${res.data.resolvedCc.join(", ")}` : "",
        res?.data?.messageId ? `Message ID: ${res.data.messageId}` : "",
      ].filter(Boolean)

      setTestResult({
        success: true,
        message: res?.message || "Test email dispatched successfully.",
        details: detailLines.join(" | "),
      })
      toast.success("Test email sent successfully")
    } catch (err: any) {
      const msg = err?.message || "Test email dispatch failed"
      setTestResult({
        success: false,
        message: msg,
      })
      toast.error(msg)
    } finally {
      setTesting(false)
    }
  }

  const handleResetDefaults = () => {
    if (!defaults) return
    setConfig((prev) => ({
      ...prev,
      isEnabled: defaults.isEnabled,
      fromName: defaults.fromName,
      fromEmail: defaults.fromEmail,
      replyToEmail: defaults.replyToEmail,
      toEmails: [...defaults.toEmails],
      ccEmails: [...defaults.ccEmails],
      subjectPrefix: defaults.subjectPrefix,
      smtpHost: defaults.smtpHost,
      smtpPort: defaults.smtpPort,
      smtpSecure: defaults.smtpSecure,
      smtpUser: defaults.smtpUser,
    }))
    setSmtpPassInput("")
    setClearSmtpPass(true)
    toast.success("Loaded default Software Support email settings (click Save Changes to apply)")
  }

  if (authLoading || loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Loading Software Support Email Setup...</span>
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
            Software Support Email Setup is exclusively available to the Software Team Super Admin account.
          </p>
        </CardContainer>
      </DashboardLayout>
    )
  }

  const secureModeValue =
    config.smtpSecure === true ? "ssl" : config.smtpSecure === false ? "starttls" : "auto"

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
            {defaults && (
              <Button type="button" variant="outline" onClick={handleResetDefaults} disabled={saving}>
                <RotateCcw className="mr-2 h-4 w-4" /> Reset Defaults
              </Button>
            )}
            <Button type="button" onClick={handleSave} disabled={saving}>
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              {saving ? "Saving..." : "Save Email Setup"}
            </Button>
          </div>
        </div>

        <PageHeader
          title="Software Support Email Setup"
          description="Dedicated Super Admin email configuration (From, Reply-To, To, CC, and SMTP) strictly for Software Support Forum notifications."
        />

        {/* Scope Banner */}
        <CardContainer className="border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Crown className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  <span>Scope: Software Support Forum Only</span>
                  <Badge variant="outline" className="text-[11px]">
                    Super Admin Exclusive
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Changes here only control ticket creation, forum replies, and status alert emails sent from the Software Support Forum. Customer billing, invoice, and ISP notification emails remain untouched.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <Label htmlFor="ssf-email-enabled" className="text-xs font-medium">
                Email Alerts {config.isEnabled ? "Enabled" : "Paused"}
              </Label>
              <Switch
                id="ssf-email-enabled"
                checked={config.isEnabled}
                onCheckedChange={(checked) => setConfig((prev) => ({ ...prev, isEnabled: checked }))}
              />
            </div>
          </div>
        </CardContainer>

        {/* Sender (From & Reply-To) */}
        <CardContainer className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary" />
            <div>
              <h3 className="text-base font-semibold">Sender Identity (From &amp; Subject)</h3>
              <p className="text-xs text-muted-foreground">
                Configure who the Software Support Forum emails come from and where replies are directed.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ssf-from-name">From Display Name</Label>
              <Input
                id="ssf-from-name"
                value={config.fromName}
                onChange={(e) => setConfig((prev) => ({ ...prev, fromName: e.target.value }))}
                placeholder="Simulcast Software Support"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ssf-from-email">From Email Address *</Label>
              <Input
                id="ssf-from-email"
                type="email"
                value={config.fromEmail}
                onChange={(e) => setConfig((prev) => ({ ...prev, fromEmail: e.target.value }))}
                placeholder="support@simulcast.com.np"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ssf-reply-to">Reply-To Email Address</Label>
              <Input
                id="ssf-reply-to"
                type="email"
                value={config.replyToEmail}
                onChange={(e) => setConfig((prev) => ({ ...prev, replyToEmail: e.target.value }))}
                placeholder="Same as From Email if left blank"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ssf-subject-prefix">Email Subject Prefix</Label>
              <Input
                id="ssf-subject-prefix"
                value={config.subjectPrefix}
                onChange={(e) => setConfig((prev) => ({ ...prev, subjectPrefix: e.target.value }))}
                placeholder="[Software Support]"
              />
            </div>
          </div>
        </CardContainer>

        {/* Recipients (To & CC) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* TO RECIPIENTS */}
          <CardContainer className="p-5 space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold">Primary Recipients (To) *</h3>
                <Badge variant="secondary">{config.toEmails.length} recipient(s)</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Every new ticket, reply, and status change from the Software Support Forum will be delivered to these addresses.
              </p>
            </div>

            <div className="flex gap-2">
              <Input
                value={toInput}
                onChange={(e) => setToInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault()
                    addEmails("toEmails", toInput)
                  }
                }}
                placeholder="Add email (or comma-separated list) and press Enter"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => addEmails("toEmails", toInput)}
                disabled={!toInput.trim()}
              >
                <Plus className="mr-1.5 h-4 w-4" /> Add
              </Button>
            </div>

            <div className="flex flex-wrap gap-2 rounded-lg border bg-muted/20 p-3 min-h-[76px]">
              {config.toEmails.length === 0 ? (
                <span className="text-xs text-muted-foreground">
                  No To recipients added yet. Add at least one email address.
                </span>
              ) : (
                config.toEmails.map((email) => (
                  <Badge key={email} variant="secondary" className="gap-1.5 px-2.5 py-1 text-xs">
                    {email}
                    <button
                      type="button"
                      onClick={() => removeEmail("toEmails", email)}
                      className="rounded-full hover:text-destructive"
                      aria-label={`Remove ${email}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </Badge>
                ))
              )}
            </div>
          </CardContainer>

          {/* CC RECIPIENTS */}
          <CardContainer className="p-5 space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold">Carbon Copy Recipients (CC)</h3>
                <Badge variant="outline">{config.ccEmails.length} CC</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Optional addresses copied on all Software Support Forum notifications.
              </p>
            </div>

            <div className="flex gap-2">
              <Input
                value={ccInput}
                onChange={(e) => setCcInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault()
                    addEmails("ccEmails", ccInput)
                  }
                }}
                placeholder="Add CC email (or comma-separated list) and press Enter"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => addEmails("ccEmails", ccInput)}
                disabled={!ccInput.trim()}
              >
                <Plus className="mr-1.5 h-4 w-4" /> Add
              </Button>
            </div>

            <div className="flex flex-wrap gap-2 rounded-lg border bg-muted/20 p-3 min-h-[76px]">
              {config.ccEmails.length === 0 ? (
                <span className="text-xs text-muted-foreground">
                  No CC recipients configured (optional).
                </span>
              ) : (
                config.ccEmails.map((email) => (
                  <Badge key={email} variant="outline" className="gap-1.5 px-2.5 py-1 text-xs">
                    {email}
                    <button
                      type="button"
                      onClick={() => removeEmail("ccEmails", email)}
                      className="rounded-full hover:text-destructive"
                      aria-label={`Remove ${email}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </Badge>
                ))
              )}
            </div>
          </CardContainer>
        </div>

        {/* Dedicated SMTP Transport Settings (Optional Override) */}
        <CardContainer className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-primary" />
              <div>
                <h3 className="text-base font-semibold">Outgoing Mail Server (SMTP Overrides — Optional)</h3>
                <p className="text-xs text-muted-foreground">
                  Leave SMTP Host blank to use the built-in Simulcast mail server discovery automatically. Configure only if switching mailbox credentials or relay host.
                </p>
              </div>
            </div>
            {config.hasSmtpPass && !clearSmtpPass && (
              <Badge variant="secondary">Custom SMTP Password Saved</Badge>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="ssf-smtp-host">SMTP Host</Label>
              <Input
                id="ssf-smtp-host"
                value={config.smtpHost}
                onChange={(e) => setConfig((prev) => ({ ...prev, smtpHost: e.target.value }))}
                placeholder="Auto (e.g. mail.simulcast.com.np)"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ssf-smtp-port">SMTP Port</Label>
              <Input
                id="ssf-smtp-port"
                type="number"
                value={config.smtpPort ?? ""}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    smtpPort: e.target.value ? Number(e.target.value) : null,
                  }))
                }
                placeholder="465 or 587"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Encryption / Security</Label>
              <Select
                value={secureModeValue}
                onValueChange={(val) =>
                  setConfig((prev) => ({
                    ...prev,
                    smtpSecure: val === "ssl" ? true : val === "starttls" ? false : null,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Auto" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Auto (465 SSL / 587 STARTTLS)</SelectItem>
                  <SelectItem value="ssl">Force SSL/TLS (465)</SelectItem>
                  <SelectItem value="starttls">STARTTLS (587)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ssf-smtp-user">SMTP Auth Username</Label>
              <Input
                id="ssf-smtp-user"
                value={config.smtpUser}
                onChange={(e) => setConfig((prev) => ({ ...prev, smtpUser: e.target.value }))}
                placeholder="Defaults to From Email"
              />
            </div>

            <div className="space-y-1.5 lg:col-span-2">
              <Label htmlFor="ssf-smtp-pass">SMTP Password / App Password</Label>
              <div className="flex gap-2">
                <Input
                  id="ssf-smtp-pass"
                  type="password"
                  value={smtpPassInput}
                  onChange={(e) => {
                    setSmtpPassInput(e.target.value)
                    if (e.target.value) setClearSmtpPass(false)
                  }}
                  placeholder={
                    config.hasSmtpPass && !clearSmtpPass
                      ? "Saved custom password active — leave blank to keep unchanged"
                      : "Leave blank to use default mailbox credentials"
                  }
                />
                {config.hasSmtpPass && !clearSmtpPass && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setClearSmtpPass(true)
                      setSmtpPassInput("")
                    }}
                  >
                    Clear Saved
                  </Button>
                )}
              </div>
            </div>
          </div>
        </CardContainer>

        {/* Send Test Email */}
        <CardContainer className="p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold">Test Software Support Email Delivery</h3>
            <p className="text-xs text-muted-foreground">
              Send a live test email using the current From, To, CC, and SMTP values before or after saving.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="ssf-test-recipient">Override Test Recipient (Optional)</Label>
              <Input
                id="ssf-test-recipient"
                type="email"
                value={testRecipient}
                onChange={(e) => setTestRecipient(e.target.value)}
                placeholder="Leave blank to send to all configured To & CC recipients"
              />
            </div>
            <Button type="button" variant="outline" onClick={handleSendTest} disabled={testing}>
              {testing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Send className="mr-2 h-4 w-4" />
              )}
              {testing ? "Sending Test..." : "Send Test Email"}
            </Button>
          </div>

          {testResult && (
            <div
              className={`rounded-lg border p-3 text-sm ${
                testResult.success
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              <div className="flex items-center gap-2 font-medium">
                {testResult.success ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{testResult.message}</span>
              </div>
              {testResult.details && (
                <div className="mt-1 text-xs opacity-85">{testResult.details}</div>
              )}
            </div>
          )}
        </CardContainer>
      </div>
    </DashboardLayout>
  )
}
