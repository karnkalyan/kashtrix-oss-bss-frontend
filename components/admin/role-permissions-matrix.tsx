"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Search, Save, Loader2, Shield, AlertCircle, CheckSquare, Square, SlidersHorizontal, LayoutList, RotateCcw } from "lucide-react"
import { motion } from "framer-motion"
import { apiRequest } from "@/lib/api"
import { toast } from "react-hot-toast"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/contexts/AuthContext"

interface Permission {
  id: number
  name: string
  description?: string
  menuName?: string
}

interface PermissionCategory {
  category: string
  permissions: Permission[]
}

interface SidebarSectionGroup {
  category: string
  modules: {
    title: string
    items: { label: string; perms: string[] }[]
  }[]
}

// Exact 1-to-1 mirror of sidebar.tsx categories, menus, and sub-menus
const SIDEBAR_PERMISSION_TREE: SidebarSectionGroup[] = [
  {
    category: "Main",
    modules: [
      {
        title: "Dashboards",
        items: [
          { label: "Overview", perms: ["dashboard_overview"] },
          { label: "Real-Time Monitoring", perms: ["dashboard_realtime"] },
          { label: "Main Dashboard", perms: ["dashboard_main"] },
          { label: "Today's Dashboard", perms: ["dashboard_today"] },
          { label: "Customer Dashboard", perms: ["dashboard_customer"] },
          { label: "Expiring Dashboard", perms: ["dashboard_expiring"] },
          { label: "Finance Dashboard", perms: ["dashboard_finance"] },
          { label: "NAS Dashboard", perms: ["dashboard_nas"] },
          { label: "System Information", perms: ["dashboard_system_info"] },
          { label: "Ticket Dashboard", perms: ["dashboard_tickets"] },
          { label: "Task Dashboard", perms: ["dashboard_tasks"] },
          { label: "Billing Dashboard", perms: ["dashboard_billing"] },
        ],
      },
    ],
  },
  {
    category: "Management",
    modules: [
      {
        title: "Administrative Management",
        items: [
          { label: "Users", perms: ["nav_admin_users"] },
          { label: "Roles", perms: ["nav_admin_roles"] },
          { label: "Audit Logs", perms: ["nav_admin_audit_logs"] },
        ],
      },
      {
        title: "Customer Management",
        items: [
          { label: "All Customers", perms: ["customers_list"] },
          { label: "Add New Customer", perms: ["customers_create"] },
          { label: "Import Customers", perms: ["nav_customers_import"] },
        ],
      },
      {
        title: "Branch Management",
        items: [
          { label: "Branches", perms: ["nav_branches_list"] },
          { label: "Import Branches", perms: ["nav_branches_import"] },
        ],
      },
      {
        title: "Department Management",
        items: [
          { label: "Departments", perms: ["nav_departments_list"] },
        ],
      },
      {
        title: "Membership Management",
        items: [
          { label: "Membership", perms: ["nav_membership_list"] },
        ],
      },
    ],
  },
  {
    category: "Sales & Marketing",
    modules: [
      {
        title: "Lead Management (CRM)",
        items: [
          { label: "Create Lead", perms: ["nav_leads_create"] },
          { label: "Lead Management", perms: ["leads_manage"] },
          { label: "Qualified", perms: ["nav_leads_qualified"] },
          { label: "Unqualified", perms: ["nav_leads_unqualified"] },
          { label: "Converted", perms: ["nav_leads_converted"] },
          { label: "Follow-up Tracking", perms: ["nav_leads_followups"] },
          { label: "Import Leads", perms: ["nav_leads_import"] },
          { label: "Lead Reports", perms: ["nav_leads_reports"] },
        ],
      },
      {
        title: "Existing ISP Migration",
        items: [
          { label: "Existing ISP Data", perms: ["nav_existing_isp"] },
        ],
      },
      {
        title: "SMS Campaign",
        items: [
          { label: "SMS Campaign", perms: ["communication_sms_campaigns"] },
        ],
      },
    ],
  },
  {
    category: "Network Infrastructure",
    modules: [
      {
        title: "TR-069 ACS",
        items: [
          { label: "TR-069 Management", perms: ["nav_tr069"] },
        ],
      },
      {
        title: "NAS Management",
        items: [
          { label: "NAS Servers", perms: ["nav_nas_list"] },
          { label: "Add NAS", perms: ["nav_nas_create"] },
        ],
      },
      {
        title: "Disconnect Sessions",
        items: [
          { label: "Disconnect Sessions (Sidebar Page)", perms: ["nav_disconnect_sessions"] },
        ],
      },
    ],
  },
  {
    category: "Access Networks",
    modules: [
      {
        title: "Fiber Management",
        items: [
          { label: "Fiber Networks", perms: ["nav_fiber_networks"] },
          { label: "Fiber Map", perms: ["nav_fiber_map"] },
          { label: "Fiber Service", perms: ["nav_fiber_service"] },
          { label: "OLT Management", perms: ["nav_fiber_olt"] },
          { label: "Get Splitters", perms: ["nav_fiber_splitters"] },
        ],
      },
      {
        title: "Inventory Management",
        items: [
          { label: "Assign Inventory", perms: ["nav_inventory_assign"] },
          { label: "Add Inventory", perms: ["nav_inventory_add"] },
          { label: "Bulk Inventory", perms: ["nav_inventory_bulk"] },
          { label: "Import Inventory", perms: ["nav_inventory_import"] },
          { label: "Device Lifecycle", perms: ["nav_inventory_lifecycle"] },
          { label: "Vendor", perms: ["nav_inventory_vendors"] },
          { label: "My Assigned Items (Field Staff)", perms: ["inventory_assigned"] },
        ],
      },
      {
        title: "Drum Management",
        items: [
          { label: "Drums", perms: ["nav_drums_list"] },
          { label: "Drum Assignments", perms: ["nav_drums_assignments"] },
        ],
      },
    ],
  },
  {
    category: "Services",
    modules: [
      {
        title: "3rd Party Services",
        items: [
          { label: "Service Catalog", perms: ["nav_services_catalog"] },
          { label: "Service Settings", perms: ["nav_services_settings"] },
          { label: "Add Service", perms: ["nav_services_add"] },
          { label: "NetTV Service", perms: ["nav_services_nettv"] },
          { label: "Accounting Service", perms: ["nav_services_accounting"] },
          { label: "Radius Service", perms: ["nav_services_radius"] },
          { label: "eSewa Transactions", perms: ["nav_services_esewa"] },
          { label: "Aakash SMS Setup", perms: ["nav_services_aakashsms"] },
          { label: "VoIP / PBX Service", perms: ["nav_voip"] },
        ],
      },
      {
        title: "External Payment API Requests",
        items: [
          { label: "External Payment API Requests", perms: ["nav_external_payment"] },
        ],
      },
    ],
  },
  {
    category: "Finance",
    modules: [
      {
        title: "Billing",
        items: [
          { label: "Invoices", perms: ["nav_finance_invoices"] },
          { label: "Invoice Ranges", perms: ["nav_finance_invoice_ranges"] },
          { label: "Recharge", perms: ["nav_finance_recharge"] },
          { label: "Renewal", perms: ["nav_finance_renewal"] },
          { label: "Branch Requests", perms: ["nav_finance_requests"] },
        ],
      },
      {
        title: "Wallet & Transfers",
        items: [
          { label: "Company Wallet", perms: ["nav_finance_company_wallet"] },
          { label: "Organization Wallets", perms: ["nav_finance_org_wallet"] },
          { label: "Branch Transfers", perms: ["nav_finance_branch_wallet"] },
          { label: "Wallet Transactions", perms: ["nav_finance_wallet_transactions"] },
        ],
      },
    ],
  },
  {
    category: "Operations",
    modules: [
      {
        title: "Task Management",
        items: [
          { label: "Tasks", perms: ["tasks_manage"] },
        ],
      },
    ],
  },
  {
    category: "Support",
    modules: [
      {
        title: "Support Tickets",
        items: [
          { label: "Support Tickets", perms: ["tickets_manage"] },
          { label: "Create Ticket", perms: ["nav_tickets_create"] },
          { label: "Software Support Forum (View, Create & Reply)", perms: ["nav_support_software_forum", "support_software_forum_create", "support_software_forum_reply"] },
        ],
      },
    ],
  },
  {
    category: "System",
    modules: [
      {
        title: "Settings",
        items: [
          { label: "System Settings", perms: ["nav_settings_system"] },
          { label: "Package Settings", perms: ["nav_settings_package"] },
          { label: "Data Import Hub", perms: ["nav_settings_import"] },
        ],
      },
      {
        title: "Reports",
        items: [
          { label: "Billing Invoices Report", perms: ["nav_reports_invoices"] },
          { label: "Collection & Recharge Report", perms: ["nav_reports_collection"] },
          { label: "General Reports", perms: ["nav_reports_general"] },
        ],
      },
      {
        title: "Audit Logs",
        items: [
          { label: "Audit Logs", perms: ["nav_system_audit_logs"] },
        ],
      },
      {
        title: "Communications",
        items: [
          { label: "Messaging", perms: ["communication_messaging"] },
          { label: "Webmail", perms: ["communication_webmail"] },
          { label: "Mail & SMS Templates", perms: ["nav_comm_templates"] },
          { label: "Notifications", perms: ["communication_notifications"] },
          { label: "Notices", perms: ["communication_notices"] },
          { label: "Push Notifications", perms: ["nav_comm_push"] },
        ],
      },
    ],
  },
]

