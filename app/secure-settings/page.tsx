"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { AlertTriangle, Clock, Database, Download, Loader2, Mail, RefreshCw, Save, Search, ShieldAlert, Trash2, Code2, CheckCircle2, XCircle, Send } from "lucide-react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { TruncateDatabaseModal } from "@/components/master-settings/truncate-database-modal"
import { AccountingApiLogsDialog } from "@/components/finance/accounting-api-logs-dialog"
import { ThemeLayoutSelector } from "@/components/secure-settings/theme-layout-selector"
import { apiRequest, getDynamicBaseUrl } from "@/lib/api"
import { toast } from "react-hot-toast"

export default function SecureSettingsPage() {
  const router = useRouter()
  const { isPlatformSuperAdmin, loading: authLoading } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [sending, setSending] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [truncateOpen, setTruncateOpen] = useState(false)
  const [localBackups, setLocalBackups] = useState<Array<{ filename: string; sizeBytes: number; createdAt: string }>>([])

  const [schedule, setSchedule] = useState({
    enabled: false,
    cronExpression: "0 2 * * *",
    email: "",
  })

  // Accounting Revalidate / Push states
  const [apiPath, setApiPath] = useState("/api/v1/update-sales-invoices")
  const [apiMethod, setApiMethod] = useState("POST")
  const [singleOrderId, setSingleOrderId] = useState("")
  const [singleAccountingId, setSingleAccountingId] = useState("")
  const [syncedSearch, setSyncedSearch] = useState("")
  const [syncedFrom, setSyncedFrom] = useState("")
  const [syncedTo, setSyncedTo] = useState("")
  const [syncedInvoices, setSyncedInvoices] = useState<any[]>([])
  const [loadingSynced, setLoadingSynced] = useState(false)
  const [selectedOrderIds, setSelectedOrderIds] = useState<number[]>([])
  const [revalidating, setRevalidating] = useState(false)
  const [resyncProgress, setResyncProgress] = useState<{
    active: boolean
    processed: number
    total: number
    succeeded: number
    failed: number
  } | null>(null)
  const [revalidateResults, setRevalidateResults] = useState<any[] | null>(null)
  const [apiLogsTarget, setApiLogsTarget] = useState<{ orderId: number; label: string } | null>(null)
  const [custAccountingId, setCustAccountingId] = useState("")
  const [custLocalRef, setCustLocalRef] = useState("")
  const [syncingCustomers, setSyncingCustomers] = useState(false)
  const [custSyncProgress, setCustSyncProgress] = useState<{
    active: boolean
    processed: number
    total: number
    succeeded: number
    failed: number
  } | null>(null)

  // Change History (Redo / Revert) states
  const [historySource, setHistorySource] = useState("ALL")
  const [historySearch, setHistorySearch] = useState("")
  const [historyPage, setHistoryPage] = useState(1)
  const [historyTotalPages, setHistoryTotalPages] = useState(1)
  const [historyLogs, setHistoryLogs] = useState<any[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [historyBusyId, setHistoryBusyId] = useState<string | number | null>(null)
  const [historyInspect, setHistoryInspect] = useState<any>(null)

  const fetchChangeHistory = async (targetPage = historyPage, srcOverride?: string) => {
    setLoadingHistory(true)
    try {
      const params = new URLSearchParams({
        source: srcOverride ?? historySource,
        page: String(targetPage),
        limit: "25",
      })
      if (historySearch.trim()) params.set("search", historySearch.trim())
      const res = await apiRequest<any>(`/secure-settings/change-history?${params.toString()}`)
      setHistoryLogs(Array.isArray(res?.data) ? res.data : [])
      setHistoryTotalPages(Number(res?.totalPages || 1))
      setHistoryPage(Number(res?.page || targetPage))
    } catch (err: any) {
      toast.error(err?.message || "Failed to load change history")
    } finally {
      setLoadingHistory(false)
    }
  }

  const handleRedoHistory = async (id: string | number) => {
    if (!window.confirm(`Redo request #${id}?`)) return
    setHistoryBusyId(id)
    try {
      await apiRequest<any>(`/secure-settings/change-history/${encodeURIComponent(String(id))}/redo`, { method: "POST" })
      toast.success(`Request #${id} re-executed`)
      await fetchChangeHistory(historyPage)
    } catch (err: any) {
      toast.error(err?.message || "Failed to redo request")
    } finally {
      setHistoryBusyId(null)
    }
  }

  const handleRevertHistory = async (id: string | number) => {
    if (!window.confirm(`Revert change #${id} back to its previous state?`)) return
    setHistoryBusyId(id)
    try {
      await apiRequest<any>(`/secure-settings/change-history/${encodeURIComponent(String(id))}/revert`, { method: "POST" })
      toast.success(`Change #${id} reverted`)
      await fetchChangeHistory(historyPage)
    } catch (err: any) {
      toast.error(err?.message || "Failed to revert change")
    } finally {
      setHistoryBusyId(null)
    }
  }

  const handleSingleCustomerRevalidate = async () => {
    if (!custAccountingId.trim()) {
      toast.error("Enter Nepurix / Accounting Customer ID")
      return
    }
    setSyncingCustomers(true)
    try {
      const ref = custLocalRef.trim()
      const payload: Record<string, any> = { accountingCustomerId: custAccountingId.trim() }
      if (ref) {
        if (/^\d+$/.test(ref)) payload.localCustomerId = ref
        else payload.username = ref
      }
      const res = await apiRequest<any>("/secure-settings/accounting/revalidate-customers", {
        method: "POST",
        body: JSON.stringify(payload),
      })
      toast.success(`Updated #${res?.accountingCustomerId}: ${res?.name} (${res?.username})`)
    } catch (err: any) {
      toast.error(err?.message || "Failed to sync customer")
    } finally {
      setSyncingCustomers(false)
    }
  }

  const handleBulkCustomerRevalidate = async () => {
    setSyncingCustomers(true)
    try {
      const preview = await apiRequest<any>("/secure-settings/accounting/revalidate-customers", {
        method: "POST",
        body: JSON.stringify({ bulk: true, dryRun: true }),
      })
      const total = Number(preview?.total || 0)
      if (!total) {
        toast("No matching customers found between Accounting and local DB.")
        return
      }
      if (!window.confirm(`Push Username & Full Name (First + Middle + Last) from local DB for ${total} matched customer(s)?`)) {
        return
      }
      const batchSize = 20
      let offset = 0
      let processed = 0
      let succeeded = 0
      let failed = 0
      setCustSyncProgress({ active: true, processed: 0, total, succeeded: 0, failed: 0 })
      while (offset < total) {
        const batchRes = await apiRequest<any>("/secure-settings/accounting/revalidate-customers", {
          method: "POST",
          body: JSON.stringify({ bulk: true, limit: batchSize, offset }),
        })
        const count = Number(batchRes?.processed || 0)
        processed += count
        succeeded += Number(batchRes?.succeeded || 0)
        failed += Number(batchRes?.failed || 0)
        setCustSyncProgress({ active: true, processed, total, succeeded, failed })
        if (count === 0) break
        offset += batchSize
      }
      setCustSyncProgress({ active: false, processed, total, succeeded, failed })
      toast.success(`Customer sync complete: ${succeeded} updated, ${failed} failed out of ${total}`)
    } catch (err: any) {
      toast.error(err?.message || "Failed to bulk sync customers")
    } finally {
      setCustSyncProgress((prev) => (prev ? { ...prev, active: false } : null))
      setSyncingCustomers(false)
    }
  }

  const fetchSyncedInvoices = async () => {
    setLoadingSynced(true)
    try {
      const params = new URLSearchParams({ limit: "150" })
      if (syncedSearch.trim()) params.set("search", syncedSearch.trim())
      if (syncedFrom) params.set("startDate", syncedFrom)
      if (syncedTo) params.set("endDate", syncedTo)
      const res = await apiRequest<{ success: boolean; data: any[] }>(`/secure-settings/accounting/synced-invoices?${params.toString()}`)
      setSyncedInvoices(Array.isArray(res?.data) ? res.data : [])
    } catch (err: any) {
      toast.error(err?.message || "Failed to load synced invoices")
    } finally {
      setLoadingSynced(false)
    }
  }

  const handleSingleRevalidate = async () => {
    if (!singleOrderId.trim() && !singleAccountingId.trim()) {
      toast.error("Enter either a Local Order/Invoice ID or Nepurix Accounting ID")
      return
    }
    setRevalidating(true)
    setRevalidateResults(null)
    try {
      const res = await apiRequest<any>("/secure-settings/accounting/revalidate", {
        method: "POST",
        body: JSON.stringify({
          apiPath: apiPath.trim(),
          method: apiMethod,
          ...(singleOrderId.trim() ? { orderId: singleOrderId.trim() } : {}),
          ...(singleAccountingId.trim() ? { accountingInvoiceId: singleAccountingId.trim() } : {}),
        }),
      })
      setRevalidateResults(Array.isArray(res?.results) ? res.results : [])
      if (res?.succeeded > 0) toast.success("Accounting invoice updated cleanly")
      if (res?.failed > 0) toast.error(res?.results?.[0]?.error || "Update failed")
      await fetchSyncedInvoices()
    } catch (err: any) {
      toast.error(err?.message || "Failed to push invoice update")
    } finally {
      setRevalidating(false)
    }
  }

  const handleResyncAllNepurix = async () => {
    setRevalidating(true)
    setRevalidateResults(null)
    try {
      const preview = await apiRequest<any>("/secure-settings/accounting/temp-push-all-nepurix", {
        method: "POST",
        body: JSON.stringify({
          dryRun: true,
          apiPath: apiPath.trim(),
          method: apiMethod,
        }),
      })
      const total = Number(preview?.total || 0)
      if (!total) {
        toast("No synced Nepurix invoices found.")
        return
      }
      if (!window.confirm(`Re-push ALL ${total} already-synced Nepurix invoices via ${apiMethod} ${apiPath}?`)) {
        return
      }

      const batchSize = 15
      let offset = 0
      let processed = 0
      let succeeded = 0
      let failed = 0
      const allResults: any[] = []

      setResyncProgress({ active: true, processed: 0, total, succeeded: 0, failed: 0 })

      while (offset < total) {
        const batchRes = await apiRequest<any>("/secure-settings/accounting/temp-push-all-nepurix", {
          method: "POST",
          body: JSON.stringify({
            apiPath: apiPath.trim(),
            method: apiMethod,
            limit: batchSize,
            offset,
          }),
        })
        const batchRows = Array.isArray(batchRes?.results) ? batchRes.results : []
        processed += batchRows.length
        succeeded += Number(batchRes?.succeeded || 0)
        failed += Number(batchRes?.failed || 0)
        allResults.push(...batchRows)
        setResyncProgress({ active: true, processed, total, succeeded, failed })
        // Show failures + latest 100 entries in UI so large runs stay fast
        const failures = allResults.filter((r) => !r.success)
        const recent = allResults.slice(-100)
        const merged = [...failures, ...recent.filter((r) => r.success)].slice(0, 200)
        setRevalidateResults(merged)
        if (batchRows.length === 0) break
        offset += batchSize
      }

      setResyncProgress({ active: false, processed, total, succeeded, failed })
      toast.success(`Resync All completed: ${succeeded} succeeded, ${failed} failed out of ${total}`)
      await fetchSyncedInvoices()
    } catch (err: any) {
      toast.error(err?.message || "Failed to resync all Nepurix invoices")
    } finally {
      setResyncProgress((prev) => (prev ? { ...prev, active: false } : null))
      setRevalidating(false)
    }
  }

  const handleBulkRevalidate = async () => {
    if (selectedOrderIds.length === 0) {
      toast.error("Select at least one synced invoice")
      return
    }
    setRevalidating(true)
    setRevalidateResults(null)
    try {
      const res = await apiRequest<any>("/secure-settings/accounting/revalidate", {
        method: "POST",
        body: JSON.stringify({
          apiPath: apiPath.trim(),
          method: apiMethod,
          orderIds: selectedOrderIds,
        }),
      })
      setRevalidateResults(Array.isArray(res?.results) ? res.results : [])
      toast.success(`Processed ${res?.total || selectedOrderIds.length}: ${res?.succeeded || 0} succeeded, ${res?.failed || 0} failed`)
      await fetchSyncedInvoices()
    } catch (err: any) {
      toast.error(err?.message || "Bulk revalidation failed")
    } finally {
      setRevalidating(false)
    }
  }

  const fetchLocalBackups = async () => {
    try {
      const res = await apiRequest<{ backups?: Array<{ filename: string; sizeBytes: number; createdAt: string }> }>("/secure-settings/backup/local")
      setLocalBackups(Array.isArray(res?.backups) ? res.backups : [])
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (authLoading) return
    if (!isPlatformSuperAdmin) {
      toast.error("Access Denied: Secure Settings is restricted strictly to Super Admin.")
      router.replace("/")
      return
    }
    Promise.all([
      apiRequest<typeof schedule>("/secure-settings/backup/schedule").then((res) => {
        if (res) setSchedule(res)
      }).catch(() => {}),
      fetchLocalBackups(),
    ]).finally(() => setLoading(false))
  }, [authLoading, isPlatformSuperAdmin, router])

  if (authLoading || !isPlatformSuperAdmin) {
    return null
  }

  const handleSaveSchedule = async () => {
    setSaving(true)
    try {
      await apiRequest("/secure-settings/backup/schedule", {
        method: "PUT",
        body: JSON.stringify(schedule),
      })
      toast.success("Database backup schedule saved")
    } catch (err: any) {
      toast.error(err?.message || "Failed to save schedule")
    } finally {
      setSaving(false)
    }
  }

  const handleDownloadBackup = async () => {
    setDownloading(true)
    try {
      const base = getDynamicBaseUrl().replace(/\/+$/, "")
      const res = await fetch(`${base}/secure-settings/backup/download`, {
        credentials: "include",
      })
      if (!res.ok) {
        let msg = "Failed to download backup"
        try {
          const data = await res.json()
          if (data?.error || data?.message) msg = data.error || data.message
        } catch {
          if (res.status === 404) msg = "Backup endpoint not found. Please ensure the backend service is updated."
        }
        throw new Error(msg)
      }
      const blob = await res.blob()
      const disposition = res.headers.get("content-disposition") || ""
      const match = disposition.match(/filename="([^"]+)"/)
      const filename = match?.[1] || `isp-backup-${new Date().toISOString().slice(0, 10)}.sql.gz`
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
      toast.success("Database backup downloaded")
    } catch (err: any) {
      toast.error(err?.message || "Backup download failed")
    } finally {
      setDownloading(false)
    }
  }

  const handleSendNow = async () => {
    setSending(true)
    try {
      const res = await apiRequest<any>("/secure-settings/backup/send-now", {
        method: "POST",
        body: JSON.stringify({ email: schedule.email.trim() }),
      })
      toast.success(res?.message || "Backup saved successfully")
      await fetchLocalBackups()
    } catch (err: any) {
      toast.error(err?.message || "Failed to create backup")
    } finally {
      setSending(false)
    }
  }

  const handleDownloadLocalFile = async (filename: string) => {
    try {
      const base = getDynamicBaseUrl().replace(/\/+$/, "")
      const res = await fetch(`${base}/secure-settings/backup/local/${encodeURIComponent(filename)}`, {
        credentials: "include",
      })
      if (!res.ok) throw new Error("Download failed")
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
    } catch (err: any) {
      toast.error(err?.message || "Failed to download local backup")
    }
  }

  const handleDeleteLocalFile = async (filename: string) => {
    try {
      await apiRequest(`/secure-settings/backup/local/${encodeURIComponent(filename)}`, { method: "DELETE" })
      toast.success(`Deleted ${filename}`)
      await fetchLocalBackups()
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete local backup")
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 p-4 md:p-6 w-full">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-6 w-6 text-amber-500" />
          <div>
            <h1 className="text-2xl font-bold">Secure Maintenance Settings</h1>
            <p className="text-sm text-muted-foreground">Database backup automation, UI theme layout templates, accounting invoice revalidation, and controlled data reset.</p>
          </div>
        </div>

        <Tabs defaultValue="backup" className="space-y-4">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="backup">Backup &amp; Maintenance</TabsTrigger>
            <TabsTrigger value="theme-layout">Theme Layout</TabsTrigger>
            <TabsTrigger value="accounting" onClick={() => { if (syncedInvoices.length === 0) fetchSyncedInvoices() }}>
              Accounting Revalidate / Push
            </TabsTrigger>
            <TabsTrigger value="history" onClick={() => { if (historyLogs.length === 0) fetchChangeHistory(1) }}>
              Change History (Redo / Revert)
            </TabsTrigger>
          </TabsList>

          <TabsContent value="backup" className="space-y-6">
        <CardContainer
          title="Database Backup & Daily Email Cron"
          description="Download a full database backup anytime or configure a cron schedule to email daily backups automatically."
        >
          {loading ? (
            <div className="py-8 flex justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-3">
                <Button type="button" onClick={handleDownloadBackup} disabled={downloading} className="gap-2">
                  {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  {downloading ? "Generating Backup..." : "Download DB Backup"}
                </Button>
                <Button type="button" variant="outline" onClick={handleSendNow} disabled={sending} className="gap-2">
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                  {sending ? "Backing up..." : (schedule.email.trim() ? "Save Local & Email Now" : "Save Local Backup Now")}
                </Button>
              </div>

              <div className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <Label className="text-sm font-semibold">Enable Automatic Backup Cron</Label>
                  <p className="text-xs text-muted-foreground">Automatically save local .sql.gz backups on schedule (and email if recipients are entered)</p>
                </div>
                <Switch
                  checked={schedule.enabled}
                  onCheckedChange={(enabled) => setSchedule(prev => ({ ...prev, enabled }))}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Cron Schedule Expression
                  </Label>
                  <Input
                    value={schedule.cronExpression}
                    onChange={(e) => setSchedule(prev => ({ ...prev, cronExpression: e.target.value }))}
                    placeholder="0 2 * * *"
                    className="font-mono text-sm"
                  />
                  <p className="text-[11px] text-muted-foreground">Default: <code>0 2 * * *</code> (daily at 2:00 AM)</p>
                </div>
                <div className="space-y-1.5">
                  <Label className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5" /> Backup Recipient Emails (Optional)
                  </Label>
                  <Input
                    type="text"
                    value={schedule.email}
                    onChange={(e) => setSchedule(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="Optional: admin@yourdomain.com, backup@yourdomain.com"
                  />
                  <p className="text-[11px] text-muted-foreground">Optional. Leave blank to store .sql.gz locally only, or separate multiple emails with commas.</p>
                </div>
              </div>

              {localBackups.length > 0 && (
                <div className="rounded-lg border p-3 space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Saved Local Backups (.sql.gz)
                  </div>
                  <div className="divide-y max-h-56 overflow-y-auto">
                    {localBackups.map((b) => (
                      <div key={b.filename} className="flex items-center justify-between py-2 text-xs gap-2">
                        <div className="min-w-0">
                          <div className="font-mono font-medium truncate">{b.filename}</div>
                          <div className="text-muted-foreground">
                            {(b.sizeBytes / 1024).toFixed(1)} KB • {new Date(b.createdAt).toLocaleString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button type="button" size="sm" variant="outline" onClick={() => handleDownloadLocalFile(b.filename)} className="h-7 px-2 text-xs gap-1">
                            <Download className="h-3 w-3" /> Download
                          </Button>
                          <Button type="button" size="sm" variant="ghost" onClick={() => handleDeleteLocalFile(b.filename)} className="h-7 px-2 text-xs text-destructive hover:text-destructive">
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <Button type="button" onClick={handleSaveSchedule} disabled={saving} className="gap-2">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Backup Schedule
                </Button>
              </div>
            </div>
          )}
        </CardContainer>

        <CardContainer
          title="Database Truncate (Danger Zone)"
          description="Selectively wipe transactional, subscriber, package, and FreeRADIUS subscriber data while keeping services, users, settings, and NAS intact."
        >
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-destructive/40 bg-destructive/5 p-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-semibold text-destructive">
                <Database className="h-4 w-4" />
                Truncate Operational Data
                <Badge variant="destructive" className="text-[10px] uppercase">Caution</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Requires master confirmation password. Preserves users, services, system settings, and NAS. Download or email a DB backup before truncating, as truncated data cannot be recovered afterward.
              </p>
            </div>
            <Button type="button" variant="destructive" onClick={() => setTruncateOpen(true)} className="gap-2">
              <AlertTriangle className="h-4 w-4" />
              Truncate Database
            </Button>
          </div>
        </CardContainer>

        <TruncateDatabaseModal open={truncateOpen} onOpenChange={setTruncateOpen} />
          </TabsContent>

          <TabsContent value="theme-layout" className="space-y-6">
            <ThemeLayoutSelector />
          </TabsContent>

          <TabsContent value="accounting" className="space-y-6">
            <CardContainer
              title="Nepurix / Accounting Revalidate & Update Push"
              description="Re-push local invoice items, taxes (TSC + VAT / VAT), Reseller mode, and FinTags to an already-synced accounting invoice ID without altering local invoice records."
            >
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="md:col-span-3 space-y-1.5">
                    <Label>Accounting Update API Path (use &#123;id&#125; for Accounting Invoice ID)</Label>
                    <Input
                      value={apiPath}
                      onChange={(e) => setApiPath(e.target.value)}
                      placeholder="/api/v1/update-sales-invoices"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>HTTP Method</Label>
                    <Select value={apiMethod} onValueChange={setApiMethod}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PUT">PUT</SelectItem>
                        <SelectItem value="POST">POST</SelectItem>
                        <SelectItem value="PATCH">PATCH</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Single Invoice Push */}
                <div className="rounded-lg border p-4 space-y-3 bg-muted/20">
                  <div className="text-sm font-semibold">Single Invoice Re-Push</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Local Order / Invoice ID (e.g. 29143 or INV-29143)</Label>
                      <Input
                        value={singleOrderId}
                        onChange={(e) => setSingleOrderId(e.target.value)}
                        placeholder="Order ID or INV-..."
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Nepurix / Accounting ID (e.g. 27286)</Label>
                      <Input
                        value={singleAccountingId}
                        onChange={(e) => setSingleAccountingId(e.target.value)}
                        placeholder="Accounting Invoice ID"
                      />
                    </div>
                    <Button type="button" onClick={handleSingleRevalidate} disabled={revalidating} className="gap-2">
                      {revalidating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      Push Update
                    </Button>
                  </div>
                </div>

                {/* Resync ALL Synced Nepurix Invoices */}
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold">Resync All Synced Nepurix Invoices</div>
                    <p className="text-xs text-muted-foreground">
                      Automatically pushes updated items, taxes, Reseller mode, and FinTags in batches of 15 for every invoice that already has a Nepurix ID.
                    </p>
                    {resyncProgress && (
                      <div className="text-xs font-medium text-foreground pt-1">
                        Progress: {resyncProgress.processed} / {resyncProgress.total} processed
                        {" · "}
                        <span className="text-emerald-600">{resyncProgress.succeeded} succeeded</span>
                        {resyncProgress.failed > 0 && (
                          <>
                            {" · "}
                            <span className="text-rose-600">{resyncProgress.failed} failed</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="default"
                    disabled={revalidating}
                    onClick={handleResyncAllNepurix}
                    className="gap-2 bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    {resyncProgress?.active ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                    {resyncProgress?.active ? `Resyncing (${resyncProgress.processed}/${resyncProgress.total})...` : "Resync All Nepurix Invoices"}
                  </Button>
                </div>

                {/* Sync Customer Username & Full Name to Nepurix */}
                <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-sm font-semibold">Sync Customer Username & Full Name (Nepurix)</div>
                      <p className="text-xs text-muted-foreground">
                        Pushes <code>Username</code> and combined <code>Name</code> (First + Middle + Last) from local DB to <code>POST /api/v1/customer?id=&#123;id&#125;</code>.
                      </p>
                      {custSyncProgress && (
                        <div className="text-xs font-medium text-foreground pt-1">
                          Progress: {custSyncProgress.processed} / {custSyncProgress.total} processed
                          {" · "}
                          <span className="text-emerald-600">{custSyncProgress.succeeded} succeeded</span>
                          {custSyncProgress.failed > 0 && (
                            <>
                              {" · "}
                              <span className="text-rose-600">{custSyncProgress.failed} failed</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="default"
                      disabled={syncingCustomers}
                      onClick={handleBulkCustomerRevalidate}
                      className="gap-2 bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      {custSyncProgress?.active ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                      {custSyncProgress?.active ? `Syncing (${custSyncProgress.processed}/${custSyncProgress.total})...` : "Bulk Push All DB Customers"}
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end pt-2 border-t border-blue-500/20">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Nepurix Customer ID (e.g. 1026)</Label>
                      <Input
                        value={custAccountingId}
                        onChange={(e) => setCustAccountingId(e.target.value)}
                        placeholder="Accounting Customer ID"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Local Customer ID or Username (Optional)</Label>
                      <Input
                        value={custLocalRef}
                        onChange={(e) => setCustLocalRef(e.target.value)}
                        placeholder="Auto-match if blank"
                      />
                    </div>
                    <Button type="button" variant="outline" onClick={handleSingleCustomerRevalidate} disabled={syncingCustomers} className="gap-2">
                      {syncingCustomers && !custSyncProgress?.active ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      Push Single Customer
                    </Button>
                  </div>
                </div>

                {/* Results Banner */}
                {revalidateResults && revalidateResults.length > 0 && (
                  <div className="rounded-lg border p-3 space-y-2 bg-muted/30 max-h-60 overflow-auto">
                    <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Push Results ({revalidateResults.length})
                    </div>
                    {revalidateResults.map((r, idx) => (
                      <div key={idx} className="flex flex-wrap items-center justify-between gap-2 rounded border bg-background px-3 py-2 text-xs">
                        <div className="flex items-center gap-2">
                          {r.success ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-rose-600" />}
                          <span className="font-mono font-medium">{r.invoiceId || `Order #${r.orderId}`}</span>
                          {r.accountingInvoiceId && <Badge variant="outline">#{r.accountingInvoiceId}</Badge>}
                          {r.endpoint && <code className="text-[11px] text-muted-foreground">{r.endpoint}</code>}
                        </div>
                        {r.error && <span className="text-rose-600">{r.error}</span>}
                      </div>
                    ))}
                  </div>
                )}

                {/* Bulk Synced Invoices Table */}
                <div className="space-y-3 pt-2 border-t">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="flex flex-wrap items-end gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Search</Label>
                        <div className="relative">
                          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                          <Input
                            value={syncedSearch}
                            onChange={(e) => setSyncedSearch(e.target.value)}
                            placeholder="Invoice, Nepurix ID, customer..."
                            className="pl-8 h-9 w-[220px] text-xs"
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">From</Label>
                        <Input type="date" value={syncedFrom} onChange={(e) => setSyncedFrom(e.target.value)} className="h-9 text-xs" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">To</Label>
                        <Input type="date" value={syncedTo} onChange={(e) => setSyncedTo(e.target.value)} className="h-9 text-xs" />
                      </div>
                      <Button type="button" variant="outline" size="sm" className="h-9" onClick={fetchSyncedInvoices} disabled={loadingSynced}>
                        <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loadingSynced ? "animate-spin" : ""}`} /> Load
                      </Button>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={revalidating || selectedOrderIds.length === 0}
                      onClick={handleBulkRevalidate}
                      className="h-9 gap-1.5"
                    >
                      {revalidating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      Push Selected ({selectedOrderIds.length})
                    </Button>
                  </div>

                  <div className="rounded-md border overflow-auto max-h-[420px]">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-10">
                            <Checkbox
                              checked={syncedInvoices.length > 0 && selectedOrderIds.length === syncedInvoices.length}
                              onCheckedChange={(checked) => {
                                if (checked) setSelectedOrderIds(syncedInvoices.map((i) => i.orderId))
                                else setSelectedOrderIds([])
                              }}
                            />
                          </TableHead>
                          <TableHead>Invoice</TableHead>
                          <TableHead>Customer</TableHead>
                          <TableHead>Amount</TableHead>
                          <TableHead>Accounting ID</TableHead>
                          <TableHead className="text-right">Logs</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {loadingSynced ? (
                          <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin inline mr-2" />Loading...</TableCell></TableRow>
                        ) : syncedInvoices.length === 0 ? (
                          <TableRow><TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">No synced invoices found. Click Load to fetch.</TableCell></TableRow>
                        ) : syncedInvoices.map((inv) => {
                          const checked = selectedOrderIds.includes(inv.orderId)
                          return (
                            <TableRow key={inv.orderId}>
                              <TableCell>
                                <Checkbox
                                  checked={checked}
                                  onCheckedChange={(val) => {
                                    setSelectedOrderIds((prev) =>
                                      val ? [...prev, inv.orderId] : prev.filter((id) => id !== inv.orderId)
                                    )
                                  }}
                                />
                              </TableCell>
                              <TableCell className="text-xs font-mono">
                                <div className="font-semibold">{inv.invoiceId}</div>
                                <div className="text-[11px] text-muted-foreground">Order #{inv.orderId}</div>
                              </TableCell>
                              <TableCell className="text-xs">
                                <div>{inv.customerName}</div>
                                <div className="text-[11px] text-muted-foreground">{inv.username}</div>
                              </TableCell>
                              <TableCell className="text-xs font-medium">NPR {Number(inv.totalAmount || 0).toLocaleString("en-NP")}</TableCell>
                              <TableCell className="text-xs">
                                <Badge variant="outline">{inv.accountingProvider} #{inv.accountingInvoiceId}</Badge>
                                {inv.accountingSyncError && <div className="text-[11px] text-rose-600 mt-0.5 truncate max-w-[180px]">{inv.accountingSyncError}</div>}
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2 text-xs"
                                  onClick={() => setApiLogsTarget({ orderId: inv.orderId, label: inv.invoiceId })}
                                >
                                  <Code2 className="mr-1 h-3.5 w-3.5" /> Logs
                                </Button>
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </div>
            </CardContainer>

            <AccountingApiLogsDialog
              orderId={apiLogsTarget?.orderId ?? null}
              invoiceLabel={apiLogsTarget?.label}
              open={Boolean(apiLogsTarget)}
              onOpenChange={(open) => { if (!open) setApiLogsTarget(null) }}
            />
          </TabsContent>

          <TabsContent value="history" className="space-y-6">
            <CardContainer
              title="API & Database Change History (Redo / Revert)"
              description="Inspect all DB updates, internal API mutations, Accounting pushes, and NetTV/Service calls. Redo any request or Revert any update back to its previous snapshot."
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Source</Label>
                      <Select value={historySource} onValueChange={(v) => { setHistorySource(v); fetchChangeHistory(1, v) }}>
                        <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">All Sources</SelectItem>
                          <SelectItem value="DB">DB Updates</SelectItem>
                          <SelectItem value="API">API Requests</SelectItem>
                          <SelectItem value="ACCOUNTING">Accounting</SelectItem>
                          <SelectItem value="NETTV">NetTV</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Search (Model, Record ID, Endpoint)</Label>
                      <Input
                        value={historySearch}
                        onChange={(e) => setHistorySearch(e.target.value)}
                        placeholder="e.g. Customer, 28519, /api/..."
                        className="w-[240px]"
                      />
                    </div>
                    <Button type="button" variant="outline" onClick={() => fetchChangeHistory(1)} disabled={loadingHistory} className="gap-1.5">
                      {loadingHistory ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                      Load
                    </Button>
                  </div>
                </div>

                <div className="rounded-lg border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Time</TableHead>
                        <TableHead>Source / Action</TableHead>
                        <TableHead>Target / Endpoint</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loadingHistory ? (
                        <TableRow><TableCell colSpan={5} className="py-8 text-center"><Loader2 className="h-5 w-5 animate-spin mx-auto" /></TableCell></TableRow>
                      ) : historyLogs.length === 0 ? (
                        <TableRow><TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">No change logs found.</TableCell></TableRow>
                      ) : historyLogs.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell className="text-xs whitespace-nowrap">
                            <div>{new Date(log.createdAt).toLocaleString()}</div>
                            <div className="text-[11px] text-muted-foreground">#{log.id}{log.userId ? ` · User #${log.userId}` : ""}</div>
                          </TableCell>
                          <TableCell className="text-xs">
                            <div className="flex items-center gap-1.5">
                              <Badge variant="outline">{log.source}</Badge>
                              <Badge variant="secondary">{log.action}</Badge>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs font-mono max-w-[320px] truncate">
                            <div>{log.model ? `${log.model}${log.recordId ? ` #${log.recordId}` : ""}` : `${log.method || ""} ${log.endpoint || ""}`}</div>
                            {log.model && log.endpoint && (
                              <div className="text-[11px] text-muted-foreground truncate">{log.method} {log.endpoint}</div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs">
                            {log.isReverted ? (
                              <Badge className="bg-amber-600 text-white">Reverted</Badge>
                            ) : log.success ? (
                              <Badge className="bg-emerald-600 text-white">OK</Badge>
                            ) : (
                              <Badge variant="destructive">Failed</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setHistoryInspect(log)}>
                                <Code2 className="mr-1 h-3.5 w-3.5" /> Diff
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs"
                                disabled={historyBusyId === log.id}
                                onClick={() => handleRedoHistory(log.id)}
                              >
                                {historyBusyId === log.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Redo"}
                              </Button>
                              {!log.isReverted && log.action !== "REVERT" && (log.beforeData || log.action === "CREATE" || log.source === "ACCOUNTING") && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  className="h-7 px-2 text-xs"
                                  disabled={historyBusyId === log.id}
                                  onClick={() => handleRevertHistory(log.id)}
                                >
                                  Revert
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Page {historyPage} of {historyTotalPages}</span>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant="outline" disabled={historyPage <= 1 || loadingHistory} onClick={() => fetchChangeHistory(historyPage - 1)}>Prev</Button>
                    <Button type="button" size="sm" variant="outline" disabled={historyPage >= historyTotalPages || loadingHistory} onClick={() => fetchChangeHistory(historyPage + 1)}>Next</Button>
                  </div>
                </div>
              </div>
            </CardContainer>

            <Dialog open={Boolean(historyInspect)} onOpenChange={(o) => { if (!o) setHistoryInspect(null) }}>
              <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Change Log #{historyInspect?.id} ({historyInspect?.source} · {historyInspect?.action})</DialogTitle>
                </DialogHeader>
                {historyInspect && (
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <div className="font-semibold mb-1">Before Snapshot</div>
                        <pre className="rounded border bg-muted p-2 overflow-auto max-h-60">{JSON.stringify(historyInspect.beforeData, null, 2) || "null"}</pre>
                      </div>
                      <div>
                        <div className="font-semibold mb-1">After / Request Payload</div>
                        <pre className="rounded border bg-muted p-2 overflow-auto max-h-60">{JSON.stringify(historyInspect.afterData || historyInspect.requestPayload, null, 2) || "null"}</pre>
                      </div>
                    </div>
                    {historyInspect.responsePayload && (
                      <div>
                        <div className="font-semibold mb-1">Response</div>
                        <pre className="rounded border bg-muted p-2 overflow-auto max-h-48">{JSON.stringify(historyInspect.responsePayload, null, 2)}</pre>
                      </div>
                    )}
                  </div>
                )}
              </DialogContent>
            </Dialog>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}
