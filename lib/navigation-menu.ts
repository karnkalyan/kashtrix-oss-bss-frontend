"use client"

import type React from "react"
import { useMemo } from "react"
import {
  HelpCircle,
  Settings,
  Users,
  FileText,
  Phone,
  Package,
  Router,
  CreditCard,
  ListChecks,
  Shield,
  Activity,
  Cpu,
  MessageSquare,
  Server,
  Cable,
  Receipt,
  Coins,
  Crown,
  UserPlus,
  Building,
  RefreshCw,
  Globe,
  Mail,
  KeyRound,
} from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { usePlatformCustomization } from "@/contexts/PlatformCustomizationContext"
import { useThemeTemplate } from "@/contexts/ThemeTemplateContext"

export type NavSubMenuItem = {
  title: string
  href: string
  permission?: string | string[]
}

export type NavMenuItem = {
  title: string
  canonicalTitle?: string
  icon: React.ElementType
  href?: string
  submenu?: NavSubMenuItem[]
  highlight?: boolean
  exactMatch?: boolean
  permission?: string | string[]
}

export type NavMenuCategory = {
  category: string
  canonicalCategory?: string
  items: NavMenuItem[]
}

export const MENU_CATEGORIES: NavMenuCategory[] = [
  {
    category: "Main",
    items: [
      {
        title: "Dashboards",
        icon: Activity,
        permission: [
          "dashboard_overview",
          "dashboard_realtime",
          "dashboard_main",
          "dashboard_today",
          "dashboard_customer",
          "dashboard_expiring",
          "dashboard_finance",
          "dashboard_nas",
          "dashboard_system_info",
          "dashboard_tickets",
          "dashboard_tasks",
          "dashboard_billing",
        ],
        submenu: [
          { title: "Overview", href: "/dashboard/overview", permission: "dashboard_overview" },
          { title: "Real-Time Monitoring", href: "/dashboard/real-time", permission: "dashboard_realtime" },
          { title: "Main Dashboard", href: "/dashboards/main", permission: "dashboard_main" },
          { title: "Today's Dashboard", href: "/dashboards/today", permission: "dashboard_today" },
          { title: "Customer Dashboard", href: "/dashboards/customer", permission: "dashboard_customer" },
          { title: "Expiring Dashboard", href: "/dashboards/expiring", permission: "dashboard_expiring" },
          { title: "Finance Dashboard", href: "/dashboards/finance", permission: "dashboard_finance" },
          { title: "NAS Dashboard", href: "/dashboards/nas", permission: "dashboard_nas" },
          { title: "System Information", href: "/dashboards/system-information", permission: "dashboard_system_info" },
          { title: "Ticket Dashboard", href: "/dashboards/tickets", permission: "dashboard_tickets" },
          { title: "Task Dashboard", href: "/dashboards/tasks", permission: "dashboard_tasks" },
          { title: "Billing Dashboard", href: "/dashboards/billing", permission: "dashboard_billing" },
        ],
      },
    ],
  },
  {
    category: "Management",
    items: [
      {
        title: "Administrative Management",
        icon: Shield,
        permission: ["nav_admin_users", "nav_admin_roles", "nav_admin_audit_logs"],
        submenu: [
          { title: "Users", href: "/admin/users", permission: "nav_admin_users" },
          { title: "Roles", href: "/admin/roles", permission: "nav_admin_roles" },
          { title: "Audit Logs", href: "/admin/audit-log", permission: "nav_admin_audit_logs" },
        ],
      },
      {
        title: "Customer Management",
        icon: Users,
        permission: ["customers_list", "customers_create", "nav_customers_import"],
        submenu: [
          { title: "All Customers", href: "/customers/all", permission: "customers_list" },
          { title: "Add New Customer", href: "/customers/new", permission: "customers_create" },
          { title: "Import Customers", href: "/import?type=customers", permission: "nav_customers_import" },
        ],
      },
      {
        title: "Branch Management",
        icon: Building,
        permission: ["nav_branches_list", "nav_branches_import"],
        submenu: [
          { title: "Branches", href: "/branch", permission: "nav_branches_list" },
          { title: "Import Branches", href: "/import?type=branches", permission: "nav_branches_import" },
        ],
      },
      {
        title: "Department Management",
        icon: Building,
        permission: "nav_departments_list",
        submenu: [{ title: "Departments", href: "/department", permission: "nav_departments_list" }],
      },
      {
        title: "Membership Management",
        icon: Crown,
        permission: "nav_membership_list",
        submenu: [{ title: "Membership", href: "/membership", permission: "nav_membership_list" }],
      },
    ],
  },
  {
    category: "Customer Portal",
    items: [
      { title: "Customer Dashboard", icon: Activity, href: "/customer/dashboard", permission: "dashboard_view", exactMatch: true },
      { title: "Router", icon: Router, href: "/customer/router", permission: "dashboard_view", exactMatch: true },
      { title: "Contact Details", icon: Phone, href: "/customer/contact", permission: "dashboard_view", exactMatch: true },
      { title: "Chat", icon: MessageSquare, href: "/messages", permission: "dashboard_view", exactMatch: true },
      { title: "Support Tickets", icon: HelpCircle, href: "/customer/support", permission: "dashboard_view", exactMatch: true },
      { title: "Billing & Invoices", icon: CreditCard, href: "/customer/billing", permission: "dashboard_view", exactMatch: true },
    ],
  },
  {
    category: "Sales & Marketing",
    items: [
      {
        title: "Lead Management (CRM)",
        icon: UserPlus,
        permission: [
          "nav_leads_create",
          "leads_manage",
          "nav_leads_qualified",
          "nav_leads_unqualified",
          "nav_leads_converted",
          "nav_leads_followups",
          "nav_leads_import",
          "nav_leads_reports",
        ],
        submenu: [
          { title: "Create Lead", href: "/leads/create", permission: "nav_leads_create" },
          { title: "Lead Management", href: "/leads", permission: "leads_manage" },
          { title: "Qualified", href: "/leads/qualified", permission: "nav_leads_qualified" },
          { title: "Unqualified", href: "/leads/unqualified", permission: "nav_leads_unqualified" },
          { title: "Converted", href: "/leads/converted", permission: "nav_leads_converted" },
          { title: "Follow-up Tracking", href: "/leads/follow-ups", permission: "nav_leads_followups" },
          { title: "Import Leads", href: "/import?type=leads", permission: "nav_leads_import" },
          { title: "Lead Reports", href: "/leads/reports", permission: "nav_leads_reports" },
        ],
      },
      {
        title: "Existing ISP Migration",
        icon: RefreshCw,
        permission: "nav_existing_isp",
        submenu: [{ title: "Existing ISP Data", href: "/existing-isp", permission: "nav_existing_isp" }],
      },
      {
        title: "SMS Campaign",
        icon: MessageSquare,
        permission: "communication_sms_campaigns",
        href: "/sms-campaign",
      },
    ],
  },
  {
    category: "Network Infrastructure",
    items: [
      {
        title: "TR-069 ACS",
        icon: Cpu,
        permission: "nav_tr069",
        submenu: [{ title: "TR-069 Management", href: "/tr069", permission: "nav_tr069" }],
      },
      {
        title: "NAS Management",
        icon: Server,
        permission: ["nav_nas_list", "nav_nas_create"],
        submenu: [
          { title: "NAS Servers", href: "/nas", permission: "nav_nas_list" },
          { title: "Add NAS", href: "/nas/new", permission: "nav_nas_create" },
        ],
      },
      {
        title: "Live Active Sessions",
        icon: Activity,
        href: "/radius/sessions",
        permission: ["customer_read", "nav_disconnect_sessions", "nav_nas_list"],
      },
      {
        title: "NOC Live Topology",
        icon: Router,
        href: "/network/topology",
        permission: ["dashboard_view", "devices_view", "olt_read"],
      },
      {
        title: "Disconnect Sessions",
        icon: Server,
        href: "/radius/disconnect",
        permission: "nav_disconnect_sessions",
      },
    ],
  },
  {
    category: "Access Networks",
    items: [
      {
        title: "Fiber Management",
        icon: Cable,
        permission: ["nav_fiber_networks", "nav_fiber_map", "nav_fiber_service", "nav_fiber_olt", "nav_fiber_splitters"],
        submenu: [
          { title: "Fiber Networks", href: "/fiber/networks", permission: "nav_fiber_networks" },
          { title: "Fiber Map", href: "/fiber/map", permission: "nav_fiber_map" },
          { title: "Fiber Service", href: "/fiber/service", permission: "nav_fiber_service" },
          { title: "OLT Management", href: "/fiber/olt", permission: "nav_fiber_olt" },
          { title: "Get Splitters", href: "/fiber/splitters/nearby", permission: "nav_fiber_splitters" },
        ],
      },
      {
        title: "Inventory Management",
        icon: Package,
        permission: [
          "nav_inventory_assign",
          "nav_inventory_add",
          "nav_inventory_bulk",
          "nav_inventory_import",
          "nav_inventory_requisition",
          "nav_inventory_stock_out",
          "nav_inventory_stock_receive",
          "nav_inventory_lifecycle",
          "nav_inventory_vendors",
          "inventory_assigned",
          "nav_finance_requests",
        ],
        submenu: [
          { title: "Assign Inventory", href: "/inventory", permission: "nav_inventory_assign" },
          { title: "Add Inventory", href: "/inventory/add", permission: "nav_inventory_add" },
          { title: "Bulk Inventory", href: "/inventory/bulk", permission: "nav_inventory_bulk" },
          { title: "Import Inventory", href: "/inventory/import", permission: "nav_inventory_import" },
          { title: "Stock Requisition", href: "/inventory/requisitions", permission: ["nav_inventory_requisition", "nav_finance_requests"] },
          { title: "Stock Out", href: "/inventory/stock-out", permission: "nav_inventory_stock_out" },
          { title: "Stock Receive", href: "/inventory/stock-receive", permission: "nav_inventory_stock_receive" },
          { title: "Device Lifecycle", href: "/inventory/lifecycle", permission: "nav_inventory_lifecycle" },
          { title: "Vendor", href: "/vendors", permission: "nav_inventory_vendors" },
        ],
      },
      {
        title: "Drum Management",
        icon: Cable,
        permission: ["nav_drums_list", "nav_drums_assignments"],
        submenu: [
          { title: "Drums", href: "/drums", permission: "nav_drums_list" },
          { title: "Drum Assignments", href: "/drums/assignments", permission: "nav_drums_assignments" },
        ],
      },
    ],
  },
  {
    category: "Services",
    items: [
      {
        title: "3rd Party Services",
        icon: ListChecks,
        permission: [
          "nav_services_catalog",
          "nav_services_settings",
          "nav_services_add",
          "nav_services_nettv",
          "nav_services_accounting",
          "nav_services_tshul",
          "nav_services_nepurix",
          "nav_services_radius",
          "nav_services_esewa",
          "nav_services_aakashsms",
          "nav_voip",
          "nav_yeastar",
          "nav_asterisk",
        ],
        submenu: [
          { title: "Service Catalog", href: "/services", permission: "nav_services_catalog" },
          { title: "Service Settings", href: "/services/settings", permission: "nav_services_settings" },
          { title: "Add Service", href: "/services/add", permission: "nav_services_add" },
          { title: "NetTV Service", href: "/nettv", permission: "nav_services_nettv" },
          { title: "Accounting Service", href: "/accounting", permission: ["nav_services_accounting", "nav_services_tshul", "nav_services_nepurix"] },
          { title: "Radius Service", href: "/radius", permission: "nav_services_radius" },
          { title: "eSewa Transactions", href: "/services/esewa", permission: "nav_services_esewa" },
          { title: "NEPALPAY QR Transactions", href: "/services/nepalpay", permission: "nav_services_esewa" },
          { title: "Aakash SMS Setup", href: "/services/aakashsms", permission: "nav_services_aakashsms" },
          { title: "VoIP / PBX Service", href: "/voip", permission: ["nav_voip", "nav_yeastar", "nav_asterisk"] },
        ],
      },
      {
        title: "External Payment API Requests",
        icon: Globe,
        href: "/externalpayment",
        permission: "nav_external_payment",
      },
    ],
  },
  {
    category: "Finance",
    items: [
      {
        title: "Billing",
        icon: Receipt,
        permission: ["nav_finance_invoices", "nav_finance_invoice_ranges", "nav_finance_recharge", "nav_finance_renewal"],
        submenu: [
          { title: "Invoices", href: "/finance/invoices", permission: "nav_finance_invoices" },
          { title: "Billing Invoices Report", href: "/reports/invoices", permission: ["nav_reports_invoices", "nav_reports"] },
          { title: "Invoice Ranges", href: "/finance/invoice-ranges", permission: "nav_finance_invoice_ranges" },
          { title: "Recharge", href: "/finance/recharge", permission: "nav_finance_recharge" },
          { title: "Renewal", href: "/finance/renew", permission: "nav_finance_renewal" },
        ],
      },
      {
        title: "Wallet & Transfers",
        icon: Coins,
        permission: ["nav_finance_company_wallet", "nav_finance_org_wallet", "nav_finance_branch_wallet", "nav_finance_wallet_transactions"],
        submenu: [
          { title: "Company Wallet", href: "/finance/wallet/company", permission: "nav_finance_company_wallet" },
          { title: "Organization Wallets", href: "/finance/wallet/organizations", permission: "nav_finance_org_wallet" },
          { title: "Branch Transfers", href: "/finance/wallet/branches", permission: "nav_finance_branch_wallet" },
          { title: "Wallet Transactions", href: "/finance/wallet/transactions", permission: "nav_finance_wallet_transactions" },
        ],
      },
    ],
  },
  {
    category: "Operations",
    items: [
      {
        title: "Task Management",
        icon: ListChecks,
        permission: "tasks_manage",
        submenu: [{ title: "Tasks", href: "/tasks", permission: "tasks_manage" }],
      },
    ],
  },
  {
    category: "Support",
    items: [
      {
        title: "Support Tickets",
        icon: HelpCircle,
        permission: ["tickets_manage", "nav_tickets_create", "nav_support_software_forum"],
        submenu: [
          { title: "Support Tickets", href: "/tickets", permission: "tickets_manage" },
          { title: "Create Ticket", href: "/tickets/create", permission: "nav_tickets_create" },
          { title: "Software Support Forum", href: "/support/software-forum", permission: "nav_support_software_forum" },
        ],
      },
    ],
  },
  {
    category: "System",
    items: [
      {
        title: "Settings",
        icon: Settings,
        permission: ["nav_settings_system", "nav_settings_package", "nav_settings_import"],
        submenu: [
          { title: "System Settings", href: "/master-settings", permission: "nav_settings_system" },
          { title: "SMS & Email Events", href: "/settings/notification-events", permission: "nav_settings_system" },
          { title: "Package Settings", href: "/dashboard/settings", permission: "nav_settings_package" },
          { title: "Data Import Hub", href: "/import", permission: "nav_settings_import" },
          { title: "Temp Collection Import", href: "/import/temp-collection", permission: "nav_settings_import" },
        ],
      },
      {
        title: "Reports",
        icon: FileText,
        permission: ["nav_reports_invoices", "nav_reports_collection", "nav_reports_general"],
        submenu: [
          { title: "Billing Invoices Report", href: "/reports/invoices", permission: "nav_reports_invoices" },
          { title: "Collection & Recharge Report", href: "/reports/collection", permission: "nav_reports_collection" },
          { title: "General Reports", href: "/reports", permission: "nav_reports_general" },
        ],
      },
      {
        title: "Audit Logs",
        icon: Shield,
        permission: "nav_system_audit_logs",
        href: "/admin/audit-log",
      },
      {
        title: "Communications",
        icon: MessageSquare,
        permission: [
          "communication_messaging",
          "communication_webmail",
          "nav_comm_templates",
          "communication_notifications",
          "communication_notices",
          "nav_comm_push",
        ],
        submenu: [
          { title: "Messaging", href: "/messages", permission: "communication_messaging" },
          { title: "Webmail", href: "/mail", permission: "communication_webmail" },
          { title: "Mail & SMS Templates", href: "/mail/templates", permission: "nav_comm_templates" },
          { title: "Notifications", href: "/notifications", permission: "communication_notifications" },
          { title: "Notices", href: "/notices", permission: "communication_notices" },
          { title: "Push Notifications", href: "/notifications/push", permission: "nav_comm_push" },
        ],
      },
    ],
  },
]

