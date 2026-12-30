"use client"
import { useState, useEffect } from "react"
import { SystemSettings } from "./system-settings"
import { MailSettings } from "./mail-settings"
import { BranchSettings } from "./branch-settings"
import { EnhancementsSettings } from "./enhancements-settings"
import { LicenseSettings } from "./license-settings"
import { RolesList } from "@/components/admin/roles-list"
import { RolePermissionsMatrix } from "@/components/admin/role-permissions-matrix"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiRequest } from "@/lib/api"
import { CardContainer } from "@/components/ui/card-container"
import { BillingConfigurationSettings } from "@/components/settings/billing-configuration-settings"
import { InvoiceSettings } from "@/components/settings/invoice-settings"
import { TicketSettings } from "@/components/settings/ticket-settings"
import { RadiusPoolsSettings } from "@/components/settings/radius-pools-settings"
import { ServicesSyncSettings } from "@/components/settings/services-sync-settings"
import { DefaultProvisionServicesSettings } from "@/components/settings/default-provision-services-settings"
import { NotificationEventsSettings } from "@/components/settings/notification-events-settings"
import { PaymentGatewaySettings } from "./payment-gateway-settings"
import { NotificationsWhatsAppSettings } from "./notifications-whatsapp-settings"
import { OmnichannelAiSettings } from "./omnichannel-ai-settings"
import { McpSettings } from "./mcp-settings"
import { ApiTokenSettings } from "./api-token-settings"
import { DatabaseBackupSettings } from "./database-backup-settings"
import { ThemeEditor } from "./theme-editor"
import { ShieldCheck } from "lucide-react"
import toast from "react-hot-toast"

