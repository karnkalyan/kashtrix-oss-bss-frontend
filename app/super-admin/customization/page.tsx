"use client"

import React, { useState, useEffect, useCallback, useMemo } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { apiRequest } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import {
  PlatformCustomizationConfig,
  usePlatformCustomization,
} from "@/contexts/PlatformCustomizationContext"
import { toast } from "react-hot-toast"
import {
  BarChart3,
  Columns,
  Crown,
  Eye,
  EyeOff,
  FileText,
  Layers,
  Loader2,
  Lock,
  Mail,
  Plus,
  RotateCcw,
  Save,
  Search,
  Server,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
} from "lucide-react"

type ServiceRecord = {
  id: number
  code: string
  name: string
  category: string
  isActive: boolean
}

type IspRecord = {
  id: number
  companyName: string
  masterEmail: string
}

type PermissionRecord = {
  id: number
  name: string
  description?: string | null
  menuName?: string | null
}

type ReportColumnsCatalog = Record<
  string,
  { label: string; columns: { key: string; label: string }[] }
>

type PageSectionsCatalog = Record<
  string,
  { label: string; items: { key: string; label: string }[] }
>

const SIDEBAR_MENUS_CATALOG: {
  title: string
  category: string
  submenus?: { title: string; href: string }[]
}[] = [
  {
    title: "Dashboard",
    category: "Dashboard",
    submenus: [
      { title: "Overview", href: "/dashboard/overview" },
      { title: "Real-Time Monitoring", href: "/dashboard/real-time" },
      { title: "Main Dashboard", href: "/dashboards/main" },
      { title: "Today's Dashboard", href: "/dashboards/today" },
      { title: "Customer Dashboard", href: "/dashboards/customer" },
      { title: "Expiring Dashboard", href: "/dashboards/expiring" },
      { title: "Finance Dashboard", href: "/dashboards/finance" },
      { title: "NAS Dashboard", href: "/dashboards/nas" },
      { title: "System Information", href: "/dashboards/system-information" },
      { title: "Ticket Dashboard", href: "/dashboards/tickets" },
      { title: "Task Dashboard", href: "/dashboards/tasks" },
      { title: "Billing Dashboard", href: "/dashboards/billing" },
    ],
  },
  {
    title: "Access Control",
    category: "Administration",
    submenus: [
      { title: "User Accounts", href: "/admin/users" },
      { title: "Roles & Permissions", href: "/admin/roles" },
      { title: "Access Audit Trail", href: "/admin/audit-log" },
    ],
  },
  {
    title: "Customers",
    category: "Administration",
    submenus: [
      { title: "Customer Directory", href: "/customers/all" },
      { title: "Create Customer", href: "/customers/new" },
    ],
  },
  {
    title: "Branches",
    category: "Administration",
    submenus: [{ title: "Branch Directory", href: "/branch" }],
  },
  {
    title: "Departments",
    category: "Administration",
    submenus: [{ title: "Department Directory", href: "/department" }],
  },
  {
    title: "Memberships",
    category: "Administration",
    submenus: [{ title: "Membership Plans", href: "/membership" }],
  },
  {
    title: "Lead Management (CRM)",
    category: "Sales & Marketing",
    submenus: [
      { title: "Create Lead", href: "/leads/create" },
      { title: "Lead Management", href: "/leads" },
      { title: "Qualified", href: "/leads/qualified" },
      { title: "Unqualified", href: "/leads/unqualified" },
      { title: "Converted", href: "/leads/converted" },
      { title: "Follow-up Tracking", href: "/leads/follow-ups" },
      { title: "Import Leads", href: "/import?type=leads" },
      { title: "Lead Reports", href: "/leads/reports" },
    ],
  },
  {
    title: "Existing ISP Migration",
    category: "Sales & Marketing",
    submenus: [{ title: "Existing ISP Data", href: "/existing-isp" }],
  },
  { title: "SMS Campaign", category: "Sales & Marketing" },
  {
    title: "TR-069 ACS",
    category: "Network Infrastructure",
    submenus: [{ title: "TR-069 Management", href: "/tr069" }],
  },
  {
    title: "NAS Management",
    category: "Network Infrastructure",
    submenus: [
      { title: "NAS Servers", href: "/nas" },
      { title: "Add NAS", href: "/nas/new" },
    ],
  },
  { title: "Disconnect Sessions", category: "Network Infrastructure" },
  {
    title: "Fiber Management",
    category: "Access Networks",
    submenus: [
      { title: "Fiber Networks", href: "/fiber/networks" },
      { title: "Fiber Map", href: "/fiber/map" },
      { title: "Fiber Service", href: "/fiber/service" },
      { title: "OLT Management", href: "/fiber/olt" },
      { title: "Get Splitters", href: "/fiber/splitters/nearby" },
    ],
  },
  {
    title: "Inventory Management",
    category: "Access Networks",
    submenus: [
      { title: "Assign Inventory", href: "/inventory" },
      { title: "Add Inventory", href: "/inventory/add" },
      { title: "Bulk Inventory", href: "/inventory/bulk" },
      { title: "Import Inventory", href: "/inventory/import" },
      { title: "Stock Requisition", href: "/inventory/requisitions" },
      { title: "Stock Out", href: "/inventory/stock-out" },
      { title: "Stock Receive", href: "/inventory/stock-receive" },
      { title: "Item Usage Records", href: "/inventory/usage-records" },
      { title: "Device Lifecycle", href: "/inventory/lifecycle" },
      { title: "Vendor", href: "/vendors" },
    ],
  },
  {
    title: "Drum Management",
    category: "Access Networks",
    submenus: [
      { title: "Drums", href: "/drums" },
      { title: "Drum Assignments", href: "/drums/assignments" },
    ],
  },
  {
    title: "3rd Party Services",
    category: "Services",
    submenus: [
      { title: "Service Catalog", href: "/services" },
      { title: "Service Settings", href: "/services/settings" },
      { title: "Add Service", href: "/services/add" },
      { title: "NetTV Service", href: "/nettv" },
      { title: "Accounting Service", href: "/accounting" },
      { title: "Radius Service", href: "/radius" },
      { title: "eSewa Transactions", href: "/services/esewa" },
      { title: "NEPALPAY QR Transactions", href: "/services/nepalpay" },
      { title: "Aakash SMS Setup", href: "/services/aakashsms" },
      { title: "VoIP / PBX Service", href: "/voip" },
    ],
  },
  { title: "External Payment API Requests", category: "Services" },
  {
    title: "Billing",
    category: "Finance",
    submenus: [
      { title: "Invoices", href: "/finance/invoices" },
      { title: "Billing Invoices Report", href: "/reports/invoices" },
      { title: "Invoice Ranges", href: "/finance/invoice-ranges" },
      { title: "Recharge", href: "/finance/recharge" },
      { title: "Renewal", href: "/finance/renew" },
    ],
  },
  {
    title: "Wallet & Transfers",
    category: "Finance",
    submenus: [
      { title: "Company Wallet", href: "/finance/wallet/company" },
      { title: "Organization Wallets", href: "/finance/wallet/organizations" },
      { title: "Branch Transfers", href: "/finance/wallet/branches" },
      { title: "Wallet Transactions", href: "/finance/wallet/transactions" },
    ],
  },
  {
    title: "Task Management",
    category: "Operations",
    submenus: [{ title: "Tasks", href: "/tasks" }],
  },
  {
    title: "Support Tickets",
    category: "Support",
    submenus: [
      { title: "Support Tickets", href: "/tickets" },
      { title: "Create Ticket", href: "/tickets/create" },
      { title: "Software Support Forum", href: "/support/software-forum" },
    ],
  },
  {
    title: "Settings",
    category: "System",
    submenus: [
      { title: "System Settings", href: "/master-settings" },
      { title: "SMS & Email Events", href: "/settings/notification-events" },
      { title: "Package Settings", href: "/dashboard/settings" },
      { title: "Data Import Hub", href: "/import" },
      { title: "Temp Collection Import", href: "/import/temp-collection" },
    ],
  },
  {
    title: "Reports",
    category: "System",
    submenus: [
      { title: "Billing Invoices Report", href: "/reports/invoices" },
      { title: "Collection & Recharge Report", href: "/reports/collection" },
      { title: "General Reports", href: "/reports" },
    ],
  },
  { title: "Audit Logs", category: "System" },
  {
    title: "AI Agents",
    category: "System",
    submenus: [
      { title: "Virtual Workgroup Office", href: "/ai-agents/workforce" },
      { title: "Dashboard", href: "/ai-agents" },
      { title: "Agent Directory", href: "/ai-agents/directory" },
      { title: "Create AI Agent", href: "/ai-agents/create" },
      { title: "AI Chat", href: "/ai-agents/chat" },
      { title: "Conversations", href: "/ai-agents/conversations" },
      { title: "Tasks", href: "/ai-agents/tasks" },
      { title: "Approvals", href: "/ai-agents/approvals" },
      { title: "Knowledge Base", href: "/ai-agents/knowledge" },
      { title: "Tools & Integrations", href: "/ai-agents/tools" },
      { title: "Activity", href: "/ai-agents/activity" },
      { title: "Analytics", href: "/ai-agents/analytics" },
      { title: "Usage & Cost", href: "/ai-agents/usage" },
      { title: "AI Audit Logs", href: "/ai-agents/audit-logs" },
      { title: "Permissions", href: "/ai-agents/permissions" },
      { title: "Versions", href: "/ai-agents/versions" },
      { title: "Settings", href: "/ai-agents/settings" },
    ],
  },
  {
    title: "Communications",
    category: "System",
    submenus: [
      { title: "Messaging", href: "/messages" },
      { title: "Webmail", href: "/mail" },
      { title: "Mail & SMS Templates", href: "/mail/templates" },
      { title: "Notifications", href: "/notifications" },
      { title: "Notices", href: "/notices" },
      { title: "Push Notifications", href: "/notifications/push" },
    ],
  },
]

