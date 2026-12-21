"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import { QRCodeSVG } from "qrcode.react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { apiRequest } from "@/lib/api"
import { toast } from "react-hot-toast"
import {
  Smartphone,
  QrCode,
  Send,
  MessageSquare,
  KeyRound,
  RefreshCw,
  Trash2,
  Copy,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Wifi,
  WifiOff,
  SimCard,
  Plus,
  Loader2,
  Search,
} from "lucide-react"

type DeviceSim = {
  id: string
  slot: number
  subscriptionId: number
  carrier: string | null
  displayName: string | null
  phoneNumber: string | null
}

type SmsDevice = {
  id: string
  name: string
  model: string | null
  androidVersion: string | null
  lastSeenAt: string | null
  online: boolean
  createdAt: string
  sims: DeviceSim[]
}

type SmsMessage = {
  id: string
  to: string
  body: string
  simSlot: number | null
  status: "QUEUED" | "PROCESSING" | "SENT" | "DELIVERED" | "FAILED"
  error: string | null
  attempts: number
  deviceId: string | null
  deviceName: string | null
  createdAt: string
  sentAt: string | null
  deliveredAt: string | null
}

type ApiKeyRow = {
  id: string
  name: string
  prefix: string
  lastUsedAt: string | null
  createdAt: string
}

type StatsResponse = {
  ok: boolean
  last24h: {
    QUEUED: number
    PROCESSING: number
    SENT: number
    DELIVERED: number
    FAILED: number
  }
  devices: {
    total: number
    online: number
  }
}

const STATUS_BADGE: Record<SmsMessage["status"], string> = {
  QUEUED: "bg-slate-500/10 text-slate-600 border-slate-500/30 dark:text-slate-300",
  PROCESSING: "bg-amber-500/10 text-amber-600 border-amber-500/30 dark:text-amber-400",
  SENT: "bg-blue-500/10 text-blue-600 border-blue-500/30 dark:text-blue-400",
  DELIVERED: "bg-emerald-500/10 text-emerald-600 border-emerald-500/30 dark:text-emerald-400",
  FAILED: "bg-rose-500/10 text-rose-600 border-rose-500/30 dark:text-rose-400",
}