export function MasterSettingsTabs() {
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null)
  const [showLicense, setShowLicense] = useState(true)
  const [showProviderAccess, setShowProviderAccess] = useState(false)
  const [providerSecret, setProviderSecret] = useState("")
  const [savingProviderSecret, setSavingProviderSecret] = useState(false)

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const data = await apiRequest<Record<string, string>>("/settings")
        if (data && typeof data === "object") {
          setShowLicense(data.showLicenseTab !== "false")
        }
      } catch (e) {
        console.error("Failed to load settings in MasterSettingsTabs:", e)
      }
    }
    fetchSettings()
  }, [])

  useEffect(() => {
    const handleSettingsSaved = (e: CustomEvent<any>) => {
      if (e.detail && e.detail.showLicenseTab !== undefined) {
        setShowLicense(e.detail.showLicenseTab)
      }
    }
    window.addEventListener("system-settings-saved" as any, handleSettingsSaved)
    return () => window.removeEventListener("system-settings-saved" as any, handleSettingsSaved)
  }, [])

  useEffect(() => {
    const handleSecretLicenseToggle = async (event: KeyboardEvent) => {
      if (!(event.ctrlKey && event.altKey && event.shiftKey && event.key === "F12")) return
      event.preventDefault()
      const nextValue = !showLicense
      setShowLicense(nextValue)
      try {
        await apiRequest("/settings", {
          method: "POST",
          body: JSON.stringify({
            key: "showLicenseTab",
            value: String(nextValue),
            description: "Hidden license tab visibility setting",
          }),
          suppressToast: true,
        })
      } catch (error) {
        setShowLicense(!nextValue)
        console.error("Failed to toggle license tab:", error)
      }
    }

    window.addEventListener("keydown", handleSecretLicenseToggle)
    return () => window.removeEventListener("keydown", handleSecretLicenseToggle)
  }, [showLicense])

  // Restored from kashtrix/main: Hidden TR-069 Provider Access Secret setup (Ctrl+Shift+Z)
  useEffect(() => {
    const revealProviderAccess = (event: KeyboardEvent) => {
      if (!(event.ctrlKey && event.shiftKey && !event.altKey && event.key.toLowerCase() === "z")) return
      event.preventDefault()
      setShowProviderAccess((value) => !value)
    }
    window.addEventListener("keydown", revealProviderAccess)
    return () => window.removeEventListener("keydown", revealProviderAccess)
  }, [])

  const saveProviderSecret = async () => {
    if (providerSecret.length < 12) return toast.error("Use at least 12 characters")
    setSavingProviderSecret(true)
    try {
      await apiRequest("/tr069-devices/provider-access/configure", {
        method: "POST",
        body: JSON.stringify({ secret: providerSecret }),
      })
      setProviderSecret("")
      setShowProviderAccess(false)
      toast.success("Provider access secret updated")
    } catch (err: any) {
      toast.error(err?.message || "Failed to update provider access secret")
    } finally {
      setSavingProviderSecret(false)
    }
  }

  return (
    <div className="w-full">
      {showProviderAccess && (
        <div className="mb-6 rounded-2xl border border-primary/20 bg-primary/[0.04] p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary/10 p-2 text-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="flex-1 space-y-3">
              <div>
                <h3 className="text-sm font-semibold">TR-069 Provider Access Secret</h3>
                <p className="text-xs text-muted-foreground">
                  Set or rotate the encrypted provider override secret used for privileged CWMP / TR-069 operations.
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[240px] space-y-1">
                  <Label htmlFor="provider-secret" className="text-xs">Secret Key (min 12 chars)</Label>
                  <Input
                    id="provider-secret"
                    type="password"
                    placeholder="Enter provider access secret…"
                    value={providerSecret}
                    onChange={(event) => setProviderSecret(event.target.value)}
                  />
                </div>
                <Button onClick={saveProviderSecret} disabled={savingProviderSecret || providerSecret.length < 12}>
                  {savingProviderSecret ? "Saving…" : "Save Secret"}
                </Button>
                <Button variant="ghost" onClick={() => setShowProviderAccess(false)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Tabs defaultValue="system" className="space-y-6">
        <TabsList className="bg-slate-100 dark:bg-slate-800 flex-wrap h-auto">
          <TabsTrigger value="system">System Overview</TabsTrigger>
          <TabsTrigger value="theme">Theme Studio</TabsTrigger>
          <TabsTrigger value="mail">Mail Setup</TabsTrigger>
          <TabsTrigger value="branch">Service &amp; Branch Settings</TabsTrigger>
          <TabsTrigger value="enhancements">Enhancements &amp; Customer Types</TabsTrigger>
          <TabsTrigger value="roles">Role &amp; Sidebar Management</TabsTrigger>
          <TabsTrigger value="ticket-settings">Ticket Settings</TabsTrigger>
          <TabsTrigger value="billing-configuration">Billing Configuration</TabsTrigger>
          <TabsTrigger value="invoice-numbering">Invoice Numbering</TabsTrigger>
          <TabsTrigger value="payment-gateway">Global Payment &amp; Twilio</TabsTrigger>
          <TabsTrigger value="radius-pools">RADIUS Pools</TabsTrigger>
          <TabsTrigger value="services-sync">Services Sync</TabsTrigger>
          <TabsTrigger value="default-provision">Default Provision</TabsTrigger>
          <TabsTrigger value="notification-events">Notification Events</TabsTrigger>
          <TabsTrigger value="whatsapp">WhatsApp &amp; Alarms</TabsTrigger>
          <TabsTrigger value="omnichannel-ai">Omnichannel AI &amp; Social</TabsTrigger>
          <TabsTrigger value="mcp">MCP Tools &amp; AI</TabsTrigger>
          <TabsTrigger value="api-tokens">API Tokens &amp; Docs</TabsTrigger>
          <TabsTrigger value="backups">Database Backup</TabsTrigger>
          {showLicense && <TabsTrigger value="license">License</TabsTrigger>}
        </TabsList>

        <TabsContent value="system">
          <SystemSettings />
        </TabsContent>
        <TabsContent value="theme">
          <ThemeEditor />
        </TabsContent>
        <TabsContent value="mail">
          <MailSettings />
        </TabsContent>
        <TabsContent value="branch">
          <BranchSettings />
        </TabsContent>
        <TabsContent value="enhancements">
          <EnhancementsSettings />
        </TabsContent>
        <TabsContent value="roles">
          <div className="grid gap-6 md:grid-cols-12">
            <div className="md:col-span-5">
              <RolesList
                selectedRoleId={selectedRoleId}
                onRoleSelect={setSelectedRoleId}
              />
            </div>
            <div className="md:col-span-7">
              <RolePermissionsMatrix
                selectedRoleId={selectedRoleId}
              />
            </div>
          </div>
        </TabsContent>
        <TabsContent value="ticket-settings">
          <CardContainer title="Ticket Types & SLA" description="Configure support queues and priority deadlines" gradientColor="#f97316">
            <TicketSettings />
          </CardContainer>
        </TabsContent>
        <TabsContent value="billing-configuration">
          <CardContainer title="Fiscal Years & Payment Methods" description="Configure fiscal sessions and accepted renewal payment methods" gradientColor="#0ea5e9">
            <BillingConfigurationSettings />
          </CardContainer>
        </TabsContent>
        <TabsContent value="invoice-numbering">
          <CardContainer title="Invoice Numbering & Ranges" description="Manage branch-level invoice prefixes, start/end ranges, and current counters" gradientColor="#6366f1">
            <InvoiceSettings />
          </CardContainer>
        </TabsContent>
        <TabsContent value="payment-gateway">
          <PaymentGatewaySettings />
        </TabsContent>
        <TabsContent value="radius-pools">
          <CardContainer title="RADIUS Pool Management" description="Create Framed-Pool values and assign them to Internet Plans" gradientColor="#0ea5e9">
            <RadiusPoolsSettings />
          </CardContainer>
        </TabsContent>
        <TabsContent value="services-sync">
          <CardContainer title="Services Sync Manager" description="Sync packages, plans, devices, and VoIP log integrations across services" gradientColor="#f59e0b">
            <ServicesSyncSettings />
          </CardContainer>
        </TabsContent>
        <TabsContent value="default-provision">
          <DefaultProvisionServicesSettings />
        </TabsContent>
        <TabsContent value="notification-events">
          <NotificationEventsSettings />
        </TabsContent>
        <TabsContent value="whatsapp">
          <NotificationsWhatsAppSettings />
        </TabsContent>
        <TabsContent value="omnichannel-ai">
          <OmnichannelAiSettings />
        </TabsContent>
        <TabsContent value="mcp">
          <McpSettings />
        </TabsContent>
        <TabsContent value="api-tokens">
          <ApiTokenSettings />
        </TabsContent>
        <TabsContent value="backups">
          <DatabaseBackupSettings />
        </TabsContent>
        {showLicense && (
          <TabsContent value="license">
            <LicenseSettings />
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}