const QUICK_PAGE_PATHS = [
  "/reports",
  "/reports/invoices",
  "/reports/collection",
  "/leads/reports",
  "/dashboard/overview",
  "/dashboard/real-time",
  "/dashboards/main",
  "/dashboards/today",
  "/dashboards/customer",
  "/dashboards/expiring",
  "/dashboards/finance",
  "/dashboards/nas",
  "/dashboards/billing",
  "/dashboards/tickets",
  "/dashboards/tasks",
  "/dashboards/system-information",
  "/customers/all",
  "/customers/new",
  "/finance/invoices",
  "/finance/wallet/transactions",
  "/services",
  "/accounting",
  "/inventory/usage-records",
  "/inventory/lifecycle",
  "/admin/audit-log",
]

const REPORT_TYPES_CATALOG = [
  { key: "invoices", label: "Billing Invoices Report" },
  { key: "collections", label: "Collection & Recharge Report" },
  { key: "leads", label: "Leads Report" },
  { key: "customers", label: "Customers Report" },
  { key: "tasks", label: "Tasks & Work Orders Report" },
  { key: "tickets", label: "Support Tickets Report" },
  { key: "inventory", label: "Bulk Stock Inventory" },
  { key: "drums", label: "Cable Drums Inventory" },
  { key: "users", label: "Productivity & User Performance" },
  { key: "user-activity", label: "User Activity Logs Report" },
  { key: "full-settlements", label: "100% First-Invoice Settlement Report" },
  { key: "wallet-transactions", label: "Wallet Transactions & Ledger Report" },
  { key: "branches", label: "Branch Performance Statistics" },
  { key: "yeastar-logs", label: "Yeastar PBX Sync Logs" },
  { key: "asterisk-logs", label: "Asterisk VoIP Call Logs" },
  { key: "sms-logs", label: "All SMS Delivery Logs" },
  { key: "external-payments", label: "External Payments Report" },
]

