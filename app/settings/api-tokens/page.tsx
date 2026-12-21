"use client"

import React, { useEffect, useState } from "react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { ApiTokenSettings } from "@/components/master-settings/api-token-settings"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { apiRequest, getDynamicBaseUrl } from "@/lib/api"
import { Copy, KeyRound, Plus, ShieldCheck, Trash2 } from "lucide-react"
import { toast } from "react-hot-toast"

type OAuthClientRow = {
  id: number
  client_id: string
  name: string
  description?: string | null
  redirect_uris: string[]
  scopes: string[]
  is_active: boolean
  created_at: string
}

export default function ApiTokensPage() {
  const [oauthClients, setOauthClients] = useState<OAuthClientRow[]>([])
  const [appName, setAppName] = useState("")
  const [appDesc, setAppDesc] = useState("")
  const [redirectUris, setRedirectUris] = useState("")
  const [creating, setCreating] = useState(false)
  const [createdSecret, setCreatedSecret] = useState<{ client_id: string; clientSecret: string; name: string } | null>(null)

  const apiBase = getDynamicBaseUrl().replace(/\/+$/, "")

  const loadOAuthClients = async () => {
    try {
      const res = await apiRequest<{ success: boolean; data: OAuthClientRow[] }>("/oauth/clients", { suppressToast: true })
      if (res?.success && Array.isArray(res.data)) setOauthClients(res.data)
    } catch {}
  }

  useEffect(() => {
    void loadOAuthClients()
  }, [])

  const handleCreateOAuthApp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!appName.trim() || !redirectUris.trim()) {
      toast.error("Application name and redirect URI are required")
      return
    }
    setCreating(true)
    try {
      const res = await apiRequest<{ success: boolean; data: OAuthClientRow & { clientSecret: string } }>("/oauth/clients", {
        method: "POST",
        body: JSON.stringify({ name: appName.trim(), description: appDesc.trim(), redirectUris }),
      })
      if (res?.data) {
        setCreatedSecret({ client_id: res.data.client_id, clientSecret: res.data.clientSecret, name: res.data.name })
        setAppName("")
        setAppDesc("")
        setRedirectUris("")
        await loadOAuthClients()
        toast.success("Kashtrix OAuth application created")
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to create OAuth application")
    } finally {
      setCreating(false)
    }
  }

  const handleDeleteOAuthApp = async (id: number) => {
    try {
      await apiRequest(`/oauth/clients/${id}`, { method: "DELETE" })
      setOauthClients((prev) => prev.filter((c) => c.id !== id))
      toast.success("OAuth application removed")
    } catch (err: any) {
      toast.error(err?.message || "Failed to remove OAuth application")
    }
  }

  return (
    <DashboardLayout>
      <div className="w-full px-4 py-6 space-y-6">
        <PageHeader
          title="API Tokens & Developer Documentation"
          description="Create scoped API access tokens, restrict IP access, manage Global Kashtrix OAuth 2.0 apps, and inspect interactive API endpoints"
        />
        <ApiTokenSettings />

        {/* Global Kashtrix OAuth 2.0 / OIDC Provider */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Kashtrix Global OAuth 2.0 / OpenID Connect (SSO)
            </CardTitle>
            <CardDescription>
              Connect any external or internal Kashtrix application using standard OAuth 2.0 Authorization Code + PKCE or Client Secret.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="rounded-lg border bg-muted/30 p-3 text-xs font-mono space-y-1">
              <div><strong>Discovery:</strong> {apiBase}/.well-known/openid-configuration</div>
              <div><strong>Authorize:</strong> {typeof window !== "undefined" ? window.location.origin : "http://localhost:3000"}/oauth/authorize</div>
              <div><strong>Token:</strong> {apiBase}/oauth/token</div>
              <div><strong>UserInfo:</strong> {apiBase}/oauth/userinfo</div>
            </div>

            {createdSecret && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 space-y-2 text-sm">
                <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                  OAuth Credentials for {createdSecret.name} (copy Client Secret now)
                </div>
                <div className="font-mono text-xs flex items-center gap-2">
                  <span>Client ID: {createdSecret.client_id}</span>
                  <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => { navigator.clipboard.writeText(createdSecret.client_id); toast.success("Copied") }}>
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
                <div className="font-mono text-xs flex items-center gap-2">
                  <span>Client Secret: {createdSecret.clientSecret}</span>
                  <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => { navigator.clipboard.writeText(createdSecret.clientSecret); toast.success("Copied") }}>
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            )}

            <form onSubmit={handleCreateOAuthApp} className="grid gap-3 md:grid-cols-3 items-end">
              <div className="space-y-1.5">
                <Label htmlFor="oauthAppName">Application Name *</Label>
                <Input id="oauthAppName" placeholder="e.g. Kashtrix Billing Portal" value={appName} onChange={(e) => setAppName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="oauthAppDesc">Description</Label>
                <Input id="oauthAppDesc" placeholder="Internal / partner app" value={appDesc} onChange={(e) => setAppDesc(e.target.value)} />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="oauthRedirects">Redirect URIs (comma or newline separated) *</Label>
                <Textarea id="oauthRedirects" rows={2} placeholder="https://app.example.com/auth/callback" value={redirectUris} onChange={(e) => setRedirectUris(e.target.value)} required />
              </div>
              <Button type="submit" disabled={creating}>
                <Plus className="mr-2 h-4 w-4" />
                {creating ? "Creating..." : "Register OAuth App"}
              </Button>
            </form>

            <div className="space-y-2">
              <div className="text-sm font-semibold">Registered OAuth Applications ({oauthClients.length})</div>
              {oauthClients.length === 0 ? (
                <div className="text-xs text-muted-foreground py-3">No OAuth applications registered yet.</div>
              ) : (
                <div className="grid gap-2 md:grid-cols-2">
                  {oauthClients.map((c) => (
                    <div key={c.id} className="rounded-lg border p-3 flex items-start justify-between gap-2 text-xs">
                      <div className="space-y-1 min-w-0">
                        <div className="font-semibold text-sm flex items-center gap-2">
                          <KeyRound className="h-3.5 w-3.5 text-primary" />
                          {c.name}
                          <Badge variant="outline" className="text-[10px]">Active</Badge>
                        </div>
                        <div className="font-mono text-muted-foreground truncate">Client ID: {c.client_id}</div>
                        <div className="text-muted-foreground truncate">
                          Redirects: {Array.isArray(c.redirect_uris) ? c.redirect_uris.join(", ") : ""}
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-500 shrink-0" onClick={() => void handleDeleteOAuthApp(c.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
