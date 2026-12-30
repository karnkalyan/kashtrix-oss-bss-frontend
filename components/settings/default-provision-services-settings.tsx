"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { apiRequest } from "@/lib/api"
import { CardContainer } from "@/components/ui/card-container"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, Save, ShieldCheck, Tv } from "lucide-react"
import { toast } from "react-hot-toast"

// Keep "NETTV" internal key for full backward compatibility with customer provisioning APIs
type ProvisionServiceKey = "RADIUS" | "NETTV" | "ACCOUNTING"

interface DefaultProvisionConfig {
  allowedServices: ProvisionServiceKey[]
  defaultSelectedServices: ProvisionServiceKey[]
  defaultIptvProvider?: string
}

const IPTV_CODES = ["NETTV", "IPTV", "STALKER", "MINISTRA", "XTREAM", "FLUSSONIC", "OTT"]

const SERVICE_DEFS: { key: ProvisionServiceKey; label: string; description: string; matchCodes: string[] }[] = [
  {
    key: "RADIUS",
    label: "RADIUS Authentication",
    description: "Create PPPoE/Hotspot user credentials and assign plan group in FreeRADIUS",
    matchCodes: ["RADIUS"],
  },
  {
    key: "NETTV",
    label: "IPTV Provisioning",
    description: "Register subscriber and provision STB/package with the configured default IPTV provider (e.g. NetTV or any future IPTV platform)",
    matchCodes: IPTV_CODES,
  },
  {
    key: "ACCOUNTING",
    label: "Accounting Billing (Tshul / Nepurix / Khata)",
    description: "Sync customer ledger and invoices with configured accounting service (Tshul, Nepurix, or Khata)",
    matchCodes: ["TSHUL", "NEPURIX", "KHATA", "ACCOUNTING"],
  },
]