export default function PlatformCustomizationPage() {
  const { isPlatformSuperAdmin, loading: authLoading } = useAuth()
  const { refreshCustomization } = usePlatformCustomization()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [selectedIspId, setSelectedIspId] = useState<string>("")
  const [isps, setIsps] = useState<IspRecord[]>([])
  const [services, setServices] = useState<ServiceRecord[]>([])
  const [allPermissions, setAllPermissions] = useState<PermissionRecord[]>([])
  const [reportColumnsCatalog, setReportColumnsCatalog] = useState<ReportColumnsCatalog>({})
  const [pageSectionsCatalog, setPageSectionsCatalog] = useState<PageSectionsCatalog>({})

  const [config, setConfig] = useState<PlatformCustomizationConfig>({
    serviceNameOverride: null,
    hiddenMenus: [],
    hiddenSubmenus: [],
    hiddenPages: [],
    renamedMenus: {},
    renamedSubmenus: {},
    pageContentOverrides: {},
    serviceLabels: {},
    permittedPageItems: {},
    disabledPermissions: [],
    reportColumns: {},
  })

  const [newPagePath, setNewPagePath] = useState("")
  const [overrideRoute, setOverrideRoute] = useState("/reports")
  const [permSearch, setPermSearch] = useState("")
  const [selectedColumnReportKey, setSelectedColumnReportKey] = useState("invoices")

  const loadConfig = useCallback(async (ispIdOverride?: string) => {
    setLoading(true)
    try {
      const qs = ispIdOverride ? `?ispId=${ispIdOverride}` : ""
      const res = await apiRequest<{
        success: boolean
        data: {
          ispId: number
          config: PlatformCustomizationConfig
          services: ServiceRecord[]
          isps: IspRecord[]
          allPermissions?: PermissionRecord[]
          reportColumnsCatalog?: ReportColumnsCatalog
          pageSectionsCatalog?: PageSectionsCatalog
        }
      }>(`/platform-customization${qs}`)

      if (res?.data) {
        setSelectedIspId(String(res.data.ispId))
        setConfig({
          serviceNameOverride: res.data.config.serviceNameOverride || null,
          hiddenMenus: res.data.config.hiddenMenus || [],
          hiddenSubmenus: res.data.config.hiddenSubmenus || [],
          hiddenPages: res.data.config.hiddenPages || [],
          renamedMenus: res.data.config.renamedMenus || {},
          renamedSubmenus: res.data.config.renamedSubmenus || {},
          pageContentOverrides: res.data.config.pageContentOverrides || {},
          serviceLabels: res.data.config.serviceLabels || {},
          permittedPageItems: res.data.config.permittedPageItems || {},
          disabledPermissions: res.data.config.disabledPermissions || [],
          reportColumns: res.data.config.reportColumns || {},
        })
        setServices(res.data.services || [])
        setIsps(res.data.isps || [])
        setAllPermissions(res.data.allPermissions || [])
        setReportColumnsCatalog(res.data.reportColumnsCatalog || {})
        setPageSectionsCatalog(res.data.pageSectionsCatalog || {})
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Platform Setup")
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

  const handleSave = async () => {
    setSaving(true)
    try {
      await apiRequest("/platform-customization", {
        method: "PUT",
        body: JSON.stringify({
          ispId: Number(selectedIspId),
          serviceNameOverride: config.serviceNameOverride,
          config,
        }),
      })
      toast.success("Platform Setup saved. All menus, pages, permissions, report columns & sections updated.")
      await refreshCustomization()
      window.dispatchEvent(new Event("platform-customization-updated"))
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Platform Setup")
    } finally {
      setSaving(false)
    }
  }

  const toggleArrayValue = (
    key: "hiddenMenus" | "hiddenSubmenus" | "hiddenPages" | "disabledPermissions",
    val: string
  ) => {
    setConfig((prev) => {
      const list = prev[key] || []
      const exists = list.includes(val)
      return {
        ...prev,
        [key]: exists ? list.filter((item) => item !== val) : [...list, val],
      }
    })
  }

  const togglePermittedPageItem = (pageKey: string, itemKey: string, catalogKeys: string[]) => {
    setConfig((prev) => {
      const current = prev.permittedPageItems?.[pageKey]
      const activeList = Array.isArray(current) && current.length > 0 ? current : catalogKeys
      const next = activeList.includes(itemKey)
        ? activeList.filter((k) => k !== itemKey)
        : [...activeList, itemKey]
      return {
        ...prev,
        permittedPageItems: {
          ...prev.permittedPageItems,
          [pageKey]: next,
        },
      }
    })
  }

  const toggleReportColumn = (reportKey: string, colKey: string) => {
    const allCols = (reportColumnsCatalog[reportKey]?.columns || []).map((c) => c.key)
    setConfig((prev) => {
      const current = prev.reportColumns?.[reportKey]
      const activeList = Array.isArray(current) && current.length > 0 ? current : allCols
      const next = activeList.includes(colKey)
        ? activeList.filter((c) => c !== colKey)
        : [...activeList, colKey]
      return {
        ...prev,
        reportColumns: {
          ...prev.reportColumns,
          [reportKey]: next,
        },
      }
    })
  }

  const groupedPermissions = useMemo(() => {
    const q = permSearch.trim().toLowerCase()
    const map = new Map<string, PermissionRecord[]>()
    for (const p of allPermissions) {
      if (q) {
        const hay = `${p.name} ${p.description || ""} ${p.menuName || ""}`.toLowerCase()
        if (!hay.includes(q)) continue
      }
      const group = (p.menuName || "general").replace(/_/g, " ")
      if (!map.has(group)) map.set(group, [])
      map.get(group)!.push(p)
    }
    return Array.from(map.entries())
  }, [allPermissions, permSearch])

  if (authLoading || loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Loading Platform Setup...</span>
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
            Platform Setup is hidden and exclusively available to the Software Team Super Admin account.
          </p>
        </CardContainer>
      </DashboardLayout>
    )
  }

  const currentOverride = config.pageContentOverrides?.[overrideRoute] || {}
  const activeColReport = reportColumnsCatalog[selectedColumnReportKey]
  const activeReportColsConfig = config.reportColumns?.[selectedColumnReportKey]
  const allColsEnabledForSelected = !Array.isArray(activeReportColsConfig) || activeReportColsConfig.length === 0

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Platform Setup (Software Team)"
          description="Control global service names, menus & submenus, page visibility, in-page permissions across every module, allowed report columns, page sections, and dynamic custom reports."
          actions={[
            {
              label: saving ? "Saving..." : "Save All Changes",
              onClick: handleSave,
              icon: saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />,
            },
          ]}
        />

        {/* Quick Links to Super Admin Dedicated Tools + ISP Selector */}
        <CardContainer className="p-4 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-500" />
              <div>
                <div className="text-sm font-semibold">Target ISP Configuration</div>
                <div className="text-xs text-muted-foreground">
                  Changes apply immediately to all admins and staff in the selected ISP (Software Team Super Admin always retains full access).
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/super-admin/dynamic-reports">
                <Button type="button" variant="outline" size="sm" className="gap-1.5">
                  <BarChart3 className="h-4 w-4" /> Dynamic Report Builder
                </Button>
              </Link>
              <Link href="/super-admin/software-email">
                <Button type="button" variant="outline" size="sm" className="gap-1.5">
                  <Mail className="h-4 w-4" /> Support Email Setup
                </Button>
              </Link>
              {isps.length > 0 && (
                <Select
                  value={selectedIspId}
                  onValueChange={(val) => {
                    setSelectedIspId(val)
                    loadConfig(val)
                  }}
                >
                  <SelectTrigger className="w-[240px]">
                    <SelectValue placeholder="Select ISP" />
                  </SelectTrigger>
                  <SelectContent>
                    {isps.map((isp) => (
                      <SelectItem key={isp.id} value={String(isp.id)}>
                        {isp.companyName} (#{isp.id})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        </CardContainer>

        <Tabs defaultValue="services" className="space-y-4">
          <TabsList className="flex flex-wrap h-auto gap-1">
            <TabsTrigger value="services" className="gap-1.5">
              <Server className="h-4 w-4" /> Service Names &amp; Branding
            </TabsTrigger>
            <TabsTrigger value="menus" className="gap-1.5">
              <Layers className="h-4 w-4" /> Menus &amp; Submenus
            </TabsTrigger>
            <TabsTrigger value="pages" className="gap-1.5">
              <EyeOff className="h-4 w-4" /> Pages &amp; Content Overrides
            </TabsTrigger>
            <TabsTrigger value="permissions" className="gap-1.5">
              <Lock className="h-4 w-4" /> In-Page Permissions ({allPermissions.length})
            </TabsTrigger>
            <TabsTrigger value="permitted" className="gap-1.5">
              <FileText className="h-4 w-4" /> Reports, Columns &amp; Sections
            </TabsTrigger>
          </TabsList>

          {/* 1. SERVICE NAMES & BRANDING */}
          <TabsContent value="services" className="space-y-4">
            <CardContainer className="p-5 space-y-4">
              <div>
                <h3 className="text-base font-semibold">Platform / Service Display Name</h3>
                <p className="text-xs text-muted-foreground">
                  Override the primary application/service name shown in the sidebar header and browser title.
                </p>
              </div>
              <div className="max-w-md space-y-1.5">
                <Label htmlFor="service-name-override">Custom Platform / Service Name</Label>
                <Input
                  id="service-name-override"
                  value={config.serviceNameOverride || ""}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, serviceNameOverride: e.target.value || null }))
                  }
                  placeholder="Leave blank to use default ISP Company Name"
                />
              </div>
            </CardContainer>

            <CardContainer className="p-5 space-y-4">
              <div>
                <h3 className="text-base font-semibold">3rd-Party &amp; Catalog Service Names</h3>
                <p className="text-xs text-muted-foreground">
                  Rename any integrated service label across Service Catalog, Status Dashboard, and Menus.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {services.map((svc) => (
                  <div key={svc.id} className="rounded-lg border p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{svc.code}</span>
                      <Badge variant="outline" className="text-[10px]">{svc.category}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">Default: {svc.name}</div>
                    <Input
                      value={config.serviceLabels?.[svc.code] || ""}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          serviceLabels: { ...prev.serviceLabels, [svc.code]: e.target.value },
                        }))
                      }
                      placeholder={svc.name}
                    />
                  </div>
                ))}
              </div>
            </CardContainer>
          </TabsContent>

          {/* 2. MENUS & SUBMENUS */}
          <TabsContent value="menus" className="space-y-4">
            <CardContainer className="p-5 space-y-4">
              <div>
                <h3 className="text-base font-semibold">Sidebar Menus &amp; Submenus (All Modules)</h3>
                <p className="text-xs text-muted-foreground">
                  Hide/show or rename every menu and submenu item across the application.
                </p>
              </div>

              <div className="space-y-4">
                {SIDEBAR_MENUS_CATALOG.map((menu) => {
                  const isHidden = config.hiddenMenus.includes(menu.title)
                  return (
                    <div key={menu.title} className="rounded-xl border p-4 space-y-3">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3">
                          <Switch
                            checked={!isHidden}
                            onCheckedChange={() => toggleArrayValue("hiddenMenus", menu.title)}
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm">{menu.title}</span>
                              <Badge variant="secondary" className="text-[10px]">{menu.category}</Badge>
                              {isHidden && <Badge variant="destructive" className="text-[10px]">Hidden</Badge>}
                            </div>
                          </div>
                        </div>
                        <div className="w-full sm:w-72">
                          <Input
                            value={config.renamedMenus?.[menu.title] || ""}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                renamedMenus: { ...prev.renamedMenus, [menu.title]: e.target.value },
                              }))
                            }
                            placeholder={`Rename "${menu.title}"`}
                          />
                        </div>
                      </div>

                      {menu.submenus && menu.submenus.length > 0 && (
                        <div className="grid grid-cols-1 gap-2 border-t pt-3 md:grid-cols-2 lg:grid-cols-3">
                          {menu.submenus.map((sub) => {
                            const subHidden = config.hiddenSubmenus.includes(sub.href)
                            return (
                              <div key={sub.href} className="flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2">
                                <Switch
                                  checked={!subHidden}
                                  onCheckedChange={() => toggleArrayValue("hiddenSubmenus", sub.href)}
                                />
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="truncate text-xs font-medium">
                                    {sub.title}{" "}
                                    <span className="font-mono text-[10px] text-muted-foreground">({sub.href})</span>
                                  </div>
                                  <Input
                                    className="h-7 text-xs"
                                    value={config.renamedSubmenus?.[sub.href] || ""}
                                    onChange={(e) =>
                                      setConfig((prev) => ({
                                        ...prev,
                                        renamedSubmenus: {
                                          ...prev.renamedSubmenus,
                                          [sub.href]: e.target.value,
                                        },
                                      }))
                                    }
                                    placeholder={sub.title}
                                  />
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </CardContainer>
          </TabsContent>

          {/* 3. HIDDEN PAGES & CONTENT OVERRIDES */}
          <TabsContent value="pages" className="space-y-4">
            <CardContainer className="p-5 space-y-4">
              <div>
                <h3 className="text-base font-semibold">Block / Hide Specific Pages (URL Route Guard)</h3>
                <p className="text-xs text-muted-foreground">
                  Hidden pages are removed from navigation AND blocked if anyone opens their URL directly or calls their report API.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {QUICK_PAGE_PATHS.map((quickPath) => {
                  const active = config.hiddenPages.includes(quickPath)
                  return (
                    <Button
                      key={quickPath}
                      type="button"
                      size="sm"
                      variant={active ? "destructive" : "outline"}
                      onClick={() => toggleArrayValue("hiddenPages", quickPath)}
                    >
                      {active ? <EyeOff className="mr-1.5 h-3.5 w-3.5" /> : <Eye className="mr-1.5 h-3.5 w-3.5" />}
                      {quickPath}
                    </Button>
                  )
                })}
              </div>

              <div className="flex gap-2 max-w-md pt-2">
                <Input
                  value={newPagePath}
                  onChange={(e) => setNewPagePath(e.target.value)}
                  placeholder="/custom/route/to-hide"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const clean = newPagePath.trim()
                    if (!clean.startsWith("/")) {
                      toast.error("Path must start with /")
                      return
                    }
                    if (!config.hiddenPages.includes(clean)) {
                      toggleArrayValue("hiddenPages", clean)
                    }
                    setNewPagePath("")
                  }}
                >
                  <Plus className="mr-1.5 h-4 w-4" /> Add Hidden Route
                </Button>
              </div>

              {config.hiddenPages.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {config.hiddenPages.map((p) => (
                    <Badge key={p} variant="destructive" className="gap-1.5 px-2.5 py-1">
                      {p}
                      <button type="button" onClick={() => toggleArrayValue("hiddenPages", p)}>
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </CardContainer>

            <CardContainer className="p-5 space-y-4">
              <div>
                <h3 className="text-base font-semibold">Edit Page Content / Header Override</h3>
                <p className="text-xs text-muted-foreground">
                  Modify the page title, subtitle/description, or notice banner for any route.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Target Route Path</Label>
                  <Input
                    value={overrideRoute}
                    onChange={(e) => setOverrideRoute(e.target.value)}
                    placeholder="/reports"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Custom Page Title</Label>
                  <Input
                    value={currentOverride.title || ""}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        pageContentOverrides: {
                          ...prev.pageContentOverrides,
                          [overrideRoute]: { ...currentOverride, title: e.target.value },
                        },
                      }))
                    }
                    placeholder="Override heading"
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label>Custom Page Description</Label>
                  <Input
                    value={currentOverride.description || ""}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        pageContentOverrides: {
                          ...prev.pageContentOverrides,
                          [overrideRoute]: { ...currentOverride, description: e.target.value },
                        },
                      }))
                    }
                    placeholder="Override page subtitle/description"
                  />
                </div>
              </div>
            </CardContainer>
          </TabsContent>

          {/* 4. IN-PAGE PERMISSIONS & CONTROLS (EVERY PAGE & ACTION) */}
          <TabsContent value="permissions" className="space-y-4">
            <CardContainer className="p-5 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-semibold">
                    In-Page Permissions &amp; Feature Controls (Enforced Globally Across ISP)
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Switch OFF any permission here to hide its UI buttons/tabs/sections inside pages AND block its API even for ISP Administrators. Software Team Super Admin retains full access.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">
                    {config.disabledPermissions.length} disabled
                  </Badge>
                  {config.disabledPermissions.length > 0 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setConfig((prev) => ({ ...prev, disabledPermissions: [] }))}
                    >
                      <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Re-Enable All
                    </Button>
                  )}
                </div>
              </div>

              <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={permSearch}
                  onChange={(e) => setPermSearch(e.target.value)}
                  placeholder="Search permissions (e.g. customer, report, finance, tab_, nav_)..."
                  className="pl-9"
                />
              </div>

              <div className="space-y-4">
                {groupedPermissions.map(([groupName, perms]) => (
                  <div key={groupName} className="rounded-xl border p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-semibold capitalize">{groupName}</div>
                      <Badge variant="outline" className="text-[11px]">{perms.length} permissions</Badge>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {perms.map((perm) => {
                        const isDisabled = config.disabledPermissions.includes(perm.name)
                        return (
                          <div
                            key={perm.id}
                            className={`flex items-center justify-between rounded-lg border px-3 py-2 ${
                              isDisabled ? "border-destructive/40 bg-destructive/5" : ""
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <div className="truncate font-mono text-xs font-medium">{perm.name}</div>
                              {perm.description && (
                                <div className="truncate text-[11px] text-muted-foreground">
                                  {perm.description}
                                </div>
                              )}
                            </div>
                            <Switch
                              checked={!isDisabled}
                              onCheckedChange={() => toggleArrayValue("disabledPermissions", perm.name)}
                            />
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </CardContainer>
          </TabsContent>

          {/* 5. REPORTS, ALLOWED COLUMNS & IN-PAGE SECTIONS */}
          <TabsContent value="permitted" className="space-y-6">
            {/* 5A: Permitted Report Types inside /reports */}
            <CardContainer className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold">Permitted Report Types Inside General Reports Hub (/reports)</h3>
                  <p className="text-xs text-muted-foreground">
                    Restrict which report types appear and can be downloaded inside `/reports` (enforced on both UI and Backend API).
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      permittedPageItems: { ...prev.permittedPageItems, reports: [] },
                    }))
                  }
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset (Allow All)
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {REPORT_TYPES_CATALOG.map((rep) => {
                  const list = config.permittedPageItems?.reports
                  const enabled = !Array.isArray(list) || list.length === 0 || list.includes(rep.key)
                  return (
                    <div key={rep.key} className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                      <div className="min-w-0 pr-2">
                        <div className="truncate text-sm font-medium">{rep.label}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">{rep.key}</div>
                      </div>
                      <Switch
                        checked={enabled}
                        onCheckedChange={() =>
                          togglePermittedPageItem(
                            "reports",
                            rep.key,
                            REPORT_TYPES_CATALOG.map((r) => r.key)
                          )
                        }
                      />
                    </div>
                  )
                })}
              </div>
            </CardContainer>

            {/* 5B: Allowed Report Columns per Report Type */}
            <CardContainer className="p-5 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <Columns className="h-4 w-4 text-primary" />
                  <div>
                    <h3 className="text-base font-semibold">Allowed Report Columns (Per Report Type)</h3>
                    <p className="text-xs text-muted-foreground">
                      Control which columns users can view in tables or export in Excel/CSV/PDF (enforced across UI &amp; Backend API).
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Select value={selectedColumnReportKey} onValueChange={setSelectedColumnReportKey}>
                    <SelectTrigger className="w-[260px]">
                      <SelectValue placeholder="Choose report type" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(reportColumnsCatalog).map(([key, meta]) => (
                        <SelectItem key={key} value={key}>
                          {meta.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        reportColumns: { ...prev.reportColumns, [selectedColumnReportKey]: [] },
                      }))
                    }
                  >
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Allow All Columns
                  </Button>
                </div>
              </div>

              {activeColReport && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                  {activeColReport.columns.map((col) => {
                    const enabled = allColsEnabledForSelected || activeReportColsConfig!.includes(col.key)
                    return (
                      <div key={col.key} className="flex items-center justify-between rounded-lg border px-3 py-2">
                        <div className="min-w-0 pr-2">
                          <div className="truncate text-sm font-medium">{col.label}</div>
                          <div className="font-mono text-[11px] text-muted-foreground">{col.key}</div>
                        </div>
                        <Switch
                          checked={enabled}
                          onCheckedChange={() => toggleReportColumn(selectedColumnReportKey, col.key)}
                        />
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContainer>

            {/* 5C: Inside Dedicated Report Pages & Dashboard Widgets */}
            <CardContainer className="p-5 space-y-5">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-primary" />
                <div>
                  <h3 className="text-base font-semibold">
                    Inside Report Pages &amp; Dashboard Components Visibility
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Hide/show individual KPI summaries, breakdowns, action buttons, and widgets inside `/reports/invoices`, `/reports/collection`, `/leads/reports`, `/reports/custom`, and Dashboard pages.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {Object.entries(pageSectionsCatalog).map(([pageKey, group]) => {
                  const currentList = config.permittedPageItems?.[pageKey]
                  const allOn = !Array.isArray(currentList) || currentList.length === 0
                  const allItemKeys = group.items.map((i) => i.key)
                  return (
                    <div key={pageKey} className="rounded-xl border p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-semibold">{group.label}</div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              permittedPageItems: { ...prev.permittedPageItems, [pageKey]: [] },
                            }))
                          }
                        >
                          <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset (Allow All)
                        </Button>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {group.items.map((item) => {
                          const enabled = allOn || currentList!.includes(item.key)
                          return (
                            <div key={item.key} className="flex items-center justify-between rounded-lg bg-muted/30 border px-3 py-2">
                              <div className="min-w-0 pr-2">
                                <div className="truncate text-xs font-medium">{item.label}</div>
                                <div className="font-mono text-[10px] text-muted-foreground">{item.key}</div>
                              </div>
                              <Switch
                                checked={enabled}
                                onCheckedChange={() => togglePermittedPageItem(pageKey, item.key, allItemKeys)}
                              />
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            </CardContainer>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}