export default function KashtrixSmsGatewayPage() {
  const [activeTab, setActiveTab] = useState("overview")
  const [loading, setLoading] = useState(true)
  const [autoRefresh, setAutoRefresh] = useState(true)

  const [stats, setStats] = useState<StatsResponse>({
    ok: true,
    last24h: { QUEUED: 0, PROCESSING: 0, SENT: 0, DELIVERED: 0, FAILED: 0 },
    devices: { total: 0, online: 0 },
  })
  const [devices, setDevices] = useState<SmsDevice[]>([])
  const [messages, setMessages] = useState<SmsMessage[]>([])
  const [msgTotal, setMsgTotal] = useState(0)
  const [msgPage, setMsgPage] = useState(1)
  const [msgStatus, setMsgStatus] = useState<string>("ALL")
  const [msgSearch, setMsgSearch] = useState("")
  const [apiKeys, setApiKeys] = useState<ApiKeyRow[]>([])

  // QR Pairing state
  const [publicUrl, setPublicUrl] = useState("")
  const [pairingQr, setPairingQr] = useState<string | null>(null)
  const [pairingExpiresAt, setPairingExpiresAt] = useState<string | null>(null)
  const [pairingLoading, setPairingLoading] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(0)

  // Send SMS state
  const [recipients, setRecipients] = useState("")
  const [messageBody, setMessageBody] = useState("")
  const [targetDeviceId, setTargetDeviceId] = useState("AUTO")
  const [simSlot, setSimSlot] = useState("DEFAULT")
  const [sending, setSending] = useState(false)

  // API Key state
  const [newKeyName, setNewKeyName] = useState("")
  const [createdKeySecret, setCreatedKeySecret] = useState<string | null>(null)
  const [creatingKey, setCreatingKey] = useState(false)

  useEffect(() => {
    if (typeof window !== "undefined" && !publicUrl) {
      const host = window.location.hostname
      setPublicUrl(`http://${host}:3200`)
    }
  }, [publicUrl])

  const loadAll = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("page", String(msgPage))
      params.set("limit", "25")
      if (msgStatus !== "ALL") params.set("status", msgStatus)
      if (msgSearch.trim()) params.set("search", msgSearch.trim())

      const [statsRes, devRes, msgRes, keyRes] = await Promise.all([
        apiRequest<StatsResponse>("/sms-gateway/stats", { suppressToast: quiet }),
        apiRequest<{ ok: boolean; devices: SmsDevice[] }>("/sms-gateway/devices", { suppressToast: quiet }),
        apiRequest<{ ok: boolean; total: number; items: SmsMessage[] }>(`/sms-gateway/messages?${params.toString()}`, { suppressToast: quiet }),
        apiRequest<{ ok: boolean; keys: ApiKeyRow[] }>("/sms-gateway/api-keys", { suppressToast: quiet }),
      ])

      if (statsRes?.ok) setStats(statsRes)
      if (devRes?.ok) setDevices(devRes.devices || [])
      if (msgRes?.ok) {
        setMessages(msgRes.items || [])
        setMsgTotal(msgRes.total || 0)
      }
      if (keyRes?.ok) setApiKeys(keyRes.keys || [])
    } catch (err: any) {
      if (!quiet) toast.error(err?.message || "Failed to load Kashtrix SMS Gateway data")
    } finally {
      if (!quiet) setLoading(false)
    }
  }, [msgPage, msgStatus, msgSearch])

  useEffect(() => {
    void loadAll(false)
  }, [loadAll])

  useEffect(() => {
    if (!autoRefresh) return
    const timer = setInterval(() => void loadAll(true), 5000)
    return () => clearInterval(timer)
  }, [autoRefresh, loadAll])

  useEffect(() => {
    if (!pairingExpiresAt) {
      setSecondsLeft(0)
      return
    }
    const tick = () => {
      const diff = Math.max(0, Math.floor((new Date(pairingExpiresAt).getTime() - Date.now()) / 1000))
      setSecondsLeft(diff)
      if (diff === 0) setPairingQr(null)
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [pairingExpiresAt])

  const generatePairingQr = async () => {
    setPairingLoading(true)
    try {
      const res = await apiRequest<{ ok: boolean; qrPayload: string; expiresAt: string }>("/sms-gateway/devices/pairing", {
        method: "POST",
        body: JSON.stringify({ publicUrl: publicUrl.trim() || undefined }),
      })
      if (res?.ok) {
        setPairingQr(res.qrPayload)
        setPairingExpiresAt(res.expiresAt)
        toast.success("Pairing QR generated (valid for 10 minutes)")
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate pairing QR")
    } finally {
      setPairingLoading(false)
    }
  }

  const revokeDevice = async (device: SmsDevice) => {
    if (!window.confirm(`Revoke device "${device.name}"? Queued messages will be reassigned to other online devices.`)) return
    try {
      await apiRequest(`/sms-gateway/devices/${encodeURIComponent(device.id)}`, { method: "DELETE" })
      toast.success(`Device "${device.name}" revoked`)
      await loadAll(true)
    } catch (err: any) {
      toast.error(err?.message || "Failed to revoke device")
    }
  }

  const handleSendSms = async (e: React.FormEvent) => {
    e.preventDefault()
    const toList = recipients
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (!toList.length) return toast.error("Enter at least one recipient phone number")
    if (!messageBody.trim()) return toast.error("Enter an SMS message")

    setSending(true)
    try {
      const res = await apiRequest<{ ok: boolean; count: number }>("/sms-gateway/messages", {
        method: "POST",
        body: JSON.stringify({
          to: toList,
          message: messageBody.trim(),
          ...(targetDeviceId !== "AUTO" ? { deviceId: targetDeviceId } : {}),
          ...(simSlot !== "DEFAULT" ? { simSlot: Number(simSlot) } : {}),
        }),
      })
      if (res?.ok) {
        toast.success(`Queued ${res.count} SMS message(s) for dispatch`)
        setRecipients("")
        setMessageBody("")
        setActiveTab("messages")
        await loadAll(true)
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to queue SMS")
    } finally {
      setSending(false)
    }
  }

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newKeyName.trim()) return toast.error("Enter an API key name")
    setCreatingKey(true)
    try {
      const res = await apiRequest<{ ok: boolean; key: string }>("/sms-gateway/api-keys", {
        method: "POST",
        body: JSON.stringify({ name: newKeyName.trim() }),
      })
      if (res?.ok) {
        setCreatedKeySecret(res.key)
        setNewKeyName("")
        toast.success("API key created — copy it now, it is shown only once")
        await loadAll(true)
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to create API key")
    } finally {
      setCreatingKey(false)
    }
  }

  const revokeApiKey = async (id: string) => {
    if (!window.confirm("Revoke this API key?")) return
    try {
      await apiRequest(`/sms-gateway/api-keys/${encodeURIComponent(id)}`, { method: "DELETE" })
      toast.success("API key revoked")
      await loadAll(true)
    } catch (err: any) {
      toast.error(err?.message || "Failed to revoke API key")
    }
  }

  const smsSegments = useMemo(() => {
    const len = messageBody.length
    if (!len) return 0
    return len <= 160 ? 1 : Math.ceil(len / 153)
  }, [messageBody])

  const totalPages = Math.max(1, Math.ceil(msgTotal / 25))

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Smartphone className="h-6 w-6 text-primary" />
              Kashtrix SMS Gateway
            </h1>
            <p className="text-sm text-muted-foreground">
              Self-hosted Android SIM gateway — QR device pairing, dual-SIM routing, live message queue, and delivery tracking.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={autoRefresh ? "default" : "outline"}
              size="sm"
              onClick={() => setAutoRefresh((v) => !v)}
            >
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${autoRefresh ? "animate-spin" : ""}`} />
              {autoRefresh ? "Live (5s)" : "Paused"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => void loadAll(false)} disabled={loading}>
              Refresh
            </Button>
          </div>
        </div>

        {/* 24h KPI Cards */}
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">Online Devices</div>
              <div className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {stats.devices.online} / {stats.devices.total}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">Queued (24h)</div>
              <div className="mt-1 text-2xl font-bold">{stats.last24h.QUEUED}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">Processing (24h)</div>
              <div className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">{stats.last24h.PROCESSING}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">Sent (24h)</div>
              <div className="mt-1 text-2xl font-bold text-blue-600 dark:text-blue-400">{stats.last24h.SENT}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">Delivered (24h)</div>
              <div className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">{stats.last24h.DELIVERED}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">Failed (24h)</div>
              <div className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">{stats.last24h.FAILED}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList>
            <TabsTrigger value="overview">Overview & Quick Pair</TabsTrigger>
            <TabsTrigger value="devices">Devices & SIMs ({devices.length})</TabsTrigger>
            <TabsTrigger value="send">Send SMS</TabsTrigger>
            <TabsTrigger value="messages">Messages ({msgTotal})</TabsTrigger>
            <TabsTrigger value="apikeys">API Keys ({apiKeys.length})</TabsTrigger>
          </TabsList>

          {/* OVERVIEW TAB */}
          <TabsContent value="overview" className="space-y-4">
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <QrCode className="h-4 w-4 text-primary" />
                    Pair Android Gateway Phone
                  </CardTitle>
                  <CardDescription>
                    Scan this QR code in the Kashtrix / SMSLink Android app to register the device and SIM cards.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="gw-url">Server Public URL (reachable by phone)</Label>
                    <Input
                      id="gw-url"
                      value={publicUrl}
                      onChange={(e) => setPublicUrl(e.target.value)}
                      placeholder="http://192.168.1.10:3200"
                    />
                  </div>
                  <Button onClick={generatePairingQr} disabled={pairingLoading} className="w-full gap-2">
                    {pairingLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
                    {pairingQr ? "Regenerate Pairing QR" : "Generate Pairing QR"}
                  </Button>

                  {pairingQr && (
                    <div className="flex flex-col items-center gap-3 rounded-xl border bg-white p-5 text-slate-900">
                      <QRCodeSVG value={pairingQr} size={210} level="M" />
                      <div className="text-xs font-medium text-amber-700">
                        Expires in {Math.floor(secondsLeft / 60)}m {secondsLeft % 60}s (one-time use)
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 text-xs"
                        onClick={() => {
                          navigator.clipboard.writeText(pairingQr)
                          toast.success("Pairing payload copied")
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy Pairing Payload
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Smartphone className="h-4 w-4 text-primary" />
                    Connected Devices & SIM Status
                  </CardTitle>
                  <CardDescription>
                    Devices heartbeat every 10s while polling. SIM slots are reported automatically by the Android app.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {devices.length === 0 ? (
                    <div className="py-10 text-center text-sm text-muted-foreground">
                      No paired Android devices yet. Generate a QR code on the left to pair your first phone.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {devices.map((dev) => (
                        <div key={dev.id} className="rounded-xl border p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              {dev.online ? (
                                <Wifi className="h-4 w-4 text-emerald-500" />
                              ) : (
                                <WifiOff className="h-4 w-4 text-muted-foreground" />
                              )}
                              <div>
                                <div className="font-semibold text-sm">{dev.name}</div>
                                <div className="text-xs text-muted-foreground">
                                  {[dev.model, dev.androidVersion ? `Android ${dev.androidVersion}` : null].filter(Boolean).join(" · ") || "Android Device"}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className={dev.online ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30" : ""}>
                                {dev.online ? "Online" : "Offline"}
                              </Badge>
                              <Button variant="ghost" size="icon" onClick={() => revokeDevice(dev)}>
                                <Trash2 className="h-4 w-4 text-rose-500" />
                              </Button>
                            </div>
                          </div>
                          {dev.sims.length > 0 ? (
                            <div className="grid gap-2 sm:grid-cols-2">
                              {dev.sims.map((sim) => (
                                <div key={sim.id} className="rounded-lg bg-muted/40 px-3 py-2 text-xs flex items-center justify-between">
                                  <div>
                                    <span className="font-semibold">SIM {sim.slot}</span>
                                    <span className="text-muted-foreground"> · {sim.carrier || sim.displayName || "Carrier"}</span>
                                  </div>
                                  <span className="font-mono">{sim.phoneNumber || `Sub #${sim.subscriptionId}`}</span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-xs text-muted-foreground">No SIM details reported yet.</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* DEVICES TAB */}
          <TabsContent value="devices">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Paired Devices & SIM Inventory</CardTitle>
                  <CardDescription>All Android SMS gateway handsets linked to this ISP.</CardDescription>
                </div>
                <Button size="sm" onClick={() => { setActiveTab("overview"); void generatePairingQr() }} className="gap-1.5">
                  <Plus className="h-4 w-4" /> Pair Device
                </Button>
              </CardHeader>
              <CardContent>
                {devices.length === 0 ? (
                  <div className="py-12 text-center text-sm text-muted-foreground">No devices paired yet.</div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {devices.map((dev) => (
                      <Card key={dev.id}>
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="font-semibold flex items-center gap-2">
                                {dev.name}
                                <Badge variant="outline" className={dev.online ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30" : ""}>
                                  {dev.online ? "Online" : "Offline"}
                                </Badge>
                              </div>
                              <div className="text-xs text-muted-foreground mt-0.5">
                                Model: {dev.model || "—"} · Android: {dev.androidVersion || "—"}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                Last seen: {dev.lastSeenAt ? new Date(dev.lastSeenAt).toLocaleString() : "Never"}
                              </div>
                              <div className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                                <span>Device ID:</span>
                                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">{dev.id}</code>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-5 w-5"
                                  title="Copy Device ID"
                                  onClick={() => {
                                    navigator.clipboard.writeText(dev.id)
                                    toast.success("Device ID copied")
                                  }}
                                >
                                  <Copy className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                            <Button variant="outline" size="sm" onClick={() => revokeDevice(dev)}>
                              <Trash2 className="mr-1.5 h-3.5 w-3.5 text-rose-500" />
                              Revoke
                            </Button>
                          </div>
                          <div className="border-t pt-3 space-y-2">
                            <div className="text-xs font-semibold uppercase text-muted-foreground">SIM Slots</div>
                            {dev.sims.length === 0 ? (
                              <div className="text-xs text-muted-foreground">No SIMs reported</div>
                            ) : (
                              dev.sims.map((sim) => (
                                <div key={sim.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs">
                                  <div>
                                    <div className="font-semibold">Slot {sim.slot} — {sim.carrier || "Unknown Carrier"}</div>
                                    <div className="text-muted-foreground">{sim.displayName || "—"} (Sub ID: {sim.subscriptionId})</div>
                                  </div>
                                  <div className="font-mono font-medium">{sim.phoneNumber || "Number hidden by carrier"}</div>
                                </div>
                              ))
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* SEND SMS TAB */}
          <TabsContent value="send">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Send className="h-4 w-4 text-primary" />
                  Send SMS via Kashtrix Gateway
                </CardTitle>
                <CardDescription>Queue single or bulk SMS messages to be dispatched by your paired Android phones.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSendSms} className="space-y-4 max-w-2xl">
                  <div className="space-y-1.5">
                    <Label htmlFor="sms-to">Recipient Phone Number(s)</Label>
                    <Textarea
                      id="sms-to"
                      rows={3}
                      value={recipients}
                      onChange={(e) => setRecipients(e.target.value)}
                      placeholder="+9779800000001, +9779800000002 (one per line or comma-separated)"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="sms-dev">Target Device</Label>
                      <select
                        id="sms-dev"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={targetDeviceId}
                        onChange={(e) => setTargetDeviceId(e.target.value)}
                      >
                        <option value="AUTO">Any Online Device (Auto Load Balance)</option>
                        {devices.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} ({d.online ? "Online" : "Offline"})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="sms-sim">SIM Slot</Label>
                      <select
                        id="sms-sim"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={simSlot}
                        onChange={(e) => setSimSlot(e.target.value)}
                      >
                        <option value="DEFAULT">Phone Default SIM</option>
                        <option value="1">SIM Slot 1</option>
                        <option value="2">SIM Slot 2</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="sms-body">Message</Label>
                      <span className="text-xs text-muted-foreground">
                        {messageBody.length} chars · {smsSegments} segment(s)
                      </span>
                    </div>
                    <Textarea
                      id="sms-body"
                      rows={4}
                      value={messageBody}
                      onChange={(e) => setMessageBody(e.target.value)}
                      placeholder="Enter SMS content..."
                    />
                  </div>
                  <Button type="submit" disabled={sending} className="gap-2">
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    Queue SMS
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* MESSAGES TAB */}
          <TabsContent value="messages">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-primary" />
                      Message Queue & Delivery Logs
                    </CardTitle>
                    <CardDescription>Live status reported by Android handsets.</CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        className="pl-8 w-56"
                        placeholder="Search phone or text..."
                        value={msgSearch}
                        onChange={(e) => { setMsgSearch(e.target.value); setMsgPage(1) }}
                      />
                    </div>
                    <select
                      className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                      value={msgStatus}
                      onChange={(e) => { setMsgStatus(e.target.value); setMsgPage(1) }}
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="QUEUED">Queued</option>
                      <option value="PROCESSING">Processing</option>
                      <option value="SENT">Sent</option>
                      <option value="DELIVERED">Delivered</option>
                      <option value="FAILED">Failed</option>
                    </select>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b text-[11px] uppercase text-muted-foreground">
                        <th className="py-2.5 pr-3">Recipient</th>
                        <th className="px-3 py-2.5">Message</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Device / SIM</th>
                        <th className="px-3 py-2.5">Attempts</th>
                        <th className="pl-3 py-2.5 text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {messages.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-muted-foreground">
                            No messages found.
                          </td>
                        </tr>
                      ) : (
                        messages.map((m) => (
                          <tr key={m.id} className="hover:bg-muted/30">
                            <td className="py-2.5 pr-3 font-mono font-semibold">{m.to}</td>
                            <td className="px-3 py-2.5 max-w-md">
                              <div className="truncate">{m.body}</div>
                              {m.error && <div className="text-[11px] text-rose-500 mt-0.5">{m.error}</div>}
                            </td>
                            <td className="px-3 py-2.5">
                              <Badge variant="outline" className={STATUS_BADGE[m.status]}>
                                {m.status}
                              </Badge>
                            </td>
                            <td className="px-3 py-2.5">
                              {m.deviceName || "—"} {m.simSlot ? `(SIM ${m.simSlot})` : ""}
                            </td>
                            <td className="px-3 py-2.5 font-mono">{m.attempts}</td>
                            <td className="pl-3 py-2.5 text-right text-muted-foreground">
                              {new Date(m.deliveredAt || m.sentAt || m.createdAt).toLocaleString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                {totalPages > 1 && (
                  <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <span>Page {msgPage} of {totalPages} ({msgTotal} total)</span>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" disabled={msgPage <= 1} onClick={() => setMsgPage((p) => p - 1)}>
                        Previous
                      </Button>
                      <Button variant="outline" size="sm" disabled={msgPage >= totalPages} onClick={() => setMsgPage((p) => p + 1)}>
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* API KEYS TAB */}
          <TabsContent value="apikeys">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-primary" />
                  External REST API Keys
                </CardTitle>
                <CardDescription>
                  Use <code className="rounded bg-muted px-1 py-0.5">POST /api/sms-gateway/v1/send</code> with header <code className="rounded bg-muted px-1 py-0.5">Authorization: Bearer &lt;key&gt;</code>.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <form onSubmit={handleCreateApiKey} className="flex flex-wrap gap-2 max-w-md">
                  <Input
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="Key name (e.g., Billing Alerts)"
                  />
                  <Button type="submit" disabled={creatingKey}>
                    {creatingKey ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Key"}
                  </Button>
                </form>

                {createdKeySecret && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs space-y-1.5">
                    <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                      New API Key (copy now — shown once):
                    </div>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 break-all rounded bg-background px-2 py-1 font-mono">{createdKeySecret}</code>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          navigator.clipboard.writeText(createdKeySecret)
                          toast.success("API key copied")
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}

                <div className="divide-y rounded-lg border">
                  {apiKeys.length === 0 ? (
                    <div className="p-6 text-center text-xs text-muted-foreground">No API keys created yet.</div>
                  ) : (
                    apiKeys.map((k) => (
                      <div key={k.id} className="flex items-center justify-between p-3 text-xs">
                        <div>
                          <div className="font-semibold">{k.name}</div>
                          <div className="font-mono text-muted-foreground">
                            {k.prefix}_•••••••• · Created {new Date(k.createdAt).toLocaleDateString()}
                            {k.lastUsedAt ? ` · Last used ${new Date(k.lastUsedAt).toLocaleString()}` : ""}
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => revokeApiKey(k.id)}>
                          <Trash2 className="h-4 w-4 text-rose-500" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}