export function DefaultProvisionServicesSettings() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [enabledIspCodes, setEnabledIspCodes] = useState<Set<string>>(new Set())
  const [enabledIptvProviders, setEnabledIptvProviders] = useState<Array<{ code: string; name: string }>>([])
  const [defaultIptvProvider, setDefaultIptvProvider] = useState<string>("NETTV")
  const [config, setConfig] = useState<DefaultProvisionConfig>({
    allowedServices: ["RADIUS", "NETTV", "ACCOUNTING"],
    defaultSelectedServices: ["RADIUS"],
  })

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const [settingsRes, servicesRes] = await Promise.allSettled([
          apiRequest<any>("/settings"),
          apiRequest<any>("/services/isp"),
        ])

        if (!alive) return

        const activeIptvs: Array<{ code: string; name: string }> = []
        if (servicesRes.status === "fulfilled") {
          const list = Array.isArray(servicesRes.value)
            ? servicesRes.value
            : Array.isArray(servicesRes.value?.data)
              ? servicesRes.value.data
              : []
          const activeCodes = new Set<string>()
          for (const item of list) {
            const isActive = item?.isActive !== false && item?.isEnabled !== false && item?.isDeleted !== true
            const code = String(item?.service?.code || item?.code || "").toUpperCase()
            const category = String(item?.service?.category || item?.category || "").toUpperCase()
            const name = String(item?.service?.name || item?.name || code)
            if (isActive && code) {
              activeCodes.add(code)
              if (category === "IPTV" || IPTV_CODES.includes(code)) {
                activeIptvs.push({ code, name })
              }
            }
          }
          setEnabledIspCodes(activeCodes)
          setEnabledIptvProviders(activeIptvs)
        }

        if (settingsRes.status === "fulfilled") {
          if (settingsRes.value?.defaultIptvProvider) {
            setDefaultIptvProvider(String(settingsRes.value.defaultIptvProvider).toUpperCase())
          } else if (activeIptvs.length > 0) {
            setDefaultIptvProvider(activeIptvs[0].code)
          }

          if (settingsRes.value?.defaultProvisionServices) {
            try {
              const parsed = JSON.parse(settingsRes.value.defaultProvisionServices)
              if (parsed && Array.isArray(parsed.allowedServices)) {
                setConfig({
                  allowedServices: parsed.allowedServices,
                  defaultSelectedServices: Array.isArray(parsed.defaultSelectedServices) ? parsed.defaultSelectedServices : [],
                  defaultIptvProvider: parsed.defaultIptvProvider,
                })
                if (parsed.defaultIptvProvider) {
                  setDefaultIptvProvider(String(parsed.defaultIptvProvider).toUpperCase())
                }
              }
            } catch {}
          }
        }
      } finally {
        if (alive) setLoading(false)
      }
    }
    void load()
    return () => { alive = false }
  }, [])

  const toggleAllowed = (key: ProvisionServiceKey, checked: boolean) => {
    setConfig((prev) => {
      const allowed = checked
        ? Array.from(new Set([...prev.allowedServices, key]))
        : prev.allowedServices.filter((s) => s !== key)
      const defaultSelected = checked
        ? prev.defaultSelectedServices
        : prev.defaultSelectedServices.filter((s) => s !== key)
      return { ...prev, allowedServices: allowed, defaultSelectedServices: defaultSelected }
    })
  }

  const toggleDefaultSelected = (key: ProvisionServiceKey, checked: boolean) => {
    setConfig((prev) => {
      const allowed = checked ? Array.from(new Set([...prev.allowedServices, key])) : prev.allowedServices
      const defaultSelected = checked
        ? Array.from(new Set([...prev.defaultSelectedServices, key]))
        : prev.defaultSelectedServices.filter((s) => s !== key)
      return { ...prev, allowedServices: allowed, defaultSelectedServices: defaultSelected }
    })
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const payloadConfig: DefaultProvisionConfig = {
        ...config,
        defaultIptvProvider,
      }
      await apiRequest("/settings/batch", {
        method: "POST",
        body: JSON.stringify({
          settings: [
            { key: "defaultProvisionServices", value: JSON.stringify(payloadConfig) },
            { key: "defaultIptvProvider", value: defaultIptvProvider },
          ],
        }),
      })
      toast.success("Default provision services updated")
    } catch (err: any) {
      toast.error(err?.message || "Failed to save default provision services")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <CardContainer
      title="Default Provision Services"
      description="Control which enabled services are allowed and auto-selected when provisioning new customers"
      gradientColor="#10b981"
    >
      <div className="space-y-4">
        {SERVICE_DEFS.map((svc) => {
          const matchedEnabled = svc.matchCodes.filter((c) => enabledIspCodes.has(c))
          const isIspEnabled = matchedEnabled.length > 0
          const isAllowed = config.allowedServices.includes(svc.key)
          const isDefault = config.defaultSelectedServices.includes(svc.key)

          return (
            <div key={svc.key} className="flex flex-col gap-4 p-4 border rounded-lg">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {svc.key === "NETTV" ? (
                      <Tv className="h-4 w-4 text-primary" />
                    ) : (
                      <ShieldCheck className="h-4 w-4 text-primary" />
                    )}
                    <span className="font-medium">{svc.label}</span>
                    <Badge variant={isIspEnabled ? "default" : "secondary"}>
                      {isIspEnabled
                        ? (svc.key === "ACCOUNTING" || svc.key === "NETTV"
                            ? `Service Enabled (${matchedEnabled.join(", ")})`
                            : "Service Enabled")
                        : "Service Disabled"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{svc.description}</p>
                </div>
                <div className="flex items-center gap-6 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Allow Provision</span>
                    <Switch checked={isAllowed} onCheckedChange={(c) => toggleAllowed(svc.key, c)} />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Default Checked</span>
                    <Switch
                      checked={isDefault}
                      disabled={!isAllowed || !isIspEnabled}
                      onCheckedChange={(c) => toggleDefaultSelected(svc.key, c)}
                    />
                  </div>
                </div>
              </div>

              {/* Default IPTV Provider Selection */}
              {svc.key === "NETTV" && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border/60 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="font-medium text-muted-foreground">Default IPTV Provider:</span>
                    {enabledIptvProviders.length > 0 ? (
                      <Select value={defaultIptvProvider} onValueChange={setDefaultIptvProvider}>
                        <SelectTrigger className="h-8 w-52 text-xs">
                          <SelectValue placeholder="Select IPTV provider" />
                        </SelectTrigger>
                        <SelectContent>
                          {enabledIptvProviders.map((p) => (
                            <SelectItem key={p.code} value={p.code}>
                              {p.name} ({p.code})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="text-muted-foreground">No IPTV provider enabled yet</span>
                    )}
                  </div>
                  <Link href="/services" className="text-primary hover:underline font-medium">
                    Configure IPTV Services →
                  </Link>
                </div>
              )}
            </div>
          )
        })}

        <div className="flex justify-end pt-2">
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Default Provision Services
          </Button>
        </div>
      </div>
    </CardContainer>
  )
}
