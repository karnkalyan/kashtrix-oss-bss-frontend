"use client"

import React, { useState, useEffect, useCallback, useRef, useMemo } from "react"
import { useParams, useRouter } from "next/navigation"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { CustomerInvoices } from "@/components/customers/customer-invoices"
import { CustomerSmsLogsTab } from "@/components/customers/customer-sms-logs-tab"
import { CustomerTickets } from "@/components/customers/customer-tickets"
import { CustomerOLTFinder } from "@/components/customers/customer-olt-finder"
import { OpticalPowerIndicator } from "@/components/tr069/optical-power-indicator"
import { CustomerAcsWorkspace } from "@/components/tr069/customer-acs-workspace"
import {
  HeaderBackdropTowersSvg,
  HeroTelecomTowerSvg,
  KpiGlowBadge,
  KpiSparklineSvg,
  OpticalSignalBarsSvg,
  OltChassisIconSvg,
  RadiusTrendGraphicSvg,
  FiberOpticPlatformBanner,
  CustomerProfileAnalyticsRow,
  ProfileTabBanner,
  ProfileSectionCard,
  ProfileKpiCard,
  ProfileDetailRow,
  formatAuditLogSummary,
  type LiveOltOpticalSnapshot,
} from "@/components/customers/customer-profile-artwork"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Progress } from "@/components/ui/progress"
import { toast } from "react-hot-toast"
import { CreateCustomInvoiceModal } from "@/components/finance/create-custom-invoice-modal"
import { NepalPayQrModal, useNepalPayEnabled } from "@/components/payments/nepalpay-qr-modal"
import { ScrollArea } from "@/components/ui/scroll-area"
import { allocateLineDiscountsUI } from "@/lib/discount-calc"
import { useUsernameAvailability, getUsernameStatusClassName } from "@/hooks/use-username-availability"
import {
  User,
  Home,
  ArrowLeft,
  Printer,
  Building2,
  ArrowRight,
  BarChart3,
  Mail,
  Phone,
  MapPin,
  Calendar,
  CreditCard,
  Wifi,
  FileText,
  LifeBuoy,
  Activity,
  Clock,
  Network,
  Cable,
  Router,
  Settings,
  AlertCircle,
  Trash2,
  Loader2,
  Package,
  RefreshCw,
  Shield,
  Award,
  Users,
  FileCheck,
  XCircle,
  Link,
  Globe,
  HardDrive,
  Box,
  Server,
  Split,
  Cpu,
  Zap,
  BarChart,
  Play,
  Pause,
  ArrowRightLeft,
  Plus,
  Search,
  Check,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  RotateCcw,
  Eye,
  EyeOff,
  Key,
  Tv,
  WifiOff,
  Download,
  Upload,
  ExternalLink,
  ImageIcon,
  History,
  StickyNote,
  Pin
} from "lucide-react"
import { apiRequest, buildApiAssetUrl, getDynamicBaseUrl } from "@/lib/api"
import { makeVoipCall } from "@/lib/voip"
import { ServicesAPI } from "@/lib/api/service"
import { useAuth } from "@/contexts/AuthContext"
import { Switch } from "@/components/ui/switch"

// TR-069 components
import { TR069DeviceDetails } from "@/components/tr069/device-details"
import { TR069DeviceWanConnections } from "@/components/tr069/device-wan-connections"
import { TR069DeviceWifi } from "@/components/tr069/device-wifi"
import { TR069DeviceLanInfo } from "@/components/tr069/device-lan"
import { TR069DeviceNeighbors } from "@/components/tr069/device-neighbors"

// Realtime Usage Chart
import { RealtimeUsageChart } from "@/components/customers/realtime-charts"
import { CustomerBillingManagement } from "@/components/customers/customer-billing-management"
import { NetTVDeviceOrderDialog, NetTVDialog } from "@/components/customers/add-customer-form"
import { InvoiceItemSelector } from "@/components/finance/invoice-item-selector"

import { SearchableSelect } from "@/components/ui/searchable-select"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import { Alert, AlertDescription } from "@/components/ui/alert"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

// Chart.js (for DataUsageHistory)
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js"
import { Line } from "react-chartjs-2"
import { useTheme } from "next-themes"

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler)

// ========== Types ==========

interface OLT {
  id: number
  name: string
  ipAddress: string
  model: string
  ports: number
  serviceBoards?: Array<{
    id: string
    slot: number
    type: string
    portCount: number
    usedPorts: number
    availablePorts: number
    status: string
  }>
  vlans?: Array<{
    id: string
    vlanId: number
    name: string
    description?: string
    gemIndex?: number
    priority?: number
    status: string
  }>
  profiles?: Array<{
    id: string
    profileId: string
    name: string
    type: string
    description?: string
  }>
  loadFiles?: Array<{
    id: string
    filename: string
    tftpHost: string
  }>
}

interface Splitter {
  id: number
  name: string
  splitterId: string
  splitRatio: string
  portCount: number
  oltId?: number
  location?: {
    latitude?: number
    longitude?: number
    site?: string
  }
  status?: string
  splitterType?: string
  availablePorts?: number
  distance?: number // for nearest calculation
  olt?: {
    id: number
    name: string
    ipAddress: string
  } | null
  connectedServiceBoard?: {
    oltId: string
    oltName: string
    boardPort: string
    port?: string
    boardSlot: number
    boardType?: string // to determine EPON/GPON
  } | null
  upstreamFiber?: { port?: string } | null
  isMaster?: boolean
  masterSplitterId?: string | null
}

function resolveSplitterBoardPort(path: Splitter[]): string {
  for (const splitter of path) {
    const board = splitter.connectedServiceBoard
    const port = board?.boardPort || board?.port || splitter.upstreamFiber?.port
    if (port) return String(port)
  }
  return ""
}

interface CustomerDevice {
  id?: number
  deviceType: string
  brand: string
  model: string
  serialNumber: string
  macAddress: string
  ponSerial?: string
  ponVendorIdIncluded?: boolean
  notes: string
  inventoryItemId?: number
  provisioningStatus?: string
}

interface Customer {

  id: number
  customerUniqueId: string | null
  panNo?: string
  idNumber: string
  leadId?: number
  membershipId: number | null
  branchId: number | null
  subBranchId?: number | null
  ispId: number
  isRechargeable: boolean
  isFree?: boolean
  installedById: number | null
  oltId: number | null
  splitterId: number | null
  existingISPId: number | null
  assignedPkg: number
  subscribedPkgId: number
  status: string
  isDeleted: boolean
  onboardStatus: string
  createdAt: string
  updatedAt: string
  primaryDeviceSerial?: string | null
  packagePrice: {
    id: number
    planId: number
    price: number
    packageDuration: string
    referenceId: string
    packageName: string
    isTrial: boolean
    isActive: boolean
    isDeleted: boolean
    packagePlanDetails: {
      id: number
      planName: string
      planCode: string
      connectionType: number
      dataLimit: number
      downSpeed: number
      upSpeed: number
      deviceLimit: number
      isPopular: boolean
      description: string
      isActive: boolean
      isDeleted: boolean
    }
  }
  subscribedPkg: {
    id: number
    planId: number
    price: number
    packageDuration: string
    referenceId: string
    packageName: string
    isTrial: boolean
    isActive: boolean
    isDeleted: boolean
    packagePlanDetails: {
      id: number
      planName: string
      planCode: string
      connectionType: number
      dataLimit: number
      downSpeed: number
      upSpeed: number
      deviceLimit: number
      isPopular: boolean
      description: string
      isActive: boolean
      isDeleted: boolean
    }
  }
  membership: {
    id: number
    name: string
    code: string
    description: string | null
    address: string
    details: string | null
    newMemberEnabled: boolean
    newMemberIsPercent: boolean
    newMemberValue: number
    renewalEnabled: boolean
    renewalIsPercent: boolean
    renewalValue: number
    isActive: boolean
    isDeleted: boolean
  } | null
  installedBy?: {
    name: string
    email: string
  } | null
  referencedById?: number | null
  referencedBy?: {
    firstName: string
    lastName: string
    email: string
  } | null
  inventoryItems?: any[]
  dropWireMeters?: number | null
  existingISP?: {
    id: number
    name: string
  } | null
  documents: Array<{
    id: number
    documentType: string
    documentTag?: string | null
    verificationStatus?: string | null
    rejectionReason?: string | null
    verifiedAt?: string | null
    fileName: string
    filePath?: string
    mimeType: string
    size: number
    uploadedAt: string
    isDeleted: boolean
    previewUrl?: string | null
    downloadUrl?: string | null
    canPreviewInline?: boolean
  }>
  connectionUsers: Array<{
    id: number
    username: string
    password: string
    isActive: boolean
    isDeleted: boolean
    createdAt: string
  }>
  customerSubscriptions: Array<{
    id: number
    package: number
    isTrial: boolean
    planStart: string
    planEnd: string
    isActive: boolean
    isInvoicing: boolean
    isPaused?: boolean
    pauseDate?: string | null
    pauseReason?: string | null
    pausedByName?: string | null
    extensionCount?: number
    graceDaysBalance?: number
    compensationDays?: number
    adminExtensionDays?: number
    packagePrice: {
      id: number
      planId: number
      price: number
      packageDuration: string
      referenceId: string
      packageName: string
      isTrial: boolean
      packagePlanDetails: {
        id: number
        planName: string
        planCode: string
        downSpeed: number
        upSpeed: number
        deviceLimit: number
      }
    }
  }>
  orders: Array<{
    id: number
    totalAmount: number
    orderDate: string
    packageStart: string
    packageEnd: string
    isPaid: boolean
    isActive: boolean
    isRenewalOrder?: boolean
    isTrialOrder?: boolean
    isCancelled?: boolean
    cancelNote?: string | null
    invoiceId?: string | null
    paymentId?: string | null
    approvedForOnlinePayment?: boolean
    packageItems?: Array<{
      id: number
      name?: string
      referenceId?: string | null
      qty?: number
      unitPrice?: number
      amount?: number | null
      isTaxable: boolean
      isTscApplicable: boolean
      isRenewal: boolean
    }>
    items: Array<{
      id: number
      itemName: string
      referenceId: string
      itemPrice: number
      createdAt: string
    }>
    packagePrice: {
      id: number
      planId: number
      price: number
      packageDuration: string
      referenceId: string
      packageName: string
      isTrial: boolean
      packagePlanDetails: {
        id: number
        planName: string
        planCode: string
        downSpeed: number
        upSpeed: number
        deviceLimit: number
      }
    }
  }>
  isp: {
    companyName: string
    phoneNumber: string
    masterEmail: string
  }
  firstName: string
  lastName: string
  middleName: string | null
  profilePicture?: string | null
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
  devices: Array<{
    id: number
    deviceType: string
    brand: string
    model: string
    serialNumber: string
    macAddress: string
    ponSerial: string
    inventoryItemId?: number | null
    quantity?: number | null
    provisioningStatus: string
    notes: string | null
    createdAt: string
    updatedAt: string
  }>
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
      description?: string
      gemIndex?: number
      vlanType?: string
      priority?: number
      status: string
      createdAt: string
      updatedAt: string
    }>
  }>
  subscribedApps: Array<{
    id: number
    customerId: number
    serviceId: number
    status: string
    externalUsername?: string | null
    validUntil: string | null
    serviceData: any
    createdAt: string
    updatedAt: string
    service: {
      id: number
      name: string
      code: string
      description: string
      iconUrl: string
      category: string
      isDeleted: boolean
    }
  }>
  portalUser?: {
    id: number
    email: string
    name: string | null
    profilePicture?: string | null
    status: string
    createdAt: string
    updatedAt: string
  } | null
  ontRealtimeStatus?: string
  radiusRealtimeStatus?: string
  radiusAccounting?: {
    status: string
    sessionDownload: number
    sessionUpload: number
    nasIp: string
    framedIp: string
    onlineDuration: number
  } | null
}

function getLinkedNettvUsername(customer?: Customer | null) {
  const subscription = customer?.subscribedApps?.find(app => {
    const code = String(app.service?.code || "").toUpperCase()
    const name = String(app.service?.name || "").toUpperCase()
    return code === "NETTV" || name.includes("NETTV")
  })
  return String(
    subscription?.externalUsername ||
    subscription?.serviceData?.username ||
    subscription?.serviceData?.subscriber?.username ||
    ""
  ).trim()
}

function unwrapCustomerNettvList(value: any, depth = 0): any[] {
  if (Array.isArray(value)) return value
  if (!value || typeof value !== "object" || depth > 4) return []
  for (const candidate of [value?.data, value?.items, value?.results, value?.orders]) {
    if (Array.isArray(candidate)) return candidate
    const nested = unwrapCustomerNettvList(candidate, depth + 1)
    if (nested.length) return nested
  }
  return []
}

interface PackageOption {
  id: number
  planId: number
  packageName: string
  price: number
  initialTotalWithTax?: number | null
  renewAmountWithTax?: number | null
  packageDuration: string
  packagePlanDetails: {
    planName: string
    downSpeed: number
    upSpeed: number
  }
}

interface RadiusSession {
  radacctid: number
  acctsessionid: string
  acctuniqueid: string
  username: string
  realm: string
  nasipaddress: string
  nasportid: string
  nasporttype: string
  acctstarttime: string | null
  acctupdatetime: string | null
  acctstoptime: string | null
  acctinterval: number | null
  acctsessiontime: number | null
  acctauthentic: string
  connectinfo_start: string
  connectinfo_stop: string
  acctinputoctets: number
  acctoutputoctets: number
  calledstationid: string
  callingstationid: string
  acctterminatecause: string
  servicetype: string
  framedprotocol: string
  framedipaddress: string
  framedipv6address: string
  framedipv6prefix: string
  framedinterfaceid: string
  delegatedipv6prefix: string
  class: any
}

// ========== Helper Functions ==========
function formatDuration(seconds: number | null): string {
  if (!seconds) return "N/A"
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

function formatBytesToGB(bytes: number): string {
  if (bytes === 0) return "0 GB"
  const gb = bytes / (1024 * 1024 * 1024)
  return gb.toFixed(2) + " GB"
}

type AggregateBy = "daily" | "weekly" | "monthly"

function aggregateSessions(sessions: RadiusSession[], by: AggregateBy): any[] {
  const grouped: { [key: string]: { download: number; upload: number; count: number } } = {}

  sessions.forEach(s => {
    if (!s.acctstarttime) return
    const date = new Date(s.acctstarttime)
    let key: string
    if (by === "daily") {
      key = date.toISOString().split('T')[0] // YYYY-MM-DD
    } else if (by === "weekly") {
      const d = new Date(date)
      d.setDate(d.getDate() - d.getDay() + (d.getDay() === 0 ? -6 : 1)) // Monday
      key = d.toISOString().split('T')[0]
    } else {
      key = date.toISOString().slice(0, 7) // YYYY-MM
    }

    if (!grouped[key]) {
      grouped[key] = { download: 0, upload: 0, count: 0 }
    }
    grouped[key].download += Number(s.acctoutputoctets || 0) / (1024 * 1024) // MB
    grouped[key].upload += Number(s.acctinputoctets || 0) / (1024 * 1024)
    grouped[key].count += 1
  })

  return Object.entries(grouped)
    .map(([date, values]) => ({
      date,
      download: values.download,
      upload: values.upload,
      sessions: values.count,
    }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

// ========== Data Usage History Component (Chart.js version) ==========
interface DataUsageHistoryProps {
  usernames: string[]
}

function DataUsageHistory({ usernames }: DataUsageHistoryProps) {
  const { resolvedTheme } = useTheme()
  const [selectedUser, setSelectedUser] = useState<string>("")
  const [sessions, setSessions] = useState<RadiusSession[]>([])
  const [loading, setLoading] = useState(false)
  const [liveUpdate, setLiveUpdate] = useState(false)
  const [intervalSec, setIntervalSec] = useState<number>(60)
  const [aggregateBy, setAggregateBy] = useState<AggregateBy>("daily")
  const [selectedMonth, setSelectedMonth] = useState<string>("all")
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (usernames.length > 0 && !selectedUser) {
      setSelectedUser(usernames[0])
    }
  }, [usernames, selectedUser])

  const fetchSessions = useCallback(async (username: string) => {
    if (!username) return
    setLoading(true)
    try {
      const response = await apiRequest<{ success: boolean; data: RadiusSession[] }>(
        `/services/radius/act/${encodeURIComponent(username)}`
      )
      if (response.success && Array.isArray(response.data)) {
        setSessions(response.data)
      } else {
        toast.error("Failed to fetch usage data")
      }
    } catch (error) {
      console.error("Error fetching RADIUS sessions:", error)
      toast.error("Failed to fetch usage data")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedUser) {
      fetchSessions(selectedUser)
    }
  }, [selectedUser, fetchSessions])

  useEffect(() => {
    if (liveUpdate && selectedUser) {
      intervalRef.current = setInterval(() => {
        fetchSessions(selectedUser)
      }, intervalSec * 1000)
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [liveUpdate, intervalSec, selectedUser, fetchSessions])

  const toggleLiveUpdate = () => setLiveUpdate(prev => !prev)

  const availableMonths = React.useMemo(() => {
    const months = sessions
      .map(s => s.acctstarttime ? new Date(s.acctstarttime).toISOString().slice(0, 7) : "")
      .filter(Boolean)
    return [...new Set(months)].sort().reverse()
  }, [sessions])

  const filteredSessions = React.useMemo(() => {
    if (!selectedMonth || selectedMonth === "all") return sessions
    return sessions.filter(s => {
      if (!s.acctstarttime) return false
      const month = new Date(s.acctstarttime).toISOString().slice(0, 7)
      return month === selectedMonth
    })
  }, [sessions, selectedMonth])

  const usageTotals = React.useMemo(() => {
    let totalDlBytes = 0
    let totalUlBytes = 0
    filteredSessions.forEach(s => {
      totalDlBytes += Number(s.acctoutputoctets || 0)
      totalUlBytes += Number(s.acctinputoctets || 0)
    })
    const dlGb = totalDlBytes / (1024 * 1024 * 1024)
    const ulGb = totalUlBytes / (1024 * 1024 * 1024)
    return {
      sessions: filteredSessions.length,
      downloadGB: dlGb,
      uploadGB: ulGb,
      totalGB: dlGb + ulGb,
    }
  }, [filteredSessions])

  // Group by date and convert to GB (ascending order)
  const groupedByDate = React.useMemo(() => {
    const groups: { [date: string]: { sortMs: number; totalDownload: number; totalUpload: number; sessions: RadiusSession[] } } = {}
    filteredSessions.forEach(session => {
      if (!session.acctstarttime) return
      const dObj = new Date(session.acctstarttime)
      const date = dObj.toISOString().slice(0, 10)
      if (!groups[date]) {
        groups[date] = { sortMs: dObj.getTime(), totalDownload: 0, totalUpload: 0, sessions: [] }
      }
      groups[date].totalDownload += Number(session.acctoutputoctets || 0)
      groups[date].totalUpload += Number(session.acctinputoctets || 0)
      groups[date].sessions.push(session)
    })
    return Object.entries(groups)
      .map(([date, data]) => {
        const latestInDay = data.sessions[0]
        const isOnline = latestInDay && (!latestInDay.acctstoptime || latestInDay.acctstoptime === "0000-00-00 00:00:00")
        return {
          date,
          totalDownloadGB: data.totalDownload / (1024 * 1024 * 1024),
          totalUploadGB: data.totalUpload / (1024 * 1024 * 1024),
          sessionCount: data.sessions.length,
          sampleIP: latestInDay?.framedipaddress || "N/A",
          sampleNAS: latestInDay?.nasipaddress || "N/A",
          sampleMAC: latestInDay?.callingstationid || "N/A",
          sampleCause: isOnline ? "Active (Online)" : (latestInDay?.acctterminatecause || "Closed"),
        }
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [filteredSessions])

  const chartData = aggregateSessions(filteredSessions, aggregateBy)
  const isDarkMode = resolvedTheme === "dark"

  const chartLabels = chartData.map(d => d.date)
  const chartDatasets = [
    {
      label: "Download (MB)",
      data: chartData.map(d => d.download),
      borderColor: "rgb(59, 130, 246)",
      backgroundColor: "rgba(59, 130, 246, 0.1)",
      fill: true,
      tension: 0.4,
    },
    {
      label: "Upload (MB)",
      data: chartData.map(d => d.upload),
      borderColor: "rgb(16, 185, 129)",
      backgroundColor: "rgba(16, 185, 129, 0.1)",
      fill: true,
      tension: 0.4,
    },
  ]

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "top" as const,
        labels: {
          color: isDarkMode ? "#e2e8f0" : "#334155",
        },
      },
      tooltip: {
        mode: "index" as const,
        intersect: false,
        callbacks: {
          label: (context: any) => {
            let label = context.dataset.label || ""
            if (label) label += ": "
            if (context.parsed.y !== null) label += context.parsed.y.toFixed(2) + " MB"
            return label
          },
        },
        backgroundColor: isDarkMode ? "rgba(15, 23, 42, 0.8)" : "rgba(255, 255, 255, 0.8)",
        titleColor: isDarkMode ? "#e2e8f0" : "#334155",
        bodyColor: isDarkMode ? "#e2e8f0" : "#334155",
        borderColor: isDarkMode ? "rgba(71, 85, 105, 0.5)" : "rgba(203, 213, 225, 0.5)",
        borderWidth: 1,
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
          color: isDarkMode ? "rgba(71, 85, 105, 0.3)" : "rgba(203, 213, 225, 0.5)",
        },
        ticks: {
          color: isDarkMode ? "#94a3b8" : "#64748b",
        },
      },
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: "MB",
          color: isDarkMode ? "#94a3b8" : "#64748b",
        },
        grid: {
          color: isDarkMode ? "rgba(71, 85, 105, 0.3)" : "rgba(203, 213, 225, 0.5)",
        },
        ticks: {
          color: isDarkMode ? "#94a3b8" : "#64748b",
        },
      },
    },
    interaction: {
      mode: "nearest" as const,
      axis: "x" as const,
      intersect: false,
    },
  }

  if (usernames.length === 0) {
    return <div className="text-center py-4 text-muted-foreground">No connection users available</div>
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="w-48">
          <Select value={selectedUser} onValueChange={setSelectedUser}>
            <SelectTrigger>
              <SelectValue placeholder="Select user" />
            </SelectTrigger>
            <SelectContent>
              {usernames.map((user) => (
                <SelectItem key={user} value={user}>
                  {user}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant={liveUpdate ? "default" : "outline"} onClick={toggleLiveUpdate} className="gap-2">
            {liveUpdate ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {liveUpdate ? "Stop" : "Start"} Live Update
          </Button>

          <Select value={intervalSec.toString()} onValueChange={(val) => setIntervalSec(parseInt(val))} disabled={!liveUpdate}>
            <SelectTrigger className="w-28">
              <SelectValue placeholder="Interval" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10 sec</SelectItem>
              <SelectItem value="60">1 min</SelectItem>
              <SelectItem value="300">5 min</SelectItem>
            </SelectContent>
          </Select>

          <Select value={aggregateBy} onValueChange={(val: AggregateBy) => setAggregateBy(val)}>
            <SelectTrigger className="w-28">
              <SelectValue placeholder="Group by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">Daily</SelectItem>
              <SelectItem value="weekly">Weekly</SelectItem>
              <SelectItem value="monthly">Monthly</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {availableMonths.length > 0 && (
          <div className="flex items-center gap-2">
            <Label htmlFor="month" className="text-sm">Month:</Label>
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="w-36">
                <SelectValue placeholder="All Months" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Months</SelectItem>
                {availableMonths.map((month) => (
                  <SelectItem key={month} value={month}>
                    {month}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {!loading && filteredSessions.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-lg border bg-background/80 p-3">
            <div className="text-xs text-muted-foreground">Total Sessions</div>
            <div className="text-lg font-bold">{usageTotals.sessions}</div>
          </div>
          <div className="rounded-lg border bg-background/80 p-3">
            <div className="text-xs text-muted-foreground">Total Download</div>
            <div className="text-lg font-bold text-blue-600 dark:text-blue-400">{usageTotals.downloadGB.toFixed(3)} GB</div>
          </div>
          <div className="rounded-lg border bg-background/80 p-3">
            <div className="text-xs text-muted-foreground">Total Upload</div>
            <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{usageTotals.uploadGB.toFixed(3)} GB</div>
          </div>
          <div className="rounded-lg border bg-background/80 p-3">
            <div className="text-xs text-muted-foreground">Total Usage</div>
            <div className="text-lg font-bold">{usageTotals.totalGB.toFixed(3)} GB</div>
          </div>
        </div>
      )}

      {/* Chart */}
      {!loading && chartData.length > 0 && (
        <div className="h-80 w-full">
          <Line data={{ labels: chartLabels, datasets: chartDatasets }} options={chartOptions} />
        </div>
      )}

      {loading && (
        <div className="flex justify-center py-4">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      )}

      {!loading && filteredSessions.length === 0 && (
        <div className="text-center py-4 text-muted-foreground">No sessions found for this period</div>
      )}

      {/* Grouped Table with GB */}
      {!loading && groupedByDate.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="p-2 text-left">Date</th>
                <th className="p-2 text-left">Total Download (GB)</th>
                <th className="p-2 text-left">Total Upload (GB)</th>
                <th className="p-2 text-left">Sessions</th>
                <th className="p-2 text-left">Sample IP</th>
                <th className="p-2 text-left">Sample NAS IP</th>
                <th className="p-2 text-left">Sample MAC</th>
                <th className="p-2 text-left">Sample Cause</th>
              </tr>
            </thead>
            <tbody>
              {groupedByDate.map((row, idx) => (
                <tr key={idx} className="border-b hover:bg-muted/50">
                  <td className="p-2">{row.date}</td>
                  <td className="p-2">{row.totalDownloadGB.toFixed(2)} GB</td>
                  <td className="p-2">{row.totalUploadGB.toFixed(2)} GB</td>
                  <td className="p-2">{row.sessionCount}</td>
                  <td className="p-2">{row.sampleIP}</td>
                  <td className="p-2">{row.sampleNAS}</td>
                  <td className="p-2">{row.sampleMAC}</td>
                  <td className="p-2">{row.sampleCause}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ==================== Device Dialog Component (with MAC formatting) ====================
interface DeviceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  device?: CustomerDevice
  onSave: (device: CustomerDevice) => void
  customerBranchId?: number | null
}

function formatMacAddress(value: string): string {
  const cleaned = value.replace(/[^a-fA-F0-9]/g, '').toLowerCase()
  const groups = cleaned.match(/.{1,4}/g)
  if (!groups) return value
  return groups.join('.')
}

function formatColonMacAddress(value?: string | null): string {
  const compact = String(value || "").replace(/[^a-fA-F0-9]/g, "")
  if (!/^[a-fA-F0-9]{12}$/.test(compact)) return value || "N/A"
  return compact.match(/.{2}/g)!.join(":").toUpperCase()
}

function normalizeIdentifier(value?: string | null): string {
  return (value || "").replace(/[^a-fA-F0-9]/g, "").toLowerCase()
}

function DeviceDialog({ open, onOpenChange, device, onSave, customerBranchId }: DeviceDialogProps) {
  const { user, hasPermission } = useAuth()
  const currentRoleLower = String(typeof user?.role === "string" ? user.role : user?.role?.name || "").toLowerCase()
  const isAdminUser = Boolean((user as any)?.isPlatformSuperAdmin) || ["administrator", "admin", "isp_admin", "super_admin", "super admin", "global admin", "global_admin"].includes(currentRoleLower)
  const canReturnToStock = isAdminUser || hasPermission("inventory_return_to_stock")
  const canEnableDiscount =
    isAdminUser ||
    hasPermission("finance_enable_discount_in_invoice") ||
    hasPermission("finance_discount_up_to_50") ||
    hasPermission("finance_discount_up_to_60") ||
    hasPermission("finance_discount_up_to_70") ||
    hasPermission("finance_discount_up_to_80") ||
    hasPermission("finance_discount_up_to_90") ||
    hasPermission("finance_discount_100_no_invoice")
  const canRemoveInvoiceRows = isAdminUser || !hasPermission("finance_disable_remove_invoice_rows")
  const canAdjustInvoice = isAdminUser || hasPermission("finance_adjust_amount") || hasPermission("billing_update")
  const canFullSettleFirstInvoice = isAdminUser || hasPermission("finance_first_invoice_full_settlement") || hasPermission("finance_discount_100_no_invoice")
  const canPayInvoice = isAdminUser || hasPermission("finance_change_credit_to_paid") || hasPermission("billing_update")
  const canApproveGateway = isAdminUser || hasPermission("finance_approve_for_gateway") || hasPermission("billing_update")
  const canReadServices = isAdminUser || hasPermission("services_read")

  // Customer Profile Action Button permissions
  const canEditProfile = isAdminUser || hasPermission("customer_edit_profile")
  const canProvisionServices = isAdminUser || hasPermission("customer_provision_services")
  const canRenewPackage = isAdminUser || (hasPermission("sub_renew") && !hasPermission("sub_disable_renew") && !hasPermission("sub_readonly"))
  const canCreateInvoice = isAdminUser || (hasPermission("customer_create_invoice") && !hasPermission("sub_readonly"))
  const canSyncAcs = isAdminUser || hasPermission("customer_sync_acs")
  const canChangeRadiusUsername = isAdminUser || hasPermission("customer_change_username")
  const canChangeRadiusPassword = isAdminUser || hasPermission("customer_change_radius_password")
  const canChangePackage = isAdminUser || hasPermission("sub_quick_package_change")
  const canMacReset = isAdminUser || hasPermission("customer_mac_reset")
  const canReprovisionRadius = isAdminUser || hasPermission("customer_reprovision_radius")
  const canSyncRadiusExpiry = isAdminUser || hasPermission("customer_sync_radius_expiry")
  const [syncingRadiusExpiry, setSyncingRadiusExpiry] = useState(false)
  const canReprovisionNettv = isAdminUser || hasPermission("customer_reprovision_nettv")
  const canOpenNettv = isAdminUser || hasPermission("customer_open_nettv")
  const canReprovisionAccount = isAdminUser || hasPermission("customer_reprovision_account")
  const canDisconnectSession = isAdminUser || hasPermission("customer_disconnect_session")
  const canDeleteCustomer = isAdminUser || hasPermission("customer_delete")
  const canEditLead = isAdminUser || hasPermission("customer_edit_lead")
  const canEditCustomerDetails =
    canEditProfile ||
    isAdminUser ||
    hasPermission("customer_update") ||
    hasPermission("customer_change_branch")

  // Customer Profile Tab permissions
  const canSeeTabOverview = isAdminUser || hasPermission("tab_customer_overview")
  const canSeeTabBilling = isAdminUser || hasPermission("tab_customer_billing")
  const canSeeTabDevices = isAdminUser || hasPermission("tab_customer_devices")
  const canSeeTabUsage = isAdminUser || hasPermission("tab_customer_usage")
  const canSeeTabRealtime = isAdminUser || hasPermission("tab_customer_realtime")
  const canSeeTabDocuments = isAdminUser || hasPermission("tab_customer_documents")
  const canSeeTabRadius = isAdminUser || hasPermission("tab_customer_radius")
  const canSeeTabNettv = isAdminUser || hasPermission("tab_customer_nettv")
  const canSeeTabSupport = isAdminUser || hasPermission("tab_customer_support")
  const canSeeTabNotes = isAdminUser || hasPermission("tab_customer_notes")
  const canSeeTabAudit = isAdminUser || hasPermission("tab_customer_audit")
  const canSeeTabSmsLogs = isAdminUser || hasPermission("tab_customer_sms_logs")
  const [enabledIspServices, setEnabledIspServices] = useState<Set<string> | null>(null)
  const hasAccountingService = Boolean(
    enabledIspServices &&
    (enabledIspServices.has("NEPURIX") || enabledIspServices.has("TSHUL") || enabledIspServices.has("KHATA"))
  )
  const canSeeTabAccounting = hasAccountingService && (isAdminUser || canSeeTabBilling)
  const [accountingProfile, setAccountingProfile] = useState<any>(null)
  const [accountingLoading, setAccountingLoading] = useState(false)
  const [accountingSyncing, setAccountingSyncing] = useState(false)

  useEffect(() => {
    let alive = true
    apiRequest<any>("/services/isp", { suppressToast: true })
      .then((res) => {
        if (!alive) return
        const rawList = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : []
        const activeCodes = new Set<string>()
        for (const item of rawList) {
          const isActive = item?.isActive !== false && item?.isDeleted !== true
          const code = String(item?.service?.code || item?.code || "").toUpperCase()
          if (isActive && code) activeCodes.add(code)
        }
        setEnabledIspServices(activeCodes)
      })
      .catch(() => {
        if (alive) setEnabledIspServices(new Set())
      })
    return () => { alive = false }
  }, [])
  const [formData, setFormData] = useState<CustomerDevice & { ponSerial?: string }>({
    deviceType: "ONT",
    brand: "",
    model: "",
    serialNumber: "",
    macAddress: "",
    ponSerial: "",
    ponVendorIdIncluded: true,
    notes: "",
  })

  const [inventoryItems, setInventoryItems] = useState<any[]>([])
  const [loadingInventory, setLoadingInventory] = useState(false)
  const [itemBatches, setItemBatches] = useState<any[]>([])
  const [loadingBatches, setLoadingBatches] = useState(false)
  const [selectedBatchId, setSelectedBatchId] = useState<string>("")
  const [batchPonMissing, setBatchPonMissing] = useState<boolean>(false)
  const [allowLocalDeviceEdit, setAllowLocalDeviceEdit] = useState<boolean>(false)

  useEffect(() => {
    if (open) {
      apiRequest<any>("/settings", { suppressToast: true })
        .then((cfg) => setAllowLocalDeviceEdit(String(cfg?.allowLocalInventoryItemCreation || "false").toLowerCase() === "true"))
        .catch(() => setAllowLocalDeviceEdit(false))
    } else {
      setItemBatches([])
      setSelectedBatchId("")
      setBatchPonMissing(false)
    }
  }, [open])

  useEffect(() => {
    if (device) {
      setFormData({
        ...device,
        ponSerial: (device as any).ponSerial || "",
        ponVendorIdIncluded: (device as any).ponVendorIdIncluded !== false,
        macAddress: device.macAddress ? formatMacAddress(device.macAddress) : "",
      })
    } else {
      setFormData({
        deviceType: "ONT",
        brand: "",
        model: "",
        serialNumber: "",
        macAddress: "",
        ponSerial: "",
        ponVendorIdIncluded: true,
        notes: "",
        id: undefined,
        inventoryItemId: undefined,
      })
    }
  }, [device, open])

  // Fetch branch / provisioning stock (Admin & Global Support see branch/stock devices; regular users see only their assigned devices including Drop Wire)
  useEffect(() => {
    if (open && user?.id) {
      setLoadingInventory(true)
      const selectedBranch =
        customerBranchId
          ? String(customerBranchId)
          : (typeof window !== "undefined" ? localStorage.getItem("selected-branch-id") : null)
      const branchQuery =
        selectedBranch && selectedBranch !== "all"
          ? `&branchId=${encodeURIComponent(selectedBranch)}`
          : ""
      const query = `/inventory?type=${encodeURIComponent(formData.deviceType)}&forProvisioning=true${branchQuery}`
      const isDropWireType = formData.deviceType === "DROPWIRE"
      Promise.all([
        apiRequest<any[]>(query).catch(() => []),
        isDropWireType ? apiRequest<any[]>("/extra-charges", { suppressToast: true }).catch(() => []) : Promise.resolve([])
      ])
        .then(([data, extraCharges]) => {
          const available = (Array.isArray(data) ? data : []).filter((item: any) => !item.customerId)
          if (!isDropWireType) {
            const batchOnly = available.filter((item: any) => Number(item.batchCount || 0) > 0 || Boolean(item.accountingBatchId))
            setInventoryItems(batchOnly)
            return
          }
          const existingNames = new Set(available.map((it: any) => String(it?.name || "").trim().toLowerCase()))
          const catalogDropWires = (Array.isArray(extraCharges) ? extraCharges : [])
            .filter((c: any) => {
              const t = String(c?.itemType || "").toUpperCase()
              const n = String(c?.name || "").trim()
              return n && (t === "DROP_WIRE" || /drop\s*wire/i.test(n)) && !existingNames.has(n.toLowerCase())
            })
            .map((c: any) => ({
              id: `catalog-${c.id}`,
              _isCatalogOnly: true,
              name: String(c.name).trim(),
              type: "DROPWIRE",
              itemGroup: c.inventoryItemGroup || "Drop Wire",
              itemCode: c.code || c.referenceId || "",
              serialNumber: null,
            }))
          setInventoryItems([...catalogDropWires, ...available])
        })
        .catch(console.error)
        .finally(() => setLoadingInventory(false))
    }
  }, [open, user?.id, formData.deviceType, customerBranchId])

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleInventorySelect = (value: string | string[]) => {
    const selectedVal = Array.isArray(value) ? value[0] : value
    const selectedIdentifier = normalizeIdentifier(selectedVal)
    const item = inventoryItems.find(i =>
      String(i.id) === String(selectedVal) ||
      i.serialNumber === selectedVal ||
      normalizeIdentifier(i.serialNumber) === selectedIdentifier ||
      normalizeIdentifier(i.ponSerialNumber) === selectedIdentifier ||
      normalizeIdentifier(i.macAddress) === selectedIdentifier
    )
    if (item) {
      const isDw = formData.deviceType === "DROPWIRE" || item.type === "DROPWIRE"
      const parsedMetersMatch = isDw ? String(item.name || "").match(/(\d+(?:\.\d+)?)\s*(?:m|mtr|meter|meters)\b/i) : null
      const parsedMeters = parsedMetersMatch ? Math.max(1, Math.round(parseFloat(parsedMetersMatch[1]))) : null
      const numericInvId = item._isCatalogOnly ? undefined : (Number.isFinite(Number(item.id)) ? Number(item.id) : undefined)
      setSelectedBatchId("")
      setBatchPonMissing(false)
      setItemBatches([])
      setFormData(prev => ({
        ...prev,
        serialNumber: item.serialNumber || (isDw ? (item.itemCode || `DW-${item.id}`) : ""),
        macAddress: item.macAddress || "",
        ponSerial: isDw ? "" : (item.ponSerialNumber || item.serialNumber || ""),
        ponVendorIdIncluded: item.ponVendorIdIncluded !== false,
        brand: isDw ? (item.itemGroup || "Drop Wire") : (item.name || prev.brand),
        model: isDw ? (item.name || "Drop Wire") : (item.model || item.type || prev.model),
        inventoryItemId: numericInvId,
        accountingItemId: item.accountingItemId ? String(item.accountingItemId) : undefined,
        accountingBatchId: item.accountingBatchId ? Number(item.accountingBatchId) : undefined,
        accountingItemName: item.name || (prev as any).accountingItemName,
        ...(isDw && parsedMeters ? { quantity: parsedMeters } : {}),
      }))

      if (numericInvId) {
        setLoadingBatches(true)
        const selectedBranch = customerBranchId
          ? String(customerBranchId)
          : (typeof window !== "undefined" ? localStorage.getItem("selected-branch-id") : null)
        const branchQuery = selectedBranch && selectedBranch !== "all" ? `&branchId=${encodeURIComponent(selectedBranch)}` : ""
        apiRequest<{ success: boolean; data: any[] }>(`/inventory/${numericInvId}/batches?forProvisioning=true${branchQuery}`, { suppressToast: true })
          .then((res) => {
            const list = Array.isArray(res?.data) ? res.data : []
            setItemBatches(list)
            if (isDw && list.length === 1 && list[0]?.accountingBatchId) {
              setSelectedBatchId(String(list[0].accountingBatchId))
              setFormData((prev) => ({
                ...prev,
                accountingBatchId: Number(list[0].accountingBatchId),
                accountingItemId: list[0].accountingItemId ? String(list[0].accountingItemId) : (prev as any).accountingItemId,
              }))
            }
          })
          .catch(() => setItemBatches([]))
          .finally(() => setLoadingBatches(false))
      }
    }
  }

  const handleBatchSelect = (val: string | string[]) => {
    const pickedId = Array.isArray(val) ? val[0] : val
    setSelectedBatchId(pickedId)
    const batch = itemBatches.find((b) => String(b.accountingBatchId) === String(pickedId) || String(b.id) === String(pickedId))
    if (batch) {
      const isDw = formData.deviceType === "DROPWIRE"
      if (isDw) {
        setBatchPonMissing(false)
        setFormData((prev) => ({
          ...prev,
          accountingBatchId: Number(batch.accountingBatchId),
          accountingItemId: batch.accountingItemId ? String(batch.accountingItemId) : (prev as any).accountingItemId,
        }))
        return
      }
      const hasPon = Boolean(batch.ponSerialNumber && String(batch.ponSerialNumber).trim())
      setBatchPonMissing(!hasPon)
      setFormData((prev) => ({
        ...prev,
        serialNumber: batch.serialNumber || batch.batchNo || prev.serialNumber,
        macAddress: batch.batchNo ? formatMacAddress(batch.batchNo) : prev.macAddress,
        ponSerial: batch.ponSerialNumber || "",
        accountingBatchId: Number(batch.accountingBatchId),
        accountingItemId: batch.accountingItemId ? String(batch.accountingItemId) : (prev as any).accountingItemId,
      }))
    }
  }

  const handleMacBlur = () => {
    if (formData.macAddress) {
      setFormData(prev => ({ ...prev, macAddress: formatMacAddress(prev.macAddress) }))
    }
  }

  const handleSubmit = () => {
    const isDw = formData.deviceType === "DROPWIRE"
    if (isDw) {
      if (!formData.inventoryItemId && !formData.model) {
        toast.error("Please select a Drop Wire item from stock")
        return
      }
    } else {
      if (itemBatches.length > 0 && !selectedBatchId) {
        toast.error("Please select a device batch (MAC / SNO / PON SNO) from the batch list")
        return
      }
      if (!formData.brand || !formData.model || !formData.serialNumber) {
        toast.error("Please select a device / batch from stock")
        return
      }
    }
    onSave(formData as CustomerDevice)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{device ? "Edit Device" : "Add Provisioned Device"}</DialogTitle>
          <DialogDescription>
            Assign an ONT/Device from your branch's inventory to this customer.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4 max-h-[70vh] overflow-y-auto pr-1">
          <div className="space-y-2">
            <Label htmlFor="deviceType">Device Type *</Label>
            <SearchableSelect
              options={[
                { value: "ONT", label: "ONT (Optical Network Terminal)" },
                { value: "Router", label: "Router" },
                { value: "STB", label: "Set-Top Box" },
                { value: "DROPWIRE", label: "Drop Wire" },
              ]}
              value={formData.deviceType}
              onValueChange={(value) => handleChange("deviceType", Array.isArray(value) ? value[0] : value)}
              placeholder="Select device type"
            />
          </div>

          <div className="space-y-2 p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-100 rounded-lg">
            <Label>Select Available Stock *</Label>
            <SearchableSelect
              options={inventoryItems.map(i => ({
                value: String(i.id),
                label: i.serialNumber
                  ? `${i.name} (${i.serialNumber})${Number(i.batchCount || 0) > 0 ? ` — ${i.batchCount} batches` : ""}`
                  : `${i.name}${i.itemCode ? ` (${i.itemCode})` : ""}${Number(i.batchCount || 0) > 0 ? ` — ${i.batchCount} batches` : (i.accountingBatchId ? ` — Batch #${i.accountingBatchId}` : "")}`
              }))}
              value={formData.inventoryItemId ? String(formData.inventoryItemId) : ""}
              onValueChange={handleInventorySelect}
              placeholder={loadingInventory ? "Loading inventory..." : "Select from branch stock"}
              disabled={loadingInventory}
            />
            <p className="text-[10px] text-muted-foreground">Showing devices assigned to your user (Global Admin, Support, Inventory &amp; Accounts roles can see all stock).</p>
          </div>

          {(loadingBatches || itemBatches.length > 0) && (
            <div className="space-y-2 p-3 bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800 rounded-lg">
              <Label>{formData.deviceType === "DROPWIRE" ? "Select Drop Wire Batch *" : "Select Device Batch (MAC / SNO / PON SNO) *"}</Label>
              <SearchableSelect
                options={itemBatches.map((b) => {
                  if (formData.deviceType === "DROPWIRE") {
                    return {
                      value: String(b.accountingBatchId),
                      label: `${b.batchNo || "Batch"} | Stock: ${b.stockQty ?? 1} (#${b.accountingBatchId})`,
                    }
                  }
                  const macDisplay = b.formattedMac || (b.batchNo ? formatMacAddress(b.batchNo) : "No MAC")
                  return {
                    value: String(b.accountingBatchId),
                    label: `${macDisplay} | SNO: ${b.serialNumber || "—"} | PON: ${b.ponSerialNumber || "Missing PON"} (#${b.accountingBatchId})`,
                  }
                })}
                value={selectedBatchId}
                onValueChange={handleBatchSelect}
                placeholder={loadingBatches ? "Loading item batches..." : `Select from ${itemBatches.length} available batch unit(s)`}
                disabled={loadingBatches}
              />
              {formData.deviceType !== "DROPWIRE" && batchPonMissing && (
                <div className="rounded border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                  <strong>PON SNO missing:</strong> Please update PON SNO for this batch in your <strong>Accounting Service</strong> and re-sync{allowLocalDeviceEdit ? " (or enter it below)." : "."}
                </div>
              )}
            </div>
          )}

          {formData.deviceType === "DROPWIRE" && (
            <div className="space-y-2">
              <Label htmlFor="dwQuantity">Drop Wire Length / Quantity (Meters / Units)</Label>
              <Input
                id="dwQuantity"
                type="number"
                min="1"
                step="1"
                value={(formData as any).quantity ?? 1}
                onChange={(e) => setFormData(prev => ({ ...prev, quantity: Math.max(1, Number(e.target.value) || 1) }))}
                placeholder="e.g. 25"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="brand">Brand *</Label>
              <Input
                id="brand"
                value={formData.brand}
                onChange={(e) => handleChange("brand", e.target.value)}
                placeholder="e.g., TP-Link"
                disabled
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="model">Model *</Label>
              <Input
                id="model"
                value={formData.model}
                onChange={(e) => handleChange("model", e.target.value)}
                placeholder="e.g., Archer C7"
                disabled
              />
            </div>
          </div>
          {(formData.deviceType === "ONT" || formData.deviceType === "Router") && (
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label htmlFor="ponVendorIdIncluded">PON serial includes vendor ID</Label>
                <p className="text-xs text-muted-foreground">Convert the first four characters (for example ALCL) to ASCII hex for Huawei OLT registration.</p>
              </div>
              <Switch
                id="ponVendorIdIncluded"
                checked={formData.ponVendorIdIncluded !== false}
                onCheckedChange={(checked) => setFormData((prev) => ({ ...prev, ponVendorIdIncluded: checked }))}
              />
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="serialNumber">Serial Number *</Label>
              <Input
                id="serialNumber"
                value={formData.serialNumber}
                onChange={(e) => handleChange("serialNumber", e.target.value)}
                placeholder="SN123456"
                disabled
              />
              {formData.ponSerial && (
                <p className="text-xs text-muted-foreground">
                  OLT serial: <span className="font-mono">{formData.ponVendorIdIncluded === false ? formData.ponSerial.toUpperCase() : (() => {
                    const vendor = formData.ponSerial!.slice(0, 4)
                    const rest = formData.ponSerial!.slice(4)
                    return /^[0-9A-Fa-f]{16}$/.test(formData.ponSerial!)
                      ? formData.ponSerial!.toUpperCase()
                      : vendor.split("").map(ch => ch.charCodeAt(0).toString(16).padStart(2, "0")).join("").toUpperCase() + rest.toUpperCase()
                  })()}</span>
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="macAddress">MAC Address</Label>
              <Input
                id="macAddress"
                value={formData.macAddress}
                onChange={(e) => handleChange("macAddress", e.target.value)}
                onBlur={handleMacBlur}
                placeholder="xxxx.xxxx.xxxx"
                disabled
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="ponSerial">PON-SN (GPON)</Label>
              <Input
                id="ponSerial"
                value={formData.ponSerial}
                onChange={(e) => handleChange("ponSerial", e.target.value)}
                placeholder="e.g., ALCLF12345678"
                disabled
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => handleChange("notes", e.target.value)}
              placeholder="Any additional info..."
              rows={2}
            />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" onClick={handleSubmit}>Save Device</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ========== Edit Assigned Device Dialog Component ==========
interface EditAssignedDeviceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  device: any | null
  customerId: number
  onSaveSuccess: () => void
}

function EditAssignedDeviceDialog({ open, onOpenChange, device, customerId, onSaveSuccess }: EditAssignedDeviceDialogProps) {
  const [formData, setFormData] = useState({
    deviceType: "ONT",
    brand: "",
    model: "",
    serialNumber: "",
    macAddress: "",
    ponSerial: "",
    provisioningStatus: "pending",
    notes: "",
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (device) {
      setFormData({
        deviceType: device.deviceType || "ONT",
        brand: device.brand || "",
        model: device.model || "",
        serialNumber: device.serialNumber || "",
        macAddress: device.macAddress || "",
        ponSerial: device.ponSerial || "",
        provisioningStatus: device.provisioningStatus || "pending",
        notes: device.notes || "",
      })
    }
  }, [device, open])

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async () => {
    if (!device) return
    setLoading(true)
    try {
      await apiRequest(`/customer/${customerId}/devices/${device.id}`, {
        method: "PUT",
        body: JSON.stringify(formData),
        headers: { "Content-Type": "application/json" }
      })
      toast.success("Device updated successfully")
      onSaveSuccess()
      onOpenChange(false)
    } catch (e: any) {
      toast.error(e?.message || "Failed to update device")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Assigned Device</DialogTitle>
          <DialogDescription>Modify device details and status.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4 max-h-[70vh] overflow-y-auto pr-1">
          <div className="space-y-2">
            <Label htmlFor="edit-deviceType">Device Type *</Label>
            <Select value={formData.deviceType} onValueChange={(val) => handleChange("deviceType", val)}>
              <SelectTrigger>
                <SelectValue placeholder="Select device type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ONT">ONT (Optical Network Terminal)</SelectItem>
                <SelectItem value="Router">Router</SelectItem>
                <SelectItem value="STB">Set-Top Box</SelectItem>
                <SelectItem value="DROPWIRE">Drop Wire</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-brand">Brand *</Label>
              <Input id="edit-brand" value={formData.brand} onChange={(e) => handleChange("brand", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-model">Model *</Label>
              <Input id="edit-model" value={formData.model} onChange={(e) => handleChange("model", e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-serialNumber">Serial Number *</Label>
              <Input id="edit-serialNumber" value={formData.serialNumber} onChange={(e) => handleChange("serialNumber", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-macAddress">MAC Address</Label>
              <Input id="edit-macAddress" value={formData.macAddress} onChange={(e) => handleChange("macAddress", e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-ponSerial">PON-SN (GPON)</Label>
              <Input id="edit-ponSerial" value={formData.ponSerial} onChange={(e) => handleChange("ponSerial", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-status">Status *</Label>
              <Select value={formData.provisioningStatus} onValueChange={(val) => handleChange("provisioningStatus", val)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">PENDING</SelectItem>
                  <SelectItem value="active">ACTIVE</SelectItem>
                  <SelectItem value="suspended">SUSPENDED</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-notes">Notes</Label>
            <Textarea id="edit-notes" value={formData.notes} onChange={(e) => handleChange("notes", e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ========== Main Component ==========
interface CustomerProfileProps {
  customerId?: string
  defaultTab?: string
}

export function CustomerProfile({ customerId: customerIdProp, defaultTab }: CustomerProfileProps = {}) {
  const { user, hasPermission } = useAuth()
  const currentRoleLower = String(typeof user?.role === "string" ? user.role : user?.role?.name || "").toLowerCase()
  const isAdminUser = Boolean((user as any)?.isPlatformSuperAdmin) || ["administrator", "admin", "isp_admin", "super_admin", "super admin", "global admin", "global_admin"].includes(currentRoleLower)
  const canReturnToStock = isAdminUser || hasPermission("inventory_return_to_stock")
  const canEnableDiscount =
    isAdminUser ||
    hasPermission("finance_enable_discount_in_invoice") ||
    hasPermission("finance_discount_up_to_50") ||
    hasPermission("finance_discount_up_to_60") ||
    hasPermission("finance_discount_up_to_70") ||
    hasPermission("finance_discount_up_to_80") ||
    hasPermission("finance_discount_up_to_90") ||
    hasPermission("finance_discount_100_no_invoice")
  const canRemoveInvoiceRows = isAdminUser || !hasPermission("finance_disable_remove_invoice_rows")
  const canAdjustInvoice = isAdminUser || hasPermission("finance_adjust_amount") || hasPermission("billing_update")
  const canFullSettleFirstInvoice = isAdminUser || hasPermission("finance_first_invoice_full_settlement") || hasPermission("finance_discount_100_no_invoice")
  const canPayInvoice = isAdminUser || hasPermission("finance_change_credit_to_paid") || hasPermission("billing_update")
  const canApproveGateway = isAdminUser || hasPermission("finance_approve_for_gateway") || hasPermission("billing_update")
  const canCancelInvoice = isAdminUser || hasPermission("finance_cancel_invoice") || hasPermission("sub_revert_cancel_invoice")
  const canAdjustOrderDates = isAdminUser || hasPermission("sub_adjust_order_dates")
  const canReadServices = isAdminUser || hasPermission("services_read")

  // Customer Profile Action Button permissions
  const canEditProfile = isAdminUser || hasPermission("customer_edit_profile")
  const canProvisionServices = isAdminUser || hasPermission("customer_provision_services")
  const canRenewPackage = isAdminUser || (hasPermission("sub_renew") && !hasPermission("sub_disable_renew") && !hasPermission("sub_readonly"))
  const canCreateInvoice = isAdminUser || (hasPermission("customer_create_invoice") && !hasPermission("sub_readonly"))
  const canSyncAcs = isAdminUser || hasPermission("customer_sync_acs")
  const canChangeRadiusUsername = isAdminUser || hasPermission("customer_change_username")
  const canChangeRadiusPassword = isAdminUser || hasPermission("customer_change_radius_password")
  const canChangePackage = isAdminUser || hasPermission("sub_quick_package_change")
  const canMacReset = isAdminUser || hasPermission("customer_mac_reset")
  const canReprovisionRadius = isAdminUser || hasPermission("customer_reprovision_radius")
  const canSyncRadiusExpiry = isAdminUser || hasPermission("customer_sync_radius_expiry")
  const [syncingRadiusExpiry, setSyncingRadiusExpiry] = useState(false)
  const canReprovisionNettv = isAdminUser || hasPermission("customer_reprovision_nettv")
  const canOpenNettv = isAdminUser || hasPermission("customer_open_nettv")
  const canReprovisionAccount = isAdminUser || hasPermission("customer_reprovision_account")
  const canDisconnectSession = isAdminUser || hasPermission("customer_disconnect_session")
  const canDeleteCustomer = isAdminUser || hasPermission("customer_delete")
  const canEditLead = isAdminUser || hasPermission("customer_edit_lead")
  const canEditCustomerDetails =
    canEditProfile ||
    isAdminUser ||
    hasPermission("customer_update") ||
    hasPermission("customer_change_branch")

  // Customer Profile Tab permissions
  const canSeeTabOverview = isAdminUser || hasPermission("tab_customer_overview")
  const canSeeTabBilling = isAdminUser || hasPermission("tab_customer_billing")
  const canSeeTabDevices = isAdminUser || hasPermission("tab_customer_devices")
  const canSeeTabUsage = isAdminUser || hasPermission("tab_customer_usage")
  const canSeeTabRealtime = isAdminUser || hasPermission("tab_customer_realtime")
  const canSeeTabDocuments = isAdminUser || hasPermission("tab_customer_documents")
  const canSeeTabRadius = isAdminUser || hasPermission("tab_customer_radius")
  const canSeeTabNettv = isAdminUser || hasPermission("tab_customer_nettv")
  const canSeeTabSupport = isAdminUser || hasPermission("tab_customer_support")
  const canSeeTabNotes = isAdminUser || hasPermission("tab_customer_notes")
  const canSeeTabAudit = isAdminUser || hasPermission("tab_customer_audit")
  const canSeeTabSmsLogs = isAdminUser || hasPermission("tab_customer_sms_logs")
  const [enabledIspServices, setEnabledIspServices] = useState<Set<string> | null>(null)
  const hasAccountingService = Boolean(
    enabledIspServices &&
    (enabledIspServices.has("NEPURIX") || enabledIspServices.has("TSHUL") || enabledIspServices.has("KHATA"))
  )
  const canSeeTabAccounting = hasAccountingService && (isAdminUser || canSeeTabBilling)
  const [accountingProfile, setAccountingProfile] = useState<any>(null)
  const [accountingLoading, setAccountingLoading] = useState(false)
  const [accountingSyncing, setAccountingSyncing] = useState(false)

  useEffect(() => {
    let alive = true
    apiRequest<any>("/services/isp", { suppressToast: true })
      .then((res) => {
        if (!alive) return
        const rawList = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : []
        const activeCodes = new Set<string>()
        for (const item of rawList) {
          const isActive = item?.isActive !== false && item?.isDeleted !== true
          const code = String(item?.service?.code || item?.code || "").toUpperCase()
          if (isActive && code) activeCodes.add(code)
        }
        setEnabledIspServices(activeCodes)
      })
      .catch(() => {
        if (alive) setEnabledIspServices(new Set())
      })
    return () => { alive = false }
  }, [])
  const roleName = String(typeof user?.role === "string" ? user.role : user?.role?.name || "").toLowerCase()
  const isFieldStaff = roleName.includes("field staff") || roleName.includes("field_staff")
  const [activeTab, setActiveTab] = useState(defaultTab || "overview")
  const [customer, setCustomer] = useState<Customer | null>(null)

  const fetchAccountingProfile = async (targetId?: number) => {
    const cid = targetId || customer?.id
    if (!cid) return
    setAccountingLoading(true)
    try {
      const res = await apiRequest<any>(`/accounting/customer/${cid}/profile`, { suppressToast: true })
      setAccountingProfile(res || null)
    } catch (err: any) {
      toast.error(err?.message || "Failed to fetch accounting customer details")
    } finally {
      setAccountingLoading(false)
    }
  }

  const handleSyncAccountingProfile = async () => {
    if (!customer?.id) return
    setAccountingSyncing(true)
    try {
      const accId = accountingProfile?.accountingCustomer?.Id ?? accountingProfile?.accountingCustomer?.id
      const accUsername = accountingProfile?.accountingCustomer?.Username ?? accountingProfile?.accountingCustomer?.UserName ?? accountingProfile?.accountingCustomer?.username
      const res = await apiRequest<any>(`/accounting/customer/${customer.id}/sync`, {
        method: "POST",
        body: JSON.stringify(accId ? { accountingCustomerId: String(accId), ...(accUsername ? { accountingUsername: String(accUsername) } : {}) } : {}),
      })
      toast.success(`Synced to Accounting: ${res?.name || ""} (${res?.username || ""})`)
      await fetchAccountingProfile(customer.id)
    } catch (err: any) {
      toast.error(err?.message || "Failed to sync customer to accounting")
    } finally {
      setAccountingSyncing(false)
    }
  }

  useEffect(() => {
    if (activeTab === "accounting" && customer?.id && hasAccountingService && !accountingProfile && !accountingLoading) {
      fetchAccountingProfile(customer.id)
    }
  }, [activeTab, customer?.id, hasAccountingService])
  const maxAllowedDiscountPct = useMemo(() => {
    let roleCap = 0
    if (isAdminUser) roleCap = 100
    else if (hasPermission("finance_discount_100_no_invoice")) roleCap = 100
    else if (hasPermission("finance_discount_up_to_90")) roleCap = 90
    else if (hasPermission("finance_discount_up_to_80")) roleCap = 80
    else if (hasPermission("finance_discount_up_to_70")) roleCap = 70
    else if (hasPermission("finance_discount_up_to_60")) roleCap = 60
    else if (hasPermission("finance_discount_up_to_50")) roleCap = 50
    else if (hasPermission("finance_enable_discount_in_invoice")) roleCap = 50

    const subBranchObj = (customer as any)?.subBranch
    const branchObj = (customer as any)?.branch
    const pctLimitBranch =
      (subBranchObj?.commissionLimitEnabled ? subBranchObj : null) ||
      (branchObj?.commissionLimitEnabled ? branchObj : null) ||
      (subBranchObj?.parent?.commissionLimitEnabled ? subBranchObj.parent : null)
    if (pctLimitBranch && String(pctLimitBranch.commissionType || "PERCENTAGE").toUpperCase() === "PERCENTAGE") {
      return Math.max(0, Number(pctLimitBranch.commissionValue || 0))
    }
    return roleCap
  }, [isAdminUser, hasPermission, customer])
  const [billingTscPercentage, setBillingTscPercentage] = useState(10)

  const [auditLogs, setAuditLogs] = useState<any[]>([])
  const [loadingAudit, setLoadingAudit] = useState(false)
  const [overviewRadiusSessions, setOverviewRadiusSessions] = useState<RadiusSession[]>([])
  const [loadingOverviewTraffic, setLoadingOverviewTraffic] = useState(false)
  const [overviewOltPower, setOverviewOltPower] = useState<LiveOltOpticalSnapshot | null>(null)

  const fetchAuditLogs = useCallback(async () => {
    if (!customer?.id) return;
    setLoadingAudit(true)
    try {
      const res = await apiRequest<any>(`/audit-logs/customer/${customer.id}`, { suppressToast: true })
      if (res && res.success) {
        setAuditLogs(res.data || [])
      }
    } catch (e) {
      console.error("Error fetching customer audit logs:", e)
    } finally {
      setLoadingAudit(false)
    }
  }, [customer?.id])

  // Auto-load recent audit logs on customer load (so Overview Recent Activity is always real & fresh)
  useEffect(() => {
    if (customer?.id) {
      void fetchAuditLogs()
    }
  }, [customer?.id, fetchAuditLogs])

  useEffect(() => {
    if (activeTab === "audit") {
      void fetchAuditLogs()
    }
  }, [activeTab, fetchAuditLogs])

  // Auto-load REAL RADIUS usage history & cached OLT optical telemetry for Overview charts/KPIs
  const primaryOverviewUsername = customer?.connectionUsers?.[0]?.username || ""
  const primaryOverviewSerial =
    customer?.devices?.find((d) => d.deviceType === "ONT" && d.serialNumber)?.serialNumber ||
    customer?.devices?.find((d) => d.serialNumber)?.serialNumber ||
    ""

  useEffect(() => {
    let cancelled = false
    if (!primaryOverviewUsername) {
      setOverviewRadiusSessions([])
      return
    }
    setLoadingOverviewTraffic(true)
    apiRequest<{ success: boolean; data?: RadiusSession[] }>(
      `/services/radius/act/${encodeURIComponent(primaryOverviewUsername)}`,
      { suppressToast: true }
    )
      .then((res) => {
        if (!cancelled && res?.success && Array.isArray(res.data)) {
          setOverviewRadiusSessions(res.data)
        }
      })
      .catch(() => {
        if (!cancelled) setOverviewRadiusSessions([])
      })
      .finally(() => {
        if (!cancelled) setLoadingOverviewTraffic(false)
      })
    return () => {
      cancelled = true
    }
  }, [primaryOverviewUsername])

  useEffect(() => {
    let cancelled = false
    if (!primaryOverviewSerial) {
      setOverviewOltPower(null)
      return
    }
    apiRequest<LiveOltOpticalSnapshot>(
      `/tr069-devices/${encodeURIComponent(primaryOverviewSerial)}/olt-power`,
      { suppressToast: true }
    )
      .then((res) => {
        if (!cancelled && res && (res.found || res.ontRxPower || res.oltRxPower)) {
          setOverviewOltPower(res)
        }
      })
      .catch(() => {
        if (!cancelled) setOverviewOltPower(null)
      })
    return () => {
      cancelled = true
    }
  }, [primaryOverviewSerial])

  useEffect(() => {
    apiRequest<Record<string, string>>("/settings")
      .then(settings => setBillingTscPercentage(Number(settings?.tscPercentage || 10)))
      .catch(() => setBillingTscPercentage(10))
  }, [])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [packages, setPackages] = useState<PackageOption[]>([])
  const [renewPlanId, setRenewPlanId] = useState("")
  const [renewPackageId, setRenewPackageId] = useState("")
  const [renewReceipt, setRenewReceipt] = useState("")
  const [renewInvoiceType, setRenewInvoiceType] = useState<"cash" | "credit">("cash")
  const [renewPaymentMethodId, setRenewPaymentMethodId] = useState("")
  const [nepalPayRenewOpen, setNepalPayRenewOpen] = useState(false)
  const [nepalPayOrderOpen, setNepalPayOrderOpen] = useState(false)
  const nepalPayEnabled = useNepalPayEnabled()
  const [payOrderTarget, setPayOrderTarget] = useState<any | null>(null)
  const [adjustOrderTarget, setAdjustOrderTarget] = useState<any | null>(null)
  const [adjustItemName, setAdjustItemName] = useState("")
  const [adjustItemPrice, setAdjustItemPrice] = useState("")
  const [adjustItemRef, setAdjustItemRef] = useState<string | null>(null)
  const [adjustDiscountType, setAdjustDiscountType] = useState<"flat" | "percent">("flat")
  const [adjustDiscountValue, setAdjustDiscountValue] = useState("")
  const [adjustDiscountLabel, setAdjustDiscountLabel] = useState("")
  const [adjustSubmitting, setAdjustSubmitting] = useState(false)
  const [editingAdjustItemId, setEditingAdjustItemId] = useState<number | null>(null)
  const [editingAdjustItemName, setEditingAdjustItemName] = useState("")
  const [editingAdjustItemPrice, setEditingAdjustItemPrice] = useState("")
  const [fullSettleOrderTarget, setFullSettleOrderTarget] = useState<any | null>(null)
  const [fullSettleReason, setFullSettleReason] = useState("")
  const [fullSettleSubmitting, setFullSettleSubmitting] = useState(false)
  const [approvingOrderId, setApprovingOrderId] = useState<number | null>(null)
  const [recalculatingOrderId, setRecalculatingOrderId] = useState<number | null>(null)
  const [syncingBillingOrderId, setSyncingBillingOrderId] = useState<number | null>(null)
  const [editingDropWire, setEditingDropWire] = useState(false)
  const [dropWireInput, setDropWireInput] = useState("")
  const [savingDropWire, setSavingDropWire] = useState(false)
  const [cancelOrderTarget, setCancelOrderTarget] = useState<any | null>(null)
  const [cancelReason, setCancelReason] = useState("")
  const [cancelReleaseInvoiceNo, setCancelReleaseInvoiceNo] = useState(true)
  const [cancelSubmitting, setCancelSubmitting] = useState(false)
  const [cancelPreview, setCancelPreview] = useState<any | null>(null)
  const [cancelDeductionAmount, setCancelDeductionAmount] = useState<string>("0")
  const [cancelRefundableAmount, setCancelRefundableAmount] = useState<string>("0")
  const [cancelAdjustNextDates, setCancelAdjustNextDates] = useState(true)
  const [cancelNextStartDate, setCancelNextStartDate] = useState("")
  const [cancelNextEndDate, setCancelNextEndDate] = useState("")
  const [cancelRestoreOrderId, setCancelRestoreOrderId] = useState<string>("")
  const [adjustDatesOrderTarget, setAdjustDatesOrderTarget] = useState<any | null>(null)
  const [adjustStartDate, setAdjustStartDate] = useState("")
  const [adjustEndDate, setAdjustEndDate] = useState("")
  const [adjustSyncSub, setAdjustSyncSub] = useState(true)
  const [adjustDatesSaving, setAdjustDatesSaving] = useState(false)

  // Sticky Notes state
  const [customerNotes, setCustomerNotes] = useState<any[]>([])
  const [notesLoading, setNotesLoading] = useState(false)
  const [noteTitle, setNoteTitle] = useState("")
  const [noteContent, setNoteContent] = useState("")
  const [noteColor, setNoteColor] = useState<"yellow" | "amber" | "blue" | "green" | "pink" | "purple">("yellow")
  const [notePinned, setNotePinned] = useState(false)
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null)
  const [savingNote, setSavingNote] = useState(false)

  const toNepalDateInput = (val: any): string => {
    if (!val) return ""
    const d = new Date(val)
    if (Number.isNaN(d.getTime())) return ""
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kathmandu",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(d)
    } catch {
      return d.toISOString().slice(0, 10)
    }
  }

  useEffect(() => {
    if (!cancelOrderTarget?.id) {
      setCancelPreview(null)
      setCancelDeductionAmount("0")
      setCancelRefundableAmount("0")
      setCancelAdjustNextDates(true)
      setCancelNextStartDate("")
      setCancelNextEndDate("")
      setCancelRestoreOrderId("")
      return
    }
    let alive = true
    apiRequest<any>(`/billing/orders/${cancelOrderTarget.id}/cancel-preview`)
      .then((res) => {
        if (!alive) return
        setCancelPreview(res)
        const orig = Number(res?.originalDeducted || 0)
        const orderTot = Number(res?.orderTotal || cancelOrderTarget?.totalAmount || 0)
        const maxBase = orig > 0 ? orig : orderTot
        const sugDed = Math.min(maxBase, Math.max(0, Number(res?.suggestedDeduction ?? 0)))
        const sugRef = Math.max(0, Math.round((maxBase - sugDed) * 100) / 100)
        setCancelDeductionAmount(String(sugDed))
        setCancelRefundableAmount(String(sugRef))
        if (res?.defaultPreviousOrderId) {
          setCancelRestoreOrderId(String(res.defaultPreviousOrderId))
        } else if (Array.isArray(res?.previousActiveOrders) && res.previousActiveOrders.length > 0) {
          setCancelRestoreOrderId(String(res.previousActiveOrders[0].id))
        } else {
          setCancelRestoreOrderId("NONE")
        }
        if (res?.nextActiveOrder) {
          setCancelAdjustNextDates(true)
          setCancelNextStartDate(toNepalDateInput(res.nextActiveOrder.suggestedStart || res.nextActiveOrder.currentPackageStart))
          setCancelNextEndDate(toNepalDateInput(res.nextActiveOrder.suggestedEnd || res.nextActiveOrder.currentPackageEnd))
        } else {
          setCancelNextStartDate("")
          setCancelNextEndDate("")
        }
      })
      .catch(() => {
        if (!alive) return
        setCancelPreview(null)
        setCancelDeductionAmount("0")
        setCancelRefundableAmount("0")
        setCancelNextStartDate("")
        setCancelNextEndDate("")
        setCancelRestoreOrderId("")
      })
    return () => { alive = false }
  }, [cancelOrderTarget?.id])
  const [payOrderMethodId, setPayOrderMethodId] = useState("")
  const [payOrderReceipt, setPayOrderReceipt] = useState("")
  const [payOrderLoading, setPayOrderLoading] = useState(false)
  const [createInvoiceOpen, setCreateInvoiceOpen] = useState(false)
  const [renewFiscalYearId, setRenewFiscalYearId] = useState("")
  const [renewPaymentMethods, setRenewPaymentMethods] = useState<any[]>([])
  const [renewDiscountType, setRenewDiscountType] = useState<"percentage" | "flat">("flat")
  const [renewDiscountValue, setRenewDiscountValue] = useState("")
  const [renewDiscountReason, setRenewDiscountReason] = useState("")

  // Removed duplicate state definition

  // Additional service details
  const [tshulDetails, setTshulDetails] = useState<any>(null)
  const [nettvDetails, setNettvDetails] = useState<any>(null)
  const [nettvOrders, setNettvOrders] = useState<any[]>([])
  const [tshulMessage, setTshulMessage] = useState("")
  const [nettvMessage, setNettvMessage] = useState("")
  const [loadingTshul, setLoadingTshul] = useState(false)
  const [loadingNettv, setLoadingNettv] = useState(false)
  const [syncingNettv, setSyncingNettv] = useState(false)

  // Modal states
  const [changeUsernameOpen, setChangeUsernameOpen] = useState(false)
  const [changePackageOpen, setChangePackageOpen] = useState(false)
  const [resetMacOpen, setResetMacOpen] = useState(false)
  const [renewPackageOpen, setRenewPackageOpen] = useState(false)
  const [deleteCustomerOpen, setDeleteCustomerOpen] = useState(false)
  const [returnHardwareOpen, setReturnHardwareOpen] = useState(false)
  const [editDeviceOpen, setEditDeviceOpen] = useState(false)
  const [editingDevice, setEditingDevice] = useState<any | null>(null)
  const [deleteDeviceOpen, setDeleteDeviceOpen] = useState(false)
  const [deletingDevice, setDeletingDevice] = useState<any | null>(null)
  const [staffReceivers, setStaffReceivers] = useState<Array<{ id: number; name?: string | null; email?: string | null; roleName?: string | null }>>([])
  const [staffReceiversLoading, setStaffReceiversLoading] = useState(false)
  const [deviceReceivedByUserId, setDeviceReceivedByUserId] = useState<string>("")
  const [deviceReturnNote, setDeviceReturnNote] = useState<string>("")
  const [deviceReturnFaulty, setDeviceReturnFaulty] = useState<boolean>(false)

  // Form states
  const [newUsername, setNewUsername] = useState("")
  const [selectedConnectionUser, setSelectedConnectionUser] = useState("")
  const [selectedPackage, setSelectedPackage] = useState("")
  const [selectedPlanName, setSelectedPlanName] = useState("")
  const [newMacAddress, setNewMacAddress] = useState("")
  const [actionLoading, setActionLoading] = useState(false)
  const [rebootingSerial, setRebootingSerial] = useState<string | null>(null)
  const [rebootDevice, setRebootDevice] = useState<CustomerDevice | null>(null)
  const [removingDeviceKey, setRemovingDeviceKey] = useState<string | null>(null)
  const [acsSyncing, setAcsSyncing] = useState(false)
  const [provisioningStatusSaving, setProvisioningStatusSaving] = useState(false)
  const [serviceActionLoading, setServiceActionLoading] = useState<"radius" | "nettv" | "account" | "disconnect" | null>(null)
  const [nettvProvisionOpen, setNettvProvisionOpen] = useState(false)
  const [nettvDeviceOrderOpen, setNettvDeviceOrderOpen] = useState(false)
  const [nettvProvisionUsername, setNettvProvisionUsername] = useState("")
  const [nettvPasswordOpen, setNettvPasswordOpen] = useState(false)
  const [nettvPasswordSaving, setNettvPasswordSaving] = useState(false)
  const [nettvPasswordForm, setNettvPasswordForm] = useState({ password: "", conf_password: "" })
  const [renewLoading, setRenewLoading] = useState(false)
  const [assignHardwareOpen, setAssignHardwareOpen] = useState(false)
  const [oltFinderOpen, setOltFinderOpen] = useState(false)
  const [selectedMacForOlt, setSelectedMacForOlt] = useState("")
  const [selectedSerialForOlt, setSelectedSerialForOlt] = useState("")
  const [hardwareDialogMode, setHardwareDialogMode] = useState<"add" | "change-olt">("add")
  const [changeOltDeviceId, setChangeOltDeviceId] = useState<number | null>(null)
  const [hardwareSearch, setHardwareSearch] = useState("")
  const [availableStock, setAvailableStock] = useState<any[]>([])
  const [selectedHardwareId, setSelectedHardwareId] = useState<number | null>(null)
  const [returnHardwareItem, setReturnHardwareItem] = useState<any | null>(null)
  const [voipEnabled, setVoipEnabled] = useState(false)

  // Reprovision Radius modal states
  const [reprovisionRadiusOpen, setReprovisionRadiusOpen] = useState(false)
  const [reprovisionPkgId, setReprovisionPkgId] = useState("")
  const [reprovisionUsername, setReprovisionUsername] = useState("")
  const [reprovisionPassword, setReprovisionPassword] = useState("")
  const [provisionServicesOpen, setProvisionServicesOpen] = useState(false)
  const [accountingProvision, setAccountingProvision] = useState({ code: "TSHUL", name: "Account Billing", requiresPan: true })
  const [identityOpen, setIdentityOpen] = useState(false)
  const [identityIdNumber, setIdentityIdNumber] = useState("")
  const [identityPanNumber, setIdentityPanNumber] = useState("")
  const [identitySaving, setIdentitySaving] = useState(false)
  const [editCustomerOpen, setEditCustomerOpen] = useState(false)
  const [editCustomerSaving, setEditCustomerSaving] = useState(false)
  const [profileBranchesList, setProfileBranchesList] = useState<Array<{ id: number; name: string; code?: string; parentId?: number | null }>>([])
  const [editCustomerForm, setEditCustomerForm] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
    secondaryPhone: "",
    address: "",
    street: "",
    city: "",
    district: "",
    state: "",
    zipCode: "",
    idNumber: "",
    panNumber: "",
    branchId: "",
    subBranchId: "",
  })

  useEffect(() => {
    apiRequest<any>("/services/isp", { suppressToast: true }).then((response) => {
      const services = Array.isArray(response) ? response : (response?.data || [])
      const selected = services.find((item: any) => {
        const category = String(item?.service?.category || "").toUpperCase()
        const code = String(item?.service?.code || "").toUpperCase()
        const isAccounting = ["BILLING", "ACCOUNTING"].includes(category) || ["TSHUL", "NEPURIX"].includes(code)
        return isAccounting && item.isActive && item.isEnabled
      })
      if (!selected) return
      const code = selected.service.code
      setAccountingProvision({
        code,
        name: selected.service.name || code,
        requiresPan: selected.config?.is_pan_necessary ?? selected.config?.requiresPan ?? selected.config?.panRequired ?? code === "TSHUL",
      })
    }).catch(() => undefined)
  }, [])
  const [documentUploadOpen, setDocumentUploadOpen] = useState(false)
  const [documentType, setDocumentType] = useState("Citizenship")
  const [customDocumentTag, setCustomDocumentTag] = useState("")
  const [replaceDocumentId, setReplaceDocumentId] = useState<number | null>(null)
  const [documentFile, setDocumentFile] = useState<File | null>(null)
  const [documentUploading, setDocumentUploading] = useState(false)
  const [verifyingDocId, setVerifyingDocId] = useState<number | null>(null)
  const [rejectDialogDoc, setRejectDialogDoc] = useState<any | null>(null)
  const [rejectReason, setRejectReason] = useState("")

  // ========== Radius Login Details ==========
  const [radiusAuthLogs, setRadiusAuthLogs] = useState<any[]>([])
  const [radiusAuthLoading, setRadiusAuthLoading] = useState(false)
  const [bindingRadiusMac, setBindingRadiusMac] = useState<string | null>(null)
  const [visiblePasswords, setVisiblePasswords] = useState<Record<number, boolean>>({})

  // ========== Radius Active Sessions ==========
  const [activeSessions, setActiveSessions] = useState<any[]>([])
  const [activeSessionsLoading, setActiveSessionsLoading] = useState(false)

  // ========== Portal Password Dialog States ==========
  const [portalPasswordOpen, setPortalPasswordOpen] = useState(false)
  const [newPortalEmail, setNewPortalEmail] = useState("")
  const [newPortalPassword, setNewPortalPassword] = useState("")
  const [portalPasswordSubmitting, setPortalPasswordSubmitting] = useState(false)
  const [showPortalPassword, setShowPortalPassword] = useState(false)
  const [radiusPasswordOpen, setRadiusPasswordOpen] = useState(false)
  const [radiusPasswordUser, setRadiusPasswordUser] = useState<{ id: number; username: string } | null>(null)
  const [newRadiusPassword, setNewRadiusPassword] = useState("")
  const [radiusPasswordSubmitting, setRadiusPasswordSubmitting] = useState(false)
  const {
    statuses: usernameStatuses,
    checkUsername: checkUsernameAvailability,
    clearStatus: clearUsernameStatus,
  } = useUsernameAvailability()

  const getFallbackPortalEmail = useCallback((cust: Customer | null) => {
    if (!cust) return ""
    if (cust.email) {
      const email = cust.email.trim().replace(/\s+/g, '').toLowerCase()
      if (email.includes('@')) {
        return email
      }
    }
    const username = String(cust.customerUniqueId || `customer-${cust.id}`).trim().replace(/\s+/g, '').toLowerCase()
    return username
  }, [])

  const getPortalLoginIdentifier = useCallback((value?: string | null) => {
    const normalized = String(value || "").trim()
    return normalized.toLowerCase().endsWith("@customer.local")
      ? normalized.slice(0, -"@customer.local".length)
      : normalized
  }, [])


  // ========== Hardware Dialog Steps ==========
  const [hwDialogStep, setHwDialogStep] = useState<1 | 2>(1)
  const [selectedDeviceType, setSelectedDeviceType] = useState<"ONT" | "STB" | "ONU" | "Router" | "Other">("ONT")

  // ========== Fiber Provisioning State (for Add Hardware) ==========
  const [olts, setOlts] = useState<OLT[]>([])
  const [splitters, setSplitters] = useState<Splitter[]>([])
  const [loadingOlts, setLoadingOlts] = useState(false)
  const [loadingSplitters, setLoadingSplitters] = useState(false)
  const [hwProvisionDetails, setHwProvisionDetails] = useState({
    useSplitter: true,
    useDirectOLT: false,
    oltId: "",
    splitterId: "",
    splitterPort: "",
    oltPort: "",
    selectedVlanIds: [] as string[],
    selectedProfileIds: [] as string[],
    loadOntConfig: false,
    selectedLoadFileId: "",
  })
  const [hwDevices, setHwDevices] = useState<CustomerDevice[]>([])
  const [hwDeviceDialogOpen, setHwDeviceDialogOpen] = useState(false)
  const [hwEditingDeviceIndex, setHwEditingDeviceIndex] = useState<number | null>(null)
  const [discoveredOnts, setDiscoveredOnts] = useState<any[]>([])
  const [selectedDiscoveredOnt, setSelectedDiscoveredOnt] = useState<any | null>(null)
  const [matchedDeviceForOnt, setMatchedDeviceForOnt] = useState<CustomerDevice | null>(null)
  const [isAutoFinding, setIsAutoFinding] = useState(false)
  const [autoFindError, setAutoFindError] = useState<string | null>(null)
  const [hwProvisionLoading, setHwProvisionLoading] = useState(false)

  const hasOntDevices = hwDevices.some(d => d.deviceType === "ONT")
  const hasPendingOnt = hwDevices.some(d => d.deviceType === "ONT" && d.provisioningStatus !== "active")
  const isAlreadyProvisioned = hasOntDevices && !hasPendingOnt

  // ========== OLT/Splitter helpers ==========
  const findUltimateOltForSplitter = useCallback((splitterId: string): OLT | null => {
    if (!splitterId) return null
    const findRoot = (sId: string): Splitter | null => {
      const splitter = splitters.find(s => s.id.toString() === sId.toString())
      if (!splitter) return null
      if (!splitter.masterSplitterId) return splitter
      const parent = splitters.find(s => s.splitterId === splitter.masterSplitterId)
      if (!parent) return splitter
      return findRoot(parent.id.toString())
    }
    const rootSplitter = findRoot(splitterId)
    if (!rootSplitter?.connectedServiceBoard) return null
    return olts.find(o => o.id.toString() === rootSplitter.connectedServiceBoard?.oltId?.toString()) || null
  }, [splitters, olts])

  const getSplitterPath = useCallback((splitterId: string): Splitter[] => {
    const path: Splitter[] = []
    let current = splitters.find(s => s.id.toString() === splitterId.toString())
    while (current) {
      path.unshift(current)
      if (!current.masterSplitterId) break
      const parent = splitters.find(s => s.splitterId === current!.masterSplitterId)
      if (!parent) break
      current = parent
    }
    return path
  }, [splitters])

  const handleHwProvisionChange = (field: string, value: any) => {
    setHwProvisionDetails(prev => ({ ...prev, [field]: value }))
  }

  const fetchOltsAndSplitters = useCallback(async () => {
    setLoadingOlts(true)
    setLoadingSplitters(true)
    try {
      const [oltData, splitterData] = await Promise.all([
        apiRequest<any>("/olt?limit=1000"),
        apiRequest<any>("/splitters?limit=1000"),
      ])
      setOlts(Array.isArray(oltData?.data) ? oltData.data : [])
      setSplitters(Array.isArray(splitterData?.data) ? splitterData.data : [])
    } catch (e) {
      console.error("Failed to load OLTs/splitters", e)
    } finally {
      setLoadingOlts(false)
      setLoadingSplitters(false)
    }
  }, [])

  useEffect(() => {
    if (assignHardwareOpen) {
      fetchOltsAndSplitters()
      if (hardwareDialogMode === "change-olt") {
        setHwProvisionDetails({
          useSplitter: true,
          useDirectOLT: false,
          oltId: "",
          splitterId: "",
          splitterPort: "",
          oltPort: "",
          selectedVlanIds: [],
          selectedProfileIds: [],
          loadOntConfig: false,
          selectedLoadFileId: "",
        })
      } else {
        const sd = customer?.serviceDetails?.[0]
        if (sd) {
          let selectedVlanIds: string[] = []
          if (sd.vlanId) {
            selectedVlanIds = sd.vlanId.split(',').filter(Boolean)
          }
          setHwProvisionDetails({
            useSplitter: !!sd.splitterId,
            useDirectOLT: !sd.splitterId,
            oltId: sd.oltId?.toString() || "",
            splitterId: sd.splitterId?.toString() || "",
            splitterPort: sd.splitterPort || "",
            oltPort: sd.oltPort || "",
            selectedVlanIds,
            selectedProfileIds: [],
            loadOntConfig: false,
            selectedLoadFileId: "",
          })
        } else {
          setHwProvisionDetails({
            useSplitter: true,
            useDirectOLT: false,
            oltId: "",
            splitterId: "",
            splitterPort: "",
            oltPort: "",
            selectedVlanIds: [],
            selectedProfileIds: [],
            loadOntConfig: false,
            selectedLoadFileId: "",
          })
        }
      }
      const dialogDevices = hardwareDialogMode === "change-olt"
        ? (customer?.devices || []).filter((dev) => changeOltDeviceId ? (dev.id === changeOltDeviceId || String(dev.id) === String(changeOltDeviceId)) : dev.deviceType === "ONT")
        : (customer?.devices || [])
      const mappedDevices: CustomerDevice[] = dialogDevices.map((dev) => ({
        id: dev.id,
        deviceType: dev.deviceType,
        brand: dev.brand,
        model: dev.model,
        serialNumber: dev.serialNumber,
        macAddress: dev.macAddress,
        ponSerial: dev.ponSerial || undefined,
        notes: dev.notes || "",
        provisioningStatus: dev.provisioningStatus || "pending",
      }))
      setHwDevices(mappedDevices)
      setSelectedDiscoveredOnt(null)
      setMatchedDeviceForOnt(null)
      setAutoFindError(null)
      setDiscoveredOnts([])
    } else {
      setHwDevices([])
      setHwProvisionDetails({
        useSplitter: true,
        useDirectOLT: false,
        oltId: "",
        splitterId: "",
        splitterPort: "",
        oltPort: "",
        selectedVlanIds: [],
        selectedProfileIds: [],
        loadOntConfig: false,
        selectedLoadFileId: "",
      })
      setSelectedDiscoveredOnt(null)
      setMatchedDeviceForOnt(null)
      setAutoFindError(null)
      setDiscoveredOnts([])
    }
  }, [assignHardwareOpen, customer, fetchOltsAndSplitters, hardwareDialogMode, changeOltDeviceId])

  const openDeviceDialogForEdit = useCallback((index: number) => {
    setHwEditingDeviceIndex(index)
    setHwDeviceDialogOpen(true)
  }, [])

  const removeDevice = useCallback((index: number) => {
    setHwDevices(prev => prev.filter((_, i) => i !== index))
  }, [])

  const handleDeviceSave = useCallback((device: CustomerDevice) => {
    if (hwEditingDeviceIndex !== null) {
      setHwDevices(prev => {
        const updated = [...prev]
        updated[hwEditingDeviceIndex] = device
        return updated
      })
      setHwEditingDeviceIndex(null)
    } else {
      setHwDevices(prev => [...prev, device])
    }
  }, [hwEditingDeviceIndex])

  // Helper to convert a serial (e.g., "ALCLB2C804B0") to hex format ("414C434CB2C804B0")
  const convertToPonHex = useCallback((serial: string, brand?: string): string => {
    if (!serial) return ""
    const clean = serial.trim().toUpperCase().replace(/[^0-9A-Z]/g, '')
    if (/^[0-9A-F]{16}$/.test(clean)) return clean
    if (/^[A-Z]{4}[0-9A-F]{8}$/.test(clean) || (clean.length === 12 && /^[A-Z]{4}/.test(clean))) {
      const vendor = clean.slice(0, 4)
      const rest = clean.slice(4)
      const hexVendor = vendor.split('').map(ch => ch.charCodeAt(0).toString(16).toUpperCase()).join('')
      return hexVendor + rest
    }
    if (/^[0-9A-F]{8}$/.test(clean) && brand) {
      const b = brand.toLowerCase()
      let hexVendor = ""
      if (b.includes("nokia") || b.includes("alcatel")) hexVendor = "414C434C"
      else if (b.includes("huawei")) hexVendor = "48575443"
      else if (b.includes("zte")) hexVendor = "5A544547"
      else if (b.includes("vsol")) hexVendor = "56534F4C"
      else if (b.includes("fiberhome")) hexVendor = "46485454"

      if (hexVendor) return hexVendor + clean
    }
    return clean
  }, [])

  // Helper to get serial for OLT registration
  const getOntSerialForRegistration = useCallback((device: CustomerDevice, isEpon: boolean, selectedOnt?: any): string => {
    if (isEpon) {
      return (selectedOnt?.ont_id_details || device.macAddress || "").replace(/[^0-9A-Fa-f]/g, '').toLowerCase()
    }

    if (selectedOnt?.ont_id_details) {
      const formattedDiscovered = convertToPonHex(selectedOnt.ont_id_details, device.brand || device.model)
      if (formattedDiscovered && formattedDiscovered.length === 16) {
        return formattedDiscovered
      }
    }

    const brand = device.brand || device.model
    const hexFromSerial = convertToPonHex(device.serialNumber || "", brand)
    const hexFromPon = convertToPonHex(device.ponSerial || "", brand)

    if (hexFromSerial.length === 16) return hexFromSerial
    if (hexFromPon.length === 16) return hexFromPon

    return hexFromPon || hexFromSerial || device.ponSerial || device.serialNumber || ""
  }, [convertToPonHex])

  // Delete ONT from OLT hardware and synchronized inventory
  const deleteOntFromOlt = useCallback(async (serialNumber: string, targetOltId?: number | string): Promise<boolean> => {
    if (!serialNumber) {
      console.warn("Cannot delete ONT: serial number is missing")
      return false
    }
    const oltId = targetOltId || customer?.serviceDetails?.[0]?.oltId || customer?.oltId
    if (!oltId) {
      console.warn("Cannot delete ONT: customer has no associated OLT")
      return false
    }

    try {
      console.log(`[OLT_DELETE] Fetching ONT details for serial ${serialNumber} from OLT ${oltId}`)
      const serialCandidates = [...new Set([
        serialNumber,
        convertToPonHex(serialNumber),
        normalizeIdentifier(serialNumber),
      ].filter(Boolean))]

      let res: any = null
      for (const candidate of serialCandidates) {
        try {
          const candidateResponse = await apiRequest<any>(`/olt/${oltId}/onts?search=${encodeURIComponent(candidate)}`)
          if (candidateResponse?.success && Array.isArray(candidateResponse.data) && candidateResponse.data.length > 0) {
            res = candidateResponse
            break
          }
        } catch (searchErr) {
          console.warn("[OLT_DELETE] Search onts error:", searchErr)
        }
      }

      if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
        const ont = res.data[0]
        const fsp = ont.servicePort || ""
        const ontIdVal = ont.ontId
        const servicePorts = ont.ontDetails?.servicePorts

        // Parse FSP (frame/slot/port)
        const fspParts = fsp ? fsp.split('/') : []
        const frame = fspParts.length > 0 ? parseInt(fspParts[0], 10) : 0
        const slot = fspParts.length > 1 ? parseInt(fspParts[1], 10) : 0
        const port = fspParts.length > 2 ? parseInt(fspParts[2], 10) : 0
        const ont_id = parseInt(ontIdVal, 10)

        let service_port_indices: number[] = []
        if (servicePorts) {
          try {
            const ports = typeof servicePorts === 'string'
              ? JSON.parse(servicePorts)
              : servicePorts
            if (Array.isArray(ports)) {
              service_port_indices = ports
                .map((sp: any) => Number(sp?.index ?? sp?.servicePortIndex ?? sp?.service_port))
                .filter((v: any) => Number.isInteger(v) && v >= 0)
            }
          } catch (e) {
            console.error("[OLT_DELETE] Error parsing service ports:", e)
          }
        }

        const payload = {
          action: "deleteOnt",
          params: {
            frame: isNaN(frame) ? 0 : frame,
            slot: isNaN(slot) ? 0 : slot,
            port: isNaN(port) ? 0 : port,
            ont_id: isNaN(ont_id) ? undefined : ont_id,
            serial: serialNumber,
            service_port_indices
          }
        }

        console.log(`[OLT_DELETE] Sending deleteOnt action to /device/${oltId}/action`, payload)
        const actionRes = await apiRequest<any>(`/device/${oltId}/action`, {
          method: "POST",
          body: JSON.stringify(payload),
          headers: { "Content-Type": "application/json" }
        })

        if (actionRes?.success) {
          console.log(`[OLT_DELETE] ONT ${serialNumber} deleted successfully from OLT ${oltId}`)
          return true
        } else {
          console.warn("[OLT_DELETE] Action deleteOnt returned non-success:", actionRes?.error || actionRes?.message)
          return false
        }
      } else {
        // Fallback: Check if customer has an existing oltPort
        const existingPort = customer?.serviceDetails?.[0]?.oltPort
        if (existingPort) {
          const parts = existingPort.split('/').map(Number)
          if (parts.length >= 2 && !parts.some(isNaN)) {
            const frame = parts.length === 3 ? parts[0] : 0
            const slot = parts.length === 3 ? parts[1] : parts[0]
            const port = parts.length === 3 ? parts[2] : parts[1]
            try {
              const fallbackRes = await apiRequest<any>(`/device/${oltId}/action`, {
                method: "POST",
                body: JSON.stringify({
                  action: "deleteOnt",
                  params: { frame, slot, port, serial: serialNumber }
                }),
                headers: { "Content-Type": "application/json" }
              })
              if (fallbackRes?.success) return true
            } catch (fbErr) {
              console.warn("[OLT_DELETE] Fallback deleteOnt error:", fbErr)
            }
          }
        }
        console.warn(`[OLT_DELETE] ONT ${serialNumber} was not found in synchronized inventory of OLT ${oltId}`)
        return false
      }
    } catch (err: any) {
      console.error("[OLT_DELETE] Failed to delete ONT from OLT:", err)
      return false
    }
  }, [customer, convertToPonHex])

  // OLT Provisioning function
  const registerOntOnOlt = useCallback(async (): Promise<boolean> => {
    const selectedSplitter = hwProvisionDetails.splitterId ? splitters.find(s => s.id.toString() === hwProvisionDetails.splitterId.toString()) : null
    const ultimateOlt = hwProvisionDetails.splitterId ? findUltimateOltForSplitter(hwProvisionDetails.splitterId) : null
    const targetOltId = hwProvisionDetails.useSplitter
      ? (ultimateOlt?.id?.toString() || hwProvisionDetails.oltId)
      : hwProvisionDetails.oltId

    if (!targetOltId) {
      toast.error("No OLT selected")
      return false
    }
    if (!matchedDeviceForOnt || !selectedDiscoveredOnt) {
      toast.error("No matched ONT device")
      return false
    }

    const selectedOlt = olts.find(o => o.id.toString() === targetOltId.toString())
    if (!selectedOlt) {
      toast.error("Please select a valid OLT")
      return false
    }

    let boardPortStr = hwProvisionDetails.oltPort || ""
    let boardType = selectedOlt.serviceBoards?.[0]?.type

    if (hwProvisionDetails.useSplitter) {
      if (!ultimateOlt) {
        toast.error("Could not determine OLT from selected splitter")
        return false
      }

      const path = getSplitterPath(hwProvisionDetails.splitterId)
      boardPortStr = resolveSplitterBoardPort(path)
      boardType = selectedSplitter?.connectedServiceBoard?.boardType || ultimateOlt.serviceBoards?.[0]?.type
    }

    // boardPortStr format like "0/0/1"
    const [frame, slot, port] = boardPortStr.split('/').map(Number)
    if ([frame, slot, port].some(part => Number.isNaN(part) || part === undefined)) {
      toast.error("Invalid OLT port format. Use frame/slot/port, for example 0/0/1.")
      return false
    }

    // Determine board type
    const isEpon = !!boardType?.toUpperCase().includes("EPON")

    // Build serial
    const serial = getOntSerialForRegistration(matchedDeviceForOnt, isEpon, selectedDiscoveredOnt)
    if (!serial) {
      toast.error("No serial/MAC available for ONT")
      return false
    }

    // Get VLANs
    const vlans = hwProvisionDetails.selectedVlanIds
      .map(vlanId => {
        const vlan = selectedOlt?.vlans?.find(v => v.id.toString() === vlanId.toString())
        if (!vlan) return null
        return {
          vlan: vlan.vlanId,
          gemport: vlan.gemIndex || 1, // fallback if gemIndex missing
        }
      })
      .filter(Boolean)

    // Get profiles (line_profile_id and service_profile_id)
    const profiles = selectedOlt?.profiles?.filter(p => hwProvisionDetails.selectedProfileIds.includes(p.id.toString())) || []
    const lineProfile = profiles.find(p => p.type === "line" || p.type === "LINE")
    const serviceProfile = profiles.find(p => p.type === "service" || p.type === "SERVICE")
    const lineProfileId = lineProfile ? (lineProfile.profileId || lineProfile.id) : null
    const serviceProfileId = serviceProfile ? (serviceProfile.profileId || serviceProfile.id) : null
    if (!isEpon) {
      if (!lineProfileId || !serviceProfileId) {
        toast.error("Please select both line and service profiles")
        return false
      }
    }

    const selectedLoadFile = hwProvisionDetails.loadOntConfig
      ? selectedOlt.loadFiles?.find(file => file.id === hwProvisionDetails.selectedLoadFileId)
      : null
    if (hwProvisionDetails.loadOntConfig && !selectedLoadFile) {
      toast.error("Please select an ONT configuration file")
      return false
    }

    const payload = {
      action: "registerONT",
      params: {
        frame,
        slot,
        port,
        serial,
        line_profile_id: lineProfileId,
        service_profile_id: serviceProfileId,
        description: `${customer?.firstName || "Customer"}_${customer?.lastName || ""}_${customer?.street || ""}`.replace(/\s+/g, '_'),
        vlans,
        load_file: selectedLoadFile?.filename?.toLowerCase() || null,
      },
    }

    try {
      const response = await apiRequest<any>(`/device/${targetOltId}/action`, {
        method: "POST",
        body: JSON.stringify(payload),
        headers: { "Content-Type": "application/json" },
      })
      if (response?.success) {
        toast.success("ONT registered on OLT successfully")
        return true
      } else {
        toast.error(response?.error || response?.message || "Server error. The ONT could not be registered.")
        return false
      }
    } catch (error: any) {
      toast.error(error?.message || "Error registering ONT on OLT")
      return false
    }
  }, [hwProvisionDetails, matchedDeviceForOnt, selectedDiscoveredOnt, findUltimateOltForSplitter, getSplitterPath, splitters, olts, customer, getOntSerialForRegistration])

  const normalizeAutofindOltPort = useCallback((rawInterface: any): string => {
    const str = String(rawInterface || "").trim()
    if (!str) return ""
    const threePart = str.match(/(\d+\/\d+\/\d+)/)
    if (threePart) return threePart[1]
    const twoPart = str.match(/(?:GPON|EPON)?\s*(\d+\/\d+)/i)
    if (twoPart) return `0/${twoPart[1]}`
    return ""
  }, [])

  const handleSelectDiscoveredOnt = useCallback((ontId: string, customOntList?: any[]) => {
    const list = customOntList || discoveredOnts
    const ont = list.find(o => o.ont_id_details === ontId)
    setSelectedDiscoveredOnt(ont || null)

    if (!ont) {
      setMatchedDeviceForOnt(null)
      return
    }

    if (!hwProvisionDetails.useSplitter) {
      const resolvedPort = normalizeAutofindOltPort(ont.interface || ont.fsp)
      if (resolvedPort && resolvedPort !== hwProvisionDetails.oltPort) {
        setHwProvisionDetails(prev => ({ ...prev, oltPort: resolvedPort }))
      }
    }

    const availableDevices = hwDevices.length > 0 ? hwDevices : (customer?.devices || [])
    if (!availableDevices.length) {
      setMatchedDeviceForOnt(null)
      toast.error("No customer devices available for matching.")
      return
    }

    const selectedSplitter = hwProvisionDetails.splitterId ? splitters.find(s => s.id.toString() === hwProvisionDetails.splitterId.toString()) : null
    const ultimateOlt = hwProvisionDetails.splitterId ? findUltimateOltForSplitter(hwProvisionDetails.splitterId) : null
    const boardType = selectedSplitter?.connectedServiceBoard?.boardType || ultimateOlt?.serviceBoards?.[0]?.type
    const isEpon = !!boardType?.toUpperCase().includes("EPON")

    const ontIdentifier = String(ont.ont_id_details || "").trim()
    const normalizedOnt = normalizeIdentifier(ontIdentifier)

    // Try to match with existing ONT device
    for (const device of availableDevices) {
      if (device.deviceType !== "ONT") continue

      const devSerial = String(device.serialNumber || "").trim()
      const devPon = String(device.ponSerial || "").trim()
      const devMac = String(device.macAddress || "").trim()

      const devSerialHex = convertToPonHex(devSerial, device.brand || device.model)
      const devPonHex = convertToPonHex(devPon, device.brand || device.model)

      const candidateStrings = [
        devSerial,
        devPon,
        devMac,
        devSerialHex,
        devPonHex,
      ].filter(Boolean)

      // 1. Direct case-insensitive match
      if (candidateStrings.some(c => c.toLowerCase() === ontIdentifier.toLowerCase())) {
        setMatchedDeviceForOnt(device)
        setSelectedDiscoveredOnt((prev: any) => prev ? ({ ...prev, ont_id: ont.ont_id }) : null)
        toast.success(`Matched with device: ${device.brand || ""} ${device.model || ""}`)
        return
      }

      // 2. Normalized hex match
      const candidateNormalized = candidateStrings.map(normalizeIdentifier).filter(Boolean)
      if (candidateNormalized.includes(normalizedOnt)) {
        setMatchedDeviceForOnt(device)
        setSelectedDiscoveredOnt((prev: any) => prev ? ({ ...prev, ont_id: ont.ont_id }) : null)
        toast.success(`Matched with device: ${device.brand || ""} ${device.model || ""}`)
        return
      }

      // 3. EPON MAC match
      if (isEpon) {
        const normMac = normalizeIdentifier(devMac)
        if (normMac && normMac === normalizedOnt) {
          setMatchedDeviceForOnt(device)
          setSelectedDiscoveredOnt((prev: any) => prev ? ({ ...prev, ont_id: ont.ont_id }) : null)
          toast.success(`Matched with device: ${device.brand || ""} ${device.model || ""}`)
          return
        }
      }

      // 4. GPON Hex match
      if (devPonHex && devPonHex.toLowerCase() === ontIdentifier.toLowerCase()) {
        setMatchedDeviceForOnt(device)
        setSelectedDiscoveredOnt((prev: any) => prev ? ({ ...prev, ont_id: ont.ont_id }) : null)
        toast.success(`Matched with device: ${device.brand || ""} ${device.model || ""}`)
        return
      }
      if (devSerialHex && devSerialHex.toLowerCase() === ontIdentifier.toLowerCase()) {
        setMatchedDeviceForOnt(device)
        setSelectedDiscoveredOnt((prev: any) => prev ? ({ ...prev, ont_id: ont.ont_id }) : null)
        toast.success(`Matched with device: ${device.brand || ""} ${device.model || ""}`)
        return
      }

      // 5. Suffix match (e.g. last 8 hex digits if vendor prefix matches)
      if (normalizedOnt.length === 16 && (devSerialHex.length === 16 || devPonHex.length === 16)) {
        const hex = devPonHex.length === 16 ? devPonHex : devSerialHex
        if (hex.slice(-8).toLowerCase() === normalizedOnt.slice(-8).toLowerCase()) {
          setMatchedDeviceForOnt(device)
          setSelectedDiscoveredOnt((prev: any) => prev ? ({ ...prev, ont_id: ont.ont_id }) : null)
          toast.success(`Matched with device: ${device.brand || ""} ${device.model || ""}`)
          return
        }
      }
    }

    // In change-olt mode, if there is only 1 ONT device in availableDevices, match it
    if (hardwareDialogMode === "change-olt" && availableDevices.length === 1 && availableDevices[0].deviceType === "ONT") {
      const dev = availableDevices[0]
      setMatchedDeviceForOnt(dev)
      setSelectedDiscoveredOnt((prev: any) => prev ? ({ ...prev, ont_id: ont.ont_id }) : null)
      toast.success(`Selected ONT matched with existing device: ${dev.brand || ""} ${dev.model || ""}`)
      return
    }

    // No match found
    setMatchedDeviceForOnt(null)
    toast.error("No matching device found for selected ONT")
  }, [hwDevices, customer, hwProvisionDetails.splitterId, hwProvisionDetails.useSplitter, hwProvisionDetails.oltPort, splitters, findUltimateOltForSplitter, discoveredOnts, convertToPonHex, hardwareDialogMode, normalizeAutofindOltPort, toast])

  const handleAutoFindOnt = useCallback(async () => {
    const selectedSplitter = hwProvisionDetails.splitterId ? splitters.find(s => s.id.toString() === hwProvisionDetails.splitterId.toString()) : null
    const ultimateOlt = hwProvisionDetails.splitterId ? findUltimateOltForSplitter(hwProvisionDetails.splitterId) : null
    const targetOltId = hwProvisionDetails.useSplitter
      ? (ultimateOlt?.id?.toString() || hwProvisionDetails.oltId)
      : hwProvisionDetails.oltId

    if (!targetOltId) {
      toast.error(hwProvisionDetails.useSplitter ? "Please select a splitter first" : "Please select an OLT first")
      return
    }

    let autofindParams: number[] = []

    if (hwProvisionDetails.useSplitter && hwProvisionDetails.splitterId) {
      const path = getSplitterPath(hwProvisionDetails.splitterId)
      const boardPortStr = resolveSplitterBoardPort(path)
      if (boardPortStr) {
        const parts = boardPortStr.split('/').map(Number)
        if (parts.length === 3 && !parts.some(isNaN)) {
          autofindParams = parts
        }
      }
    } else if (hwProvisionDetails.oltPort && hwProvisionDetails.oltPort.trim()) {
      const parts = hwProvisionDetails.oltPort.split('/').map(Number)
      if (parts.length !== 3 || parts.some(isNaN)) {
        toast.error("OLT port must be in format frame/slot/port (e.g., 0/0/1)")
        return
      }
      autofindParams = parts
    }

    setIsAutoFinding(true)
    setAutoFindError(null)
    setDiscoveredOnts([])
    setSelectedDiscoveredOnt(null)
    setMatchedDeviceForOnt(null)

    try {
      const response = await apiRequest<any>(`/device/${targetOltId}/action`, {
        method: "POST",
        body: JSON.stringify({
          action: "autofind",
          params: autofindParams,
        }),
        headers: { "Content-Type": "application/json" },
      })

      if (response?.success && response.data) {
        setDiscoveredOnts(response.data)
        if (response.data.length === 0) {
          setAutoFindError("No unconfigured ONTs found on this OLT/port.")
        } else if (response.data.length === 1) {
          // If only 1 discovered ONT, automatically match/select it
          handleSelectDiscoveredOnt(response.data[0].ont_id_details, response.data)
        }
      } else {
        setAutoFindError(response?.error || "Failed to discover ONTs")
      }
    } catch (error: any) {
      setAutoFindError(error?.message || "Error during autofind")
    } finally {
      setIsAutoFinding(false)
    }
  }, [hwProvisionDetails, splitters, findUltimateOltForSplitter, getSplitterPath, handleSelectDiscoveredOnt, toast])

  const handleHwProvisionSave = async () => {
    if (!customer) return
    setHwProvisionLoading(true)
    try {
      const selectedOlt = olts.find(o => o.id.toString() === hwProvisionDetails.oltId)
      const ultimateOlt = hwProvisionDetails.useSplitter
        ? findUltimateOltForSplitter(hwProvisionDetails.splitterId)
        : selectedOlt

      const currentServiceOltId = customer?.serviceDetails?.[0]?.oltId
      const newOltId = ultimateOlt?.id || hwProvisionDetails.oltId ? Number(ultimateOlt?.id || hwProvisionDetails.oltId) : null

      if (hardwareDialogMode === "change-olt") {
        if (!newOltId) {
          toast.error("Please select a target OLT or Splitter")
          setHwProvisionLoading(false)
          return
        }

        const targetDevice = matchedDeviceForOnt || hwDevices.find(d => d.deviceType === "ONT") || customer?.devices?.find(d => d.id === changeOltDeviceId || d.deviceType === "ONT")
        if (!targetDevice) {
          toast.error("No existing ONT device found to move")
          setHwProvisionLoading(false)
          return
        }

        if (!selectedDiscoveredOnt || !matchedDeviceForOnt) {
          toast.error("Please run Autofind ONT and select the discovered device to match")
          setHwProvisionLoading(false)
          return
        }

        // Step 1: Delete/Unregister ONT from previous OLT / PON port
        if (currentServiceOltId) {
          const ontSerialToDelete = targetDevice.ponSerial || targetDevice.serialNumber || targetDevice.macAddress
          if (ontSerialToDelete) {
            toast.loading("Unregistering ONT from previous OLT...", { id: "olt-change-progress" })
            try {
              const deleted = await deleteOntFromOlt(ontSerialToDelete, currentServiceOltId)
              if (deleted) {
                toast.success("Unregistered ONT from previous OLT", { id: "olt-change-progress" })
              } else {
                toast("Previous OLT registration cleared / not found", { id: "olt-change-progress" })
              }
            } catch (delErr: any) {
              console.warn("Delete ONT from previous OLT warning:", delErr)
            }
          }
        }

        // Step 2: Register ONT on the new OLT / PON port
        toast.loading("Registering ONT on new OLT / PON port...", { id: "olt-change-progress" })
        const ontRegistered = await registerOntOnOlt()
        if (!ontRegistered) {
          setHwProvisionLoading(false)
          return
        }

        // Step 3: Save connection details to customer in database
        const vlanIdStr = hwProvisionDetails.selectedVlanIds.join(',')
        let newOltPort = hwProvisionDetails.oltPort || null
        if (hwProvisionDetails.useSplitter && hwProvisionDetails.splitterId) {
          const path = getSplitterPath(hwProvisionDetails.splitterId)
          newOltPort = resolveSplitterBoardPort(path) || hwProvisionDetails.oltPort || null
        }

        await apiRequest(`/customer/${customer.id}`, {
          method: "PUT",
          body: JSON.stringify({
            connectionType: "fiber",
            oltId: newOltId,
            splitterId: hwProvisionDetails.splitterId ? Number(hwProvisionDetails.splitterId) : null,
            oltPort: newOltPort,
            splitterPort: hwProvisionDetails.splitterPort || null,
            vlanId: vlanIdStr,
          }),
          headers: { "Content-Type": "application/json" },
        })

        // Step 4: Ensure the existing ONT device provisioning status is active
        if (targetDevice.id) {
          await apiRequest(`/customer/${customer.id}/devices/${targetDevice.id}`, {
            method: "PUT",
            body: JSON.stringify({
              provisioningStatus: "active",
            }),
            headers: { "Content-Type": "application/json" }
          })
        }

        // Step 5: Sync new OLT & TR-069
        const syncOltId = String(newOltId)
        const syncPromises: Promise<any>[] = [
          apiRequest("/tr069-devices/sync", { method: "POST" }),
          apiRequest(`/olt/${syncOltId}/onts/sync`, { method: "POST" }),
        ]
        if (currentServiceOltId && String(currentServiceOltId) !== syncOltId) {
          syncPromises.push(apiRequest(`/olt/${currentServiceOltId}/onts/sync`, { method: "POST" }))
        }
        await Promise.allSettled(syncPromises)

        toast.success("ONT successfully moved to new OLT / PON port!", { id: "olt-change-progress" })
        setAssignHardwareOpen(false)
        fetchCustomerData()
        return
      }

      // --- ADD HARDWARE MODE (Existing logic) ---
      if (selectedDiscoveredOnt && matchedDeviceForOnt) {
        const ontRegistered = await registerOntOnOlt()
        if (!ontRegistered) {
          setHwProvisionLoading(false)
          return
        }
      }

      const vlanIdStr = hwProvisionDetails.selectedVlanIds.join(',')
      let newOltPort = hwProvisionDetails.oltPort?.trim() || null
      if (hwProvisionDetails.useSplitter && hwProvisionDetails.splitterId) {
        const path = getSplitterPath(hwProvisionDetails.splitterId)
        newOltPort = resolveSplitterBoardPort(path) || newOltPort
      } else if (newOltPort && !/^\d+\/\d+(?:\/\d+)?$/.test(newOltPort)) {
        toast.error("Invalid OLT Port format. Use frame/slot/port (e.g. 0/0/2)")
        setHwProvisionLoading(false)
        return
      }

      await apiRequest(`/customer/${customer.id}`, {
        method: "PUT",
        body: JSON.stringify({
          connectionType: "fiber",
          oltId: newOltId,
          splitterId: hwProvisionDetails.splitterId ? Number(hwProvisionDetails.splitterId) : null,
          oltPort: newOltPort,
          splitterPort: hwProvisionDetails.splitterPort || null,
          vlanId: vlanIdStr,
        }),
        headers: { "Content-Type": "application/json" },
      })

      const newDevices = hwDevices.filter(d => !d.id && d.inventoryItemId)
      for (const dev of newDevices) {
        await apiRequest(`/inventory/${dev.inventoryItemId}/assign`, {
          method: "PUT",
          body: JSON.stringify({
            customerId: customer.id,
            accountingBatchId: (dev as any).accountingBatchId ? Number((dev as any).accountingBatchId) : undefined,
            serialNumber: dev.serialNumber || undefined,
            macAddress: dev.macAddress || undefined,
            ponSerial: dev.ponSerial || undefined,
            ponVendorIdIncluded: dev.ponVendorIdIncluded !== false,
            deviceType: dev.deviceType || undefined,
            qty: (dev as any).quantity ? Number((dev as any).quantity) : 1,
            notes: dev.notes || undefined,
          })
        })
      }

      const freshData = await apiRequest<any>(`/customer/${customer.id}`)
      if (freshData) {
        const freshDevices = freshData.devices || []
        const ontDevicesToActivate = freshDevices.filter((d: any) => d.deviceType === "ONT" && d.provisioningStatus !== "active")
        for (const dev of ontDevicesToActivate) {
          await apiRequest(`/customer/${customer.id}/devices/${dev.id}`, {
            method: "PUT",
            body: JSON.stringify({ provisioningStatus: "active" }),
            headers: { "Content-Type": "application/json" }
          })
        }
      }

      const syncOltId = String(newOltId || "")
      if (syncOltId) {
        const syncResults = await Promise.allSettled([
          apiRequest("/tr069-devices/sync", { method: "POST" }),
          apiRequest(`/olt/${syncOltId}/onts/sync`, { method: "POST" }),
        ])
        syncResults.forEach((result, index) => {
          if (result.status === "rejected") {
            console.warn(index === 0 ? "TR-069 sync after provisioning failed" : "OLT ONT sync after provisioning failed", result.reason)
          }
        })
      }

      toast.success("Fiber provisioning saved successfully")
      setAssignHardwareOpen(false)
      fetchCustomerData()
    } catch (e: any) {
      toast.error(e?.message)
    } finally {
      setHwProvisionLoading(false)
    }
  }

  const handleOutboundCall = async (phoneNumber?: string | null) => {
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
      if (message && !/yeastar|yeaster|asterisk|voip|configured|enabled/i.test(message)) {
        toast.error(message)
      }
    }
  }

  const fetchVoipStatus = useCallback(async () => {
    const voipStatus = await apiRequest<any>("/voip/status", { suppressToast: true }).catch(() => null)
    const statusData = voipStatus?.data || voipStatus
    setVoipEnabled(Boolean(
      voipStatus?.enabled === true ||
      voipStatus?.connected === true ||
      statusData?.enabled === true ||
      statusData?.configured === true ||
      statusData?.connected === true
    ))
  }, [])

  useEffect(() => {
    fetchVoipStatus()
  }, [fetchVoipStatus])
  const [stockLoading, setStockLoading] = useState(false)

  const fetchAvailableStock = async () => {
    setStockLoading(true)
    try {
      const params = new URLSearchParams()
      if (hardwareSearch) params.set("search", hardwareSearch)
      if (!hardwareSearch && customer?.branchId) params.set("branchId", customer.branchId.toString())
      const queryString = params.toString()
      const data = await apiRequest<any>(`/inventory${queryString ? `?${queryString}` : ""}`)
      const rows = Array.isArray(data) ? data : (data?.data || [])
      const assignableStatuses = new Set(["IN_STOCK", "ASSIGNED_TO_BRANCH", "ASSIGNED_TO_USER", "ASSIGNED_TO_ROLE", "RETURNED"])
      setAvailableStock(rows.filter((item: any) => assignableStatuses.has(item.status) && !item.customerId && (item.availableQty ?? 1) > 0))
    } catch (e) {
      console.error(e)
    } finally {
      setStockLoading(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      if (assignHardwareOpen) fetchAvailableStock()
    }, 300)
    return () => clearTimeout(timer)
  }, [assignHardwareOpen, hardwareSearch, customer?.branchId])

  const handleAssignHardware = async () => {
    if (!selectedHardwareId) return;
    setActionLoading(true)
    try {
      await apiRequest(`/inventory/${selectedHardwareId}/assign`, {
        method: "POST",
        body: JSON.stringify({ customerId: customer?.id })
      })
      toast.success("Hardware assigned successfully")
      setAssignHardwareOpen(false)
      setSelectedHardwareId(null)
      fetchCustomerData()
    } catch (error: any) {
      toast.error(error.message)
    } finally {
      setActionLoading(false)
    }
  }

  const params = useParams()
  const router = useRouter()
  const customerId = customerIdProp || (params.id as string)

  const fetchCustomerNotes = useCallback(async () => {
    if (!customerId) return
    setNotesLoading(true)
    try {
      const res = await apiRequest<any>(`/customer/${customerId}/notes`, { suppressToast: true })
      setCustomerNotes(Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []))
    } catch {
      setCustomerNotes([])
    } finally {
      setNotesLoading(false)
    }
  }, [customerId])

  useEffect(() => {
    fetchCustomerNotes()
  }, [fetchCustomerNotes])

  const handleSaveCustomerNote = async () => {
    if (!noteContent.trim() || !customerId) return
    try {
      setSavingNote(true)
      if (editingNoteId) {
        await apiRequest(`/customer/${customerId}/notes/${editingNoteId}`, {
          method: "PUT",
          body: JSON.stringify({
            title: noteTitle.trim() || null,
            content: noteContent.trim(),
            color: noteColor,
            isPinned: notePinned,
          }),
        })
        toast.success("Sticky note updated")
      } else {
        await apiRequest(`/customer/${customerId}/notes`, {
          method: "POST",
          body: JSON.stringify({
            title: noteTitle.trim() || null,
            content: noteContent.trim(),
            color: noteColor,
            isPinned: notePinned,
          }),
        })
        toast.success("Sticky note added")
      }
      setNoteTitle("")
      setNoteContent("")
      setNoteColor("yellow")
      setNotePinned(false)
      setEditingNoteId(null)
      await fetchCustomerNotes()
    } catch (err: any) {
      toast.error(err?.message || "Failed to save sticky note")
    } finally {
      setSavingNote(false)
    }
  }

  const handleToggleCustomerNotePin = async (note: any) => {
    try {
      await apiRequest(`/customer/${customerId}/notes/${note.id}`, {
        method: "PUT",
        body: JSON.stringify({ isPinned: !note.isPinned }),
      })
      await fetchCustomerNotes()
    } catch (err: any) {
      toast.error(err?.message || "Failed to update pin")
    }
  }

  const handleDeleteCustomerNote = async (noteId: number) => {
    try {
      await apiRequest(`/customer/${customerId}/notes/${noteId}`, { method: "DELETE" })
      toast.success("Sticky note removed")
      if (editingNoteId === noteId) {
        setEditingNoteId(null)
        setNoteTitle("")
        setNoteContent("")
        setNoteColor("yellow")
        setNotePinned(false)
      }
      await fetchCustomerNotes()
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete sticky note")
    }
  }

  const [networkSettings, setNetworkSettings] = useState({
    dnd: false,
    autoRenew: true,
    dontSuspend: false,
    excludeMACBind: false,
    bindMAC: true,
    bindIP: true,
    bindNASPORT: false,
  })

  const fetchCustomerData = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await apiRequest<Customer>(`/customer/${customerId}`)
      if (data) {
        setCustomer(data)
        if (data.connectionUsers.length > 0) {
          setSelectedConnectionUser(data.connectionUsers[0].id.toString())
        }
        const currentMac = data.devices?.[0]?.macAddress || ""
        setNewMacAddress(currentMac)
      } else {
        setError("Customer not found")
        toast.error("Customer not found")
      }
    } catch (error: any) {
      console.error("Error fetching customer:", error)
      setError(error.message || "Failed to fetch customer data")
      toast.error("Failed to load customer data")
    } finally {
      setLoading(false)
    }
  }

  const syncAcsDevice = async () => {
    const serial = customer?.primaryDeviceSerial || customer?.devices?.find((device) => device.deviceType === "ONT")?.serialNumber
    if (!serial) return toast.error("No linked TR-069 device was found for this customer")
    setAcsSyncing(true)
    try {
      const response = await apiRequest<{ success: boolean; message?: string }>(`/tr069-devices/${encodeURIComponent(serial)}/sync`, { method: "POST" })
      toast.success(response.message || "ACS device details synchronized")
      await fetchCustomerData()
    } catch (error: any) {
      toast.error(error.message || "Failed to synchronize ACS device")
    } finally {
      setAcsSyncing(false)
    }
  }

  const handleRebootAcsDevice = async () => {
    const serial = rebootDevice?.serialNumber
    if (!serial) return
    setRebootingSerial(serial)
    try {
      await apiRequest(`/services/genieacs/devices/${encodeURIComponent(serial)}/reboot`, { method: "POST" })
      toast.success("Reboot command sent to the device")
    } catch (error: any) {
      toast.error(error.message || "Failed to reboot device")
    } finally {
      setRebootingSerial(null)
      setRebootDevice(null)
    }
  }

  useEffect(() => {
    if (customerId) fetchCustomerData()
  }, [customerId])

  // ========== Fetch Radius Auth Logs ==========
  const fetchRadiusAuthLogs = useCallback(async () => {
    if (!customerId) return
    setRadiusAuthLoading(true)
    try {
      const data = await apiRequest<{ success: boolean; data: any[]; message?: string }>(`/customer/${customerId}/radius/auth-logs`)
      if (data?.success && data.data) {
        setRadiusAuthLogs(data.data)
      } else {
        setRadiusAuthLogs([])
      }
    } catch (error) {
      console.error("Error fetching radius auth logs:", error)
      setRadiusAuthLogs([])
    } finally {
      setRadiusAuthLoading(false)
    }
  }, [customerId])

  const bindRadiusMac = useCallback(async (username: string, macAddress: string, bind = true) => {
    const normalizedMac = String(macAddress || "").trim().toUpperCase().replace(/-/g, ":")
    if (!username || (bind && !/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(normalizedMac))) {
      toast.error("A valid username and MAC address are required")
      return
    }

    const bindingKey = `${username}:${bind ? "bind" : "unbind"}`
    setBindingRadiusMac(bindingKey)
    try {
      const response = await apiRequest<{ success: boolean; message?: string }>(`/customer/${customerId}/radius/bind-mac`, {
        method: "PUT",
        body: JSON.stringify({ username, macAddress: normalizedMac, bind })
      })
      toast.success(response?.message || `MAC bound to ${username}`)
      await Promise.all([fetchRadiusAuthLogs(), fetchCustomerData()])
    } catch (error: any) {
      toast.error(error?.message || `Failed to ${bind ? "bind" : "unbind"} MAC in RADIUS`)
    } finally {
      setBindingRadiusMac(null)
    }
  }, [customerId, fetchRadiusAuthLogs])

  // ========== Fetch Radius Active Sessions ==========
  const fetchActiveSessions = useCallback(async () => {
    if (!customer?.connectionUsers || customer.connectionUsers.length === 0) return
    setActiveSessionsLoading(true)
    try {
      const allSessions: any[] = []
      for (const u of customer.connectionUsers) {
        try {
          const res = await apiRequest<any>(`/customer/sessions/${u.username}`, { suppressToast: true })
          if (res && res.online === true) {
            allSessions.push({
              username: u.username,
              acctsessionid: res.session_id,
              framedipaddress: res.framed_ip,
              nasipaddress: res.nas_ip,
              acctstarttime: res.started_at,
              data_in: res.data_in,
              data_out: res.data_out
            })
          }
        } catch (err: any) {
          // If no active session found (404), skip it silently
          console.log(`No active session for ${u.username}:`, err.message)
        }
      }
      setActiveSessions(allSessions)
    } catch (error) {
      console.error("Error fetching customer active sessions:", error)
      setActiveSessions([])
    } finally {
      setActiveSessionsLoading(false)
    }
  }, [customer?.connectionUsers])

  const handleDisconnectSessionId = async (sessionId: string) => {
    try {
      setActionLoading(true)
      const response = await apiRequest<{ success: boolean; message: string }>(`/customer/disconnect/session/${sessionId}`, {
        method: 'POST'
      })
      if (response.success) {
        toast.success(response.message || "Session disconnected successfully")
        fetchActiveSessions()
        fetchRadiusAuthLogs()
      } else {
        toast.error("Failed to disconnect session")
      }
    } catch (error: any) {
      console.error("Error disconnecting session:", error)
      const detail = error?.detail || error?.error || error?.message || "Failed to disconnect session"
      toast.error(detail)
    } finally {
      setActionLoading(false)
    }
  }

  const handleDisconnectAllSessions = async (username: string) => {
    try {
      setActionLoading(true)
      const response = await apiRequest<{ success: boolean; message: string }>(`/customer/disconnect/${username}/all`, {
        method: 'POST'
      })
      if (response.success) {
        toast.success(response.message || "All sessions disconnected successfully")
        fetchActiveSessions()
        fetchRadiusAuthLogs()
      } else {
        toast.error("Failed to disconnect sessions")
      }
    } catch (error: any) {
      console.error("Error disconnecting sessions:", error)
      toast.error(error.message || "Failed to disconnect sessions")
    } finally {
      setActionLoading(false)
    }
  }

  const handleChangePortalPassword = async () => {
    const isEditing = !!customer?.portalUser;
    if (!isEditing && (!newPortalPassword.trim() || newPortalPassword.length < 4)) {
      toast.error("Password must be at least 4 characters");
      return;
    }
    if (newPortalPassword.trim() && newPortalPassword.length < 4) {
      toast.error("Password must be at least 4 characters");
      return;
    }
    if (!newPortalEmail.trim()) {
      toast.error("Please enter a portal username or email address");
      return;
    }
    if (usernameStatuses.portal?.checking) {
      toast.error("Checking portal username availability, please wait");
      return;
    }
    if (usernameStatuses.portal?.available === false) {
      toast.error(usernameStatuses.portal.message || "Username already exists");
      return;
    }
    setPortalPasswordSubmitting(true);
    try {
      await apiRequest(`/customer/${customerId}/portal-password`, {
        method: "PUT",
        body: JSON.stringify({
          email: newPortalEmail.trim(),
          newPassword: newPortalPassword.trim() || undefined
        })
      });
      toast.success(isEditing ? "Portal credentials updated successfully" : "Portal account created successfully");
      setPortalPasswordOpen(false);
      setNewPortalPassword("");
      fetchCustomerData();
    } catch (error: any) {
      toast.error(error.message || "Failed to update portal account");
    } finally {
      setPortalPasswordSubmitting(false);
    }
  };

  const openRadiusPasswordDialog = (connectionUser: { id: number; username: string }) => {
    setRadiusPasswordUser({ id: connectionUser.id, username: connectionUser.username })
    setNewRadiusPassword("")
    setRadiusPasswordOpen(true)
  }

  const handleChangeRadiusPassword = async () => {
    if (!radiusPasswordUser) return
    if (!newRadiusPassword.trim() || newRadiusPassword.length < 4) {
      toast.error("Password must be at least 4 characters")
      return
    }
    setRadiusPasswordSubmitting(true)
    try {
      const response = await apiRequest<any>(`/customer/${customerId}/connection-users/${radiusPasswordUser.id}/password`, {
        method: "PUT",
        body: JSON.stringify({ newPassword: newRadiusPassword })
      })
      toast.success(response?.data?.radiusUpdated === false
        ? "Local password updated. Radius update failed or is unavailable."
        : "Radius / PPPoE password updated successfully")
      setRadiusPasswordOpen(false)
      setRadiusPasswordUser(null)
      setNewRadiusPassword("")
      fetchCustomerData()
    } catch (error: any) {
      toast.error(error.message || "Failed to update Radius password")
    } finally {
      setRadiusPasswordSubmitting(false)
    }
  }

  const handleForceNettvPassword = async () => {
    const username = nettvDetails?.subscriber?.username || getLinkedNettvUsername(customer);
    if (!username) {
      toast.error("Subscriber username not found.");
      return;
    }
    if (!nettvPasswordForm.password || nettvPasswordForm.password !== nettvPasswordForm.conf_password) {
      toast.error("Password and confirmation must match");
      return;
    }
    setNettvPasswordSaving(true);
    try {
      const resellerId = nettvDetails?.subscriber?.reseller?.id || nettvDetails?.subscriber?.reseller_id || 5;
      await apiRequest(`/services/nettv/subscribers/${encodeURIComponent(username)}/pwd`, {
        method: "PATCH",
        body: JSON.stringify({
          password: nettvPasswordForm.password,
          conf_password: nettvPasswordForm.conf_password,
          reseller_id: resellerId
        })
      });
      toast.success("NetTV password updated successfully!");
      setNettvPasswordOpen(false);
      setNettvPasswordForm({ password: "", conf_password: "" });
    } catch (error: any) {
      toast.error(error.message || "Failed to update NetTV password");
    } finally {
      setNettvPasswordSaving(false);
    }
  }

  useEffect(() => {
    if (!customerId) return
    if (activeTab === "overview") {
      fetchActiveSessions()
    } else if (activeTab === "radius") {
      fetchRadiusAuthLogs()
      fetchActiveSessions()
    }
  }, [activeTab, customerId, fetchRadiusAuthLogs, fetchActiveSessions])

  useEffect(() => {
    const fetchPackages = async () => {
      try {
        const data = await apiRequest<PackageOption[]>(`/package-price?active=true&customerId=${customer?.id}`)
        if (data) {
          setPackages(data)
          if (data.length > 0 && customer) {
            const current = data.find(pkg => String(pkg.id) === String(customer.subscribedPkgId))
            const rawUpgradePlanIds = (current as any)?.packagePlanDetails?.upgradePlanIds
            const upgradePlanIds: number[] = Array.isArray(rawUpgradePlanIds)
              ? rawUpgradePlanIds.map(Number).filter((id: number) => id > 0 && id !== current?.planId)
              : []
            const upgradedCandidates = customer.isRechargeable && upgradePlanIds.length > 0
              ? data.filter(pkg => upgradePlanIds.includes(Number(pkg.planId)))
              : []
            const durNorm = String(current?.packageDuration || "").trim().toLowerCase()
            const renewTarget = upgradedCandidates.length > 0
              ? (upgradedCandidates.find(pkg => String(pkg.packageDuration || "").trim().toLowerCase() === durNorm) || upgradedCandidates[0])
              : current
            setSelectedPackage(current ? String(current.id) : "")
            setSelectedPlanName(current?.packagePlanDetails?.planName || "")
            setRenewPlanId(renewTarget ? String(renewTarget.planId) : "")
            setRenewPackageId(renewTarget ? String(renewTarget.id) : "")
          }
        }
      } catch (error) {
        console.error("Error fetching packages:", error)
      }
    }
    if (customer) fetchPackages()
  }, [customer?.id, customer?.subscribedPkgId, customer?.branchId, customer?.subBranchId])

  useEffect(() => {
    if (!renewPackageOpen) return
    if (!canChangePackage && packages.length > 0 && customer) {
      const current = packages.find(pkg => String(pkg.id) === String(customer.subscribedPkgId))
      const rawUpgradePlanIds = (current as any)?.packagePlanDetails?.upgradePlanIds
      const upgradePlanIds: number[] = Array.isArray(rawUpgradePlanIds)
        ? rawUpgradePlanIds.map(Number).filter((id: number) => id > 0 && id !== current?.planId)
        : []
      const upgradedCandidates = customer.isRechargeable && upgradePlanIds.length > 0
        ? packages.filter(pkg => upgradePlanIds.includes(Number(pkg.planId)))
        : []
      const durNorm = String(current?.packageDuration || "").trim().toLowerCase()
      const renewTarget = upgradedCandidates.length > 0
        ? (upgradedCandidates.find(pkg => String(pkg.packageDuration || "").trim().toLowerCase() === durNorm) || upgradedCandidates[0])
        : current
      if (renewTarget) {
        setRenewPlanId(String(renewTarget.planId))
        setRenewPackageId(String(renewTarget.id))
      }
    }
    Promise.all([
      apiRequest<any[]>("/billing/fiscal-years"),
      apiRequest<any[]>("/billing/payment-methods?enabled=true")
    ]).then(([years, methods]) => {
      setRenewFiscalYearId(String((years || []).find(year => year.isActive)?.id || ""))
      setRenewPaymentMethods(methods || [])
      setRenewPaymentMethodId(String((methods || []).find(method => method.isDefault)?.id || methods?.[0]?.id || ""))
      setRenewDiscountType("flat")
      setRenewDiscountValue("")
      setRenewDiscountReason("")
    }).catch(() => toast.error("Failed to load billing options"))
  }, [renewPackageOpen])

  useEffect(() => {
    if (!customer?.customerUniqueId || enabledIspServices === null) return
    if (!enabledIspServices.has("TSHUL") || !canReadServices) {
      setTshulDetails(null)
      setTshulMessage(!enabledIspServices.has("TSHUL") ? "TSHUL service is not enabled." : "Insufficient permission to view TSHUL details.")
      setLoadingTshul(false)
      return
    }
    const fetchTshul = async () => {
      setLoadingTshul(true)
      try {
        const res = await apiRequest(`/services/tshul/customers/${customer.customerUniqueId}`, { suppressToast: true })
        if (res.configured === false) {
          setTshulDetails(null)
          setTshulMessage(res.message || "TSHUL service is not configured.")
        } else if (res.success) {
          setTshulDetails(res.data)
          setTshulMessage("")
        }
      } catch (error: any) {
        setTshulDetails(null)
        setTshulMessage(error.message || "TSHUL service is not configured.")
      } finally {
        setLoadingTshul(false)
      }
    }
    fetchTshul()
  }, [customer?.customerUniqueId, enabledIspServices, canReadServices])

  useEffect(() => {
    if (!customer || enabledIspServices === null) return
    if (!enabledIspServices.has("NETTV") || !canReadServices) {
      setNettvDetails(null)
      setNettvMessage(!enabledIspServices.has("NETTV") ? "NetTV service is not enabled." : "Insufficient permission to view NetTV details.")
      setLoadingNettv(false)
      return
    }
    const linkedUsername = getLinkedNettvUsername(customer)
    const nettvIsProvisioned = Boolean(customer.subscribedApps?.some((app) => {
      const serviceCode = String(app.service?.code || "").toUpperCase()
      const serviceName = String(app.service?.name || "").toUpperCase()
      return serviceCode === "NETTV" || serviceName.includes("NETTV")
    }))

    if (!nettvIsProvisioned) {
      setNettvDetails(null)
      setNettvMessage("NetTV is not provisioned for this customer.")
      setLoadingNettv(false)
      return
    }
    if (!linkedUsername) {
      setNettvDetails(null)
      setNettvMessage("NetTV is marked provisioned but no subscriber username is linked. Reprovision NetTV to link it.")
      setLoadingNettv(false)
      return
    }

    const fetchNettv = async () => {
      setLoadingNettv(true)
      try {
        const res = await apiRequest(`/services/nettv/subscribers/${encodeURIComponent(linkedUsername)}`, { suppressToast: true })
        if (res.configured === false) {
          setNettvDetails(null)
          setNettvMessage(res.message || "NetTV service is not configured.")
        } else if (res.success) {
          setNettvDetails(res.data)
          setNettvMessage("")
          const ordersResponse = await ServicesAPI.getNetTVOrders(1, 100, linkedUsername).catch(() => null)
          setNettvOrders(unwrapCustomerNettvList(ordersResponse?.data))
        }
      } catch (error: any) {
        setNettvDetails(null)
        setNettvMessage(error.message || "NetTV service is not configured.")
      } finally {
        setLoadingNettv(false)
      }
    }
    fetchNettv()
  }, [customer, enabledIspServices, canReadServices])

  const toggleSetting = (setting: keyof typeof networkSettings) => {
    setNetworkSettings((prev) => ({ ...prev, [setting]: !prev[setting] }))
    toast.success(`${setting} has been ${!networkSettings[setting] ? "enabled" : "disabled"}.`)
  }

  const handleSyncNettv = async () => {
    if (!customer?.id) return
    setSyncingNettv(true)
    try {
      const res = await apiRequest(`/customer/${customer.id}/sync/nettv`, { method: "POST" })
      if (res.success) {
        toast.success("NetTV subscriber details synchronized successfully!")
        const linkedUsername = String(res.data?.username || getLinkedNettvUsername(customer)).trim()
        if (linkedUsername) {
          const fetchRes = await apiRequest(`/services/nettv/subscribers/${encodeURIComponent(linkedUsername)}`)
          if (fetchRes.success) {
            setNettvDetails(fetchRes.data)
            setNettvMessage("")
            const ordersResponse = await ServicesAPI.getNetTVOrders(1, 100, linkedUsername).catch(() => null)
            setNettvOrders(unwrapCustomerNettvList(ordersResponse?.data))
          }
        }
      } else {
        toast.error(res.message || "Failed to sync NetTV details.")
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to sync NetTV details.")
    } finally {
      setSyncingNettv(false)
    }
  }

  const handleChangeUsername = async () => {
    if (!newUsername.trim() || !selectedConnectionUser) {
      toast.error("Please fill all required fields")
      return
    }
    if (usernameStatuses.changeUsername?.checking) {
      toast.error("Checking username availability, please wait")
      return
    }
    if (usernameStatuses.changeUsername?.available === false) {
      toast.error(usernameStatuses.changeUsername.message || "Username already exists")
      return
    }

    try {
      setActionLoading(true)
      const response = await apiRequest(`/customer/${customerId}/username`, {
        method: 'PUT',
        body: JSON.stringify({
          connectionUserId: parseInt(selectedConnectionUser),
          newUsername: newUsername.trim()
        })
      })

      toast.success(response.message || "Username changed successfully")

      const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
      if (updatedCustomer) {
        setCustomer(updatedCustomer)
      }

      setChangeUsernameOpen(false)
      setNewUsername("")
    } catch (error: any) {
      console.error("Error changing username:", error)
      toast.error(error.message || "Failed to change username")
    } finally {
      setActionLoading(false)
    }
  }

  const handleChangePackage = async () => {
    if (!selectedPackage) {
      toast.error("Please select a package")
      return
    }

    try {
      setActionLoading(true)
      const response = await apiRequest(`/customer/${customerId}/package`, {
        method: 'PUT',
        body: JSON.stringify({
          newPackageId: parseInt(selectedPackage)
        })
      })

      toast.success(response.message || "Package changed successfully")

      const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
      if (updatedCustomer) {
        setCustomer(updatedCustomer)
      }

      setChangePackageOpen(false)
    } catch (error: any) {
      console.error("Error changing package:", error)
      toast.error(error.message || "Failed to change package")
    } finally {
      setActionLoading(false)
    }
  }

  const handleResetMac = async () => {
    if (!newMacAddress.trim()) {
      toast.error("Please enter a MAC address")
      return
    }

    const normalizedMac = formatColonMacAddress(newMacAddress)
    if (normalizedMac === "N/A" || !/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(normalizedMac)) {
      toast.error("Invalid MAC address. Use D0:5F:AF:AD:78:0B, D0-5F-AF-AD-78-0B, or d05f.afad.780b")
      return
    }

    try {
      setActionLoading(true)
      const response = await apiRequest(`/customer/${customerId}/mac`, {
        method: 'PUT',
        body: JSON.stringify({
          newMacAddress: normalizedMac
        })
      })

      toast.success(response.message || "MAC address reset successfully")

      const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
      if (updatedCustomer) {
        setCustomer(updatedCustomer)
        setNewMacAddress(updatedCustomer.devices?.[0]?.macAddress || "")
      }

      setResetMacOpen(false)
    } catch (error: any) {
      console.error("Error resetting MAC:", error)
      toast.error(error.message || "Failed to reset MAC address")
    } finally {
      setActionLoading(false)
    }
  }

  const handleRenewPackage = async () => {
    const pkg = packages.find(item => String(item.id) === renewPackageId && String(item.planId) === renewPlanId)
    if (!pkg) return toast.error("Select a plan and period")
    if (!renewFiscalYearId) return toast.error("No active fiscal year is available")

    if (!canChangePackage && customer) {
      const current = packages.find(item => String(item.id) === String(customer.subscribedPkgId)) || customer.subscribedPkg
      const currentPlanId = Number((current as any)?.planId || 0)
      const rawUpgradePlanIds = (current as any)?.packagePlanDetails?.upgradePlanIds
      const allowedUpgradeIds: number[] = customer.isRechargeable && Array.isArray(rawUpgradePlanIds)
        ? rawUpgradePlanIds.map(Number).filter((id: number) => id > 0)
        : []
      if (currentPlanId > 0 && Number(pkg.planId) !== currentPlanId && !allowedUpgradeIds.includes(Number(pkg.planId))) {
        return toast.error("Your role does not have permission to change internet plans during renewal.")
      }
    }

    const baseAmount = customer?.isFree ? 0 : customer?.isRechargeable
      ? (pkg.renewAmountWithTax ?? pkg.price)
      : (pkg.initialTotalWithTax ?? pkg.price)

    const parsedDiscount = parseFloat(renewDiscountValue)
    let discountAmount = 0
    if (!customer?.isFree && !isNaN(parsedDiscount) && parsedDiscount > 0) {
      if (renewDiscountType === "percentage") {
        discountAmount = Math.round((baseAmount * Math.min(100, parsedDiscount)) / 100 * 100) / 100
      } else {
        discountAmount = Math.min(baseAmount, Math.round(parsedDiscount * 100) / 100)
      }
    }

    if (!customer?.isFree && discountAmount > 0 && baseAmount > 0) {
      const effectivePct = Math.round((discountAmount / baseAmount) * 10000) / 100
      if (effectivePct > maxAllowedDiscountPct) {
        return toast.error(
          maxAllowedDiscountPct <= 0
            ? "Your role does not have permission to apply discounts."
            : `Discount of ${effectivePct}% exceeds your allowed limit (${Math.floor(maxAllowedDiscountPct)}%).`
        )
      }
    }

    const finalAmount = Math.max(0, Math.round((baseAmount - discountAmount) * 100) / 100)
    const isZeroCharge = Boolean(customer?.isFree) || (baseAmount > 0 && finalAmount === 0)
    const isBranchInvoiceRequired = (() => {
      const nodes = [
        (customer as any)?.subBranch,
        (customer as any)?.subBranch?.parent,
        (customer as any)?.subBranch?.parent?.parent,
        (customer as any)?.branch,
        (customer as any)?.branch?.parent,
        (customer as any)?.branch?.parent?.parent,
      ].filter(Boolean)
      if (nodes.length === 0) return false
      return nodes.some((n: any) => n.invoiceNumberRequired !== false || n.receiptRequired === true)
    })()

    if (renewInvoiceType === "cash" && !isZeroCharge && !renewPaymentMethodId) {
      return toast.error("Select a payment method")
    }
    if (renewInvoiceType === "cash" && !isZeroCharge && isBranchInvoiceRequired && !renewReceipt.trim()) {
      return toast.error("Receipt / Invoice number is required for this branch")
    }
    try {
      setRenewLoading(true)

      await apiRequest("/billing/renew", {
        method: 'POST',
        body: JSON.stringify({
          customerId: Number(customerId),
          packageId: pkg.id,
          invoiceType: renewInvoiceType,
          invoiceId: renewInvoiceType === "cash" && !isZeroCharge ? renewReceipt.trim() : "",
          fiscalYearId: Number(renewFiscalYearId),
          paymentMethodId: renewInvoiceType === "cash" && !isZeroCharge ? Number(renewPaymentMethodId) : undefined,
          amount: finalAmount,
          discountType: renewDiscountType,
          discountValue: parsedDiscount > 0 ? parsedDiscount : 0,
          discountReason: renewDiscountReason.trim(),
        }),
        headers: {
          'Content-Type': 'application/json',
        }
      })

      toast.success("Package renewed successfully")

      const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
      if (updatedCustomer) {
        setCustomer(updatedCustomer)
      }

      setRenewPackageOpen(false)
      setRenewReceipt("")
      setRenewDiscountValue("")
      setRenewDiscountReason("")
      setRenewDiscountType("flat")
    } catch (error: any) {
      console.error("Error renewing package:", error)
      toast.error(error.message || "Failed to renew package")
    } finally {
      setRenewLoading(false)
    }
  }

  const openReprovisionRadiusDialog = () => {
    if (customer) {
      setReprovisionPkgId(customer.subscribedPkgId ? customer.subscribedPkgId.toString() : "")
      setReprovisionUsername(customer.connectionUsers?.[0]?.username || "")
      setReprovisionPassword(customer.connectionUsers?.[0]?.password || "")
      setReprovisionRadiusOpen(true)
    }
  }

  const openIdentityDialog = () => {
    if (!customer) return
    setIdentityIdNumber(customer.idNumber || "")
    setIdentityPanNumber(customer.panNo || "")
    setIdentityOpen(true)
  }

  const handleIdentitySave = async () => {
    if (!identityIdNumber.trim()) {
      toast.error("ID number is required")
      return
    }
    if (identityPanNumber.trim() && !/^\d{9}$/.test(identityPanNumber.trim())) {
      toast.error("PAN number must contain exactly 9 digits")
      return
    }
    try {
      setIdentitySaving(true)
      await apiRequest(`/customer/${customerId}`, {
        method: "PUT",
        body: JSON.stringify({
          idNumber: identityIdNumber.trim(),
          panNumber: identityPanNumber.trim(),
        }),
        headers: { "Content-Type": "application/json" },
      })
      toast.success("Customer ID and PAN updated")
      setIdentityOpen(false)
      await fetchCustomerData()
    } catch (error: any) {
      toast.error(error.message || "Failed to update customer identity")
    } finally {
      setIdentitySaving(false)
    }
  }

  const openEditCustomerDialog = async () => {
    if (!customer) return
    const orgId = String(
      (customer as any).subBranch?.parent?.id ||
      (customer as any).subBranch?.parentId ||
      (customer as any).branch?.parent?.id ||
      (customer as any).branch?.parentId ||
      customer.branchId ||
      ""
    )
    const subId = String(
      customer.subBranchId ||
      ((customer as any).branch?.parentId ? customer.branchId : "") ||
      ""
    )
    setEditCustomerForm({
      firstName: customer.firstName || "",
      middleName: customer.middleName || "",
      lastName: customer.lastName || "",
      email: customer.email || "",
      phoneNumber: customer.phoneNumber || "",
      secondaryPhone: customer.secondaryPhone || "",
      address: customer.fullAddress || customer.address || "",
      street: customer.street || "",
      city: (customer as any).city || "",
      district: customer.district || "",
      state: customer.state || "",
      zipCode: (customer as any).zipCode || "",
      idNumber: customer.idNumber || "",
      panNumber: customer.panNo || "",
      branchId: orgId,
      subBranchId: subId,
    })
    setEditCustomerOpen(true)
    if (profileBranchesList.length === 0) {
      try {
        const res = await apiRequest<any>("/branch", { suppressToast: true })
        const list = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : [])
        setProfileBranchesList(list)
      } catch {
        toast.error("Failed to load organizations and branches")
      }
    }
  }

  const handleEditCustomerSave = async () => {
    if (!customer) return
    if (editCustomerForm.panNumber.trim() && !/^\d{9}$/.test(editCustomerForm.panNumber.trim())) {
      toast.error("PAN number must contain exactly 9 digits")
      return
    }
    try {
      setEditCustomerSaving(true)
      await apiRequest(`/customer/${customerId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: editCustomerForm.firstName.trim(),
          middleName: editCustomerForm.middleName.trim(),
          lastName: editCustomerForm.lastName.trim(),
          email: editCustomerForm.email.trim(),
          phoneNumber: editCustomerForm.phoneNumber.trim(),
          secondaryPhone: editCustomerForm.secondaryPhone.trim(),
          address: editCustomerForm.address.trim() || undefined,
          street: editCustomerForm.street.trim(),
          city: editCustomerForm.city.trim(),
          district: editCustomerForm.district.trim(),
          state: editCustomerForm.state.trim(),
          zipCode: editCustomerForm.zipCode.trim(),
          idNumber: editCustomerForm.idNumber.trim() || undefined,
          panNumber: editCustomerForm.panNumber.trim(),
          branchId: editCustomerForm.branchId ? Number(editCustomerForm.branchId) : null,
          subBranchId: editCustomerForm.subBranchId ? Number(editCustomerForm.subBranchId) : null,
        }),
      })
      toast.success("Customer details updated successfully")
      setEditCustomerOpen(false)
      await fetchCustomerData()
    } catch (error: any) {
      toast.error(error?.message || "Failed to update customer details")
    } finally {
      setEditCustomerSaving(false)
    }
  }

  const handleDocumentUpload = async () => {
    if (!documentFile) {
      toast.error("Select a document to upload")
      return
    }
    const isCustom = documentType === "custom"
    const resolvedTag = isCustom ? customDocumentTag.trim() : documentType
    if (!resolvedTag) {
      toast.error("Please enter a document tag name")
      return
    }
    const standardFields = new Set(["idProof", "addressProof", "photo"])
    const fieldName = standardFields.has(documentType) ? documentType : "otherDocuments"
    const tagLabels: Record<string, string> = {
      idProof: "ID Proof",
      addressProof: "Address Proof",
      photo: "Customer Photo",
    }
    try {
      setDocumentUploading(true)
      const formData = new FormData()
      formData.append(fieldName, documentFile)
      formData.append("documentTag", tagLabels[documentType] || resolvedTag)
      formData.append("documentType", documentType)
      if (replaceDocumentId) {
        formData.append("replaceDocumentId", String(replaceDocumentId))
      }
      await apiRequest(`/customer/${customerId}/documents`, { method: "POST", body: formData })
      toast.success(replaceDocumentId ? "Document re-uploaded successfully" : "Document uploaded successfully")
      setDocumentUploadOpen(false)
      setDocumentFile(null)
      setReplaceDocumentId(null)
      setCustomDocumentTag("")
      await fetchCustomerData()
    } catch (error: any) {
      toast.error(error.message || "Failed to upload document")
    } finally {
      setDocumentUploading(false)
    }
  }

  const isAdminOrGlobalDocVerifier = useMemo(() => {
    const rawRole = typeof user?.role === "string" ? user.role : (user?.role?.name || "")
    const clean = String(rawRole || "").trim().toLowerCase()
    return [
      "administrator",
      "admin",
      "super admin",
      "superadmin",
      "super_admin",
      "isp_admin",
      "isp admin",
      "system admin",
      "system administrator",
      "global admin",
      "global_admin",
      "global support",
      "global_support",
      "global manager",
    ].includes(clean) || clean.startsWith("global ") || clean.startsWith("global_")
  }, [user])

  const handleVerifyDocument = async (docId: number, status: "APPROVED" | "REJECTED", reason?: string) => {
    try {
      setVerifyingDocId(docId)
      await apiRequest(`/customer/${customerId}/documents/${docId}/verify`, {
        method: "PATCH",
        body: JSON.stringify({ status, rejectionReason: reason }),
      })
      toast.success(`Document ${status === "APPROVED" ? "approved" : "rejected"}`)
      setRejectDialogDoc(null)
      setRejectReason("")
      await fetchCustomerData()
    } catch (error: any) {
      toast.error(error?.message || "Failed to update verification status")
    } finally {
      setVerifyingDocId(null)
    }
  }

  const handleReprovisionRadiusSubmit = async () => {
    if (!reprovisionPkgId || !reprovisionUsername.trim() || !reprovisionPassword) {
      toast.error("Package, username, and password are required")
      return
    }
    if (usernameStatuses.reprovision?.checking) {
      toast.error("Checking username availability, please wait")
      return
    }
    if (usernameStatuses.reprovision?.available === false) {
      toast.error(usernameStatuses.reprovision.message || "Username already exists")
      return
    }
    try {
      setServiceActionLoading("radius")
      const response = await apiRequest<{ success: boolean; message: string }>(`/customer/${customerId}/reprovision/radius`, {
        method: "POST",
        body: JSON.stringify({
          subscribedPkgId: Number(reprovisionPkgId),
          username: reprovisionUsername.trim(),
          password: reprovisionPassword
        })
      })
      if (response.success) {
        toast.success(response.message || "Radius reprovisioned successfully")
        setReprovisionRadiusOpen(false)
        fetchCustomerData()
      } else {
        toast.error("Radius reprovisioning failed")
      }
    } catch (error: any) {
      console.error("Error reprovisioning Radius:", error)
      toast.error(error.message || "Radius reprovisioning failed")
    } finally {
      setServiceActionLoading(null)
    }
  }

  const handleReprovisionNettv = async (nettvData: any) => {
    try {
      setServiceActionLoading("nettv")
      const response = await apiRequest<{ success: boolean; message: string }>(`/customer/${customerId}/reprovision/nettv`, {
        method: 'POST',
        body: JSON.stringify({ nettvData }),
        headers: { "Content-Type": "application/json" },
      })
      if (response.success) {
        toast.success(response.message || "NetTV reprovisioned successfully")
        await fetchCustomerData()
        setNettvProvisionUsername(buildNettvCredential(nettvData?.username || getLinkedNettvUsername(customer) || customer.connectionUsers?.[0]?.username || customer.customerUniqueId))
        setNettvDeviceOrderOpen(true)
      } else {
        toast.error("NetTV reprovisioning failed")
      }
    } catch (error: any) {
      console.error("Error reprovisioning NetTV:", error)
      toast.error(error.message || "NetTV reprovisioning failed")
    } finally {
      setServiceActionLoading(null)
    }
  }

  const handleReprovisionAccount = async () => {
    try {
      setServiceActionLoading("account")
      const response = await apiRequest<{ success: boolean; message?: string; error?: string; services?: Array<{ service: string; success: boolean; message?: string }> }>(`/customer/${customerId}/reprovision/account`, {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
      })
      if (response.success) {
        toast.success(response.message || "Account reprovisioned successfully")
        setProvisionServicesOpen(false)
        await Promise.all([
          fetchCustomerData(),
          fetchAccountingProfile(Number(customerId)),
        ])
      } else {
        const svcErr = response.services?.find((s) => !s.success)?.message
        toast.error(response.error || svcErr || response.message || "Account reprovisioning failed")
      }
    } catch (error: any) {
      console.error("Error reprovisioning Account:", error)
      toast.error(error.message || "Account reprovisioning failed")
    } finally {
      setServiceActionLoading(null)
    }
  }

  const handleDisconnectSession = async () => {
    const connectionUser = customer?.connectionUsers?.[0]
    if (!connectionUser) {
      toast.error("No connection user found for this customer")
      return
    }

    try {
      setServiceActionLoading("disconnect")
      const response = await apiRequest<{ success: boolean; message: string }>(`/customer/disconnect/${connectionUser.username}`, {
        method: 'POST'
      })
      if (response.success) {
        toast.success(response.message || "Radius session disconnected successfully")
        fetchActiveSessions()
        fetchRadiusAuthLogs()
      } else {
        toast.error("Disconnection failed")
      }
    } catch (error: any) {
      console.error("Error disconnecting session:", error)
      toast.error(error.message || "Failed to disconnect session")
    } finally {
      setServiceActionLoading(null)
    }
  }

  const handleDeleteCustomer = async () => {
    setDeleteCustomerOpen(true)
  }

  const confirmDeleteCustomer = async () => {
    try {
      setActionLoading(true)
      await apiRequest(`/customer/${customerId}`, {
        method: 'DELETE',
      })

      toast.success("Customer deleted successfully")

      router.push('/customers')
    } catch (error: any) {
      console.error("Error deleting customer:", error)
      toast.error(error.message || "Failed to delete customer")
    } finally {
      setActionLoading(false)
    }
  }



  useEffect(() => {
    if (!(deleteDeviceOpen || returnHardwareOpen)) return
    if (staffReceivers.length > 0) return
    setStaffReceiversLoading(true)
    apiRequest<any>("/users", { suppressToast: true })
      .then((data) => {
        const raw = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : [])
        const filtered = raw
          .filter((u: any) => {
            if (u?.customerId !== null && u?.customerId !== undefined) return false
            const roleName = String(typeof u?.role === "string" ? u.role : u?.role?.name || "").trim().toLowerCase()
            return roleName !== "customer"
          })
          .map((u: any) => ({
            id: Number(u.id),
            name: u.name || u.email || `User #${u.id}`,
            email: u.email || null,
            roleName: typeof u?.role === "string" ? u.role : (u?.role?.name || null)
          }))
        setStaffReceivers(filtered)
      })
      .catch(() => { })
      .finally(() => setStaffReceiversLoading(false))
  }, [deleteDeviceOpen, returnHardwareOpen, staffReceivers.length])

  const confirmReturnHardware = async () => {
    if (!returnHardwareItem) return
    if (!deviceReceivedByUserId) {
      toast.error("Please select the staff user who physically received this device.")
      return
    }
    const removalKey = String(returnHardwareItem.serialNumber || returnHardwareItem.id)
    try {
      setActionLoading(true)
      setRemovingDeviceKey(removalKey)
      toast.loading("Please wait while the device is removed from the OLT, customer and TR-069...", { id: "device-removal" })
      const isOnt = String(returnHardwareItem.type || returnHardwareItem.deviceType || '').toUpperCase() === 'ONT';
      if (isOnt) {
        const assignedDevice = customer?.devices?.find((device: any) =>
          (returnHardwareItem.serialNumber && device.serialNumber === returnHardwareItem.serialNumber) ||
          (returnHardwareItem.macAddress && device.macAddress === returnHardwareItem.macAddress)
        )
        await deleteOntFromOlt(assignedDevice?.ponSerial || assignedDevice?.serialNumber || returnHardwareItem.serialNumber);
      }
      await apiRequest(`/inventory/${returnHardwareItem.id}/return`, {
        method: "PUT",
        body: JSON.stringify({
          status: deviceReturnFaulty ? "FAULTY" : "ASSIGNED_TO_USER",
          receivedByUserId: Number(deviceReceivedByUserId),
          note: deviceReturnNote.trim() || `Returned from customer ${customer?.customerUniqueId || customerId}`,
        }),
      })
      toast.success("Hardware returned and assigned to receiver's custody", { id: "device-removal" })
      setReturnHardwareItem(null)
      setReturnHardwareOpen(false)
      setDeviceReceivedByUserId("")
      setDeviceReturnNote("")
      setDeviceReturnFaulty(false)
      fetchCustomerData()
    } catch (error: any) {
      toast.error(error.message || "Failed to return hardware", { id: "device-removal" })
    } finally {
      setActionLoading(false)
      setRemovingDeviceKey(null)
    }
  }

  const getMatchingInventoryItem = (device: any) => {
    if (!customer?.inventoryItems) return null
    return customer.inventoryItems.find((item: any) =>
      (device.inventoryItemId && Number(item.id) === Number(device.inventoryItemId)) ||
      (device.serialNumber && item.serialNumber === device.serialNumber) ||
      (device.macAddress && item.macAddress === device.macAddress)
    ) || null
  }

  const hasInventoryItem = (device: any) => {
    return !!getMatchingInventoryItem(device)
  }

  const handleReturnOrDeleteDevice = (device: any) => {
    setDeviceReceivedByUserId("")
    setDeviceReturnNote("")
    setDeviceReturnFaulty(false)
    const matchingItem = getMatchingInventoryItem(device)
    if (matchingItem && !device.accountingBatchId) {
      setReturnHardwareItem(matchingItem)
      setReturnHardwareOpen(true)
    } else {
      setDeletingDevice(device)
      setDeleteDeviceOpen(true)
    }
  }

  const confirmDeleteDevice = async () => {
    if (!deletingDevice || !customer) return
    if (!deviceReceivedByUserId) {
      toast.error("Please select the staff user who physically received this device.")
      return
    }
    const targetDevice = deletingDevice
    const removalKey = String(targetDevice.serialNumber || targetDevice.id)
    try {
      setActionLoading(true)
      setRemovingDeviceKey(removalKey)
      toast.loading("Please wait while the device is removed from the OLT, customer, TR-069 and returned to inventory custody...", { id: "device-removal" })
      const qs = new URLSearchParams({ receivedByUserId: String(deviceReceivedByUserId) })
      if (deviceReturnNote.trim()) qs.set("note", deviceReturnNote.trim())
      const res: any = await apiRequest(`/customer/${customer.id}/devices/${targetDevice.id}?${qs.toString()}`, {
        method: "DELETE",
        body: JSON.stringify({
          receivedByUserId: Number(deviceReceivedByUserId),
          note: deviceReturnNote.trim() || undefined,
        }),
      })
      toast.success(res?.message || "Device returned to staff custody and unlocked from customer", { id: "device-removal" })
      setDeletingDevice(null)
      setDeviceReceivedByUserId("")
      setDeviceReturnNote("")
      fetchCustomerData()
    } catch (error: any) {
      toast.error(error.message || "Failed to return/remove device", { id: "device-removal" })
    } finally {
      setActionLoading(false)
      setRemovingDeviceKey(null)
      setDeleteDeviceOpen(false)
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'NPR', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(price)
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const isImageDocument = (doc: Customer["documents"][number]) => {
    return /^image\//i.test(doc.mimeType || "") || /\.(png|jpe?g|webp|gif)$/i.test(doc.fileName || "")
  }

  const isPdfDocument = (doc: Customer["documents"][number]) => {
    return String(doc.mimeType || "").toLowerCase() === "application/pdf" || /\.pdf$/i.test(doc.fileName || "")
  }

  const getDocumentPreviewUrl = (doc: Customer["documents"][number]) => {
    if (doc.previewUrl) return buildApiAssetUrl(doc.previewUrl)
    if (doc.filePath) return buildApiAssetUrl(`/${doc.filePath.replace(/\\/g, "/")}`)
    return ""
  }

  const getDocumentDownloadUrl = (doc: Customer["documents"][number], inline = false) => {
    const path = doc.downloadUrl || (customer ? `/customer/${customer.id}/documents/${doc.id}/download` : "")
    if (!path) return getDocumentPreviewUrl(doc)
    if (/^https?:\/\//i.test(path)) return inline ? `${path}${path.includes("?") ? "&" : "?"}inline=1` : path
    const baseUrl = getDynamicBaseUrl().replace(/\/+$/, "")
    const cleanPath = path.startsWith("/") ? path : `/${path}`
    return `${baseUrl}${cleanPath}${inline ? `${cleanPath.includes("?") ? "&" : "?"}inline=1` : ""}`
  }

  const getCustomerFullName = () => {
    if (!customer) return ""
    return `${customer.firstName} ${customer.middleName ? customer.middleName + ' ' : ''}${customer.lastName}`
  }

  const getCustomerInitials = () => {
    if (!customer) return "CU"
    const parts = [customer.firstName, customer.middleName, customer.lastName]
      .filter((name): name is string => Boolean(name && name.trim()))
      .flatMap((name) => name.trim().split(/\s+/))

    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
    return "CU"
  }

  const getCustomerProfilePictureUrl = () => {
    const rawPicture = customer?.profilePicture || customer?.portalUser?.profilePicture
    return rawPicture ? buildApiAssetUrl(rawPicture) : ""
  }

  const getStatusBadge = (status: string) => {
    const statusLower = status.toLowerCase()
    switch (statusLower) {
      case "active":
        return <Badge className="bg-gradient-to-r from-green-500 to-emerald-600 text-white border-0">ACTIVE</Badge>
      case "suspended":
        return <Badge className="bg-gradient-to-r from-amber-500 to-orange-600 text-white border-0">SUSPENDED</Badge>
      case "inactive":
        return <Badge className="bg-gradient-to-r from-red-500 to-rose-600 text-white border-0">INACTIVE</Badge>
      default:
        return <Badge className="bg-gradient-to-r from-gray-500 to-gray-600 text-white border-0">{status.toUpperCase()}</Badge>
    }
  }

  const getConnectionType = () => customer?.serviceDetails?.[0]?.connectionType ?? "N/A"
  const getProvisioningStatus = () => {
    const serviceStatus = customer?.serviceDetails?.[0]?.status
    if (serviceStatus) return serviceStatus
    if (String(customer?.status || '').toLowerCase() === 'active') return 'active'
    return "N/A"
  }
  const getMacAddress = () => formatColonMacAddress(customer?.devices?.[0]?.macAddress)
  const getDeviceModel = () => customer?.devices?.[0]?.model ?? "N/A"
  const getVlanId = () => customer?.serviceDetails?.[0]?.vlanId ?? "N/A"
  const getVlanPriority = () => customer?.serviceDetails?.[0]?.vlanPriority ?? "N/A"
  const formatConnectionType = (type: string) => type?.toUpperCase() ?? "N/A"

  const getServiceMessage = (app: any): string => {
    const data = app.serviceData
    if (!data) return "No data"
    if (data.message) return data.message
    if (data.Message) return data.Message
    if (data.Data?.Message) return data.Data.Message
    if (data.Error) return data.Error
    if (data.success === false && data.error) return data.error
    if (typeof data === 'object') {
      if (data.data?.radcheck?.username) return `User ${data.data.radcheck.username} created`
      if (data.subscriber?.id) return `Subscriber ID: ${data.subscriber.id}`
    }
    return "Success"
  }

  const getSubscribedApp = (codes: string[]) => {
    const normalizedCodes = codes.map((code) => code.toUpperCase())
    return customer?.subscribedApps?.find((app: any) => {
      const serviceCode = String(app.service?.code || "").toUpperCase()
      const serviceName = String(app.service?.name || "").toUpperCase()
      return normalizedCodes.some((code) => serviceCode.includes(code) || serviceName.includes(code))
    })
  }

  const isAppProvisioned = (app: any) => {
    if (!app) return false
    const status = String(app.status || app.serviceData?.status || app.serviceData?.Status || "").toLowerCase()
    return status === "active" || status === "success" || status === "provisioned" || app.serviceData?.success === true
  }

  const isNettvProvisioned = isAppProvisioned(getSubscribedApp(["NETTV", "NET TV"]));

  const provisionedServices = [
    {
      label: "Radius / PPPoE",
      icon: Key,
      provisioned: Boolean(customer?.connectionUsers?.some((user) => user.isActive)),
      status: customer?.connectionUsers?.some((user) => user.isActive) ? "Provisioned" : "Not provisioned",
      detail: customer?.connectionUsers?.map((user) => user.username).filter(Boolean).join(", ") || "No active Radius login",
    },
    {
      label: "NetTV",
      icon: Tv,
      app: getSubscribedApp(["NETTV", "NET TV"]),
      provisioned: isAppProvisioned(getSubscribedApp(["NETTV", "NET TV"])),
      status: isAppProvisioned(getSubscribedApp(["NETTV", "NET TV"])) ? "Provisioned" : "Not provisioned",
      detail: getSubscribedApp(["NETTV", "NET TV"]) ? getServiceMessage(getSubscribedApp(["NETTV", "NET TV"])) : "No NetTV subscription",
    },
    {
      label: "Account",
      icon: CreditCard,
      app: getSubscribedApp(["TSHUL", "NEPURIX", "BILLING"]),
      provisioned: isAppProvisioned(getSubscribedApp(["TSHUL", "NEPURIX", "BILLING"])),
      status: isAppProvisioned(getSubscribedApp(["TSHUL", "NEPURIX", "BILLING"])) ? "Provisioned" : "Not provisioned",
      detail: getSubscribedApp(["TSHUL", "NEPURIX", "BILLING"]) ? getServiceMessage(getSubscribedApp(["TSHUL", "NEPURIX", "BILLING"])) : "No account subscription",
    },
  ]

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading customer data...</p>
        </div>
      </div>
    )
  }

  if (error || !customer) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="flex flex-col items-center gap-2">
          <AlertCircle className="h-8 w-8 text-destructive" />
          <p className="text-sm text-muted-foreground">{error || "Customer not found"}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const saved = typeof window !== "undefined" ? sessionStorage.getItem("customers_return_url") : null
              if (saved) router.push(saved)
              else if (typeof window !== "undefined" && window.history.length > 1) router.back()
              else router.push("/customers/all")
            }}
            className="mt-2"
          >
            Back to Customers
          </Button>
        </div>
      </div>
    )
  }

  const markProvisioningComplete = async () => {
    setProvisioningStatusSaving(true)
    try {
      const response = await apiRequest<{ success: boolean; message?: string }>(`/customer/${customerId}/provisioning-status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "active" })
      })
      toast.success(response.message || "Customer provisioning marked complete")
      await fetchCustomerData()
    } catch (error: any) {
      toast.error(error.message || "Failed to update provisioning status")
    } finally {
      setProvisioningStatusSaving(false)
    }
  }

  if (isFieldStaff) {
    const ontDevices = (customer.devices || []).filter(device => device.deviceType === "ONT" && device.serialNumber)
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div><h1 className="text-xl font-bold">Customer WAN Configuration</h1><p className="text-sm text-muted-foreground">{customer.customerUniqueId}</p></div>
          <Button type="button" variant="outline" onClick={() => router.back()}>Back</Button>
        </div>
        {ontDevices.length === 0 ? (
          <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">No ACS-linked ONT is available for this customer.</div>
        ) : ontDevices.map(device => (
          <TR069DeviceWanConnections key={device.id || device.serialNumber} deviceId={device.serialNumber} />
        ))}
      </div>
    )
  }

  const activeOrders = customer.orders.filter(order => !(order.isCancelled || !order.isActive || String(order.paymentId || "").toUpperCase() === "CANCELLED"))
  const invoiceAmount = activeOrders.reduce((sum, order) => sum + order.totalAmount, 0)
  const totalPaid = activeOrders.filter(order => order.isPaid).reduce((sum, order) => sum + order.totalAmount, 0)
  const dueAmount = invoiceAmount - totalPaid
  const latestOrder = activeOrders.length > 0
    ? [...activeOrders].sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime())[0]
    : null
  const isTaxDetailLine = (name?: string | null) => {
    const cleaned = String(name || "").trim().toLowerCase()
    return cleaned === "taxes & vat" || cleaned === "tax & vat" || cleaned === "vat" || cleaned === "tax" || cleaned === "taxes" || /^taxes\s*&\s*vat/i.test(cleaned)
  }
  const isCancelAuditLine = (item: any) => {
    return String(item?.referenceId || "").trim().toUpperCase() === "CANCELLED" || /^cancelled:/i.test(String(item?.itemName || "").trim())
  }
  const latestOrderNonTaxItems = (latestOrder?.items || []).filter((item) => !isTaxDetailLine(item.itemName) && !isCancelAuditLine(item))
  const latestConfiguredRefs = new Set((latestOrder?.packageItems || []).filter(i => i.referenceId).map(i => String(i.referenceId).trim().toUpperCase()))
  const isLatestOrderLegacySummary =
    latestOrderNonTaxItems.length === 1 &&
    Boolean(latestOrder?.packageItems?.length) &&
    !(latestOrderNonTaxItems[0].referenceId && latestConfiguredRefs.has(String(latestOrderNonTaxItems[0].referenceId).trim().toUpperCase())) &&
    (
      (latestOrder?.packagePrice?.referenceId && String(latestOrderNonTaxItems[0].referenceId || "").trim().toUpperCase() === String(latestOrder.packagePrice.referenceId).trim().toUpperCase()) ||
      (latestOrder?.packagePrice?.packageName && String(latestOrderNonTaxItems[0].itemName || "").trim().toLowerCase() === String(latestOrder.packagePrice.packageName).trim().toLowerCase())
    )
  const nonRecurringRefs = new Set(
    customer.isRechargeable
      ? (latestOrder?.packageItems || [])
        .filter((i: any) => i?.isRenewal === false && i?.referenceId)
        .map((i: any) => String(i.referenceId).trim().toUpperCase())
      : []
  )
  const nonRecurringNames = new Set(
    customer.isRechargeable
      ? (latestOrder?.packageItems || [])
        .filter((i: any) => i?.isRenewal === false && i?.name)
        .map((i: any) => String(i.name).trim().toLowerCase().replace(/\s*\([^)]*\)\s*$/, "").trim())
      : []
  )
  const isNonRecurringChargeRow = (item: { itemName?: string | null; name?: string | null; referenceId?: string | null }) => {
    if (!customer.isRechargeable) return false
    const refKey = item.referenceId ? String(item.referenceId).trim().toUpperCase() : ""
    const rawName = String(item.itemName ?? item.name ?? "").trim().toLowerCase()
    const baseName = rawName.replace(/\s*\([^)]*\)\s*$/, "").trim()
    return (
      (refKey && nonRecurringRefs.has(refKey)) ||
      (baseName && nonRecurringNames.has(baseName))
    )
  }
  const filteredBillingOrderItems = customer.isRechargeable
    ? latestOrderNonTaxItems.filter((item) => !isNonRecurringChargeRow(item))
    : latestOrderNonTaxItems
  const filteredPackageItems = customer.isRechargeable
    ? (latestOrder?.packageItems || []).filter((item: any) => item?.isRenewal !== false)
    : (latestOrder?.packageItems || [])
  const billingPackageItems = filteredBillingOrderItems.length > 0 && !isLatestOrderLegacySummary
    ? filteredBillingOrderItems.map((item) => ({
      name: item.itemName,
      referenceId: item.referenceId || "N/A",
      amount: Number(item.itemPrice || 0),
    }))
    : filteredPackageItems.length
      ? filteredPackageItems.map((item) => ({
        name: item.name || "Package item",
        referenceId: item.referenceId || "N/A",
        amount: Number(latestOrder?.totalAmount || 0) === 0 ? 0 : Number(item.amount || 0),
      }))
      : []
  const latestSubscription = customer.customerSubscriptions.length > 0 ? customer.customerSubscriptions[0] : null

  const getDaysUntilExpiry = () => {
    if (!latestSubscription) return 0
    const expiryDate = new Date(latestSubscription.planEnd)
    const today = new Date()
    const diffTime = expiryDate.getTime() - today.getTime()
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  }
  const daysUntilExpiry = getDaysUntilExpiry()

  const serviceDetail = customer.serviceDetails?.[0]
  const olt = serviceDetail?.olt
  const splitter = serviceDetail?.splitter
  const vlanDetails = serviceDetail?.vlanDetails || []
  const usernames = customer.connectionUsers.map(u => u.username)
  const customerProfileData = customer as Customer & {
    address?: string
    city?: string
    zipCode?: string
  }

  return (
    <div className="space-y-6">
      {/* Dialogs */}
      <NetTVDialog
        open={nettvProvisionOpen}
        onOpenChange={setNettvProvisionOpen}
        onConfirm={handleReprovisionNettv}
        defaultFname={customer.firstName || ""}
        defaultLname={customer.lastName || ""}
        defaultEmail={customer.email || ""}
        defaultUsername={getLinkedNettvUsername(customer) || buildNettvCredential(customer.connectionUsers?.[0]?.username || customer.customerUniqueId)}
        defaultPassword={buildNettvCredential(customer.connectionUsers?.[0]?.password)}
        defaultAddress={customer.street || customerProfileData.address || ""}
        defaultCity={customerProfileData.city || customer.district || ""}
        defaultDistrict={customer.district || customerProfileData.city || ""}
        defaultProvince={customer.state || ""}
        defaultZip={customerProfileData.zipCode || ""}
        defaultPhone={customer.phoneNumber || ""}
        defaultMobile={customer.secondaryPhone && !/^no secondary$/i.test(customer.secondaryPhone.trim()) ? customer.secondaryPhone : (customer.phoneNumber || "")}
        defaultLat={String((customer as any).lead?.metadata?.latitude ?? (customer as any).lead?.latitude ?? (customer as any).lead?.lat ?? (customer as any).lead?.location?.latitude ?? (customer as any).latitude ?? (customer as any).lat ?? "")}
        defaultLng={String((customer as any).lead?.metadata?.longitude ?? (customer as any).lead?.longitude ?? (customer as any).lead?.lon ?? (customer as any).lead?.lng ?? (customer as any).lead?.location?.longitude ?? (customer as any).longitude ?? (customer as any).lon ?? (customer as any).lng ?? "")}
      />
      <NetTVDeviceOrderDialog
        open={nettvDeviceOrderOpen}
        onOpenChange={setNettvDeviceOrderOpen}
        username={nettvProvisionUsername}
        customerId={customer.id}
        linkedOnly
        onComplete={async details => {
          setNettvDetails(details)
          setNettvMessage("")
          await fetchCustomerData()
        }}
      />

      <Dialog open={provisionServicesOpen} onOpenChange={setProvisionServicesOpen}>
        <DialogContent className="w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Activate / Provision Services</DialogTitle>
            <DialogDescription>
              Resume a failed customer activation or provision any missing service.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-3">
            <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
              <div><div className="font-medium">RADIUS Authentication</div><div className="text-sm text-muted-foreground">Create or repair the PPPoE login.</div></div>
              <Button type="button" onClick={() => { setProvisionServicesOpen(false); openReprovisionRadiusDialog() }}>Configure</Button>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
              <div><div className="font-medium">NETTV IPTV</div><div className="text-sm text-muted-foreground">Create or repair the NETTV subscriber.</div></div>
              <Button type="button" onClick={() => { setProvisionServicesOpen(false); setNettvProvisionOpen(true) }}>Configure</Button>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
              <div><div className="font-medium">{accountingProvision.name} Billing</div><div className="text-sm text-muted-foreground">Requires an ID number{accountingProvision.requiresPan ? " and valid 9-digit PAN" : ""}.</div></div>
              <Button type="button" disabled={serviceActionLoading === "account"} onClick={() => {
                if (!customer.idNumber || (accountingProvision.requiresPan && !/^\d{9}$/.test(customer.panNo || ""))) {
                  toast.error(`Update the customer ID${accountingProvision.requiresPan ? " and 9-digit PAN" : ""} before provisioning Account Billing.`)
                  setProvisionServicesOpen(false)
                  openIdentityDialog()
                  return
                }
                handleReprovisionAccount()
              }}>
                {serviceActionLoading === "account" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Provision
              </Button>
            </div>
          </div>
          <DialogFooter><Button type="button" variant="outline" onClick={() => setProvisionServicesOpen(false)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={identityOpen} onOpenChange={setIdentityOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Update Customer ID and PAN</DialogTitle>
            <DialogDescription>Identity is required for customer activation; PAN is required for Account Billing.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="space-y-2"><Label htmlFor="profile-id-number">ID Number / Passport *</Label><Input id="profile-id-number" value={identityIdNumber} onChange={(e) => setIdentityIdNumber(e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="profile-pan-number">PAN Number</Label><Input id="profile-pan-number" inputMode="numeric" maxLength={9} value={identityPanNumber} onChange={(e) => setIdentityPanNumber(e.target.value.replace(/\D/g, ""))} placeholder="9-digit PAN" /></div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIdentityOpen(false)}>Cancel</Button>
            <Button type="button" onClick={handleIdentitySave} disabled={identitySaving}>{identitySaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editCustomerOpen} onOpenChange={setEditCustomerOpen}>
        <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Customer Details</DialogTitle>
            <DialogDescription>Update customer contact details, address, identity, and organization/branch assignment.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-3">
            <div className="space-y-1.5">
              <Label>Organization</Label>
              <Select
                value={editCustomerForm.branchId || "none"}
                onValueChange={(value) =>
                  setEditCustomerForm((prev) => ({
                    ...prev,
                    branchId: value === "none" ? "" : value,
                    subBranchId: "",
                  }))
                }
              >
                <SelectTrigger><SelectValue placeholder="Select organization" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {profileBranchesList
                    .filter((b) => !b.parentId)
                    .map((org) => (
                      <SelectItem key={String(org.id)} value={String(org.id)}>
                        {org.name}{org.code ? ` (${org.code})` : ""}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Branch / Sub-branch</Label>
              <Select
                value={editCustomerForm.subBranchId || "none"}
                onValueChange={(value) =>
                  setEditCustomerForm((prev) => ({
                    ...prev,
                    subBranchId: value === "none" ? "" : value,
                  }))
                }
              >
                <SelectTrigger><SelectValue placeholder="Select branch (optional)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None / Direct under Organization</SelectItem>
                  {profileBranchesList
                    .filter((b) => Boolean(b.parentId) && (!editCustomerForm.branchId || String(b.parentId) === editCustomerForm.branchId))
                    .map((br) => (
                      <SelectItem key={String(br.id)} value={String(br.id)}>
                        {br.name}{br.code ? ` (${br.code})` : ""}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>First Name</Label>
              <Input value={editCustomerForm.firstName} onChange={(e) => setEditCustomerForm((p) => ({ ...p, firstName: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Middle Name</Label>
              <Input value={editCustomerForm.middleName} onChange={(e) => setEditCustomerForm((p) => ({ ...p, middleName: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Last Name</Label>
              <Input value={editCustomerForm.lastName} onChange={(e) => setEditCustomerForm((p) => ({ ...p, lastName: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input value={editCustomerForm.email} onChange={(e) => setEditCustomerForm((p) => ({ ...p, email: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Phone Number</Label>
              <Input value={editCustomerForm.phoneNumber} onChange={(e) => setEditCustomerForm((p) => ({ ...p, phoneNumber: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Secondary Phone</Label>
              <Input value={editCustomerForm.secondaryPhone} onChange={(e) => setEditCustomerForm((p) => ({ ...p, secondaryPhone: e.target.value }))} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Full Address</Label>
              <Input value={editCustomerForm.address} onChange={(e) => setEditCustomerForm((p) => ({ ...p, address: e.target.value }))} placeholder="House no, Tole, Street, City" />
            </div>
            <div className="space-y-1.5">
              <Label>Street / Tole</Label>
              <Input value={editCustomerForm.street} onChange={(e) => setEditCustomerForm((p) => ({ ...p, street: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>City / Municipality</Label>
              <Input value={editCustomerForm.city} onChange={(e) => setEditCustomerForm((p) => ({ ...p, city: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>District</Label>
              <Input value={editCustomerForm.district} onChange={(e) => setEditCustomerForm((p) => ({ ...p, district: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>State / Province</Label>
              <Input value={editCustomerForm.state} onChange={(e) => setEditCustomerForm((p) => ({ ...p, state: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>ID Number</Label>
              <Input value={editCustomerForm.idNumber} onChange={(e) => setEditCustomerForm((p) => ({ ...p, idNumber: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>PAN Number</Label>
              <Input inputMode="numeric" maxLength={9} value={editCustomerForm.panNumber} onChange={(e) => setEditCustomerForm((p) => ({ ...p, panNumber: e.target.value.replace(/\D/g, "") }))} placeholder="9-digit PAN" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditCustomerOpen(false)}>Cancel</Button>
            <Button type="button" onClick={handleEditCustomerSave} disabled={editCustomerSaving}>
              {editCustomerSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={documentUploadOpen} onOpenChange={(open) => { setDocumentUploadOpen(open); if (!open) { setReplaceDocumentId(null); setDocumentFile(null) } }}>
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{replaceDocumentId ? "Re-upload Customer Document" : "Upload Customer Document"}</DialogTitle>
            <DialogDescription>Tag and upload an image, PDF, Word document, or other supported customer record.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="space-y-2">
              <Label>Document Tag / Type</Label>
              <Select value={documentType} onValueChange={setDocumentType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Citizenship">Citizenship</SelectItem>
                  <SelectItem value="NID">NID (National ID)</SelectItem>
                  <SelectItem value="Voter Card">Voter Card</SelectItem>
                  <SelectItem value="Passport">Passport</SelectItem>
                  <SelectItem value="PAN Card">PAN Card</SelectItem>
                  <SelectItem value="Driving License">Driving License</SelectItem>
                  <SelectItem value="idProof">ID Proof</SelectItem>
                  <SelectItem value="addressProof">Address Proof</SelectItem>
                  <SelectItem value="photo">Customer Photo</SelectItem>
                  <SelectItem value="custom">Custom Tag...</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {documentType === "custom" && (
              <div className="space-y-2">
                <Label htmlFor="custom-doc-tag">Custom Tag Name *</Label>
                <Input
                  id="custom-doc-tag"
                  placeholder="e.g. House Rent Agreement, Company Reg..."
                  value={customDocumentTag}
                  onChange={(e) => setCustomDocumentTag(e.target.value)}
                />
              </div>
            )}
            <div className="space-y-2"><Label htmlFor="customer-document">File *</Label><Input id="customer-document" type="file" accept=".jpg,.jpeg,.png,.pdf,.doc,.docx" onChange={(e) => setDocumentFile(e.target.files?.[0] || null)} /></div>
          </div>
          <DialogFooter><Button type="button" variant="outline" onClick={() => setDocumentUploadOpen(false)}>Cancel</Button><Button type="button" onClick={handleDocumentUpload} disabled={documentUploading}>{documentUploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{replaceDocumentId ? "Re-upload" : "Upload"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!rejectDialogDoc} onOpenChange={(open) => { if (!open) { setRejectDialogDoc(null); setRejectReason("") } }}>
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Reject Document</DialogTitle>
            <DialogDescription>Provide a reason so staff/customer knows what to re-upload for "{rejectDialogDoc?.documentTag || rejectDialogDoc?.documentType}".</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="doc-reject-reason">Rejection Reason *</Label>
            <Input
              id="doc-reject-reason"
              placeholder="e.g. Image blurry, back side missing..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRejectDialogDoc(null)}>Cancel</Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!rejectReason.trim() || verifyingDocId === rejectDialogDoc?.id}
              onClick={() => rejectDialogDoc && handleVerifyDocument(rejectDialogDoc.id, "REJECTED", rejectReason.trim())}
            >
              {verifyingDocId === rejectDialogDoc?.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Reject Document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={reprovisionRadiusOpen} onOpenChange={setReprovisionRadiusOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Reprovision Radius User</DialogTitle>
            <DialogDescription>Choose a package, username, and password to provision to the Radius server.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="reprovisionPackage">Subscribed Package *</Label>
              <Select value={reprovisionPkgId} onValueChange={setReprovisionPkgId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select package" />
                </SelectTrigger>
                <SelectContent>
                  {packages.map((pkg) => (
                    <SelectItem key={pkg.id} value={pkg.id.toString()}>
                      {pkg.packageName} - {formatPrice(pkg.price)}/{pkg.packageDuration}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="reprovisionUsername">Radius Username *</Label>
              <Input
                id="reprovisionUsername"
                value={reprovisionUsername}
                onFocus={(e) =>
                  checkUsernameAvailability("reprovision", e.target.value, {
                    type: "radius",
                    excludeCustomerId: customerId,
                    emptyMessage: "Enter username to check availability",
                    immediate: true,
                  })
                }
                onChange={(e) => {
                  const val = e.target.value
                  setReprovisionUsername(val)
                  checkUsernameAvailability("reprovision", val, {
                    type: "radius",
                    excludeCustomerId: customerId,
                    emptyMessage: "Enter username to check availability",
                  })
                }}
                placeholder="Username"
              />
              {usernameStatuses.reprovision?.message && (
                <span className={`block text-xs mt-1 ${getUsernameStatusClassName(usernameStatuses.reprovision)}`}>
                  {usernameStatuses.reprovision.message}
                </span>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="reprovisionPassword">Radius Password *</Label>
              <Input
                id="reprovisionPassword"
                type="text"
                value={reprovisionPassword}
                onChange={(e) => setReprovisionPassword(e.target.value)}
                placeholder="Password"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => setReprovisionRadiusOpen(false)}>Cancel</Button>
            <Button
              type="button"
              onClick={handleReprovisionRadiusSubmit}
              disabled={
                serviceActionLoading === "radius" ||
                usernameStatuses.reprovision?.checking ||
                usernameStatuses.reprovision?.available === false
              }
            >
              {serviceActionLoading === "radius" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Reprovision & Push
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={changeUsernameOpen}
        onOpenChange={(open) => {
          setChangeUsernameOpen(open)
          if (!open) clearUsernameStatus("changeUsername")
        }}
      >
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Change Radius Username</DialogTitle>
            <DialogDescription>Update the connection username in both this system and Radius.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="connection-user">Connection User</Label>
              <Select
                value={selectedConnectionUser}
                onValueChange={(val) => {
                  setSelectedConnectionUser(val)
                  if (newUsername.trim()) {
                    checkUsernameAvailability("changeUsername", newUsername, {
                      type: "radius",
                      excludeCustomerId: customerId,
                      excludeConnectionUserId: val,
                      immediate: true,
                    })
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select connection user" />
                </SelectTrigger>
                <SelectContent>
                  {customer.connectionUsers.map((user) => (
                    <SelectItem key={user.id} value={user.id.toString()}>{user.username}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-username">New Username</Label>
              <Input
                id="new-username"
                value={newUsername}
                onFocus={(e) =>
                  checkUsernameAvailability("changeUsername", e.target.value, {
                    type: "radius",
                    excludeCustomerId: customerId,
                    excludeConnectionUserId: selectedConnectionUser,
                    emptyMessage: "Enter username to check availability",
                    immediate: true,
                  })
                }
                onChange={(e) => {
                  const val = e.target.value
                  setNewUsername(val)
                  checkUsernameAvailability("changeUsername", val, {
                    type: "radius",
                    excludeCustomerId: customerId,
                    excludeConnectionUserId: selectedConnectionUser,
                    emptyMessage: "Enter username to check availability",
                  })
                }}
                placeholder="Enter new username"
              />
              {usernameStatuses.changeUsername?.message && (
                <span className={`block text-xs mt-1 ${getUsernameStatusClassName(usernameStatuses.changeUsername)}`}>
                  {usernameStatuses.changeUsername.message}
                </span>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChangeUsernameOpen(false)}>Cancel</Button>
            <Button
              onClick={handleChangeUsername}
              disabled={
                actionLoading ||
                usernameStatuses.changeUsername?.checking ||
                usernameStatuses.changeUsername?.available === false
              }
            >
              {actionLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Update Radius Username
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={changePackageOpen} onOpenChange={setChangePackageOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Change Package</DialogTitle>
            <DialogDescription>Select a new package for this customer.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Select Plan</Label>
              <Select value={selectedPlanName} onValueChange={(planName) => {
                setSelectedPlanName(planName)
                setSelectedPackage(String(packages.find(pkg => pkg.packagePlanDetails?.planName === planName)?.id || ""))
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a plan" />
                </SelectTrigger>
                <SelectContent>
                  {packages.filter((pkg, index, rows) => rows.findIndex(item => item.planId === pkg.planId) === index).map(pkg => <SelectItem key={pkg.planId} value={pkg.packagePlanDetails?.planName || String(pkg.planId)}>{String(pkg.packageName || pkg.packagePlanDetails?.planName || "Package").replace(/\s+-\s+(1|3|6|12)\s+Months?$/i, "")}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Select Enabled Duration</Label>
              <Select value={selectedPackage} onValueChange={setSelectedPackage} disabled={!selectedPlanName}>
                <SelectTrigger><SelectValue placeholder="Select duration" /></SelectTrigger>
                <SelectContent>
                  {packages.filter(pkg => pkg.packagePlanDetails?.planName === selectedPlanName).map(pkg => <SelectItem key={pkg.id} value={String(pkg.id)}>{pkg.packageDuration}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {selectedPackage && (
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                <p className="text-sm text-muted-foreground">The customer will be switched to the selected package immediately.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChangePackageOpen(false)}>Cancel</Button>
            <Button onClick={handleChangePackage} disabled={actionLoading}>
              {actionLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Change Package
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={resetMacOpen} onOpenChange={setResetMacOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Reset MAC Address</DialogTitle>
            <DialogDescription>Update the MAC address for this customer's device.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="current-mac">Current MAC Address</Label>
              <Input id="current-mac" value={getMacAddress()} readOnly className="bg-slate-50 dark:bg-slate-800" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-mac">New MAC Address</Label>
              <Input id="new-mac" value={newMacAddress} onChange={(e) => setNewMacAddress(e.target.value)} placeholder="00:1A:2B:3C:4D:5E" />
              <p className="text-xs text-muted-foreground">Format: 00:1A:2B:3C:4D:5E or 00-1A-2B-3C-4D-5E</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetMacOpen(false)}>Cancel</Button>
            <Button onClick={handleResetMac} disabled={actionLoading}>
              {actionLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Reset MAC Address
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={renewPackageOpen} onOpenChange={setRenewPackageOpen}>
        <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Renew {customer?.customerUniqueId}</DialogTitle>
            <DialogDescription>
              Choose a package and period for this customer.
            </DialogDescription>
          </DialogHeader>
          {(() => {
            const current = packages.find(pkg => String(pkg.id) === String(customer?.subscribedPkgId))
            const rawUpgradePlanIds = (current as any)?.packagePlanDetails?.upgradePlanIds
            const upgradePlanIds: number[] = Array.isArray(rawUpgradePlanIds)
              ? rawUpgradePlanIds.map(Number).filter((id: number) => id > 0 && id !== current?.planId)
              : []
            const upgradedPlans = customer?.isRechargeable && upgradePlanIds.length > 0
              ? packages.filter(pkg => upgradePlanIds.includes(Number(pkg.planId)))
              : []
            const upgradedPlanNames = Array.from(new Set(upgradedPlans.map(p => p.packagePlanDetails?.planName || p.packageName).filter(Boolean)))
            if (upgradedPlanNames.length === 0) return null
            return (
              <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200">
                <span className="font-semibold">Plan Upgrade on Next Recharge:</span>{" "}
                {current?.packagePlanDetails?.planName || current?.packageName} → {upgradedPlanNames.join(", ")}
              </div>
            )
          })()}
          <div className="grid gap-4 py-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Package</Label>
              <Select
                value={renewPlanId}
                onValueChange={value => {
                  if (!canChangePackage) return
                  setRenewPlanId(value)
                  setRenewPackageId("")
                }}
                disabled={!canChangePackage}
              >
                <SelectTrigger><SelectValue placeholder="Select package" /></SelectTrigger>
                <SelectContent>
                  {packages
                    .filter(pkg => pkg.isActive !== false && pkg.packagePlanDetails?.isActive !== false && (pkg.packagePlanDetails as any)?.allowRenew !== false)
                    .filter(pkg => canChangePackage || !renewPlanId || String(pkg.planId) === renewPlanId)
                    .filter((pkg, index, list) => list.findIndex(item => item.planId === pkg.planId) === index)
                    .map(pkg => (
                      <SelectItem key={pkg.planId} value={String(pkg.planId)}>{pkg.packagePlanDetails?.planName || pkg.packageName}</SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {!canChangePackage && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  Plan change is disabled for your role.
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Period</Label>
              <Select value={renewPackageId} onValueChange={setRenewPackageId} disabled={!renewPlanId}>
                <SelectTrigger><SelectValue placeholder="Select period" /></SelectTrigger>
                <SelectContent>
                  {packages
                    .filter(pkg => pkg.isActive !== false && pkg.packagePlanDetails?.isActive !== false && (pkg.packagePlanDetails as any)?.allowRenew !== false)
                    .filter(pkg => String(pkg.planId) === renewPlanId)
                    .map(pkg => (
                      <SelectItem key={pkg.id} value={String(pkg.id)}>{pkg.packageDuration || "1 Month"}</SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Invoice Type</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={renewInvoiceType === "cash" ? "default" : "outline"}
                  onClick={() => setRenewInvoiceType("cash")}
                >
                  Cash
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={renewInvoiceType === "credit" ? "default" : "outline"}
                  onClick={() => setRenewInvoiceType("credit")}
                >
                  Credit
                </Button>
              </div>
            </div>
            {renewInvoiceType === "cash" && (() => {
              const pkg = packages.find(item => String(item.id) === renewPackageId)
              const base = customer?.isFree ? 0 : customer?.isRechargeable
                ? (pkg?.renewAmountWithTax ?? pkg?.price ?? 0)
                : (pkg?.initialTotalWithTax ?? pkg?.price ?? 0)
              const parsed = parseFloat(renewDiscountValue)
              let disc = 0
              if (!customer?.isFree && !isNaN(parsed) && parsed > 0) {
                disc = renewDiscountType === "percentage"
                  ? Math.round((base * Math.min(100, parsed)) / 100 * 100) / 100
                  : Math.min(base, Math.round(parsed * 100) / 100)
              }
              const net = Math.max(0, Math.round((base - disc) * 100) / 100)
              const isFullDiscountOrFree = Boolean(customer?.isFree) || (base > 0 && net === 0)

              if (isFullDiscountOrFree) {
                return (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                    100% discount / NPR 0 applied — Invoice / Receipt number is not required.
                  </div>
                )
              }
              return (
                <>
                  <div className="space-y-2">
                    <Label>Payment Mode</Label>
                    <Select value={renewPaymentMethodId} onValueChange={setRenewPaymentMethodId}>
                      <SelectTrigger><SelectValue placeholder="Select payment mode" /></SelectTrigger>
                      <SelectContent>{renewPaymentMethods.map(method => <SelectItem key={method.id} value={String(method.id)}>{method.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="renew-receipt">
                      Receipt / Invoice Number{(() => {
                        const nodes = [
                          (customer as any)?.subBranch,
                          (customer as any)?.subBranch?.parent,
                          (customer as any)?.subBranch?.parent?.parent,
                          (customer as any)?.branch,
                          (customer as any)?.branch?.parent,
                          (customer as any)?.branch?.parent?.parent,
                        ].filter(Boolean)
                        return nodes.some((n: any) => n.invoiceNumberRequired !== false || n.receiptRequired === true) ? " *" : ""
                      })()}
                    </Label>
                    <Input id="renew-receipt" value={renewReceipt} onChange={event => setRenewReceipt(event.target.value)} placeholder="Enter receipt / invoice number" />
                  </div>
                </>
              )
            })()}
            {canEnableDiscount && (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="renew-discount">
                      Discount {maxAllowedDiscountPct > 0 ? `(Up to ${Math.floor(maxAllowedDiscountPct)}%)` : ""}
                    </Label>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant={renewDiscountType === "flat" ? "default" : "outline"}
                        className="h-6 px-2 text-xs"
                        onClick={() => setRenewDiscountType("flat")}
                      >
                        Flat (NPR)
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={renewDiscountType === "percentage" ? "default" : "outline"}
                        className="h-6 px-2 text-xs"
                        onClick={() => setRenewDiscountType("percentage")}
                      >
                        %
                      </Button>
                    </div>
                  </div>
                  <Input
                    id="renew-discount"
                    type="number"
                    min="0"
                    max={renewDiscountType === "percentage" ? String(Math.floor(maxAllowedDiscountPct)) : undefined}
                    step={renewDiscountType === "percentage" ? "0.1" : "1"}
                    value={renewDiscountValue}
                    onChange={event => setRenewDiscountValue(event.target.value)}
                    placeholder={renewDiscountType === "percentage" ? "e.g. 10 (for 10%)" : "e.g. 500"}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="renew-discount-reason">Discount Reason (Optional)</Label>
                  <Input
                    id="renew-discount-reason"
                    value={renewDiscountReason}
                    onChange={event => setRenewDiscountReason(event.target.value)}
                    placeholder="e.g. Special offer / Loyal customer"
                  />
                </div>
              </>
            )}
            <div className="rounded-lg border bg-muted/40 p-3">
              <div className="text-sm text-muted-foreground">Total Price</div>
              {(() => {
                const pkg = packages.find(item => String(item.id) === renewPackageId)
                const base = customer?.isFree ? 0 : customer?.isRechargeable
                  ? (pkg?.renewAmountWithTax ?? pkg?.price ?? 0)
                  : (pkg?.initialTotalWithTax ?? pkg?.price ?? 0)
                const parsed = parseFloat(renewDiscountValue)
                let disc = 0
                if (!customer?.isFree && !isNaN(parsed) && parsed > 0) {
                  if (renewDiscountType === "percentage") {
                    disc = Math.round((base * Math.min(100, parsed)) / 100 * 100) / 100
                  } else {
                    disc = Math.min(base, Math.round(parsed * 100) / 100)
                  }
                }
                const net = Math.max(0, Math.round((base - disc) * 100) / 100)
                return (
                  <div>
                    <div className="text-xl font-semibold text-primary">{formatPrice(net)}</div>
                    {disc > 0 && (
                      <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="line-through">{formatPrice(base)}</span>
                        <span className="text-green-600 dark:text-green-400 font-medium">
                          -{formatPrice(disc)} ({renewDiscountType === "percentage" ? `${parsed}% off` : "Flat discount"})
                        </span>
                      </div>
                    )}
                  </div>
                )
              })()}
            </div>
            <div className="rounded-lg border bg-muted/40 p-3">
              <div className="text-sm text-muted-foreground">Estimated Expiry Date</div>
              <div className="text-lg font-semibold">
                {(() => {
                  const pkg = packages.find(item => String(item.id) === renewPackageId)
                  if (!pkg) return "Select a period"
                  const currentEnd = latestSubscription?.planEnd ? new Date(latestSubscription.planEnd) : new Date()
                  const date = currentEnd > new Date() ? currentEnd : new Date()
                  const duration = String(pkg.packageDuration || "1 month").toLowerCase()
                  const count = Number(duration.match(/\d+/)?.[0] || 1)
                  if (/day/.test(duration)) date.setDate(date.getDate() + count)
                  else if (/year/.test(duration)) date.setFullYear(date.getFullYear() + count)
                  else date.setMonth(date.getMonth() + count)
                  return formatDate(date.toISOString())
                })()}
              </div>
            </div>
          </div>
          <DialogFooter className="flex-wrap gap-2">
            <Button variant="outline" onClick={() => setRenewPackageOpen(false)}>Cancel</Button>
            {nepalPayEnabled && (
              <Button
                type="button"
                variant="outline"
                className="border-red-600/50 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                disabled={!renewPackageId}
                onClick={() => setNepalPayRenewOpen(true)}
              >
                Pay with NEPALPAY QR
              </Button>
            )}
            <Button onClick={handleRenewPackage} disabled={renewLoading || !renewPackageId}>
              {renewLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Renew Package
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <NepalPayQrModal
        open={nepalPayRenewOpen}
        onOpenChange={setNepalPayRenewOpen}
        customerId={customerId}
        packageId={renewPackageId}
        allowManualConfirm
        description={(() => {
          const pkg = packages.find(item => String(item.id) === renewPackageId)
          return pkg ? `${pkg.packagePlanDetails?.planName || pkg.packageName || "Package"} (${pkg.packageDuration || ""})` : undefined
        })()}
        onSuccess={async () => {
          setRenewPackageOpen(false)
          const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
          if (updatedCustomer) setCustomer(updatedCustomer)
        }}
      />

      <Dialog open={Boolean(payOrderTarget)} onOpenChange={(open) => { if (!open) setPayOrderTarget(null) }}>
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pay Invoice #{payOrderTarget?.invoiceId || payOrderTarget?.id}</DialogTitle>
            <DialogDescription>
              Amount due: NPR {Number(payOrderTarget?.totalAmount || 0).toLocaleString()}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Payment Mode</Label>
              <Select value={payOrderMethodId} onValueChange={setPayOrderMethodId}>
                <SelectTrigger><SelectValue placeholder="Select payment mode" /></SelectTrigger>
                <SelectContent>
                  {renewPaymentMethods.map(m => (
                    <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>
                Invoice / Receipt Number{(() => {
                  const nodes = [
                    (customer as any)?.subBranch,
                    (customer as any)?.subBranch?.parent,
                    (customer as any)?.subBranch?.parent?.parent,
                    (customer as any)?.branch,
                    (customer as any)?.branch?.parent,
                    (customer as any)?.branch?.parent?.parent,
                  ].filter(Boolean)
                  const reqInv = nodes.some((n: any) => n.invoiceNumberRequired !== false || n.receiptRequired === true)
                  return reqInv && Number(payOrderTarget?.totalAmount || 0) > 0 ? " *" : " (Optional)"
                })()}
              </Label>
              <Input
                value={payOrderReceipt}
                onChange={(e) => setPayOrderReceipt(e.target.value)}
                placeholder="Enter invoice / receipt number"
              />
            </div>
          </div>
          <DialogFooter className="flex-wrap gap-2">
            <Button variant="outline" onClick={() => setPayOrderTarget(null)}>Cancel</Button>
            {nepalPayEnabled && (
              <Button
                type="button"
                variant="outline"
                className="border-red-600/50 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                disabled={!payOrderTarget}
                onClick={() => setNepalPayOrderOpen(true)}
              >
                Pay with NEPALPAY QR
              </Button>
            )}
            <Button
              disabled={payOrderLoading || !payOrderMethodId}
              onClick={async () => {
                if (!payOrderTarget) return
                const nodes = [
                  (customer as any)?.subBranch,
                  (customer as any)?.subBranch?.parent,
                  (customer as any)?.subBranch?.parent?.parent,
                  (customer as any)?.branch,
                  (customer as any)?.branch?.parent,
                  (customer as any)?.branch?.parent?.parent,
                ].filter(Boolean)
                const reqInv = nodes.some((n: any) => n.invoiceNumberRequired !== false || n.receiptRequired === true)
                if (reqInv && !customer?.isFree && Number(payOrderTarget?.totalAmount || 0) > 0 && !payOrderReceipt.trim()) {
                  toast.error("Invoice / Receipt number is required for this branch")
                  return
                }
                try {
                  setPayOrderLoading(true)
                  await apiRequest(`/billing/pay-order/${payOrderTarget.id}`, {
                    method: "POST",
                    body: JSON.stringify({
                      paymentMethodId: Number(payOrderMethodId),
                      invoiceId: payOrderReceipt.trim() || undefined,
                      fiscalYearId: renewFiscalYearId ? Number(renewFiscalYearId) : undefined,
                      amount: Number(payOrderTarget.totalAmount || 0)
                    })
                  })
                  toast.success("Invoice marked as paid")
                  setPayOrderTarget(null)
                  const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
                  if (updatedCustomer) setCustomer(updatedCustomer)
                } catch (err: any) {
                  toast.error(err?.message || "Failed to pay invoice")
                } finally {
                  setPayOrderLoading(false)
                }
              }}
            >
              {payOrderLoading ? "Processing..." : "Confirm Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <NepalPayQrModal
        open={nepalPayOrderOpen}
        onOpenChange={setNepalPayOrderOpen}
        customerId={customerId}
        orderId={payOrderTarget?.id}
        amount={Number(payOrderTarget?.totalAmount || 0)}
        allowManualConfirm
        description={payOrderTarget ? `Invoice #${payOrderTarget.invoiceId || payOrderTarget.id}` : undefined}
        onSuccess={async () => {
          setPayOrderTarget(null)
          const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
          if (updatedCustomer) setCustomer(updatedCustomer)
        }}
      />

      {/* Adjust Invoice Items & Discount Modal */}
      <Dialog
        open={Boolean(adjustOrderTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setAdjustOrderTarget(null)
            setAdjustItemName("")
            setAdjustItemPrice("")
            setAdjustDiscountValue("")
            setAdjustDiscountLabel("")
            setEditingAdjustItemId(null)
            setEditingAdjustItemName("")
            setEditingAdjustItemPrice("")
          }
        }}
      >
        <DialogContent className="w-[95vw] sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Adjust / Discount Invoice #{adjustOrderTarget?.invoiceId || adjustOrderTarget?.id}
            </DialogTitle>
            <DialogDescription>
              Edit item names &amp; amounts, add custom charges, apply a flat or percentage discount, or remove items. Taxes &amp; VAT recalculate automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div>
              <h4 className="text-sm font-semibold mb-2">Current Items &amp; Adjustments</h4>
              {adjustOrderTarget?.items && adjustOrderTarget.items.length > 0 ? (
                <div className="border rounded-lg divide-y max-h-80 overflow-y-auto">
                  {adjustOrderTarget.items.map((item: any) => {
                    const isDiscount = Number(item.itemPrice) < 0
                    const isEditing = editingAdjustItemId === item.id
                    return (
                      <div key={item.id} className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 p-3 text-sm">
                        <div className="min-w-0 flex-1">
                          {!isEditing && <div className="font-medium break-words">{item.itemName}</div>}
                          {isEditing ? (
                            <div className="space-y-1.5 mt-0.5">
                              <InvoiceItemSelector
                                branchId={customer?.subBranchId || customer?.branchId || null}
                                disabled={adjustSubmitting}
                                onSelectItem={({ itemName, itemPrice }) => {
                                  setEditingAdjustItemName(itemName)
                                  if (itemPrice && (!editingAdjustItemPrice || Number(editingAdjustItemPrice) === 0)) {
                                    setEditingAdjustItemPrice(itemPrice)
                                  }
                                }}
                              />
                              <Input
                                type="text"
                                value={editingAdjustItemName}
                                onChange={(e) => setEditingAdjustItemName(e.target.value)}
                                placeholder="Item name"
                                className="h-7 w-full text-xs"
                                disabled={adjustSubmitting}
                                autoFocus
                              />
                              <div className="flex items-center gap-1.5">
                                <Input
                                  type="number"
                                  step="0.01"
                                  value={editingAdjustItemPrice}
                                  onChange={(e) => setEditingAdjustItemPrice(e.target.value)}
                                  placeholder="Amount"
                                  className="h-7 w-28 text-xs"
                                  disabled={adjustSubmitting}
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  className="h-7 px-2 text-xs"
                                  disabled={adjustSubmitting}
                                  onClick={async () => {
                                    const nextPrice = parseFloat(editingAdjustItemPrice)
                                    const nextName = editingAdjustItemName.trim()
                                    if (!nextName) {
                                      toast.error("Please enter an item name")
                                      return
                                    }
                                    if (isNaN(nextPrice)) {
                                      toast.error("Please enter a valid amount")
                                      return
                                    }
                                    try {
                                      setAdjustSubmitting(true)
                                      const res = await apiRequest<any>("/billing/adjustments/update", {
                                        method: "POST",
                                        body: JSON.stringify({
                                          detailId: item.id,
                                          itemName: nextName,
                                          itemPrice: nextPrice,
                                        }),
                                      })
                                      toast.success("Item updated & taxes recalculated")
                                      setAdjustOrderTarget((prev: any) => prev ? { ...prev, totalAmount: res.totalAmount, items: res.items } : null)
                                      setEditingAdjustItemId(null)
                                      setEditingAdjustItemName("")
                                      setEditingAdjustItemPrice("")
                                      const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
                                      if (updatedCustomer) setCustomer(updatedCustomer)
                                    } catch (err: any) {
                                      toast.error(err?.message || "Failed to update item")
                                    } finally {
                                      setAdjustSubmitting(false)
                                    }
                                  }}
                                >
                                  Save
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 px-2 text-xs"
                                  disabled={adjustSubmitting}
                                  onClick={() => {
                                    setEditingAdjustItemId(null)
                                    setEditingAdjustItemName("")
                                    setEditingAdjustItemPrice("")
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className={`text-xs ${isDiscount ? "text-amber-600 font-semibold" : "text-muted-foreground"}`}>
                              {isDiscount ? `- NPR ${Math.abs(Number(item.itemPrice)).toLocaleString()}` : `NPR ${Number(item.itemPrice).toLocaleString()}`}
                            </div>
                          )}
                        </div>
                        {!isEditing && (
                          <div className="flex items-center gap-1 shrink-0">
                            {canAdjustInvoice && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={adjustSubmitting}
                                className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/30 h-7 px-2 text-xs"
                                onClick={() => {
                                  setEditingAdjustItemId(item.id)
                                  setEditingAdjustItemName(String(item.itemName ?? ""))
                                  setEditingAdjustItemPrice(String(item.itemPrice ?? 0))
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5 mr-1" />
                                Edit
                              </Button>
                            )}
                            {canRemoveInvoiceRows && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={adjustSubmitting}
                                className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 h-7 px-2 text-xs"
                                onClick={async () => {
                                  try {
                                    setAdjustSubmitting(true)
                                    const res = await apiRequest<any>("/billing/adjustments/remove", {
                                      method: "POST",
                                      body: JSON.stringify({ detailId: item.id }),
                                    })
                                    toast.success("Item removed & taxes recalculated")
                                    setAdjustOrderTarget((prev: any) => prev ? { ...prev, totalAmount: res.totalAmount, items: res.items } : null)
                                    const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
                                    if (updatedCustomer) setCustomer(updatedCustomer)
                                  } catch (err: any) {
                                    toast.error(err?.message || "Failed to remove item")
                                  } finally {
                                    setAdjustSubmitting(false)
                                  }
                                }}
                              >
                                Remove
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground italic p-3 border rounded-lg text-center">No OrderDetail items on this invoice yet.</p>
              )}
            </div>

            <div className="border-t pt-3 space-y-3">
              <h4 className="text-sm font-semibold">Add Custom Item / Charge</h4>
              <InvoiceItemSelector
                branchId={customer?.subBranchId || customer?.branchId || null}
                disabled={adjustSubmitting}
                onSelectItem={({ itemName, itemPrice, referenceId }) => {
                  setAdjustItemName(itemName)
                  if (itemPrice) setAdjustItemPrice(itemPrice)
                  setAdjustItemRef(referenceId ?? null)
                }}
              />
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Item Name</Label>
                  <Input
                    placeholder="e.g. Router Charge, Drop Wire"
                    value={adjustItemName}
                    onChange={(e) => { setAdjustItemName(e.target.value); setAdjustItemRef(null) }}
                    disabled={adjustSubmitting}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Amount (NPR)</Label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="e.g. 500"
                    value={adjustItemPrice}
                    onChange={(e) => setAdjustItemPrice(e.target.value)}
                    disabled={adjustSubmitting}
                  />
                </div>
              </div>
              <Button
                type="button"
                className="w-full"
                disabled={adjustSubmitting || !adjustItemName.trim() || !adjustItemPrice.trim()}
                onClick={async () => {
                  const priceNum = Math.abs(parseFloat(adjustItemPrice))
                  if (isNaN(priceNum) || priceNum <= 0) {
                    toast.error("Please enter a valid positive charge amount")
                    return
                  }
                  try {
                    setAdjustSubmitting(true)
                    const res = await apiRequest<any>("/billing/adjustments/add", {
                      method: "POST",
                      body: JSON.stringify({
                        orderId: adjustOrderTarget.id,
                        itemName: adjustItemName.trim(),
                        itemPrice: priceNum,
                        ...(adjustItemRef ? { referenceId: adjustItemRef } : {}),
                      }),
                    })
                    toast.success("Item added")
                    setAdjustOrderTarget((prev: any) => prev ? { ...prev, totalAmount: res.totalAmount, items: res.items } : null)
                    setAdjustItemName("")
                    setAdjustItemPrice("")
                    setAdjustItemRef(null)
                    const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
                    if (updatedCustomer) setCustomer(updatedCustomer)
                  } catch (err: any) {
                    toast.error(err?.message || "Failed to add item")
                  } finally {
                    setAdjustSubmitting(false)
                  }
                }}
              >
                {adjustSubmitting ? "Saving..." : "Add Item"}
              </Button>
            </div>

            {canEnableDiscount && (
              <div className="border-t pt-3 space-y-3">
                <h4 className="text-sm font-semibold">Apply Discount</h4>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Discount Type</Label>
                    <Select value={adjustDiscountType} onValueChange={(v: "flat" | "percent") => setAdjustDiscountType(v)}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="flat">Flat (NPR)</SelectItem>
                        <SelectItem value="percent">Percentage (%)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">{adjustDiscountType === "percent" ? "Percent (%)" : "Amount (NPR)"}</Label>
                    <Input
                      type="number"
                      min="0"
                      placeholder={adjustDiscountType === "percent" ? "e.g. 10" : "e.g. 500"}
                      value={adjustDiscountValue}
                      onChange={(e) => setAdjustDiscountValue(e.target.value)}
                      disabled={adjustSubmitting}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Reason (Optional)</Label>
                    <Input
                      placeholder="e.g. Promo Discount"
                      value={adjustDiscountLabel}
                      onChange={(e) => setAdjustDiscountLabel(e.target.value)}
                      disabled={adjustSubmitting}
                    />
                  </div>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  disabled={adjustSubmitting || !adjustDiscountValue.trim()}
                  onClick={async () => {
                    const val = parseFloat(adjustDiscountValue)
                    if (isNaN(val) || val <= 0) {
                      toast.error("Please enter a positive discount value")
                      return
                    }
                    const currentTotal = Number(adjustOrderTarget?.totalAmount || 0)
                    const discountAmount = adjustDiscountType === "percent"
                      ? Math.round(((currentTotal * Math.min(val, 100)) / 100) * 100) / 100
                      : val
                    if (discountAmount <= 0) {
                      toast.error("Discount amount must be greater than 0")
                      return
                    }
                    const label = adjustDiscountLabel.trim() || (adjustDiscountType === "percent" ? `Discount (${val}%)` : "Discount")
                    try {
                      setAdjustSubmitting(true)
                      const res = await apiRequest<any>("/billing/adjustments/add", {
                        method: "POST",
                        body: JSON.stringify({
                          orderId: adjustOrderTarget.id,
                          itemName: label,
                          itemPrice: -Math.abs(discountAmount),
                        }),
                      })
                      toast.success("Discount applied")
                      setAdjustOrderTarget((prev: any) => prev ? { ...prev, totalAmount: res.totalAmount, items: res.items } : null)
                      setAdjustDiscountValue("")
                      setAdjustDiscountLabel("")
                      const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
                      if (updatedCustomer) setCustomer(updatedCustomer)
                    } catch (err: any) {
                      toast.error(err?.message || "Failed to apply discount")
                    } finally {
                      setAdjustSubmitting(false)
                    }
                  }}
                >
                  {adjustSubmitting ? "Applying..." : "Apply Discount"}
                </Button>
              </div>
            )}

            <div className="border-t pt-3 flex justify-between items-center text-sm font-semibold">
              <span>Updated Total:</span>
              <span className="text-primary font-bold">NPR {Number(adjustOrderTarget?.totalAmount || 0).toLocaleString()}</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdjustOrderTarget(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 100% First-Invoice Settlement Modal (Set All Items to 0, Mandatory Note, No Accounting Sync) */}
      <Dialog
        open={Boolean(fullSettleOrderTarget)}
        onOpenChange={(open) => {
          if (!open && !fullSettleSubmitting) {
            setFullSettleOrderTarget(null)
            setFullSettleReason("")
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-purple-700 dark:text-purple-400">
              100% Settlement (Set All to 0) — Invoice #{fullSettleOrderTarget?.invoiceId || fullSettleOrderTarget?.id}
            </DialogTitle>
            <DialogDescription>
              This will set all items and total amount on this first invoice to <strong>NPR 0</strong>, mark it as paid &amp; activate the customer&apos;s subscription, and <strong>will NOT send this invoice to Accounting</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="rounded-md border border-purple-200 dark:border-purple-900 bg-purple-50/60 dark:bg-purple-950/30 p-3 text-xs space-y-1">
              <div>Current Invoice Total: <strong>NPR {Number(fullSettleOrderTarget?.totalAmount || 0).toLocaleString()}</strong></div>
              <div>Items to be zeroed: <strong>{(fullSettleOrderTarget?.items || []).length}</strong></div>
              <div className="text-purple-700 dark:text-purple-300">Accounting Sync: <strong>Disabled (Will NOT be sent to Nepurix / Tshul)</strong></div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fullSettleReason" className="text-xs font-semibold">
                Reason / Note <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="fullSettleReason"
                rows={3}
                placeholder="Explain why 100% settlement is being applied (e.g. Activate request from Accounts, complimentary installation, etc.)..."
                value={fullSettleReason}
                onChange={(e) => setFullSettleReason(e.target.value)}
                disabled={fullSettleSubmitting}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={fullSettleSubmitting}
              onClick={() => {
                setFullSettleOrderTarget(null)
                setFullSettleReason("")
              }}
            >
              Cancel
            </Button>
            <Button
              className="bg-purple-600 hover:bg-purple-700 text-white"
              disabled={fullSettleSubmitting || fullSettleReason.trim().length < 3}
              onClick={async () => {
                if (fullSettleReason.trim().length < 3) {
                  toast.error("Please enter a reason/note (at least 3 characters)")
                  return
                }
                try {
                  setFullSettleSubmitting(true)
                  const res = await apiRequest<any>(`/billing/orders/${fullSettleOrderTarget.id}/full-settlement`, {
                    method: "POST",
                    body: JSON.stringify({ reason: fullSettleReason.trim() }),
                  })
                  toast.success(res?.message || "First invoice settled to NPR 0 (Not sent to Accounting)")
                  setFullSettleOrderTarget(null)
                  setFullSettleReason("")
                  const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
                  if (updatedCustomer) setCustomer(updatedCustomer)
                } catch (err: any) {
                  toast.error(err?.message || "Failed to settle invoice")
                } finally {
                  setFullSettleSubmitting(false)
                }
              }}
            >
              {fullSettleSubmitting ? "Settling..." : "Confirm 100% Settlement (Set 0)"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Invoice Confirmation Modal */}
      <Dialog
        open={Boolean(cancelOrderTarget)}
        onOpenChange={(open) => {
          if (!open && !cancelSubmitting) {
            setCancelOrderTarget(null)
            setCancelReason("")
            setCancelReleaseInvoiceNo(true)
          }
        }}
      >
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Cancel Invoice #{cancelOrderTarget?.invoiceId || cancelOrderTarget?.id}
            </DialogTitle>
            <DialogDescription>
              Confirm cancelling this invoice. This will mark the invoice cancelled and automatically reverse the customer&apos;s subscription expiry date back to the previous expiry date.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="rounded-lg border bg-muted/40 p-3 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Order #:</span>
                <span className="font-mono font-medium">{cancelOrderTarget?.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Used Invoice Number:</span>
                <span className="font-mono font-semibold">
                  {cancelOrderTarget?.invoiceId ? `#${cancelOrderTarget.invoiceId}` : "Not assigned"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount:</span>
                <span className="font-mono font-semibold">{formatPrice(cancelOrderTarget?.totalAmount || 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status:</span>
                <span className="font-medium">{cancelOrderTarget?.isPaid ? "Paid" : "Credit / Unpaid"}</span>
              </div>
            </div>

            <div className={`rounded-lg border p-3 space-y-1.5 ${cancelOrderTarget?.invoiceId ? "border-amber-300 bg-amber-50/70 dark:bg-amber-950/20" : "border-border bg-muted/30"}`}>
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <Label htmlFor="profile-cancel-release-inv" className="text-sm font-semibold cursor-pointer">
                    Free Invoice Number for Reuse
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {cancelOrderTarget?.invoiceId
                      ? (cancelReleaseInvoiceNo
                        ? `ON: Invoice #${cancelOrderTarget.invoiceId} will be freed so the branch can reuse it on the next recharge.`
                        : `OFF: Invoice #${cancelOrderTarget.invoiceId} will stay voided/locked and cannot be reused in this fiscal year.`)
                      : "No branch invoice number was assigned to this credit/unpaid order."}
                  </p>
                </div>
                <Switch
                  id="profile-cancel-release-inv"
                  checked={Boolean(cancelOrderTarget?.invoiceId) && cancelReleaseInvoiceNo}
                  disabled={!cancelOrderTarget?.invoiceId || cancelSubmitting}
                  onCheckedChange={(checked) => setCancelReleaseInvoiceNo(Boolean(checked))}
                />
              </div>
            </div>

            {cancelPreview && (() => {
              const orig = Number(cancelPreview.originalDeducted || 0)
              const orderTotal = Number(cancelPreview.orderTotal || cancelOrderTarget?.totalAmount || 0)
              const maxDed = orig > 0 ? orig : orderTotal
              const dedVal = Math.min(maxDed, Math.max(0, Number(cancelDeductionAmount || 0) || 0))
              const refVal = Math.min(maxDed, Math.max(0, Number(cancelRefundableAmount || 0) || 0))
              const walletLabel = cancelPreview.entityName || cancelPreview.entityType || "Branch"
              return (
                <div className="rounded-lg border border-blue-200 bg-blue-50/60 dark:border-blue-800/50 dark:bg-blue-950/20 p-3 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      {orig > 0 ? `Wallet Deducted (${walletLabel}):` : `Invoice Amount (${walletLabel} Wallet):`}
                    </span>
                    <span className="font-mono font-semibold">{formatPrice(maxDed)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Used Duration (Auto):</span>
                    <span className="font-mono">{cancelPreview.usedDays} / {cancelPreview.totalDays} days</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label htmlFor="profile-cancel-deduction" className="text-xs font-semibold">
                        Usage Deduction (NPR) — Editable
                      </Label>
                      <Input
                        id="profile-cancel-deduction"
                        type="number"
                        min="0"
                        max={maxDed}
                        step="0.01"
                        value={cancelDeductionAmount}
                        onChange={(e) => {
                          const raw = e.target.value
                          setCancelDeductionAmount(raw)
                          const parsed = Number(raw)
                          if (!isNaN(parsed)) {
                            const clamped = Math.min(maxDed, Math.max(0, parsed))
                            setCancelRefundableAmount(String(Math.max(0, Math.round((maxDed - clamped) * 100) / 100)))
                          }
                        }}
                        disabled={cancelSubmitting}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="profile-cancel-refund" className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        Refund to Wallet (NPR) — Editable
                      </Label>
                      <Input
                        id="profile-cancel-refund"
                        type="number"
                        min="0"
                        max={maxDed}
                        step="0.01"
                        value={cancelRefundableAmount}
                        onChange={(e) => {
                          const raw = e.target.value
                          setCancelRefundableAmount(raw)
                          const parsed = Number(raw)
                          if (!isNaN(parsed)) {
                            const clamped = Math.min(maxDed, Math.max(0, parsed))
                            setCancelDeductionAmount(String(Math.max(0, Math.round((maxDed - clamped) * 100) / 100)))
                          }
                        }}
                        disabled={cancelSubmitting}
                      />
                    </div>
                  </div>
                  <div className="flex justify-between border-t pt-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <span>Will credit {walletLabel} wallet (after {formatPrice(dedVal)} cut):</span>
                    <span className="font-mono">{formatPrice(refVal)}</span>
                  </div>
                </div>
              )
            })()}

            {cancelPreview?.nextActiveOrder && (
              <div className="rounded-lg border border-amber-300 bg-amber-50/70 dark:border-amber-800/60 dark:bg-amber-950/25 p-3 space-y-2.5 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-amber-900 dark:text-amber-200">
                      Next Active Invoice Date Adjustment (#{cancelPreview.nextActiveOrder.id}{cancelPreview.nextActiveOrder.invoiceId ? ` • Inv ${cancelPreview.nextActiveOrder.invoiceId}` : ""})
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {cancelPreview.nextActiveOrder.packageName || "Active renewal"} currently runs{" "}
                      {toNepalDateInput(cancelPreview.nextActiveOrder.currentPackageStart) || "—"} to{" "}
                      {toNepalDateInput(cancelPreview.nextActiveOrder.currentPackageEnd) || "—"}.
                      Adjust its dates below instead of wiping out its duration.
                    </p>
                  </div>
                  <Switch
                    checked={cancelAdjustNextDates}
                    disabled={cancelSubmitting}
                    onCheckedChange={(checked) => setCancelAdjustNextDates(Boolean(checked))}
                  />
                </div>
                {cancelAdjustNextDates && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div className="space-y-1">
                      <Label htmlFor="profile-cancel-next-start" className="text-xs">New Start Date</Label>
                      <Input
                        id="profile-cancel-next-start"
                        type="date"
                        value={cancelNextStartDate}
                        onChange={(e) => setCancelNextStartDate(e.target.value)}
                        disabled={cancelSubmitting}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="profile-cancel-next-end" className="text-xs">New End Date</Label>
                      <Input
                        id="profile-cancel-next-end"
                        type="date"
                        value={cancelNextEndDate}
                        onChange={(e) => setCancelNextEndDate(e.target.value)}
                        disabled={cancelSubmitting}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {!cancelPreview?.nextActiveOrder && Array.isArray(cancelPreview?.previousActiveOrders) && cancelPreview.previousActiveOrders.length > 0 && (() => {
              const selectedPrev = cancelPreview.previousActiveOrders.find((o: any) => String(o.id) === String(cancelRestoreOrderId)) || null
              return (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 dark:border-indigo-800/60 dark:bg-indigo-950/25 p-3 space-y-2 text-sm">
                  <Label htmlFor="profile-cancel-prev-order" className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                    Restore Expiry Date From Previous Active Invoice
                  </Label>
                  <Select
                    value={cancelRestoreOrderId || String(cancelPreview.defaultPreviousOrderId || cancelPreview.previousActiveOrders[0].id)}
                    onValueChange={(val) => setCancelRestoreOrderId(val)}
                    disabled={cancelSubmitting}
                  >
                    <SelectTrigger id="profile-cancel-prev-order" className="w-full bg-background text-xs h-9">
                      <SelectValue placeholder="Select previous active invoice..." />
                    </SelectTrigger>
                    <SelectContent>
                      {cancelPreview.previousActiveOrders.map((prev: any) => (
                        <SelectItem key={prev.id} value={String(prev.id)} className="text-xs">
                          Order #{prev.id}{prev.invoiceId ? ` (Inv #${prev.invoiceId})` : ""} • {prev.packageName || "Package"} • Exp: {toNepalDateInput(prev.packageEnd) || "—"}
                        </SelectItem>
                      ))}
                      <SelectItem value="NONE" className="text-xs text-muted-foreground">
                        Auto-subtract duration (do not restore from older invoice)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  {selectedPrev && (
                    <p className="text-[11px] text-indigo-800 dark:text-indigo-300">
                      Customer expiry date will revert to{" "}
                      <span className="font-mono font-semibold">{toNepalDateInput(selectedPrev.packageEnd) || "—"}</span>{" "}
                      (from Order #{selectedPrev.id} • {toNepalDateInput(selectedPrev.packageStart) || "—"} to {toNepalDateInput(selectedPrev.packageEnd) || "—"}).
                    </p>
                  )}
                </div>
              )
            })()}

            <div className="space-y-1.5">
              <Label htmlFor="profile-cancel-reason">Cancellation Comment / Reason <span className="text-red-500">*</span></Label>
              <Input
                id="profile-cancel-reason"
                placeholder="e.g. Wrong package selected / duplicate recharge (required)"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                disabled={cancelSubmitting}
              />
            </div>

            <div className="rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 p-2.5 text-xs text-red-700 dark:text-red-300">
              {cancelPreview?.nextActiveOrder
                ? "Remaining active invoice dates and customer RADIUS expiration will be synced safely without wiping newer paid periods."
                : "Customer's subscription expiration date will be restored to the selected previous active invoice's expiry date and synced to RADIUS."}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={cancelSubmitting}
              onClick={() => setCancelOrderTarget(null)}
            >
              Keep Invoice
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={cancelSubmitting || !cancelReason.trim()}
              onClick={async () => {
                if (!cancelOrderTarget) return
                const cleanReason = cancelReason.trim()
                if (!cleanReason) {
                  toast.error("Please enter a cancellation comment/reason")
                  return
                }
                try {
                  setCancelSubmitting(true)
                  const res = await apiRequest<any>(`/billing/orders/${cancelOrderTarget.id}/cancel`, {
                    method: "POST",
                    body: JSON.stringify({
                      reason: cleanReason,
                      releaseInvoiceNumber: cancelReleaseInvoiceNo,
                      deductionAmount: Math.max(0, Number(cancelDeductionAmount || 0) || 0),
                      refundableAmount: Math.max(0, Number(cancelRefundableAmount || 0) || 0),
                      ...(cancelRestoreOrderId ? { restoreFromOrderId: cancelRestoreOrderId } : {}),
                      ...(cancelPreview?.nextActiveOrder ? {
                        adjustNextInvoiceDates: cancelAdjustNextDates,
                        nextOrderId: cancelPreview.nextActiveOrder.id,
                        ...(cancelAdjustNextDates && cancelNextStartDate ? { nextPackageStart: cancelNextStartDate } : {}),
                        ...(cancelAdjustNextDates && cancelNextEndDate ? { nextPackageEnd: cancelNextEndDate } : {}),
                      } : {}),
                    }),
                  })
                  const freedMsg = res?.releasedInvoiceNumber ? ` (Invoice #${res.releasedInvoiceNumber} freed for reuse)` : ""
                  const adjMsg = res?.adjustedNextOrder ? ` • Order #${res.adjustedNextOrder.id} updated` : ""
                  const refundMsg = res?.walletRefund?.refunded ? ` • Refunded NPR ${Number(res.walletRefund.refundableAmount || 0).toFixed(2)} to wallet` : ""
                  toast.success(`Invoice cancelled & expiry synced${freedMsg}${adjMsg}${refundMsg}`)
                  setCancelOrderTarget(null)
                  setCancelReason("")
                  setCancelReleaseInvoiceNo(true)
                  const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
                  if (updatedCustomer) setCustomer(updatedCustomer)
                } catch (err: any) {
                  toast.error(err?.message || "Failed to cancel invoice")
                } finally {
                  setCancelSubmitting(false)
                }
              }}
            >
              {cancelSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
              Confirm Cancel Invoice
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(adjustDatesOrderTarget) && canAdjustOrderDates}
        onOpenChange={(open) => {
          if (!open && !adjustDatesSaving) setAdjustDatesOrderTarget(null)
        }}
      >
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Adjust Package Dates — Order #{adjustDatesOrderTarget?.id}</DialogTitle>
            <DialogDescription>
              Update the package start and end dates for this invoice and optionally sync customer subscription &amp; FreeRADIUS expiration.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="adjust-order-start">Package Start Date</Label>
                <Input
                  id="adjust-order-start"
                  type="date"
                  value={adjustStartDate}
                  onChange={(e) => setAdjustStartDate(e.target.value)}
                  disabled={adjustDatesSaving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adjust-order-end">Package End Date</Label>
                <Input
                  id="adjust-order-end"
                  type="date"
                  value={adjustEndDate}
                  onChange={(e) => setAdjustEndDate(e.target.value)}
                  disabled={adjustDatesSaving}
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3 text-sm">
              <div>
                <p className="font-medium">Sync Subscription &amp; RADIUS Expiry</p>
                <p className="text-xs text-muted-foreground">Also updates CustomerSubscription &amp; FreeRADIUS Expiration.</p>
              </div>
              <Switch
                checked={adjustSyncSub}
                disabled={adjustDatesSaving}
                onCheckedChange={(checked) => setAdjustSyncSub(Boolean(checked))}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={adjustDatesSaving}
              onClick={() => setAdjustDatesOrderTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={adjustDatesSaving || !adjustStartDate || !adjustEndDate}
              onClick={async () => {
                if (!adjustDatesOrderTarget) return
                try {
                  setAdjustDatesSaving(true)
                  await apiRequest(`/billing/orders/${adjustDatesOrderTarget.id}/dates`, {
                    method: "PUT",
                    body: JSON.stringify({
                      packageStart: adjustStartDate,
                      packageEnd: adjustEndDate,
                      syncSubscription: adjustSyncSub,
                    }),
                  })
                  toast.success(`Order #${adjustDatesOrderTarget.id} dates updated & synced`)
                  setAdjustDatesOrderTarget(null)
                  const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
                  if (updatedCustomer) setCustomer(updatedCustomer)
                } catch (err: any) {
                  toast.error(err?.message || "Failed to update package dates")
                } finally {
                  setAdjustDatesSaving(false)
                }
              }}
            >
              {adjustDatesSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
              Save Dates
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CreateCustomInvoiceModal
        open={createInvoiceOpen}
        onOpenChange={setCreateInvoiceOpen}
        fixedCustomerId={Number(customerId)}
        fixedCustomerName={customer?.fullName || customer?.customerUniqueId || undefined}
        onCreated={async () => {
          const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
          if (updatedCustomer) setCustomer(updatedCustomer)
        }}
      />

      <ConfirmDialog
        open={deleteCustomerOpen}
        onOpenChange={setDeleteCustomerOpen}
        title="Delete customer?"
        description="This will revert the customer back to a qualified lead. Customers with assigned hardware cannot be deleted until devices are returned to stock, office, or staff."
        confirmLabel="Delete Customer"
        cancelLabel="Cancel"
        variant="destructive"
        onConfirm={confirmDeleteCustomer}
      />





      <Dialog
        open={returnHardwareOpen}
        onOpenChange={(open) => {
          setReturnHardwareOpen(open)
          if (!open) {
            setReturnHardwareItem(null)
            setDeviceReceivedByUserId("")
            setDeviceReturnNote("")
            setDeviceReturnFaulty(false)
          }
        }}
      >
        <DialogContent className="w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RotateCcw className="h-4 w-4 text-amber-600" />
              Return Hardware from Customer
            </DialogTitle>
            <DialogDescription>
              Return {returnHardwareItem?.serialNumber || returnHardwareItem?.name || "this hardware"} from this customer and assign physical custody to the receiving staff member.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="rounded-lg border bg-amber-50/60 dark:bg-amber-950/20 p-3 text-xs text-amber-900 dark:text-amber-200">
              Both your user account (<strong>Return Initiated By</strong>) and the selected staff member (<strong>Device Received By</strong>) will be recorded in device history. The device will appear in the receiver&apos;s <strong>My Assigned Devices</strong> until returned to their branch.
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="return-hw-receiver" className="text-xs font-semibold">
                Device Physically Received By (Staff User) <span className="text-destructive">*</span>
              </Label>
              <Select value={deviceReceivedByUserId} onValueChange={setDeviceReceivedByUserId}>
                <SelectTrigger id="return-hw-receiver">
                  <SelectValue placeholder={staffReceiversLoading ? "Loading staff users..." : "Select staff user who received device *"} />
                </SelectTrigger>
                <SelectContent>
                  {staffReceivers.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>
                      {u.name}{u.roleName ? ` (${u.roleName})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="return-hw-note" className="text-xs font-semibold">Return Note (Optional)</Label>
              <Textarea
                id="return-hw-note"
                value={deviceReturnNote}
                onChange={(e) => setDeviceReturnNote(e.target.value)}
                placeholder="Reason or condition of returned hardware..."
                rows={2}
              />
            </div>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={deviceReturnFaulty}
                onChange={(e) => setDeviceReturnFaulty(e.target.checked)}
                className="rounded border-input"
              />
              <span>Mark device as faulty</span>
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturnHardwareOpen(false)} disabled={actionLoading}>
              Cancel
            </Button>
            <Button
              onClick={confirmReturnHardware}
              disabled={actionLoading || !deviceReceivedByUserId}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              {actionLoading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-1.5 h-4 w-4" />}
              Confirm Return
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={portalPasswordOpen} onOpenChange={setPortalPasswordOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{customer?.portalUser ? "Edit Portal Login Credentials" : "Create Portal Account"}</DialogTitle>
            <DialogDescription>
              {customer?.portalUser
                ? "Update the email/username and password for this subscriber's portal login."
                : "Create a new portal login account for this subscriber."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="new-portal-email">Portal Email / Username</Label>
              <Input
                id="new-portal-email"
                type="text"
                autoCapitalize="none"
                value={newPortalEmail}
                onFocus={(e) =>
                  checkUsernameAvailability("portal", e.target.value, {
                    type: "portal",
                    excludeCustomerId: customerId,
                    emptyMessage: "Enter username or email to check availability",
                    immediate: true,
                  })
                }
                onChange={(e) => {
                  const val = e.target.value
                  setNewPortalEmail(val)
                  checkUsernameAvailability("portal", val, {
                    type: "portal",
                    excludeCustomerId: customerId,
                    emptyMessage: "Enter username or email to check availability",
                  })
                }}
                placeholder="username or email@example.com"
              />
              {usernameStatuses.portal?.message && (
                <span className={`block text-xs mt-1 ${getUsernameStatusClassName(usernameStatuses.portal)}`}>
                  {usernameStatuses.portal.message}
                </span>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-portal-password">Password</Label>
              <Input
                id="new-portal-password"
                type="password"
                value={newPortalPassword}
                onChange={(e) => setNewPortalPassword(e.target.value)}
                placeholder={customer?.portalUser ? "Enter new password (optional)" : "Enter password (min 4 characters)"}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPortalPasswordOpen(false)}>Cancel</Button>
            <Button
              onClick={handleChangePortalPassword}
              disabled={
                portalPasswordSubmitting ||
                usernameStatuses.portal?.checking ||
                usernameStatuses.portal?.available === false
              }
            >
              {portalPasswordSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {customer?.portalUser ? "Save Changes" : "Create Account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={radiusPasswordOpen} onOpenChange={setRadiusPasswordOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Change Radius Password</DialogTitle>
            <DialogDescription>{radiusPasswordUser?.username || "Connection user"}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="new-radius-password">New Password</Label>
              <Input
                id="new-radius-password"
                type="password"
                value={newRadiusPassword}
                onChange={(e) => setNewRadiusPassword(e.target.value)}
                placeholder="Enter new password (min 4 characters)"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRadiusPasswordOpen(false)}>Cancel</Button>
            <Button onClick={handleChangeRadiusPassword} disabled={radiusPasswordSubmitting}>
              {radiusPasswordSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Update Password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={nettvPasswordOpen} onOpenChange={(open) => { if (!nettvPasswordSaving) setNettvPasswordOpen(open) }}>
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Force NetTV Password Change</DialogTitle>
            <DialogDescription>Sets a new IPTV account password for this subscriber.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="nettv-password">New Password</Label>
              <Input
                id="nettv-password"
                type="password"
                value={nettvPasswordForm.password}
                onChange={(e) => setNettvPasswordForm((prev) => ({ ...prev, password: e.target.value }))}
                placeholder="Enter password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nettv-conf-password">Confirm Password</Label>
              <Input
                id="nettv-conf-password"
                type="password"
                value={nettvPasswordForm.conf_password}
                onChange={(e) => setNettvPasswordForm((prev) => ({ ...prev, conf_password: e.target.value }))}
                placeholder="Confirm password"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNettvPasswordOpen(false)} disabled={nettvPasswordSaving}>Cancel</Button>
            <Button onClick={handleForceNettvPassword} disabled={nettvPasswordSaving}>
              {nettvPasswordSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Update Password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div data-profile-shell="true" className="app-profile-shell kashtrix-profile-v2 space-y-5 p-1 sm:p-2">
        <div data-profile-rail="true" className="app-profile-rail space-y-4">
          {/* Atmospheric Top Header with Breadcrumb, Telecom Tower Backdrop, Edit Profile, Actions Dropdown & Print */}
          <div className="relative overflow-hidden rounded-2xl border border-violet-200/70 bg-white/80 px-5 py-4 shadow-[0_8px_28px_-16px_rgba(79,46,229,0.2)] dark:border-slate-800 dark:bg-slate-900/80">
            <HeaderBackdropTowersSvg className="absolute inset-0 h-full w-full" />
            <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <button type="button" onClick={() => router.push("/dashboard/overview")} className="inline-flex items-center hover:text-violet-600">
                    <Home className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                  </button>
                  <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                  <button type="button" onClick={() => router.push("/customers/all")} className="hover:text-violet-600">
                    Subscribers
                  </button>
                  <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                  <span className="font-semibold text-violet-700 dark:text-violet-300">Customer Profile</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600 ring-4 ring-violet-500/10 dark:bg-violet-950/70 dark:text-violet-300">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                      Customer Profile
                    </h1>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      View and manage customer details, subscription and network information
                    </p>
                  </div>
                </div>
              </div>

              <div data-profile-actions="true" className="app-profile-actions flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => router.push("/customers/all")}
                  className="h-9 rounded-xl border-violet-200/80 bg-white/95 px-3 text-xs font-semibold text-slate-700 shadow-xs hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back
                </Button>
                {canEditCustomerDetails && (
                  <Button
                    size="sm"
                    onClick={openEditCustomerDialog}
                    className="h-9 rounded-xl bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] px-4 text-xs font-semibold text-white shadow-md hover:opacity-95"
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit Profile
                  </Button>
                )}

                {/* Unified Actions Dropdown preserving 100% of all permission-gated operations */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 rounded-xl border-violet-200/80 bg-white/95 px-3.5 text-xs font-semibold text-slate-800 shadow-xs hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      Actions
                      <ChevronDown className="ml-1.5 h-3.5 w-3.5 opacity-75" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64 max-h-[75vh] overflow-y-auto rounded-xl">
                    {(canProvisionServices || canRenewPackage || canCreateInvoice || canChangePackage) && (
                      <>
                        <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-wider text-violet-600">
                          Subscription &amp; Provisioning
                        </DropdownMenuLabel>
                        {canProvisionServices && (
                          <DropdownMenuItem onClick={() => setProvisionServicesOpen(true)} className="cursor-pointer">
                            <Zap className="mr-2 h-4 w-4 text-violet-600" /> Activate / Provision Services
                          </DropdownMenuItem>
                        )}
                        {canProvisionServices &&
                          (customer.serviceDetails?.some((service) => service.status !== "active") ||
                            customer.devices?.some((device) => device.deviceType === "ONT" && device.provisioningStatus !== "active")) && (
                            <DropdownMenuItem onClick={markProvisioningComplete} disabled={provisioningStatusSaving} className="cursor-pointer">
                              {provisioningStatusSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600" />}
                              Mark Provisioning Complete
                            </DropdownMenuItem>
                          )}
                        {canRenewPackage && (
                          <DropdownMenuItem onClick={() => setRenewPackageOpen(true)} className="cursor-pointer">
                            <RefreshCw className="mr-2 h-4 w-4 text-emerald-600" /> Renew Package
                          </DropdownMenuItem>
                        )}
                        {canCreateInvoice && (
                          <DropdownMenuItem onClick={() => setCreateInvoiceOpen(true)} className="cursor-pointer">
                            <FileText className="mr-2 h-4 w-4 text-blue-600" /> Create Invoice
                          </DropdownMenuItem>
                        )}
                        {canChangePackage && (
                          <DropdownMenuItem onClick={() => setChangePackageOpen(true)} className="cursor-pointer">
                            <Package className="mr-2 h-4 w-4 text-amber-600" /> Change Packages
                          </DropdownMenuItem>
                        )}
                      </>
                    )}

                    {(canChangeRadiusUsername || canChangeRadiusPassword || canSyncRadiusExpiry || canReprovisionRadius || canSyncAcs || canReprovisionNettv || canOpenNettv || canReprovisionAccount) && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                          RADIUS, ACS &amp; Service Ops
                        </DropdownMenuLabel>
                        {canSyncAcs && (
                          <DropdownMenuItem onClick={syncAcsDevice} disabled={acsSyncing} className="cursor-pointer">
                            <RefreshCw className={`mr-2 h-4 w-4 text-cyan-600 ${acsSyncing ? "animate-spin" : ""}`} /> Sync ACS
                          </DropdownMenuItem>
                        )}
                        {canChangeRadiusUsername && (
                          <DropdownMenuItem onClick={() => setChangeUsernameOpen(true)} className="cursor-pointer">
                            <User className="mr-2 h-4 w-4 text-indigo-600" /> Change Radius Username
                          </DropdownMenuItem>
                        )}
                        {canChangeRadiusPassword && (
                          <DropdownMenuItem
                            onClick={() => {
                              const selected = customer.connectionUsers.find((item) => String(item.id) === selectedConnectionUser) || customer.connectionUsers[0]
                              if (selected) openRadiusPasswordDialog(selected)
                              else toast.error("No connection user is available")
                            }}
                            className="cursor-pointer"
                          >
                            <Key className="mr-2 h-4 w-4 text-sky-600" /> Change Radius Password
                          </DropdownMenuItem>
                        )}
                        {canReprovisionRadius && (
                          <DropdownMenuItem onClick={openReprovisionRadiusDialog} disabled={serviceActionLoading === "radius"} className="cursor-pointer">
                            {serviceActionLoading === "radius" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Key className="mr-2 h-4 w-4 text-indigo-600" />}
                            Reprovision Radius
                          </DropdownMenuItem>
                        )}
                        {canSyncRadiusExpiry && (
                          <DropdownMenuItem
                            disabled={syncingRadiusExpiry}
                            onClick={async () => {
                              setSyncingRadiusExpiry(true)
                              try {
                                const res = await apiRequest<{ success: boolean; message?: string; expiryDate?: string }>(`/customer/${customerId}/radius/sync-expiry`, {
                                  method: "POST",
                                })
                                toast.success(res?.message || "RADIUS expiration synced")
                                fetchRadiusAuthLogs()
                              } catch (err: any) {
                                toast.error(err?.message || "Failed to sync RADIUS expiration")
                              } finally {
                                setSyncingRadiusExpiry(false)
                              }
                            }}
                            className="cursor-pointer"
                          >
                            {syncingRadiusExpiry ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4 text-cyan-600" />}
                            Sync Expiration to RADIUS
                          </DropdownMenuItem>
                        )}
                        {canReprovisionNettv && (
                          <DropdownMenuItem onClick={() => setNettvProvisionOpen(true)} disabled={serviceActionLoading === "nettv"} className="cursor-pointer">
                            {serviceActionLoading === "nettv" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Tv className="mr-2 h-4 w-4 text-purple-600" />}
                            Reprovision NetTV / IPTV
                          </DropdownMenuItem>
                        )}
                        {canOpenNettv && (
                          <DropdownMenuItem
                            disabled={!getLinkedNettvUsername(customer) || !isNettvProvisioned}
                            onClick={() => {
                              const username = getLinkedNettvUsername(customer)
                              if (username) router.push(`/iptv?subscriber=${encodeURIComponent(username)}`)
                            }}
                            className="cursor-pointer"
                          >
                            <ExternalLink className="mr-2 h-4 w-4 text-teal-600" /> Open IPTV / NetTV Details
                          </DropdownMenuItem>
                        )}
                        {canReprovisionAccount && (
                          <DropdownMenuItem onClick={handleReprovisionAccount} disabled={serviceActionLoading === "account"} className="cursor-pointer">
                            {serviceActionLoading === "account" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4 text-emerald-600" />}
                            Reprovision Account
                          </DropdownMenuItem>
                        )}
                      </>
                    )}

                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-wider text-amber-600">
                      Hardware, OLT &amp; Account
                    </DropdownMenuLabel>
                    <DropdownMenuItem
                      onClick={() => {
                        const primaryOnt = customer.devices.find((d) => d.deviceType === "ONT") || customer.devices[0]
                        setSelectedMacForOlt(primaryOnt?.macAddress || "")
                        setSelectedSerialForOlt(primaryOnt?.serialNumber || primaryOnt?.ponSerial || "")
                        setOltFinderOpen(true)
                      }}
                      className="cursor-pointer"
                    >
                      <Search className="mr-2 h-4 w-4 text-indigo-600" /> Find OLT (by MAC / Serial)
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        setHardwareDialogMode("add")
                        setChangeOltDeviceId(null)
                        setAssignHardwareOpen(true)
                      }}
                      className="cursor-pointer"
                    >
                      <HardDrive className="mr-2 h-4 w-4 text-blue-600" /> Assign / Add Hardware
                    </DropdownMenuItem>
                    {canMacReset && (
                      <DropdownMenuItem onClick={() => setResetMacOpen(true)} className="cursor-pointer">
                        <RefreshCw className="mr-2 h-4 w-4 text-rose-600" /> MAC RESET
                      </DropdownMenuItem>
                    )}
                    {canDisconnectSession && (
                      <DropdownMenuItem
                        onClick={handleDisconnectSession}
                        disabled={serviceActionLoading === "disconnect"}
                        className="cursor-pointer text-amber-600 dark:text-amber-400"
                      >
                        {serviceActionLoading === "disconnect" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <WifiOff className="mr-2 h-4 w-4" />}
                        Disconnect Session
                      </DropdownMenuItem>
                    )}
                    {canEditLead && customer?.leadId && (
                      <DropdownMenuItem onClick={() => router.push(`/leads/edit/${customer.leadId}`)} className="cursor-pointer">
                        <Pencil className="mr-2 h-4 w-4 text-amber-500" /> Edit Lead Details
                      </DropdownMenuItem>
                    )}
                    {canDeleteCustomer && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={handleDeleteCustomer}
                          disabled={actionLoading}
                          className="cursor-pointer text-red-600 dark:text-red-400 focus:bg-red-50 dark:focus:bg-red-950/30"
                        >
                          {actionLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                          Delete Customer
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button
                  size="icon"
                  variant="outline"
                  title="Print Customer Profile"
                  onClick={() => typeof window !== "undefined" && window.print()}
                  className="h-9 w-9 rounded-xl border-violet-200/80 bg-white/95 text-slate-700 shadow-xs hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Printer className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {/* Signature Hero Banner Card with Custom Telecom Tower SVG + 3 Plan/Duration/Charge Stat Columns */}
          <section className="app-profile-hero relative overflow-hidden rounded-2xl border border-violet-200/75 bg-white/95 shadow-[0_10px_32px_-16px_rgba(79,46,229,0.22)] dark:border-slate-800 dark:bg-slate-900/95">
            {/* Right-side custom Telecom Tower + Hills SVG artwork */}
            <HeroTelecomTowerSvg className="pointer-events-none absolute right-0 top-0 hidden h-full w-[250px] object-cover opacity-95 md:block dark:opacity-55" />

            <div className="relative z-10 flex flex-col gap-5 p-5 lg:flex-row lg:items-center lg:justify-between lg:pr-[200px]">
              {/* Left: Avatar + Name + Badges + Metadata */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="relative shrink-0">
                  <Avatar className="h-16 w-16 ring-4 ring-violet-500/15 shadow-md">
                    {getCustomerProfilePictureUrl() && (
                      <AvatarImage src={getCustomerProfilePictureUrl()} alt={getCustomerFullName()} />
                    )}
                    <AvatarFallback className="bg-gradient-to-br from-[#5b3ff2] to-[#3b28cc] text-lg font-extrabold text-white">
                      {getCustomerInitials()}
                    </AvatarFallback>
                  </Avatar>
                  <span
                    className={`absolute bottom-0.5 right-0.5 h-4 w-4 rounded-full border-2 border-white dark:border-slate-900 ${
                      String(customer.status || "").toLowerCase() === "active"
                        ? "bg-emerald-500"
                        : "bg-rose-500"
                    }`}
                    title={`Status: ${customer.status}`}
                  />
                </div>

                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold uppercase tracking-tight text-slate-900 dark:text-white">
                      {getCustomerFullName()}
                    </h2>
                    {getStatusBadge(customer.status)}
                    {latestSubscription?.isTrial && (
                      <Badge className="rounded-full bg-indigo-500/15 text-indigo-700 border-0 text-[10px] font-bold dark:bg-indigo-500/25 dark:text-indigo-200">
                        TRIAL
                      </Badge>
                    )}
                    {customer.isRechargeable && (
                      <Badge className="rounded-full bg-purple-500/15 text-purple-700 border-0 text-[10px] font-bold dark:bg-purple-500/25 dark:text-purple-200">
                        RECHARGEABLE
                      </Badge>
                    )}
                    {customer.referencedById && (
                      <Badge className="rounded-full bg-cyan-500/15 text-cyan-700 border-0 text-[10px] font-bold dark:bg-cyan-500/25 dark:text-cyan-200">
                        REFERRED
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Shield className="h-3.5 w-3.5 text-violet-500" />
                      Customer ID:{" "}
                      <strong className="font-mono font-semibold text-slate-900 dark:text-white">
                        {customer.customerUniqueId || `CUST-${customer.id.toString().padStart(3, "0")}`}
                      </strong>
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <span className="inline-flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-violet-500" />
                      Username:{" "}
                      <strong className="font-mono font-semibold text-slate-900 dark:text-white">
                        {customer.connectionUsers[0]?.username || "N/A"}
                      </strong>
                    </span>
                    {customer.phoneNumber && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700">|</span>
                        <button
                          type="button"
                          onClick={() => handleOutboundCall(customer.phoneNumber)}
                          className={`inline-flex items-center gap-1 font-medium transition-colors hover:text-emerald-600 ${!voipEnabled ? "cursor-not-allowed opacity-60" : ""}`}
                        >
                          <Phone className="h-3.5 w-3.5 text-emerald-500" />
                          {customer.phoneNumber}
                        </button>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-slate-400" />
                      {customer.isp.companyName}
                      {((customer as any).branchName || (customer as any).subBranch?.name || (customer as any).branch?.name) && (
                        <> ({(customer as any).branchName || (customer as any).subBranch?.name || (customer as any).branch?.name})</>
                      )}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-violet-500" />
                      {customer.fullAddress || customer.address || [customer.street, (customer as any).city, customer.district, customer.state].filter(Boolean).join(", ") || "N/A"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right-Center: 3 Structured Stat Columns (Fiber Package | Duration | Monthly Charge) */}
              <div className="grid grid-cols-1 gap-4 border-t border-slate-200/70 pt-4 sm:grid-cols-3 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0 dark:border-slate-800">
                <div className="flex items-start gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600 dark:bg-violet-950/70 dark:text-violet-300">
                    <Wifi className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Fiber Package</div>
                    <div className="truncate text-sm font-extrabold text-slate-900 dark:text-white" title={customer.subscribedPkg?.packageName || "Not subscribed"}>
                      {customer.subscribedPkg?.packageName || "Not subscribed"}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      ({customer.subscribedPkg?.packagePlanDetails?.downSpeed || "—"} Mbps)
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 sm:border-l sm:border-slate-200/70 sm:pl-4 dark:sm:border-slate-800">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600 dark:bg-violet-950/70 dark:text-violet-300">
                    <Calendar className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Duration</div>
                    <div className="truncate text-sm font-extrabold capitalize text-slate-900 dark:text-white">
                      {customer.subscribedPkg?.packageDuration || "N/A"}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {latestSubscription?.isTrial
                        ? "(Trial)"
                        : latestSubscription?.planEnd
                          ? `${daysUntilExpiry}d remaining`
                          : "(Standard)"}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 sm:border-l sm:border-slate-200/70 sm:pl-4 dark:sm:border-slate-800">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600 dark:bg-violet-950/70 dark:text-violet-300">
                    <CreditCard className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Package Charge</div>
                    <div className="truncate text-sm font-extrabold text-violet-700 dark:text-violet-300">
                      {formatPrice((customer.subscribedPkg as any)?.renewAmountWithTax ?? customer.subscribedPkg?.price ?? 0)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {dueAmount > 0 ? `Due: ${formatPrice(dueAmount)}` : "Paid / Clear"}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div data-profile-workspace="true" className="app-profile-workspace min-w-0">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="app-profile-tabs w-full flex overflow-x-auto justify-start h-auto p-1 rounded-lg bg-gradient-to-r from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-700 scrollbar-none">
              {canSeeTabOverview && <TabsTrigger value="overview" className="flex-1 flex-shrink-0"><User className="mr-2 h-4 w-4" />Overview</TabsTrigger>}
              {canSeeTabBilling && <TabsTrigger value="billing" className="flex-1 flex-shrink-0"><CreditCard className="mr-2 h-4 w-4" />Billing</TabsTrigger>}
              {canSeeTabDevices && <TabsTrigger value="devices" className="flex-1 flex-shrink-0"><Wifi className="mr-2 h-4 w-4" />Devices</TabsTrigger>}
              {canSeeTabUsage && <TabsTrigger value="usage" className="flex-1 flex-shrink-0"><BarChart className="mr-2 h-4 w-4" />Usage</TabsTrigger>}
              {canSeeTabRealtime && <TabsTrigger value="realtime" className="flex-1 flex-shrink-0"><Activity className="mr-2 h-4 w-4" />Realtime Usage</TabsTrigger>}
              {canSeeTabDocuments && <TabsTrigger value="documents" className="flex-1 flex-shrink-0"><FileText className="mr-2 h-4 w-4" />Documents</TabsTrigger>}
              {canSeeTabRadius && <TabsTrigger value="radius" className="flex-1 flex-shrink-0"><Key className="mr-2 h-4 w-4" />Radius Login</TabsTrigger>}
              {canSeeTabNettv && <TabsTrigger value="nettv" className="flex-1 flex-shrink-0"><Tv className="mr-2 h-4 w-4" />NetTV</TabsTrigger>}
              {canSeeTabAccounting && <TabsTrigger value="accounting" className="flex-1 flex-shrink-0"><CreditCard className="mr-2 h-4 w-4" />Accounting</TabsTrigger>}
              {canSeeTabSupport && <TabsTrigger value="support" className="flex-1 flex-shrink-0"><LifeBuoy className="mr-2 h-4 w-4" />Support</TabsTrigger>}
              {canSeeTabNotes && <TabsTrigger value="notes" className="flex-1 flex-shrink-0"><StickyNote className="mr-2 h-4 w-4" />Notes{customerNotes.length > 0 ? ` (${customerNotes.length})` : ""}</TabsTrigger>}
              {canSeeTabAudit && <TabsTrigger value="audit" className="flex-1 flex-shrink-0"><History className="mr-2 h-4 w-4" />Audit Logs</TabsTrigger>}
              {canSeeTabSmsLogs && <TabsTrigger value="sms-logs" className="flex-1 flex-shrink-0"><Mail className="mr-2 h-4 w-4" />SMS Logs</TabsTrigger>}
            </TabsList>

            <TabsContent value="overview" className="app-profile-overview flex flex-col gap-5">
              {/* ROW 1: 4 Signature KPI Cards — 100% Real Data */}
              {(() => {
                const liveSess = activeSessions[0]
                const liveUp = Number(customer.radiusAccounting?.sessionUpload || 0) || (Number(liveSess?.acctinputoctets || liveSess?.inputOctets || 0) + Number(liveSess?.acctinputoctets64 || 0))
                const liveDown = Number(customer.radiusAccounting?.sessionDownload || 0) || (Number(liveSess?.acctoutputoctets || liveSess?.outputOctets || 0) + Number(liveSess?.acctoutputoctets64 || 0))

                // Real current-month / 30-day usage aggregated from RADIUS accounting sessions
                const nowMs = Date.now()
                const monthStartMs = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime()
                let monthBytes = 0
                const last7DaysUsage: number[] = [0, 0, 0, 0, 0, 0, 0]
                for (const s of overviewRadiusSessions) {
                  const tsStr = s.acctstoptime || s.acctupdatetime || s.acctstarttime
                  if (!tsStr) continue
                  const ts = new Date(tsStr).getTime()
                  if (!Number.isFinite(ts)) continue
                  const bytes = Math.max(0, Number(s.acctoutputoctets || 0)) + Math.max(0, Number(s.acctinputoctets || 0))
                  if (ts >= monthStartMs) monthBytes += bytes
                  const daysAgo = Math.floor((nowMs - ts) / 86400000)
                  if (daysAgo >= 0 && daysAgo < 7) {
                    last7DaysUsage[6 - daysAgo] += bytes / (1024 * 1024 * 1024)
                  }
                }
                const effectiveMonthBytes = monthBytes > 0 ? monthBytes : (liveUp + liveDown)
                const totalMonthGb = (effectiveMonthBytes / (1024 * 1024 * 1024)).toFixed(2)
                const dataLimit = customer.subscribedPkg?.packagePlanDetails?.dataLimit
                const isStatusActive = String(customer.status || "").toLowerCase() === "active"
                const parseNum = (v: unknown): number | null => {
                  if (v === null || v === undefined || v === "") return null
                  if (typeof v === "number") return Number.isFinite(v) ? v : null
                  const m = String(v).match(/-?\d+(?:\.\d+)?/)
                  return m ? (Number.isFinite(parseFloat(m[0])) ? parseFloat(m[0]) : null) : null
                }
                const rxNum = parseNum(customer.rxPower) ?? parseNum(overviewOltPower?.ontRxPower)
                const txNum = parseNum(customer.txPower) ?? parseNum(overviewOltPower?.txPower)
                const signalGrade = rxNum === null ? "N/A" : rxNum >= -24 ? "Good" : rxNum >= -27 ? "Warning" : "Critical"
                const signalBadgeCls =
                  signalGrade === "Good"
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : signalGrade === "Warning"
                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      : signalGrade === "Critical"
                        ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                        : "bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300"

                return (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      {/* Card 1: Subscription Status */}
                      <div className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200/70 bg-white/95 p-4 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
                        <div className="flex items-center gap-3 min-w-0">
                          <KpiGlowBadge tone="purple">
                            <Users className="h-5 w-5" />
                          </KpiGlowBadge>
                          <div className="min-w-0">
                            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Subscription Status</div>
                            <div className={`text-xl font-extrabold capitalize tracking-tight ${isStatusActive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                              {latestSubscription?.isPaused ? "Paused" : customer.status || "Inactive"}
                            </div>
                            <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              Since {formatDate(latestSubscription?.planStart || customer.createdAt)}
                            </div>
                          </div>
                        </div>
                        <KpiSparklineSvg tone={isStatusActive ? "emerald" : "rose"} />
                      </div>

                      {/* Card 2: Connection Type */}
                      <div className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200/70 bg-white/95 p-4 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
                        <div className="flex items-center gap-3 min-w-0">
                          <KpiGlowBadge tone="teal">
                            <Wifi className="h-5 w-5" />
                          </KpiGlowBadge>
                          <div className="min-w-0">
                            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Connection Type</div>
                            <div className="flex items-center gap-1.5 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                              <span className="truncate">{formatConnectionType(getConnectionType())}</span>
                            </div>
                            <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                              <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                              <span>{customer.subscribedPkg?.packagePlanDetails?.downSpeed || "—"} Mbps</span>
                            </div>
                          </div>
                        </div>
                        <KpiSparklineSvg tone="sky" />
                      </div>

                      {/* Card 3: Total Usage (This Month — real RADIUS accounting sum) */}
                      <div className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200/70 bg-white/95 p-4 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
                        <div className="flex items-center gap-3 min-w-0">
                          <KpiGlowBadge tone="sky">
                            <BarChart3 className="h-5 w-5" />
                          </KpiGlowBadge>
                          <div className="min-w-0">
                            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Usage (This Month)</div>
                            <div className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                              {totalMonthGb} GB
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {dataLimit && dataLimit > 0 ? `of ${dataLimit} GB` : `${overviewRadiusSessions.length} RADIUS session${overviewRadiusSessions.length === 1 ? "" : "s"}`}
                            </div>
                          </div>
                        </div>
                        <KpiSparklineSvg tone="violet" values={last7DaysUsage} />
                      </div>

                      {/* Card 4: Optical Signal */}
                      <div className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200/70 bg-white/95 p-4 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
                        <div className="flex items-center gap-3 min-w-0">
                          <KpiGlowBadge tone="amber">
                            <Activity className="h-5 w-5" />
                          </KpiGlowBadge>
                          <div className="min-w-0">
                            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Optical Signal</div>
                            <div className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                              {rxNum !== null ? `${rxNum.toFixed(2)} dBm` : "N/A"}
                            </div>
                            <span className={`mt-0.5 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${signalBadgeCls}`}>
                              {signalGrade}
                            </span>
                          </div>
                        </div>
                        <OpticalSignalBarsSvg rxPower={rxNum} />
                      </div>
                    </div>

                    {/* ROW 2: 100% Real Traffic Analytics | Real Optical Telemetry | Real Recent Activity */}
                    <CustomerProfileAnalyticsRow
                      rxPower={rxNum}
                      txPower={txNum}
                      oltPowerData={overviewOltPower}
                      radiusSessions={overviewRadiusSessions}
                      loadingTraffic={loadingOverviewTraffic}
                      auditLogs={auditLogs}
                      orders={customer.orders || []}
                      subscriptions={customer.customerSubscriptions || []}
                      customerStatus={customer.status}
                      customerCreatedAt={customer.createdAt}
                      formatDate={formatDate}
                      formatPrice={formatPrice}
                      onViewAllActivity={() => setActiveTab("audit")}
                      onViewUsageTab={() => setActiveTab("usage")}
                    />
                  </>
                )
              })()}

              {/* ROW 3: Account Details | Subscription & Billing | Connection Information */}
              <div data-profile-section="row-1" className="app-profile-grid-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
                {/* 1. Account Details */}
                <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-white/95 p-5 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
                  <div>
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Account Details</h3>
                      </div>
                      {canEditCustomerDetails && (
                        <button
                          type="button"
                          onClick={openEditCustomerDialog}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-700 dark:text-violet-400"
                        >
                          Edit Details <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-col gap-4 sm:flex-row">
                      <div className="flex shrink-0 flex-col items-center gap-2.5 sm:w-24">
                        <Avatar className="h-20 w-20 ring-4 ring-violet-500/15">
                          {getCustomerProfilePictureUrl() && (
                            <AvatarImage src={getCustomerProfilePictureUrl()} alt={getCustomerFullName()} />
                          )}
                          <AvatarFallback className="bg-violet-100 text-lg font-extrabold text-violet-700 dark:bg-violet-950/70 dark:text-violet-200">
                            {getCustomerInitials()}
                          </AvatarFallback>
                        </Avatar>
                        {canEditProfile && (
                          <Button type="button" size="sm" variant="outline" className="h-7 rounded-lg px-2.5 text-[11px] font-semibold" onClick={openIdentityDialog}>
                            ID &amp; PAN
                          </Button>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                          <span className="text-slate-500 dark:text-slate-400">Customer ID:</span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white truncate">{customer.customerUniqueId || `CUST-${customer.id.toString().padStart(3, "0")}`}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                          <span className="text-slate-500 dark:text-slate-400">Primary Username:</span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">{customer.connectionUsers.length > 0 ? customer.connectionUsers[0].username : "N/A"}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                          <span className="text-slate-500 dark:text-slate-400">Full Name:</span>
                          <span className="font-bold text-slate-900 dark:text-white text-right truncate">{getCustomerFullName()}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                          <span className="text-slate-500 dark:text-slate-400">Email Address:</span>
                          <span className="font-semibold text-violet-600 dark:text-violet-400 truncate">{customer.email || "N/A"}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                          <span className="text-slate-500 dark:text-slate-400">Phone Number:</span>
                          <button type="button" className={`font-bold text-slate-900 dark:text-white hover:text-emerald-600 ${!voipEnabled ? "cursor-not-allowed opacity-60" : ""}`} onClick={() => handleOutboundCall(customer.phoneNumber)}>
                            {customer.phoneNumber}
                          </button>
                        </div>
                        {customer.secondaryPhone && (
                          <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                            <span className="text-slate-500 dark:text-slate-400">Secondary Phone:</span>
                            <button type="button" className={`font-semibold text-slate-800 dark:text-slate-200 hover:text-emerald-600 ${!voipEnabled ? "cursor-not-allowed opacity-60" : ""}`} onClick={() => handleOutboundCall(customer.secondaryPhone)}>
                              {customer.secondaryPhone}
                            </button>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                          <span className="text-slate-500 dark:text-slate-400">ID / PAN:</span>
                          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{customer.idNumber || "N/A"} / {customer.panNo || "N/A"}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                          <span className="text-slate-500 dark:text-slate-400">Account Status:</span>
                          <span>{getStatusBadge(customer.status)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 py-1">
                          <span className="text-slate-500 dark:text-slate-400">Last Updated:</span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">{formatDate(customer.updatedAt)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Subscription & Billing */}
                <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-white/95 p-5 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
                  <div>
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CreditCard className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Subscription &amp; Billing</h3>
                      </div>
                      <Badge className={`rounded-full border-0 text-[10px] font-bold ${latestSubscription?.isPaused ? "bg-amber-500/15 text-amber-700" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"}`}>
                        {latestSubscription?.isPaused ? "Paused" : latestSubscription?.isTrial ? "Trial Package" : "Active Package"}
                      </Badge>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">Current Package:</span>
                        <span className="font-bold text-slate-900 dark:text-white">{customer.subscribedPkg.packageName}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">Package Price (Renewal W/ Tax):</span>
                        <span className="font-extrabold text-violet-700 dark:text-violet-300">
                          {formatPrice((customer.subscribedPkg as any).renewAmountWithTax ?? customer.subscribedPkg.price)}
                        </span>
                      </div>
                      {(customer.subscribedPkg as any).initialTotalWithTax != null && (
                        <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                          <span className="text-slate-500 dark:text-slate-400">Initial Total (W/ Tax):</span>
                          <span className="font-extrabold text-violet-700 dark:text-violet-300">{formatPrice((customer.subscribedPkg as any).initialTotalWithTax)}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">Base Price (Excl. Tax):</span>
                        <span className="font-bold text-slate-900 dark:text-white">{formatPrice(customer.subscribedPkg.price)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">Billing Cycle:</span>
                        <span className="font-bold capitalize text-slate-900 dark:text-white">{customer.subscribedPkg.packageDuration}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">Subscription Type:</span>
                        <span className="font-bold text-slate-900 dark:text-white">{customer.isRechargeable ? "Rechargeable" : "Standard"}</span>
                      </div>
                      {latestSubscription && (
                        <>
                          <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                            <span className="text-slate-500 dark:text-slate-400">Plan Validity:</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {formatDate(latestSubscription.planStart)} → {formatDate(latestSubscription.planEnd)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 py-1">
                            <span className="text-slate-500 dark:text-slate-400">Days Remaining:</span>
                            <span className={`font-extrabold ${daysUntilExpiry < 7 ? "text-rose-600" : daysUntilExpiry < 30 ? "text-amber-600" : "text-emerald-600"}`}>
                              {daysUntilExpiry} days
                            </span>
                          </div>
                          {latestSubscription.isPaused && latestSubscription.pauseReason && (
                            <div className="mt-1 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
                              <strong>Pause Comment:</strong> {latestSubscription.pauseReason}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setActiveTab("billing")}
                      className="h-9 rounded-xl bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] px-4 text-xs font-semibold text-white shadow-sm hover:opacity-95"
                    >
                      View Billing History <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {/* 3. Connection Information */}
                <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-white/95 p-5 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
                  <div>
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Link className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Connection Information</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab("devices")}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-700 dark:text-violet-400"
                      >
                        Devices <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">Connection Type:</span>
                        <Badge className="rounded-full bg-violet-600 text-white border-0 text-[10px] font-bold px-2.5">
                          {formatConnectionType(getConnectionType())}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">Provisioning Status:</span>
                        <Badge className={`rounded-full border-0 text-[10px] font-bold px-2.5 ${String(getProvisioningStatus()).toLowerCase() === "active" ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"}`}>
                          {String(getProvisioningStatus()).toUpperCase()}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">Device Model:</span>
                        <span className="font-bold text-slate-900 dark:text-white">{getDeviceModel()}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">MAC Address:</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">{getMacAddress()}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">Assigned Package:</span>
                        <span className="font-bold text-slate-900 dark:text-white truncate max-w-[190px]" title={customer.packagePrice?.packageName || "N/A"}>
                          {customer.packagePrice?.packageName || "N/A"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">ONT Status (ACS):</span>
                        <Badge className={`rounded-full border-0 text-[10px] font-bold px-2.5 ${String(customer.ontRealtimeStatus || "").toLowerCase() === "online" ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"}`}>
                          {String(customer.ontRealtimeStatus || "Offline").toUpperCase()}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">Optical Power (RX / TX):</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {customer.rxPower !== null && customer.rxPower !== undefined ? `Rx: ${Number(customer.rxPower).toFixed(2)} dBm` : "Rx: N/A"}
                          {" / "}
                          {customer.txPower !== null && customer.txPower !== undefined ? `Tx: ${Number(customer.txPower).toFixed(2)} dBm` : "Tx: N/A"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 py-1">
                        <span className="text-slate-500 dark:text-slate-400">Radius Link:</span>
                        <Badge className={`rounded-full border-0 text-[10px] font-bold px-2.5 ${(String(customer.radiusRealtimeStatus || "").toLowerCase() === "online" || activeSessions.length > 0) ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"}`}>
                          {(String(customer.radiusRealtimeStatus || "").toLowerCase() === "online" || activeSessions.length > 0) ? "ONLINE" : String(customer.radiusRealtimeStatus || "Offline").toUpperCase()}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ROW 4: Complete Unified Network Infrastructure (OLT + Splitter + VLANs) | RADIUS Session Info | Kashtrix Fiber Optic Banner */}
              <div data-profile-section="network" className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* 1. Complete Network Infrastructure Card (All real OLT / Splitter / VLAN details — no duplication!) */}
                <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-white/95 p-5 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Network className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Network Infrastructure</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const primaryOnt = customer.devices.find((d) => d.deviceType === "ONT") || customer.devices[0]
                          setSelectedMacForOlt(primaryOnt?.macAddress || "")
                          setSelectedSerialForOlt(primaryOnt?.serialNumber || primaryOnt?.ponSerial || "")
                          setOltFinderOpen(true)
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-violet-100/80 px-2 py-0.5 text-[11px] font-semibold text-violet-700 hover:bg-violet-200/70 dark:bg-violet-950/60 dark:text-violet-300"
                      >
                        <Search className="h-3 w-3" /> Find OLT
                      </button>
                      <button
                        type="button"
                        onClick={() => router.push("/fiber/map")}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-700 dark:text-violet-400"
                      >
                        View Topology <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {/* OLT & Splitter side-by-side real data */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded-xl border border-violet-100 bg-violet-50/45 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                        <div className="flex items-start gap-2.5">
                          <OltChassisIconSvg className="h-10 w-10" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">OLT</span>
                              {olt && (
                                <Badge className={`rounded-full border-0 px-1.5 py-0 text-[9px] font-bold ${String(olt.status || "").toLowerCase() === "online" ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"}`}>
                                  {olt.status}
                                </Badge>
                              )}
                            </div>
                            <div className="truncate text-xs font-extrabold text-slate-900 dark:text-white" title={olt?.name || "Unassigned"}>
                              {olt?.name || "Unassigned"}
                            </div>
                            {olt ? (
                              <div className="mt-1 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                                <div>{olt.vendor} {olt.model} · <span className="font-mono">{olt.ipAddress}</span></div>
                                <div>
                                  PON: <strong>{olt.totalPorts > 0 ? Math.min(olt.usedPorts || 0, olt.totalPorts) : (olt.usedPorts || 0)}/{olt.totalPorts || 0}</strong>
                                  {Number(olt.totalSubscribers || 0) > 0 && <> · ONTs: <strong>{olt.activeSubscribers || 0}/{olt.totalSubscribers}</strong></>}
                                </div>
                                {serviceDetail?.oltPort && (
                                  <div className="font-mono text-violet-700 dark:text-violet-300">OLT Port: {serviceDetail.oltPort}</div>
                                )}
                              </div>
                            ) : (
                              <div className="mt-1 text-[11px] text-slate-500">No OLT assigned</div>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-violet-100 bg-violet-50/45 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                        <div className="flex items-center justify-between gap-1">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                            <Split className="h-3 w-3" /> Splitter
                          </span>
                          {splitter && (
                            <Badge className={`rounded-full border-0 px-1.5 py-0 text-[9px] font-bold ${splitter.status === "active" ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"}`}>
                              {splitter.status}
                            </Badge>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-xs font-extrabold text-slate-900 dark:text-white" title={splitter?.name || "N/A"}>
                          {splitter ? (splitter.name || splitter.splitterId) : "Not Assigned"}
                        </div>
                        {splitter ? (
                          <div className="mt-1 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                            <div>
                              Ratio: <strong>{splitter.splitRatio}</strong> · Type: <strong>{splitter.splitterType || "PLC"}</strong>
                            </div>
                            <div>
                              Ports: <strong>{splitter.availablePorts}/{splitter.portCount}</strong> avail
                              {serviceDetail?.splitterPort && <> · Port <strong>{serviceDetail.splitterPort}</strong></>}
                            </div>
                            {splitter.location?.site && <div className="truncate">Site: {splitter.location.site}</div>}
                          </div>
                        ) : (
                          <div className="mt-1 text-[11px] text-slate-500">No splitter linked</div>
                        )}
                      </div>
                    </div>

                    {/* Configured VLANs with GEM Index & Status */}
                    {vlanDetails.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        {vlanDetails.map((vlan) => (
                          <div
                            key={vlan.id}
                            className="inline-flex items-center gap-2 rounded-lg border border-violet-200/80 bg-white px-2.5 py-1 text-[11px] shadow-2xs dark:border-slate-700 dark:bg-slate-900"
                          >
                            <span className="font-bold text-violet-700 dark:text-violet-300">VLAN {vlan.vlanId}</span>
                            <span className="font-medium text-slate-700 dark:text-slate-300">{vlan.name}</span>
                            {vlan.gemIndex && (
                              <span className="rounded bg-violet-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-violet-700 dark:bg-violet-950/70 dark:text-violet-300">
                                GEM {vlan.gemIndex}
                              </span>
                            )}
                            <span className={`h-1.5 w-1.5 rounded-full ${vlan.status === "active" ? "bg-emerald-500" : "bg-rose-500"}`} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. RADIUS Session Info */}
                {(() => {
                  const liveSess = activeSessions[0]
                  const isOnline = String(customer.radiusAccounting?.status || "").toLowerCase() === "online" || Boolean(liveSess)
                  const uploadBytes = Number(customer.radiusAccounting?.sessionUpload || 0) || (Number(liveSess?.acctinputoctets || liveSess?.inputOctets || 0) + Number(liveSess?.acctinputoctets64 || 0))
                  const downloadBytes = Number(customer.radiusAccounting?.sessionDownload || 0) || (Number(liveSess?.acctoutputoctets || liveSess?.outputOctets || 0) + Number(liveSess?.acctoutputoctets64 || 0))
                  const nasIp = (customer.radiusAccounting?.nasIp && customer.radiusAccounting.nasIp !== "N/A") ? customer.radiusAccounting.nasIp : (liveSess?.nasipaddress || liveSess?.nasIpAddress || "N/A")
                  const framedIp = (customer.radiusAccounting?.framedIp && customer.radiusAccounting.framedIp !== "N/A") ? customer.radiusAccounting.framedIp : (liveSess?.framedipaddress || liveSess?.framedIpAddress || "N/A")
                  const duration = Number(customer.radiusAccounting?.onlineDuration || 0) || Number(liveSess?.acctsessiontime || liveSess?.sessionTime || 0)
                  const fmtB = (b: number) => {
                    if (!b || b <= 0) return "0 B"
                    const sizes = ["B", "KB", "MB", "GB", "TB"]
                    const i = Math.floor(Math.log(b) / Math.log(1024))
                    return `${(b / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`
                  }

                  return (
                    <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-white/95 p-5 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-4">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Server className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">RADIUS Session Info</h3>
                        </div>
                        <Badge className="rounded-full border-0 bg-emerald-500/15 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          Active Sessions: {activeSessions.length}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-100 dark:border-slate-800/80">
                            <span className="text-slate-500 dark:text-slate-400">Session Status:</span>
                            <Badge className={`rounded-full border-0 text-[10px] font-bold px-2 ${isOnline ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"}`}>
                              {isOnline ? "ONLINE" : "OFFLINE"}
                            </Badge>
                          </div>
                          <div className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-100 dark:border-slate-800/80">
                            <span className="text-slate-500 dark:text-slate-400">Upload / Download:</span>
                            <span className="font-mono font-bold text-slate-900 dark:text-white">{fmtB(uploadBytes)} / {fmtB(downloadBytes)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-100 dark:border-slate-800/80">
                            <span className="text-slate-500 dark:text-slate-400">NAS IP:</span>
                            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{nasIp}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 py-0.5">
                            <span className="text-slate-500 dark:text-slate-400">Framed IP / Uptime:</span>
                            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {framedIp !== "N/A" ? (
                                <a href={`http://${framedIp}`} target="_blank" rel="noopener noreferrer" className="text-violet-600 hover:underline dark:text-violet-400">
                                  {framedIp}
                                </a>
                              ) : "N/A"}
                              {duration > 0 ? ` · ${formatDuration(duration)}` : ""}
                            </span>
                          </div>
                        </div>
                        <RadiusTrendGraphicSvg online={isOnline} />
                      </div>
                    </div>
                  )
                })()}

                {/* 3. Kashtrix Next Generation ISP Platform Fiber Optic Banner */}
                <div className="lg:col-span-3 flex">
                  <div className="w-full">
                    <FiberOpticPlatformBanner
                      ispName="Kashtrix"
                      onLearnMore={() => router.push("/fiber/map")}
                    />
                  </div>
                </div>
              </div>

              {/* ROW 5: Modernized Service Info | Provisioned Services | Package Details */}
              <div data-profile-section="row-2" className="app-profile-grid-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
                {/* Service Information */}
                <div className="rounded-2xl border border-violet-200/70 bg-white/95 p-5 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
                  <div className="mb-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Service Information</h3>
                    </div>
                    {customer.leadId && (
                      <button
                        type="button"
                        onClick={() => router.push(`/leads/edit/${customer.leadId}`)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-700 dark:text-violet-400"
                      >
                        Edit Lead <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">ISP Provider:</span>
                      <span className="font-bold text-slate-900 dark:text-white">{customer.isp.companyName}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">Organization:</span>
                      <span className="font-semibold text-slate-900 dark:text-white text-right">
                        {(customer as any).organizationName || (customer as any).subBranch?.parent?.name || (customer as any).branch?.parent?.name || (customer as any).branch?.name || "N/A"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">Branch:</span>
                      <span className="font-semibold text-slate-900 dark:text-white text-right">
                        {(customer as any).branchName || (customer as any).subBranch?.name || (customer as any).branch?.name || "N/A"}
                      </span>
                    </div>
                    {customer.membership && (
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">Membership:</span>
                        <span className="font-bold text-slate-900 dark:text-white">{customer.membership.name} ({customer.membership.code})</span>
                      </div>
                    )}
                    {customer.installedBy && (
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">Installed By:</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{customer.installedBy.name}</span>
                      </div>
                    )}
                    {customer.referencedBy && (
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">Referred By:</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{customer.referencedBy.firstName} {customer.referencedBy.lastName}</span>
                      </div>
                    )}
                    {customer.existingISP && (
                      <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-slate-500 dark:text-slate-400">Previous ISP:</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{customer.existingISP.name}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">Lead ID:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">{customer.leadId || "N/A"}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1">
                      <span className="text-slate-500 dark:text-slate-400">Reference Status:</span>
                      <Badge variant="outline" className="rounded-full text-[10px] font-bold">
                        {customer.referencedById ? "Referred" : "Direct"}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Provisioned Services */}
                <div className="rounded-2xl border border-violet-200/70 bg-white/95 p-5 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
                  <div className="mb-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Zap className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Provisioned Services</h3>
                    </div>
                    <Badge className={`rounded-full border-0 text-[10px] font-bold px-2.5 ${String(getProvisioningStatus()).toLowerCase() === "active" ? "bg-emerald-500 text-white" : "bg-amber-500 text-white"}`}>
                      {formatConnectionType(getConnectionType())} · {String(getProvisioningStatus()).toUpperCase()}
                    </Badge>
                  </div>

                  <div className="space-y-2.5">
                    {provisionedServices.map((service) => {
                      const Icon = service.icon
                      return (
                        <div key={service.label} className="flex items-center justify-between gap-3 rounded-xl border border-violet-100/80 bg-violet-50/35 p-3 transition-colors hover:bg-violet-50/70 dark:border-slate-800 dark:bg-slate-800/40">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${service.provisioned ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : "bg-amber-500/15 text-amber-600 dark:text-amber-300"}`}>
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white">{service.label}</div>
                              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{service.detail}</div>
                            </div>
                          </div>
                          <Badge className={`shrink-0 rounded-full border-0 text-[10px] font-bold px-2.5 ${service.provisioned ? "bg-violet-600 text-white" : "bg-amber-500 text-white"}`}>
                            {service.status}
                          </Badge>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Package Details */}
                <div className="rounded-2xl border border-violet-200/70 bg-white/95 p-5 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
                  <div className="mb-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Package className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Package Details</h3>
                    </div>
                    <Badge className={`rounded-full border-0 text-[10px] font-bold px-2.5 ${customer.subscribedPkg?.isActive ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"}`}>
                      {customer.subscribedPkg?.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">Plan Name:</span>
                      <span className="font-bold text-slate-900 dark:text-white">{customer.subscribedPkg?.packagePlanDetails?.planName || "N/A"}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">Plan Code:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">{customer.subscribedPkg?.packagePlanDetails?.planCode || "N/A"}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">Download / Upload:</span>
                      <span className="font-bold text-violet-700 dark:text-violet-300">
                        {customer.subscribedPkg?.packagePlanDetails?.downSpeed || "N/A"} / {customer.subscribedPkg?.packagePlanDetails?.upSpeed || "N/A"} Mbps
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">Data Limit:</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {customer.subscribedPkg?.packagePlanDetails?.dataLimit === 0 ? "Unlimited" : customer.subscribedPkg?.packagePlanDetails?.dataLimit ? `${customer.subscribedPkg.packagePlanDetails.dataLimit} GB` : "N/A"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">Device Limit:</span>
                      <span className="font-bold text-slate-900 dark:text-white">{customer.subscribedPkg?.packagePlanDetails?.deviceLimit ?? "N/A"} devices</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">Duration:</span>
                      <span className="font-bold text-slate-900 dark:text-white">{customer.subscribedPkg?.packageDuration || "N/A"}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1">
                      <span className="text-slate-500 dark:text-slate-400">Reference ID:</span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[180px]" title={customer.subscribedPkg?.referenceId || "N/A"}>
                        {customer.subscribedPkg?.referenceId || "N/A"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ROW 6: Modernized Location | Subscriber Portal Login | RADIUS Credentials */}
              <div data-profile-section="location" className="app-profile-grid-2 grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-violet-200/70 bg-white/95 p-5 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
                  <div className="mb-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Location Information</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => router.push("/fiber/map")}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-700 dark:text-violet-400"
                    >
                      Open Map <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">Street / Address:</span>
                      <span className="font-bold text-slate-900 dark:text-white text-right">{customer.street || customer.fullAddress || customer.address || "N/A"}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">District:</span>
                      <span className="font-bold text-slate-900 dark:text-white">{customer.district || "N/A"}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1">
                      <span className="text-slate-500 dark:text-slate-400">State / Province:</span>
                      <span className="font-bold capitalize text-slate-900 dark:text-white">{customer.state || "N/A"}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-violet-200/70 bg-white/95 p-5 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
                  <div className="mb-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Subscriber Portal Login</h3>
                    </div>
                    <Badge className={`rounded-full border-0 text-[10px] font-bold px-2.5 ${customer.portalUser?.status === "active" ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"}`}>
                      {customer.portalUser ? (customer.portalUser.status === "active" ? "Active" : "Inactive") : "No Login Account"}
                    </Badge>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between rounded-xl border border-violet-100/80 bg-violet-50/35 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40">
                      <span className="text-slate-500 dark:text-slate-400">Portal Username / Email:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">{getPortalLoginIdentifier(customer.portalUser?.email || getFallbackPortalEmail(customer))}</span>
                    </div>
                    {customer.portalUser ? (
                      <div className="flex items-center justify-between rounded-xl border border-violet-100/80 bg-violet-50/35 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40">
                        <span className="text-slate-500 dark:text-slate-400">Password Hash:</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-slate-600 dark:text-slate-400">
                            {showPortalPassword ? "Hashed in database" : "••••••••"}
                          </span>
                          <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => setShowPortalPassword((prev) => !prev)}>
                            {showPortalPassword ? <EyeOff className="h-3.5 w-3.5 text-muted-foreground" /> : <Eye className="h-3.5 w-3.5 text-muted-foreground" />}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between rounded-xl border border-violet-100/80 bg-violet-50/35 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40">
                        <span className="text-slate-500 dark:text-slate-400">Default Password:</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">{customer.customerUniqueId?.toLowerCase().replace(/\s+/g, "") || "N/A"}</span>
                      </div>
                    )}
                    <div className="flex justify-end pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setNewPortalEmail(getPortalLoginIdentifier(customer.portalUser?.email || getFallbackPortalEmail(customer)))
                          setNewPortalPassword("")
                          setPortalPasswordOpen(true)
                        }}
                        className="h-8 rounded-xl border-violet-200 text-xs font-semibold text-violet-700 hover:bg-violet-50 dark:border-slate-700 dark:text-violet-300"
                      >
                        <Key className="mr-1.5 h-3.5 w-3.5" />
                        {customer.portalUser ? "Edit Portal Login" : "Create Portal Account"}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              <div data-profile-section="billing-controls">
                <CustomerBillingManagement customer={customer} refreshCustomer={fetchCustomerData} controlsOnly />
              </div>

              <div data-profile-section="credentials" className="app-profile-grid-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                <ProfileSectionCard
                  icon={<Key className="h-4 w-4" />}
                  title="RADIUS / PPPoE Credentials"
                  subtitle="Subscriber dial-in accounts synchronized with FreeRADIUS"
                  badge={`${customer.connectionUsers.length} account${customer.connectionUsers.length === 1 ? "" : "s"}`}
                  badgeTone="violet"
                >
                  <div className="space-y-2.5">
                    {customer.connectionUsers.length > 0 ? (
                      customer.connectionUsers.map((connectionUser) => (
                        <div key={connectionUser.id} className="rounded-xl p-3.5 transition-colors border border-violet-100/90 bg-violet-50/25 hover:border-violet-300/80 dark:border-slate-800 dark:bg-slate-800/35">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <User className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                              <span className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100">{connectionUser.username}</span>
                            </div>
                            <Badge variant={connectionUser.isActive ? "default" : "secondary"}>
                              {connectionUser.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <Key className="h-3.5 w-3.5 text-slate-400" />
                            <span className="text-slate-500">Password:</span>
                            <span className="font-mono text-xs bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-700 px-2 py-0.5 rounded-lg">
                              {visiblePasswords[connectionUser.id] ? connectionUser.password : "••••••••"}
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0"
                              onClick={() => setVisiblePasswords(prev => ({
                                ...prev,
                                [connectionUser.id]: !prev[connectionUser.id]
                              }))}
                            >
                              {visiblePasswords[connectionUser.id] ? (
                                <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                              ) : (
                                <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                              )}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 rounded-lg border-violet-200 px-2.5 text-xs font-semibold"
                              onClick={() => openRadiusPasswordDialog(connectionUser)}
                            >
                              Change
                            </Button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-xs text-slate-500">No connection users saved.</div>
                    )}
                  </div>
                </ProfileSectionCard>
              </div>
            </TabsContent>

            <TabsContent value="billing" className="space-y-4">
              <ProfileTabBanner
                icon={<CreditCard className="h-5 w-5" />}
                tone="purple"
                title="Billing, Invoices &amp; Subscriptions"
                description="Manage customer invoices, payments, adjustments, renewals, and subscription lifecycle"
                stats={[
                  { label: "Total Billed", value: formatPrice(invoiceAmount), tone: "violet" },
                  { label: "Total Paid", value: formatPrice(totalPaid), tone: "emerald" },
                  { label: "Due", value: formatPrice(dueAmount), tone: dueAmount > 0 ? "rose" : "emerald" },
                  { label: "Expiry", value: latestSubscription ? `${daysUntilExpiry}d` : "N/A", tone: daysUntilExpiry < 7 ? "rose" : "default" },
                ]}
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    {canCreateInvoice && (
                      <Button size="sm" variant="outline" className="h-8 rounded-xl border-violet-200 text-xs font-semibold" onClick={() => setCreateInvoiceOpen(true)}>
                        <FileText className="mr-1.5 h-3.5 w-3.5 text-violet-600" /> Create Invoice
                      </Button>
                    )}
                    {canRenewPackage && (
                      <Button size="sm" className="h-8 rounded-xl bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] text-xs font-semibold text-white" onClick={() => setRenewPackageOpen(true)}>
                        <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Renew Package
                      </Button>
                    )}
                  </div>
                }
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <ProfileKpiCard
                  icon={<FileText className="h-5 w-5" />}
                  tone="purple"
                  label="Total Invoiced"
                  value={formatPrice(invoiceAmount)}
                  subtitle={`${(customer.orders || []).length} total orders`}
                  sparkTone="violet"
                  sparkValues={(customer.orders || []).slice(0, 7).reverse().map((o) => Number(o.totalAmount || 0))}
                />
                <ProfileKpiCard
                  icon={<CheckCircle2 className="h-5 w-5" />}
                  tone="teal"
                  label="Total Paid"
                  value={formatPrice(totalPaid)}
                  valueClassName="text-emerald-600 dark:text-emerald-400"
                  subtitle="Collected payments"
                  sparkTone="emerald"
                  sparkValues={(customer.orders || []).slice(0, 7).reverse().map((o) => (o.isPaid ? Number(o.totalAmount || 0) : 0))}
                />
                <ProfileKpiCard
                  icon={<AlertCircle className="h-5 w-5" />}
                  tone="amber"
                  label="Balance Due"
                  value={formatPrice(dueAmount)}
                  valueClassName={dueAmount > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}
                  subtitle={latestOrder ? `Due: ${formatDate(latestOrder.packageEnd)}` : "Settled"}
                  sparkTone={dueAmount > 0 ? "rose" : "emerald"}
                />
                <ProfileKpiCard
                  icon={<Calendar className="h-5 w-5" />}
                  tone="sky"
                  label="Plan Expiry"
                  value={latestSubscription ? formatDate(latestSubscription.planEnd) : "N/A"}
                  valueClassName="text-base text-slate-900 dark:text-white"
                  subtitle={latestSubscription ? `${daysUntilExpiry} days remaining` : "No active plan"}
                  sparkTone="sky"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <ProfileSectionCard
                  icon={<CreditCard className="h-4 w-4" />}
                  title="Billing Summary"
                  badge={dueAmount > 0 ? "Balance Due" : "Paid / Clear"}
                  badgeTone={dueAmount > 0 ? "rose" : "emerald"}
                >
                  <div className="space-y-4">
                    <div className="space-y-0.5">
                      <ProfileDetailRow label="Invoice Amount:" value={formatPrice(invoiceAmount)} highlight mono />
                      <ProfileDetailRow label="Total Paid:" value={<span className="text-emerald-600 dark:text-emerald-400">{formatPrice(totalPaid)}</span>} mono />
                      <ProfileDetailRow
                        label="Due Amount:"
                        value={
                          <span className={dueAmount > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}>
                            {formatPrice(dueAmount)}
                          </span>
                        }
                        mono
                      />
                      {latestOrder && (
                        <ProfileDetailRow label="Due Date:" value={formatDate(latestOrder.packageEnd)} />
                      )}
                      <ProfileDetailRow label="Expiry Date:" value={latestSubscription ? formatDate(latestSubscription.planEnd) : "N/A"} />
                      <ProfileDetailRow label="Last Renewal:" value={formatDate(customer.updatedAt)} />
                      <ProfileDetailRow
                        label="Payment Method / Auto Renew:"
                        value={
                          <span className="inline-flex items-center gap-1.5">
                            <span>Not set</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${networkSettings.autoRenew ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
                              {networkSettings.autoRenew ? "Auto Renew ON" : "Auto Renew OFF"}
                            </span>
                          </span>
                        }
                      />
                    </div>
                    {billingPackageItems.length > 0 && (
                      <div className="border-t border-violet-100/80 pt-3 dark:border-slate-800">
                        <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Current Package Items</div>
                        <div className="space-y-1.5">
                          {billingPackageItems.map((item, index) => (
                            <div key={`${item.referenceId}-${index}`} className="flex items-center justify-between gap-4 rounded-xl border border-violet-100/70 bg-violet-50/35 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-800/40">
                              <div className="min-w-0">
                                <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">{item.name}</div>
                                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{item.referenceId}</div>
                              </div>
                              <div className="shrink-0 font-mono text-xs font-bold text-violet-700 dark:text-violet-300">{formatPrice(item.amount)}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </ProfileSectionCard>

                <ProfileSectionCard
                  icon={<Package className="h-4 w-4" />}
                  title="Subscription Details"
                  badge={customer.subscribedPkg.isActive ? "Active Package" : "Inactive"}
                  badgeTone={customer.subscribedPkg.isActive ? "emerald" : "rose"}
                >
                  <div className="space-y-3">
                    <div className="space-y-0.5">
                      <ProfileDetailRow label="Plan Name:" value={customer.subscribedPkg.packagePlanDetails.planName} />
                      <ProfileDetailRow label="Package:" value={customer.subscribedPkg.packageName} />
                      <ProfileDetailRow label="Base Price:" value={formatPrice(customer.subscribedPkg.price)} highlight mono />
                      <ProfileDetailRow label="Billing Cycle:" value={customer.subscribedPkg.packageDuration} />
                      <ProfileDetailRow
                        label="Subscription Type:"
                        value={
                          <span className="rounded-full bg-violet-500/12 px-2.5 py-0.5 text-[11px] font-bold text-violet-700 dark:text-violet-300">
                            {customer.isRechargeable ? "Rechargeable" : "Standard"}
                          </span>
                        }
                      />
                      <ProfileDetailRow label="Reference ID:" value={customer.subscribedPkg.referenceId} mono />
                    </div>

                    <div className="rounded-xl border border-violet-100/80 bg-violet-50/35 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                      <div className="flex items-start gap-2.5">
                        <Cable className="mt-0.5 h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              Drop Wire Used: <span className="font-mono text-violet-700 dark:text-violet-300">{Number(customer.dropWireMeters || 0) > 0 ? `${customer.dropWireMeters} m` : "Not recorded"}</span>
                            </div>
                            {!editingDropWire && (canAdjustInvoice || canEditProfile) && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 rounded-lg border-violet-200 px-2.5 text-[11px] font-semibold"
                                onClick={() => {
                                  setDropWireInput(Number(customer.dropWireMeters || 0) > 0 ? String(customer.dropWireMeters) : "")
                                  setEditingDropWire(true)
                                }}
                              >
                                <Pencil className="h-3 w-3 mr-1 text-violet-600" />
                                {Number(customer.dropWireMeters || 0) > 0 ? "Edit" : "Add Drop Wire"}
                              </Button>
                            )}
                          </div>
                          {editingDropWire ? (
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <div className="flex items-center gap-1.5">
                                <Input
                                  type="number"
                                  min={0}
                                  step="1"
                                  placeholder="Meters (e.g. 200)"
                                  value={dropWireInput}
                                  onChange={(e) => setDropWireInput(e.target.value)}
                                  className="h-8 w-36 text-sm"
                                  disabled={savingDropWire}
                                />
                                <span className="text-xs text-muted-foreground">m</span>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                className="h-8 rounded-lg bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] px-3 text-xs text-white"
                                disabled={savingDropWire}
                                onClick={async () => {
                                  const parsed = dropWireInput.trim() === "" ? 0 : parseFloat(dropWireInput)
                                  if (isNaN(parsed) || parsed < 0) {
                                    toast.error("Enter a valid non-negative number of meters")
                                    return
                                  }
                                  try {
                                    setSavingDropWire(true)
                                    const res = await apiRequest<{ success: boolean; dropWireMeters: number | null; order?: any }>(
                                      `/billing/customers/${customerId}/drop-wire`,
                                      {
                                        method: "POST",
                                        body: JSON.stringify({ dropWireMeters: parsed > 0 ? parsed : null }),
                                      }
                                    )
                                    toast.success(
                                      res?.order
                                        ? `Drop wire updated to ${parsed > 0 ? `${parsed} m` : "0 m"} & unpaid invoice recalculated`
                                        : `Drop wire updated to ${parsed > 0 ? `${parsed} m` : "0 m"}`
                                    )
                                    setEditingDropWire(false)
                                    const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
                                    if (updatedCustomer) setCustomer(updatedCustomer)
                                  } catch (err: any) {
                                    toast.error(err?.message || "Failed to update drop wire")
                                  } finally {
                                    setSavingDropWire(false)
                                  }
                                }}
                              >
                                {savingDropWire ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Check className="h-3.5 w-3.5 mr-1" />}
                                Save
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-8 px-2 text-xs"
                                disabled={savingDropWire}
                                onClick={() => setEditingDropWire(false)}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {Number(customer.dropWireMeters || 0) > 0
                                ? "Applied to initial installation billing"
                                : "No drop wire length entered — click Add Drop Wire to update billing"}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </ProfileSectionCard>
              </div>

              <ProfileSectionCard
                icon={<FileText className="h-4 w-4" />}
                title="Order & Invoice History"
                subtitle="Invoices, payments, line items, discounts, and billing synchronization"
                badge={`${customer.orders.length} order${customer.orders.length === 1 ? "" : "s"}`}
                badgeTone="violet"
              >
                <div className="space-y-4">
                  {customer.orders.length > 0 ? (
                    <div className="space-y-3">
                      {customer.orders.map((order) => {
                        const configuredItems = order.packageItems || []
                        const configuredByReference = new Map(configuredItems.filter(item => item.referenceId).map(item => [String(item.referenceId).trim().toUpperCase(), item]))
                        const configuredByName = new Map(configuredItems.filter(item => item.name).map(item => [String(item.name).trim().toLowerCase(), item]))
                        const actualNonTaxItems = (order.items || []).filter((item: any) => !isTaxDetailLine(item.itemName) && !isCancelAuditLine(item))
                        const isLegacySinglePackageRow =
                          actualNonTaxItems.length === 1 &&
                          configuredItems.length > 0 &&
                          !(actualNonTaxItems[0].referenceId && configuredByReference.has(String(actualNonTaxItems[0].referenceId).trim().toUpperCase())) &&
                          (
                            (order.packagePrice?.referenceId && String(actualNonTaxItems[0].referenceId || "").trim().toUpperCase() === String(order.packagePrice.referenceId).trim().toUpperCase()) ||
                            (order.packagePrice?.packageName && String(actualNonTaxItems[0].itemName || "").trim().toLowerCase() === String(order.packagePrice.packageName).trim().toLowerCase())
                          )
                        const parseItemQtyAndRate = (rawName: string, rawTotal: number, fallbackQty = 1, fallbackUnitPrice?: number) => {
                          const totalNum = Number(rawTotal || 0)
                          const dwMatch = String(rawName || "").match(/\(\s*([0-9]+(?:\.[0-9]+)?)\s*m\s*(?:x|×|@\s*Rs\.?)\s*([0-9]+(?:\.[0-9]+)?)/i)
                          if (dwMatch) {
                            const parsedQty = Number(dwMatch[1])
                            const parsedRate = Number(dwMatch[2])
                            if (parsedQty > 0 && parsedRate >= 0) return { qty: parsedQty, unitPrice: parsedRate }
                          }
                          const qtyMatch = String(rawName || "").match(/\(\s*x\s*([0-9]+(?:\.[0-9]+)?)\s*\)/i)
                          if (qtyMatch) {
                            const parsedQty = Number(qtyMatch[1])
                            if (parsedQty > 0) return { qty: parsedQty, unitPrice: Math.round((totalNum / parsedQty) * 100) / 100 }
                          }
                          if (fallbackQty > 1 && fallbackUnitPrice !== undefined) {
                            return { qty: fallbackQty, unitPrice: fallbackUnitPrice }
                          }
                          return { qty: 1, unitPrice: totalNum }
                        }
                        const resolvedItems = order.isTrialOrder
                          ? [{
                            sn: 1,
                            itemName: order.packagePrice?.packageName || customer.subscribedPkg?.packageName || 'Trial Package',
                            referenceId: order.packagePrice?.referenceId || customer.subscribedPkg?.referenceId || 'N/A',
                            qty: 1,
                            price: 0,
                            total: 0,
                            isTaxable: false,
                            isTscApplicable: false,
                          }]
                          : actualNonTaxItems.length > 0 && !isLegacySinglePackageRow
                            ? actualNonTaxItems.map((item: any, idx: number) => {
                              const refKey = item.referenceId ? String(item.referenceId).trim().toUpperCase() : ""
                              const nameLower = String(item.itemName || "").trim().toLowerCase()
                              const baseNameLower = nameLower.replace(/\s*\([^)]*\)\s*$/, "").trim()
                              const configured = (refKey ? configuredByReference.get(refKey) : null)
                                || configuredByName.get(nameLower)
                                || configuredByName.get(baseNameLower)
                                || configuredItems.find((c) => {
                                  const cBase = String(c.name || "").trim().toLowerCase().replace(/\s*\([^)]*\)\s*$/, "").trim()
                                  return cBase && (nameLower === cBase || nameLower.startsWith(`${cBase} (`))
                                })
                                || null
                              const totalVal = Number(item.itemPrice || 0)
                              const isExtraAdjustment = refKey === "ADJUSTMENT" || (configuredItems.length > 0 && !configured && !refKey && totalVal > 0)
                              const { qty, unitPrice } = parseItemQtyAndRate(item.itemName, totalVal)
                              return {
                                sn: idx + 1,
                                itemName: item.itemName,
                                referenceId: item.referenceId || 'N/A',
                                qty,
                                price: unitPrice,
                                total: totalVal,
                                discountAmount: Number(item.discountAmount || 0),
                                allowDiscount: configured ? configured.allowDiscount === true : false,
                                isTaxable: isExtraAdjustment ? false : (configured ? configured.isTaxable !== false : true),
                                isTscApplicable: isExtraAdjustment ? false : (configured ? configured.isTscApplicable === true : (totalVal > 0 && /internet/i.test(String(item.itemName || "")))),
                              }
                            })
                            : configuredItems.length > 0
                              ? configuredItems.map((item, idx) => {
                                const totalVal = Number(item.amount || 0)
                                const { qty, unitPrice } = parseItemQtyAndRate(item.name || "", totalVal, Number(item.qty || 1), item.unitPrice)
                                return {
                                  sn: idx + 1,
                                  itemName: item.name || 'Package item',
                                  referenceId: item.referenceId || 'N/A',
                                  qty,
                                  price: unitPrice,
                                  total: totalVal,
                                  discountAmount: 0,
                                  allowDiscount: Boolean((item as any).allowDiscount),
                                  isTaxable: item.isTaxable !== false,
                                  isTscApplicable: item.isTscApplicable === true,
                                }
                              })
                              : [
                                {
                                  sn: 1,
                                  itemName: order.packagePrice?.packageName || customer.packagePrice?.packageName || customer.subscribedPkg?.packageName || 'ARR-100-MBPS',
                                  referenceId: order.packagePrice?.referenceId || customer.packagePrice?.referenceId || customer.subscribedPkg?.referenceId || 'N/A',
                                  qty: 1,
                                  price: order.packagePrice?.price ?? order.totalAmount,
                                  total: order.totalAmount,
                                  isTaxable: true,
                                  isTscApplicable: false,
                                }
                              ];
                        const orderPlanLabel = (() => {
                          const planName = order.packagePrice?.packagePlanDetails?.planName || order.packagePrice?.packageName || customer.subscribedPkg?.packagePlanDetails?.planName || customer.subscribedPkg?.packageName || ""
                          const duration = order.packagePrice?.packageDuration || customer.subscribedPkg?.packageDuration || ""
                          return [planName, duration].filter(Boolean).join(" - ")
                        })()
                        const formatDisplayItemName = (rawName: string, refId?: string) => {
                          const clean = String(rawName || "").trim()
                          if (orderPlanLabel && (/^internet$/i.test(clean) || (String(refId || "").toUpperCase() === "INT-INT" && !clean.includes("(")))) {
                            return `${clean} (${orderPlanLabel})`
                          }
                          return clean
                        }
                        const discountItems = resolvedItems.filter((item) => String(item.referenceId || "").toUpperCase() === "DISCOUNT" || Number(item.total || 0) < 0)
                        const rawDisplayItems = resolvedItems
                          .filter((item) => !(String(item.referenceId || "").toUpperCase() === "DISCOUNT" || Number(item.total || 0) < 0))
                          .map((item, idx) => ({
                            ...item,
                            sn: idx + 1,
                            itemName: formatDisplayItemName(item.itemName, item.referenceId)
                          }))
                        const totalDiscountAmount = Math.round(discountItems.reduce((sum, item) => sum + Math.abs(Number(item.total || 0)), 0) * 100) / 100
                        const lineAlloc = allocateLineDiscountsUI(rawDisplayItems, totalDiscountAmount, billingTscPercentage)
                        const displayItems = lineAlloc.lines
                        const grossPositiveSubtotal = lineAlloc.subTotal
                        const itemsSubtotal = lineAlloc.netSubTotal
                        const itemsTsc = lineAlloc.tscTotal
                        const taxableAmount = lineAlloc.taxableAmount
                        const vatAmount = lineAlloc.vatAmount
                        const computedTotalAmount = lineAlloc.netTotal
                        const isCancelledOrder = Boolean(order.isCancelled || !order.isActive || String(order.paymentId || "").toUpperCase() === "CANCELLED")
                        const hasTotalMismatch = !isCancelledOrder && !order.isTrialOrder && resolvedItems.length > 0 && Math.abs(computedTotalAmount - Number(order.totalAmount || 0)) > 0.05
                        const needsDropWireSync = !isCancelledOrder && !order.isPaid && !order.isRenewalOrder && !order.isTrialOrder && Number(customer.dropWireMeters || 0) > 0 && !resolvedItems.some((it) => String(it.itemName || "").toLowerCase().includes(`${customer.dropWireMeters}m`))
                        return (
                          <div key={order.id} className={`p-4 rounded-lg border transition-colors ${isCancelledOrder ? "border-red-200 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/10 opacity-85" : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"}`}>
                            <div className="flex justify-between items-start mb-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <FileText className="h-4 w-4 text-muted-foreground" />
                                  <span className="font-medium">Order #{order.id}{order.invoiceId ? ` (Inv #${order.invoiceId})` : ""}</span>
                                  {isCancelledOrder ? (
                                    <Badge variant="destructive" className="bg-red-600 text-white">Cancelled</Badge>
                                  ) : order.isPaid ? (
                                    <Badge variant="default" className="bg-green-500">
                                      Paid{(order as any).paymentMethodName ? ` (${(order as any).paymentMethodName})` : ""}
                                    </Badge>
                                  ) : ((order as any).isCredit || String((order as any).paymentId || "").toUpperCase().includes("CREDIT")) ? (
                                    <Badge variant="secondary" className="bg-amber-500 text-white">
                                      Credit Invoice{(order as any).paymentMethodName ? ` (${(order as any).paymentMethodName})` : ""}
                                    </Badge>
                                  ) : (
                                    <Badge variant="secondary" className="bg-blue-500 text-white">
                                      Pending / Unpaid
                                    </Badge>
                                  )}
                                  {!isCancelledOrder && !order.isPaid && (
                                    <>
                                      {canPayInvoice && (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          className="h-6 px-2 text-xs border-emerald-600 text-emerald-700 hover:bg-emerald-50"
                                          onClick={async () => {
                                            setPayOrderTarget(order)
                                            setPayOrderReceipt("")
                                            try {
                                              const [years, methods] = await Promise.all([
                                                apiRequest<any[]>("/billing/fiscal-years"),
                                                apiRequest<any[]>("/billing/payment-methods?enabled=true")
                                              ])
                                              setRenewFiscalYearId(String((years || []).find(y => y.isActive)?.id || ""))
                                              setRenewPaymentMethods(methods || [])
                                              setPayOrderMethodId(String((methods || []).find(m => m.isDefault)?.id || methods?.[0]?.id || ""))
                                            } catch {
                                              toast.error("Failed to load payment methods")
                                            }
                                          }}
                                        >
                                          Pay Invoice
                                        </Button>
                                      )}
                                      {canPayInvoice && !((order as any).isCredit || String((order as any).paymentId || "").toUpperCase().includes("CREDIT")) && (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          className="h-6 px-2 text-xs border-amber-600 text-amber-700 hover:bg-amber-50"
                                          onClick={async () => {
                                            try {
                                              await apiRequest(`/billing/invoices/${order.id}/mark-credit`, { method: "POST" })
                                              toast.success("Marked as Credit invoice & synced to accounting")
                                              const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
                                              if (updatedCustomer) setCustomer(updatedCustomer)
                                            } catch (err: any) {
                                              toast.error(err?.message || "Failed to mark as credit invoice")
                                            }
                                          }}
                                        >
                                          Mark as Credit
                                        </Button>
                                      )}
                                      {canAdjustInvoice && (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          className="h-6 px-2 text-xs border-blue-600 text-blue-700 hover:bg-blue-50"
                                          onClick={() => setAdjustOrderTarget(order)}
                                        >
                                          Adjust / Discount
                                        </Button>
                                      )}
                                      {canFullSettleFirstInvoice && (() => {
                                        const activeOrders = (customer.orders || []).filter((o: any) => o.isActive !== false && !o.isDeleted)
                                        const earliestId = activeOrders.length > 0 ? Math.min(...activeOrders.map((o: any) => Number(o.id))) : null
                                        return earliestId !== null && Number(order.id) === earliestId
                                      })() && (
                                          <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="h-6 px-2 text-xs border-purple-600 text-purple-700 hover:bg-purple-50 dark:text-purple-400 dark:border-purple-500 dark:hover:bg-purple-950/40"
                                            onClick={() => {
                                              setFullSettleOrderTarget(order)
                                              setFullSettleReason("")
                                            }}
                                          >
                                            100% Settlement (Set 0)
                                          </Button>
                                        )}
                                      {canApproveGateway && (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant={order.approvedForOnlinePayment ? "default" : "outline"}
                                          disabled={approvingOrderId === order.id}
                                          className={`h-6 px-2 text-xs ${order.approvedForOnlinePayment ? "bg-indigo-600 text-white hover:bg-indigo-700" : "border-indigo-500 text-indigo-700 hover:bg-indigo-50"}`}
                                          onClick={async () => {
                                            try {
                                              setApprovingOrderId(order.id)
                                              await apiRequest(`/billing/orders/${order.id}/approve-payment`, {
                                                method: "POST",
                                                body: JSON.stringify({ approved: !order.approvedForOnlinePayment }),
                                              })
                                              toast.success(!order.approvedForOnlinePayment ? "Approved for online payment gateway" : "Removed from online payment gateway")
                                              const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
                                              if (updatedCustomer) setCustomer(updatedCustomer)
                                            } catch (err: any) {
                                              toast.error(err?.message || "Failed to update gateway approval")
                                            } finally {
                                              setApprovingOrderId(null)
                                            }
                                          }}
                                        >
                                          {order.approvedForOnlinePayment ? "Approved for Gateway" : "Approve for Payment"}
                                        </Button>
                                      )}
                                      {canAdjustInvoice && (hasTotalMismatch || needsDropWireSync || isLegacySinglePackageRow) && (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          disabled={recalculatingOrderId === order.id}
                                          className="h-6 px-2 text-xs border-amber-600 text-amber-700 hover:bg-amber-50"
                                          onClick={async () => {
                                            try {
                                              setRecalculatingOrderId(order.id)
                                              await apiRequest(`/billing/orders/${order.id}/recalculate`, { method: "POST" })
                                              toast.success("Invoice drop wire and tax totals recalculated")
                                              const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
                                              if (updatedCustomer) setCustomer(updatedCustomer)
                                            } catch (err: any) {
                                              toast.error(err?.message || "Failed to recalculate invoice")
                                            } finally {
                                              setRecalculatingOrderId(null)
                                            }
                                          }}
                                        >
                                          <RefreshCw className={`h-3 w-3 mr-1 ${recalculatingOrderId === order.id ? "animate-spin" : ""}`} />
                                          Recalculate
                                        </Button>
                                      )}
                                    </>
                                  )}
                                  {!isCancelledOrder && order.isPaid && !order.isTrialOrder && canPayInvoice && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      disabled={syncingBillingOrderId === order.id}
                                      className="h-6 px-2 text-xs border-teal-600 text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/30"
                                      title="Sync customer status, package, expiration date & FreeRADIUS from this paid invoice"
                                      onClick={async () => {
                                        try {
                                          setSyncingBillingOrderId(order.id)
                                          await apiRequest(`/billing/orders/${order.id}/sync-billing`, { method: "POST" })
                                          toast.success("Billing, package, status & expiration synced")
                                          const updatedCustomer = await apiRequest<Customer>(`/customer/${customerId}`)
                                          if (updatedCustomer) setCustomer(updatedCustomer)
                                        } catch (err: any) {
                                          toast.error(err?.message || "Failed to sync billing")
                                        } finally {
                                          setSyncingBillingOrderId(null)
                                        }
                                      }}
                                    >
                                      <RefreshCw className={`h-3 w-3 mr-1 ${syncingBillingOrderId === order.id ? "animate-spin" : ""}`} />
                                      Sync Billing
                                    </Button>
                                  )}
                                  {!isCancelledOrder && canAdjustOrderDates && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      className="h-6 px-2 text-xs border-indigo-600 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/30"
                                      onClick={() => {
                                        setAdjustDatesOrderTarget(order)
                                        setAdjustStartDate(toNepalDateInput(order.packageStart || order.orderDate))
                                        setAdjustEndDate(toNepalDateInput(order.packageEnd))
                                        setAdjustSyncSub(true)
                                      }}
                                    >
                                      <Calendar className="h-3 w-3 mr-1" />
                                      Adjust Dates
                                    </Button>
                                  )}
                                  {!isCancelledOrder && canCancelInvoice && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      className="h-6 px-2 text-xs border-red-600 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                      onClick={() => {
                                        setCancelOrderTarget(order)
                                        setCancelReason("")
                                        setCancelReleaseInvoiceNo(true)
                                      }}
                                    >
                                      Cancel Invoice
                                    </Button>
                                  )}
                                  <Badge variant="outline" className={isCancelledOrder ? "border-red-500 text-red-500" : (order.isActive ? "border-green-500 text-green-500" : "border-red-500 text-red-500")}>
                                    {isCancelledOrder ? "Cancelled" : (order.isActive ? "Active" : "Inactive")}
                                  </Badge>
                                </div>
                                <div className="text-sm text-muted-foreground mt-1">
                                  Order Date: {formatDate(order.orderDate)} | Package: {order.packageStart} to {order.packageEnd}
                                </div>
                                {isCancelledOrder && (
                                  <div className="mt-2 rounded-md border border-red-200 dark:border-red-800/70 bg-red-50/80 dark:bg-red-950/35 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-300">
                                    {order.cancelNote || "CANCELLED (No cancellation reason recorded)"}
                                  </div>
                                )}
                              </div>
                              <div className="text-right">
                                <div className="font-bold text-lg">{formatPrice(order.totalAmount)}</div>
                                <div className="text-sm text-muted-foreground">{displayItems.length} items</div>
                              </div>
                            </div>

                            <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                              <div className="text-sm font-medium mb-2">Order Items:</div>
                              <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                  <thead>
                                    <tr className="border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-muted-foreground uppercase">
                                      <th className="py-2 px-3 text-center">S.N.</th>
                                      <th className="py-2 px-3">Item Name</th>
                                      <th className="py-2 px-3">Reference ID</th>
                                      <th className="py-2 px-3 text-center">Qty</th>
                                      <th className="py-2 px-3 text-right">Unit Price</th>
                                      {totalDiscountAmount > 0 && <th className="py-2 px-3 text-right">Discount</th>}
                                      <th className="py-2 px-3 text-right">Total</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                                    {displayItems.map((item) => (
                                      <tr key={item.sn} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                                        <td className="py-2.5 px-3 text-center font-mono text-xs">{item.sn}</td>
                                        <td className="py-2.5 px-3 font-medium text-foreground">{item.itemName}</td>
                                        <td className="py-2.5 px-3 font-mono text-xs text-muted-foreground">{item.referenceId}</td>
                                        <td className="py-2.5 px-3 text-center">{item.qty}</td>
                                        <td className="py-2.5 px-3 text-right font-mono">{formatPrice(item.price)}</td>
                                        {totalDiscountAmount > 0 && (
                                          <td className="py-2.5 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                                            {item.lineDiscount > 0 ? `-${formatPrice(item.lineDiscount)}` : "-"}
                                          </td>
                                        )}
                                        <td className="py-2.5 px-3 text-right font-mono font-medium">
                                          {formatPrice(totalDiscountAmount > 0 ? item.discountedTotal : item.total)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                              {displayItems.length > 0 && !order.isTrialOrder && (
                                <div className="ml-auto mt-3 grid max-w-sm grid-cols-2 gap-x-5 gap-y-1 border-t pt-3 text-sm">
                                  <span className="text-muted-foreground">Subtotal</span><span className="text-right font-mono">{formatPrice(grossPositiveSubtotal)}</span>
                                  {totalDiscountAmount > 0 && (
                                    <>
                                      <span className="text-emerald-600 dark:text-emerald-400">Discount</span>
                                      <span className="text-right font-mono text-emerald-600 dark:text-emerald-400">-{formatPrice(totalDiscountAmount)}</span>
                                    </>
                                  )}
                                  <span className="text-muted-foreground">TSC ({billingTscPercentage}%)</span><span className="text-right font-mono">{formatPrice(itemsTsc)}</span>
                                  <span className="text-muted-foreground">Taxable Amount</span><span className="text-right font-mono">{formatPrice(taxableAmount)}</span>
                                  <span className="text-muted-foreground">VAT (13%)</span><span className="text-right font-mono">{formatPrice(vatAmount)}</span>
                                  <span className="font-semibold">Total Amount</span><span className="text-right font-mono font-semibold">{formatPrice(order.totalAmount)}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center p-4 text-muted-foreground">No order history found</div>
                  )}
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Total Orders: <strong className="text-slate-800 dark:text-slate-200">{customer.orders.length}</strong> · Total Amount: <strong className="font-mono text-violet-700 dark:text-violet-300">{formatPrice(invoiceAmount)}</strong>
                  </div>
                </div>
              </ProfileSectionCard>
            </TabsContent>

            <TabsContent value="devices" className="space-y-4">
              <ProfileTabBanner
                icon={<Router className="h-5 w-5" />}
                tone="purple"
                title="Customer Hardware, OLT &amp; TR-069 ACS"
                description="Inspect assigned ONTs/routers, lookup OLT port bindings, manage WiFi/WAN/LAN &amp; launch ONT Router Proxy"
                stats={[
                  { label: "Devices", value: String(customer.devices.length), tone: "violet" },
                  {
                    label: "ACS",
                    value: String(customer.ontRealtimeStatus || "Offline").toUpperCase(),
                    tone: String(customer.ontRealtimeStatus || "").toLowerCase() === "online" ? "emerald" : "rose",
                  },
                  {
                    label: "Optical RX",
                    value: customer.rxPower !== null && customer.rxPower !== undefined ? `${Number(customer.rxPower).toFixed(2)} dBm` : "N/A",
                    tone: "default",
                  },
                ]}
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-xl border-violet-200 text-xs font-semibold text-violet-700 dark:border-slate-700 dark:text-violet-300"
                      onClick={() => {
                        const primaryOnt = customer.devices.find((d) => d.deviceType === "ONT") || customer.devices[0]
                        setSelectedMacForOlt(primaryOnt?.macAddress || "")
                        setSelectedSerialForOlt(primaryOnt?.serialNumber || primaryOnt?.ponSerial || "")
                        setOltFinderOpen(true)
                      }}
                    >
                      <Search className="mr-1.5 h-3.5 w-3.5" /> Find OLT
                    </Button>
                    <Button
                      size="sm"
                      className="h-8 rounded-xl bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] text-xs font-semibold text-white"
                      onClick={() => {
                        setHardwareDialogMode("add")
                        setChangeOltDeviceId(null)
                        setAssignHardwareOpen(true)
                      }}
                    >
                      <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Hardware
                    </Button>
                  </div>
                }
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <ProfileKpiCard
                  icon={<Router className="h-5 w-5" />}
                  tone="purple"
                  label="Assigned Hardware"
                  value={customer.devices.length}
                  subtitle={`${(customer.inventoryItems || []).length} linked inventory item${(customer.inventoryItems || []).length === 1 ? "" : "s"}`}
                  sparkTone="violet"
                />
                <ProfileKpiCard
                  icon={<Wifi className="h-5 w-5" />}
                  tone="teal"
                  label="ACS / ONT Status"
                  value={String(customer.ontRealtimeStatus || "Offline").toUpperCase()}
                  valueClassName={String(customer.ontRealtimeStatus || "").toLowerCase() === "online" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}
                  subtitle={customer.devices.find((d) => d.deviceType === "ONT")?.model || "CPE Device"}
                  sparkTone={String(customer.ontRealtimeStatus || "").toLowerCase() === "online" ? "emerald" : "rose"}
                />
                <ProfileKpiCard
                  icon={<Activity className="h-5 w-5" />}
                  tone="amber"
                  label="Optical Signal"
                  value={customer.rxPower !== null && customer.rxPower !== undefined ? `${Number(customer.rxPower).toFixed(2)} dBm` : "N/A"}
                  subtitle={customer.txPower !== null && customer.txPower !== undefined ? `TX: ${Number(customer.txPower).toFixed(2)} dBm` : "Live ONT Telemetry"}
                  rightSlot={<OpticalSignalBarsSvg rxPower={customer.rxPower} />}
                />
                <ProfileKpiCard
                  icon={<Server className="h-5 w-5" />}
                  tone="sky"
                  label="OLT & Splitter"
                  value={customer.serviceDetails?.[0]?.olt?.name || "Not Linked"}
                  valueClassName="text-sm text-slate-900 dark:text-white"
                  subtitle={customer.serviceDetails?.[0]?.splitter?.splitterId ? `Splitter: ${customer.serviceDetails[0].splitter.splitterId}` : "Direct / Unassigned"}
                  sparkTone="sky"
                />
              </div>
              <Dialog open={assignHardwareOpen} onOpenChange={setAssignHardwareOpen}>
                <DialogContent className="w-[95vw] sm:w-[90vw] md:max-w-3xl lg:max-w-5xl max-h-[95vh] sm:max-h-[90vh] overflow-y-auto p-4 sm:p-6">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Cpu className="h-5 w-5" />
                      {hardwareDialogMode === "change-olt" ? "Change OLT / PON" : "Fiber Network Provisioning"}
                    </DialogTitle>
                    <DialogDescription>
                      {hardwareDialogMode === "change-olt"
                        ? "Move the existing ONT to another OLT or PON port. Autofind is available to locate the same device."
                        : "Configure splitter, OLT, VLANs, and add devices. Use Autofind to discover and match ONT."}
                    </DialogDescription>
                  </DialogHeader>

                  <div className="space-y-6 py-4">
                    {/* Connection Method */}
                    <div className="space-y-4">
                      <Label>Connection Method</Label>
                      <RadioGroup
                        value={hwProvisionDetails.useSplitter ? "splitter" : "direct"}
                        onValueChange={(value) => {
                          if (value === "splitter") {
                            setHwProvisionDetails((prev) => ({ ...prev, useSplitter: true, useDirectOLT: false }))
                          } else {
                            setHwProvisionDetails((prev) => ({ ...prev, useSplitter: false, useDirectOLT: true }))
                          }
                        }}
                        className="grid grid-cols-1 md:grid-cols-2 gap-4"
                      >
                        <div className="flex items-center space-x-2 rounded-lg border p-4 cursor-pointer hover:bg-accent">
                          <RadioGroupItem value="splitter" id="splitter-method" />
                          <Label htmlFor="splitter-method" className="flex items-center cursor-pointer font-medium">
                            <Split className="mr-2 h-5 w-5 text-primary" />
                            Via Splitter
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2 rounded-lg border p-4 cursor-pointer hover:bg-accent">
                          <RadioGroupItem value="direct" id="direct-method" />
                          <Label htmlFor="direct-method" className="flex items-center cursor-pointer font-medium">
                            <Server className="mr-2 h-5 w-5 text-primary" />
                            Direct OLT Port
                          </Label>
                        </div>
                      </RadioGroup>
                    </div>

                    {/* Splitter selection */}
                    {hwProvisionDetails.useSplitter && (
                      <div className="space-y-2">
                        <Label htmlFor="splitterId">Splitter</Label>
                        <SearchableSelect
                          options={splitters
                            .filter(s => (s.availablePorts ?? 0) > 0 || s.id.toString() === hwProvisionDetails.splitterId)
                            .map((splitter) => ({
                              value: splitter.id.toString(),
                              label: `${splitter.name} (${splitter.splitterId})`,
                              description: `Ratio: ${splitter.splitRatio} | Ports: ${splitter.portCount} | Available: ${splitter.availablePorts ?? 0}`,
                            }))}
                          value={hwProvisionDetails.splitterId}
                          onValueChange={(value) => {
                            const val = Array.isArray(value) ? value[0] : value
                            const selectedSplitter = splitters.find(s => s.id.toString() === val)
                            if (selectedSplitter) {
                              const ultimateOlt = findUltimateOltForSplitter(val)
                              setHwProvisionDetails((prev) => ({
                                ...prev,
                                splitterId: val,
                                oltId: ultimateOlt ? ultimateOlt.id.toString() : '',
                              }))
                            } else {
                              setHwProvisionDetails((prev) => ({ ...prev, splitterId: val }))
                            }
                          }}
                          placeholder={loadingSplitters ? "Loading splitters..." : "Select splitter with available ports"}
                          disabled={loadingSplitters}
                        />
                      </div>
                    )}

                    {/* Display selected splitter details with hierarchy */}
                    {hwProvisionDetails.splitterId && hwProvisionDetails.useSplitter && (
                      (() => {
                        const selectedSplitter = splitters.find(s => s.id.toString() === hwProvisionDetails.splitterId)
                        if (!selectedSplitter) return null
                        const path = getSplitterPath(hwProvisionDetails.splitterId)
                        const ultimateOlt = findUltimateOltForSplitter(hwProvisionDetails.splitterId)
                        return (
                          <div className="p-4 border rounded-lg bg-muted/50 space-y-3">
                            <h4 className="font-medium text-sm">Selected Splitter Details</h4>
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div>Name:</div><div>{selectedSplitter.name}</div>
                              <div>ID:</div><div>{selectedSplitter.splitterId}</div>
                              <div>Ratio:</div><div>{selectedSplitter.splitRatio}</div>
                              <div>Type:</div><div>{selectedSplitter.splitterType || "N/A"}</div>
                              <div>Ports:</div><div>{selectedSplitter.portCount} total, {selectedSplitter.availablePorts ?? 0} available</div>
                              <div>Status:</div><div><Badge variant={selectedSplitter.status === "active" ? "default" : "destructive"}>{selectedSplitter.status}</Badge></div>
                            </div>

                            {/* Hierarchy Path */}
                            {path.length > 1 && (
                              <div className="mt-2">
                                <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">Splitter Hierarchy</Label>
                                <div className="flex flex-wrap items-center gap-1 mt-1 text-xs">
                                  {path.map((s, idx) => (
                                    <React.Fragment key={s.id}>
                                      {idx > 0 && <ChevronRight className="h-3 w-3 text-muted-foreground" />}
                                      <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${s.id === selectedSplitter.id ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200' : 'bg-gray-100 dark:bg-gray-800'}`}>
                                        {s.name}
                                      </span>
                                    </React.Fragment>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Ultimate OLT */}
                            {ultimateOlt && (
                              <div className="mt-3 p-3 bg-green-50/50 dark:bg-green-950/20 border border-green-200 dark:border-green-900/30 rounded-lg">
                                <div className="flex items-center gap-2 mb-1.5">
                                  <Server className="h-4 w-4 text-green-600 dark:text-green-400" />
                                  <span className="font-semibold text-xs text-green-800 dark:text-green-300">Ultimate OLT</span>
                                </div>
                                <div className="grid grid-cols-2 gap-1 text-[11px]">
                                  <span className="text-muted-foreground">Name:</span><span className="font-medium">{ultimateOlt.name}</span>
                                  {resolveSplitterBoardPort(path) && (
                                    <>
                                      <span className="text-muted-foreground">Port:</span><span className="font-mono font-medium">{resolveSplitterBoardPort(path)}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      })()
                    )}

                    {/* OLT selection for direct connection */}
                    {!hwProvisionDetails.useSplitter && (
                      <div className="space-y-2">
                        <Label htmlFor="oltId">OLT</Label>
                        <SearchableSelect
                          options={olts.map((olt) => ({
                            value: olt.id.toString(),
                            label: olt.name,
                            description: `${olt.model}`,
                          }))}
                          value={hwProvisionDetails.oltId}
                          onValueChange={(value) => {
                            const val = Array.isArray(value) ? value[0] : value
                            handleHwProvisionChange("oltId", val)
                          }}
                          placeholder={loadingOlts ? "Loading OLTs..." : "Select OLT"}
                          disabled={loadingOlts}
                        />
                      </div>
                    )}

                    {/* OLT Port Input – only for direct connection */}
                    {!hwProvisionDetails.useSplitter && (
                      <div className="space-y-2">
                        <Label htmlFor="oltPort">OLT Port</Label>
                        <Input
                          id="oltPort"
                          value={hwProvisionDetails.oltPort}
                          onChange={(e) => handleHwProvisionChange("oltPort", e.target.value)}
                          placeholder="e.g., 1/1/1"
                        />
                      </div>
                    )}

                    {hwProvisionDetails.useSplitter && (
                      <div className="space-y-2">
                        <Label htmlFor="splitterPort">Splitter Output Port</Label>
                        <Input
                          id="splitterPort"
                          value={hwProvisionDetails.splitterPort}
                          onChange={(e) => handleHwProvisionChange("splitterPort", e.target.value)}
                          placeholder="e.g., 1-32"
                        />
                      </div>
                    )}

                    {/* VLAN Multi-Select */}
                    {hwProvisionDetails.oltId && (
                      (() => {
                        const selectedOlt = olts.find(o => o.id.toString() === hwProvisionDetails.oltId)
                        if (!selectedOlt || !selectedOlt.vlans || selectedOlt.vlans.length === 0) {
                          return (
                            <div className="text-sm text-muted-foreground">No VLANs available for this OLT.</div>
                          )
                        }
                        return (
                          <div className="space-y-2">
                            <Label>Select VLANs</Label>
                            <div className="border rounded-lg p-3 space-y-2 max-h-40 overflow-y-auto">
                              {selectedOlt.vlans.map((vlan) => (
                                <div key={vlan.id} className="flex items-center space-x-2">
                                  <Checkbox
                                    id={`vlan-${vlan.id}`}
                                    checked={hwProvisionDetails.selectedVlanIds.includes(vlan.id.toString())}
                                    onCheckedChange={(checked) => {
                                      const newIds = checked
                                        ? [...hwProvisionDetails.selectedVlanIds, vlan.id.toString()]
                                        : hwProvisionDetails.selectedVlanIds.filter(id => id !== vlan.id.toString())
                                      handleHwProvisionChange("selectedVlanIds", newIds)
                                    }}
                                  />
                                  <Label htmlFor={`vlan-${vlan.id}`} className="text-sm cursor-pointer font-normal">
                                    {vlan.vlanId} - {vlan.name} {vlan.description ? `(${vlan.description})` : ''}
                                  </Label>
                                </div>
                              ))}
                            </div>
                          </div>
                        )
                      })()
                    )}

                    {/* Profile Multi-Select */}
                    {hwProvisionDetails.oltId && (
                      (() => {
                        const selectedOlt = olts.find(o => o.id.toString() === hwProvisionDetails.oltId)
                        if (!selectedOlt || !selectedOlt.profiles || selectedOlt.profiles.length === 0) {
                          return (
                            <div className="text-sm text-muted-foreground">No profiles available for this OLT.</div>
                          )
                        }
                        return (
                          <div className="space-y-2">
                            <Label>Select Profiles</Label>
                            <div className="border rounded-lg p-3 space-y-2 max-h-40 overflow-y-auto">
                              {selectedOlt.profiles.map((profile) => (
                                <div key={profile.id} className="flex items-center space-x-2">
                                  <Checkbox
                                    id={`profile-${profile.id}`}
                                    checked={hwProvisionDetails.selectedProfileIds.includes(profile.id.toString())}
                                    onCheckedChange={(checked) => {
                                      const newIds = checked
                                        ? [...hwProvisionDetails.selectedProfileIds, profile.id.toString()]
                                        : hwProvisionDetails.selectedProfileIds.filter(id => id !== profile.id.toString())
                                      handleHwProvisionChange("selectedProfileIds", newIds)
                                    }}
                                  />
                                  <Label htmlFor={`profile-${profile.id}`} className="text-sm cursor-pointer font-normal">
                                    {profile.name} ({profile.type}) {profile.description ? `- ${profile.description}` : ''}
                                  </Label>
                                </div>
                              ))}
                            </div>
                          </div>
                        )
                      })()
                    )}

                    {hwProvisionDetails.oltId && (() => {
                      const selectedOlt = olts.find(o => o.id.toString() === hwProvisionDetails.oltId)
                      const loadFiles = selectedOlt?.loadFiles || []
                      return (
                        <div className="space-y-3 rounded-lg border p-3">
                          <div className="flex items-center justify-between gap-4">
                            <div>
                              <Label>Load ONT configuration file</Label>
                              <p className="text-xs text-muted-foreground">Runs after ONT registration and service-port creation.</p>
                            </div>
                            <Switch
                              checked={hwProvisionDetails.loadOntConfig}
                              disabled={loadFiles.length === 0}
                              onCheckedChange={(checked) => setHwProvisionDetails(prev => ({
                                ...prev,
                                loadOntConfig: checked,
                                selectedLoadFileId: checked ? (prev.selectedLoadFileId || loadFiles[0]?.id || "") : prev.selectedLoadFileId,
                              }))}
                            />
                          </div>
                          {hwProvisionDetails.loadOntConfig && (
                            <Select value={hwProvisionDetails.selectedLoadFileId} onValueChange={(value) => handleHwProvisionChange("selectedLoadFileId", value)}>
                              <SelectTrigger><SelectValue placeholder="Select ONT file" /></SelectTrigger>
                              <SelectContent>
                                {loadFiles.map(file => <SelectItem key={file.id} value={file.id}>{file.filename} ({file.tftpHost})</SelectItem>)}
                              </SelectContent>
                            </Select>
                          )}
                          {loadFiles.length === 0 && <p className="text-xs text-muted-foreground">Add a load file in the selected OLT first.</p>}
                        </div>
                      )
                    })()}

                    {/* Customer Devices Section */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <Label className="text-base font-semibold">{hardwareDialogMode === "change-olt" ? "Existing Device" : "Customer Devices"}</Label>
                        {hardwareDialogMode === "add" && (
                          <Button type="button" variant="outline" size="sm" onClick={() => {
                            setHwEditingDeviceIndex(null)
                            setHwDeviceDialogOpen(true)
                          }}>
                            <Plus className="h-4 w-4 mr-2" />
                            Add Device
                          </Button>
                        )}
                      </div>

                      {hwDevices.length === 0 ? (
                        <p className="text-sm text-muted-foreground italic">No devices added yet.</p>
                      ) : (
                        <div className="space-y-2">
                          {hwDevices.map((device, index) => (
                            <div key={index} className="flex items-start justify-between p-3 border rounded-lg bg-slate-50/50 dark:bg-slate-900/20">
                              <div>
                                <div className="font-semibold text-sm">{device.brand} {device.model}</div>
                                <div className="text-xs text-muted-foreground mt-0.5">
                                  {device.deviceType} • SN: {device.serialNumber} • MAC: {device.macAddress || "N/A"}
                                  {device.ponSerial && <span> • PON-SN: {device.ponSerial}</span>}
                                </div>
                                {device.notes && <div className="text-xs text-gray-500 mt-1 italic">Notes: {device.notes}</div>}
                              </div>
                              {hardwareDialogMode === "add" && <div className="flex gap-2">
                                <Button type="button" variant="ghost" size="sm" onClick={() => openDeviceDialogForEdit(index)}>
                                  Edit
                                </Button>
                                <Button type="button" variant="ghost" size="sm" className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20" onClick={() => removeDevice(index)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Autofind ONT Section */}
                    {hwProvisionDetails.oltId && (
                      <div className="space-y-4 border rounded-lg p-4 bg-muted/20">
                        <div className="flex items-center justify-between">
                          <Label className="text-sm font-semibold">ONT Discovery</Label>
                          {isAlreadyProvisioned && hardwareDialogMode !== "change-olt" ? (
                            <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 hover:bg-green-100">
                              PROVISIONED & ACTIVE
                            </Badge>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              onClick={handleAutoFindOnt}
                              disabled={
                                isAutoFinding ||
                                !hwProvisionDetails.oltId
                              }
                            >
                              {isAutoFinding ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                              Autofind ONT
                            </Button>
                          )}
                        </div>

                        {isAlreadyProvisioned && hardwareDialogMode !== "change-olt" ? (
                          <p className="text-xs text-muted-foreground">
                            The ONT device is already successfully provisioned and active on the OLT network.
                          </p>
                        ) : (
                          <>
                            {/* Show the board port that will be used */}
                            {hwProvisionDetails.useSplitter && hwProvisionDetails.splitterId && (
                              <div className="text-xs text-muted-foreground">
                                Using board port from splitter:{' '}
                                <code className="bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded font-mono">
                                  {(() => {
                                    const path = getSplitterPath(hwProvisionDetails.splitterId);
                                    return resolveSplitterBoardPort(path) || 'Not available';
                                  })()}
                                </code>
                              </div>
                            )}

                            {hwProvisionDetails.useDirectOLT && hwProvisionDetails.oltPort ? (
                              <div className="text-xs text-muted-foreground">
                                Using entered OLT port:{' '}
                                <code className="bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded font-mono">
                                  {hwProvisionDetails.oltPort}
                                </code>
                              </div>
                            ) : hwProvisionDetails.useDirectOLT && !hwProvisionDetails.useSplitter ? (
                              <div className="text-xs text-muted-foreground">
                                No OLT port specified — Autofind will scan all service boards/ports and auto-fill standard f/s/p when an ONT is selected.
                              </div>
                            ) : null}

                            {autoFindError && (
                              <Alert variant="destructive" className="py-2.5">
                                <AlertTriangle className="h-4 w-4" />
                                <AlertDescription className="text-xs">{autoFindError}</AlertDescription>
                              </Alert>
                            )}

                            {discoveredOnts.length > 0 && (
                              <div className="space-y-2">
                                <Label htmlFor="discoveredOntSelect" className="text-xs font-medium">
                                  Select Discovered ONT ({discoveredOnts.length} found)
                                </Label>
                                <SearchableSelect
                                  options={discoveredOnts.map((ont) => {
                                    const availableDevices = hwDevices.length > 0 ? hwDevices : (customer?.devices || [])
                                    const norm = normalizeIdentifier(ont.ont_id_details)
                                    const matched = availableDevices.find((d: any) => {
                                      if (d.deviceType !== "ONT") return false
                                      return [
                                        d.macAddress,
                                        d.serialNumber,
                                        d.ponSerial,
                                        convertToPonHex(d.serialNumber || "", d.brand || d.model),
                                        convertToPonHex(d.ponSerial || "", d.brand || d.model),
                                      ]
                                        .map(normalizeIdentifier)
                                        .filter(Boolean)
                                        .includes(norm)
                                    })
                                    return {
                                      value: ont.ont_id_details,
                                      label: `${ont.ont_id_details} (on ${ont.interface})`,
                                      description: matched
                                        ? `Matched device: ${matched.brand || ""} ${matched.model || ""}`.trim()
                                        : "Not in customer/assigned devices (cannot register)",
                                    }
                                  })}
                                  value={selectedDiscoveredOnt?.ont_id_details || ''}
                                  onValueChange={(value) => {
                                    const val = Array.isArray(value) ? value[0] : value
                                    handleSelectDiscoveredOnt(val)
                                  }}
                                  placeholder="Choose an ONT from the list"
                                />
                              </div>
                            )}

                            {matchedDeviceForOnt && selectedDiscoveredOnt && (
                              <Alert className="bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900/30 py-2.5">
                                <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                                <AlertDescription className="text-xs text-green-800 dark:text-green-200">
                                  Matched with device: {matchedDeviceForOnt.brand} {matchedDeviceForOnt.model}
                                  {matchedDeviceForOnt.ponSerial && ` (PON-SN: ${matchedDeviceForOnt.ponSerial})`}
                                </AlertDescription>
                              </Alert>
                            )}
                            {selectedDiscoveredOnt && !matchedDeviceForOnt && (
                              <Alert variant="destructive" className="py-2.5">
                                <AlertTriangle className="h-4 w-4" />
                                <AlertDescription className="text-xs">
                                  No matching device found. Please add a device with matching serial/MAC/PON-SN.
                                </AlertDescription>
                              </Alert>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <DialogFooter>
                    <Button variant="outline" onClick={() => setAssignHardwareOpen(false)}>Cancel</Button>
                    <Button
                      onClick={handleHwProvisionSave}
                      disabled={hwProvisionLoading || (discoveredOnts.length > 0 && (!selectedDiscoveredOnt || !matchedDeviceForOnt))}
                    >
                      {hwProvisionLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {hardwareDialogMode === "change-olt" ? "Save OLT / PON Change" : "Device Provision"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <DeviceDialog
                open={hwDeviceDialogOpen}
                onOpenChange={setHwDeviceDialogOpen}
                device={hwEditingDeviceIndex !== null ? hwDevices[hwEditingDeviceIndex] : undefined}
                onSave={handleDeviceSave}
                customerBranchId={(customer as any)?.subBranchId || (customer as any)?.branchId || null}
              />

              <EditAssignedDeviceDialog
                open={editDeviceOpen}
                onOpenChange={setEditDeviceOpen}
                device={editingDevice}
                customerId={customer.id}
                onSaveSuccess={fetchCustomerData}
              />





              <Dialog
                open={deleteDeviceOpen}
                onOpenChange={(open) => {
                  setDeleteDeviceOpen(open)
                  if (!open) {
                    setDeletingDevice(null)
                    setDeviceReceivedByUserId("")
                    setDeviceReturnNote("")
                  }
                }}
              >
                <DialogContent className="w-[95vw] sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <RotateCcw className="h-4 w-4 text-destructive" />
                      Return &amp; Remove Customer Device
                    </DialogTitle>
                    <DialogDescription>
                      Remove {deletingDevice?.brand || ""} {deletingDevice?.model || ""} (Serial: {deletingDevice?.serialNumber || "N/A"}) from this customer and assign physical custody to the receiving staff member.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-2">
                    <div className="rounded-lg border bg-amber-50/60 dark:bg-amber-950/20 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                      <div>
                        This will remove the device from the customer (OLT, TR-069 &amp; Profile), unlock its inventory batch, and assign it to the selected staff member&apos;s <strong>My Assigned Devices</strong>.
                      </div>
                      <div>
                        Device history will record both <strong>Return Initiated By</strong> (you) and <strong>Device Received By</strong> (selected staff).
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="delete-device-receiver" className="text-xs font-semibold">
                        Device Physically Received By (Staff User) <span className="text-destructive">*</span>
                      </Label>
                      <Select value={deviceReceivedByUserId} onValueChange={setDeviceReceivedByUserId}>
                        <SelectTrigger id="delete-device-receiver">
                          <SelectValue placeholder={staffReceiversLoading ? "Loading staff users..." : "Select staff user who received device *"} />
                        </SelectTrigger>
                        <SelectContent>
                          {staffReceivers.map((u) => (
                            <SelectItem key={u.id} value={String(u.id)}>
                              {u.name}{u.roleName ? ` (${u.roleName})` : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="delete-device-note" className="text-xs font-semibold">Return Remarks (Optional)</Label>
                      <Textarea
                        id="delete-device-note"
                        value={deviceReturnNote}
                        onChange={(e) => setDeviceReturnNote(e.target.value)}
                        placeholder="e.g., Customer disconnected / replaced router..."
                        rows={2}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setDeleteDeviceOpen(false)} disabled={actionLoading}>
                      Cancel
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={confirmDeleteDevice}
                      disabled={actionLoading || !deviceReceivedByUserId}
                    >
                      {actionLoading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-1.5 h-4 w-4" />}
                      Confirm Return &amp; Remove
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>





              <ConfirmDialog
                open={Boolean(rebootDevice)}
                onOpenChange={(open) => { if (!open && !rebootingSerial) setRebootDevice(null) }}
                title="Reboot ACS device?"
                description={`Send a TR-069 reboot command to ${rebootDevice?.brand || "the"} ${rebootDevice?.model || "device"} (${rebootDevice?.serialNumber || "unknown serial"})? The customer's connection may be interrupted briefly.`}
                confirmLabel="Reboot Device"
                cancelLabel="Cancel"
                onConfirm={handleRebootAcsDevice}
              />

              {(() => {
                const unmatchedInventoryItems = (customer.inventoryItems || []).filter((item: any) =>
                  !customer.devices.some((d) =>
                    (d.inventoryItemId && Number(item.id) === Number(d.inventoryItemId)) ||
                    (d.serialNumber && item.serialNumber && d.serialNumber === item.serialNumber) ||
                    (d.macAddress && item.macAddress && d.macAddress === item.macAddress)
                  )
                );
                const totalAssignedCount = customer.devices.length + unmatchedInventoryItems.length;
                return (
                  <ProfileSectionCard
                    icon={<Router className="h-4 w-4" />}
                    title="Assigned Hardware & Items"
                    subtitle="ONT terminals, routers, drop wire, and linked warehouse inventory"
                    badge={`${totalAssignedCount} item${totalAssignedCount === 1 ? "" : "s"}`}
                    badgeTone="violet"
                  >
                    {totalAssignedCount > 0 ? (
                      <div className="space-y-3">
                        {customer.devices.map((device, index) => {
                          const hasInv = hasInventoryItem(device);
                          const deviceKey = String(device.serialNumber || device.id)
                          const isRemoving = removingDeviceKey === deviceKey
                          return (
                            <div key={`${device.serialNumber || device.macAddress || index}`} className={`flex flex-col gap-3 rounded-xl border border-violet-100/90 bg-violet-50/25 p-4 transition-all hover:border-violet-300/80 hover:bg-violet-50/45 dark:border-slate-800 dark:bg-slate-800/30 sm:flex-row sm:items-center sm:justify-between ${isRemoving ? "pointer-events-none opacity-60" : ""}`}>
                              <div className="space-y-1">
                                <div className="font-medium flex items-center gap-2 flex-wrap">
                                  {device.deviceType || "Device"} {device.brand || ""} {device.model || ""}
                                  <Badge variant={device.provisioningStatus === "active" ? "default" : "secondary"}>
                                    {device.provisioningStatus?.toUpperCase() || "PENDING"}
                                  </Badge>
                                  {hasInv && <Badge variant="outline" className="text-xs">Inventory Linked</Badge>}
                                  {isRemoving && <Badge variant="secondary"><Loader2 className="mr-1 h-3 w-3 animate-spin" /> Removing...</Badge>}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  Serial: <span className="font-mono">{device.serialNumber || "N/A"}</span> | MAC: <span className="font-mono">{device.macAddress || "N/A"}</span>
                                  {device.ponSerial && ` | PON-SN: ${device.ponSerial}`}
                                  {(device as any).quantity !== undefined && (device as any).quantity !== null && (device.deviceType === "DROPWIRE" || Number((device as any).quantity) > 1) && (
                                    <> | Qty: <span className="font-medium">{(device as any).quantity}{device.deviceType === "DROPWIRE" ? " m" : ""}</span></>
                                  )}
                                </div>
                                {(((device as any).ontRxPower !== undefined && (device as any).ontRxPower !== null) || ((device as any).oltRxPower !== undefined && (device as any).oltRxPower !== null) || ((device as any).rxPower !== undefined && (device as any).rxPower !== null)) && (
                                  <div className="grid gap-3 pt-1.5 sm:grid-cols-2 max-w-md">
                                    <OpticalPowerIndicator label="ONT Rx" value={(device as any).ontRxPower ?? (device as any).rxPower ?? null} />
                                    <OpticalPowerIndicator label="OLT Rx" value={(device as any).oltRxPower ?? null} />
                                  </div>
                                )}
                                {(device as any).oltName && (
                                  <Badge variant="secondary" className="text-[11px]">
                                    {(device as any).oltName}{(device as any).servicePort ? ` / ${(device as any).servicePort}` : ""}
                                  </Badge>
                                )}
                                {device.notes && <div className="text-xs text-muted-foreground italic">Note: {device.notes}</div>}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 gap-1 text-xs font-semibold text-indigo-600 border-indigo-200 hover:bg-indigo-50 dark:border-indigo-900 dark:text-indigo-300 dark:hover:bg-indigo-950/30"
                                  onClick={() => {
                                    setSelectedMacForOlt(device.macAddress || "")
                                    setSelectedSerialForOlt(device.serialNumber || device.ponSerial || "")
                                    setOltFinderOpen(true)
                                  }}
                                  disabled={actionLoading || isRemoving}
                                >
                                  <Search className="h-3.5 w-3.5" />
                                  Find OLT
                                </Button>
                                {device.deviceType === "ONT" && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 text-xs gap-1.5"
                                    onClick={() => {
                                      setHardwareDialogMode("change-olt")
                                      setChangeOltDeviceId(device.id)
                                      setAssignHardwareOpen(true)
                                    }}
                                    disabled={actionLoading || isRemoving}
                                  >
                                    <Network className="h-3.5 w-3.5" />
                                    Change OLT/PON
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                  onClick={() => {
                                    setEditingDevice(device)
                                    setEditDeviceOpen(true)
                                  }}
                                  disabled={actionLoading || isRemoving}
                                >
                                  <Pencil className="h-4 w-4" />
                                  <span className="sr-only">Edit</span>
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                  onClick={() => handleReturnOrDeleteDevice(device)}
                                  disabled={actionLoading || isRemoving}
                                >
                                  {isRemoving ? <Loader2 className="h-4 w-4 animate-spin" /> : hasInv ? <RotateCcw className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                                  <span className="sr-only">{hasInv ? "Return" : "Delete"}</span>
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                        {unmatchedInventoryItems.map((item: any) => (
                          <div key={`inv-${item.id}`} className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="space-y-1">
                              <div className="font-medium flex items-center gap-2 flex-wrap">
                                {item.name || item.type || "Inventory Item"} {item.model ? `(${item.model})` : ""}
                                <Badge variant="outline">Inventory Assigned</Badge>
                                {item.type && <Badge variant="secondary">{item.type}</Badge>}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                Code: <span className="font-mono">{item.itemCode || `INV-${item.id}`}</span>
                                {item.serialNumber && <> | SN: <span className="font-mono">{item.serialNumber}</span></>}
                                {item.macAddress && <> | MAC: <span className="font-mono">{item.macAddress}</span></>}
                                {item.quantity !== undefined && item.quantity !== null && <> | Qty: {item.quantity} {item.unit || ""}</>}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {canReturnToStock && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 text-xs text-destructive"
                                  disabled={actionLoading}
                                  onClick={() => {
                                    setReturnHardwareItem(item)
                                    setReturnHardwareOpen(true)
                                  }}
                                >
                                  <RotateCcw className="mr-1 h-3.5 w-3.5" /> Return
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-violet-200/80 bg-violet-50/20 p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/40">No hardware or inventory items assigned yet.</div>
                    )}
                  </ProfileSectionCard>
                );
              })()}

              {(() => {
                const acsOntDevices = customer.devices.filter((d) => {
                  if (d.deviceType !== "ONT") return false;
                  const serial = String(d.serialNumber ?? "").trim();
                  return Boolean(
                    serial &&
                    serial.toLowerCase() !== "null" &&
                    serial.toLowerCase() !== "undefined" &&
                    serial.toUpperCase() !== "N/A"
                  );
                });
                if (acsOntDevices.length === 0) return null;
                return (
                  <ProfileSectionCard
                    icon={<Wifi className="h-4 w-4" />}
                    title="TR-069 ACS Device Workspace"
                    subtitle="Live ACS telemetry, WiFi/WAN/LAN settings, connected hosts, and ONT proxy"
                    badge={`${acsOntDevices.length} ONT${acsOntDevices.length === 1 ? "" : "s"}`}
                    badgeTone="sky"
                  >
                    <Tabs defaultValue={String(acsOntDevices[0].serialNumber).trim()}>
                      <TabsList className="w-full flex overflow-x-auto justify-start h-auto scrollbar-none mb-4 bg-violet-50/70 dark:bg-slate-800/70 p-1 rounded-xl border border-violet-100/80 dark:border-slate-700">
                        {acsOntDevices.map((device, idx) => {
                          const serial = String(device.serialNumber).trim();
                          const fallbackLabel = [device.brand, device.model].filter(Boolean).join(" ").trim();
                          const label = serial || fallbackLabel;
                          return (
                            <TabsTrigger key={device.id ?? serial ?? idx} value={serial} className="flex-shrink-0 rounded-lg font-mono text-xs">
                              {label}
                            </TabsTrigger>
                          );
                        })}
                      </TabsList>
                      {acsOntDevices.map((device, idx) => {
                        const serial = String(device.serialNumber).trim();
                        return (
                          <TabsContent key={device.id ?? serial ?? idx} value={serial}>
                            <CustomerAcsWorkspace
                              serialNumber={serial}
                              onRebootRequest={() => setRebootDevice({ ...device, serialNumber: serial, notes: device.notes || "" })}
                              rebooting={rebootingSerial === serial}
                            />
                          </TabsContent>
                        );
                      })}
                    </Tabs>
                  </ProfileSectionCard>
                );
              })()}
            </TabsContent>

            <TabsContent value="usage" className="space-y-4">
              <ProfileTabBanner
                icon={<BarChart className="h-5 w-5" />}
                tone="sky"
                title="Data Usage History"
                description="Historical PPPoE &amp; RADIUS download/upload consumption aggregated by day, week, or month"
                stats={[
                  { label: "Login", value: usernames[0] || "N/A", tone: "violet" },
                  { label: "Sessions", value: String(overviewRadiusSessions.length), tone: "default" },
                  { label: "Speed", value: `${customer.subscribedPkg?.packagePlanDetails?.downSpeed || "—"} Mbps`, tone: "emerald" },
                ]}
              />
              <ProfileSectionCard
                icon={<BarChart3 className="h-4 w-4" />}
                title="RADIUS Usage History & Session Breakdown"
                subtitle="Download and upload traffic aggregated from FreeRADIUS accounting records"
                badge="RADIUS Live"
                badgeTone="sky"
              >
                <DataUsageHistory usernames={usernames} />
              </ProfileSectionCard>
            </TabsContent>

            <TabsContent value="realtime" className="space-y-4">
              <ProfileTabBanner
                icon={<Activity className="h-5 w-5" />}
                tone="teal"
                title="Realtime Bandwidth Monitor"
                description="Live subscriber RX/TX throughput telemetry streamed from NAS / MikroTik / RADIUS"
                stats={[
                  { label: "Active Sessions", value: String(activeSessions.length), tone: activeSessions.length > 0 ? "emerald" : "rose" },
                  { label: "Username", value: usernames[0] || "N/A", tone: "violet" },
                  { label: "Plan", value: `${customer.subscribedPkg?.packagePlanDetails?.downSpeed || "—"} / ${customer.subscribedPkg?.packagePlanDetails?.upSpeed || "—"} Mbps`, tone: "default" },
                ]}
              />
              <ProfileSectionCard
                icon={<Activity className="h-4 w-4" />}
                title="Live Throughput & Interface Telemetry"
                subtitle="Real-time subscriber download & upload rate graph"
                badge={activeSessions.length > 0 ? "Online" : "Idle"}
                badgeTone={activeSessions.length > 0 ? "emerald" : "slate"}
              >
                <RealtimeUsageChart usernames={usernames} />
              </ProfileSectionCard>
            </TabsContent>

            <TabsContent value="documents" className="space-y-4">
              <ProfileTabBanner
                icon={<FileText className="h-5 w-5" />}
                tone="purple"
                title="KYC &amp; Customer Documents"
                description="Manage identity verification documents, address proofs, signed forms, and subscriber photos"
                stats={[
                  { label: "Total", value: String(customer.documents.length), tone: "violet" },
                  { label: "Approved", value: String(customer.documents.filter((d) => String(d.verificationStatus || "").toUpperCase() === "APPROVED").length), tone: "emerald" },
                  { label: "Pending", value: String(customer.documents.filter((d) => !d.verificationStatus || String(d.verificationStatus).toUpperCase() === "PENDING").length), tone: "amber" },
                ]}
                actions={
                  <Button size="sm" type="button" className="h-8 rounded-xl bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] text-xs font-semibold text-white" onClick={() => setDocumentUploadOpen(true)}>
                    <Upload className="mr-1.5 h-3.5 w-3.5" /> Upload Document
                  </Button>
                }
              />
              <ProfileSectionCard
                icon={<FileCheck className="h-4 w-4" />}
                title="Uploaded KYC & Subscriber Files"
                subtitle={`ID Proof: ${customer.documents.filter(d => d.documentType === "idProof").length} · Address Proof: ${customer.documents.filter(d => d.documentType === "addressProof").length} · Photos: ${customer.documents.filter(d => d.documentType === "photo").length}`}
                badge={`${customer.documents.length} file${customer.documents.length === 1 ? "" : "s"}`}
                badgeTone="violet"
              >
                <div className="space-y-4">
                  {customer.documents.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {customer.documents.map((doc) => {
                        const vStatus = String(doc.verificationStatus || "PENDING").toUpperCase();
                        const vBadgeClass =
                          vStatus === "APPROVED"
                            ? "border-emerald-500 text-emerald-600 bg-emerald-500/10"
                            : vStatus === "REJECTED"
                              ? "border-rose-500 text-rose-600 bg-rose-500/10"
                              : "border-amber-500 text-amber-600 bg-amber-500/10";
                        return (
                          <div key={doc.id} className="overflow-hidden rounded-2xl border border-violet-100/90 bg-white shadow-xs transition-all hover:border-violet-300/80 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/70">
                            <div className="h-40 bg-slate-100 dark:bg-slate-800">
                              {isImageDocument(doc) && getDocumentPreviewUrl(doc) ? (
                                <img src={getDocumentPreviewUrl(doc)} alt={doc.fileName} className="h-full w-full object-cover" />
                              ) : isPdfDocument(doc) ? (
                                <iframe src={getDocumentPreviewUrl(doc) || getDocumentDownloadUrl(doc, true)} title={doc.fileName} className="h-full w-full bg-white" />
                              ) : (
                                <div className="flex h-full items-center justify-center text-muted-foreground">
                                  <FileCheck className="h-10 w-10" />
                                </div>
                              )}
                            </div>
                            <div className="p-4 space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    {isImageDocument(doc) ? <ImageIcon className="h-4 w-4 text-primary shrink-0" /> : <FileText className="h-4 w-4 text-primary shrink-0" />}
                                    <div className="truncate font-medium">{doc.fileName}</div>
                                  </div>
                                  <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                    <Badge variant="secondary" className="text-xs">{doc.documentTag || doc.documentType}</Badge>
                                    <Badge variant="outline" className={`text-xs ${vBadgeClass}`}>{vStatus}</Badge>
                                  </div>
                                </div>
                              </div>
                              {vStatus === "REJECTED" && doc.rejectionReason && (
                                <div className="rounded bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-600">
                                  Reason: {doc.rejectionReason}
                                </div>
                              )}
                              <div className="text-xs text-muted-foreground">
                                Uploaded: {formatDate(doc.uploadedAt)} • {formatFileSize(doc.size)}
                              </div>
                              <div className="flex gap-2">
                                <Button size="sm" variant="outline" className="h-8 flex-1 text-xs" onClick={() => window.open(getDocumentPreviewUrl(doc) || getDocumentDownloadUrl(doc, true), "_blank")}>
                                  <ExternalLink className="mr-1 h-3.5 w-3.5" /> Preview
                                </Button>
                                <Button size="sm" variant="outline" className="h-8 flex-1 text-xs" onClick={() => {
                                  window.open(getDocumentDownloadUrl(doc), "_blank")
                                  toast.success(`Opening ${doc.fileName}`)
                                }}>
                                  <Download className="mr-1 h-3.5 w-3.5" /> Download
                                </Button>
                              </div>
                              <div className="flex flex-wrap gap-2 pt-1">
                                {vStatus === "REJECTED" && (
                                  <Button
                                    size="sm"
                                    variant="default"
                                    className="h-8 flex-1 text-xs"
                                    onClick={() => {
                                      setReplaceDocumentId(doc.id);
                                      const knownTypes = ["Citizenship", "NID", "Voter Card", "Passport", "PAN Card", "Driving License", "idProof", "addressProof", "photo"];
                                      const tagVal = doc.documentTag || doc.documentType;
                                      if (knownTypes.includes(tagVal)) {
                                        setDocumentType(tagVal);
                                      } else {
                                        setDocumentType("custom");
                                        setCustomDocumentTag(tagVal);
                                      }
                                      setDocumentUploadOpen(true);
                                    }}
                                  >
                                    <Upload className="mr-1 h-3.5 w-3.5" /> Re-upload
                                  </Button>
                                )}
                                {isAdminOrGlobalDocVerifier && (
                                  <>
                                    {vStatus !== "APPROVED" && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-8 flex-1 text-xs border-emerald-500 text-emerald-600 hover:bg-emerald-500/10"
                                        disabled={verifyingDocId === doc.id}
                                        onClick={() => handleVerifyDocument(doc.id, "APPROVED")}
                                      >
                                        <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Approve
                                      </Button>
                                    )}
                                    {vStatus !== "REJECTED" && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-8 flex-1 text-xs border-rose-500 text-rose-600 hover:bg-rose-500/10"
                                        disabled={verifyingDocId === doc.id}
                                        onClick={() => { setRejectDialogDoc(doc); setRejectReason("") }}
                                      >
                                        <XCircle className="mr-1 h-3.5 w-3.5" /> Reject
                                      </Button>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-violet-200/80 bg-violet-50/20 p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/40">No documents uploaded for this customer</div>
                  )}
                </div>
              </ProfileSectionCard>
            </TabsContent>

            <TabsContent value="radius" className="space-y-4">
              <ProfileTabBanner
                icon={<Key className="h-5 w-5" />}
                tone="sky"
                title="RADIUS Sessions &amp; Authentication Logs"
                description="Inspect active PPPoE/Hotspot sessions, IP/MAC bindings, CoA disconnects, and RADIUS auth history"
                stats={[
                  { label: "Active Sessions", value: String(activeSessions.length), tone: activeSessions.length > 0 ? "emerald" : "rose" },
                  { label: "Primary User", value: usernames[0] || "N/A", tone: "violet" },
                ]}
                actions={
                  <Button size="sm" variant="outline" className="h-8 rounded-xl border-violet-200 text-xs font-semibold" onClick={fetchActiveSessions} disabled={activeSessionsLoading}>
                    <RefreshCw className={`mr-1.5 h-3.5 w-3.5 text-violet-600 ${activeSessionsLoading ? "animate-spin" : ""}`} /> Refresh Sessions
                  </Button>
                }
              />
              <ProfileSectionCard
                icon={<Wifi className="h-4 w-4" />}
                title="Active RADIUS Sessions"
                subtitle="Currently active PPPoE / Hotspot sessions on the RADIUS server"
                badge={`${activeSessions.length} online`}
                badgeTone={activeSessions.length > 0 ? "emerald" : "slate"}
              >
                {activeSessionsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    <span className="ml-2 text-muted-foreground">Loading active sessions...</span>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {activeSessions.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-violet-200/80 bg-violet-50/20 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/40">
                        No active sessions found on the RADIUS server.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-violet-100/80 dark:border-slate-800">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-violet-100 bg-violet-50/70 dark:border-slate-800 dark:bg-slate-800/60">
                              <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Username</th>
                              <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">IP Address</th>
                              <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">NAS IP</th>
                              <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Start Time</th>
                              <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Uptime</th>
                              <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Usage (DL/UL)</th>
                              <th className="text-right py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeSessions.map((session: any, idx: number) => {
                              const usageStr = `${session.data_out || "0 B"} / ${session.data_in || "0 B"}`;

                              // Compute uptime from acctstarttime (started_at)
                              let uptimeStr = "N/A";
                              if (session.acctstarttime) {
                                const diffSec = Math.floor((Date.now() - new Date(session.acctstarttime).getTime()) / 1000);
                                uptimeStr = diffSec > 0 ? formatDuration(diffSec) : "00:00:00";
                              }

                              return (
                                <tr key={session.acctsessionid || idx} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                  <td className="py-2 px-3 font-mono text-xs">{session.username}</td>
                                  <td className="py-2 px-3 font-mono text-xs">
                                    {session.framedipaddress && session.framedipaddress !== "N/A" ? (
                                      <a
                                        href={`http://${session.framedipaddress}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
                                        title={`Open http://${session.framedipaddress} in new tab`}
                                      >
                                        {session.framedipaddress}
                                        <ExternalLink className="h-3 w-3" />
                                      </a>
                                    ) : (
                                      "N/A"
                                    )}
                                  </td>
                                  <td className="py-2 px-3 font-mono text-xs">{session.nasipaddress || "N/A"}</td>
                                  <td className="py-2 px-3 text-xs">
                                    {session.acctstarttime ? new Date(session.acctstarttime).toLocaleString() : "N/A"}
                                  </td>
                                  <td className="py-2 px-3 text-xs font-mono">
                                    {uptimeStr}
                                  </td>
                                  <td className="py-2 px-3 text-xs font-mono">{usageStr}</td>
                                  <td className="py-2 px-3 text-right">
                                    <div className="flex justify-end gap-2">
                                      <Button
                                        size="sm"
                                        variant="destructive"
                                        className="h-7 px-2 text-xs"
                                        onClick={() => handleDisconnectSessionId(session.acctsessionid)}
                                        disabled={actionLoading}
                                      >
                                        Disconnect
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                    {customer?.connectionUsers && customer.connectionUsers.length > 0 && activeSessions.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                        {customer.connectionUsers.map((u) => {
                          const userHasSession = activeSessions.some(s => s.username === u.username);
                          if (!userHasSession) return null;
                          return (
                            <Button
                              key={u.id}
                              size="sm"
                              variant="outline"
                              className="text-xs text-red-600 hover:text-red-700 border-red-200 hover:bg-red-50 dark:border-red-900/30 dark:hover:bg-red-950/20"
                              onClick={() => handleDisconnectAllSessions(u.username)}
                              disabled={actionLoading}
                            >
                              Disconnect All Sessions for {u.username}
                            </Button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </ProfileSectionCard>

              <ProfileSectionCard
                icon={<Key className="h-4 w-4" />}
                title="RADIUS Authentication & Login History"
                subtitle="Authentication replies, MAC bindings, NAS details, and session disconnect logs"
                actions={
                  <Button size="sm" variant="outline" onClick={fetchRadiusAuthLogs} disabled={radiusAuthLoading} className="h-8 rounded-xl border-violet-200 text-xs font-semibold gap-1.5">
                    <RefreshCw className={`h-3.5 w-3.5 text-violet-600 ${radiusAuthLoading ? 'animate-spin' : ''}`} />
                    Refresh Logs
                  </Button>
                }
              >
                {radiusAuthLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    <span className="ml-2 text-muted-foreground">Loading auth logs...</span>
                  </div>
                ) : (() => {
                  const logsToRender = (radiusAuthLogs && radiusAuthLogs.length > 0)
                    ? radiusAuthLogs
                    : (customer?.connectionUsers && customer.connectionUsers.length > 0)
                      ? customer.connectionUsers.map((user: any) => ({
                        id: `virtual-${user.id}`,
                        date: null,
                        username: user.username,
                        password: "N/A",
                        mac: "N/A",
                        calledId: "N/A",
                        framedIp: "N/A",
                        nasIp: "N/A",
                        nasPort: "N/A",
                        reply: "N/A",
                        reason: "No radius logs found (using database profile)"
                      }))
                      : [];

                  return (
                    <div className="overflow-x-auto rounded-xl border border-violet-100/80 dark:border-slate-800">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-violet-100 bg-violet-50/70 dark:border-slate-800 dark:bg-slate-800/60">
                            <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Date</th>
                            <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Disconnect Time</th>
                            <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Usage (DL / UL)</th>
                            <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Username</th>
                            <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Password</th>
                            <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">MAC</th>
                            <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Called ID</th>
                            <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Framed IP</th>
                            <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">NAS IP</th>
                            <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">NAS Port</th>
                            <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Reply</th>
                            <th className="text-left py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Reason</th>
                          </tr>
                        </thead>
                        <tbody>
                          {logsToRender.length === 0 ? (
                            <tr>
                              <td colSpan={12} className="text-center py-8 text-muted-foreground">
                                No connection user saved for this customer.
                              </td>
                            </tr>
                          ) : (
                            logsToRender.map((log: any, idx: number) => (
                              <tr key={log.id || idx} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                <td className="py-2 px-3 whitespace-nowrap text-xs">
                                  {log.date ? new Date(log.date).toLocaleString() : "N/A"}
                                </td>
                                <td className="py-2 px-3 whitespace-nowrap text-xs text-muted-foreground">
                                  {log.disconnectTime ? new Date(log.disconnectTime).toLocaleString() : "—"}
                                </td>
                                <td className="py-2 px-3 whitespace-nowrap font-mono text-xs">
                                  {log.downloadBytes || log.uploadBytes
                                    ? `${((Number(log.downloadBytes || 0)) / (1024 * 1024)).toFixed(2)} MB / ${((Number(log.uploadBytes || 0)) / (1024 * 1024)).toFixed(2)} MB`
                                    : "—"}
                                </td>
                                <td className="py-2 px-3 font-mono text-xs">{log.username}</td>
                                <td className="py-2 px-3">
                                  {log.reply === 'Access-Reject' ? (
                                    <span className="font-mono text-xs bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 px-2 py-0.5 rounded">
                                      {log.password}
                                    </span>
                                  ) : log.password === 'N/A' ? (
                                    <span className="font-mono text-xs text-muted-foreground">N/A</span>
                                  ) : (
                                    <span className="font-mono text-xs text-muted-foreground">••••••••</span>
                                  )}
                                </td>
                                <td className="py-2 px-3">
                                  <div className="flex items-center gap-2 whitespace-nowrap">
                                    <span className="font-mono text-xs">{log.mac || "N/A"}</span>
                                    {log.macMismatch && (
                                      <Badge variant="destructive" className="text-[10px] px-1.5 py-0">MAC Mismatch</Badge>
                                    )}
                                    {canMacReset &&
                                      log.reply === "Access-Accept" &&
                                      (log.boundMac || /^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$/.test(String(log.mac || ""))) &&
                                      log.username && (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          className="h-7 gap-1 px-2 text-xs"
                                          disabled={bindingRadiusMac !== null}
                                          onClick={() => bindRadiusMac(log.username, log.boundMac || log.mac, !log.boundMac)}
                                          title={log.boundMac
                                            ? `Remove Calling-Station-Id ${log.boundMac} from ${log.username}`
                                            : `Bind ${log.mac} to ${log.username} as Calling-Station-Id`}
                                        >
                                          {bindingRadiusMac === `${log.username}:${log.boundMac ? "unbind" : "bind"}` ? (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                          ) : (
                                            <Link className="h-3 w-3" />
                                          )}
                                          {log.boundMac ? "Unbind MAC" : "Bind MAC"}
                                        </Button>
                                      )}
                                  </div>
                                </td>
                                <td className="py-2 px-3 font-mono text-xs">{log.calledId || "N/A"}</td>
                                <td className="py-2 px-3 font-mono text-xs">
                                  {log.framedIp && log.framedIp !== "N/A" ? (
                                    <a
                                      href={`http://${log.framedIp}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
                                      title={`Open http://${log.framedIp} in new tab`}
                                    >
                                      {log.framedIp}
                                      <ExternalLink className="h-3 w-3" />
                                    </a>
                                  ) : (
                                    "N/A"
                                  )}
                                </td>
                                <td className="py-2 px-3 font-mono text-xs">{log.nasIp || "N/A"}</td>
                                <td className="py-2 px-3 font-mono text-xs">{log.nasPort || "N/A"}</td>
                                <td className="py-2 px-3">
                                  {(() => {
                                    const replyText = String(log.reply || "N/A").trim();
                                    const replyLower = replyText.toLowerCase();
                                    const badgeClass =
                                      replyLower === "access-accept" || replyLower === "accounting (active)"
                                        ? "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800 hover:bg-emerald-100"
                                        : replyLower === "access-reject" || replyLower === "expired" || replyLower === "disabled" || replyLower === "session ended"
                                          ? "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800 hover:bg-red-100"
                                          : replyLower === "not dialed" || replyLower === "not provisioned" || replyLower.includes("stale")
                                            ? "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800 hover:bg-amber-100"
                                            : "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
                                    return (
                                      <Badge variant="outline" className={`text-xs whitespace-nowrap font-medium ${badgeClass}`}>
                                        {replyText}
                                      </Badge>
                                    );
                                  })()}
                                </td>
                                <td className="py-2 px-3 text-xs text-foreground">{log.reason || "N/A"}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </ProfileSectionCard>
            </TabsContent>

            <TabsContent value="nettv" className="space-y-4">
              <ProfileTabBanner
                icon={<Tv className="h-5 w-5" />}
                tone="purple"
                title="IPTV / NetTV Subscriber Service"
                description="Manage linked IPTV/NetTV subscriber credentials, STB devices, packages, and live sync"
                stats={[
                  { label: "Linked User", value: getLinkedNettvUsername(customer) || "Not linked", tone: getLinkedNettvUsername(customer) ? "violet" : "amber" },
                  { label: "Provisioned", value: isNettvProvisioned ? "ACTIVE" : "PENDING", tone: isNettvProvisioned ? "emerald" : "amber" },
                ]}
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-xl border-violet-200 text-xs font-semibold"
                      onClick={() => {
                        setNettvProvisionUsername(getLinkedNettvUsername(customer))
                        setNettvDeviceOrderOpen(true)
                      }}
                      disabled={!getLinkedNettvUsername(customer)}
                    >
                      <Tv className="mr-1.5 h-3.5 w-3.5 text-violet-600" /> Manage STB &amp; Package
                    </Button>
                    {nettvDetails && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setNettvPasswordForm({ password: "", conf_password: "" });
                          setNettvPasswordOpen(true);
                        }}
                        className="h-8 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-xs font-semibold text-white border-0"
                      >
                        <Key className="mr-1.5 h-3.5 w-3.5" /> Change Password
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={handleSyncNettv}
                      disabled={syncingNettv || loadingNettv || !getLinkedNettvUsername(customer)}
                      className="h-8 rounded-xl bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] text-xs font-semibold text-white border-0"
                    >
                      {syncingNettv ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
                      Sync IPTV / NetTV
                    </Button>
                  </div>
                }
              />

              {loadingNettv ? (
                <div className="flex flex-col items-center justify-center p-8 bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-slate-100 dark:border-slate-800">
                  <Loader2 className="h-8 w-8 animate-spin text-purple-600 mb-2" />
                  <p className="text-slate-500 dark:text-slate-400">Loading NetTV subscriber details...</p>
                </div>
              ) : nettvMessage ? (
                <div className="p-6 bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 rounded-lg border border-amber-200 dark:border-amber-900/50 flex items-center space-x-3">
                  <AlertTriangle className="h-6 w-6 flex-shrink-0" />
                  <div>
                    <p className="font-medium">NetTV Info</p>
                    <p className="text-sm opacity-90">{nettvMessage}</p>
                  </div>
                </div>
              ) : nettvDetails ? (
                (() => {
                  const sub = nettvDetails.subscriber || {};
                  const details = sub.details || {};

                  // Construct full name
                  const fullName = details.fname
                    ? `${details.fname || ""} ${details.mname || ""} ${details.lname || ""}`.trim()
                    : sub.fname
                      ? `${sub.fname} ${sub.lname || ""}`.trim()
                      : "N/A";

                  // Construct phone/mobile
                  const phone = details.phone_no || details.mobile_no || sub.phone_no || sub.mobile_no || "N/A";

                  // Construct address
                  const address = details.address || sub.address || "N/A";
                  const city = details.city || "N/A";
                  const district = details.district || "N/A";
                  const province = details.province_info?.name || details.province || "N/A";
                  const country = details.country_info?.name || "Nepal";

                  // Reseller info
                  const reseller = sub.reseller || {};

                  // User STBs list
                  const userStbs = sub.user_stbs || nettvDetails.stbs || [];

                  return (
                    <div className="space-y-4">
                      {/* Grid of basic info */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

                        {/* Subscriber Account Details */}
                        <ProfileSectionCard
                          icon={<Tv className="h-4 w-4" />}
                          title="Subscriber Account Details"
                          badge={sub.status === 1 ? "Active" : "Inactive"}
                          badgeTone={sub.status === 1 ? "emerald" : "rose"}
                        >
                          <div className="space-y-0.5">
                            <ProfileDetailRow label="Username" value={sub.username || "N/A"} mono />
                            <ProfileDetailRow label="ERP ID" value={sub.erp_id || "N/A"} mono />
                            <ProfileDetailRow label="Registration Type" value={<span className="capitalize">{sub.registration_type || "N/A"}</span>} />
                            <ProfileDetailRow label="Wallet / Remote" value={`${sub.is_wallet_enable ? "Wallet ON" : "Wallet OFF"} · ${sub.is_remote_enable ? "Remote ON" : "Remote OFF"}`} />
                            <ProfileDetailRow label="Balance" value={`NPR ${sub.balance ?? 0}`} highlight mono />
                            <ProfileDetailRow label="Due Amount" value={`NPR ${sub.due_amount ?? 0}`} mono />
                            <ProfileDetailRow label="Created / Updated" value={<span className="text-[11px] font-normal text-slate-500">{sub.created_at || "N/A"} · {sub.updated_at || "N/A"}</span>} />
                          </div>
                        </ProfileSectionCard>

                        {/* Subscriber Contact Details */}
                        <ProfileSectionCard
                          icon={<User className="h-4 w-4" />}
                          title="Subscriber Contact & Address"
                        >
                          <div className="space-y-0.5">
                            <ProfileDetailRow label="Full Name" value={fullName} />
                            <ProfileDetailRow label="Email" value={sub.email || "N/A"} />
                            <ProfileDetailRow label="Phone Number" value={phone} mono />
                            <ProfileDetailRow label="Address" value={address} />
                            <ProfileDetailRow label="City / District" value={`${city} / ${district}`} />
                            <ProfileDetailRow label="Province / Country" value={`${province} / ${country}`} />
                          </div>
                        </ProfileSectionCard>

                      </div>

                      {/* Reseller Details */}
                      {reseller.id && (
                        <ProfileSectionCard icon={<Building2 className="h-4 w-4" />} title="Reseller Details" badge={`#${reseller.id}`} badgeTone="violet">
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div className="p-3 rounded-xl border border-violet-100/80 bg-violet-50/30 dark:border-slate-800 dark:bg-slate-800/40">
                              <span className="text-[11px] text-slate-500 block mb-0.5">Reseller Name</span>
                              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{reseller.name}</span>
                            </div>
                            <div className="p-3 rounded-xl border border-violet-100/80 bg-violet-50/30 dark:border-slate-800 dark:bg-slate-800/40">
                              <span className="text-[11px] text-slate-500 block mb-0.5">Username / Profile</span>
                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{reseller.username} ({reseller.profile || "N/A"})</span>
                            </div>
                            <div className="p-3 rounded-xl border border-violet-100/80 bg-violet-50/30 dark:border-slate-800 dark:bg-slate-800/40">
                              <span className="text-[11px] text-slate-500 block mb-0.5">Contact Info</span>
                              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{reseller.mobile_no || "N/A"} · {reseller.email || "N/A"}</span>
                            </div>
                            <div className="p-3 rounded-xl border border-violet-100/80 bg-violet-50/30 dark:border-slate-800 dark:bg-slate-800/40">
                              <span className="text-[11px] text-slate-500 block mb-0.5">Reseller Balance</span>
                              <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">NPR {reseller.credit_balance ?? 0}</span>
                            </div>
                          </div>
                        </ProfileSectionCard>
                      )}

                      {/* Set Top Box List card */}
                      <ProfileSectionCard icon={<Box className="h-4 w-4" />} title="Provisioned Set Top Boxes (STBs)" badge={`${userStbs.length} STB${userStbs.length === 1 ? "" : "s"}`} badgeTone="violet">
                        {(!userStbs || userStbs.length === 0) ? (
                          <p className="text-slate-500 dark:text-slate-400 p-4 text-center">No STBs provisioned for this subscriber.</p>
                        ) : (
                          <div className="space-y-6">
                            {userStbs.map((stbItem: any, index: number) => {
                              const mainStb = stbItem.stb || stbItem || {};
                              const stbStatus = stbItem.status || mainStb.status || "N/A";
                              const isActive = String(stbStatus) === "1" || String(stbStatus).toLowerCase() === "active";
                              const pkgs = stbItem.stb_packages || mainStb.subscribed_packages || stbItem.subscribed_packages || stbItem.active_package || [];

                              let maxExpiry = "N/A";
                              pkgs.forEach((pkg: any) => {
                                const exp = pkg.expiry_date || pkg.package_subscription_details?.[0]?.expiry_date;
                                if (exp) {
                                  if (maxExpiry === "N/A" || new Date(exp) > new Date(maxExpiry)) {
                                    maxExpiry = exp;
                                  }
                                }
                              });

                              return (
                                <div key={index} className="p-4 bg-slate-50/50 dark:bg-slate-800/30 rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
                                  <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-2">
                                    <div className="flex items-center space-x-2">
                                      <Tv className="h-5 w-5 text-purple-600" />
                                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                                        STB #{index + 1} ({stbItem.stb_label || stbItem.type || mainStb.model?.name || "OTT"})
                                      </span>
                                    </div>
                                    <Badge variant={isActive ? "default" : "destructive"}>
                                      {isActive ? "Active" : "Inactive"}
                                    </Badge>
                                  </div>

                                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                                    <div>
                                      <span className="text-xs text-muted-foreground block mb-1">Serial Number</span>
                                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">{mainStb.serial || "N/A"}</span>
                                    </div>
                                    <div>
                                      <span className="text-xs text-muted-foreground block mb-1">MAC Address</span>
                                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">{mainStb.mac || "N/A"}</span>
                                    </div>
                                    <div>
                                      <span className="text-xs text-muted-foreground block mb-1">Chip ID</span>
                                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">{mainStb.chip_id || "N/A"}</span>
                                    </div>
                                    <div>
                                      <span className="text-xs text-muted-foreground block mb-1">Expiry Date</span>
                                      <span className="font-medium text-slate-800 dark:text-slate-200">
                                        {maxExpiry !== "N/A" ? new Date(maxExpiry).toLocaleDateString() : "N/A"}
                                      </span>
                                    </div>
                                  </div>

                                  {/* STB Packages list */}
                                  <div className="space-y-2 pt-2">
                                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">STB Packages</h4>
                                    {pkgs.length === 0 ? (
                                      <p className="text-xs text-slate-500 dark:text-slate-400">No active packages on this STB.</p>
                                    ) : (
                                      <div className="overflow-x-auto rounded-lg border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
                                        <table className="w-full text-left text-xs border-collapse">
                                          <thead>
                                            <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40">
                                              <th className="py-2.5 px-3 font-semibold">Package Name</th>
                                              <th className="py-2.5 px-3 font-semibold">Price</th>
                                              <th className="py-2.5 px-3 font-semibold">Expiry Date</th>
                                              <th className="py-2.5 px-3 font-semibold">Status</th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {pkgs.map((pkg: any, pkgIdx: number) => {
                                              const expStr = pkg.expiry_date || pkg.package_subscription_details?.[0]?.expiry_date;
                                              const isPkgActive = expStr ? new Date(expStr) > new Date() : (pkg.status === "Active" || pkg.status === 1);
                                              return (
                                                <tr key={pkgIdx} className="border-b border-slate-100 dark:border-slate-800 last:border-0 hover:bg-slate-50 dark:hover:bg-slate-800/20">
                                                  <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">
                                                    {pkg.package_config_name || pkg.name || `Pkg ID: ${pkg.package_id || pkg.id}`}
                                                  </td>
                                                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                                                    Rs. {pkg.price || pkg.package_price || 0}
                                                  </td>
                                                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                                                    {expStr ? new Date(expStr).toLocaleDateString() : "N/A"}
                                                  </td>
                                                  <td className="py-2.5 px-3">
                                                    <Badge variant={isPkgActive ? "default" : "secondary"} className="text-[10px]">
                                                      {isPkgActive ? "Active" : "Expired"}
                                                    </Badge>
                                                  </td>
                                                </tr>
                                              );
                                            })}
                                          </tbody>
                                        </table>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </ProfileSectionCard>
                      <ProfileSectionCard icon={<FileText className="h-4 w-4" />} title="IPTV / NetTV Orders" badge={`${nettvOrders.length} order${nettvOrders.length === 1 ? "" : "s"}`} badgeTone="violet">
                        {nettvOrders.length === 0 ? <p className="p-4 text-center text-xs text-slate-500">No NetTV orders found for this subscriber.</p> : <div className="space-y-2">
                          {nettvOrders.map((order: any, index: number) => <div key={order.id || index} className="grid gap-2 rounded-xl border border-violet-100/80 bg-violet-50/25 p-3 text-xs sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-800/40">
                            <div><span className="block text-[10px] uppercase tracking-wider text-slate-500">Order</span><span className="font-mono font-bold">#{order.id || order.order_id || index + 1}</span></div>
                            <div><span className="block text-[10px] uppercase tracking-wider text-slate-500">Package</span><span className="font-semibold">{order.package_name || order.name || order.package?.name || "N/A"}</span></div>
                            <div><span className="block text-[10px] uppercase tracking-wider text-slate-500">Quantity / Amount</span><span className="font-mono font-semibold text-violet-700 dark:text-violet-300">{order.qty || order.quantity || 1} · Rs. {order.amount || order.total || order.price || 0}</span></div>
                            <div><span className="block text-[10px] uppercase tracking-wider text-slate-500">Status</span><Badge variant="secondary" className="mt-0.5">{order.status || "Active"}</Badge></div>
                          </div>)}
                        </div>}
                      </ProfileSectionCard>
                    </div>
                  );
                })()
              ) : (
                <div className="p-8 text-center bg-white/95 dark:bg-slate-900 rounded-2xl border border-violet-200/70 dark:border-slate-800 shadow-xs">
                  <p className="text-xs text-slate-500 dark:text-slate-400">No NetTV details available. Click Sync IPTV / NetTV to retrieve.</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="support" className="space-y-4">
              <ProfileTabBanner
                icon={<LifeBuoy className="h-5 w-5" />}
                tone="amber"
                title="Support Tickets &amp; Escalations"
                description="Track, open, and respond to subscriber technical support tickets and field escalations"
                stats={[
                  { label: "Subscriber", value: customer.customerUniqueId || `#${customer.id}`, tone: "violet" },
                  { label: "Phone", value: customer.phoneNumber || "N/A", tone: "default" },
                ]}
              />
              <CustomerTickets
                customerId={customer.id}
                customerName={[customer.lead?.firstName, customer.lead?.middleName, customer.lead?.lastName].filter(Boolean).join(" ").trim() || customer.customerUniqueId || `Customer #${customer.id}`}
                customerUniqueId={customer.customerUniqueId}
                branchId={customer.branchId}
                subBranchId={customer.subBranchId}
                branchName={customer.subBranch?.name || customer.branch?.name || null}
              />
            </TabsContent>

            <TabsContent value="audit" className="space-y-4">
              <ProfileTabBanner
                icon={<History className="h-5 w-5" />}
                tone="purple"
                title="Customer &amp; Lead Activity History"
                description="Complete chronological audit trail of actions taken by staff and automated systems"
                stats={[
                  { label: "Events", value: String(auditLogs.length), tone: "violet" },
                ]}
                actions={
                  <Button variant="outline" size="sm" onClick={fetchAuditLogs} disabled={loadingAudit} className="h-8 rounded-xl border-violet-200 text-xs font-semibold">
                    <RotateCcw className={`h-3.5 w-3.5 mr-1.5 text-violet-600 ${loadingAudit ? "animate-spin" : ""}`} /> Refresh
                  </Button>
                }
              />
              <ProfileSectionCard
                icon={<History className="h-4 w-4" />}
                title="Account Audit Timeline"
                subtitle="Chronological staff & automated system actions recorded for this subscriber"
                badge={`${auditLogs.length} event${auditLogs.length === 1 ? "" : "s"}`}
                badgeTone="violet"
              >
                <div>
                  {loadingAudit ? (
                    <div className="space-y-3 py-6">
                      <div className="h-4 bg-violet-100/70 dark:bg-slate-800 rounded w-1/4 animate-pulse"></div>
                      <div className="h-4 bg-violet-100/70 dark:bg-slate-800 rounded w-3/4 animate-pulse"></div>
                      <div className="h-4 bg-violet-100/70 dark:bg-slate-800 rounded w-1/2 animate-pulse"></div>
                    </div>
                  ) : auditLogs.length === 0 ? (
                    <div className="text-center py-10 text-xs text-slate-500 border border-dashed border-violet-200/80 rounded-xl bg-violet-50/20 dark:border-slate-800 dark:bg-slate-900/40">
                      No activity log history recorded for this customer.
                    </div>
                  ) : (
                    <div className="relative border-l-2 border-violet-200/80 dark:border-slate-800 ml-3 pl-6 space-y-5">
                      {auditLogs.map((log: any) => {
                        const summary = formatAuditLogSummary(log);
                        return (
                          <div key={log.id} className="relative group">
                            <div className="absolute -left-[31px] top-1.5 w-3 h-3 rounded-full bg-violet-600 border-2 border-white dark:border-slate-900 ring-4 ring-violet-100 dark:ring-violet-950/40 group-hover:scale-110 transition-transform" />

                            <div className="rounded-xl border border-violet-100/90 bg-violet-50/25 p-3.5 dark:border-slate-800 dark:bg-slate-800/35">
                              <div className="flex flex-col md:flex-row md:items-center justify-between gap-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                                    {summary.title}
                                  </span>
                                  <span className="rounded-full bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300 uppercase">
                                    {String(log.action || "event").replace(/_/g, " ")}
                                  </span>
                                </div>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                                  {new Date(log.timestamp).toLocaleString()}
                                </span>
                              </div>

                              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                Actor: <span className="font-medium text-slate-700 dark:text-slate-200">{log.user?.name || "System"}</span>
                                {log.user?.email ? ` (${log.user.email})` : ""}
                                {log.ip ? ` · IP ${log.ip}` : ""}
                              </div>

                              {summary.metaPairs.length > 0 && (
                                <div className="mt-2.5 flex flex-wrap gap-1.5">
                                  {summary.metaPairs.slice(0, 8).map((pair, pIdx) => (
                                    <span
                                      key={`${pair.key}-${pIdx}`}
                                      className="inline-flex items-center gap-1 rounded-lg border border-violet-100 bg-white px-2 py-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                                    >
                                      <span className="text-slate-500 dark:text-slate-400">{pair.key}:</span>
                                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[180px]">{pair.value}</span>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </ProfileSectionCard>
            </TabsContent>

            <TabsContent value="notes" className="space-y-4">
              <ProfileTabBanner
                icon={<StickyNote className="h-5 w-5" />}
                tone="amber"
                title="Customer Sticky Notes"
                description="Pin internal team reminders, callback schedules, site notes, and handoff instructions"
                stats={[
                  { label: "Total Notes", value: String(customerNotes.length), tone: "violet" },
                  { label: "Pinned", value: String(customerNotes.filter((n: any) => n.isPinned).length), tone: "amber" },
                ]}
              />
              <ProfileSectionCard
                icon={<StickyNote className="h-4 w-4" />}
                title="Team Sticky Notes & Reminders"
                subtitle="Color-coded internal handoff notes pinned to this subscriber account"
                badge={`${customerNotes.length} note${customerNotes.length === 1 ? "" : "s"}`}
                badgeTone="amber"
              >
                <div className="space-y-6">
                  <div className="rounded-xl border border-amber-200/70 dark:border-amber-800/40 bg-amber-50/60 dark:bg-amber-950/15 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-semibold text-sm">
                        <StickyNote className="h-4 w-4 text-amber-600" />
                        {editingNoteId ? "Edit Sticky Note" : "Add New Sticky Note"}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {(["yellow", "amber", "blue", "green", "pink", "purple"] as const).map((clr) => {
                          const dotClasses: Record<string, string> = {
                            yellow: "bg-yellow-300 border-yellow-500",
                            amber: "bg-amber-300 border-amber-500",
                            blue: "bg-sky-300 border-sky-500",
                            green: "bg-emerald-300 border-emerald-500",
                            pink: "bg-rose-300 border-rose-500",
                            purple: "bg-violet-300 border-violet-500",
                          }
                          return (
                            <button
                              key={clr}
                              type="button"
                              onClick={() => setNoteColor(clr)}
                              className={`h-5 w-5 rounded-full border-2 transition-transform ${dotClasses[clr]} ${noteColor === clr ? "scale-125 ring-2 ring-offset-1 ring-slate-600" : "opacity-70 hover:opacity-100"}`}
                              title={`Color: ${clr}`}
                            />
                          )
                        })}
                        <Button
                          type="button"
                          size="sm"
                          variant={notePinned ? "default" : "outline"}
                          className="ml-2 h-7 px-2 text-xs"
                          onClick={() => setNotePinned(p => !p)}
                        >
                          <Pin className="h-3.5 w-3.5 mr-1" />
                          {notePinned ? "Pinned" : "Pin"}
                        </Button>
                      </div>
                    </div>

                    <Input
                      placeholder="Optional title (e.g. Call back at 4 PM, ONT location on roof...)"
                      value={noteTitle}
                      onChange={(e) => setNoteTitle(e.target.value)}
                      disabled={savingNote}
                    />
                    <Textarea
                      placeholder="Write a sticky note for this customer..."
                      rows={3}
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      disabled={savingNote}
                    />
                    <div className="flex justify-end gap-2">
                      {editingNoteId && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={savingNote}
                          onClick={() => {
                            setEditingNoteId(null)
                            setNoteTitle("")
                            setNoteContent("")
                            setNoteColor("yellow")
                            setNotePinned(false)
                          }}
                        >
                          Cancel Edit
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        disabled={savingNote || !noteContent.trim()}
                        onClick={handleSaveCustomerNote}
                      >
                        {savingNote ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Plus className="h-4 w-4 mr-1.5" />}
                        {editingNoteId ? "Update Note" : "Add Sticky Note"}
                      </Button>
                    </div>
                  </div>

                  {notesLoading ? (
                    <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                      <Loader2 className="h-5 w-5 animate-spin mr-2" />
                      Loading sticky notes...
                    </div>
                  ) : customerNotes.length === 0 ? (
                    <div className="text-center py-10 text-sm text-muted-foreground border border-dashed rounded-lg">
                      No sticky notes yet. Add a note above to keep quick reminders on this customer profile.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {customerNotes.map((note: any) => {
                        const cardTheme: Record<string, string> = {
                          yellow: "bg-yellow-100/90 border-yellow-300 text-yellow-950 dark:bg-yellow-900/30 dark:border-yellow-700/60 dark:text-yellow-100",
                          amber: "bg-amber-100/90 border-amber-300 text-amber-950 dark:bg-amber-900/30 dark:border-amber-700/60 dark:text-amber-100",
                          blue: "bg-sky-100/90 border-sky-300 text-sky-950 dark:bg-sky-900/30 dark:border-sky-700/60 dark:text-sky-100",
                          green: "bg-emerald-100/90 border-emerald-300 text-emerald-950 dark:bg-emerald-900/30 dark:border-emerald-700/60 dark:text-emerald-100",
                          pink: "bg-rose-100/90 border-rose-300 text-rose-950 dark:bg-rose-900/30 dark:border-rose-700/60 dark:text-rose-100",
                          purple: "bg-violet-100/90 border-violet-300 text-violet-950 dark:bg-violet-900/30 dark:border-violet-700/60 dark:text-violet-100",
                        }
                        const theme = cardTheme[note.color] || cardTheme.yellow
                        return (
                          <div
                            key={note.id}
                            className={`relative rounded-xl border-2 p-4 shadow-sm flex flex-col justify-between gap-3 transition-shadow hover:shadow-md ${theme}`}
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2 mb-1.5">
                                <h4 className="font-semibold text-sm leading-snug break-words">
                                  {note.title || "Sticky Note"}
                                </h4>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleCustomerNotePin(note)}
                                    className={`p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 ${note.isPinned ? "text-amber-700 dark:text-amber-300" : "opacity-50"}`}
                                    title={note.isPinned ? "Unpin" : "Pin to top"}
                                  >
                                    <Pin className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingNoteId(note.id)
                                      setNoteTitle(note.title || "")
                                      setNoteContent(note.content || "")
                                      setNoteColor(note.color || "yellow")
                                      setNotePinned(Boolean(note.isPinned))
                                    }}
                                    className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 opacity-75 hover:opacity-100"
                                    title="Edit note"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCustomerNote(note.id)}
                                    className="p-1 rounded hover:bg-red-500/20 text-red-700 dark:text-red-300"
                                    title="Delete note"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                              <p className="text-sm whitespace-pre-wrap break-words opacity-90">{note.content}</p>
                            </div>
                            <div className="pt-2 border-t border-black/10 dark:border-white/10 flex items-center justify-between text-[11px] opacity-75">
                              <span>{note.createdBy?.name || note.createdBy?.email || "Staff"}</span>
                              <span>{note.updatedAt ? new Date(note.updatedAt).toLocaleString() : ""}</span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </ProfileSectionCard>
            </TabsContent>

            <TabsContent value="sms-logs" className="space-y-4">
              <ProfileTabBanner
                icon={<Mail className="h-5 w-5" />}
                tone="sky"
                title="SMS &amp; Notification Logs"
                description="Complete delivery history of automated &amp; manual SMS / Email alerts sent to this subscriber"
                stats={[
                  { label: "Mobile", value: customer.phoneNumber || "N/A", tone: "violet" },
                  { label: "Email", value: customer.email || "N/A", tone: "default" },
                ]}
              />
              <CustomerSmsLogsTab customerId={customer.id} />
            </TabsContent>

            {canSeeTabAccounting && (
              <TabsContent value="accounting" className="space-y-4">
                <ProfileTabBanner
                  icon={<CreditCard className="h-5 w-5" />}
                  tone="teal"
                  title="Accounting &amp; ERP Customer Sync"
                  description="Live ledger profile synchronized with the active Accounting provider (Tshul / Nepurix / Khata)"
                  stats={[
                    { label: "Provider", value: accountingProfile?.provider || "Configured", tone: "violet" },
                    {
                      label: "Sync Status",
                      value: accountingProfile?.matchedBy ? `Matched (${accountingProfile.matchedBy})` : accountingProfile ? "Unmatched" : "Ready",
                      tone: accountingProfile?.matchedBy ? "emerald" : accountingProfile ? "rose" : "default",
                    },
                  ]}
                  actions={
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="button" size="sm" variant="outline" className="h-8 rounded-xl border-violet-200 text-xs font-semibold" onClick={() => fetchAccountingProfile(customer.id)} disabled={accountingLoading}>
                        {accountingLoading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5 text-violet-600" />} Fetch
                      </Button>
                      <Button type="button" size="sm" className="h-8 rounded-xl bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] text-xs font-semibold text-white" onClick={handleSyncAccountingProfile} disabled={accountingSyncing || accountingLoading || !accountingProfile?.accountingCustomer}>
                        {accountingSyncing ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />} Sync Username &amp; Name
                      </Button>
                    </div>
                  }
                />
                <ProfileSectionCard
                  icon={<Building2 className="h-4 w-4" />}
                  title="Accounting Ledger Mapping"
                  subtitle="Side-by-side verification between Local OSS/BSS profile and ERP Accounting customer"
                  badge={accountingProfile?.matchedBy ? `Matched by ${accountingProfile.matchedBy}` : accountingProfile ? "Not Found" : "Idle"}
                  badgeTone={accountingProfile?.matchedBy ? "emerald" : accountingProfile ? "rose" : "slate"}
                >
                  {accountingLoading ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-violet-600" />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-violet-100/90 bg-violet-50/25 p-4 dark:border-slate-800 dark:bg-slate-800/35">
                        <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">Local OSS/BSS Customer</div>
                        <ProfileDetailRow label="Full Name:" value={accountingProfile?.local?.fullName || `${customer.firstName} ${customer.middleName || ""} ${customer.lastName}`.replace(/\s+/g, " ").trim()} />
                        <ProfileDetailRow label="RADIUS Username:" value={accountingProfile?.local?.radiusUsername || customer.connectionUsers?.[0]?.username || "—"} mono highlight />
                        <ProfileDetailRow label="Customer ID:" value={accountingProfile?.local?.customerUniqueId || customer.customerUniqueId || "—"} mono />
                      </div>

                      <div className="rounded-xl border border-violet-100/90 bg-violet-50/25 p-4 dark:border-slate-800 dark:bg-slate-800/35">
                        <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Accounting ERP Record</div>
                        {accountingProfile?.accountingCustomer ? (
                          <>
                            <ProfileDetailRow label="Accounting ID:" value={`#${accountingProfile.accountingCustomer.Id ?? accountingProfile.accountingCustomer.id}`} mono highlight />
                            <ProfileDetailRow label="Name:" value={accountingProfile.accountingCustomer.Name ?? accountingProfile.accountingCustomer.name ?? "—"} />
                            <ProfileDetailRow label="Username:" value={accountingProfile.accountingCustomer.Username ?? accountingProfile.accountingCustomer.UserName ?? accountingProfile.accountingCustomer.username ?? "—"} mono />
                            <ProfileDetailRow label="Phone:" value={accountingProfile.accountingCustomer.Phone ?? accountingProfile.accountingCustomer.phone ?? accountingProfile.accountingCustomer.Mobile ?? "—"} mono />
                          </>
                        ) : (
                          <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                            No matching customer found in Accounting by RADIUS Username, Customer ID, Phone, or Name. Click Fetch after syncing an invoice.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </ProfileSectionCard>
              </TabsContent>
            )}
          </Tabs>
        </div>
      </div>

      {/* Customer OLT Finder Modal (MAC & Serial Lookup) */}
      <CustomerOLTFinder
        isOpen={oltFinderOpen}
        onClose={() => setOltFinderOpen(false)}
        macAddress={selectedMacForOlt}
        serialNumber={selectedSerialForOlt}
        customerId={customer?.id}
        onOltLinked={() => {
          void fetchCustomerData()
        }}
      />
    </div>
  )
}
const buildNettvCredential = (value?: string | null) => {
  const cleaned = String(value || "").trim().replace(/^_?nettv/i, "").replace(/_nettv$/i, "")
  return cleaned ? `${cleaned}_nettv` : ""
}