export function useResolvedNavigation(): NavMenuCategory[] {
  const { user, hasPermission, isPlatformSuperAdmin } = useAuth()
  const { isMenuHidden, isSubmenuHidden, getMenuLabel, getSubmenuLabel } = usePlatformCustomization()
  const { template } = useThemeTemplate()

  return useMemo(() => {
    if (!user) return []
    const canAccess = (permission?: string | string[]) => {
      if (!permission) return true
      return Array.isArray(permission) ? permission.some((item) => hasPermission(item)) : hasPermission(permission)
    }

    const roleName = typeof user?.role === "string" ? user.role : user?.role?.name || ""
    const roleClean = roleName.trim().toLowerCase()
    const isCustomer = roleClean === "customer"
    const isFieldStaff = roleClean.includes("field staff")
    const isBranchScopedUser = Boolean(user?.branchId) || roleClean.includes("branch")
    const isCompanyWalletAdmin =
      isPlatformSuperAdmin ||
      (!isCustomer &&
        !isBranchScopedUser &&
        ([
          "administrator",
          "admin",
          "super admin",
          "superadmin",
          "isp_admin",
          "isp admin",
          "global manager",
          "global finance",
          "finance",
          "account",
          "accounts",
          "accountant",
        ].includes(roleClean) ||
          hasPermission("nav_finance_company_wallet")))

    const roleMenuCategories = isFieldStaff
      ? MENU_CATEGORIES.map((category) => ({
          ...category,
          items: category.items.map((item) =>
            category.category === "Access Networks" && item.title === "Inventory Management"
              ? {
                  ...item,
                  submenu: [
                    ...(item.submenu || []),
                    { title: "My Assigned Items", href: "/inventory/assigned", permission: "inventory_assigned" },
                  ],
                }
              : item
          ),
        }))
      : MENU_CATEGORIES

    // Bucket permitted items by canonical category (applying template menuCategoryOverrides!)
    const bucketOrder: string[] = []
    const buckets = new Map<string, NavMenuItem[]>()

    for (const category of roleMenuCategories) {
      const items = category.category === "Customer Portal" && !isCustomer ? [] : category.items
      for (const item of items) {
        if (!isPlatformSuperAdmin && isMenuHidden(item.title)) continue
        if (!isPlatformSuperAdmin && item.href && isSubmenuHidden(item.href)) continue

        const customMenuLabel = getMenuLabel(item.title)
        const resolvedTitle =
          customMenuLabel !== item.title ? customMenuLabel : template.menuLabels[item.title] || item.title

        let resolvedItem: NavMenuItem | null = null
        if (item.submenu) {
          const filteredSubmenu = item.submenu
            .filter((sub) => {
              const isCustomerView = sub.href.startsWith("/customer/")
              if (isCustomerView && !isCustomer) return false
              if (!isCustomerView && isCustomer) return false
              if (sub.href === "/finance/wallet/company" && !isCompanyWalletAdmin) return false
              if (!isPlatformSuperAdmin && isSubmenuHidden(sub.href)) return false
              return canAccess(sub.permission)
            })
            .map((sub) => {
              const customSubLabel = getSubmenuLabel(sub.href, sub.title)
              return {
                ...sub,
                title:
                  customSubLabel !== sub.title ? customSubLabel : template.submenuLabels[sub.href] || sub.title,
              }
            })

          if (filteredSubmenu.length === 0) continue
          resolvedItem = { ...item, canonicalTitle: item.title, title: resolvedTitle, submenu: filteredSubmenu }
        } else {
          const isCustomerPortalItem = item.href?.startsWith("/customer/")
          if (isCustomerPortalItem && !isCustomer) continue
          if (!isCustomerPortalItem && isCustomer) continue
          if (!canAccess(item.permission)) continue
          resolvedItem = { ...item, canonicalTitle: item.title, title: resolvedTitle }
        }

        const targetCat = template.menuCategoryOverrides?.[item.title] || category.category
        if (!buckets.has(targetCat)) {
          buckets.set(targetCat, [])
          bucketOrder.push(targetCat)
        }
        buckets.get(targetCat)!.push(resolvedItem)
      }
    }

    const baseCategories: NavMenuCategory[] = bucketOrder
      .map((catKey) => ({
        canonicalCategory: catKey,
        category: catKey,
        items: buckets.get(catKey) || [],
      }))
      .filter((c) => c.items.length > 0)

    const orderedCategories =
      template.categoryOrder.length > 0
        ? [...baseCategories].sort((a, b) => {
            const idxA = template.categoryOrder.indexOf(a.canonicalCategory || a.category)
            const idxB = template.categoryOrder.indexOf(b.canonicalCategory || b.category)
            const rankA = idxA === -1 ? 999 : idxA
            const rankB = idxB === -1 ? 999 : idxB
            return rankA - rankB
          })
        : baseCategories

    const labeledCategories: NavMenuCategory[] = orderedCategories.map((cat) => ({
      ...cat,
      category: template.categoryLabels[cat.canonicalCategory || cat.category] || cat.category,
    }))

    if (isPlatformSuperAdmin) {
      labeledCategories.push({
        canonicalCategory: "Software Team",
        category: "Software Team",
        items: [
          { title: "Support Dashboard", canonicalTitle: "Support Dashboard", icon: MessageSquare, href: "/super-admin/software-support" },
          { title: "Platform Setup", canonicalTitle: "Platform Setup", icon: Crown, href: "/super-admin/customization" },
          { title: "Dynamic Report Builder", canonicalTitle: "Dynamic Report Builder", icon: Activity, href: "/super-admin/dynamic-reports" },
          { title: "Dynamic Custom Reports", canonicalTitle: "Dynamic Custom Reports", icon: FileText, href: "/reports/custom" },
          { title: "Support Email Setup", canonicalTitle: "Support Email Setup", icon: Mail, href: "/super-admin/software-email" },
          { title: "Secure Settings", canonicalTitle: "Secure Settings", icon: Shield, href: "/secure-settings" },
          { title: "License Generator", canonicalTitle: "License Generator", icon: KeyRound, href: "/license-generator" },
        ],
      })
    }

    return labeledCategories
  }, [user, hasPermission, isPlatformSuperAdmin, isMenuHidden, isSubmenuHidden, getMenuLabel, getSubmenuLabel, template])
}
