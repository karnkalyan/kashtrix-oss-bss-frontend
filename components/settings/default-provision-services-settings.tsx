"use client"

import { useEffect, useState } from "react"
import { apiRequest } from "@/lib/api"
import { CardContainer } from "@/components/ui/card-container"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Loader2, Save, ShieldCheck } from "lucide-react"
import { toast } from "react-hot-toast"

type ProvisionServiceKey = "RADIUS" | "NETTV" | "ACCOUNTING"

interface DefaultProvisionConfig {
  allowedServices: ProvisionServiceKey[]
  defaultSelectedServices: ProvisionServiceKey[]
}

const SERVICE_DEFS: { key: ProvisionServiceKey; label: string; description: string; matchCodes: string[] }[] = [
  {
    key: "RADIUS",
    label: "RADIUS Authentication",
    description: "Create PPPoE/Hotspot user credentials and assign plan group in FreeRADIUS",
    matchCodes: ["RADIUS"],
  },
  {
    key: "NETTV",
    label: "NETTV IPTV",
    description: "Register subscriber and provision STB/package in NETTV",
    matchCodes: ["NETTV"],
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

        if (servicesRes.status === "fulfilled") {
          const list = Array.isArray(servicesRes.value)
            ? servicesRes.value
            : Array.isArray(servicesRes.value?.data)
              ? servicesRes.value.data
              : []
          const activeCodes = new Set<string>()
          for (const item of list) {
            const isActive = item?.isActive !== false && item?.isDeleted !== true
            const code = String(item?.service?.code || item?.code || "").toUpperCase()
            if (isActive && code) activeCodes.add(code)
          }
          setEnabledIspCodes(activeCodes)
        }

        if (settingsRes.status === "fulfilled" && settingsRes.value?.defaultProvisionServices) {
          try {
            const parsed = JSON.parse(settingsRes.value.defaultProvisionServices)
            if (parsed && Array.isArray(parsed.allowedServices)) {
              setConfig({
                allowedServices: parsed.allowedServices,
                defaultSelectedServices: Array.isArray(parsed.defaultSelectedServices) ? parsed.defaultSelectedServices : [],
              })
            }
          } catch {}
        }
      } finally {
        if (alive) setLoading(false)
      }
    }
    load()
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
      return { allowedServices: allowed, defaultSelectedServices: defaultSelected }
    })
  }

  const toggleDefaultSelected = (key: ProvisionServiceKey, checked: boolean) => {
    setConfig((prev) => {
      const allowed = checked ? Array.from(new Set([...prev.allowedServices, key])) : prev.allowedServices
      const defaultSelected = checked
        ? Array.from(new Set([...prev.defaultSelectedServices, key]))
        : prev.defaultSelectedServices.filter((s) => s !== key)
      return { allowedServices: allowed, defaultSelectedServices: defaultSelected }
    })
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await apiRequest("/settings/batch", {
        method: "POST",
        body: JSON.stringify({
          settings: [{ key: "defaultProvisionServices", value: JSON.stringify(config) }],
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
            <div key={svc.key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border rounded-lg">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  <span className="font-medium">{svc.label}</span>
                  <Badge variant={isIspEnabled ? "default" : "secondary"}>
                    {isIspEnabled
                      ? (svc.key === "ACCOUNTING" ? `Service Enabled (${matchedEnabled.join(", ")})` : "Service Enabled")
                      : "Service Disabled"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{svc.description}</p>
              </div>
              <div className="flex items-center gap-6">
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
