"use client"

import React, { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { apiRequest } from "@/lib/api"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { NettvDashboard } from "@/components/nettv/nettv-dashboard"
import { toast } from "react-hot-toast"
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Settings,
  Star,
  Tv,
} from "lucide-react"

interface IptvProviderItem {
  id: number | string
  code: string
  name: string
  category: string
  baseUrl?: string | null
  apiVersion?: string | null
  isActive: boolean
  isEnabled: boolean
  updatedAt?: string | null
}

const IPTV_KNOWN_CODES = new Set(["NETTV", "IPTV", "STALKER", "MINISTRA", "XTREAM", "FLUSSONIC", "OTT"])

export function IptvDashboard() {
  const [loading, setLoading] = useState(true)
  const [providers, setProviders] = useState<IptvProviderItem[]>([])
  const [defaultProvider, setDefaultProvider] = useState<string>("NETTV")
  const [activeCode, setActiveCode] = useState<string>("NETTV")
  const [savingDefault, setSavingDefault] = useState<string | null>(null)

  const loadProviders = useCallback(async () => {
    setLoading(true)
    try {
      const [servicesRes, settingsRes] = await Promise.allSettled([
        apiRequest<any>("/services/isp", { suppressToast: true }),
        apiRequest<any>("/settings", { suppressToast: true }),
      ])

      const list: any[] =
        servicesRes.status === "fulfilled"
          ? Array.isArray(servicesRes.value)
            ? servicesRes.value
            : Array.isArray(servicesRes.value?.data)
              ? servicesRes.value.data
              : []
          : []

      const iptvs: IptvProviderItem[] = list
        .filter((item) => {
          if (item?.isDeleted) return false
          const code = String(item?.service?.code || item?.code || "").toUpperCase()
          const cat = String(item?.service?.category || item?.category || "").toUpperCase()
          const name = String(item?.service?.name || item?.name || "").toUpperCase()
          return cat === "IPTV" || IPTV_KNOWN_CODES.has(code) || name.includes("IPTV") || name.includes("NETTV")
        })
        .map((item) => {
          const code = String(item?.service?.code || item?.code || "IPTV").toUpperCase()
          return {
            id: item.id,
            code,
            name: String(item?.service?.name || item?.name || code),
            category: String(item?.service?.category || item?.category || "IPTV"),
            baseUrl: item.baseUrl || null,
            apiVersion: item.apiVersion || null,
            isActive: item.isActive !== false,
            isEnabled: item.isEnabled !== false,
            updatedAt: item.updatedAt || null,
          }
        })

      setProviders(iptvs)

      const savedDef =
        settingsRes.status === "fulfilled" && settingsRes.value?.defaultIptvProvider
          ? String(settingsRes.value.defaultIptvProvider).toUpperCase()
          : null

      const enabledFirst = iptvs.find((p) => p.isActive && p.isEnabled) || iptvs[0]
      const chosenDef = savedDef || enabledFirst?.code || "NETTV"
      setDefaultProvider(chosenDef)
      setActiveCode((prev) => (iptvs.some((p) => p.code === prev) ? prev : chosenDef))
    } catch (err: any) {
      toast.error(err?.message || "Failed to load IPTV services")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadProviders()
  }, [loadProviders])

  const handleSetDefault = async (code: string) => {
    setSavingDefault(code)
    try {
      await apiRequest("/settings/batch", {
        method: "POST",
        body: JSON.stringify({
          settings: [{ key: "defaultIptvProvider", value: code }],
        }),
      })
      setDefaultProvider(code)
      toast.success(`${code} set as default IPTV provider`)
    } catch (err: any) {
      toast.error(err?.message || "Failed to update default IPTV provider")
    } finally {
      setSavingDefault(null)
    }
  }

  const enabledProviders = providers.filter((p) => p.isActive && p.isEnabled)

  return (
    <div className="space-y-6">
      {/* Connected IPTV Providers Overview */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader className="pb-3 flex flex-wrap flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Tv className="h-4 w-4 text-primary" />
              Enabled IPTV Services ({enabledProviders.length})
            </CardTitle>
            <CardDescription className="text-xs">
              Manage all active IPTV / OTT platforms from one unified workspace. Set your default provisioning provider or connect additional IPTV platforms.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void loadProviders()} disabled={loading}>
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/services">
                <Settings className="mr-1.5 h-3.5 w-3.5" /> Configure Services
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/services/add">
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Add IPTV Provider
              </Link>
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading IPTV providers…
            </div>
          ) : providers.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center space-y-3">
              <Tv className="h-8 w-8 text-muted-foreground mx-auto" />
              <div className="text-sm font-semibold">No IPTV Providers Enabled</div>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Enable NetTV or register another IPTV platform in Services Settings to start managing subscribers, STBs, and packages here.
              </p>
              <Button asChild size="sm">
                <Link href="/services">Go to Service Catalog</Link>
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {providers.map((p) => {
                const isDef = defaultProvider === p.code
                const isSelected = activeCode === p.code
                const isLive = p.isActive && p.isEnabled
                return (
                  <div
                    key={String(p.id)}
                    onClick={() => setActiveCode(p.code)}
                    className={`cursor-pointer rounded-xl border p-4 transition-all space-y-3 ${
                      isSelected
                        ? "border-primary bg-primary/[0.04] shadow-sm"
                        : "hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm truncate">{p.name}</span>
                          <Badge variant="outline" className="font-mono text-[10px]">
                            {p.code}
                          </Badge>
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground truncate mt-0.5">
                          {p.baseUrl || "API endpoint configured in Services"}
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          isLive
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 text-[10px]"
                            : "border-slate-400/30 bg-slate-500/10 text-slate-500 text-[10px]"
                        }
                      >
                        {isLive ? "Enabled" : "Disabled"}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                      {isDef ? (
                        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 gap-1 text-[10px]">
                          <Star className="h-3 w-3 fill-current" /> Default Provider
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-[11px]"
                          disabled={!isLive || savingDefault === p.code}
                          onClick={(e) => {
                            e.stopPropagation()
                            void handleSetDefault(p.code)
                          }}
                        >
                          {savingDefault === p.code ? (
                            <Loader2 className="h-3 w-3 animate-spin mr-1" />
                          ) : (
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                          )}
                          Set as Default
                        </Button>
                      )}
                      <Link
                        href="/services/settings"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                      >
                        Configure <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Active Provider Operations Workspace */}
      {providers.length > 0 && (
        <Tabs value={activeCode} onValueChange={setActiveCode} className="space-y-4">
          <TabsList className="flex-wrap h-auto">
            {providers.map((p) => (
              <TabsTrigger key={p.code} value={p.code} className="gap-1.5">
                <Tv className="h-3.5 w-3.5" />
                {p.name}
                {defaultProvider === p.code && (
                  <Badge variant="secondary" className="ml-1 text-[9px] px-1 py-0">
                    Default
                  </Badge>
                )}
              </TabsTrigger>
            ))}
          </TabsList>

          {providers.map((p) => (
            <TabsContent key={p.code} value={p.code}>
              {p.code === "NETTV" ? (
                <NettvDashboard />
              ) : (
                <Card className="rounded-2xl">
                  <CardHeader>
                    <CardTitle className="text-base">{p.name} ({p.code})</CardTitle>
                    <CardDescription>
                      Connected IPTV provider endpoint: <span className="font-mono">{p.baseUrl || "Not configured"}</span>
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs text-muted-foreground">
                    <p>
                      This IPTV provider is registered and {p.isActive && p.isEnabled ? "active" : "disabled"}. Configure credentials, API endpoints, and package mappings from Service Settings.
                    </p>
                    <Button asChild size="sm" variant="outline">
                      <Link href="/services/settings">Open Provider Configuration</Link>
                    </Button>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  )
}
