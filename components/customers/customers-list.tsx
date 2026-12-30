"use client"
import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { MoreHorizontal, ChevronDown, Check, CheckCircle, Clock, User, Users, FileText, Wifi, AlertTriangle, Ban, Loader2, Phone, MessageSquare, Send, RefreshCw, MapPin, Building2, ExternalLink, Download, SlidersHorizontal, Columns3, Eye, LayoutList, LayoutGrid } from "lucide-react"
import { DropdownMenuCheckboxItem } from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SearchableSelect } from "@/components/ui/searchable-select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { CardContainer } from "@/components/ui/card-container"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { toast } from "react-hot-toast"
import { apiRequest, buildApiAssetUrl } from "@/lib/api"
import { makeVoipCall } from "@/lib/voip"
import { useAuth } from "@/contexts/AuthContext"
import { CustomerFilterValues } from "./customer-filters"

// Updated interface to match actual API response
interface Customer {
  id: number
  customerUniqueId: string
  panNo?: string
  idNumber?: string
  leadId?: number
  membershipId?: number | null
  branchId?: number | null
  ispId: number
  isRechargeable: boolean
  installedById?: number | null
  oltId?: number | null
  splitterId?: number | null
  existingISPId?: number | null
  assignedPkg: number
  subscribedPkgId: number
  status: string
  isDeleted: boolean
  onboardStatus: string
  createdAt: string
  updatedAt: string
  packagePrice: {
    id: number
    packageName: string
    price: number
    packageDuration: string
    isTrial: boolean
    packagePlanDetails: {
      planName: string
      planCode: string
      downSpeed: number
      upSpeed: number
      deviceLimit: number
    }
  }
  subscribedPkg: {
    id: number
    packageName: string
    price: number
    packageDuration: string
    isTrial: boolean
    packagePlanDetails: {
      planName: string
      planCode: string
      downSpeed: number
      upSpeed: number
      deviceLimit: number
    }
  }
  membership: {
    id: number
    name: string
    code: string
  } | null
  devices: Array<{
    id: number
    deviceType: string
    brand: string
    model: string
    serialNumber: string
    macAddress: string
    ponSerial: string
    provisioningStatus: string
    notes: string | null
    createdAt: string
    updatedAt: string
  }>
  macAddress?: string | null
  radiusMacAddress?: string | null
  serviceDetails: Array<{
    id: number
    oltId: number
    splitterId: number
    oltPort: string
    splitterPort: string
    vlanId: string
    vlanPriority: string
    connectionType: string
    status: string
    provisioningNotes: string | null
    createdAt: string
    updatedAt: string
    olt?: any
    splitter?: any
    vlanDetails?: Array<{
      id: number
      oltId: number
      vlanId: number
      name: string
      description: string
      gemIndex: number
      vlanType: string
      priority: number
      status: string
      createdAt: string
      updatedAt: string
    }>
  }>
  documents: any[]
  connectionUsers: Array<{
    id: number
    username: string
    password: string
    isActive: boolean
    createdAt: string
  }>
  customerSubscriptions: Array<{
    id: number
    package: number
    isTrial: boolean
    planStart: string
    planEnd: string
    isActive: boolean
    createdAt: string
    updatedAt: string
  }>
  firstName: string
  middleName?: string | null
  lastName: string
  profilePicture?: string | null
  portalUser?: {
    profilePicture?: string | null
  } | null
  email: string
  phoneNumber: string
  secondaryPhone?: string
  gender?: string
  street?: string
  district?: string
  state?: string
  address?: string | null
  fullAddress?: string | null
  rxPower?: number | null
  txPower?: number | null
  oltRxPower?: number | null
  oltName?: string | null
  oltPort?: string | null
  organizationName?: string | null
  branchName?: string | null
  subBranchId?: number | null
  branch?: {
    id: number
    name: string
    code?: string
    parentId?: number | null
    parent?: { id: number; name: string; code?: string } | null
  } | null
  subBranch?: {
    id: number
    name: string
    code?: string
    parentId?: number | null
    parent?: { id: number; name: string; code?: string } | null
  } | null
  convertedAt?: string
  isFree?: boolean
}

interface PaginationInfo {
  page: number
  limit: number
  total: number
  totalPages: number
}

interface CustomersResponse {
  data: Customer[]
  pagination: PaginationInfo
}

export interface CustomersListProps {
  filters?: CustomerFilterValues
  onResetFilters?: () => void
  onSummaryChange?: (summary: any) => void
}

const CUSTOMER_TABLE_COLUMNS = [
  { key: "customerUniqueId", label: "Customer ID", defaultVisible: true },
  { key: "customer", label: "Customer", defaultVisible: true },
  { key: "username", label: "Username", defaultVisible: true },
  { key: "phone", label: "Phone", defaultVisible: true },
  { key: "email", label: "Email", defaultVisible: false },
  { key: "branch", label: "Branch", defaultVisible: true },
  { key: "plan", label: "Plan", defaultVisible: true },
  { key: "speed", label: "Speed / Duration", defaultVisible: false },
  { key: "status", label: "Status", defaultVisible: true },
  { key: "connectionType", label: "Conn. Type", defaultVisible: false },
  { key: "radiusStatus", label: "RADIUS", defaultVisible: true },
  { key: "acsStatus", label: "ACS / ONT", defaultVisible: true },
  { key: "olt", label: "OLT / Port", defaultVisible: true },
  { key: "opticalPower", label: "RX / TX Power", defaultVisible: true },
  { key: "vlans", label: "VLANs", defaultVisible: false },
  { key: "deviceMac", label: "Device / MAC", defaultVisible: false },
  { key: "address", label: "Address / Area", defaultVisible: false },
  { key: "panId", label: "PAN / ID No.", defaultVisible: false },
  { key: "expiration", label: "Expiration", defaultVisible: true },
  { key: "registered", label: "Registered", defaultVisible: false },
] as const

type CustomerColumnKey = (typeof CUSTOMER_TABLE_COLUMNS)[number]["key"]

const DEFAULT_VISIBLE_COLUMNS: Record<CustomerColumnKey, boolean> = CUSTOMER_TABLE_COLUMNS.reduce(
  (acc, col) => ({ ...acc, [col.key]: col.defaultVisible }),
  {} as Record<CustomerColumnKey, boolean>
)

