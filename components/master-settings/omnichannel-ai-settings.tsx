"use client"

import { useEffect, useState } from "react"
import { Bot, CheckCircle2, Facebook, Instagram, Loader2, MessageSquare, Radio, RefreshCw, Save, Send, ShieldAlert, Trash2 } from "lucide-react"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { apiRequest, getDynamicBaseUrl } from "@/lib/api"
import toast from "react-hot-toast"

export function OmnichannelAiSettings() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [registering, setRegistering] = useState<"" | "viber" | "telegram" | "fb">("")
  const [sessions, setSessions] = useState<any[]>([])
  const [manualFbToken, setManualFbToken] = useState("")
  const [simChannel, setSimChannel] = useState("WHATSAPP")
  const [simPhone, setSimPhone] = useState("")
  const [simText, setSimText] = useState("")
  const [simReply, setSimReply] = useState("")
  const [simulating, setSimulating] = useState(false)

  const [config, setConfig] = useState<any>({
    autoSupportEnabled: true,
    brandName: "Kashtrix AI",
    sessionTimeoutMinutes: 5,
    defaultLanguage: "en",
    languageMode: "auto",
    viber: { enabled: false, botToken: "", botName: "Kashtrix AI Support", webhookUrl: "" },
    telegram: { enabled: false, botToken: "", botUsername: "", webhookUrl: "", pollingEnabled: false },
    facebook: { enabled: false, appId: "", appSecret: "", verifyToken: "kashtrix_meta_verify", pageId: "", pageName: "", pageAccessToken: "", connectedAt: null },
    instagram: { enabled: false, igAccountId: "", igUsername: "", pageId: "" },
    portal: { enabled: true, aiFirst: true }
  })

  const backendBase = typeof window !== "undefined" ? getDynamicBaseUrl().replace(/\/+$/, "") : ""

  const loadData = async () => {
    try {
      setLoading(true)
      const [cfgRes, sessRes] = await Promise.all([
        apiRequest<{ success: boolean; data: any }>("/omnichannel/settings", { suppressToast: true }),
        apiRequest<{ success: boolean; data: any[] }>("/omnichannel/sessions", { suppressToast: true }).catch(() => ({ success: true, data: [] }))
      ])
      if (cfgRes?.data) setConfig(cfgRes.data)
      if (Array.isArray(sessRes?.data)) setSessions(sessRes.data)
    } catch (err: any) {
      toast.error(err?.message || "Failed to load omnichannel settings")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "kashtrix-fb-oauth") {
        if (event.data.success) {
          toast.success(`Connected Facebook Page: ${event.data.selectedPage?.name || "Success"}`)
          loadData()
        } else {
          toast.error(event.data.error || "Facebook Login failed")
        }
      }
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [])

  const saveAll = async () => {
    try {
      setSaving(true)
      const res = await apiRequest<{ success: boolean; data: any }>("/omnichannel/settings", {
        method: "POST",
        body: JSON.stringify(config)
      })
      if (res?.data) setConfig(res.data)
      toast.success("Kashtrix AI Omnichannel settings saved")
    } catch (err: any) {
      toast.error(err?.message || "Failed to save omnichannel settings")
    } finally {
      setSaving(false)
    }
  }

  const registerWebhook = async (channel: "viber" | "telegram") => {
    try {
      setRegistering(channel)
      await apiRequest("/omnichannel/settings", { method: "POST", body: JSON.stringify(config), suppressToast: true })
      const res = await apiRequest<any>(`/omnichannel/${channel}/set-webhook`, {
        method: "POST",
        body: JSON.stringify({ baseUrl: backendBase })
      })
      toast.success(`${channel.toUpperCase()} webhook registered: ${res?.webhookUrl || ""}`)
      await loadData()
    } catch (err: any) {
      toast.error(err?.message || `Failed to register ${channel} webhook`)
    } finally {
      setRegistering("")
    }
  }

  const startFacebookLogin = async () => {
    try {
      setRegistering("fb")
      await apiRequest("/omnichannel/settings", { method: "POST", body: JSON.stringify(config), suppressToast: true })
      const clientOrigin = typeof window !== "undefined" ? window.location.origin : ""
      const res = await apiRequest<{ success: boolean; url: string }>(`/omnichannel/facebook/oauth-url?baseUrl=${encodeURIComponent(backendBase)}&clientOrigin=${encodeURIComponent(clientOrigin)}`)
      if (res?.url) {
        const popup = window.open(res.url, "kashtrix-fb-oauth", "width=620,height=720,scrollbars=yes")
        const pollClosed = window.setInterval(() => {
          if (!popup || popup.closed) {
            window.clearInterval(pollClosed)
            loadData()
          }
        }, 700)
      }
    } catch (err: any) {
      toast.error(err?.message || "Could not launch Login with Facebook")
    } finally {
      setRegistering("")
    }
  }

  const connectWithManualToken = async () => {
    if (!manualFbToken.trim()) return
    try {
      setRegistering("fb")
      await apiRequest("/omnichannel/settings", { method: "POST", body: JSON.stringify(config), suppressToast: true })
      const res = await apiRequest<any>("/omnichannel/facebook/exchange-token", {
        method: "POST",
        body: JSON.stringify({ userAccessToken: manualFbToken.trim() })
      })
      toast.success(`Connected Page: ${res?.data?.selectedPage?.name || "Success"}`)
      setManualFbToken("")
      await loadData()
    } catch (err: any) {
      toast.error(err?.message || "Failed to connect Page/Instagram token")
    } finally {
      setRegistering("")
    }
  }

  const resetSession = async (channel: string, senderKey: string) => {
    await apiRequest("/omnichannel/sessions/reset", {
      method: "POST",
      body: JSON.stringify({ channel, senderKey }),
      suppressToast: true
    })
    toast.success("Session disconnected")
    await loadData()
  }

  const runSimulator = async () => {
    if (!simText.trim()) return
    try {
      setSimulating(true)
      const res = await apiRequest<any>("/omnichannel/test-inbound", {
        method: "POST",
        body: JSON.stringify({
          channel: simChannel,
          senderKey: simPhone || "9800000001",
          phone: simPhone || "9800000001",
          text: simText
        })
      })
      setSimReply(res?.data?.reply || "No reply generated")
      await loadData()
    } catch (err: any) {
      toast.error(err?.message || "Simulation failed")
    } finally {
      setSimulating(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <CardContainer
        title="Kashtrix AI Omnichannel Auto-Support Engine"
        description="Unified 5-minute stateful auto-response across WhatsApp, Viber, Telegram, Facebook Page, Instagram DM & Customer Portal"
        gradientColor="#6366f1"
        action={
          <Button onClick={saveAll} disabled={saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save All Connectors
          </Button>
        }
      >
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          <div className="flex items-center justify-between rounded-xl border p-3">
            <div>
              <p className="text-sm font-semibold">Auto-Support Enabled</p>
              <p className="text-xs text-muted-foreground">Reply via Kashtrix AI on all enabled platforms</p>
            </div>
            <Switch
              checked={Boolean(config.autoSupportEnabled)}
              onCheckedChange={checked => setConfig((prev: any) => ({ ...prev, autoSupportEnabled: checked }))}
            />
          </div>
          <div className="space-y-1.5 rounded-xl border p-3">
            <Label className="text-xs">AI Support Center Name</Label>
            <Input
              value={config.brandName || "Kashtrix AI"}
              onChange={e => setConfig((prev: any) => ({ ...prev, brandName: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5 rounded-xl border p-3">
            <Label className="text-xs">Idle Session Timeout (Min)</Label>
            <Input
              type="number"
              min={1}
              max={60}
              value={config.sessionTimeoutMinutes || 5}
              onChange={e => setConfig((prev: any) => ({ ...prev, sessionTimeoutMinutes: Number(e.target.value) || 5 }))}
            />
          </div>
          <div className="space-y-1.5 rounded-xl border p-3">
            <Label className="text-xs">Default Response Language</Label>
            <Select
              value={config.defaultLanguage || "en"}
              onValueChange={val => setConfig((prev: any) => ({ ...prev, defaultLanguage: val }))}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English (Default)</SelectItem>
                <SelectItem value="ne">Nepali</SelectItem>
                <SelectItem value="mai">Maithili</SelectItem>
                <SelectItem value="bho">Bhojpuri</SelectItem>
                <SelectItem value="hi">Hindi</SelectItem>
                <SelectItem value="es">Spanish</SelectItem>
                <SelectItem value="fr">French</SelectItem>
                <SelectItem value="de">German</SelectItem>
                <SelectItem value="ar">Arabic</SelectItem>
                <SelectItem value="bn">Bengali</SelectItem>
                <SelectItem value="ur">Urdu</SelectItem>
                <SelectItem value="zh">Chinese</SelectItem>
                <SelectItem value="ja">Japanese</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 rounded-xl border p-3">
            <Label className="text-xs">Language Detection Mode</Label>
            <Select
              value={config.languageMode || "auto"}
              onValueChange={val => setConfig((prev: any) => ({ ...prev, languageMode: val }))}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto-detect user language (fallback: Default)</SelectItem>
                <SelectItem value="fixed">Always use Default Language</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardContainer>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Viber Connector */}
        <CardContainer
          title="Viber Bot Integration"
          description="Receive Viber customer chats & auto-respond with NLU, troubleshoot, NetTV, billing & ticket escalation"
          gradientColor="#7c3aed"
          action={
            <Switch
              checked={Boolean(config.viber?.enabled)}
              onCheckedChange={checked => setConfig((prev: any) => ({ ...prev, viber: { ...prev.viber, enabled: checked } }))}
            />
          }
        >
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Viber Bot Token</Label>
              <Input
                type="password"
                value={config.viber?.botToken || ""}
                onChange={e => setConfig((prev: any) => ({ ...prev, viber: { ...prev.viber, botToken: e.target.value } }))}
                placeholder="Viber X-Viber-Auth-Token"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Bot Display Name</Label>
              <Input
                value={config.viber?.botName || "Kashtrix AI Support"}
                onChange={e => setConfig((prev: any) => ({ ...prev, viber: { ...prev.viber, botName: e.target.value } }))}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Webhook Callback URL</Label>
              <Input
                readOnly
                value={config.viber?.webhookUrl || `${backendBase}/omnichannel/webhook/viber/1`}
                className="font-mono text-xs bg-muted/40"
              />
            </div>
            <Button variant="outline" size="sm" onClick={() => registerWebhook("viber")} disabled={registering === "viber"} className="gap-2">
              {registering === "viber" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Radio className="h-3.5 w-3.5" />}
              Register Viber Webhook
            </Button>
          </div>
        </CardContainer>

        {/* Telegram Connector */}
        <CardContainer
          title="Telegram Bot Integration"
          description="Connect @BotFather token for webhook or built-in localhost polling"
          gradientColor="#0284c7"
          action={
            <Switch
              checked={Boolean(config.telegram?.enabled)}
              onCheckedChange={checked => setConfig((prev: any) => ({ ...prev, telegram: { ...prev.telegram, enabled: checked } }))}
            />
          }
        >
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Telegram Bot Token</Label>
              <Input
                type="password"
                value={config.telegram?.botToken || ""}
                onChange={e => setConfig((prev: any) => ({ ...prev, telegram: { ...prev.telegram, botToken: e.target.value } }))}
                placeholder="123456:ABC-DEF..."
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-2.5">
              <div>
                <p className="text-xs font-medium">Enable Localhost Long-Polling</p>
                <p className="text-[11px] text-muted-foreground">Useful when public HTTPS webhook isn&apos;t exposed</p>
              </div>
              <Switch
                checked={Boolean(config.telegram?.pollingEnabled)}
                onCheckedChange={checked => setConfig((prev: any) => ({ ...prev, telegram: { ...prev.telegram, pollingEnabled: checked } }))}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Webhook URL</Label>
              <Input
                readOnly
                value={config.telegram?.webhookUrl || `${backendBase}/omnichannel/webhook/telegram/1`}
                className="font-mono text-xs bg-muted/40"
              />
            </div>
            <Button variant="outline" size="sm" onClick={() => registerWebhook("telegram")} disabled={registering === "telegram"} className="gap-2">
              {registering === "telegram" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Radio className="h-3.5 w-3.5" />}
              Set Telegram Webhook
            </Button>
          </div>
        </CardContainer>
      </div>

      {/* Facebook Page & Instagram OAuth Connector */}
      <CardContainer
        title="Facebook Page & Instagram DM Integration (Login with Facebook)"
        description="Connect your Facebook Page and linked Instagram Business account via OAuth so Kashtrix AI auto-replies to Messenger & Instagram DMs"
        gradientColor="#2563eb"
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-xs font-medium">
                <Switch
                  checked={Boolean(config.facebook?.enabled)}
                  onCheckedChange={checked => setConfig((prev: any) => ({ ...prev, facebook: { ...prev.facebook, enabled: checked } }))}
                />
                <Facebook className="h-4 w-4 text-blue-600" /> Facebook Messenger Enabled
              </label>
              <label className="flex items-center gap-2 text-xs font-medium">
                <Switch
                  checked={Boolean(config.instagram?.enabled)}
                  onCheckedChange={checked => setConfig((prev: any) => ({ ...prev, instagram: { ...prev.instagram, enabled: checked } }))}
                />
                <Instagram className="h-4 w-4 text-pink-600" /> Instagram DM Enabled
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Meta / Facebook App ID</Label>
                <Input
                  value={config.facebook?.appId || ""}
                  onChange={e => setConfig((prev: any) => ({ ...prev, facebook: { ...prev.facebook, appId: e.target.value } }))}
                  placeholder="App ID"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Meta App Secret</Label>
                <Input
                  type="password"
                  value={config.facebook?.appSecret || ""}
                  onChange={e => setConfig((prev: any) => ({ ...prev, facebook: { ...prev.facebook, appSecret: e.target.value } }))}
                  placeholder="App Secret"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Facebook Login Config ID (Optional)</Label>
                <Input
                  value={config.facebook?.loginConfigId || ""}
                  onChange={e => setConfig((prev: any) => ({ ...prev, facebook: { ...prev.facebook, loginConfigId: e.target.value } }))}
                  placeholder="For Facebook Login for Business"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">WhatsApp Login Config ID (Optional)</Label>
                <Input
                  value={config.facebook?.whatsappConfigId || ""}
                  onChange={e => setConfig((prev: any) => ({ ...prev, facebook: { ...prev.facebook, whatsappConfigId: e.target.value } }))}
                  placeholder="For Embedded Signup"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <Switch
                checked={Boolean(config.facebook?.includeInstagramScope)}
                onCheckedChange={checked => setConfig((prev: any) => ({ ...prev, facebook: { ...prev.facebook, includeInstagramScope: checked } }))}
              />
              Request `instagram_manage_messages` scope (enable only if Instagram Messaging is added in Meta App)
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Verify Token</Label>
                <Input
                  value={config.facebook?.verifyToken || "kashtrix_meta_verify"}
                  onChange={e => setConfig((prev: any) => ({ ...prev, facebook: { ...prev.facebook, verifyToken: e.target.value } }))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Meta Webhook Callback URL</Label>
                <Input
                  readOnly
                  value={`${backendBase}/omnichannel/webhook/meta`}
                  className="font-mono text-xs bg-muted/40"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button onClick={startFacebookLogin} disabled={registering === "fb"} className="gap-2 bg-[#1877F2] hover:bg-[#166fe5] text-white">
                {registering === "fb" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Facebook className="h-4 w-4" />}
                Login with Facebook (Page & Instagram)
              </Button>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Connected Meta Assets</div>
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2"><Facebook className="h-4 w-4 text-blue-600" /> Facebook Page</span>
                {config.facebook?.pageId ? (
                  <Badge variant="success" className="gap-1"><CheckCircle2 className="h-3 w-3" /> {config.facebook.pageName || config.facebook.pageId}</Badge>
                ) : (
                  <Badge variant="secondary">Not Connected</Badge>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2"><Instagram className="h-4 w-4 text-pink-600" /> Instagram Business</span>
                {config.instagram?.igAccountId ? (
                  <Badge variant="success" className="gap-1"><CheckCircle2 className="h-3 w-3" /> @{config.instagram.igUsername || config.instagram.igAccountId}</Badge>
                ) : (
                  <Badge variant="secondary">Not Linked</Badge>
                )}
              </div>
            </div>
            <div className="border-t pt-3 space-y-2">
              <Label className="text-xs">Or Connect Directly with Facebook User Token</Label>
              <div className="flex gap-2">
                <Input
                  type="password"
                  value={manualFbToken}
                  onChange={e => setManualFbToken(e.target.value)}
                  placeholder="Paste Graph User Access Token..."
                />
                <Button variant="outline" size="sm" onClick={connectWithManualToken} disabled={!manualFbToken.trim() || registering === "fb"}>
                  Connect
                </Button>
              </div>
            </div>
          </div>
        </div>
      </CardContainer>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Live 5-Min Sessions */}
        <CardContainer
          title="Live 5-Minute Omnichannel Sessions"
          description="Idle chats automatically disconnect and clear memory after 5 minutes"
          action={
            <Button variant="ghost" size="sm" onClick={loadData} className="gap-1">
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
          }
        >
          {sessions.length === 0 ? (
            <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
              No active omnichannel chat sessions right now.
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {sessions.map(sess => (
                <div key={sess.sessionKey} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 font-semibold">
                      <Badge variant="outline">{sess.channel}</Badge>
                      <span>{sess.senderName || sess.senderKey}</span>
                      {sess.angry && <Badge variant="destructive" className="gap-1"><ShieldAlert className="h-3 w-3" /> Angry / Priority</Badge>}
                    </div>
                    <div className="text-muted-foreground">
                      Username: <span className="font-medium text-foreground">{sess.selectedUsername || "Pending/Guest"}</span> · Expires in {sess.expiresInSeconds}s
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => resetSession(sess.channel, sess.senderKey)} title="Disconnect session">
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContainer>

        {/* Simulator */}
        <CardContainer title="Test Kashtrix AI Auto-Support" description="Test NLU, multi-username detection, anger cool-down & ticket escalation across channels">
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <Select value={simChannel} onValueChange={setSimChannel}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="WHATSAPP">WhatsApp</SelectItem>
                  <SelectItem value="VIBER">Viber</SelectItem>
                  <SelectItem value="TELEGRAM">Telegram</SelectItem>
                  <SelectItem value="MESSENGER">Facebook Messenger</SelectItem>
                  <SelectItem value="INSTAGRAM">Instagram DM</SelectItem>
                  <SelectItem value="PORTAL">Customer Portal</SelectItem>
                </SelectContent>
              </Select>
              <Input
                className="col-span-2"
                value={simPhone}
                onChange={e => setSimPhone(e.target.value)}
                placeholder="Customer phone / sender ID (e.g. 98...)"
              />
            </div>
            <div className="flex gap-2">
              <Input
                value={simText}
                onChange={e => setSimText(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") runSimulator() }}
                placeholder="e.g. Hi, mera internet bilkul nahi chal raha gussa aa raha hai!"
              />
              <Button onClick={runSimulator} disabled={simulating || !simText.trim()} className="gap-1">
                {simulating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Test
              </Button>
            </div>
            {simReply && (
              <div className="rounded-xl border bg-muted/30 p-3 text-xs whitespace-pre-wrap leading-relaxed">
                <div className="mb-1 flex items-center gap-1.5 font-semibold text-primary">
                  <Bot className="h-3.5 w-3.5" /> Kashtrix AI Reply
                </div>
                {simReply}
              </div>
            )}
          </div>
        </CardContainer>
      </div>
    </div>
  )
}