const SPECIAL_PERMISSION_GROUPS: {
  title: string
  items: { label: string; perms: string[]; danger?: boolean }[]
}[] = [
  {
    title: "Customer Profile Action Buttons",
    items: [
      { label: "Edit Profile", perms: ["customer_edit_profile"] },
      { label: "Activate / Provision Services", perms: ["customer_provision_services"] },
      { label: "Renew Package", perms: ["sub_renew"] },
      { label: "Create Invoice", perms: ["customer_create_invoice"] },
      { label: "Sync ACS", perms: ["customer_sync_acs"] },
      { label: "Change Radius Username", perms: ["customer_change_username"] },
      { label: "Change Radius Password", perms: ["customer_change_radius_password"] },
      { label: "Change Packages", perms: ["sub_quick_package_change"] },
      { label: "MAC RESET / Bind MAC", perms: ["customer_mac_reset"] },
      { label: "Reprovision Radius", perms: ["customer_reprovision_radius"] },
      { label: "Reprovision NetTV", perms: ["customer_reprovision_nettv"] },
      { label: "Open NetTV Details", perms: ["customer_open_nettv"] },
      { label: "Reprovision Account", perms: ["customer_reprovision_account"] },
      { label: "Disconnect Session (Customer Profile)", perms: ["customer_disconnect_session"] },
      { label: "Delete Customer", perms: ["customer_delete"], danger: true },
      { label: "Edit Lead Details", perms: ["customer_edit_lead"] },
      { label: "Send SMS", perms: ["customer_send_sms"] },
      { label: "Change to Trial", perms: ["customer_change_to_trial"] },
      { label: "View Accounting Print URL (Branch)", perms: ["billing_view_accounting_url"] },
    ],
  },
  {
    title: "Customer Profile Tabs",
    items: [
      { label: "Overview", perms: ["tab_customer_overview"] },
      { label: "Billing", perms: ["tab_customer_billing"] },
      { label: "Devices", perms: ["tab_customer_devices"] },
      { label: "Usage", perms: ["tab_customer_usage"] },
      { label: "Realtime Usage", perms: ["tab_customer_realtime"] },
      { label: "Documents", perms: ["tab_customer_documents"] },
      { label: "Radius Login", perms: ["tab_customer_radius"] },
      { label: "NetTV", perms: ["tab_customer_nettv"] },
      { label: "Support", perms: ["tab_customer_support"] },
      { label: "Notes", perms: ["tab_customer_notes"] },
      { label: "Audit Logs", perms: ["tab_customer_audit"] },
      { label: "SMS Logs", perms: ["tab_customer_sms_logs"] },
    ],
  },
  {
    title: "Customer & Subscription Special Permissions",
    items: [
      { label: "Export Data (Customers, Dashboards & Reports)", perms: ["export_data"] },
      { label: "* Customer Detail Page Limited Permission", perms: ["customer_detail_limited"], danger: true },
      { label: "Display Activity Logs in Customer", perms: ["customer_display_activity_logs"] },
      { label: "* Hide Customer List By Default", perms: ["customer_hide_list_by_default"], danger: true },
      { label: "View Online Customer Count", perms: ["customer_view_online_count"] },
      { label: "* Disable Add Customer", perms: ["customer_disable_add"], danger: true },
      { label: "Change Customer Mobile", perms: ["customer_change_mobile"] },
      { label: "Customer Document View", perms: ["customer_document_view"] },
      { label: "Customer Document Add/Update", perms: ["customer_document_manage"] },
      { label: "Normal Grace Period", perms: ["sub_normal_grace"] },
      { label: "Special Grace Period (Deductible)", perms: ["sub_special_grace"] },
      { label: "Grace Top Up", perms: ["sub_grace_topup"] },
      { label: "Revert Subscription / Cancel Invoice", perms: ["sub_revert_cancel_invoice"] },
      { label: "Extend Subscription (Show Extend Button)", perms: ["sub_extend_subscription"] },
      { label: "Add Bonus Days", perms: ["sub_add_bonus_days"] },
      { label: "Set Subscription Expiry Date", perms: ["sub_set_expiry_date"] },
      { label: "Adjust Package / Invoice Dates", perms: ["sub_adjust_order_dates"] },
      { label: "Hold / Resume Subscription", perms: ["sub_hold_resume"] },
      { label: "Normal Trial Period", perms: ["sub_trial_period"] },
      { label: "* Subscription / Invoice Read Only", perms: ["sub_readonly"], danger: true },
      { label: "Sync Expiration to RADIUS", perms: ["customer_sync_radius_expiry"] },
      { label: "View & Restore Deleted Customers", perms: ["customer_restore"] },
      { label: "Allow Data Copy (Disable Copy Protection)", perms: ["allow_data_copy"] },
      { label: "Allow Copy Customer Profile Data Only", perms: ["allow_customer_profile_copy"] },
    ],
  },
  {
    title: "Finance Special Permissions",
    items: [
      { label: "Change Credit To Paid", perms: ["finance_change_credit_to_paid"] },
      { label: "Change Paid to Credit", perms: ["finance_change_paid_to_credit"] },
      { label: "Enable Discount In Invoice", perms: ["finance_enable_discount_in_invoice"] },
      { label: "Allow Discount up to 50%", perms: ["finance_discount_up_to_50"] },
      { label: "Allow Discount up to 60%", perms: ["finance_discount_up_to_60"] },
      { label: "Allow Discount up to 70%", perms: ["finance_discount_up_to_70"] },
      { label: "Allow Discount up to 80%", perms: ["finance_discount_up_to_80"] },
      { label: "Allow Discount up to 90%", perms: ["finance_discount_up_to_90"] },
      { label: "Allow 100% Discount (No Invoice Number Required)", perms: ["finance_discount_100_no_invoice"] },
      { label: "100% First-Invoice Settlement (Set All to 0, No Accounting Sync)", perms: ["finance_first_invoice_full_settlement"] },
      { label: "* Disable Remove Invoice Detail Rows", perms: ["finance_disable_remove_invoice_rows"], danger: true },
      { label: "Adjust Amount", perms: ["finance_adjust_amount"] },
      { label: "Approve Unpaid Invoice for Payment Gateway", perms: ["finance_approve_for_gateway"] },
      { label: "Cancel Invoice (Reverse Expiry & Free Invoice Number)", perms: ["finance_cancel_invoice"], danger: true },
      { label: "Add Payouts", perms: ["finance_add_payouts"] },
      { label: "Approve Payouts", perms: ["finance_approve_payouts"] },
      { label: "Delete Payouts", perms: ["finance_delete_payouts"] },
      { label: "Show Balance In Header", perms: ["finance_show_balance_header"] },
      { label: "Show Remaining SMS Credit In Header", perms: ["sms_show_credit_header"] },
      { label: "Request Approvals", perms: ["finance_request_approvals"] },
    ],
  },
  {
    title: "Reports & Search Special Permissions",
    items: [
      { label: "Billing Invoices Report Access", perms: ["nav_reports_invoices"] },
      { label: "Collection & Recharge Report Access", perms: ["nav_reports_collection"] },
      { label: "General Reports Access", perms: ["nav_reports_general"] },
      { label: "Search All Branches (Override Branch Scope)", perms: ["search_all_branches"] },
      { label: "Software Support Forum: Change Status", perms: ["support_software_forum_status"] },
    ],
  },
]

