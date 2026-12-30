"use client"

import { useState, useEffect, useRef } from "react"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "react-hot-toast"
import { Save, Loader2, Upload, AlertTriangle, Database, Building2, CreditCard, Users, Shield, SlidersHorizontal, LayoutGrid } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

import { apiRequest, buildApiAssetUrl } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { getAllTimezones, formatSystemDateTime } from "@/lib/calendar-system"
import { GLOBAL_CURRENCIES } from "@/lib/currencies"

type DiscountEntry = {
  enabled: boolean
  isPercent: boolean
  value: number // if isPercent -> 0-100, else NPR flat amount
}

type BrandingKey =
  | "expandedLightLogo"
  | "expandedDarkLogo"
  | "collapsedLightLogo"
  | "collapsedDarkLogo"

type SidebarBranding = {
  sidebarLogoExpandedLightUrl?: string | null
  sidebarLogoExpandedDarkUrl?: string | null
  sidebarLogoCollapsedLightUrl?: string | null
  sidebarLogoCollapsedDarkUrl?: string | null
}

type ActiveIsp = {
  id?: number
  companyName?: string | null
  businessType?: string | null
  website?: string | null
  contactPerson?: string | null
  phoneNumber?: string | null
  masterEmail?: string | null
  description?: string | null
  address?: string | null
  city?: string | null
  state?: string | null
  zipCode?: string | null
  country?: string | null
  asnNumber?: string | null
  ipv4Blocks?: string | null
  ipv6Blocks?: string | null
  upstreamProviders?: string | null
  sidebarBranding?: SidebarBranding
}

const BRANDING_FIELDS: Array<{
  key: BrandingKey
  settingKey: keyof SidebarBranding
  label: string
  helper: string
}> = [
  {
    key: "expandedLightLogo",
    settingKey: "sidebarLogoExpandedLightUrl",
    label: "Expanded Light Logo",
    helper: "Logo plus text for light mode sidebar",
  },
  {
    key: "expandedDarkLogo",
    settingKey: "sidebarLogoExpandedDarkUrl",
    label: "Expanded Dark Logo",
    helper: "Logo plus text for dark mode sidebar",
  },
  {
    key: "collapsedLightLogo",
    settingKey: "sidebarLogoCollapsedLightUrl",
    label: "Collapsed Light Logo",
    helper: "Small icon for light mode sidebar",
  },
  {
    key: "collapsedDarkLogo",
    settingKey: "sidebarLogoCollapsedDarkUrl",
    label: "Collapsed Dark Logo",
    helper: "Small icon for dark mode sidebar",
  },
]