export function CustomersList({ filters, onResetFilters, onSummaryChange }: CustomersListProps = {}) {
  const { user, hasPermission } = useAuth()
  const currentRoleLower = String(typeof user?.role === "string" ? user.role : user?.role?.name || "").toLowerCase()
  const isAdminUser = ["administrator", "admin", "isp_admin", "isp admin", "super_admin", "super admin", "global admin", "global_admin"].includes(currentRoleLower)
  const isSuperAdminUser = ["superadmin", "super_admin", "super admin"].includes(currentRoleLower)
  const canChangeBranch =
    isAdminUser ||
    hasPermission("customer_edit_profile") ||
    hasPermission("customer_update") ||
    hasPermission("customer_change_branch")
  const canSendSms = isAdminUser || hasPermission("customer_send_sms")
  const canChangeToTrial = isAdminUser || hasPermission("customer_change_to_trial")
  const [selectedCustomers, setSelectedCustomers] = useState<string[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false)
  const [pendingDeleteCustomerId, setPendingDeleteCustomerId] = useState<string | null>(null)
  const [voipEnabled, setVoipEnabled] = useState(false)
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1
  })
  const router = useRouter()
  const [connectionStatuses, setConnectionStatuses] = useState<Record<string, { radius: string; acs: string; loading: boolean }>>({})
  const [summary, setSummary] = useState<{
    total: number
    active: number
    inactive: number
    suspended: number
    online: number
    activeConnections?: number
    matchedCustomerOnline?: number
    isBranchScoped?: boolean
  } | null>(null)
  const [smsProviders, setSmsProviders] = useState<any[]>([])
  const [selectedSmsProvider, setSelectedSmsProvider] = useState("")
  const [smsCustomer, setSmsCustomer] = useState<Customer | null>(null)
  const [smsMessage, setSmsMessage] = useState("")
  const [sendingSms, setSendingSms] = useState(false)
  const [branchesList, setBranchesList] = useState<Array<{ id: number; name: string; code?: string; parentId?: number | null }>>([])
  const [quickViewCustomer, setQuickViewCustomer] = useState<Customer | null>(null)
  const [visibleColumns, setVisibleColumns] = useState<Record<CustomerColumnKey, boolean>>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = window.localStorage.getItem("customers_visible_columns_v2")
        if (saved) return { ...DEFAULT_VISIBLE_COLUMNS, ...JSON.parse(saved) }
      } catch {}
    }
    return DEFAULT_VISIBLE_COLUMNS
  })

  const toggleColumn = (key: CustomerColumnKey) => {
    setVisibleColumns((prev) => {
      const next = { ...prev, [key]: !prev[key] }
      if (typeof window !== "undefined") {
        try { window.localStorage.setItem("customers_visible_columns_v2", JSON.stringify(next)) } catch {}
      }
      return next
    })
  }

  const resetColumns = () => {
    setVisibleColumns(DEFAULT_VISIBLE_COLUMNS)
    if (typeof window !== "undefined") {
      try { window.localStorage.removeItem("customers_visible_columns_v2") } catch {}
    }
  }
  const [orgBranchCustomer, setOrgBranchCustomer] = useState<Customer | null>(null)
  const [selectedOrgId, setSelectedOrgId] = useState<string>("")
  const [selectedBranchId, setSelectedBranchId] = useState<string>("")
  const [savingOrgBranch, setSavingOrgBranch] = useState(false)
  const [bulkUpdateOpen, setBulkUpdateOpen] = useState(false)
  const [bulkPackages, setBulkPackages] = useState<any[]>([])
  const [loadingBulkOptions, setLoadingBulkOptions] = useState(false)
  const [bulkPkgId, setBulkPkgId] = useState<string>("")
  const [bulkSyncRadius, setBulkSyncRadius] = useState<boolean>(true)
  const [bulkOrgId, setBulkOrgId] = useState<string>("")
  const [bulkSubBranchId, setBulkSubBranchId] = useState<string>("")
  const [bulkStatus, setBulkStatus] = useState<string>("")
  const [bulkAutoRenew, setBulkAutoRenew] = useState<string>("")
  const [bulkUpdating, setBulkUpdating] = useState(false)

  const canBulkUpdate = isAdminUser || hasPermission("customer_update") || hasPermission("customer_edit_profile") || hasPermission("sub_change_package")

  const openBulkUpdateDialog = async () => {
    setBulkPkgId("")
    setBulkSyncRadius(true)
    setBulkOrgId("")
    setBulkSubBranchId("")
    setBulkStatus("")
    setBulkAutoRenew("")
    setBulkUpdateOpen(true)
    if (bulkPackages.length === 0 || branchesList.length === 0) {
      setLoadingBulkOptions(true)
      try {
        const [pkgRes, branchRes] = await Promise.allSettled([
          bulkPackages.length === 0 ? apiRequest<any>("/package-price", { suppressToast: true }) : Promise.resolve(bulkPackages),
          branchesList.length === 0 ? apiRequest<any>("/branch", { suppressToast: true }) : Promise.resolve(branchesList),
        ])
        if (pkgRes.status === "fulfilled") {
          const arr = Array.isArray(pkgRes.value) ? pkgRes.value : (Array.isArray(pkgRes.value?.data) ? pkgRes.value.data : [])
          setBulkPackages(arr)
        }
        if (branchRes.status === "fulfilled") {
          const arr = Array.isArray(branchRes.value) ? branchRes.value : (Array.isArray(branchRes.value?.data) ? branchRes.value.data : [])
          setBranchesList(arr)
        }
      } finally {
        setLoadingBulkOptions(false)
      }
    }
  }

  const handleApplyBulkUpdate = async () => {
    if (selectedCustomers.length === 0) return
    const payload: Record<string, any> = {
      customerIds: selectedCustomers.map((id) => Number(id)).filter((n) => Number.isFinite(n) && n > 0),
    }
    if (bulkPkgId) {
      payload.subscribedPkgId = Number(bulkPkgId)
      payload.syncRadius = bulkSyncRadius
    }
    if (bulkOrgId) {
      payload.branchId = Number(bulkOrgId)
      if (bulkSubBranchId) {
        payload.subBranchId = bulkSubBranchId === "none" ? null : Number(bulkSubBranchId)
      }
    } else if (bulkSubBranchId) {
      payload.subBranchId = bulkSubBranchId === "none" ? null : Number(bulkSubBranchId)
    }
    if (bulkStatus) {
      payload.status = bulkStatus
    }
    if (bulkAutoRenew === "true" || bulkAutoRenew === "false") {
      payload.autoRenew = bulkAutoRenew === "true"
    }

    if (Object.keys(payload).length <= 1) {
      toast.error("Please select at least one field to update")
      return
    }

    setBulkUpdating(true)
    const tId = toast.loading(`Updating ${payload.customerIds.length} customers...`)
    try {
      const res = await apiRequest<any>("/customer/bulk-update", {
        method: "POST",
        body: JSON.stringify(payload),
      })
      const radiusMsg = res?.radiusSyncedCount ? ` (RADIUS synced: ${res.radiusSyncedCount})` : ""
      toast.success(`Updated ${res?.updatedCount ?? payload.customerIds.length} customer(s)${radiusMsg}`, { id: tId })
      setBulkUpdateOpen(false)
      setSelectedCustomers([])
      await fetchCustomers(pagination.page, pagination.limit, filters, { force: true })
    } catch (err: any) {
      toast.error(err?.message || "Bulk update failed", { id: tId })
    } finally {
      setBulkUpdating(false)
    }
  }

  const openOrgBranchDialog = async (customer: Customer) => {
    setOrgBranchCustomer(customer)
    const initialOrgId = String(
      customer.subBranch?.parent?.id ||
      customer.subBranch?.parentId ||
      customer.branch?.parent?.id ||
      customer.branch?.parentId ||
      customer.branchId ||
      ""
    )
    const initialSubBranchId = String(
      customer.subBranchId ||
      (customer.branch?.parentId ? customer.branchId : "") ||
      ""
    )
    setSelectedOrgId(initialOrgId)
    setSelectedBranchId(initialSubBranchId)

    if (branchesList.length === 0) {
      try {
        const res = await apiRequest<any>("/branch", { suppressToast: true })
        const list = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : [])
        setBranchesList(list)
      } catch {
        toast.error("Failed to load organizations and branches")
      }
    }
  }

  const handleSaveOrgBranch = async () => {
    if (!orgBranchCustomer) return
    if (!selectedOrgId) {
      toast.error("Please select an organization")
      return
    }
    try {
      setSavingOrgBranch(true)
      await apiRequest(`/customer/${orgBranchCustomer.id}`, {
        method: "PUT",
        body: JSON.stringify({
          branchId: Number(selectedOrgId),
          subBranchId: selectedBranchId ? Number(selectedBranchId) : null
        })
      })
      toast.success("Organization and branch updated successfully")
      setOrgBranchCustomer(null)
      await fetchCustomers(pagination.page, pagination.limit, filters, { force: true })
    } catch (err: any) {
      toast.error(err?.message || "Failed to update organization and branch")
    } finally {
      setSavingOrgBranch(false)
    }
  }

  const handleOutboundCall = async (phoneNumber?: string) => {
    if (!voipEnabled) {
      toast.error("Calling is disabled because no VOIP service is enabled")
      return
    }
    if (!phoneNumber) {
      toast.error("Phone number is not available")
      return
    }
    const extension = String(user?.yeastarExt || user?.extId || "").trim()
    if (!extension) {
      toast.error("No VoIP extension is assigned to your user account")
      return
    }

    try {
      await makeVoipCall({ extension, number: phoneNumber })
      toast.success(`Calling ${phoneNumber}`)
    } catch (error: any) {
      const message = String(error?.message || "")
      toast.error(/yeastar|yeaster|asterisk|voip|configured|enabled/i.test(message) ? "Calling is disabled because no VOIP service is enabled" : message || "Failed to initiate call")
    }
  }

  const fetchVoipStatus = async () => {
    const [yeastar, asterisk] = await Promise.all([
      apiRequest<any>("/services/isp/status/YEASTAR", { suppressToast: true }).catch(() => null),
      apiRequest<any>("/services/isp/status/ASTERISK", { suppressToast: true }).catch(() => null),
    ])
    const statuses = [yeastar?.data, asterisk?.data]
    setVoipEnabled(statuses.some((status) => status?.enabled === true && status?.configured === true))
  }

  const buildCustomerQueryParams = (page: number, limit: number, currentFilters?: CustomerFilterValues) => {
    const f = currentFilters !== undefined ? currentFilters : filters
    const params = new URLSearchParams()
    params.set("page", String(page))
    params.set("limit", String(limit))

    if (f?.search && f.search.trim()) params.set("search", f.search.trim())
    if (f?.exactUsername && f.exactUsername.trim()) params.set("exactUsername", f.exactUsername.trim())
    if (f?.area && f.area.trim()) params.set("area", f.area.trim())
    if (f?.status && f.status !== "all") params.set("status", f.status)
    if (f?.onlineStatus && f.onlineStatus !== "all") params.set("onlineStatus", f.onlineStatus)
    if (f?.expiryFilter && f.expiryFilter !== "all") params.set("expiryFilter", f.expiryFilter)
    if (f?.from) params.set("from", f.from)
    if (f?.to) params.set("to", f.to)
    if (f?.packageId && f.packageId !== "all") params.set("packageId", f.packageId)
    if (f?.planId && f.planId !== "all") params.set("planId", f.planId)
    if (f?.duration && f.duration !== "all") params.set("duration", f.duration)
    if (f?.organizationId && f.organizationId !== "all") params.set("organizationId", f.organizationId)
    if (f?.branchId && f.branchId !== "all") params.set("branchId", f.branchId)
    if (f?.connectionType && f.connectionType !== "all") params.set("connectionType", f.connectionType)
    return params
  }

  const fetchRequestIdRef = React.useRef(0)

  const fetchCustomers = async (
    page: number = 1,
    limit: number = 10,
    currentFilters?: CustomerFilterValues,
    options?: { force?: boolean }
  ) => {
    const reqId = ++fetchRequestIdRef.current
    const params = buildCustomerQueryParams(page, limit, currentFilters)
    const branchKey = typeof window !== "undefined" ? (localStorage.getItem("selected-branch-id") || "all") : "all"
    const cacheKey = `customers_list_cache_v1:${branchKey}:${params.toString()}`

    // Instant restore from short-lived sessionStorage cache when returning from profile (skip when forced)
    if (!options?.force && typeof window !== "undefined") {
      try {
        const rawCached = sessionStorage.getItem(cacheKey)
        if (rawCached) {
          const parsed = JSON.parse(rawCached)
          if (parsed && Array.isArray(parsed.data) && Date.now() - Number(parsed.ts || 0) < 60 * 1000) {
            setCustomers(parsed.data)
            if (parsed.pagination) setPagination(parsed.pagination)
            if (parsed.summary) { setSummary(parsed.summary); onSummaryChange?.(parsed.summary) }
            setLoading(false)
            return
          }
        }
      } catch (_) {}
    }

    try {
      setLoading(true)
      setError(null)

      const data = await apiRequest<CustomersResponse & { summary?: any }>(`/customer?${params.toString()}`)
      if (reqId !== fetchRequestIdRef.current) return

      if (data && Array.isArray(data.data)) {
        setCustomers(data.data)
        if (data.pagination) {
          setPagination(data.pagination)
        }
        if (data.summary) {
          setSummary(data.summary)
          onSummaryChange?.(data.summary)
        }
        if (typeof window !== "undefined") {
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify({
              ts: Date.now(),
              data: data.data,
              pagination: data.pagination || null,
              summary: data.summary || null,
            }))
          } catch (_) {}
        }
      } else {
        setCustomers([])
        toast.error("Invalid customer data format received")
      }
    } catch (error: any) {
      if (reqId !== fetchRequestIdRef.current) return
      console.error("Error fetching customers:", error)
      setError(error.message || "Failed to fetch customers")
      toast.error("Failed to load customers")
    } finally {
      if (reqId === fetchRequestIdRef.current) {
        setLoading(false)
      }
    }
  }

  const fetchSmsProviders = async () => {
    try {
      const response = await apiRequest<any>("/service/isp?includeInactive=true")
      const list = Array.isArray(response) ? response : response?.data || []
      const providers = list.filter((item: any) => {
        const code = String(item.service?.code || "").toUpperCase()
        const name = String(item.service?.name || "").toUpperCase()
        const isSmsService = code.includes("SMS") || name.includes("SMS")
        return isSmsService && item.isEnabled === true && item.isDeleted !== true
      })
      setSmsProviders(providers)
      const defaultProvider =
        providers.find((item: any) => item.isActive === true && item.config?.isDefault === true) ||
        providers.find((item: any) => item.isActive === true) ||
        providers.find((item: any) => item.config?.isDefault === true) ||
        providers[0]
      if (defaultProvider?.service?.code) setSelectedSmsProvider(defaultProvider.service.code)
    } catch (error) {
      console.error("Failed to fetch SMS providers:", error)
      setSmsProviders([])
    }
  }

  const openSmsDialog = (customer: Customer) => {
    if (!customer.phoneNumber) {
      toast.error("Phone number is not available")
      return
    }
    setSmsCustomer(customer)
    setSmsMessage(`Dear ${customer.firstName || "Customer"}, thank you for contacting us.`)
  }

  const sendManualSms = async () => {
    if (!smsCustomer) return
    if (!selectedSmsProvider) return toast.error("No enabled SMS provider is configured")
    if (!smsMessage.trim()) return toast.error("Message is required")
    if (!smsCustomer.phoneNumber) return toast.error("Phone number is not available")

    try {
      setSendingSms(true)
      const result = await apiRequest<any>("/service/sms/send-bulk", {
        method: "POST",
        body: JSON.stringify({
          to: smsCustomer.phoneNumber,
          text: smsMessage.trim(),
          type: "customer",
          provider: selectedSmsProvider,
        })
      })
      if (result?.success === false || result?.data?.error) {
        const providerError = result?.data?.errors?.[0]?.message || result?.data?.data?.errors?.[0]?.message
        toast.error(providerError || result?.data?.message || result?.error || "Failed to send SMS")
        return
      }
      toast.success(result?.message || result?.data?.message || "SMS sent successfully")
      setSmsCustomer(null)
      setSmsMessage("")
    } catch (error: any) {
      toast.error(error.message || "Failed to send SMS")
    } finally {
      setSendingSms(false)
    }
  }

  const isInitialMount = React.useRef(true)

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false
      fetchCustomers(pagination.page, pagination.limit, filters)
      fetchVoipStatus()
      fetchSmsProviders()
      return
    }

    setPagination((prev) => ({ ...prev, page: 1 }))
    fetchCustomers(1, pagination.limit, filters)
  }, [
    filters?.search,
    filters?.exactUsername,
    filters?.area,
    filters?.status,
    filters?.onlineStatus,
    filters?.expiryFilter,
    filters?.from,
    filters?.to,
    filters?.packageId,
    filters?.planId,
    filters?.duration,
    filters?.organizationId,
    filters?.branchId,
    filters?.connectionType,
  ])

  useEffect(() => {
    if (customers.length === 0) return

    // Use batch-computed radiusRealtimeStatus and ontRealtimeStatus from listCustomers directly (no N+1 /customer/:id calls)
    setConnectionStatuses(prev => {
      const next = { ...prev }
      customers.forEach((c: any) => {
        next[c.id] = {
          radius: c.radiusRealtimeStatus || prev[c.id]?.radius || 'offline',
          acs: c.ontRealtimeStatus || prev[c.id]?.acs || (c.devices?.length ? 'offline' : 'N/A'),
          loading: false
        }
      })
      return next
    })
  }, [customers])

  const toggleSelectAll = () => {
    if (selectedCustomers.length === customers.length) {
      setSelectedCustomers([])
    } else {
      setSelectedCustomers(customers.map((customer) => customer.id.toString()))
    }
  }

  const toggleSelectCustomer = (id: string) => {
    if (selectedCustomers.includes(id)) {
      setSelectedCustomers(selectedCustomers.filter((customerId) => customerId !== id))
    } else {
      setSelectedCustomers([...selectedCustomers, id])
    }
  }

  const handleViewProfile = (customerId: string, e?: React.MouseEvent) => {
    if (e && (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1)) {
      e.preventDefault()
      window.open(`/customers/${customerId}`, "_blank", "noopener,noreferrer")
      return
    }
    if (typeof window !== "undefined") {
      sessionStorage.setItem("customers_return_url", `${window.location.pathname}${window.location.search}`)
    }
    router.push(`/customers/${customerId}`)
  }

  const handleOpenSelectedInNewTabs = () => {
    if (selectedCustomers.length === 0) return
    let blocked = 0
    selectedCustomers.forEach((cid) => {
      const w = window.open(`/customers/${cid}`, "_blank", "noopener,noreferrer")
      if (!w) blocked++
    })
    if (blocked > 0) {
      toast.error(`Browser blocked ${blocked} tab(s). Please allow pop-ups for this site to open multiple customers in new tabs.`)
    }
  }

  const canExportCustomers =
    isAdminUser || (hasPermission("export_data") && !hasPermission("customer_disable_excel_export_report"))

  const handleExportCustomers = async (onlySelected = false) => {
    let sourceRows: Customer[] = []
    if (onlySelected) {
      sourceRows = customers.filter((c) => selectedCustomers.includes(String(c.id)))
    } else {
      const tId = toast.loading("Fetching all matching customers for export...")
      try {
        let curPage = 1
        let totalPages = 1
        do {
          const params = buildCustomerQueryParams(curPage, 2000, filters)
          const resp = await apiRequest<CustomersResponse>(`/customer?${params.toString()}`)
          if (resp && Array.isArray(resp.data)) {
            sourceRows.push(...resp.data)
            totalPages = Math.max(1, Number(resp.pagination?.totalPages || 1))
          } else {
            break
          }
          curPage++
        } while (curPage <= totalPages && curPage <= 50)
      } catch (err: any) {
        toast.dismiss(tId)
        toast.error(err?.message || "Failed to fetch customers for export")
        return
      }
      toast.dismiss(tId)
    }

    if (!sourceRows.length) {
      toast.error("No customers to export")
      return
    }
    const esc = (v: any) => {
      const s = String(v ?? "")
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
    }
    const headers = [
      "Customer ID",
      "Name",
      ...(isSuperAdminUser ? ["Mobile / Phone"] : []),
      "Address",
      "Username",
      "Organization",
      "Branch",
      "Plan",
      "Status",
      "Expiry",
    ]
    const lines = [
      headers.join(","),
      ...sourceRows.map((c: any) => {
        const addr = [c.address, c.street, c.district].filter(Boolean).join(", ")
        return [
          c.customerUniqueId || c.id,
          `${c.firstName || ""} ${c.middleName || ""} ${c.lastName || ""}`.replace(/\s+/g, " ").trim(),
          ...(isSuperAdminUser ? [c.phoneNumber || ""] : []),
          addr,
          c.radiusUsername || c.connectionUsers?.[0]?.username || "",
          c.branch?.name || "",
          c.subBranch?.name || "",
          c.packageName || c.subscribedPkg?.packageName || "",
          c.status || "",
          c.planEnd ? new Date(c.planEnd).toISOString().slice(0, 10) : "",
        ]
          .map(esc)
          .join(",")
      }),
    ]
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success(`Exported ${sourceRows.length} customer(s)`)
  }

  const handleBulkStatusUpdate = async (nextStatus: "active" | "suspended") => {
    if (!isAdminUser || selectedCustomers.length === 0) return
    const tId = toast.loading(`Updating ${selectedCustomers.length} customer(s) to ${nextStatus}...`)
    let ok = 0
    for (const cid of selectedCustomers) {
      try {
        await apiRequest(`/customer/${cid}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        })
        ok++
      } catch {
        // continue remaining
      }
    }
    toast.success(`Updated ${ok}/${selectedCustomers.length} customer(s) to ${nextStatus}`, { id: tId })
    setSelectedCustomers([])
    fetchCustomers(pagination.page, pagination.limit, filters, { force: true })
  }

  const handleViewInvoices = (customerId: string) => {
    router.push(`/customers/${customerId}/invoices`)
  }

  const handleCheckConnection = async (customerId: string) => {
    const loadingToast = toast.loading("Checking connection status...")
    setConnectionStatuses(prev => ({
      ...prev,
      [customerId]: { radius: 'loading', acs: 'loading', loading: true }
    }))
    try {
      const res = await apiRequest<any>(`/customer/${customerId}`)
      if (res) {
        setConnectionStatuses(prev => ({
          ...prev,
          [customerId]: {
            radius: res.radiusRealtimeStatus || 'offline',
            acs: res.ontRealtimeStatus || 'offline',
            loading: false
          }
        }))
        toast.success(`Status: Radius is ${res.radiusRealtimeStatus || 'offline'}, ACS is ${res.ontRealtimeStatus || 'offline'}`, { id: loadingToast })
      }
    } catch (err: any) {
      setConnectionStatuses(prev => ({
        ...prev,
        [customerId]: { radius: 'error', acs: 'error', loading: false }
      }))
      toast.error("Failed to check connection status", { id: loadingToast })
    }
  }

  const handleDeleteCustomer = (customerId: string) => {
    setPendingDeleteCustomerId(customerId)
    setDeleteDialogOpen(true)
  }

  const handleStatusChange = async (customerId: string, newStatus: string) => {
    const loadingToast = toast.loading(`Updating status to ${newStatus}...`)
    try {
      await apiRequest(`/customer/${customerId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus }),
      })
      toast.success(`Status updated to ${newStatus}`, { id: loadingToast })
      fetchCustomers(pagination.page, pagination.limit, filters, { force: true })
    } catch (error: any) {
      console.error("Error updating customer status:", error)
      toast.error(error.message || "Failed to update status", { id: loadingToast })
    }
  }

  const confirmDeleteCustomer = async () => {
    if (!pendingDeleteCustomerId) return
    try {
      await apiRequest(`/customer/${pendingDeleteCustomerId}`, {
        method: 'DELETE',
      })

      toast.success("Customer deleted successfully")
      fetchCustomers(pagination.page, pagination.limit, filters, { force: true })
      setSelectedCustomers(selectedCustomers.filter(id => id !== pendingDeleteCustomerId))
    } catch (error: any) {
      console.error("Error deleting customer:", error)
      toast.error(error.message || "Failed to delete customer")
    } finally {
      setPendingDeleteCustomerId(null)
    }
  }

  const confirmBulkDelete = async () => {
    const ids = [...selectedCustomers]
    const loadingToast = toast.loading(`Deleting ${ids.length} customers...`)
    try {
      let deleted = 0
      for (const id of ids) {
        await apiRequest(`/customer/${id}`, { method: 'DELETE' })
        deleted += 1
      }
      toast.dismiss(loadingToast)
      toast.success(`${deleted} customers deleted successfully`)
      setSelectedCustomers([])
      fetchCustomers(pagination.page, pagination.limit, filters, { force: true })
    } catch (error: any) {
      toast.dismiss(loadingToast)
      toast.error(error.message || "Failed to delete selected customers")
    }
  }

  const getStatusIcon = (status: string) => {
    const statusLower = status.toLowerCase()
    switch (statusLower) {
      case "active": return <Check className="mr-2 h-4 w-4 text-green-500" />
      case "suspended": return <AlertTriangle className="mr-2 h-4 w-4 text-amber-500" />
      case "inactive": return <Ban className="mr-2 h-4 w-4 text-red-500" />
      default: return null
    }
  }

  const getStatusBadge = (status: string) => {
    const statusLower = status.toLowerCase()
    const variants: Record<string, string> = {
      active: "bg-green-500/10 text-green-500 border-green-500/20",
      trial: "bg-blue-500/10 text-blue-500 border-blue-500/20",
      suspended: "bg-amber-500/10 text-amber-500 border-amber-500/20",
      inactive: "bg-red-500/10 text-red-500 border-red-500/20",
    }
    return (
      <Badge variant="outline" className={variants[statusLower] || "bg-gray-500/10 text-gray-500 border-gray-500/20"}>
        {statusLower}
      </Badge>
    )
  }

  const getConnectionTypeBadge = (connectionType?: string) => {
    const typeLower = connectionType?.toLowerCase() ?? "unknown"
    const variants: Record<string, string> = {
      fiber: "bg-blue-500/10 text-blue-500 border-blue-500/20",
      pppoe: "bg-purple-500/10 text-purple-500 border-purple-500/20",
      hotspot: "bg-orange-500/10 text-orange-500 border-orange-500/20",
    }
    return (
      <Badge variant="outline" className={variants[typeLower] || "bg-gray-500/10 text-gray-500 border-gray-500/20"}>
        {typeLower}
      </Badge>
    )
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      day: '2-digit', month: 'short', year: 'numeric'
    })
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency', currency: 'NPR', minimumFractionDigits: 0
    }).format(price)
  }

  const getCustomerFullName = (customer: Customer) => {
    const name = [customer.firstName, customer.middleName, customer.lastName]
      .filter(Boolean)
      .join(" ")
      .trim()
    return name || customer.customerUniqueId || `Customer ${customer.id}`
  }

  const getCustomerInitials = (customer: Customer) => {
    const parts = [customer.firstName, customer.middleName, customer.lastName]
      .filter((name): name is string => Boolean(name && name.trim()))
      .flatMap((name) => name.trim().split(/\s+/))

    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
    return "CU"
  }

  const getCustomerProfilePictureUrl = (customer: Customer) => {
    const rawPicture = customer.profilePicture || customer.portalUser?.profilePicture
    return rawPicture ? buildApiAssetUrl(rawPicture) : ""
  }

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= pagination.totalPages) {
      setPagination(prev => ({ ...prev, page: newPage }))
      fetchCustomers(newPage, pagination.limit, filters)
    }
  }

  const handleLimitChange = (newLimit: number) => {
    setPagination(prev => ({ ...prev, limit: newLimit, page: 1 }))
    fetchCustomers(1, newLimit, filters)
  }

  if (loading && customers.length === 0) {
    return (
      <CardContainer
      title="Customers"
      description="All registered customers"
      actions={[
        {
          label: loading ? "Refreshing..." : "Refresh",
          onClick: () => fetchCustomers(pagination.page, pagination.limit, filters, { force: true }),
          variant: "outline" as const,
          icon: <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />,
        },
      ]}
    >
        <div className="flex justify-center items-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </CardContainer>
    )
  }

  if (error) {
    return (
      <CardContainer
      title="Customers"
      description="All registered customers"
      actions={[
        {
          label: loading ? "Refreshing..." : "Refresh",
          onClick: () => fetchCustomers(pagination.page, pagination.limit, filters, { force: true }),
          variant: "outline" as const,
          icon: <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />,
        },
      ]}
    >
        <div className="flex flex-col items-center py-12 gap-2">
          <AlertTriangle className="h-8 w-8 text-destructive" />
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" onClick={() => fetchCustomers(pagination.page, pagination.limit, filters, { force: true })}>
            Retry
          </Button>
        </div>
      </CardContainer>
    )
  }

  const hasActiveFilters = Boolean(
    filters?.search?.trim() ||
    (filters?.status && filters.status !== "all") ||
    (filters?.onlineStatus && filters.onlineStatus !== "all") ||
    (filters?.packageId && filters.packageId !== "all") ||
    (filters?.organizationId && filters.organizationId !== "all") ||
    (filters?.branchId && filters.branchId !== "all") ||
    (filters?.connectionType && filters.connectionType !== "all")
  )

  return (
    <>
    <ConfirmDialog
      open={deleteDialogOpen}
      onOpenChange={setDeleteDialogOpen}
      title="Delete customer?"
      description="This will revert the customer to a qualified lead. Customers with assigned hardware must return devices before deletion."
      confirmLabel="Delete Customer"
      cancelLabel="Cancel"
      variant="destructive"
      onConfirm={confirmDeleteCustomer}
    />
    <ConfirmDialog
      open={bulkDeleteDialogOpen}
      onOpenChange={setBulkDeleteDialogOpen}
      title="Delete selected customers?"
      description="Each selected customer will be reverted to a qualified lead. Any customer with assigned hardware will be rejected by the server until devices are returned."
      confirmLabel="Delete Selected"
      cancelLabel="Cancel"
      variant="destructive"
      onConfirm={confirmBulkDelete}
    />
    <div className="rounded-2xl border border-violet-200/70 bg-white/95 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.18)] dark:border-slate-800 dark:bg-slate-900/90 overflow-hidden">
      {/* Customers Card Header + Bulk Actions + Export + Columns */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-100/80 px-5 py-3.5 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-300">
              <Users className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">Customers</h2>
            </div>
          </div>

          {selectedCustomers.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-violet-200/80 bg-violet-50/70 px-2.5 py-1 dark:border-violet-800/50 dark:bg-violet-950/30">
              <span className="text-xs font-semibold text-violet-800 dark:text-violet-200">
                {selectedCustomers.length} selected
              </span>
              {canBulkUpdate && (
                <Button size="sm" onClick={openBulkUpdateDialog} className="h-7 rounded-lg bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] px-2.5 gap-1 text-[11px] text-white">
                  <SlidersHorizontal className="h-3 w-3" />
                  Bulk Update ({selectedCustomers.length})
                </Button>
              )}
              <Button variant="outline" size="sm" className="h-7 rounded-lg border-violet-200 bg-white px-2 text-[11px] dark:bg-slate-900" onClick={handleOpenSelectedInNewTabs}>
                <ExternalLink className="mr-1 h-3 w-3" />
                Open Tabs
              </Button>
              <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px]" onClick={() => setSelectedCustomers([])}>
                Clear
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canExportCustomers && (
            <Button
              size="sm"
              onClick={() => handleExportCustomers(selectedCustomers.length > 0)}
              className="h-8 rounded-xl bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] px-3.5 text-xs font-bold text-white shadow-sm hover:opacity-95"
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              {selectedCustomers.length > 0 ? `Export (${selectedCustomers.length})` : "Export"}
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 rounded-xl border-violet-200/80 bg-white gap-1.5 text-xs font-semibold shrink-0 dark:border-slate-700 dark:bg-slate-900">
                <Columns3 className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                Columns ({Object.values(visibleColumns).filter(Boolean).length})
                <ChevronDown className="h-3 w-3 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>Toggle Table Columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {CUSTOMER_TABLE_COLUMNS.map((col) => (
                <DropdownMenuCheckboxItem
                  key={col.key}
                  checked={Boolean(visibleColumns[col.key])}
                  onCheckedChange={() => toggleColumn(col.key)}
                  onSelect={(e) => e.preventDefault()}
                >
                  {col.label}
                </DropdownMenuCheckboxItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={resetColumns} className="justify-center text-xs text-muted-foreground">
                Reset to Default
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchCustomers(pagination.page, pagination.limit, filters, { force: true })}
            className="h-8 rounded-xl border-violet-200/80 bg-white px-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
            title="Refresh customers"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-violet-600 dark:text-violet-400 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      <div>
        <div className="relative w-full overflow-auto">
          {customers.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <p className="text-muted-foreground">
                {hasActiveFilters
                  ? "No customers match the current search or filter criteria."
                  : "No customers found"}
              </p>
              <div className="flex items-center justify-center gap-2">
                {hasActiveFilters && onResetFilters && (
                  <Button variant="outline" size="sm" onClick={onResetFilters}>
                    Clear Filters
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={() => router.push('/customers/new')}>
                  Add New Customer
                </Button>
              </div>
            </div>
          ) : (
            <>
              <table className="w-full caption-bottom text-sm">
                <thead>
                  <tr className="border-b border-violet-100/90 bg-violet-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300 whitespace-nowrap">
                    <th className="h-10 px-4 text-left align-middle">
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          checked={selectedCustomers.length === customers.length}
                          onCheckedChange={toggleSelectAll}
                          aria-label="Select all"
                        />
                        {visibleColumns.customerUniqueId && <span>Customer ID</span>}
                      </div>
                    </th>
                    {visibleColumns.customer && <th className="h-10 px-3 text-left align-middle">Customer Name</th>}
                    {visibleColumns.username && <th className="h-10 px-3 text-left align-middle">Username</th>}
                    {visibleColumns.phone && <th className="h-10 px-3 text-left align-middle">Phone</th>}
                    {visibleColumns.email && <th className="h-10 px-3 text-left align-middle">Email</th>}
                    {visibleColumns.branch && <th className="h-10 px-3 text-left align-middle">Branch</th>}
                    {visibleColumns.plan && <th className="h-10 px-3 text-left align-middle">Plan</th>}
                    {visibleColumns.speed && <th className="h-10 px-3 text-left align-middle">Speed</th>}
                    {visibleColumns.status && <th className="h-10 px-3 text-left align-middle">Status</th>}
                    {visibleColumns.connectionType && <th className="h-10 px-3 text-left align-middle">Type</th>}
                    {visibleColumns.radiusStatus && <th className="h-10 px-3 text-left align-middle">RADIUS</th>}
                    {visibleColumns.acsStatus && <th className="h-10 px-3 text-left align-middle">ACS / ONT</th>}
                    {visibleColumns.olt && <th className="h-10 px-3 text-left align-middle">OLT / Port</th>}
                    {visibleColumns.opticalPower && <th className="h-10 px-3 text-left align-middle">RX / TX / OLT</th>}
                    {visibleColumns.vlans && <th className="h-10 px-3 text-left align-middle">VLANs</th>}
                    {visibleColumns.deviceMac && <th className="h-10 px-3 text-left align-middle">Device / MAC</th>}
                    {visibleColumns.address && <th className="h-10 px-3 text-left align-middle">Address</th>}
                    {visibleColumns.panId && <th className="h-10 px-3 text-left align-middle">PAN / ID</th>}
                    {visibleColumns.expiration && <th className="h-10 px-3 text-left align-middle">Expiry Date</th>}
                    {visibleColumns.registered && <th className="h-10 px-3 text-left align-middle">Registered</th>}
                    <th className="h-10 px-3 text-right align-middle">Actions</th>
                  </tr>
                </thead>
                <tbody className="[&_tr:last-child]:border-0">
                  {customers.map((customer) => {
                    const customerId = customer.id.toString()
                    const fullName = getCustomerFullName(customer)
                    const serviceDetail = customer.serviceDetails?.[0]
                    const connectionType = serviceDetail?.connectionType
                    const deviceModel = customer.devices?.[0]?.model
                    const plan = customer.subscribedPkg
                    const isTrial = customer.customerSubscriptions?.[0]?.isTrial

                    return (
                      <tr
                        key={customerId}
                        className="border-b border-slate-100 transition-colors hover:bg-violet-50/45 dark:border-slate-800/80 dark:hover:bg-slate-800/45 cursor-pointer"
                        onClick={(e) => handleViewProfile(customerId, e)}
                        onAuxClick={(e) => {
                          if (e.button === 1) {
                            e.preventDefault()
                            window.open(`/customers/${customerId}`, "_blank", "noopener,noreferrer")
                          }
                        }}
                      >
                        <td className="px-3 py-2.5 align-middle whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center space-x-2">
                            <Checkbox
                              checked={selectedCustomers.includes(customerId)}
                              onCheckedChange={() => toggleSelectCustomer(customerId)}
                              aria-label={`Select ${fullName}`}
                            />
                            {visibleColumns.customerUniqueId && (
                            <a
                              href={`/customers/${customerId}`}
                              onClick={(e) => {
                                if (e.ctrlKey || e.metaKey || e.shiftKey) return
                                e.preventDefault()
                                handleViewProfile(customerId, e)
                              }}
                              className="font-mono text-xs font-medium text-foreground/90 hover:text-primary hover:underline whitespace-nowrap"
                            >
                              {customer.customerUniqueId || `CUST-${customer.id.toString().padStart(3, '0')}`}
                            </a>
                            )}
                          </div>
                        </td>
                        {visibleColumns.customer && (
                        <td className="px-3 py-2.5 align-middle">
                          <div className="flex items-center gap-2.5">
                            <Avatar className="h-8 w-8 shrink-0 border border-border/70">
                              {getCustomerProfilePictureUrl(customer) && (
                                <AvatarImage src={getCustomerProfilePictureUrl(customer)} alt={fullName} />
                              )}
                              <AvatarFallback className="bg-primary/10 text-primary font-semibold text-xs">{getCustomerInitials(customer)}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <a
                                href={`/customers/${customerId}`}
                                onClick={(e) => {
                                  if (e.ctrlKey || e.metaKey || e.shiftKey) {
                                    e.stopPropagation()
                                    return
                                  }
                                  e.preventDefault()
                                  e.stopPropagation()
                                  handleViewProfile(customerId, e)
                                }}
                                className="font-medium text-sm hover:underline block truncate max-w-[180px]"
                              >
                                {fullName}
                              </a>
                            </div>
                          </div>
                        </td>
                        )}
                        {visibleColumns.username && (
                        <td className="px-3 py-2.5 align-middle font-mono text-xs whitespace-nowrap">
                          {customer.connectionUsers?.[0]?.username || 'N/A'}
                        </td>
                        )}
                        {visibleColumns.phone && (
                        <td className="px-3 py-2.5 align-middle text-xs whitespace-nowrap">
                          {customer.phoneNumber || '—'}
                        </td>
                        )}
                        {visibleColumns.email && (
                        <td className="px-3 py-2.5 align-middle text-xs text-muted-foreground max-w-[180px] truncate">
                          {customer.email || '—'}
                        </td>
                        )}
                        {visibleColumns.branch && (
                        <td className="px-3 py-2.5 align-middle text-xs whitespace-nowrap">
                          {customer.subBranch?.name || customer.branch?.name || customer.organizationName || 'N/A'}
                        </td>
                        )}
                        {visibleColumns.plan && (
                        <td className="px-3 py-2.5 align-middle text-xs font-medium whitespace-nowrap">
                          {plan?.packagePlanDetails?.planName ?? 'N/A'}
                        </td>
                        )}
                        {visibleColumns.speed && (
                        <td className="px-3 py-2.5 align-middle text-xs text-muted-foreground whitespace-nowrap">
                          {plan?.packagePlanDetails?.downSpeed ? `${plan.packagePlanDetails.downSpeed} Mbps` : '—'}
                          {plan?.packageDuration ? ` · ${plan.packageDuration}` : ''}
                        </td>
                        )}
                        {visibleColumns.status && (
                        <td className="px-3 py-2.5 align-middle whitespace-nowrap">
                          <div className="flex items-center gap-1">
                            {getStatusBadge(customer.status)}
                            {isTrial && (
                              <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20 text-[10px]">
                                Trial
                              </Badge>
                            )}
                          </div>
                        </td>
                        )}
                        {visibleColumns.connectionType && (
                        <td className="px-3 py-2.5 align-middle whitespace-nowrap">
                          {getConnectionTypeBadge(connectionType)}
                        </td>
                        )}
                        {visibleColumns.radiusStatus && (
                        <td className="px-3 py-2.5 align-middle whitespace-nowrap">
                          {connectionStatuses[customerId]?.loading ? (
                            <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                          ) : (
                            <Badge
                              variant="outline"
                              className={
                                connectionStatuses[customerId]?.radius === 'online'
                                  ? 'bg-green-500/10 text-green-600 border-green-500/20 text-[10px] px-1.5 py-0'
                                  : 'bg-red-500/10 text-red-500 border-red-500/20 text-[10px] px-1.5 py-0'
                              }
                            >
                              {connectionStatuses[customerId]?.radius || 'offline'}
                            </Badge>
                          )}
                        </td>
                        )}
                        {visibleColumns.acsStatus && (
                        <td className="px-3 py-2.5 align-middle whitespace-nowrap">
                          {connectionStatuses[customerId]?.loading ? (
                            <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                          ) : (
                            <Badge
                              variant="outline"
                              className={
                                connectionStatuses[customerId]?.acs === 'online'
                                  ? 'bg-green-500/10 text-green-600 border-green-500/20 text-[10px] px-1.5 py-0'
                                  : 'bg-red-500/10 text-red-500 border-red-500/20 text-[10px] px-1.5 py-0'
                              }
                            >
                              {connectionStatuses[customerId]?.acs || 'offline'}
                            </Badge>
                          )}
                        </td>
                        )}
                        {visibleColumns.olt && (
                        <td className="px-3 py-2.5 align-middle text-xs whitespace-nowrap">
                          {customer.oltName || serviceDetail?.olt?.name ? (
                            <div className="flex flex-col leading-tight">
                              <span className="font-medium truncate max-w-[140px]" title={customer.oltName || serviceDetail?.olt?.name}>
                                {customer.oltName || serviceDetail?.olt?.name}
                              </span>
                              {(customer.oltPort || serviceDetail?.oltPort) && (
                                <span className="font-mono text-[10px] text-muted-foreground">
                                  {customer.oltPort || serviceDetail?.oltPort}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        )}
                        {visibleColumns.opticalPower && (
                        <td className="px-3 py-2.5 align-middle font-mono text-[11px] whitespace-nowrap">
                          {(customer.rxPower !== null && customer.rxPower !== undefined) ||
                           (customer.txPower !== null && customer.txPower !== undefined) ||
                           (customer.oltRxPower !== null && customer.oltRxPower !== undefined) ? (
                            <div className="flex flex-col leading-tight gap-0.5">
                              {customer.rxPower !== null && customer.rxPower !== undefined && (
                                <span
                                  className={
                                    Number(customer.rxPower) < -27
                                      ? "text-red-500 font-semibold"
                                      : Number(customer.rxPower) < -24
                                      ? "text-amber-500 font-semibold"
                                      : "text-emerald-600 dark:text-emerald-400 font-semibold"
                                  }
                                >
                                  RX: {Number(customer.rxPower).toFixed(2)} dBm
                                </span>
                              )}
                              {customer.txPower !== null && customer.txPower !== undefined && (
                                <span className="text-[10px] text-sky-600 dark:text-sky-400">
                                  TX: {Number(customer.txPower).toFixed(2)} dBm
                                </span>
                              )}
                              {customer.oltRxPower !== null && customer.oltRxPower !== undefined && (
                                <span className="text-[10px] text-muted-foreground">
                                  OLT: {Number(customer.oltRxPower).toFixed(2)} dBm
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        )}
                        {visibleColumns.vlans && (
                        <td className="px-3 py-2.5 align-middle font-mono text-xs whitespace-nowrap">
                          {serviceDetail?.vlanDetails && serviceDetail.vlanDetails.length > 0
                            ? serviceDetail.vlanDetails.map((v) => v.vlanId).join(", ")
                            : serviceDetail?.vlanId || "—"}
                        </td>
                        )}
                        {visibleColumns.deviceMac && (
                        <td className="px-3 py-2.5 align-middle font-mono text-xs whitespace-nowrap">
                          {[deviceModel, customer.macAddress || customer.devices?.[0]?.macAddress].filter(Boolean).join(" · ") || "—"}
                        </td>
                        )}
                        {visibleColumns.address && (
                        <td className="px-3 py-2.5 align-middle text-xs max-w-[180px] truncate">
                          {customer.fullAddress || customer.address || [customer.street, customer.district, customer.state].filter(Boolean).join(", ") || '—'}
                        </td>
                        )}
                        {visibleColumns.panId && (
                        <td className="px-3 py-2.5 align-middle font-mono text-xs whitespace-nowrap">
                          {customer.panNo || customer.idNumber || '—'}
                        </td>
                        )}
                        {visibleColumns.expiration && (
                        <td className="px-3 py-2.5 align-middle whitespace-nowrap">
                          {customer.customerSubscriptions?.[0]?.planEnd ? (() => {
                            const planEndMs = new Date(customer.customerSubscriptions[0].planEnd).getTime()
                            const diffDays = Math.ceil((planEndMs - Date.now()) / (1000 * 60 * 60 * 24))
                            const isExpired = planEndMs < Date.now()
                            return (
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-xs">
                                  {formatDate(customer.customerSubscriptions[0].planEnd)}
                                </span>
                                {isExpired ? (
                                  <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/20 text-[10px] px-1.5 py-0">
                                    Expired {Math.abs(diffDays)}d
                                  </Badge>
                                ) : (
                                  <Badge
                                    variant="outline"
                                    className={`text-[10px] px-1.5 py-0 ${
                                      diffDays <= 3
                                        ? "bg-red-500/10 text-red-600 border-red-500/20"
                                        : diffDays <= 7
                                        ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                                        : "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                    }`}
                                  >
                                    {diffDays}d left
                                  </Badge>
                                )}
                              </div>
                            )
                          })() : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                        )}
                        {visibleColumns.registered && (
                        <td className="p-4 align-middle text-xs text-muted-foreground">
                          {formatDate(customer.convertedAt || customer.createdAt)}
                        </td>
                        )}
                        <td className="p-4 align-middle" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" title="Quick Details" onClick={() => setQuickViewCustomer(customer)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <span className="sr-only">Open menu</span>
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>Actions</DropdownMenuLabel>
                              <DropdownMenuItem onClick={() => setQuickViewCustomer(customer)}>
                                <Eye className="mr-2 h-4 w-4" /> Quick Details
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleViewProfile(customerId)}>
                                <User className="mr-2 h-4 w-4" /> View Profile
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => window.open(`/customers/${customerId}`, "_blank", "noopener,noreferrer")}>
                                <ExternalLink className="mr-2 h-4 w-4" /> Open in New Tab
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleViewInvoices(customerId)}>
                                <FileText className="mr-2 h-4 w-4" /> View Invoices
                              </DropdownMenuItem>
                               <DropdownMenuItem onClick={() => handleCheckConnection(customerId)}>
                                <Wifi className="mr-2 h-4 w-4" /> Check Connection
                              </DropdownMenuItem>
                              {canSendSms && (
                                <DropdownMenuItem onClick={() => openSmsDialog(customer)}>
                                  <MessageSquare className="mr-2 h-4 w-4" /> Send SMS
                                </DropdownMenuItem>
                              )}
                              {canChangeBranch && (
                                <DropdownMenuItem onClick={() => openOrgBranchDialog(customer)}>
                                  <Building2 className="mr-2 h-4 w-4" /> Change Org / Branch
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              {String(customer.status || "").toLowerCase() === "trial" ? (
                                <DropdownMenuItem onClick={() => handleStatusChange(customerId, 'active')}>
                                  <CheckCircle className="mr-2 h-4 w-4 text-green-500" /> Change to Active
                                </DropdownMenuItem>
                              ) : canChangeToTrial ? (
                                <DropdownMenuItem onClick={() => handleStatusChange(customerId, 'trial')}>
                                  <Clock className="mr-2 h-4 w-4 text-blue-500" /> Change to Trial
                                </DropdownMenuItem>
                              ) : null}
                              <DropdownMenuSub>
                                <DropdownMenuSubTrigger>
                                  <User className="mr-2 h-4 w-4" /> Change Status
                                </DropdownMenuSubTrigger>
                                <DropdownMenuSubContent>
                                  <DropdownMenuItem onClick={() => handleStatusChange(customerId, 'active')}>
                                    Active
                                  </DropdownMenuItem>
                                  {canChangeToTrial && (
                                    <DropdownMenuItem onClick={() => handleStatusChange(customerId, 'trial')}>
                                      Trial
                                    </DropdownMenuItem>
                                  )}
                                  <DropdownMenuItem onClick={() => handleStatusChange(customerId, 'inactive')}>
                                    Inactive
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleStatusChange(customerId, 'suspended')}>
                                    Suspended
                                  </DropdownMenuItem>
                                </DropdownMenuSubContent>
                              </DropdownMenuSub>
                              <DropdownMenuSeparator />
                              {customer.isDeleted && (isAdminUser || hasPermission("customer_restore")) ? (
                                <DropdownMenuItem
                                  className="text-emerald-600"
                                  onClick={async () => {
                                    try {
                                      await apiRequest(`/customer/${customerId}/restore`, { method: "POST" })
                                      toast.success("Customer restored successfully")
                                      fetchCustomers(pagination.page, pagination.limit, filters, { force: true })
                                    } catch (err: any) {
                                      toast.error(err?.message || "Failed to restore customer")
                                    }
                                  }}
                                >
                                  <RefreshCw className="mr-2 h-4 w-4" /> Restore Customer
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem className="text-red-600" onClick={() => handleDeleteCustomer(customerId)}>
                                  Delete Customer
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              <Dialog open={Boolean(quickViewCustomer)} onOpenChange={(o) => !o && setQuickViewCustomer(null)}>
                <DialogContent className="sm:max-w-[560px]">
                  <DialogHeader>
                    <DialogTitle>
                      {quickViewCustomer ? getCustomerFullName(quickViewCustomer) : "Customer Details"}
                    </DialogTitle>
                    <DialogDescription>
                      {quickViewCustomer?.customerUniqueId || `CUST-${quickViewCustomer?.id}`} · {quickViewCustomer?.status}
                    </DialogDescription>
                  </DialogHeader>
                  {quickViewCustomer && (
                    <div className="grid gap-3 py-2 text-sm md:grid-cols-2">
                      <div><span className="text-xs text-muted-foreground block">Username</span><span className="font-mono">{quickViewCustomer.connectionUsers?.[0]?.username || "N/A"}</span></div>
                      <div><span className="text-xs text-muted-foreground block">Phone</span><span>{quickViewCustomer.phoneNumber || "—"} {quickViewCustomer.secondaryPhone ? `/ ${quickViewCustomer.secondaryPhone}` : ""}</span></div>
                      <div><span className="text-xs text-muted-foreground block">Email</span><span>{quickViewCustomer.email || "—"}</span></div>
                      <div><span className="text-xs text-muted-foreground block">Plan</span><span>{quickViewCustomer.subscribedPkg?.packagePlanDetails?.planName || "N/A"} ({quickViewCustomer.subscribedPkg?.packageDuration || "—"})</span></div>
                      <div className="md:col-span-2"><span className="text-xs text-muted-foreground block">Address</span><span>{quickViewCustomer.fullAddress || quickViewCustomer.address || [quickViewCustomer.street, quickViewCustomer.district, quickViewCustomer.state].filter(Boolean).join(", ") || "—"}</span></div>
                      <div><span className="text-xs text-muted-foreground block">Branch</span><span>{quickViewCustomer.subBranch?.name || quickViewCustomer.branch?.name || "N/A"}</span></div>
                      <div><span className="text-xs text-muted-foreground block">Device / MAC</span><span className="font-mono text-xs">{quickViewCustomer.devices?.[0]?.model || "—"} · {quickViewCustomer.macAddress || quickViewCustomer.devices?.[0]?.macAddress || "—"}</span></div>
                      <div><span className="text-xs text-muted-foreground block">PAN / ID</span><span className="font-mono text-xs">{quickViewCustomer.panNo || "—"} / {quickViewCustomer.idNumber || "—"}</span></div>
                      <div><span className="text-xs text-muted-foreground block">Expiration</span><span>{quickViewCustomer.customerSubscriptions?.[0]?.planEnd ? formatDate(quickViewCustomer.customerSubscriptions[0].planEnd) : "N/A"}</span></div>
                    </div>
                  )}
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setQuickViewCustomer(null)}>Close</Button>
                    {quickViewCustomer && (
                      <Button onClick={() => { const id = quickViewCustomer.id.toString(); setQuickViewCustomer(null); handleViewProfile(id) }}>
                        Open Full Profile
                      </Button>
                    )}
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {/* Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-violet-100/80 bg-violet-50/25 px-5 py-3 dark:border-slate-800 dark:bg-slate-900/50">
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Showing <strong className="text-slate-900 dark:text-white">{(pagination.page - 1) * pagination.limit + 1}</strong> to <strong className="text-slate-900 dark:text-white">{Math.min(pagination.page * pagination.limit, pagination.total)}</strong> of <strong className="text-slate-900 dark:text-white">{pagination.total.toLocaleString()}</strong> customers
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs text-slate-500">Rows per page:</span>
                    <select
                      className="h-8 rounded-xl border border-violet-200/80 bg-white px-2.5 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
                      value={pagination.limit}
                      onChange={(e) => handleLimitChange(Number(e.target.value))}
                    >
                      {[5, 10, 20, 25, 50, 100].map(limit => (
                        <option key={limit} value={limit}>{limit}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center space-x-1">
                    <Button variant="outline" size="sm" className="h-8 rounded-xl border-violet-200/80 px-3 text-xs font-semibold" onClick={() => handlePageChange(pagination.page - 1)} disabled={pagination.page === 1}>
                      Previous
                    </Button>
                    <div className="flex items-center space-x-1">
                      {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                        .filter(page => Math.abs(page - pagination.page) <= 2 || page === 1 || page === pagination.totalPages)
                        .map((page, idx, arr) => (
                          <React.Fragment key={page}>
                            {idx > 0 && arr[idx - 1] !== page - 1 && <span className="px-1.5 text-xs text-slate-400">…</span>}
                            <Button
                              variant={pagination.page === page ? "default" : "outline"}
                              size="sm"
                              className={`h-8 min-w-[32px] rounded-xl text-xs font-bold ${
                                pagination.page === page
                                  ? "bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] text-white border-0 shadow-xs"
                                  : "border-violet-200/80"
                              }`}
                              onClick={() => handlePageChange(page)}
                            >
                              {page}
                            </Button>
                          </React.Fragment>
                        ))}
                    </div>
                    <Button variant="outline" size="sm" className="h-8 rounded-xl border-violet-200/80 px-3 text-xs font-semibold" onClick={() => handlePageChange(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages}>
                      Next →
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bulk Actions */}
      {selectedCustomers.length > 0 && (
        <div className="mx-5 my-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-200/80 bg-violet-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
          <span className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{selectedCustomers.length}</span> customers selected
          </span>
          <div className="flex items-center gap-2">
            {canBulkUpdate && (
              <Button size="sm" onClick={openBulkUpdateDialog} className="gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Bulk Update ({selectedCustomers.length})
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">Bulk Actions</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canBulkUpdate && (
                  <DropdownMenuItem onClick={openBulkUpdateDialog}>
                    <SlidersHorizontal className="mr-2 h-4 w-4 text-primary" />
                    Bulk Update Plan / Branch / Status ({selectedCustomers.length})
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={handleOpenSelectedInNewTabs}>
                <ExternalLink className="mr-2 h-4 w-4" />
                Open Selected in New Tab ({selectedCustomers.length})
              </DropdownMenuItem>
              {canExportCustomers && (
                <DropdownMenuItem onClick={() => handleExportCustomers(true)}>
                  <Download className="mr-2 h-4 w-4" />
                  Export Selected ({selectedCustomers.length})
                </DropdownMenuItem>
              )}
              {isAdminUser && (
                <>
                  <DropdownMenuItem onClick={() => handleBulkStatusUpdate("active")}>
                    <CheckCircle className="mr-2 h-4 w-4 text-green-600" />
                    Bulk Activate Selected
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleBulkStatusUpdate("suspended")}>
                    <Ban className="mr-2 h-4 w-4 text-amber-600" />
                    Bulk Suspend Selected
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-red-600"
                onClick={() => setBulkDeleteDialogOpen(true)}
              >
                Delete Selected
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
        </div>
      )}

      {/* Bulk Update Dialog */}
      <Dialog open={bulkUpdateOpen} onOpenChange={(open) => !bulkUpdating && setBulkUpdateOpen(open)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-5 w-5 text-primary" />
              Bulk Update Customers ({selectedCustomers.length})
            </DialogTitle>
            <DialogDescription>
              Only the fields you select below will be updated for all {selectedCustomers.length} selected customers. Leave any field empty to keep it unchanged.
            </DialogDescription>
          </DialogHeader>

          {loadingBulkOptions ? (
            <div className="flex items-center justify-center py-8 gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading plans and branches...
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label>Change Package / Plan (Optional)</Label>
                <SearchableSelect
                  options={[
                    { value: "", label: "— Keep current plan —" },
                    ...bulkPackages.map((p: any) => ({
                      value: String(p.id),
                      label: `${p.packagePlanDetails?.planName ? `${p.packagePlanDetails.planName} — ` : ""}${p.packageName || `Package #${p.id}`}${p.packageDuration ? ` (${p.packageDuration})` : ""}${p.price !== undefined ? ` • NPR ${Number(p.price).toLocaleString()}` : ""}`,
                    })),
                  ]}
                  value={bulkPkgId}
                  onValueChange={(val) => setBulkPkgId(Array.isArray(val) ? (val[0] || "") : String(val || ""))}
                  placeholder="Select new package plan..."
                  searchPlaceholder="Search plan or package..."
                />
                {bulkPkgId && (
                  <label className="flex items-center gap-2 text-xs text-muted-foreground pt-1 cursor-pointer">
                    <Checkbox
                      checked={bulkSyncRadius}
                      onCheckedChange={(checked) => setBulkSyncRadius(Boolean(checked))}
                    />
                    Sync new plan speed/group to RADIUS &amp; reconnect sessions
                  </label>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Organization (Optional)</Label>
                  <Select
                    value={bulkOrgId || "__unchanged__"}
                    onValueChange={(v) => {
                      setBulkOrgId(v === "__unchanged__" ? "" : v)
                      setBulkSubBranchId("")
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Keep current organization" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__unchanged__">— Keep current —</SelectItem>
                      {branchesList
                        .filter((b) => !b.parentId)
                        .map((b) => (
                          <SelectItem key={b.id} value={String(b.id)}>
                            {b.name}{b.code ? ` (${b.code})` : ""}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Sub-Branch (Optional)</Label>
                  <Select
                    value={bulkSubBranchId || "__unchanged__"}
                    onValueChange={(v) => setBulkSubBranchId(v === "__unchanged__" ? "" : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Keep current sub-branch" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__unchanged__">— Keep current —</SelectItem>
                      <SelectItem value="none">Clear Sub-Branch (None)</SelectItem>
                      {branchesList
                        .filter((b) => b.parentId && (!bulkOrgId || String(b.parentId) === bulkOrgId))
                        .map((b) => (
                          <SelectItem key={b.id} value={String(b.id)}>
                            {b.name}{b.code ? ` (${b.code})` : ""}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Status (Optional)</Label>
                  <Select
                    value={bulkStatus || "__unchanged__"}
                    onValueChange={(v) => setBulkStatus(v === "__unchanged__" ? "" : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Keep current status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__unchanged__">— Keep current —</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="suspended">Suspended</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                      <SelectItem value="terminated">Terminated</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Auto-Renew (Optional)</Label>
                  <Select
                    value={bulkAutoRenew || "__unchanged__"}
                    onValueChange={(v) => setBulkAutoRenew(v === "__unchanged__" ? "" : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Keep current setting" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__unchanged__">— Keep current —</SelectItem>
                      <SelectItem value="true">Enable Auto-Renew</SelectItem>
                      <SelectItem value="false">Disable Auto-Renew</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkUpdateOpen(false)} disabled={bulkUpdating}>
              Cancel
            </Button>
            <Button onClick={handleApplyBulkUpdate} disabled={bulkUpdating || loadingBulkOptions}>
              {bulkUpdating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                `Apply to ${selectedCustomers.length} Customer(s)`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manual SMS Dialog */}
      <Dialog open={!!smsCustomer} onOpenChange={(open) => !open && setSmsCustomer(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send SMS</DialogTitle>
            <DialogDescription>
              Send a manual SMS to {smsCustomer ? `${smsCustomer.firstName} ${smsCustomer.lastName}` : "customer"}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>SMS Provider</Label>
              <Select value={selectedSmsProvider} onValueChange={setSelectedSmsProvider}>
                <SelectTrigger>
                  <SelectValue placeholder="Select provider" />
                </SelectTrigger>
                <SelectContent>
                  {smsProviders.length > 0 ? (
                    smsProviders.map((provider) => (
                      <SelectItem key={String(provider.service?.code || provider.id)} value={String(provider.service?.code || "")}>
                        {provider.service?.name || provider.service?.code}
                        {provider.isActive === false ? " (Inactive)" : ""}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="__none__" disabled>No enabled SMS services configured</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input value={smsCustomer?.phoneNumber || ""} readOnly />
            </div>
            <div className="space-y-2">
              <Label>Message</Label>
              <Textarea value={smsMessage} onChange={(event) => setSmsMessage(event.target.value)} rows={5} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSmsCustomer(null)}>Cancel</Button>
            <Button onClick={sendManualSms} disabled={sendingSms}>
              <Send className="mr-2 h-4 w-4" />
              {sendingSms ? "Sending..." : "Send SMS"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(orgBranchCustomer)} onOpenChange={(open) => !open && setOrgBranchCustomer(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Organization &amp; Branch</DialogTitle>
            <DialogDescription>
              Update organization and branch assignment for {orgBranchCustomer ? getCustomerFullName(orgBranchCustomer) : "customer"}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Organization *</Label>
              <Select
                value={selectedOrgId}
                onValueChange={(value) => {
                  setSelectedOrgId(value)
                  setSelectedBranchId("")
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select organization" />
                </SelectTrigger>
                <SelectContent>
                  {branchesList
                    .filter((b) => !b.parentId)
                    .map((org) => (
                      <SelectItem key={String(org.id)} value={String(org.id)}>
                        {org.name}{org.code ? ` (${org.code})` : ""}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Branch / Sub-branch (Optional)</Label>
              <Select
                value={selectedBranchId || "none"}
                onValueChange={(value) => setSelectedBranchId(value === "none" ? "" : value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select branch (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None / Direct under Organization</SelectItem>
                  {branchesList
                    .filter((b) => Boolean(b.parentId) && (!selectedOrgId || String(b.parentId) === selectedOrgId))
                    .map((branch) => (
                      <SelectItem key={String(branch.id)} value={String(branch.id)}>
                        {branch.name}{branch.code ? ` (${branch.code})` : ""}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOrgBranchCustomer(null)}>Cancel</Button>
            <Button onClick={handleSaveOrgBranch} disabled={savingOrgBranch}>
              {savingOrgBranch && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </>
  )
}