interface SelectedUserTarget {
  id: number | string
  name: string
  roleName?: string
}

interface RolePermissionsMatrixProps {
  selectedRoleId?: number | null
  selectedUser?: SelectedUserTarget | null
  onSaved?: () => void
}

export function RolePermissionsMatrix({ selectedRoleId = null, selectedUser = null, onSaved }: RolePermissionsMatrixProps) {
  const { defaultReadPermissions, refreshUser } = useAuth()
  const isUserMode = Boolean(selectedUser?.id)
  const hasSelection = isUserMode || Boolean(selectedRoleId)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedTab, setSelectedTab] = useState("all")
  const [isDarkMode, setIsDarkMode] = useState(true)
  const [permissions, setPermissions] = useState<PermissionCategory[]>([])
  const [rolePermissions, setRolePermissions] = useState<number[]>([])
  const [baseRolePermissionIds, setBaseRolePermissionIds] = useState<number[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [roleName, setRoleName] = useState<string>("")
  const [hasChanges, setHasChanges] = useState(false)
  const [originalPermissions, setOriginalPermissions] = useState<number[]>([])

  const allFlatPermissions = useMemo(
    () => permissions.flatMap(cat => cat.permissions),
    [permissions]
  )

  const permissionIdByName = useMemo(() => {
    const map = new Map<string, number>()
    allFlatPermissions.forEach(p => map.set(p.name, p.id))
    return map
  }, [allFlatPermissions])

  const getIdsForPermNames = (permNames: string[]) =>
    permNames.map(name => permissionIdByName.get(name)).filter((id): id is number => typeof id === "number")

  const arePermsEnabled = (permNames: string[]) => {
    const ids = getIdsForPermNames(permNames)
    return ids.length > 0 && ids.every(id => rolePermissions.includes(id))
  }

  const togglePermNames = (permNames: string[]) => {
    const ids = getIdsForPermNames(permNames)
    if (ids.length === 0) return
    const allSelected = ids.every(id => rolePermissions.includes(id))
    setRolePermissions(prev =>
      allSelected
        ? prev.filter(id => !ids.includes(id))
        : [...new Set([...prev, ...ids])]
    )
    setHasChanges(true)
  }

  // Fetch all permissions
  const fetchPermissions = async () => {
    try {
      const response = await apiRequest("/roles/permissions")
      if (!response) {
        setPermissions([])
        return
      }
      // Handle both response formats
      const data = response.data || response
      setPermissions(data)
    } catch (err: any) {
      console.error("Failed to fetch permissions:", err)
      toast.error("Failed to load permissions")
      setPermissions([])
    }
  }

  // Fetch permissions for either a selected Role or a selected User
  const fetchTargetPermissions = async () => {
    if (!hasSelection) {
      setRolePermissions([])
      setBaseRolePermissionIds([])
      setOriginalPermissions([])
      setRoleName("")
      setHasChanges(false)
      return
    }

    try {
      setLoading(true)
      const endpoint = isUserMode
        ? `/users/${selectedUser!.id}/permissions`
        : `/roles/${selectedRoleId}/permissions`
      const response = await apiRequest(endpoint)
      if (!response) {
        setRolePermissions([])
        setBaseRolePermissionIds([])
        setOriginalPermissions([])
        setRoleName("")
        setHasChanges(false)
        return
      }
      const data = response.data || response
      const effectiveIds = isUserMode
        ? (data.effectivePermissionIds || [])
        : (data.permissionIds || [])

      setRoleName(data.roleName || selectedUser?.roleName || "")
      setBaseRolePermissionIds(data.rolePermissionIds || effectiveIds)
      setRolePermissions(effectiveIds)
      setOriginalPermissions(effectiveIds)
      setHasChanges(false)
    } catch (err: any) {
      console.error("Failed to fetch permissions:", err)
      toast.error(isUserMode ? "Failed to load user permissions" : "Failed to load role permissions")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPermissions()
  }, [])

  useEffect(() => {
    fetchTargetPermissions()
  }, [selectedRoleId, selectedUser?.id])

  // Check for dark mode
  useEffect(() => {
    setIsDarkMode(document.documentElement.classList.contains("dark"))

    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.attributeName === "class") {
          setIsDarkMode(document.documentElement.classList.contains("dark"))
        }
      })
    })

    observer.observe(document.documentElement, { attributes: true })
    return () => observer.disconnect()
  }, [])

  const handlePermissionToggle = (permissionId: number) => {
    setRolePermissions(prev => {
      if (prev.includes(permissionId)) {
        return prev.filter(id => id !== permissionId)
      } else {
        return [...prev, permissionId]
      }
    })
    setHasChanges(true)
  }

  const handleSelectAll = (category: string) => {
    if (category === "all") {
      const allPermissionIds = permissions.flatMap(cat => cat.permissions.map(p => p.id))
      const hasAll = allPermissionIds.every(id => rolePermissions.includes(id))
      
      if (hasAll) {
        setRolePermissions([])
      } else {
        setRolePermissions(allPermissionIds)
      }
    } else {
      const categoryPermissions = permissions.find(p => p.category === category)
      if (!categoryPermissions) return

      const allCategoryPermissionIds = categoryPermissions.permissions.map(p => p.id)
      const hasAll = allCategoryPermissionIds.every(id => rolePermissions.includes(id))

      if (hasAll) {
        setRolePermissions(prev => prev.filter(id => !allCategoryPermissionIds.includes(id)))
      } else {
        setRolePermissions(prev => [...new Set([...prev, ...allCategoryPermissionIds])])
      }
    }
    setHasChanges(true)
  }

  const extraGrantedCount = useMemo(() => {
    if (!isUserMode) return 0
    const baseSet = new Set(baseRolePermissionIds)
    return rolePermissions.filter(id => !baseSet.has(id)).length
  }, [isUserMode, baseRolePermissionIds, rolePermissions])

  const revokedFromRoleCount = useMemo(() => {
    if (!isUserMode) return 0
    const selectedSet = new Set(rolePermissions)
    return baseRolePermissionIds.filter(id => !selectedSet.has(id)).length
  }, [isUserMode, baseRolePermissionIds, rolePermissions])

  const handleResetToRoleDefaults = () => {
    if (!isUserMode) return
    setRolePermissions([...baseRolePermissionIds])
    setHasChanges(true)
  }

  const handleSavePermissions = async () => {
    if (!hasSelection) {
      toast.error(isUserMode ? "No user selected" : "Please select a role first")
      return
    }

    try {
      setSaving(true)
      const endpoint = isUserMode
        ? `/users/${selectedUser!.id}/permissions`
        : `/roles/${selectedRoleId}/permissions`
      const method = isUserMode ? 'PUT' : 'POST'
      const res = await apiRequest(endpoint, {
        method,
        body: JSON.stringify({
          permissionIds: rolePermissions
        }),
      })
      const updatedIds = isUserMode
        ? (res?.data?.effectivePermissionIds || rolePermissions)
        : (res?.data?.permissionIds || rolePermissions)
      setRolePermissions(updatedIds)
      setOriginalPermissions(updatedIds)
      setHasChanges(false)
      toast.success(isUserMode ? `User permissions updated for ${selectedUser!.name}` : "Permissions updated successfully")
      onSaved?.()
      await refreshUser()
    } catch (err: any) {
      console.error("Failed to save permissions:", err)
      toast.error(err.message || "Failed to save permissions")
    } finally {
      setSaving(false)
    }
  }

  const allSidebarPermNames = useMemo(
    () => SIDEBAR_PERMISSION_TREE.flatMap(sec => sec.modules.flatMap(m => m.items.flatMap(i => i.perms))),
    []
  )

  const filteredCategories = permissions.filter(
    (category) => selectedTab === "all" || category.category.toLowerCase() === selectedTab.toLowerCase(),
  )

  const filteredPermissions = filteredCategories.flatMap((category) =>
    category.permissions
      .filter((permission) => 
        permission.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (permission.description && permission.description.toLowerCase().includes(searchQuery.toLowerCase()))
      )
      .map((permission) => ({ category: category.category, permission })),
  )

  const allCategories = ["all", ...permissions.map(p => p.category)]

  return (
    <Card
      className={`h-full ${isDarkMode ? "bg-[#0f172a] border-[#1e293b]" : "bg-white border-gray-200"} rounded-xl overflow-hidden relative`}
    >
      {/* Top-left corner gradient */}
      <div
        className="absolute -top-32 -left-32 w-64 h-64 rounded-full opacity-20"
        style={{
          background: `radial-gradient(circle, #10B981 0%, transparent 70%)`,
        }}
      />

      {/* Bottom-right corner gradient */}
      <div
        className="absolute -bottom-32 -right-32 w-64 h-64 rounded-full opacity-20"
        style={{
          background: `radial-gradient(circle, #10B981 0%, transparent 70%)`,
        }}
      />

      <CardHeader
        className={`flex flex-wrap flex-row items-center justify-between gap-3 relative z-10 ${isDarkMode ? "border-[#1e293b]" : "border-gray-200"} border-b`}
      >
        <div className="space-y-1">
          <CardTitle className={isDarkMode ? "text-white" : "text-gray-900"}>
            {isUserMode
              ? `${selectedUser?.name} — User Permissions`
              : roleName ? `${roleName} Permissions` : "Role Permissions"}
          </CardTitle>
          {isUserMode && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <Badge variant="outline">Role: {roleName || selectedUser?.roleName || "—"}</Badge>
              <Badge variant="secondary">Inherited: {baseRolePermissionIds.length}</Badge>
              {extraGrantedCount > 0 && (
                <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white">+{extraGrantedCount} Extra</Badge>
              )}
              {revokedFromRoleCount > 0 && (
                <Badge variant="destructive">-{revokedFromRoleCount} Revoked</Badge>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isUserMode && (extraGrantedCount > 0 || revokedFromRoleCount > 0) && (
            <Button type="button" variant="outline" size="sm" onClick={handleResetToRoleDefaults} disabled={saving}>
              <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Reset to Role Defaults
            </Button>
          )}
          <Button onClick={handleSavePermissions} disabled={saving || !hasSelection || !hasChanges}>
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Save Changes
          </Button>
        </div>
      </CardHeader>
      <CardContent className="relative z-10 p-4">
        {hasChanges && (
          <Alert className="mb-4 bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              You have unsaved changes. Don't forget to save your changes.
            </AlertDescription>
          </Alert>
        )}

        {!hasSelection ? (
          <div className="flex flex-col items-center justify-center py-12">
            <Shield className="h-12 w-12 mb-4 text-muted-foreground" />
            <h3 className={`text-lg font-medium mb-2 ${isDarkMode ? "text-white" : "text-gray-900"}`}>
              Select a Role
            </h3>
            <p className={`text-center max-w-sm ${isDarkMode ? "text-slate-400" : "text-gray-500"}`}>
              Please select a role from the list to view and manage its permissions.
            </p>
          </div>
        ) : loading ? (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : (
          <>
            <div className="relative mb-4">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search permissions..."
                className="pl-8 w-full"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <Tabs defaultValue="all" value={selectedTab} onValueChange={setSelectedTab}>
          <ScrollArea className="w-full mb-4">
  <TabsList
    className={`w-max inline-flex whitespace-nowrap gap-1 ${
      isDarkMode ? "bg-[#1e293b]" : "bg-gray-100"
    }`}
  >
    {allCategories.map((category) => (
      <TabsTrigger
        key={category}
        value={category}
        className={
          isDarkMode
            ? "data-[state=active]:bg-[#2d3748] text-slate-300 data-[state=active]:text-white"
            : "data-[state=active]:bg-white text-gray-500 data-[state=active]:text-gray-900"
        }
      >
        {category === "all" ? "All" : category}
      </TabsTrigger>
    ))}
  </TabsList>
</ScrollArea>

              <TabsContent value={selectedTab} className="mt-0">
                <ScrollArea className="h-[800px] pr-4">
                  {selectedTab === "all" && !searchQuery && (
                    <div className="space-y-6 mb-6">
                      {/* Default Read Permissions Info Banner */}
                      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                        defaultReadPermissions
                          ? "bg-emerald-50/70 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800/60 dark:text-emerald-200"
                          : "bg-slate-50 border-slate-200 text-slate-700 dark:bg-slate-900/50 dark:border-slate-800 dark:text-slate-300"
                      }`}>
                        <div className="flex items-center gap-2">
                          <Badge variant={defaultReadPermissions ? "default" : "secondary"} className="text-[11px]">
                            Default Read Permissions: {defaultReadPermissions ? "ON" : "OFF"}
                          </Badge>
                          <span>
                            {defaultReadPermissions
                              ? "Read-only API permissions are allowed automatically for all non-customer roles. Only check the sidebar menus and action buttons you want visible."
                              : "Explicit read permissions are required per role. Toggle in System Settings to enable default read access."}
                          </span>
                        </div>
                        <Link href="/master-settings" className="font-medium underline underline-offset-2 whitespace-nowrap">
                          System Settings
                        </Link>
                      </div>

                      {/* Exact Sidebar Menu & Sub-Menu Visibility Tree */}
                      <div className={`p-4 rounded-xl border ${isDarkMode ? "bg-slate-900/50 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                          <h3 className={`text-sm font-semibold flex items-center gap-2 ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                            <LayoutList className="h-4 w-4 text-primary" />
                            Sidebar Menu &amp; Sub-Menu Visibility
                          </h3>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs gap-1.5"
                            onClick={() => togglePermNames(allSidebarPermNames)}
                          >
                            {arePermsEnabled(allSidebarPermNames) ? (
                              <><Square className="h-3.5 w-3.5" /> Uncheck All Menus</>
                            ) : (
                              <><CheckSquare className="h-3.5 w-3.5" /> Select All Menus</>
                            )}
                          </Button>
                        </div>

                        <div className="space-y-5">
                          {SIDEBAR_PERMISSION_TREE.map((section) => {
                            const sectionPerms = section.modules.flatMap(m => m.items.flatMap(i => i.perms))
                            const sectionEnabled = arePermsEnabled(sectionPerms)
                            return (
                              <div key={section.category} className="space-y-2.5">
                                <div className="flex items-center justify-between border-b border-border/60 pb-1.5">
                                  <div className="flex items-center gap-2">
                                    <Checkbox
                                      id={`sec-${section.category}`}
                                      checked={sectionEnabled}
                                      onCheckedChange={() => togglePermNames(sectionPerms)}
                                    />
                                    <Label
                                      htmlFor={`sec-${section.category}`}
                                      className="text-xs font-bold uppercase tracking-wider text-muted-foreground cursor-pointer select-none"
                                    >
                                      {section.category}
                                    </Label>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  {section.modules.map((mod) => {
                                    const modPerms = mod.items.flatMap(i => i.perms)
                                    const modEnabled = arePermsEnabled(modPerms)
                                    const modPartial = !modEnabled && modPerms.some(p => arePermsEnabled([p]))

                                    return (
                                      <div
                                        key={`${section.category}-${mod.title}`}
                                        className={`p-3 rounded-xl border transition-all ${
                                          modEnabled || modPartial
                                            ? isDarkMode
                                              ? "bg-slate-900/80 border-primary/40"
                                              : "bg-white border-primary/30 shadow-sm"
                                            : isDarkMode
                                              ? "bg-slate-900/40 border-slate-800"
                                              : "bg-white border-gray-200/80"
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <div className="flex items-center gap-2.5">
                                            <Checkbox
                                              id={`mod-${section.category}-${mod.title}`}
                                              checked={modEnabled}
                                              onCheckedChange={() => togglePermNames(modPerms)}
                                            />
                                            <Label
                                              htmlFor={`mod-${section.category}-${mod.title}`}
                                              className="text-sm font-semibold cursor-pointer select-none"
                                            >
                                              {mod.title}
                                            </Label>
                                          </div>
                                          <span className="text-[11px] text-muted-foreground">
                                            {mod.items.filter(i => arePermsEnabled(i.perms)).length}/{mod.items.length}
                                          </span>
                                        </div>

                                        <div className="mt-2.5 pl-3 border-l border-border/60 ml-2 flex flex-wrap gap-1.5">
                                          {mod.items.map((item) => {
                                            const itemEnabled = arePermsEnabled(item.perms)
                                            return (
                                              <button
                                                key={`${mod.title}-${item.label}`}
                                                type="button"
                                                onClick={() => togglePermNames(item.perms)}
                                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-all ${
                                                  itemEnabled
                                                    ? isDarkMode
                                                      ? "bg-primary/20 border-primary/50 text-white"
                                                      : "bg-primary/10 border-primary/40 text-primary"
                                                    : isDarkMode
                                                      ? "bg-slate-800/50 border-slate-700/60 text-slate-300 hover:bg-slate-800"
                                                      : "bg-slate-50 border-gray-200 text-gray-700 hover:bg-gray-100"
                                                }`}
                                              >
                                                <Checkbox
                                                  checked={itemEnabled}
                                                  onCheckedChange={() => {}}
                                                  className="h-3.5 w-3.5 pointer-events-none"
                                                />
                                                <span>{item.label}</span>
                                              </button>
                                            )
                                          })}
                                        </div>
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>

                      {/* Special Permissions: Customer Profile Action Buttons, Tabs, Subscription & Finance */}
                      <div className={`p-4 rounded-xl border ${isDarkMode ? "bg-slate-900/50 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                        <h3 className={`text-sm font-semibold mb-4 flex items-center gap-2 ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                          <SlidersHorizontal className="h-4 w-4 text-primary" />
                          Special Permissions &amp; Action Buttons
                        </h3>
                        <div className="space-y-4">
                          {SPECIAL_PERMISSION_GROUPS.map((group) => {
                            const groupPerms = group.items.flatMap(i => i.perms)
                            const groupEnabled = arePermsEnabled(groupPerms)
                            return (
                              <div
                                key={group.title}
                                className={`p-3 rounded-xl border ${isDarkMode ? "bg-slate-900/60 border-slate-800" : "bg-white border-gray-200"}`}
                              >
                                <div className="flex items-center justify-between gap-2 mb-2.5">
                                  <div className="flex items-center gap-2.5">
                                    <Checkbox
                                      id={`special-${group.title}`}
                                      checked={groupEnabled}
                                      onCheckedChange={() => togglePermNames(groupPerms)}
                                    />
                                    <Label
                                      htmlFor={`special-${group.title}`}
                                      className="text-sm font-semibold cursor-pointer select-none"
                                    >
                                      {group.title}
                                    </Label>
                                  </div>
                                  <span className="text-[11px] text-muted-foreground">
                                    {group.items.filter(i => arePermsEnabled(i.perms)).length}/{group.items.length}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-1.5 pl-1">
                                  {group.items.map((item) => {
                                    const enabled = arePermsEnabled(item.perms)
                                    return (
                                      <button
                                        key={`${group.title}-${item.label}`}
                                        type="button"
                                        onClick={() => togglePermNames(item.perms)}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-all ${
                                          enabled
                                            ? item.danger
                                              ? "bg-red-500/15 border-red-500/50 text-red-600 dark:text-red-300"
                                              : isDarkMode
                                                ? "bg-primary/20 border-primary/50 text-white"
                                                : "bg-primary/10 border-primary/40 text-primary"
                                            : isDarkMode
                                              ? "bg-slate-800/50 border-slate-700/60 text-slate-300 hover:bg-slate-800"
                                              : "bg-slate-50 border-gray-200 text-gray-700 hover:bg-gray-100"
                                        }`}
                                      >
                                        <Checkbox
                                          checked={enabled}
                                          onCheckedChange={() => {}}
                                          className="h-3.5 w-3.5 pointer-events-none"
                                        />
                                        <span className={item.danger && !enabled ? "text-red-500 dark:text-red-400" : ""}>{item.label}</span>
                                      </button>
                                    )
                                  })}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {searchQuery ? (
                    <div className="space-y-4">
                      {filteredPermissions.length > 0 ? (
                        filteredPermissions.map(({ category, permission }, index) => (
                          <motion.div
                            key={index}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.2, delay: index * 0.05 }}
                          >
                            <div
                              className={`flex items-center justify-between p-2 ${isDarkMode ? "border-slate-700" : "border-gray-200"} border-b`}
                            >
                              <div className="flex items-center gap-2">
                                <Checkbox 
                                  id={`permission-${index}`} 
                                  checked={rolePermissions.includes(permission.id)}
                                  onCheckedChange={() => handlePermissionToggle(permission.id)}
                                />
                                <label
                                  htmlFor={`permission-${index}`}
                                  className={`text-sm font-medium ${isDarkMode ? "text-white" : "text-gray-900"}`}
                                >
                                  {permission.description || permission.name}
                                </label>
                              </div>
                              <div className={`text-xs ${isDarkMode ? "text-slate-400" : "text-gray-500"}`}>{category}</div>
                            </div>
                          </motion.div>
                        ))
                      ) : (
                        <div className={`text-center py-8 ${isDarkMode ? "text-slate-400" : "text-gray-500"}`}>
                          No permissions found matching "{searchQuery}"
                        </div>
                      )}
                    </div>
                  ) : (
                    filteredCategories.map((category, categoryIndex) => (
                      <motion.div
                        key={category.category}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: categoryIndex * 0.1 }}
                        className="mb-6"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <h3 className={`font-medium ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                            {category.category}
                          </h3>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleSelectAll(category.category)}
                            className="text-xs h-6 px-2"
                          >
                            {category.permissions.every(p => rolePermissions.includes(p.id))
                              ? "Deselect All"
                              : "Select All"}
                          </Button>
                        </div>
                        <div className="space-y-2 ml-2">
                          {category.permissions.map((permission, index) => (
                            <div key={index} className="flex items-center gap-2">
                              <Checkbox 
                                id={`${category.category}-${index}`} 
                                checked={rolePermissions.includes(permission.id)}
                                onCheckedChange={() => handlePermissionToggle(permission.id)}
                              />
                              <label
                                htmlFor={`${category.category}-${index}`}
                                className={`text-sm ${isDarkMode ? "text-slate-300" : "text-gray-700"}`}
                              >
                                {permission.description || permission.name}
                              </label>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    ))
                  )}
                </ScrollArea>
              </TabsContent>
            </Tabs>
          </>
        )}
      </CardContent>
    </Card>
  )
}