export function SystemSettings() {
  const { isPlatformSuperAdmin } = useAuth()

  const [settings, setSettings] = useState({
    timezone: "Asia/Kathmandu",
    defaultCalendarSystem: "AD",
    currency: "NPR",
    language: "en",
    maintenanceMode: false,
    autoBackup: true,
    emailNotifications: true,
    smsNotifications: false,
    backupRetentionDays: "30",
    sessionTimeout: "60",
    maxLoginAttempts: "5",
    loginIpWhitelistEnabled: "false",
    loginIpWhitelist: "",
    passwordMinLength: "8",
    termsAndConditions: "By using our services, you agree to our terms and conditions...",
    privacyPolicy: "We respect your privacy and are committed to protecting your personal data...",
    autoTrialEnabled: true,
    pushTrialPackageToAccount: true,
    trialDurationDays: 3,
    trialDeductionOnSubscriptionActivation: false,
    showNepalPayQrInCustomerPortal: false,
    customerDocumentsRequired: false,
    customerDeviceRequired: false,
    fiberOnuRequired: false,
    expiredTerminateDays: 0,
    expiredSoftDeleteDays: 0,
    maxStaffGraceDays: 3,
    specialGraceMaxDays: 10,
    graceAllowedBeforeExpiryDays: 0,
    allowStaffCompensation: false,
    allowBranchesConvertTrialToActive: true,
    tscPercentage: 10,
    freeCustomerSecretKey: "",
    customerIdPrefix: "CUS",
    customerIdIncludeMembership: true,
    customerIdIncludeBranch: false,
    customerIdIncludeSubBranch: false,
    customerIdPaddingLength: 5,
    customerIdIncludeNamePart: true,
    customerIdNamePartLength: 5,
    showLicenseTab: true,
    isVpsVersion: true,
    syncFirstInvoiceToAccounting: "true",
    showFirstInvoiceOnExternalPayment: "false",
    syncFullDiscountInvoicesToAccounting: "false",
    syncFullSettlementInvoicesToAccounting: "false",
    inventoryCatalogAccountingOnly: "true",
    allowLocalInventoryItemCreation: "false",
    allowLocalOneTimeChargeCreation: "false",
    oltSnmpAutoSyncEnabled: "true",
    oltSnmpAutoSyncIntervalMinutes: "60",
    discountAllocationMode: "PROPORTIONAL_AMOUNT",
    leadBranchValidation: "optional",
    allowDuplicateLeadPhone: "false",
    allowDuplicateLeadEmail: "false",
    autoGenerateRadius: "false",
    autoGenerateCustomerLogin: "false",
    radiusNasMode: "decentralized",
    auto_update_radius_password: false,
    defaultReadPermissions: true,
    // NEW: global discount settings for members
    newMemberDiscount: {
      enabled: true,
      isPercent: true,
      value: 13,
    } as DiscountEntry,
    renewalDiscount: {
      enabled: true,
      isPercent: true,
      value: 10.5,
    } as DiscountEntry,
  })
  const [ispInfo, setIspInfo] = useState<ActiveIsp>({
    companyName: "",
    businessType: "",
    website: "",
    contactPerson: "",
    phoneNumber: "",
    masterEmail: "",
    description: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    country: "",
    asnNumber: "",
    ipv4Blocks: "",
    ipv6Blocks: "",
    upstreamProviders: "",
  })

  const updateSetting = (key: string, value: any) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }))
  }

  const updateIspInfo = (key: keyof ActiveIsp, value: string) => {
    setIspInfo((prev) => ({
      ...prev,
      [key]: value,
    }))
  }

  const updateDiscount = (which: "newMemberDiscount" | "renewalDiscount", patch: Partial<DiscountEntry>) => {
    setSettings((prev) => ({
      ...prev,
      [which]: {
        ...(prev as any)[which],
        ...patch,
      },
    }))
  }

  const [syncingRadius, setSyncingRadius] = useState(false)
  const [deduplicatingRadius, setDeduplicatingRadius] = useState(false)
  const [dedupPreview, setDedupPreview] = useState<{
    totalDuplicatesFound: number
    radcheck: number
    radusergroup: number
    radgroupreply: number
  } | null>(null)

  const handleDeduplicateRadius = async () => {
    setDeduplicatingRadius(true)
    try {
      const preview = await apiRequest<any>("/services/radius/deduplicate", {
        method: "POST",
        body: JSON.stringify({ dryRun: true })
      })
      const totalFound = Number(preview?.totalDuplicatesFound || 0)
      if (totalFound === 0) {
        toast.success("No duplicate RADIUS entries found.")
        return
      }
      setDedupPreview({
        totalDuplicatesFound: totalFound,
        radcheck: Number(preview?.radcheck?.duplicatesFound || 0),
        radusergroup: Number(preview?.radusergroup?.duplicatesFound || 0),
        radgroupreply: Number(preview?.radgroupreply?.duplicatesFound || 0),
      })
    } catch (err: any) {
      toast.error(err?.message || "Failed to check RADIUS duplicates")
    } finally {
      setDeduplicatingRadius(false)
    }
  }

  const handleConfirmDeduplicateRadius = async () => {
    setDedupPreview(null)
    setDeduplicatingRadius(true)
    try {
      const res = await apiRequest<any>("/services/radius/deduplicate", {
        method: "POST",
        body: JSON.stringify({ dryRun: false })
      })
      toast.success(
        `Cleaned ${res?.totalDeleted || 0} duplicate RADIUS rows (kept latest): ` +
        `radcheck=${res?.radcheck?.deleted || 0}, radusergroup=${res?.radusergroup?.deleted || 0}, radgroupreply=${res?.radgroupreply?.deleted || 0}`
      )
    } catch (err: any) {
      toast.error(err?.message || "Failed to deduplicate RADIUS entries")
    } finally {
      setDeduplicatingRadius(false)
    }
  }

  const handleSyncRadiusPasswords = async (disconnectSession = true) => {
    setSyncingRadius(true)
    try {
      const res = await apiRequest<any>("/services/radius/auto-sync-passwords", {
        method: "POST",
        body: JSON.stringify({ forceResync: true, limit: 10000, disconnectSession })
      })
      if (res?.updatedUsersCount > 0) {
        toast.success(`Resynced ${res.updatedUsersCount} user password(s) from PPP auth logs${disconnectSession ? " (sessions disconnected)" : " (no disconnect)"}!`)
      } else {
        toast.success(res?.message || "All registered PPP user passwords are already in sync.")
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to resync RADIUS passwords")
    } finally {
      setSyncingRadius(false)
    }
  }

  const validate = () => {
    const n = settings.newMemberDiscount
    const r = settings.renewalDiscount
    if (!ispInfo.companyName?.trim()) {
      toast.error("Company name is required")
      return false
    }
    if (!ispInfo.masterEmail?.trim()) {
      toast.error("Master email is required")
      return false
    }
    if (n.enabled && n.isPercent && (n.value < 0 || n.value > 100)) {
      toast.error("New member discount percent must be between 0 and 100")
      return false
    }
    if (r.enabled && r.isPercent && (r.value < 0 || r.value > 100)) {
      toast.error("Renewal discount percent must be between 0 and 100")
      return false
    }
    if (n.enabled && !n.isPercent && n.value < 0) {
      toast.error("New member flat discount must be >= 0")
      return false
    }
    if (r.enabled && !r.isPercent && r.value < 0) {
      toast.error("Renewal flat discount must be >= 0")
      return false
    }
    return true
  }

  const [saving, setSaving] = useState(false)
  const [activeSection, setActiveSection] = useState<"branding" | "billing" | "customers" | "security" | "preferences" | "all">("branding")
  const showSection = (section: "branding" | "billing" | "customers" | "security" | "preferences") =>
    activeSection === "all" || activeSection === section

  const SETTINGS_SECTIONS = [
    { id: "branding" as const, label: "Branding & ISP", desc: "Logos, ISP profile & region", icon: Building2 },
    { id: "billing" as const, label: "Billing & Discounts", desc: "Trials, grace, TSC & discounts", icon: CreditCard },
    { id: "customers" as const, label: "Customers & Leads", desc: "ID format, leads & NAS mode", icon: Users },
    { id: "security" as const, label: "Security & Access", desc: "Auth, RADIUS, SNMP & roles", icon: Shield },
    { id: "preferences" as const, label: "Preferences & Legal", desc: "System flags & policies", icon: SlidersHorizontal },
    { id: "all" as const, label: "View All", desc: "Show every section together", icon: LayoutGrid },
  ]
  const [brandingSaving, setBrandingSaving] = useState(false)
  const [branding, setBranding] = useState<SidebarBranding>({})
  const [brandingFiles, setBrandingFiles] = useState<Partial<Record<BrandingKey, File>>>({})
  const [brandingPreviews, setBrandingPreviews] = useState<Partial<Record<BrandingKey, string>>>({})
  const brandingPreviewsRef = useRef(brandingPreviews)

  // Load settings from backend on mount
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await apiRequest<Record<string, string>>("/settings")
        if (data && typeof data === 'object') {
          setSettings(prev => ({
            ...prev,
            timezone: data.timezone || prev.timezone,
            defaultCalendarSystem: String(data.defaultCalendarSystem || prev.defaultCalendarSystem || "AD").toUpperCase() === "BS" ? "BS" : "AD",
            currency: data.currency || prev.currency,
            language: data.language || prev.language,
            maintenanceMode: data.maintenanceMode === 'true',
            autoBackup: data.autoBackup !== 'false',
            emailNotifications: data.emailNotifications !== 'false',
            smsNotifications: data.smsNotifications === 'true',
            backupRetentionDays: data.backupRetentionDays || prev.backupRetentionDays,
            sessionTimeout: data.sessionTimeout || prev.sessionTimeout,
            maxLoginAttempts: data.maxLoginAttempts || prev.maxLoginAttempts,
            loginIpWhitelistEnabled: data.loginIpWhitelistEnabled !== undefined ? String(data.loginIpWhitelistEnabled) : prev.loginIpWhitelistEnabled,
            loginIpWhitelist: data.loginIpWhitelist !== undefined ? String(data.loginIpWhitelist) : prev.loginIpWhitelist,
            passwordMinLength: data.passwordMinLength || prev.passwordMinLength,
            termsAndConditions: data.termsAndConditions || prev.termsAndConditions,
            privacyPolicy: data.privacyPolicy || prev.privacyPolicy,
            autoTrialEnabled: data.autoTrialEnabled !== 'false',
            pushTrialPackageToAccount: data.pushTrialPackageToAccount !== 'false',
            trialDurationDays: parseInt(data.trialDurationDays || '3'),
            trialDeductionOnSubscriptionActivation: data.trialDeductionOnSubscriptionActivation === 'true',
            showNepalPayQrInCustomerPortal: data.showNepalPayQrInCustomerPortal === 'true',
            customerDocumentsRequired: data.customerDocumentsRequired === 'true',
            customerDeviceRequired: data.customerDeviceRequired === 'true',
            fiberOnuRequired: data.fiberOnuRequired === 'true',
            expiredTerminateDays: parseInt(data.expiredTerminateDays || '0'),
            expiredSoftDeleteDays: parseInt(data.expiredSoftDeleteDays || '0'),
            maxStaffGraceDays: parseInt(data.maxStaffGraceDays || '3'),
            specialGraceMaxDays: parseInt(data.specialGraceMaxDays || '10') || 10,
            graceAllowedBeforeExpiryDays: parseInt(data.graceAllowedBeforeExpiryDays || '0') || 0,
            allowStaffCompensation: data.allowStaffCompensation === 'true',
            allowBranchesConvertTrialToActive: data.allowBranchesConvertTrialToActive !== 'false',
            tscPercentage: parseInt(data.tscPercentage || '10'),
            freeCustomerSecretKey: data.freeCustomerSecretKey || "",
            customerIdPrefix: data.customerIdPrefix !== undefined ? data.customerIdPrefix : prev.customerIdPrefix,
            customerIdIncludeMembership: data.customerIdIncludeMembership !== 'false',
            customerIdIncludeBranch: data.customerIdIncludeBranch === 'true',
            customerIdIncludeSubBranch: data.customerIdIncludeSubBranch === 'true',
            customerIdPaddingLength: parseInt(data.customerIdPaddingLength || '5'),
            customerIdIncludeNamePart: data.customerIdIncludeNamePart !== 'false',
            customerIdNamePartLength: parseInt(data.customerIdNamePartLength || '5'),
            showLicenseTab: data.showLicenseTab !== 'false',
            isVpsVersion: data.isVpsVersion !== 'false',
            syncFirstInvoiceToAccounting: data.syncFirstInvoiceToAccounting !== undefined ? String(data.syncFirstInvoiceToAccounting) : 'true',
            syncFullDiscountInvoicesToAccounting: data.syncFullDiscountInvoicesToAccounting !== undefined ? String(data.syncFullDiscountInvoicesToAccounting) : 'false',
            syncFullSettlementInvoicesToAccounting: data.syncFullSettlementInvoicesToAccounting !== undefined ? String(data.syncFullSettlementInvoicesToAccounting) : 'false',
            inventoryCatalogAccountingOnly: data.inventoryCatalogAccountingOnly !== undefined ? String(data.inventoryCatalogAccountingOnly) : 'true',
            allowLocalInventoryItemCreation: data.allowLocalInventoryItemCreation !== undefined ? String(data.allowLocalInventoryItemCreation) : 'false',
            allowLocalOneTimeChargeCreation: data.allowLocalOneTimeChargeCreation !== undefined ? String(data.allowLocalOneTimeChargeCreation) : 'false',
            oltSnmpAutoSyncEnabled: data.oltSnmpAutoSyncEnabled !== undefined ? String(data.oltSnmpAutoSyncEnabled) : 'true',
            oltSnmpAutoSyncIntervalMinutes: data.oltSnmpAutoSyncIntervalMinutes !== undefined ? String(data.oltSnmpAutoSyncIntervalMinutes) : '60',
            discountAllocationMode: data.discountAllocationMode ? String(data.discountAllocationMode) : 'PROPORTIONAL_AMOUNT',
            leadBranchValidation: data.leadBranchValidation || prev.leadBranchValidation,
            allowDuplicateLeadPhone: data.allowDuplicateLeadPhone || prev.allowDuplicateLeadPhone,
            allowDuplicateLeadEmail: data.allowDuplicateLeadEmail || prev.allowDuplicateLeadEmail,
            autoGenerateRadius: data.autoGenerateRadius || prev.autoGenerateRadius,
            autoGenerateCustomerLogin: data.autoGenerateCustomerLogin || prev.autoGenerateCustomerLogin,
            radiusNasMode: data.radiusNasMode || prev.radiusNasMode,
            auto_update_radius_password: data.auto_update_radius_password === 'true' || data.auto_update_radius_password === 'Enable' || data.autoUpdateRadiusPassword === 'true',
            defaultReadPermissions: data.defaultReadPermissions !== 'false',
            newMemberDiscount: data.newMemberDiscount ? JSON.parse(data.newMemberDiscount) : prev.newMemberDiscount,
            renewalDiscount: data.renewalDiscount ? JSON.parse(data.renewalDiscount) : prev.renewalDiscount,
          }))
        }
      } catch (e) {
        // Fall back to defaults if settings haven't been saved yet
      }
    }
    loadSettings()
  }, [])

  useEffect(() => {
    const loadActiveIsp = async () => {
      try {
        const response = await apiRequest<{ data?: { sidebarBranding?: SidebarBranding } } | any>("/isp/active")
        const activeIsp = response?.data || response?.isp || response
        if (activeIsp) {
          setIspInfo({
            companyName: activeIsp.companyName || "",
            businessType: activeIsp.businessType || "",
            website: activeIsp.website || "",
            contactPerson: activeIsp.contactPerson || "",
            phoneNumber: activeIsp.phoneNumber || "",
            masterEmail: activeIsp.masterEmail || "",
            description: activeIsp.description || "",
            address: activeIsp.address || "",
            city: activeIsp.city || "",
            state: activeIsp.state || "",
            zipCode: activeIsp.zipCode || "",
            country: activeIsp.country || "",
            asnNumber: activeIsp.asnNumber || "",
            ipv4Blocks: activeIsp.ipv4Blocks || "",
            ipv6Blocks: activeIsp.ipv6Blocks || "",
            upstreamProviders: activeIsp.upstreamProviders || "",
          })
        }
        setBranding(activeIsp?.sidebarBranding || {})
      } catch (e) {
        // ISP details and sidebar branding are optional during first setup.
      }
    }
    loadActiveIsp()
  }, [])

  const handleBrandingFileChange = (key: BrandingKey, file: File | null) => {
    setBrandingFiles((prev) => {
      const next = { ...prev }
      if (file) next[key] = file
      else delete next[key]
      return next
    })

    setBrandingPreviews((prev) => {
      const previous = prev[key]
      if (previous?.startsWith("blob:")) URL.revokeObjectURL(previous)

      const next = { ...prev }
      if (file) next[key] = URL.createObjectURL(file)
      else delete next[key]
      return next
    })
  }

  useEffect(() => {
    brandingPreviewsRef.current = brandingPreviews
  }, [brandingPreviews])

  useEffect(() => {
    return () => {
      Object.values(brandingPreviewsRef.current).forEach((preview) => {
        if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview)
      })
    }
  }, [])

  const saveBranding = async () => {
    if (Object.keys(brandingFiles).length === 0) {
      toast.error("Select at least one logo to upload")
      return
    }

    setBrandingSaving(true)
    try {
      const formData = new FormData()
      Object.entries(brandingFiles).forEach(([key, file]) => {
        if (file) formData.append(key, file)
      })

      const response = await apiRequest<{ data?: SidebarBranding }>("/isp/active/branding", {
        method: "PUT",
        body: formData,
      })

      Object.values(brandingPreviews).forEach((preview) => {
        if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview)
      })
      const nextBranding = response?.data || {}
      setBranding(nextBranding)
      setBrandingFiles({})
      setBrandingPreviews({})
      window.dispatchEvent(new CustomEvent("isp-sidebar-branding-updated", { detail: nextBranding }))
      toast.success("Sidebar logos updated successfully")
    } catch (error: any) {
      toast.error(error.message || "Failed to update sidebar logos")
    } finally {
      setBrandingSaving(false)
    }
  }

  const saveSettings = async () => {
    if (!validate()) return
    setSaving(true)

    try {
      const settingsArray = Object.entries(settings)
        .filter(([key, value]) => key !== "freeCustomerSecretKey" || String(value || "").trim().length > 0)
        .map(([key, value]) => ({
          key,
          value: typeof value === 'object' ? JSON.stringify(value) : String(value),
          description: `System setting: ${key}`,
        }))

      await apiRequest("/settings/batch", {
        method: "POST",
        body: JSON.stringify({ settings: settingsArray }),
      })
      window.dispatchEvent(new CustomEvent("system-settings-saved", { detail: settings }))
      const response = await apiRequest<{ data?: ActiveIsp }>("/isp/active", {
        method: "PUT",
        body: JSON.stringify(ispInfo),
      })
      const updatedIsp = (response?.data || response) as ActiveIsp | null
      if (updatedIsp) {
        setIspInfo((prev) => ({
          ...prev,
          ...updatedIsp,
        }))
        if (updatedIsp.sidebarBranding) setBranding(updatedIsp.sidebarBranding)
      }
      toast.success("System settings saved successfully!")
    } catch (error: any) {
      toast.error(error.message || "Failed to save system settings")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="sticky top-0 z-20 -mx-1 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 shadow-sm">
        <div>
          <h2 className="text-xl font-bold tracking-tight">System Configuration</h2>
          <p className="text-xs text-muted-foreground">
            {SETTINGS_SECTIONS.find((s) => s.id === activeSection)?.desc || "Configure general system settings"}
          </p>
        </div>
        <Button onClick={saveSettings} disabled={saving} className="flex items-center gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? "Saving..." : "Save Settings"}
        </Button>
      </div>

      {/* Mobile horizontal category strip */}
      <div className="flex gap-2 overflow-x-auto pb-1 lg:hidden">
        {SETTINGS_SECTIONS.map((sec) => {
          const Icon = sec.icon
          const isActive = activeSection === sec.id
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(sec.id)}
              className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                isActive
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {sec.label}
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-6 items-start">
        {/* Desktop sticky left category sidebar */}
        <aside className="hidden lg:block sticky top-20 rounded-xl border bg-card p-2 shadow-sm">
          <div className="px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Configuration Sections
          </div>
          <nav className="space-y-1">
            {SETTINGS_SECTIONS.map((sec) => {
              const Icon = sec.icon
              const isActive = activeSection === sec.id
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveSection(sec.id)}
                  className={`w-full flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors ${
                    isActive
                      ? "bg-primary/10 text-primary font-semibold border border-primary/20"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground border border-transparent"
                  }`}
                >
                  <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${isActive ? "text-primary" : "text-muted-foreground"}`} />
                  <div className="min-w-0">
                    <div className="text-sm leading-tight truncate">{sec.label}</div>
                    <div className="text-[11px] font-normal text-muted-foreground truncate mt-0.5">{sec.desc}</div>
                  </div>
                </button>
              )
            })}
          </nav>
        </aside>

        <div className="grid gap-6 min-w-0">
        {/* eSewa settings moved to the Payment Gateway tab.
        <CardContainer title="eSewa Payment Configuration" description="Enable token payment and ePay independently, securely configure token credentials, and generate the Base64 values supplied to eSewa.">
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div><Label>Token Payment</Label><p className="text-xs text-muted-foreground">Inbound access-token, inquiry, payment and status APIs</p></div>
                <Switch checked={esewaConfig.tokenEnabled} onCheckedChange={checked => setEsewaConfig(prev => ({ ...prev, tokenEnabled: checked }))} />
              </div>
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div><Label>ePay v2</Label><p className="text-xs text-muted-foreground">Customer dashboard redirect-based renewal</p></div>
                <Switch checked={esewaConfig.epayEnabled} onCheckedChange={checked => setEsewaConfig(prev => ({ ...prev, epayEnabled: checked }))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="esewaUsername">Token API Username</Label>
              <Input id="esewaUsername" value={esewaConfig.username} onChange={event => setEsewaConfig(prev => ({ ...prev, username: event.target.value }))} placeholder="esewa-client" />
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="esewaPassword">eSewa Password</Label>
                <Input
                  id="esewaPassword"
                  type="password"
                  autoComplete="new-password"
                  value={esewaCredentials.password}
                  onChange={(event) => setEsewaCredentials(prev => ({ ...prev, password: event.target.value }))}
                  placeholder={esewaConfig.passwordConfigured ? "Configured — leave blank to keep" : "Minimum 8 characters"}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="esewaClientSecret">eSewa Client Secret</Label>
                <Input
                  id="esewaClientSecret"
                  type="password"
                  autoComplete="new-password"
                  value={esewaCredentials.clientSecret}
                  onChange={(event) => setEsewaCredentials(prev => ({ ...prev, clientSecret: event.target.value }))}
                  placeholder={esewaConfig.clientSecretConfigured ? "Configured — leave blank to keep" : "32–64 characters"}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={saveEsewaConfiguration} disabled={savingEsewa || !esewaConfig.serviceEnabled} className="gap-2">
                {savingEsewa ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save eSewa Configuration
              </Button>
              <Button type="button" variant="outline" onClick={generateEsewaBase64} disabled={encodingEsewa} className="gap-2">
                {encodingEsewa ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                Generate Base64 Values
              </Button>
            </div>
            {!esewaConfig.serviceEnabled && <p className="text-sm text-amber-600">Enable eSewa in the Service Catalog before saving these options.</p>}

            {(esewaEncoded.passwordBase64 || esewaEncoded.clientSecretBase64) && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>REPLACE_WITH_BASE64_PASSWORD</Label>
                  <div className="flex gap-2">
                    <Input value={esewaEncoded.passwordBase64} readOnly className="font-mono text-xs" />
                    <Button type="button" variant="outline" size="icon" onClick={() => copyEsewaValue(esewaEncoded.passwordBase64, "Password Base64")}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>REPLACE_WITH_BASE64_CLIENT_SECRET</Label>
                  <div className="flex gap-2">
                    <Input value={esewaEncoded.clientSecretBase64} readOnly className="font-mono text-xs" />
                    <Button type="button" variant="outline" size="icon" onClick={() => copyEsewaValue(esewaEncoded.clientSecretBase64, "Client Secret Base64")}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContainer>

        */}
        {showSection("branding") && (
        <CardContainer title="Sidebar Branding" description="Upload ISP logos for expanded and collapsed sidebar states">
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {BRANDING_FIELDS.map((field) => {
                const preview = brandingPreviews[field.key] || buildApiAssetUrl(branding[field.settingKey])
                const isCollapsedLogo = field.key.includes("collapsed")

                return (
                  <div key={field.key} className="space-y-3 rounded-lg border bg-background/60 p-4">
                    <div>
                      <Label htmlFor={field.key}>{field.label}</Label>
                      <p className="text-xs text-muted-foreground">{field.helper}</p>
                    </div>
                    <div
                      className={`flex h-24 items-center justify-center rounded-md border border-dashed bg-muted/30 ${
                        isCollapsedLogo ? "px-8" : "px-4"
                      }`}
                    >
                      {preview ? (
                        <img
                          src={preview}
                          alt={field.label}
                          className={`object-contain ${isCollapsedLogo ? "h-12 w-12" : "h-14 max-w-full"}`}
                        />
                      ) : (
                        <span className="text-sm text-muted-foreground">No logo uploaded</span>
                      )}
                    </div>
                    <div>
                      <Input
                        id={field.key}
                        type="file"
                        accept="image/*"
                        onChange={(event) => handleBrandingFileChange(field.key, event.target.files?.[0] || null)}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="flex justify-end">
              <Button onClick={saveBranding} disabled={brandingSaving} className="gap-2">
                {brandingSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {brandingSaving ? "Uploading..." : "Upload Sidebar Logos"}
              </Button>
            </div>
          </div>
        </CardContainer>
        )}

        {showSection("security") && (
        <CardContainer
          title="Role & Access Control Settings"
          description="Control default read permissions applied automatically across non-customer roles"
        >
          <div className="flex items-center justify-between gap-4 rounded-lg border bg-background/60 p-4">
            <div className="space-y-1">
              <Label htmlFor="defaultReadPermissions" className="text-sm font-semibold">
                Default Read Permissions for All Roles
              </Label>
              <p className="text-xs text-muted-foreground">
                When enabled, all non-customer roles automatically have read-only API access (viewing plans, branches, departments, customers, devices, services, and lookup data) without needing to manually select every read permission. Sidebar menu visibility and write/action buttons remain strictly controlled by each role&apos;s assigned permissions.
              </p>
            </div>
            <Switch
              id="defaultReadPermissions"
              checked={Boolean(settings.defaultReadPermissions)}
              onCheckedChange={(checked) => updateSetting("defaultReadPermissions", checked)}
            />
          </div>
        </CardContainer>
        )}

        {showSection("branding") && (
        <CardContainer title="ISP Information" description="Details loaded from the active ISP profile">
          <div className="grid gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="companyName">Company Name</Label>
                <Input
                  id="companyName"
                  value={ispInfo.companyName || ""}
                  onChange={(e) => updateIspInfo("companyName", e.target.value)}
                  disabled={!isPlatformSuperAdmin}
                />
                {!isPlatformSuperAdmin && (
                  <p className="text-[11px] text-muted-foreground">Brand name changes are restricted to Super Admin.</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="masterEmail">Master Email</Label>
                <Input
                  id="masterEmail"
                  type="email"
                  value={ispInfo.masterEmail || ""}
                  onChange={(e) => updateIspInfo("masterEmail", e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="businessType">Business Type</Label>
                <Input
                  id="businessType"
                  value={ispInfo.businessType || ""}
                  onChange={(e) => updateIspInfo("businessType", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="website">Website</Label>
                <Input
                  id="website"
                  value={ispInfo.website || ""}
                  onChange={(e) => updateIspInfo("website", e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="contactPerson">Contact Person</Label>
                <Input
                  id="contactPerson"
                  value={ispInfo.contactPerson || ""}
                  onChange={(e) => updateIspInfo("contactPerson", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phoneNumber">Phone Number</Label>
                <Input
                  id="phoneNumber"
                  value={ispInfo.phoneNumber || ""}
                  onChange={(e) => updateIspInfo("phoneNumber", e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                rows={3}
                value={ispInfo.description || ""}
                onChange={(e) => updateIspInfo("description", e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="address">Address</Label>
                <Input
                  id="address"
                  value={ispInfo.address || ""}
                  onChange={(e) => updateIspInfo("address", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  value={ispInfo.city || ""}
                  onChange={(e) => updateIspInfo("city", e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="state">State</Label>
                <Input
                  id="state"
                  value={ispInfo.state || ""}
                  onChange={(e) => updateIspInfo("state", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="zipCode">Zip Code</Label>
                <Input
                  id="zipCode"
                  value={ispInfo.zipCode || ""}
                  onChange={(e) => updateIspInfo("zipCode", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="country">Country</Label>
                <Input
                  id="country"
                  value={ispInfo.country || ""}
                  onChange={(e) => updateIspInfo("country", e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="asnNumber">ASN Number</Label>
                <Input
                  id="asnNumber"
                  value={ispInfo.asnNumber || ""}
                  onChange={(e) => updateIspInfo("asnNumber", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ipv4Blocks">IPv4 Blocks</Label>
                <Input
                  id="ipv4Blocks"
                  value={ispInfo.ipv4Blocks || ""}
                  onChange={(e) => updateIspInfo("ipv4Blocks", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ipv6Blocks">IPv6 Blocks</Label>
                <Input
                  id="ipv6Blocks"
                  value={ispInfo.ipv6Blocks || ""}
                  onChange={(e) => updateIspInfo("ipv6Blocks", e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="upstreamProviders">Upstream Providers</Label>
              <Input
                id="upstreamProviders"
                value={ispInfo.upstreamProviders || ""}
                onChange={(e) => updateIspInfo("upstreamProviders", e.target.value)}
              />
            </div>
          </div>
        </CardContainer>
        )}

        {showSection("branding") && (
        <CardContainer title="Regional, Timezone & Calendar Settings" description="Configure local IANA timezone, default calendar system (BS / AD), currency, and language. Selected calendar applies across all pages while AD dates are automatically sent to RADIUS & APIs.">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="timezone">Local Timezone (Searchable IANA List)</Label>
              <SearchableSelect
                options={getAllTimezones().map((tz) => ({
                  value: tz.value,
                  label: tz.label,
                  keywords: `${tz.value} ${tz.offset}`,
                }))}
                value={settings.timezone}
                onValueChange={(value) => updateSetting("timezone", Array.isArray(value) ? (value[0] || "Asia/Kathmandu") : value)}
                placeholder="Select timezone..."
                searchPlaceholder="Search city, country, or UTC offset (e.g. Kathmandu, +05:45)..."
              />
              <p className="text-[11px] text-muted-foreground">
                Live Preview:{" "}
                <span className="font-mono font-medium text-foreground">
                  {formatSystemDateTime(new Date(), settings.defaultCalendarSystem === "BS" ? "BS" : "AD", settings.timezone, { pretty: true })}
                </span>
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="defaultCalendarSystem">Default Calendar System</Label>
              <Select
                value={settings.defaultCalendarSystem || "AD"}
                onValueChange={(value) => updateSetting("defaultCalendarSystem", value === "BS" ? "BS" : "AD")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="AD">AD — Gregorian (English)</SelectItem>
                  <SelectItem value="BS">BS — Bikram Sambat (Nepali)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                {settings.defaultCalendarSystem === "BS"
                  ? "BS dates shown by default across all pages; auto-converted to AD for RADIUS/API."
                  : "AD dates shown by default across all pages."}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="currency">Currency (ISO 4217 Global Standard)</Label>
              <SearchableSelect
                options={GLOBAL_CURRENCIES.map((c) => ({
                  value: c.code,
                  label: `${c.code} (${c.symbol}) — ${c.name}`,
                }))}
                value={settings.currency}
                onValueChange={(value) => updateSetting("currency", String(value))}
                placeholder="Search currency (NPR, USD, EUR, GBP…)"
                emptyMessage="No matching currency"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="language">Language</Label>
              <Select value={settings.language} onValueChange={(value) => updateSetting("language", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English (en)</SelectItem>
                  <SelectItem value="ne">Nepali (ne)</SelectItem>
                  <SelectItem value="hi">Hindi (hi)</SelectItem>
                  <SelectItem value="es">Spanish (es)</SelectItem>
                  <SelectItem value="fr">French (fr)</SelectItem>
                  <SelectItem value="de">German (de)</SelectItem>
                  <SelectItem value="ar">Arabic (ar)</SelectItem>
                  <SelectItem value="zh">Chinese (zh)</SelectItem>
                  <SelectItem value="pt">Portuguese (pt)</SelectItem>
                  <SelectItem value="id">Indonesian (id)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContainer>
        )}

        {showSection("customers") && (
        <CardContainer title="Customer ID Generation" description="Configure settings for generating unique customer IDs and view a live preview of the pattern.">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="customerIdPrefix">ID Prefix</Label>
                  <Input
                    id="customerIdPrefix"
                    type="text"
                    value={settings.customerIdPrefix}
                    onChange={(e) => updateSetting("customerIdPrefix", e.target.value)}
                    placeholder="e.g. CUS"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="customerIdPaddingLength">ID Padding Length</Label>
                  <Input
                    id="customerIdPaddingLength"
                    type="number"
                    min={1}
                    max={10}
                    value={settings.customerIdPaddingLength}
                    onChange={(e) => updateSetting("customerIdPaddingLength", Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Include Membership Code</Label>
                  <p className="text-xs text-muted-foreground">Add membership type code (e.g. GEN, LIFE) to ID</p>
                </div>
                <Switch
                  checked={settings.customerIdIncludeMembership}
                  onCheckedChange={(v) => updateSetting("customerIdIncludeMembership", v)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Include Branch Code</Label>
                  <p className="text-xs text-muted-foreground">Add current branch prefix/code to customer ID</p>
                </div>
                <Switch
                  checked={settings.customerIdIncludeBranch}
                  onCheckedChange={(v) => updateSetting("customerIdIncludeBranch", v)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Include Sub-Branch Code</Label>
                  <p className="text-xs text-muted-foreground">Add sub-branch prefix/code to customer ID</p>
                </div>
                <Switch
                  checked={settings.customerIdIncludeSubBranch}
                  onCheckedChange={(v) => updateSetting("customerIdIncludeSubBranch", v)}
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t">
                <div className="space-y-0.5">
                  <Label>Include Name Initials</Label>
                  <p className="text-xs text-muted-foreground">Append character prefix of customer name at the end</p>
                </div>
                <Switch
                  checked={settings.customerIdIncludeNamePart}
                  onCheckedChange={(v) => updateSetting("customerIdIncludeNamePart", v)}
                />
              </div>

              {settings.customerIdIncludeNamePart && (
                <div className="space-y-2 pl-4 border-l-2 border-slate-200 dark:border-slate-700">
                  <Label htmlFor="customerIdNamePartLength">Name Characters Length</Label>
                  <Input
                    id="customerIdNamePartLength"
                    type="number"
                    min={1}
                    max={10}
                    value={settings.customerIdNamePartLength}
                    onChange={(e) => updateSetting("customerIdNamePartLength", Number(e.target.value))}
                  />
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between p-6 rounded-lg border bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800">
              <div>
                <h4 className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  Live Preview
                </h4>
                <p className="text-xs text-muted-foreground mt-1">
                  This shows what the customer ID will look like for a newly registered user (e.g. sequence number 123, name John Doe).
                </p>
                
                <div className="mt-6 p-4 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-sm flex items-center justify-center">
                  <span className="font-mono text-lg font-bold tracking-wider text-primary select-all">
                    {(() => {
                      const parts = []
                      const prefix = settings.customerIdPrefix || ""
                      if (prefix) parts.push(prefix)
                      
                      if (settings.customerIdIncludeMembership) {
                        parts.push("MEM")
                      }
                      if (settings.customerIdIncludeBranch) {
                        parts.push("BR01")
                      }
                      if (settings.customerIdIncludeSubBranch) {
                        parts.push("SUB02")
                      }
                      
                      const padded = "123".padStart(Number(settings.customerIdPaddingLength || 5), "0")
                      parts.push(padded)
                      
                      if (settings.customerIdIncludeNamePart) {
                        const namePartLength = Number(settings.customerIdNamePartLength || 5)
                        const mockName = "JOHNDOE"
                        let namePart = mockName.substring(0, namePartLength).toUpperCase()
                        if (namePart.length < namePartLength) {
                          namePart = namePart.padEnd(namePartLength, "X")
                        }
                        parts.push(namePart)
                      }
                      
                      return parts.join("-")
                    })()}
                  </span>
                </div>
              </div>

              <div className="text-[10px] text-muted-foreground mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                Note: The actual branch and sub-branch codes will dynamically load from the ones selected in the customer registration form. Membership code will be determined by the selected membership type.
              </div>
            </div>
          </div>
        </CardContainer>
        )}

        {showSection("billing") && (
        <CardContainer title="Global Membership Discounts" description="Set default discounts applied to members (first install + renewals)">
          <div className="space-y-4">
            {/* New Member Discount */}
            <div className="p-4 border rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium">New Member Discount</h4>
                  <div className="text-sm text-muted-foreground">Applied to first/installation invoice for members</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm">Enable</span>
                  <Switch
                    checked={settings.newMemberDiscount.enabled}
                    onCheckedChange={(v) =>
                      updateDiscount("newMemberDiscount", { enabled: Boolean(v) })
                    }
                  />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                <div className="flex items-center gap-2">
                  <span className="text-sm">Percent</span>
                  <Switch
                    checked={settings.newMemberDiscount.isPercent}
                    onCheckedChange={(v) =>
                      updateDiscount("newMemberDiscount", { isPercent: Boolean(v) })
                    }
                  />
                  <span className="text-sm">{settings.newMemberDiscount.isPercent ? "%" : "Flat"}</span>
                </div>

                <div>
                  <Label>Value</Label>
                  <Input
                    type="number"
                    placeholder={settings.newMemberDiscount.isPercent ? "e.g. 13" : "e.g. 1500"}
                    value={String(settings.newMemberDiscount.value)}
                    onChange={(e) =>
                      updateDiscount("newMemberDiscount", { value: Number(e.target.value) })
                    }
                    min={0}
                    max={settings.newMemberDiscount.isPercent ? 100 : undefined}
                  />
                </div>

                <div className="flex items-center">
                  <div className="text-sm text-muted-foreground">Preview: </div>
                  <div className="ml-2 font-medium">
                    {settings.newMemberDiscount.enabled
                      ? settings.newMemberDiscount.isPercent
                        ? `${settings.newMemberDiscount.value}% off`
                        : `Flat ${settings.newMemberDiscount.value} ${settings.currency || "NPR"} off`
                      : "Disabled"}
                  </div>
                </div>
              </div>
            </div>

            {/* Renewal Discount */}
            <div className="p-4 border rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium">Renewal Discount</h4>
                  <div className="text-sm text-muted-foreground">Applied to recurring/recharge invoices</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm">Enable</span>
                  <Switch
                    checked={settings.renewalDiscount.enabled}
                    onCheckedChange={(v) =>
                      updateDiscount("renewalDiscount", { enabled: Boolean(v) })
                    }
                  />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                <div className="flex items-center gap-2">
                  <span className="text-sm">Percent</span>
                  <Switch
                    checked={settings.renewalDiscount.isPercent}
                    onCheckedChange={(v) =>
                      updateDiscount("renewalDiscount", { isPercent: Boolean(v) })
                    }
                  />
                  <span className="text-sm">{settings.renewalDiscount.isPercent ? "%" : "Flat"}</span>
                </div>

                <div>
                  <Label>Value</Label>
                  <Input
                    type="number"
                    placeholder={settings.renewalDiscount.isPercent ? "e.g. 10.5" : "e.g. 850"}
                    value={String(settings.renewalDiscount.value)}
                    onChange={(e) =>
                      updateDiscount("renewalDiscount", { value: Number(e.target.value) })
                    }
                    min={0}
                    max={settings.renewalDiscount.isPercent ? 100 : undefined}
                  />
                </div>

                <div className="flex items-center">
                  <div className="text-sm text-muted-foreground">Preview: </div>
                  <div className="ml-2 font-medium">
                    {settings.renewalDiscount.enabled
                      ? settings.renewalDiscount.isPercent
                        ? `${settings.renewalDiscount.value}% off`
                        : `Flat ${settings.renewalDiscount.value} ${settings.currency || "NPR"} off`
                      : "Disabled"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContainer>
        )}

        {showSection("billing") && (
        <CardContainer title="Billing & Provisioning Features" description="Configure auto-trials, grace periods, and technical compensation limits.">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-4 border rounded-lg bg-slate-50 dark:bg-slate-800/50">
               <h4 className="font-medium mb-1">Trial Auto-Assignment</h4>
               <p className="text-xs text-muted-foreground mb-4">Automatically assign a free trial package to newly provisioned customers.</p>
               <div className="space-y-4">
                 <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Enable Auto-Trial</span>
                    <Switch
                       checked={settings.autoTrialEnabled ?? true}
                       onCheckedChange={(checked) => updateSetting("autoTrialEnabled", checked)}
                    />
                 </div>
                 <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Push Trial Package to Account</span>
                    <Switch
                       checked={settings.pushTrialPackageToAccount ?? true}
                       onCheckedChange={(checked) => {
                         updateSetting("pushTrialPackageToAccount", checked)
                       }}
                    />
                 </div>
                 {settings.autoTrialEnabled !== false && (
                    <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Default Trial Duration (Days)</Label>
                      <Input
                        type="number"
                        min={1}
                        max={30}
                        value={settings.trialDurationDays ?? 3}
                        onChange={(e) => updateSetting("trialDurationDays", Number(e.target.value))}
                      />
                    </div>
                    <div className="flex items-center justify-between border-t pt-3">
                      <div><Label>Deduct trial days on paid activation</Label><p className="text-[10px] text-muted-foreground">Off: the paid plan receives its full duration from recharge time. On: trial days are deducted from the first paid term.</p></div>
                      <Switch checked={settings.trialDeductionOnSubscriptionActivation} onCheckedChange={checked => updateSetting("trialDeductionOnSubscriptionActivation", checked)} />
                    </div>
                    <div className="flex items-center justify-between border-t pt-3">
                      <div><Label>Show NEPALPAY QR in Customer Portal</Label><p className="text-[10px] text-muted-foreground">Default Off (No). When enabled alongside configured NEPALPAY QR service credentials, customers can renew packages via NEPALPAY QR in the Customer Portal.</p></div>
                      <Switch checked={settings.showNepalPayQrInCustomerPortal} onCheckedChange={checked => updateSetting("showNepalPayQrInCustomerPortal", checked)} />
                    </div>
                    </div>
                 )}
               </div>
            </div>

            <div className="p-4 border rounded-lg bg-orange-50/50 dark:bg-orange-900/10 border-orange-100 dark:border-orange-900/30">
               <h4 className="font-medium mb-1 text-orange-800 dark:text-orange-400">Grace & Compensation Limits</h4>
               <p className="text-xs text-muted-foreground mb-4">Set maximum days staff can extend packages without Admin approval.</p>
               <div className="space-y-4">
                 <div className="space-y-2">
                   <Label>Max Grace Period Extension (Staff)</Label>
                   <div className="flex items-center gap-2">
                     <Input
                       type="number"
                       min={0}
                       max={10}
                       value={settings.maxStaffGraceDays ?? 3}
                       onChange={(e) => updateSetting("maxStaffGraceDays", Number(e.target.value))}
                     />
                     <span className="text-sm">Days</span>
                   </div>
                   <p className="text-[10px] text-muted-foreground">Grace days are automatically deducted from the customer's next renewal.</p>
                 </div>

                 <div className="space-y-2">
                   <Label>Max Special Grace Days (Deductible — Trial &amp; Active)</Label>
                   <div className="flex items-center gap-2">
                     <Input
                       type="number"
                       min={1}
                       max={60}
                       value={(settings as any).specialGraceMaxDays ?? 10}
                       onChange={(e) => updateSetting("specialGraceMaxDays" as any, Math.max(1, Number(e.target.value) || 1))}
                     />
                     <span className="text-sm">Days</span>
                   </div>
                   <p className="text-[10px] text-muted-foreground">
                     Maximum days users with &quot;Special Grace Period&quot; permission can grant (works on Trial &amp; Prepaid customers; always deducted on next renewal).
                   </p>
                 </div>

                 <div className="space-y-2">
                   <Label>Allow Grace Period Before Expiry</Label>
                   <div className="flex items-center gap-2">
                     <Input
                       type="number"
                       min={0}
                       max={30}
                       value={settings.graceAllowedBeforeExpiryDays ?? 0}
                       onChange={(e) => updateSetting("graceAllowedBeforeExpiryDays", Math.max(0, Number(e.target.value)))}
                     />
                     <span className="text-sm">Days Before Expiry</span>
                   </div>
                   <p className="text-[10px] text-muted-foreground">
                     Show Grace Period option up to N days before expiration (0 = only after expiry). Grace days are always added after the current expiration date and deducted on next renewal.
                   </p>
                 </div>
                 
                 <div className="flex items-center justify-between pt-2 border-t border-orange-200/50 w-full">
                    <div className="space-y-0.5">
                      <Label className="text-sm">Allow Staff Compensation</Label>
                      <p className="text-[10px] text-muted-foreground">Free extensions (No deduction on renew)</p>
                    </div>
                    <Switch
                       checked={settings.allowStaffCompensation ?? false}
                       onCheckedChange={(checked) => updateSetting("allowStaffCompensation", checked)}
                    />
                 </div>

                 <div className="flex items-center justify-between pt-2 border-t border-orange-200/50 w-full">
                    <div className="space-y-0.5 pr-3">
                      <Label className="text-sm">Allow Branches to Convert Trial to Active</Label>
                      <p className="text-[10px] text-muted-foreground">
                        If disabled, branches cannot recharge or convert trial subscribers to active — only Admin / Global users can recharge trial customers. When enabled, only branches with &quot;Allow Trial to Active&quot; enabled can convert them.
                      </p>
                    </div>
                    <Switch
                       checked={settings.allowBranchesConvertTrialToActive ?? true}
                       onCheckedChange={(checked) => updateSetting("allowBranchesConvertTrialToActive", checked)}
                    />
                 </div>
               </div>
            </div>

            <div className="p-4 border rounded-lg bg-blue-50/50 dark:bg-blue-900/10 border-blue-100 dark:border-blue-900/30">
               <h4 className="font-medium mb-1 text-blue-800 dark:text-blue-400">TSC Configuration</h4>
               <p className="text-xs text-muted-foreground mb-4">Configure the Telecommunication Service Charge (TSC) percentage applied to packages.</p>
               <div className="space-y-2">
                 <Label htmlFor="tscPercentage">TSC Percentage (%)</Label>
                 <Input
                   id="tscPercentage"
                   type="number"
                   min={0}
                   max={100}
                   value={settings.tscPercentage ?? 10}
                   onChange={(e) => updateSetting("tscPercentage", Number(e.target.value))}
                 />
                 <p className="text-[10px] text-muted-foreground">Applied to packages with 'TSC Applicable' checked.</p>
               </div>
            </div>
            <div className="p-4 border rounded-lg bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-100 dark:border-emerald-900/30 space-y-4">
              <div><h4 className="font-medium text-emerald-800 dark:text-emerald-400">New Customer Requirements</h4><p className="text-xs text-muted-foreground">Enforced by the API during customer creation.</p></div>
              <div className="flex items-center justify-between"><Label>Customer documents required</Label><Switch checked={settings.customerDocumentsRequired} onCheckedChange={v => updateSetting("customerDocumentsRequired", v)} /></div>
              <div className="flex items-center justify-between"><Label>Device required</Label><Switch checked={settings.customerDeviceRequired} onCheckedChange={v => updateSetting("customerDeviceRequired", v)} /></div>
              <div className="flex items-center justify-between"><Label>ONU/ONT required for Fiber</Label><Switch checked={settings.fiberOnuRequired} onCheckedChange={v => updateSetting("fiberOnuRequired", v)} /></div>
            </div>
            <div className="p-4 border rounded-lg bg-rose-50/50 dark:bg-rose-900/10 border-rose-100 dark:border-rose-900/30 space-y-3">
              <div><h4 className="font-medium text-rose-800 dark:text-rose-400">Expired Customer Lifecycle</h4><p className="text-xs text-muted-foreground">Use 0 to disable an automatic action.</p></div>
              <div><Label>Days after expiry to terminate</Label><Input type="number" min={0} value={settings.expiredTerminateDays} onChange={e => updateSetting("expiredTerminateDays", Number(e.target.value))} /></div>
              <div><Label>Days after expiry to soft-delete</Label><Input type="number" min={0} value={settings.expiredSoftDeleteDays} onChange={e => updateSetting("expiredSoftDeleteDays", Number(e.target.value))} /></div>
            </div>

            <div className="p-4 border rounded-lg bg-purple-50/50 dark:bg-purple-900/10 border-purple-100 dark:border-purple-900/30">
               <h4 className="font-medium mb-1 text-purple-800 dark:text-purple-400">Free Customer Settings</h4>
               <p className="text-xs text-muted-foreground mb-4">Configure the secret key required to register/update a customer as 'Free'.</p>
               <div className="space-y-2">
                 <Label htmlFor="freeCustomerSecretKey">Free Customer Secret Key</Label>
                 <Input
                   id="freeCustomerSecretKey"
                   type="text"
                   value={settings.freeCustomerSecretKey ?? ""}
                   onChange={(e) => updateSetting("freeCustomerSecretKey", e.target.value)}
                 />
                 <p className="text-[10px] text-muted-foreground">Only administrators can toggle a customer as free with this key.</p>
               </div>
            </div>
          </div>
        </CardContainer>
        )}

        {showSection("preferences") && (
        <CardContainer title="System Preferences" description="General system behavior settings">
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Maintenance Mode</Label>
                  <div className="text-sm text-muted-foreground">Enable maintenance mode to restrict access</div>
                </div>
                <Switch
                  checked={settings.maintenanceMode}
                  onCheckedChange={(checked) => updateSetting("maintenanceMode", checked)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Auto Backup</Label>
                  <div className="text-sm text-muted-foreground">Automatically backup system data</div>
                </div>
                <Switch
                  checked={settings.autoBackup}
                  onCheckedChange={(checked) => updateSetting("autoBackup", checked)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Email Notifications</Label>
                  <div className="text-sm text-muted-foreground">Send email notifications for important events</div>
                </div>
                <Switch
                  checked={settings.emailNotifications}
                  onCheckedChange={(checked) => updateSetting("emailNotifications", checked)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>SMS Notifications</Label>
                  <div className="text-sm text-muted-foreground">Send SMS notifications for critical alerts</div>
                </div>
                <Switch
                  checked={settings.smsNotifications}
                  onCheckedChange={(checked) => updateSetting("smsNotifications", checked)}
                />
              </div>

            </div>
          </div>
        </CardContainer>
        )}

        {showSection("security") && (
        <CardContainer title="Security Settings" description="Authentication and security preferences">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="sessionTimeout">Session Timeout (minutes)</Label>
              <Input
                id="sessionTimeout"
                type="number"
                value={settings.sessionTimeout}
                onChange={(e) => updateSetting("sessionTimeout", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="maxLoginAttempts">Max Login Attempts (per minute)</Label>
              <Input
                id="maxLoginAttempts"
                type="number"
                value={settings.maxLoginAttempts}
                onChange={(e) => updateSetting("maxLoginAttempts", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="passwordMinLength">Minimum Password Length</Label>
              <Input
                id="passwordMinLength"
                type="number"
                value={settings.passwordMinLength}
                onChange={(e) => updateSetting("passwordMinLength", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="backupRetentionDays">Backup Retention (days)</Label>
              <Input
                id="backupRetentionDays"
                type="number"
                value={settings.backupRetentionDays}
                onChange={(e) => updateSetting("backupRetentionDays", e.target.value)}
              />
            </div>

            <div className="md:col-span-2 p-3 border rounded-lg bg-slate-50/70 dark:bg-slate-900/40 space-y-3 mt-1">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Label className="text-sm font-semibold">Login IP / Network Whitelist</Label>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                      {String(settings.loginIpWhitelistEnabled) === "true" ? "Enabled (Restricted)" : "Disabled (Allow All)"}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Default is Disabled (allow login from all IPs). When Enabled, logins are allowed only from the whitelisted IPs or CIDR networks below.
                  </p>
                </div>
                <Switch
                  checked={String(settings.loginIpWhitelistEnabled) === "true"}
                  onCheckedChange={(checked) => updateSetting("loginIpWhitelistEnabled", checked.toString())}
                />
              </div>

              {String(settings.loginIpWhitelistEnabled) === "true" && (
                <div className="space-y-1.5">
                  <Label htmlFor="loginIpWhitelist" className="text-xs font-medium">
                    Allowed IPs / CIDR Networks
                  </Label>
                  <Textarea
                    id="loginIpWhitelist"
                    rows={3}
                    value={settings.loginIpWhitelist}
                    onChange={(e) => updateSetting("loginIpWhitelist", e.target.value)}
                    placeholder="e.g. 10.10.100.0/24, 192.168.1.50, 103.58.144.0/22"
                    className="font-mono text-xs"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Separate multiple entries with commas or new lines. Supports single IPs, CIDR subnets (e.g. <code>10.10.100.0/24</code>), or wildcards (e.g. <code>10.10.100.*</code>).
                  </p>
                </div>
              )}
            </div>

            <div className="md:col-span-2 p-3 border rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-800/40 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mt-2">
              <div className="space-y-1 mr-4">
                <div className="flex items-center gap-2">
                  <Label className="text-sm font-semibold text-emerald-900 dark:text-emerald-300">Auto-Update RADIUS Login Password</Label>
                  <span className="text-[10px] font-semibold bg-emerald-200/80 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200 px-1.5 py-0.5 rounded">
                    Active
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Automatically capture & update customer's RADIUS/PPPoE password in database and FreeRADIUS whenever an authentication attempt with a different password is made, accepting the connection.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleSyncRadiusPasswords(true)}
                  disabled={syncingRadius}
                  className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/40 text-xs"
                >
                  {syncingRadius ? "Resyncing..." : "Resync Passwords from PPP"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleSyncRadiusPasswords(false)}
                  disabled={syncingRadius}
                  className="border-blue-500/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100/60 dark:hover:bg-blue-950/40 text-xs"
                >
                  {syncingRadius ? "Resyncing..." : "Resync (No Disconnect)"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDeduplicateRadius}
                  disabled={deduplicatingRadius || syncingRadius}
                  className="border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100/60 dark:hover:bg-amber-950/40 text-xs"
                >
                  {deduplicatingRadius ? "Checking Duplicates..." : "Clean Duplicates (Keep Latest)"}
                </Button>
                <Switch
                  checked={settings.auto_update_radius_password ?? false}
                  onCheckedChange={(checked) => updateSetting("auto_update_radius_password", checked)}
                />
              </div>
            </div>

            <div className="md:col-span-2 p-3 border rounded-lg bg-blue-50/50 dark:bg-blue-950/20 border-blue-200/60 dark:border-blue-800/40 flex items-center justify-between mt-1">
              <div className="space-y-1 mr-4">
                <div className="flex items-center gap-2">
                  <Label className="text-sm font-semibold text-blue-900 dark:text-blue-300">Is it VPS Version?</Label>
                  <span className="text-[10px] font-semibold bg-blue-200/80 text-blue-800 dark:bg-blue-900 dark:text-blue-200 px-1.5 py-0.5 rounded">
                    {settings.isVpsVersion !== false ? "Yes (Default)" : "No (Secret Key Required)"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  If Yes (default), all TR-069 devices load directly without requiring a Secret Key. If No, a valid TR-069 Secret Key must be entered to view TR-069 devices.
                </p>
              </div>
              <Switch
                checked={settings.isVpsVersion !== false}
                onCheckedChange={(checked) => updateSetting("isVpsVersion", checked)}
              />
            </div>

            <div className="md:col-span-2 p-3 border rounded-lg bg-amber-50/50 dark:bg-amber-950/20 border-amber-200/60 dark:border-amber-800/40 flex items-center justify-between mt-1">
              <div className="space-y-1 mr-4">
                <div className="flex items-center gap-2">
                  <Label className="text-sm font-semibold text-amber-900 dark:text-amber-300">Show First Invoice on External / eSewa Online Payment</Label>
                  <span className="text-[10px] font-semibold bg-amber-200/80 text-amber-800 dark:bg-amber-900 dark:text-amber-200 px-1.5 py-0.5 rounded">
                    {settings.showFirstInvoiceOnExternalPayment === "true" || settings.showFirstInvoiceOnExternalPayment === true ? "Yes" : "No"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  If Yes, unpaid/first invoices are included in External Payment, eSewa, and Khalti inquiry &amp; payment totals. If No, only renewal package pricing is shown.
                </p>
              </div>
              <Switch
                checked={settings.showFirstInvoiceOnExternalPayment === "true" || settings.showFirstInvoiceOnExternalPayment === true}
                onCheckedChange={(checked) => updateSetting("showFirstInvoiceOnExternalPayment", checked.toString())}
              />
            </div>

            <div className="md:col-span-2 p-3 border rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-800/40 flex items-center justify-between mt-1">
              <div className="space-y-1 mr-4">
                <div className="flex items-center gap-2">
                  <Label className="text-sm font-semibold text-emerald-900 dark:text-emerald-300">Send First Invoice to Accounting (Trial to Active)</Label>
                  <span className="text-[10px] font-semibold bg-emerald-200/80 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200 px-1.5 py-0.5 rounded">
                    {String(settings.syncFirstInvoiceToAccounting) === "false" ? "No" : "Yes"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  If Yes (default), the customer&apos;s first paid invoice when converting from Trial to Active is synced to Accounting (Nepurix / Tshul). If No, only subsequent renewals are sent to Accounting.
                </p>
              </div>
              <Switch
                checked={String(settings.syncFirstInvoiceToAccounting) !== "false"}
                onCheckedChange={(checked) => updateSetting("syncFirstInvoiceToAccounting", checked.toString())}
              />
            </div>

            <div className="md:col-span-2 p-3 border rounded-lg bg-amber-50/50 dark:bg-amber-950/20 border-amber-200/60 dark:border-amber-800/40 flex items-center justify-between mt-1">
              <div className="space-y-1 mr-4">
                <div className="flex items-center gap-2">
                  <Label className="text-sm font-semibold text-amber-900 dark:text-amber-300">Send 100% Discounted Invoices to Accounting</Label>
                  <span className="text-[10px] font-semibold bg-amber-200/80 text-amber-900 dark:bg-amber-900 dark:text-amber-200 px-1.5 py-0.5 rounded">
                    {String(settings.syncFullDiscountInvoicesToAccounting) === "true" ? "Yes" : "No (Default)"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Default is No. Invoices with 100% discount (zero net payable) will NOT be pushed to Accounting Service unless explicitly enabled here.
                </p>
              </div>
              <Switch
                checked={String(settings.syncFullDiscountInvoicesToAccounting) === "true"}
                onCheckedChange={(checked) => updateSetting("syncFullDiscountInvoicesToAccounting", checked.toString())}
              />
            </div>

            <div className="md:col-span-2 p-3 border rounded-lg bg-amber-50/50 dark:bg-amber-950/20 border-amber-200/60 dark:border-amber-800/40 flex items-center justify-between mt-1">
              <div className="space-y-1 mr-4">
                <div className="flex items-center gap-2">
                  <Label className="text-sm font-semibold text-amber-900 dark:text-amber-300">Send 100% Settled Invoices to Accounting</Label>
                  <span className="text-[10px] font-semibold bg-amber-200/80 text-amber-900 dark:bg-amber-900 dark:text-amber-200 px-1.5 py-0.5 rounded">
                    {String(settings.syncFullSettlementInvoicesToAccounting) === "true" ? "Yes" : "No (Default)"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Default is No. Invoices closed via 100% Settlement will NOT be pushed to Accounting Service unless explicitly enabled here.
                </p>
              </div>
              <Switch
                checked={String(settings.syncFullSettlementInvoicesToAccounting) === "true"}
                onCheckedChange={(checked) => updateSetting("syncFullSettlementInvoicesToAccounting", checked.toString())}
              />
            </div>

            <div className="md:col-span-2 p-3 border rounded-lg bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200/60 dark:border-indigo-800/40 flex items-center justify-between mt-1">
              <div className="space-y-1 mr-4">
                <div className="flex items-center gap-2">
                  <Label className="text-sm font-semibold text-indigo-900 dark:text-indigo-300">Show Inventory Items From Accounting Only</Label>
                  <span className="text-[10px] font-semibold bg-indigo-200/80 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200 px-1.5 py-0.5 rounded">
                    {String(settings.inventoryCatalogAccountingOnly) === "false" ? "Accounting + Local" : "Accounting Only"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  If Yes (default), Name of Items selectors in Stock Requisition, Stock Out, and Add Inventory show only items synced from Accounting (Nepurix / Tshul). If No, both local created items and accounting items are shown.
                </p>
              </div>
              <Switch
                checked={String(settings.inventoryCatalogAccountingOnly) !== "false"}
                onCheckedChange={(checked) => updateSetting("inventoryCatalogAccountingOnly", checked.toString())}
              />
            </div>

            <div className="md:col-span-2 p-3 border rounded-lg bg-amber-50/50 dark:bg-amber-950/20 border-amber-200/60 dark:border-amber-800/40 flex items-center justify-between mt-1">
              <div className="space-y-1 mr-4">
                <div className="flex items-center gap-2">
                  <Label className="text-sm font-semibold text-amber-900 dark:text-amber-300">Allow Local Inventory Item Creation (CMS)</Label>
                  <span className="text-[10px] font-semibold bg-amber-200/80 text-amber-900 dark:bg-amber-900 dark:text-amber-200 px-1.5 py-0.5 rounded">
                    {String(settings.allowLocalInventoryItemCreation) === "true" ? "Allowed" : "Accounting Pull Only (Default)"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Disabled by default. When Off, users cannot create local inventory items or manually enter uncataloged device serials — items &amp; batches must be pulled from Accounting Service. Assigning existing items to branches/users remains enabled.
                </p>
              </div>
              <Switch
                checked={String(settings.allowLocalInventoryItemCreation) === "true"}
                onCheckedChange={(checked) => updateSetting("allowLocalInventoryItemCreation", checked.toString())}
              />
            </div>

            <div className="md:col-span-2 p-3 border rounded-lg bg-rose-50/50 dark:bg-rose-950/20 border-rose-200/60 dark:border-rose-800/40 flex items-center justify-between mt-1">
              <div className="space-y-1 mr-4">
                <div className="flex items-center gap-2">
                  <Label className="text-sm font-semibold text-rose-900 dark:text-rose-300">Allow Local Add-On / One-Time Charge Creation</Label>
                  <span className="text-[10px] font-semibold bg-rose-200/80 text-rose-900 dark:bg-rose-900 dark:text-rose-200 px-1.5 py-0.5 rounded">
                    {String(settings.allowLocalOneTimeChargeCreation) === "true" ? "Allowed" : "Accounting Pull Only (Default)"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Disabled by default. When Off, new add-on / one-time charges cannot be added locally and must be pulled from Accounting Service via Sync.
                </p>
              </div>
              <Switch
                checked={String(settings.allowLocalOneTimeChargeCreation) === "true"}
                onCheckedChange={(checked) => updateSetting("allowLocalOneTimeChargeCreation", checked.toString())}
              />
            </div>

            <div className="md:col-span-2 p-3 border rounded-lg bg-sky-50/50 dark:bg-sky-950/20 border-sky-200/60 dark:border-sky-800/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-1">
              <div className="space-y-1 mr-4">
                <div className="flex items-center gap-2">
                  <Label className="text-sm font-semibold text-sky-900 dark:text-sky-300">Auto Pull OLT ONT Info via SNMP</Label>
                  <span className="text-[10px] font-semibold bg-sky-200/80 text-sky-800 dark:bg-sky-900 dark:text-sky-200 px-1.5 py-0.5 rounded">
                    {String(settings.oltSnmpAutoSyncEnabled) === "false" ? "Off" : `Every ${settings.oltSnmpAutoSyncIntervalMinutes || "60"} min`}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Automatically pulls ONT online/offline status and RX/TX optical power from active OLTs via SNMP in the background (default: 1 hour).
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <select
                  value={settings.oltSnmpAutoSyncIntervalMinutes || "60"}
                  onChange={(e) => updateSetting("oltSnmpAutoSyncIntervalMinutes", e.target.value)}
                  disabled={String(settings.oltSnmpAutoSyncEnabled) === "false"}
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-xs font-medium"
                >
                  <option value="15">Every 15 Minutes</option>
                  <option value="30">Every 30 Minutes</option>
                  <option value="60">Every 1 Hour (Default)</option>
                  <option value="120">Every 2 Hours</option>
                  <option value="360">Every 6 Hours</option>
                  <option value="720">Every 12 Hours</option>
                  <option value="1440">Every 24 Hours</option>
                </select>
                <Switch
                  checked={String(settings.oltSnmpAutoSyncEnabled) !== "false"}
                  onCheckedChange={(checked) => updateSetting("oltSnmpAutoSyncEnabled", checked.toString())}
                />
              </div>
            </div>

            <div className="md:col-span-2 p-3 border rounded-lg bg-slate-50/70 dark:bg-slate-900/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-1">
              <div className="space-y-1">
                <Label className="text-sm font-semibold">Invoice Discount Allocation Rule</Label>
                <p className="text-xs text-muted-foreground">
                  Controls how discounts are distributed across items marked &quot;Allow Discount = Yes&quot; in Package Addon Charges.
                </p>
              </div>
              <select
                value={settings.discountAllocationMode || "PROPORTIONAL_AMOUNT"}
                onChange={(e) => updateSetting("discountAllocationMode", e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
              >
                <option value="PROPORTIONAL_AMOUNT">Proportional by Item Price (Tax-Aware)</option>
                <option value="EQUAL_SPLIT">Equal Split (Tax-Aware)</option>
                <option value="HIGHEST_FIRST">Highest-Price Item Only (Tax-Aware)</option>
              </select>
            </div>
          </div>
        </CardContainer>
        )}

        {showSection("preferences") && (
        <CardContainer title="Legal Documents" description="Terms and conditions, privacy policy">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="termsAndConditions">Terms and Conditions</Label>
              <Textarea
                id="termsAndConditions"
                rows={4}
                value={settings.termsAndConditions}
                onChange={(e) => updateSetting("termsAndConditions", e.target.value)}
                placeholder="Enter terms and conditions..."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="privacyPolicy">Privacy Policy</Label>
              <Textarea
                id="privacyPolicy"
                rows={4}
                value={settings.privacyPolicy}
                onChange={(e) => updateSetting("privacyPolicy", e.target.value)}
                placeholder="Enter privacy policy..."
              />
            </div>
          </div>
        </CardContainer>
        )}

        {showSection("customers") && (
        <CardContainer title="Lead & Customer Settings" description="Configure branch validation rules and auto-generation of credentials during customer onboarding">
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <Label className="text-base">Lead Branch Requirement</Label>
                <p className="text-xs text-muted-foreground">Validation rules for branch selection during lead creation</p>
              </div>
              <Select
                value={settings.leadBranchValidation || "optional"}
                onValueChange={(value) => updateSetting("leadBranchValidation", value)}
              >
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Select validation rule" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="optional">Not Required (Optional)</SelectItem>
                  <SelectItem value="branch_only">Branch Compulsory</SelectItem>
                  <SelectItem value="both">Branch &amp; Sub-Branch Compulsory</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-4 gap-4">
              <div className="space-y-0.5">
                <Label className="text-base">RADIUS NAS Architecture</Label>
                <p className="text-xs text-muted-foreground">
                  Central NAS (BNG) omits NAS-IP-Address on customer RADIUS provisioning; Decentralized inserts NAS-IP-Address
                </p>
              </div>
              <Select
                value={settings.radiusNasMode || "decentralized"}
                onValueChange={(value) => updateSetting("radiusNasMode", value)}
              >
                <SelectTrigger className="w-[280px]">
                  <SelectValue placeholder="Select NAS mode" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="decentralized">Decentralized NAS (Insert NAS-IP-Address)</SelectItem>
                  <SelectItem value="centralized">Central NAS / BNG (No NAS-IP-Address)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <Label className="text-base">Auto-generate Radius Credentials</Label>
                <p className="text-xs text-muted-foreground">Automatically create FreeRADIUS username &amp; password when adding a customer (Fiber / Infra Share)</p>
              </div>
              <Switch
                checked={settings.autoGenerateRadius === "true"}
                onCheckedChange={(checked) => updateSetting("autoGenerateRadius", checked.toString())}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <Label className="text-base">Auto-generate Customer Login</Label>
                <p className="text-xs text-muted-foreground">Automatically create Customer Portal login username &amp; password</p>
              </div>
              <Switch
                checked={settings.autoGenerateCustomerLogin === "true"}
                onCheckedChange={(checked) => updateSetting("autoGenerateCustomerLogin", checked.toString())}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <Label className="text-base">Allow Duplicate Phone in Leads</Label>
                <p className="text-xs text-muted-foreground">Permit multiple leads to have the same phone number</p>
              </div>
              <Switch
                checked={settings.allowDuplicateLeadPhone === "true"}
                onCheckedChange={(checked) => updateSetting("allowDuplicateLeadPhone", checked.toString())}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <Label className="text-base">Allow Duplicate Email in Leads</Label>
                <p className="text-xs text-muted-foreground">Permit multiple leads to have the same email address</p>
              </div>
              <Switch
                checked={settings.allowDuplicateLeadEmail === "true"}
                onCheckedChange={(checked) => updateSetting("allowDuplicateLeadEmail", checked.toString())}
              />
            </div>
          </div>
        </CardContainer>
        )}
        </div>
      </div>

      <AlertDialog open={!!dedupPreview} onOpenChange={(open) => { if (!open) setDedupPreview(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clean Older Duplicate RADIUS Rows?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>Found <strong>{dedupPreview?.totalDuplicatesFound || 0}</strong> older duplicate RADIUS rows:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li><code>radcheck</code>: {dedupPreview?.radcheck || 0}</li>
                  <li><code>radusergroup</code>: {dedupPreview?.radusergroup || 0}</li>
                  <li><code>radgroupreply</code>: {dedupPreview?.radgroupreply || 0}</li>
                </ul>
                <p>The latest row (highest ID) for each user/group will be kept and all older duplicates will be deleted.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDeduplicateRadius}>
              Delete Older Duplicates
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
