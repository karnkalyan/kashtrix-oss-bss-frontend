"use client"

import { Suspense, useState, useEffect, useCallback, useMemo } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { CardContainer } from "@/components/ui/card-container"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Pagination } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { apiRequest } from "@/lib/api"
import { toast } from "@/hooks/use-toast"
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell
} from "recharts"
import {
  LifeBuoy,
  Plus,
  Search,
  Filter,
  MessageSquare,
  Clock,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ChevronRight,
  ChevronLeft,
  Send,
  Mail,
  Building,
  Navigation,
  BarChart2,
  List,
  Trash2,
  Check,
  MoreVertical,
  Edit,
  User,
  ExternalLink
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useBranch } from "@/contexts/BranchContext"
import { UserPlus } from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { useWebSocket } from "@/contexts/WebSocketContext"
import { openDirectionsFromCurrentLocation } from "@/lib/directions"
import { CustomerStyleKpiCard } from "@/components/ui/customer-style-kit"

const TICKET_CATEGORY_ORDER = [
  "New Connection", "Internet Connectivity", "Wi-Fi Issue", "Fiber/Line Issue", "Router/Device Issue",
  "Billing and Payment", "Renewal", "Package Change", "Account Management", "Relocation",
  "Suspension/Termination", "Network Services", "IPTV/Value-Added Services", "Outage",
  "Complaint/Escalation", "Other"
]

const ticketTypeCategory = (type: any) => {
  const described = String(type?.description || "").trim()
  if (TICKET_CATEGORY_ORDER.includes(described)) return described
  const fromName = String(type?.name || "").split(" / ")[0].trim()
  return TICKET_CATEGORY_ORDER.includes(fromName) ? fromName : "Other"
}

const ticketTypeSubtype = (type: any) => {
  const name = String(type?.name || "Other")
  return name.includes(" / ") ? name.slice(name.indexOf(" / ") + 3) : name
}

interface Ticket {
  id: number
  ticketNumber: string
  title: string
  description?: string
  status: string
  priority: string
  category?: string
  ticketTypeId?: number
  departmentId?: number
  responseDueAt?: string
  resolutionDueAt?: string
  closeDueAt?: string
  createdAt: string
  updatedAt: string
  customer?: { id: number; firstName: string; lastName: string; email: string }
  subject?: { 
    type: 'CUSTOMER' | 'LEAD' | 'GUEST';
    id: number; 
    uniqueId: string; 
    firstName: string; 
    lastName: string; 
    email: string;
    phoneNumber?: string;
    address?: string;
  }
  assignedTo?: { id: number; name: string; email: string; role?: { name: string } | null }
  createdBy?: { id: number; name: string; email: string; role?: { name: string } | null; branch?: { id: number; name: string } | null }
  branch?: { id: number; name: string }
  _count?: { comments: number }
  comments?: any[]
  resolution?: string
}

function TicketsContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { branches, selectedBranchId } = useBranch()
  const { user, hasPermission } = useAuth()
  const { on } = useWebSocket()
  const roleName = String(typeof user?.role === "string" ? user.role : user?.role?.name || "").toLowerCase()
  const isFieldStaff = roleName.includes("field staff") || roleName.includes("field_staff")

  // Layout View Switch
  const [viewMode, setViewMode] = useState<"dashboard" | "list">("dashboard")

  useEffect(() => {
    if (isFieldStaff) setViewMode("list")
  }, [isFieldStaff])

  // Dashboard Filters
  const [dashboardDateRange, setDashboardDateRange] = useState("7days") // today, 7days, 30days, all
  const [dashboardType, setDashboardType] = useState("all")
  const [dashboardSearch, setDashboardSearch] = useState("")
  const [workloadPage, setWorkloadPage] = useState(1)
  const [workloadPageSize, setWorkloadPageSize] = useState(20)

  useEffect(() => {
    setWorkloadPage(1)
  }, [dashboardDateRange, dashboardType, dashboardSearch, selectedBranchId])

  // Paginated List State
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [priorityFilter, setPriorityFilter] = useState<string>("all")
  const [branchFilter, setBranchFilter] = useState<string>("all")
  const [organizationFilter, setOrganizationFilter] = useState<string>("all")
  const [createdByFilter, setCreatedByFilter] = useState<string>("all")
  const [assignedToFilter, setAssignedToFilter] = useState<string>("all")
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)

  // Dashboard raw dataset
  const [allTickets, setAllTickets] = useState<Ticket[]>([])
  const [allLoading, setAllLoading] = useState(false)

  // Creation State
  const [showCreate, setShowCreate] = useState(false)
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [newComment, setNewComment] = useState("")

  // Re-assign Modal State
  const [reassignTicket, setReassignTicket] = useState<Ticket | null>(null)
  const [reassignUserId, setReassignUserId] = useState<string>("none")
  const [reassigning, setReassigning] = useState(false)

  // Edit State
  const [showEdit, setShowEdit] = useState(false)
  const [editingTicket, setEditingTicket] = useState<Ticket | null>(null)
  const [editStatus, setEditStatus] = useState("OPEN")

  const [newTitle, setNewTitle] = useState("")
  const [newDescription, setNewDescription] = useState("")
  const [newPriority, setNewPriority] = useState("MEDIUM")
  const [newCategory, setNewCategory] = useState("")
  const [newBranchId, setNewBranchId] = useState<string>("none")
  const [notifyEmail, setNotifyEmail] = useState(true)
  
  const [subjectType, setSubjectType] = useState<"CUSTOMER" | "LEAD" | "NONE">("NONE")
  const [subjectId, setSubjectId] = useState<string>("none")
  const [customers, setCustomers] = useState<any[]>([])
  const [leads, setLeads] = useState<any[]>([])
  const [assignableUsers, setAssignableUsers] = useState<any[]>([])
  const [assignedToId, setAssignedToId] = useState<string>("none")
  const [loadingSubjects, setLoadingSubjects] = useState(false)
  const [ticketTypes, setTicketTypes] = useState<any[]>([])
  const [ticketTypeId, setTicketTypeId] = useState("")
  const [complaintCategory, setComplaintCategory] = useState("")
  const [departments, setDepartments] = useState<any[]>([])
  const [departmentId, setDepartmentId] = useState("")
  const [contactName, setContactName] = useState("")
  const [contactPhone, setContactPhone] = useState("")
  const [contactEmail, setContactEmail] = useState("")
  const groupedTicketTypes = useMemo(() => TICKET_CATEGORY_ORDER.map(category => ({
    category,
    types: ticketTypes.filter(type => ticketTypeCategory(type) === category)
  })).filter(group => group.types.length > 0), [ticketTypes])
  const complaintCategoryOptions = useMemo(() => groupedTicketTypes.map(group => ({ value: group.category, label: group.category })), [groupedTicketTypes])
  const complaintSubtypeOptions = useMemo(() => {
    const group = groupedTicketTypes.find(item => item.category === complaintCategory)
    return (group?.types || []).map(type => ({ value: String(type.id), label: ticketTypeSubtype(type) }))
  }, [groupedTicketTypes, complaintCategory])

  const handleComplaintCategoryChange = (value: string | string[]) => {
    const next = Array.isArray(value) ? value[0] || "" : value
    setComplaintCategory(next)
    setTicketTypeId("")
    setNewCategory(next)
  }

  const handleComplaintSubtypeChange = (value: string | string[]) => {
    const next = Array.isArray(value) ? value[0] || "" : value
    setTicketTypeId(next)
    const type = ticketTypes.find(item => String(item.id) === next)
    setNewCategory(String(type?.code || complaintCategory).toLowerCase())
  }

  const handleAssigneeSelection = (value: string | string[]) => {
    const next = Array.isArray(value) ? value[0] || "none" : value
    setAssignedToId(next)
    if (next === "none") return
    const assignee = assignableUsers.find(item => String(item.id) === next)
    const assigneeDepartmentId = assignee?.departmentId || assignee?.department?.id
    if (assigneeDepartmentId) setDepartmentId(String(assigneeDepartmentId))
  }

  const selectedSubject = useMemo(() => {
    if (subjectId === "none") return null
    const source = subjectType === "CUSTOMER" ? customers : subjectType === "LEAD" ? leads : []
    return source.find((item: any) => String(item.id) === subjectId) || null
  }, [subjectId, subjectType, customers, leads])
  const subjectBranchId = selectedSubject?.subBranchId || selectedSubject?.branchId || selectedSubject?.subBranch?.id || selectedSubject?.branch?.id || null

  useEffect(() => {
    if (!showCreate || !selectedSubject) return
    setNewBranchId(subjectBranchId ? String(subjectBranchId) : "none")
    setAssignedToId("none")
  }, [showCreate, selectedSubject, subjectBranchId])

  // Open dropdown trackers
  const [openDropdownId, setOpenDropdownId] = useState<number | null>(null)

  const loadInitialConfigs = async () => {
    try {
      const [types, deps] = await Promise.all([
        apiRequest<any[]>("/tickets/types?active=true"),
        apiRequest<any>("/department")
      ])
      setTicketTypes(Array.isArray(types) ? types : [])
      setDepartments(Array.isArray(deps) ? deps : (deps?.data || []))
    } catch (e) {
      console.error("Failed to load configs", e)
    }
  }

  const fetchAllTickets = useCallback(async () => {
    setAllLoading(true)
    try {
      const res = await apiRequest<any>("/tickets?limit=1000")
      setAllTickets(res?.data || [])
    } catch (e) {
      console.error("Failed to load dashboard tickets", e)
    } finally {
      setAllLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInitialConfigs()
    fetchAllTickets()
  }, [fetchAllTickets])

  useEffect(() => {
    if (searchParams.get("create") === "true") {
      if (isFieldStaff) {
        setShowCreate(false)
        router.replace("/tickets")
      } else {
        setShowCreate(true)
      }
    }
  }, [searchParams, isFieldStaff, router])

  useEffect(() => {
    if (showCreate || showEdit) {
      const fetchSubjects = async () => {
        setLoadingSubjects(true)
        try {
          const [custRes, leadRes] = await Promise.all([
            apiRequest<any>("/customer?limit=200"),
            apiRequest<any>("/lead?limit=200")
          ])
          setCustomers(custRes?.data || [])
          setLeads(leadRes?.data || [])
        } catch (e) {
          console.error("Failed to fetch subjects", e)
        } finally {
          setLoadingSubjects(false)
        }
      }
      fetchSubjects()
    }
  }, [showCreate, showEdit])

  // Dynamic subject search - also search via API when user types in SearchableSelect
  const [subjectSearchQuery, setSubjectSearchQuery] = useState("")
  useEffect(() => {
    if ((!showCreate && !showEdit) || subjectSearchQuery.trim().length < 2) return
    const timer = setTimeout(async () => {
      try {
        if (subjectType === 'CUSTOMER') {
          const res = await apiRequest<any>(`/customer?search=${encodeURIComponent(subjectSearchQuery.trim())}&limit=50`)
          const existing = new Set(customers.map((c: any) => c.id))
          const newItems = (res?.data || []).filter((c: any) => !existing.has(c.id))
          if (newItems.length > 0) setCustomers(prev => [...prev, ...newItems])
        } else if (subjectType === 'LEAD') {
          const res = await apiRequest<any>(`/lead?search=${encodeURIComponent(subjectSearchQuery.trim())}&limit=50`)
          const existing = new Set(leads.map((l: any) => l.id))
          const newItems = (res?.data || []).filter((l: any) => !existing.has(l.id))
          if (newItems.length > 0) setLeads(prev => [...prev, ...newItems])
        }
      } catch {}
    }, 400)
    return () => clearTimeout(timer)
  }, [subjectSearchQuery, showCreate, showEdit, subjectType])

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await apiRequest<any>("/users")
        const rawUsers = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : [])
        const nonCustomerUsers = rawUsers.filter((u: any) => String(u.role?.name || "").toLowerCase() !== "customer")

        const rawBranchId =
          (reassignTicket as any)?.branchId ??
          reassignTicket?.branch?.id ??
          (newBranchId !== "none" ? newBranchId : (selectedBranchId && String(selectedBranchId) !== "all" ? selectedBranchId : null))
        const parsedBranchId = rawBranchId !== null && rawBranchId !== undefined && rawBranchId !== "" ? Number(rawBranchId) : null

        if (!parsedBranchId || isNaN(parsedBranchId)) {
          setAssignableUsers(nonCustomerUsers)
          return
        }

        const branchMatched = nonCustomerUsers.filter((u: any) => {
          const uRole = String(u.role?.name || "").trim().toLowerCase()
          const isGlobalStaff = uRole.startsWith("global") || ["administrator", "admin", "super admin", "isp admin"].includes(uRole)
          return isGlobalStaff ||
            Number(u.branchId) === parsedBranchId ||
            Number(u.branch?.id) === parsedBranchId ||
            u.userBranches?.some((ub: any) => Number(ub.branchId ?? ub.branch?.id) === parsedBranchId)
        })
        setAssignableUsers(branchMatched.length > 0 ? branchMatched : nonCustomerUsers)
      } catch (error) {
        console.error("Failed to fetch assignable users", error)
        setAssignableUsers([])
      }
    }
    fetchUsers()
  }, [showCreate, showEdit, newBranchId, selectedBranchId, reassignTicket])

  const fetchTickets = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" })
      if (search) params.set("search", search)
      if (statusFilter !== "all") params.set("status", statusFilter)
      if (priorityFilter !== "all") params.set("priority", priorityFilter)
      if (organizationFilter !== "all") params.set("organizationId", organizationFilter)
      if (branchFilter !== "all") params.set("branchId", branchFilter)
      if (createdByFilter !== "all") params.set("createdById", createdByFilter)
      if (assignedToFilter !== "all") params.set("assignedToId", assignedToFilter)

      const res = await apiRequest<any>(`/tickets?${params.toString()}`)
      setTickets(res?.data || [])
      setTotalPages(res?.pagination?.totalPages || 1)
      setTotal(res?.pagination?.total || 0)
    } catch (error: any) {
      console.error(error)
      setTickets([])
    } finally {
      setLoading(false)
    }
  }, [page, search, statusFilter, priorityFilter, organizationFilter, branchFilter, createdByFilter, assignedToFilter])

  useEffect(() => {
    fetchTickets()
  }, [fetchTickets])

  useEffect(() => {
    return on("data.updated", (event: any) => {
      if (event?.entity !== "ticket_comment" || event?.action !== "created") return
      const ticketId = Number(event.ticketId)
      setTickets(current => current.map(ticket => ticket.id === ticketId
        ? { ...ticket, _count: { comments: (ticket._count?.comments || 0) + 1 } }
        : ticket))
      setAllTickets(current => current.map(ticket => ticket.id === ticketId
        ? { ...ticket, _count: { comments: (ticket._count?.comments || 0) + 1 } }
        : ticket))
      apiRequest<Ticket>(`/tickets/${ticketId}`).then(detail => {
        setSelectedTicket(current => current?.id === ticketId ? detail : current)
      }).catch(() => undefined)
    })
  }, [on])

  const subjectHref = (subject: Ticket["subject"]) => {
    if (!subject) return "#"
    if (subject.type === "GUEST") return "#"
    return subject.type === "CUSTOMER" ? `/customers/${subject.id}` : `/leads/${subject.id}`
  }

  const handleCreate = async () => {
    if (!newTitle.trim()) return
    if (!ticketTypeId) {
      toast({ title: "Complaint type required", description: "Choose a complaint category and type before creating the ticket.", variant: "destructive" })
      return
    }
    setSubmitting(true)
    try {
      await apiRequest("/tickets", {
        method: "POST",
        body: JSON.stringify({
          title: newTitle,
          description: newDescription,
          priority: newPriority,
          category: newCategory || undefined,
          ticketTypeId: ticketTypeId ? Number(ticketTypeId) : undefined,
          departmentId: departmentId ? Number(departmentId) : undefined,
          contactName: subjectType === "NONE" ? contactName : undefined,
          contactPhone: subjectType === "NONE" ? contactPhone : undefined,
          contactEmail: subjectType === "NONE" ? contactEmail : undefined,
          customerId: subjectType === "CUSTOMER" && subjectId !== "none" ? Number(subjectId) : undefined,
          leadId: subjectType === "LEAD" && subjectId !== "none" ? Number(subjectId) : undefined,
          targetBranchId: newBranchId !== "none" ? newBranchId : undefined,
          assignedToId: assignedToId !== "none" ? Number(assignedToId) : undefined,
          notifyEmail,
        }),
      })
      toast({ title: "Success", description: "Ticket created" })
      setShowCreate(false)
      setNewTitle("")
      setNewDescription("")
      setNewPriority("MEDIUM")
      setNewCategory("")
      setNewBranchId("none")
      setAssignedToId("none")
      setSubjectType("NONE")
      setSubjectId("none")
      setTicketTypeId("")
      setComplaintCategory("")
      setDepartmentId("")
      setContactName("")
      setContactPhone("")
      setContactEmail("")
      setNotifyEmail(false)
      fetchTickets()
      fetchAllTickets()
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" })
    } finally {
      setSubmitting(false)
    }
  }

  const selectTicket = (ticket: Ticket) => {
    router.push(`/tickets/${ticket.id}`)
  }

  const handleStatusChange = async (ticketId: number, status: string) => {
    if (status === "CLOSED" && isRestrictedCloseRole) {
      toast({
        title: "Access Denied",
        description: "Technical department and Field Staff can only resolve tickets. Only Support department can close tickets.",
        variant: "destructive"
      })
      return
    }

    try {
      await apiRequest(`/tickets/${ticketId}`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      })
      toast({ title: "Status updated" })
      fetchTickets()
      fetchAllTickets()
      if (selectedTicket?.id === ticketId) {
        setSelectedTicket(prev => prev ? { ...prev, status } : null)
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" })
    }
  }

  const handleReassign = async (ticketId: number, value: string) => {
    try {
      await apiRequest(`/tickets/${ticketId}`, { method: "PUT", body: JSON.stringify({ assignedToId: value === "none" ? null : Number(value) }) })
      toast({ title: "Ticket reassigned" })
      fetchTickets()
      fetchAllTickets()
      const detail = await apiRequest<Ticket>(`/tickets/${ticketId}`); setSelectedTicket(detail)
    } catch (error: any) { toast({ title: "Reassignment failed", description: error.message, variant: "destructive" }) }
  }

  const handleDelete = async (ticketId: number) => {
    if (!confirm("Are you sure you want to delete this support ticket?")) return
    try {
      await apiRequest(`/tickets/${ticketId}`, { method: "DELETE" })
      toast({ title: "Success", description: "Ticket deleted successfully" })
      fetchTickets()
      fetchAllTickets()
      if (selectedTicket?.id === ticketId) setSelectedTicket(null)
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" })
    }
  }

  const handleEditOpen = (ticket: Ticket) => {
    setEditingTicket(ticket)
    setEditStatus(ticket.status || "OPEN")
    setNewTitle(ticket.title)
    setNewDescription(ticket.description || "")
    setNewPriority(ticket.priority)
    setNewCategory(ticket.category || "")
    setNewBranchId(ticket.branch?.id ? String(ticket.branch.id) : "none")
    setAssignedToId(ticket.assignedTo?.id ? String(ticket.assignedTo.id) : "none")
    setTicketTypeId(ticket.ticketTypeId ? String(ticket.ticketTypeId) : "")
    const editingType = ticketTypes.find(type => type.id === ticket.ticketTypeId)
    setComplaintCategory(editingType ? ticketTypeCategory(editingType) : "")
    setDepartmentId(ticket.departmentId ? String(ticket.departmentId) : "")
    setShowEdit(true)
  }

  const handleEditSave = async () => {
    if (!editingTicket || !newTitle.trim()) return
    setSubmitting(true)
    try {
      await apiRequest(`/tickets/${editingTicket.id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: newTitle,
          description: newDescription,
          status: editStatus,
          priority: newPriority,
          category: newCategory || undefined,
          ticketTypeId: ticketTypeId ? Number(ticketTypeId) : undefined,
          departmentId: departmentId ? Number(departmentId) : undefined,
          branchId: newBranchId !== "none" ? Number(newBranchId) : null,
          assignedToId: assignedToId !== "none" ? Number(assignedToId) : null
        })
      })
      toast({ title: "Success", description: "Ticket details updated" })
      setShowEdit(false)
      setEditingTicket(null)
      fetchTickets()
      fetchAllTickets()
      if (selectedTicket?.id === editingTicket.id) {
        const detail = await apiRequest<Ticket>(`/tickets/${editingTicket.id}`)
        setSelectedTicket(detail)
      }
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" })
    } finally {
      setSubmitting(false)
    }
  }

  const handleAddComment = async () => {
    if (!newComment.trim() || !selectedTicket) return
    setSubmitting(true)
    try {
      await apiRequest(`/tickets/${selectedTicket.id}/comments`, {
        method: "POST",
        body: JSON.stringify({ content: newComment }),
      })
      setNewComment("")
      const detail = await apiRequest<Ticket>(`/tickets/${selectedTicket.id}`)
      if (detail) setSelectedTicket(detail)
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" })
    } finally {
      setSubmitting(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "OPEN": return "bg-blue-500 text-white"
      case "IN_PROGRESS": return "bg-amber-500 text-white"
      case "RESOLVED": return "bg-green-500 text-white"
      case "CLOSED": return "bg-gray-500 text-white"
      default: return "bg-gray-500 text-white"
    }
  }

  const getPriorityIcon = (priority: string) => {
    switch (priority) {
      case "CRITICAL": return <AlertTriangle className="h-4 w-4 text-red-500 animate-pulse" />
      case "HIGH": return <AlertTriangle className="h-4 w-4 text-orange-500" />
      case "MEDIUM": return <Clock className="h-4 w-4 text-yellow-500" />
      case "LOW": return <CheckCircle2 className="h-4 w-4 text-green-500" />
      default: return null
    }
  }

  // Dashboard Filtering Calculations
  const filteredDashboardTickets = useMemo(() => {
    let list = [...allTickets]

    // Date range filter
    const now = new Date()
    if (dashboardDateRange === "today") {
      const startOfToday = new Date()
      startOfToday.setHours(0, 0, 0, 0)
      list = list.filter(t => new Date(t.createdAt) >= startOfToday)
    } else if (dashboardDateRange === "7days") {
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      list = list.filter(t => new Date(t.createdAt) >= sevenDaysAgo)
    } else if (dashboardDateRange === "30days") {
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      list = list.filter(t => new Date(t.createdAt) >= thirtyDaysAgo)
    }

    // Type filter
    if (dashboardType !== "all") {
      list = list.filter(t => String(t.ticketTypeId) === dashboardType)
    }

    // Status filter
    if (statusFilter !== "all") {
      list = list.filter(t => String(t.status || "").toUpperCase() === statusFilter)
    }

    // Organization filter
    if (organizationFilter !== "all") {
      const childIds = new Set(
        branches.filter((b: any) => String(b.parentId || "") === organizationFilter).map((b: any) => String(b.id))
      )
      childIds.add(organizationFilter)
      list = list.filter(t => childIds.has(String((t as any).branchId || t.branch?.id || "")))
    }

    // Branch filter
    if (branchFilter !== "all") {
      list = list.filter(t => String((t as any).branchId || t.branch?.id || "") === branchFilter)
    }

    // Created By filter
    if (createdByFilter !== "all") {
      list = list.filter(t => String((t as any).createdById || t.createdBy?.id || "") === createdByFilter)
    }

    // Assigned To filter
    if (assignedToFilter !== "all") {
      if (assignedToFilter === "unassigned") {
        list = list.filter(t => !((t as any).assignedToId || t.assignedTo?.id))
      } else {
        list = list.filter(t => String((t as any).assignedToId || t.assignedTo?.id || "") === assignedToFilter)
      }
    }

    // Search filter
    if (dashboardSearch.trim()) {
      const q = dashboardSearch.trim().toLowerCase()
      list = list.filter((t: any) => {
        const custName = t.subject ? `${t.subject.firstName || ""} ${t.subject.lastName || ""}`.trim() : ""
        const haystack = `${t.ticketNumber || ""} ${t.title || ""} ${t.description || ""} ${custName} ${t.subject?.uniqueId || ""} ${t.subject?.phoneNumber || ""} ${t.assignedTo?.name || ""} ${t.branch?.name || ""} ${t.status || ""} ${t.priority || ""}`.toLowerCase()
        return haystack.includes(q)
      })
    }

    return list
  }, [allTickets, dashboardDateRange, dashboardType, statusFilter, organizationFilter, branchFilter, createdByFilter, assignedToFilter, branches, dashboardSearch])

  // Aggregate Chart Values
  const widgetStats = useMemo(() => {
    const total = filteredDashboardTickets.length
    const open = filteredDashboardTickets.filter(t => t.status === "OPEN").length
    const progress = filteredDashboardTickets.filter(t => t.status === "IN_PROGRESS").length
    const resolved = filteredDashboardTickets.filter(t => t.status === "RESOLVED").length
    const closed = filteredDashboardTickets.filter(t => t.status === "CLOSED").length
    return { total, open, progress, resolved, closed }
  }, [filteredDashboardTickets])

  const statusPieData = useMemo(() => {
    return [
      { name: "Open", value: widgetStats.open, color: "#3b82f6" },
      { name: "In Progress", value: widgetStats.progress, color: "#f59e0b" },
      { name: "Resolved", value: widgetStats.resolved, color: "#10b981" },
      { name: "Closed", value: widgetStats.closed, color: "#6b7280" }
    ].filter(d => d.value > 0)
  }, [widgetStats])

  const priorityBarData = useMemo(() => {
    const counts = filteredDashboardTickets.reduce((acc: any, t) => {
      acc[t.priority] = (acc[t.priority] || 0) + 1
      return acc
    }, { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 })
    return [
      { name: "Low", value: counts.LOW, fill: "#10b981" },
      { name: "Medium", value: counts.MEDIUM, fill: "#f59e0b" },
      { name: "High", value: counts.HIGH, fill: "#f97316" },
      { name: "Urgent", value: counts.CRITICAL, fill: "#ef4444" }
    ]
  }, [filteredDashboardTickets])

  const typeBarData = useMemo(() => {
    const counts = filteredDashboardTickets.reduce((acc: any, t) => {
      const typeObj = ticketTypes.find(type => type.id === t.ticketTypeId)
      const name = typeObj?.name || "Other"
      acc[name] = (acc[name] || 0) + 1
      return acc
    }, {})
    return Object.keys(counts).map(name => ({
      name,
      value: counts[name],
      fill: "#6366f1"
    }))
  }, [filteredDashboardTickets, ticketTypes])

  const lineTrendData = useMemo(() => {
    const trend = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      const dateKey = d.toDateString()
      const count = filteredDashboardTickets.filter(t => new Date(t.createdAt).toDateString() === dateKey).length
      trend.push({ name: dateStr, tickets: count })
    }
    return trend
  }, [filteredDashboardTickets])

  // Durations & SLA Helper
  const getDurationsAndSLA = (ticket: Ticket) => {
    const created = new Date(ticket.createdAt)
    const now = new Date()
    
    // Response Time (RT)
    let rtHours = "Pending"
    if (ticket.comments && ticket.comments.length > 0) {
      const staffComment = ticket.comments.find(c => c.user && c.user.id !== ticket.subject?.id)
      if (staffComment) {
        const diff = new Date(staffComment.createdAt).getTime() - created.getTime()
        rtHours = (Math.max(0.1, diff / (1000 * 60 * 60))).toFixed(1) + " hrs"
      }
    }

    // Time to Resolve (TTR)
    let ttrHours = "Open"
    if (ticket.status === "RESOLVED" || ticket.status === "CLOSED") {
      const diff = new Date(ticket.updatedAt).getTime() - created.getTime()
      ttrHours = (Math.max(0.1, diff / (1000 * 60 * 60))).toFixed(1) + " hrs"
    }

    // SLA status check
    let slaStatus = "Met SLA"
    if (ticket.responseDueAt && new Date(ticket.responseDueAt) < now && rtHours === "Pending") {
      slaStatus = "Response Overdue"
    } else if (ticket.resolutionDueAt && new Date(ticket.resolutionDueAt) < now && (ticket.status !== "RESOLVED" && ticket.status !== "CLOSED")) {
      slaStatus = "Resolve Overdue"
    }

    return { rtHours, ttrHours, slaStatus }
  }

  const canDeleteTicket = useMemo(() => {
    return hasPermission("ticket_delete") || hasPermission("tickets_delete")
  }, [hasPermission])

  const isRestrictedCloseRole = useMemo(() => {
    const rName = String(typeof user?.role === "string" ? user.role : user?.role?.name || "").trim().toLowerCase()
    const deptName = String((user as any)?.department?.name || "").trim().toLowerCase()
    const isField = rName.includes("field staff") || rName.includes("field_staff")
    const isTechnical = deptName.includes("tech") || (!deptName && rName.includes("tech"))
    const isSupport = deptName.includes("support") || (!deptName && rName.includes("support"))
    const isTopAdmin = ["administrator", "admin", "super admin", "superadmin", "isp admin", "isp_admin", "global admin", "global_admin"].includes(rName) && !isTechnical
    return isField || isTechnical || (!isSupport && !isTopAdmin)
  }, [user])

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
              <LifeBuoy className="h-6 w-6 sm:h-7 sm:w-7 text-primary" />
              Support Tickets Dashboard
            </h1>
            <p className="text-muted-foreground text-xs sm:text-sm mt-0.5">Configure priorities, analyze support queues, and manage active workloads.</p>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-end flex-wrap">
            <div className="bg-muted p-1 rounded-xl flex items-center gap-1 shadow-inner flex-1 sm:flex-initial justify-center">
              <Button 
                variant={viewMode === "dashboard" ? "default" : "ghost"} 
                size="sm" 
                onClick={() => setViewMode("dashboard")}
                className="gap-1.5 h-8 text-xs font-semibold flex-1 sm:flex-initial"
              >
                <BarChart2 className="h-4 w-4" /> Dashboard
              </Button>
              <Button 
                variant={viewMode === "list" ? "default" : "ghost"} 
                size="sm" 
                onClick={() => setViewMode("list")}
                className="gap-1.5 h-8 text-xs font-semibold flex-1 sm:flex-initial"
              >
                <List className="h-4 w-4" /> Tickets List
              </Button>
            </div>

            {hasPermission("tickets_create") && (
              <Dialog open={showCreate} onOpenChange={setShowCreate}>
                <DialogTrigger asChild>
                  <Button className="gap-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white border-0 shadow-sm hover:shadow-md h-9 text-xs font-semibold px-3">
                    <Plus className="h-4 w-4" /> New Ticket
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-2xl md:max-w-3xl lg:max-w-4xl p-6">
                  <DialogHeader>
                    <DialogTitle className="text-xl font-bold flex items-center gap-2 text-primary">
                      <LifeBuoy className="h-5 w-5" /> Create Support Ticket
                    </DialogTitle>
                    <DialogDescription>Create a new customer or lead support ticket with SLA rules.</DialogDescription>
                  </DialogHeader>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 py-4 max-h-[70vh] overflow-y-auto pr-2">
                    {/* General Subject Info */}
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5"/> Ticket Title / Subject *
                        </Label>
                        <Input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="e.g. Internet Speed Issue" className="rounded-lg shadow-sm" />
                      </div>
                      
                      <div className="space-y-1">
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Description Details</Label>
                        <Textarea value={newDescription} onChange={e => setNewDescription(e.target.value)} placeholder="Details..." rows={4} className="rounded-lg shadow-sm" />
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="space-y-1">
                          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Priority</Label>
                          <Select value={newPriority} onValueChange={setNewPriority}>
                            <SelectTrigger className="rounded-lg shadow-sm"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="LOW">Low</SelectItem>
                              <SelectItem value="MEDIUM">Medium</SelectItem>
                              <SelectItem value="HIGH">High</SelectItem>
                              <SelectItem value="CRITICAL">Urgent</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Complaint Type *</Label>
                          <SearchableSelect options={complaintCategoryOptions} value={complaintCategory} onValueChange={handleComplaintCategoryChange} placeholder="Search complaint type..." className="w-full" />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Complaint Sub-Type *</Label>
                          <SearchableSelect options={complaintSubtypeOptions} value={ticketTypeId} onValueChange={handleComplaintSubtypeChange} placeholder={complaintCategory ? "Search sub-type..." : "Choose type first"} disabled={!complaintCategory} className="w-full" />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Department</Label>
                          <SearchableSelect
                            options={[
                              { value: "", label: "Select department" },
                              ...departments.map(dep => ({ value: String(dep.id), label: dep.name }))
                            ]}
                            value={departmentId}
                            onValueChange={(v) => setDepartmentId(Array.isArray(v) ? v[0] || "" : v)}
                            placeholder="Search department..."
                            className="w-full"
                          />
                        </div>
                        {(!selectedSubject || !subjectBranchId) ? <div className="space-y-1">
                          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                            <Building className="w-3.5 h-3.5"/> Target Branch
                          </Label>
                          <SearchableSelect
                            options={[
                              { value: "none", label: "General / No branch" },
                              ...[...branches]
                                .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")))
                                .map(b => ({ value: b.id.toString(), label: b.name }))
                            ]}
                            value={newBranchId}
                            onValueChange={(v) => setNewBranchId(Array.isArray(v) ? v[0] || "none" : v)}
                            placeholder="branch"
                            className="w-full"
                          />
                        </div> : (
                          <div className="space-y-1 rounded-lg border bg-muted/40 p-3">
                            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Branch Assignment</Label>
                            <p className="text-sm font-medium">{branches.find(branch => branch.id === Number(subjectBranchId))?.name || "Subject branch"}</p>
                            <p className="text-xs text-muted-foreground">Routed automatically from the linked record.</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Linking & Assigning section */}
                    <div className="space-y-4 border-l pl-5 border-slate-100 dark:border-slate-800">
                      {(!selectedSubject || !subjectBranchId) && <div className="space-y-1">
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Assignee Staff</Label>
                        <SearchableSelect
                          options={[
                            { value: "none", label: "Unassigned" },
                            ...assignableUsers.map(user => ({ 
                              value: user.id.toString(), 
                              label: user.name || user.email 
                            }))
                          ]}
                          value={assignedToId}
                          onValueChange={handleAssigneeSelection}
                          placeholder="Search staff member..."
                          className="w-full"
                        />
                      </div>}

                      <div className="space-y-1">
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Link Subject Type</Label>
                        <Select value={subjectType} onValueChange={(v: any) => { setSubjectType(v); setSubjectId("none"); }}>
                          <SelectTrigger className="rounded-lg shadow-sm"><SelectValue placeholder="Select Type" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="NONE">General (No Subject)</SelectItem>
                            <SelectItem value="CUSTOMER">Customer</SelectItem>
                            <SelectItem value="LEAD">Lead</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {subjectType !== "NONE" && (
                        <div className="space-y-1 animate-in slide-in-from-top-1 duration-200">
                          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            {subjectType === "CUSTOMER" ? "Linked Customer Record" : "Linked Lead Record"}
                          </Label>
                          <SearchableSelect
                            options={subjectType === "CUSTOMER" 
                              ? customers.map(c => ({ value: c.id.toString(), label: `${c.firstName} ${c.lastName} (${c.customerUniqueId})` }))
                              : leads.map(l => ({ value: l.id.toString(), label: `${l.firstName} ${l.lastName} (Lead #${l.id})` }))
                            }
                            value={subjectId}
                            onValueChange={setSubjectId as (val: string | string[]) => void}
                            placeholder={loadingSubjects ? "Loading..." : "Search..."}
                            className="w-full"
                          />
                        </div>
                      )}

                      {subjectType === "NONE" && (
                        <div className="space-y-3 animate-in slide-in-from-top-1 duration-200 bg-slate-50 dark:bg-slate-900 p-3 rounded-lg border">
                          <div className="space-y-1">
                            <Label className="text-[10px] uppercase font-bold text-muted-foreground">Contact Name *</Label>
                            <Input value={contactName} onChange={e => setContactName(e.target.value)} className="bg-white" />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <Label className="text-[10px] uppercase font-bold text-muted-foreground">Phone</Label>
                              <Input value={contactPhone} onChange={e => setContactPhone(e.target.value)} className="bg-white" />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[10px] uppercase font-bold text-muted-foreground">Email</Label>
                              <Input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)} className="bg-white" />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between border-t pt-4 mt-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox id="notify" checked={notifyEmail} onCheckedChange={(c) => setNotifyEmail(c as boolean)} />
                      <Label htmlFor="notify" className="flex items-center gap-1 cursor-pointer font-normal text-xs text-muted-foreground">
                        <Mail className="w-3.5 h-3.5" /> Send Notification to Customer / Assignee
                      </Label>
                    </div>
                    <DialogFooter className="gap-2">
                      <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
                      <Button onClick={handleCreate} disabled={submitting} className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white border-0 shadow">
                        {submitting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                        Create Ticket
                      </Button>
                    </DialogFooter>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        {/* Edit Ticket Modal */}
        <Dialog open={showEdit} onOpenChange={setShowEdit}>
          <DialogContent className="sm:max-w-2xl md:max-w-3xl p-6">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold flex items-center gap-2 text-primary">
                <Edit className="h-5 w-5" /> Edit Support Ticket Details
              </DialogTitle>
              <DialogDescription>Modify active support ticket information.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 py-4">
              <div className="space-y-4">
                <div className="space-y-1">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Ticket Subject *</Label>
                  <Input value={newTitle} onChange={e => setNewTitle(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Details / Description</Label>
                  <Textarea value={newDescription} onChange={e => setNewDescription(e.target.value)} rows={4} />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Priority</Label>
                    <Select value={newPriority} onValueChange={setNewPriority}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="LOW">Low</SelectItem>
                        <SelectItem value="MEDIUM">Medium</SelectItem>
                        <SelectItem value="HIGH">High</SelectItem>
                        <SelectItem value="CRITICAL">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Complaint Type</Label>
                    <SearchableSelect options={complaintCategoryOptions} value={complaintCategory} onValueChange={handleComplaintCategoryChange} placeholder="Search complaint type..." className="w-full" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Complaint Sub-Type</Label>
                    <SearchableSelect options={complaintSubtypeOptions} value={ticketTypeId} onValueChange={handleComplaintSubtypeChange} placeholder={complaintCategory ? "Search sub-type..." : "Choose type first"} disabled={!complaintCategory} className="w-full" />
                  </div>
                </div>
              </div>

              <div className="space-y-4 border-l pl-5 border-slate-100 dark:border-slate-800">
                <div className="space-y-1">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Status</Label>
                  <Select value={editStatus} onValueChange={setEditStatus}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="OPEN">Open</SelectItem>
                      <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                      <SelectItem value="RESOLVED">Resolved</SelectItem>
                      {!isRestrictedCloseRole && <SelectItem value="CLOSED">Closed</SelectItem>}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Assignee Staff</Label>
                  <SearchableSelect
                    options={[
                      { value: "none", label: "Unassigned" },
                      ...assignableUsers.map(user => ({ 
                        value: user.id.toString(), 
                        label: user.name || user.email 
                      }))
                    ]}
                    value={assignedToId}
                    onValueChange={handleAssigneeSelection}
                    placeholder="Search staff member..."
                    className="w-full"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Department</Label>
                  <SearchableSelect
                    options={[
                      { value: "", label: "Select department" },
                      ...departments.map(dep => ({ value: String(dep.id), label: dep.name }))
                    ]}
                    value={departmentId}
                    onValueChange={(v) => setDepartmentId(Array.isArray(v) ? v[0] || "" : v)}
                    placeholder="Search department..."
                    className="w-full"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Target Branch</Label>
                  <SearchableSelect
                    options={[
                      { value: "none", label: "General / No branch" },
                      ...[...branches]
                        .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")))
                        .map(b => ({ value: b.id.toString(), label: b.name }))
                    ]}
                    value={newBranchId}
                    onValueChange={(v) => setNewBranchId(Array.isArray(v) ? v[0] || "none" : v)}
                    placeholder="branch"
                    className="w-full"
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setShowEdit(false); setEditingTicket(null); }}>Cancel</Button>
              <Button onClick={handleEditSave} disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Save Changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {viewMode === "dashboard" ? (
          <div className="space-y-6">
            {/* Dashboard Filters */}
            <div className="flex gap-4 items-center bg-white dark:bg-slate-900 border p-4 rounded-xl shadow-sm flex-wrap">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search ticket no, subject, customer, phone, assignee..."
                  value={dashboardSearch}
                  onChange={(e) => setDashboardSearch(e.target.value)}
                  className="pl-9 h-9 text-sm"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-muted-foreground">Range:</span>
                <select
                  className="rounded-md border border-slate-200 dark:border-slate-800 bg-background text-foreground p-1.5 text-xs font-semibold"
                  value={dashboardDateRange}
                  onChange={(e) => setDashboardDateRange(e.target.value)}
                >
                  <option value="all">All Time</option>
                  <option value="today">Today</option>
                  <option value="7days">Last 7 Days</option>
                  <option value="30days">Last 30 Days</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-muted-foreground">Ticket Type:</span>
                <select
                  className="rounded-md border border-slate-200 dark:border-slate-800 bg-background text-foreground p-1.5 text-xs font-semibold"
                  value={dashboardType}
                  onChange={(e) => setDashboardType(e.target.value)}
                >
                  <option value="all">All Types</option>
                  {ticketTypes.map(t => (
                    <option key={t.id} value={String(t.id)}>{t.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-muted-foreground">Status:</span>
                <select
                  className="rounded-md border border-slate-200 dark:border-slate-800 bg-background text-foreground p-1.5 text-xs font-semibold"
                  value={statusFilter}
                  onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
                >
                  <option value="all">All Status</option>
                  <option value="OPEN">Open</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </div>

              {branches.some((b: any) => !b.parentId) && (
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-muted-foreground">Org:</span>
                  <select
                    className="rounded-md border border-slate-200 dark:border-slate-800 bg-background text-foreground p-1.5 text-xs font-semibold"
                    value={organizationFilter}
                    onChange={(e) => { setOrganizationFilter(e.target.value); setPage(1) }}
                  >
                    <option value="all">All Orgs</option>
                    {branches.filter((b: any) => !b.parentId).map(b => (
                      <option key={b.id} value={String(b.id)}>{b.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {branches.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-muted-foreground">Branch:</span>
                  <select
                    className="rounded-md border border-slate-200 dark:border-slate-800 bg-background text-foreground p-1.5 text-xs font-semibold"
                    value={branchFilter}
                    onChange={(e) => { setBranchFilter(e.target.value); setPage(1) }}
                  >
                    <option value="all">All Branches</option>
                    {branches.map(b => (
                      <option key={b.id} value={String(b.id)}>{b.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {assignableUsers.length > 0 && (
                <>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-muted-foreground">Created By:</span>
                    <select
                      className="rounded-md border border-slate-200 dark:border-slate-800 bg-background text-foreground p-1.5 text-xs font-semibold"
                      value={createdByFilter}
                      onChange={(e) => { setCreatedByFilter(e.target.value); setPage(1) }}
                    >
                      <option value="all">All Creators</option>
                      {assignableUsers.map(u => (
                        <option key={u.id} value={String(u.id)}>{u.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-muted-foreground">Assigned:</span>
                    <select
                      className="rounded-md border border-slate-200 dark:border-slate-800 bg-background text-foreground p-1.5 text-xs font-semibold"
                      value={assignedToFilter}
                      onChange={(e) => { setAssignedToFilter(e.target.value); setPage(1) }}
                    >
                      <option value="all">All Assignees</option>
                      <option value="unassigned">Unassigned</option>
                      {assignableUsers.map(u => (
                        <option key={u.id} value={String(u.id)}>{u.name}</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div className="ml-auto">
                <Button size="sm" variant="ghost" className="h-8 gap-1.5" onClick={() => { fetchAllTickets(); fetchTickets(); }}>
                  <RefreshCw className="h-3.5 w-3.5" /> Reload Stats
                </Button>
              </div>
            </div>

            {/* Customer-Style Animated KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              <CustomerStyleKpiCard
                label="Total Tickets"
                value={widgetStats.total}
                sublabel="All support tickets"
                tone="violet"
                variant="ticket"
              />
              <CustomerStyleKpiCard
                label="Open"
                value={Math.max(0, widgetStats.total - widgetStats.progress - widgetStats.resolved - widgetStats.closed)}
                percent={widgetStats.total > 0 ? Math.round((Math.max(0, widgetStats.total - widgetStats.progress - widgetStats.resolved - widgetStats.closed) / widgetStats.total) * 100) : 0}
                sublabel="Awaiting assignment"
                tone="cyan"
                variant="alert"
              />
              <CustomerStyleKpiCard
                label="In Progress"
                value={widgetStats.progress}
                percent={widgetStats.total > 0 ? Math.round((widgetStats.progress / widgetStats.total) * 100) : 0}
                sublabel="Active resolution"
                tone="amber"
                variant="wrench"
              />
              <CustomerStyleKpiCard
                label="Resolved"
                value={widgetStats.resolved}
                percent={widgetStats.total > 0 ? Math.round((widgetStats.resolved / widgetStats.total) * 100) : 0}
                sublabel="Completed fixes"
                tone="emerald"
                variant="check"
              />
              <CustomerStyleKpiCard
                label="Closed"
                value={widgetStats.closed}
                percent={widgetStats.total > 0 ? Math.round((widgetStats.closed / widgetStats.total) * 100) : 0}
                sublabel="Archived tickets"
                tone="indigo"
                variant="shield"
              />
            </div>

            {/* Recharts Analytics Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Line Chart */}
              <CardContainer title="Last 7 Days Ticket Trends" description="Frequency of daily support ticket submissions">
                <div className="h-[280px] w-full pt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={lineTrendData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} />
                      <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                      <Tooltip />
                      <Line type="monotone" dataKey="tickets" stroke="#3b82f6" strokeWidth={3} dot={{ strokeWidth: 2, r: 4 }} activeDot={{ r: 6 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContainer>

              {/* Status Donut Chart */}
              <CardContainer title="Ticket Status Distribution" description="Proportional breakdown by workflow status">
                <div className="h-[280px] w-full flex items-center justify-center">
                  {statusPieData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={statusPieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={65}
                          outerRadius={85}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {statusPieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend verticalAlign="bottom" height={36} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <span className="text-muted-foreground text-sm italic">No status distribution data</span>
                  )}
                </div>
              </CardContainer>

              {/* Priority Bar Chart */}
              <CardContainer title="Priority Distribution" description="Workload counts sorted by ticket urgency">
                <div className="h-[280px] w-full pt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={priorityBarData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} />
                      <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={50} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContainer>

              {/* Ticket Type Distribution */}
              <CardContainer title="Ticket Types Distribution" description="Trouble queues logged in categories">
                <div className="h-[280px] w-full pt-4">
                  {typeBarData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={typeBarData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} />
                        <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]} maxBarSize={50} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted-foreground text-sm italic">No ticket type data</div>
                  )}
                </div>
              </CardContainer>
            </div>

            {/* Detailed Table */}
            <CardContainer title="Detailed Workload Table" description="Consolidated audit of support tickets.">
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm bg-card mt-2">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="h-10 px-4 text-left font-semibold text-slate-700 dark:text-slate-300">Ticket No</th>
                      <th className="h-10 px-4 text-left font-semibold text-slate-700 dark:text-slate-300">Date & Branch</th>
                      <th className="h-10 px-4 text-left font-semibold text-slate-700 dark:text-slate-300">Customer & Phone</th>
                      <th className="h-10 px-4 text-left font-semibold text-slate-700 dark:text-slate-300">Assignee / Department</th>
                      <th className="h-10 px-4 text-left font-semibold text-slate-700 dark:text-slate-300">Type & Subject</th>
                      <th className="h-10 px-4 text-left font-semibold text-slate-700 dark:text-slate-300">Urgency</th>
                      <th className="h-10 px-4 text-left font-semibold text-slate-700 dark:text-slate-300">Status</th>
                      <th className="h-10 px-4 text-left font-semibold text-slate-700 dark:text-slate-300">SLA Metrics</th>
                      <th className="h-10 px-4 text-right font-semibold text-slate-700 dark:text-slate-300">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDashboardTickets.length > 0 ? (
                      filteredDashboardTickets
                        .slice((workloadPage - 1) * workloadPageSize, workloadPage * workloadPageSize)
                        .map((t) => {
                        const { rtHours, ttrHours, slaStatus } = getDurationsAndSLA(t)
                        const custName = t.subject 
                          ? `${t.subject.firstName || ""} ${t.subject.lastName || ""}`.trim() 
                          : "General / Walk-in"
                        const custPhone = t.subject?.phoneNumber || "N/A"
                        const typeName = ticketTypes.find(type => type.id === t.ticketTypeId)?.name || "Unclassified"
                        return (
                          <tr key={t.id} className="border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-slate-900/50 transition-colors">
                            <td className="p-4 font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                              <Link href={`/tickets/${t.id}`} className="text-primary hover:underline">{t.ticketNumber}</Link>
                            </td>
                            <td className="p-4">
                              <div className="font-semibold text-slate-700 dark:text-slate-300">
                                Created: {new Date(t.createdAt).toLocaleString()}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                Updated: {new Date(t.updatedAt).toLocaleString()}
                              </div>
                              <div className="text-xs text-muted-foreground mt-0.5">{t.branch?.name || "Global / Main"}</div>
                            </td>
                            <td className="p-4">
                              {t.subject && t.subject.type !== "GUEST" ? (
                                <Link href={subjectHref(t.subject)} className="font-bold text-primary hover:underline hover:text-blue-500 inline-flex items-center gap-1">
                                  {custName} <ExternalLink className="h-3 w-3" />
                                </Link>
                              ) : (
                                <div className="font-bold text-slate-700 dark:text-slate-300">{custName}</div>
                              )}
                              <div className="text-xs text-muted-foreground font-mono">{custPhone}</div>
                            </td>
                            <td className="p-4">
                              <div className="font-medium">{t.assignedTo?.name || "Unassigned"}</div>
                              <div className="text-xs text-muted-foreground">{departments.find(d => d.id === t.departmentId)?.name || "General"}</div>
                              <div className="text-[11px] text-muted-foreground mt-0.5">
                                Created by: <span className="font-medium text-foreground/80">{t.createdBy?.name || "System"}</span>
                                {t.createdBy?.role?.name ? ` (${t.createdBy.role.name})` : ""}
                              </div>
                            </td>
                            <td className="p-4 max-w-[200px]">
                              <div className="text-xs uppercase font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 px-1 py-0.5 rounded w-max">{typeName}</div>
                              <div className="font-medium text-slate-800 dark:text-slate-200 truncate mt-1">{t.title}</div>
                            </td>
                            <td className="p-4">
                              <div className="flex items-center gap-1.5 font-semibold text-xs">
                                {getPriorityIcon(t.priority)} {t.priority}
                              </div>
                            </td>
                            <td className="p-4">
                              <Badge className={`${getStatusColor(t.status)} font-semibold text-xs`}>{t.status.replace("_", " ")}</Badge>
                            </td>
                            <td className="p-4 space-y-1 text-xs font-mono">
                              <div>RT: <span className="font-semibold text-slate-700 dark:text-slate-300">{rtHours}</span></div>
                              <div>TTR: <span className="font-semibold text-slate-700 dark:text-slate-300">{ttrHours}</span></div>
                              <div>
                                <Badge variant={slaStatus.includes("Overdue") ? "destructive" : "outline"} className="text-[10px] py-0 px-1 font-bold">
                                  {slaStatus}
                                </Badge>
                              </div>
                            </td>
                            <td className="p-4 text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48">
                                  <DropdownMenuItem asChild>
                                    <Link href={`/tickets/${t.id}`} className="flex items-center gap-2 text-blue-600 font-medium cursor-pointer">
                                      <ExternalLink className="h-3.5 w-3.5" /> View Details
                                    </Link>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleEditOpen(t)} className="flex items-center gap-2 cursor-pointer">
                                    <Edit className="h-3.5 w-3.5 text-muted-foreground" /> Edit Ticket
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setReassignTicket(t)
                                      setReassignUserId(t.assignedTo?.id ? String(t.assignedTo.id) : "none")
                                    }}
                                    className="flex items-center gap-2 cursor-pointer text-indigo-600 font-medium"
                                  >
                                    <UserPlus className="h-3.5 w-3.5" /> Re-assign Ticket
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  {t.status !== "OPEN" && (
                                    <DropdownMenuItem onClick={() => handleStatusChange(t.id, "OPEN")} className="flex items-center gap-2 text-blue-600 font-medium cursor-pointer">
                                      <RefreshCw className="h-3.5 w-3.5" /> Reopen (Open)
                                    </DropdownMenuItem>
                                  )}
                                  {t.status !== "IN_PROGRESS" && (
                                    <DropdownMenuItem onClick={() => handleStatusChange(t.id, "IN_PROGRESS")} className="flex items-center gap-2 text-amber-600 font-medium cursor-pointer">
                                      <Clock className="h-3.5 w-3.5" /> Mark In Progress
                                    </DropdownMenuItem>
                                  )}
                                  {t.status !== "RESOLVED" && (
                                    <DropdownMenuItem onClick={() => handleStatusChange(t.id, "RESOLVED")} className="flex items-center gap-2 text-green-600 font-semibold cursor-pointer">
                                      <Check className="h-3.5 w-3.5" /> Resolve Ticket
                                    </DropdownMenuItem>
                                  )}
                                  {!isRestrictedCloseRole && t.status !== "CLOSED" && (
                                    <DropdownMenuItem onClick={() => handleStatusChange(t.id, "CLOSED")} className="flex items-center gap-2 font-semibold cursor-pointer">
                                      <XCircle className="h-3.5 w-3.5" /> Close Ticket
                                    </DropdownMenuItem>
                                  )}
                                  {canDeleteTicket && (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem onClick={() => handleDelete(t.id)} className="flex items-center gap-2 text-red-600 font-semibold cursor-pointer">
                                        <Trash2 className="h-3.5 w-3.5" /> Delete Ticket
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </td>
                          </tr>
                        )
                      })
                    ) : (
                      <tr>
                        <td colSpan={9} className="p-8 text-center text-muted-foreground italic">No tickets logged in the system.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="mt-4">
                <Pagination
                  totalItems={filteredDashboardTickets.length}
                  itemsPerPage={workloadPageSize}
                  currentPage={workloadPage}
                  onPageChange={setWorkloadPage}
                  onItemsPerPageChange={(size) => {
                    setWorkloadPageSize(size)
                    setWorkloadPage(1)
                  }}
                  pageSizeOptions={[10, 20, 50, 100]}
                  showPageSizeSelector
                  showItemCount
                />
              </div>
            </CardContainer>
          </div>
        ) : (
          /* List View & Sidebar (Original Layout) */
          <div className="space-y-6">
            {/* Filters */}
            <div className="flex gap-3 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search tickets..."
                  value={search}
                  onChange={e => { setSearch(e.target.value); setPage(1) }}
                  className="pl-10"
                />
              </div>
              <Select value={statusFilter} onValueChange={v => { setStatusFilter(v); setPage(1) }}>
                <SelectTrigger className="w-[150px]"><Filter className="h-4 w-4 mr-2" /><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="OPEN">Open</SelectItem>
                  <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                  <SelectItem value="RESOLVED">Resolved</SelectItem>
                  <SelectItem value="CLOSED">Closed</SelectItem>
                </SelectContent>
              </Select>
              <Select value={priorityFilter} onValueChange={v => { setPriorityFilter(v); setPage(1) }}>
                <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priority</SelectItem>
                  <SelectItem value="LOW">Low</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="HIGH">High</SelectItem>
                  <SelectItem value="CRITICAL">Urgent</SelectItem>
                </SelectContent>
              </Select>
              {branches.some((b: any) => !b.parentId) && (
                <Select value={organizationFilter} onValueChange={v => { setOrganizationFilter(v); setPage(1) }}>
                  <SelectTrigger className="w-[170px]"><Building className="h-4 w-4 mr-2" /><SelectValue placeholder="All Orgs" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Organizations</SelectItem>
                    {branches.filter((b: any) => !b.parentId).map(b => (
                      <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {branches.length > 0 && (
                <Select value={branchFilter} onValueChange={v => { setBranchFilter(v); setPage(1) }}>
                  <SelectTrigger className="w-[180px]"><Building className="h-4 w-4 mr-2" /><SelectValue placeholder="All Branches" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Branches</SelectItem>
                    {branches.map(b => (
                      <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {assignableUsers.length > 0 && (
                <>
                  <Select value={createdByFilter} onValueChange={v => { setCreatedByFilter(v); setPage(1) }}>
                    <SelectTrigger className="w-[170px]"><SelectValue placeholder="Created By" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Creators</SelectItem>
                      {assignableUsers.map(u => (
                        <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={assignedToFilter} onValueChange={v => { setAssignedToFilter(v); setPage(1) }}>
                    <SelectTrigger className="w-[170px]"><SelectValue placeholder="Assigned To" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Assignees</SelectItem>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {assignableUsers.map(u => (
                        <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              )}
              <Button variant="outline" size="icon" onClick={fetchTickets}>
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Ticket List */}
              <div className="lg:col-span-2 space-y-3">
                {loading ? (
                  <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
                ) : tickets.length === 0 ? (
                  <CardContainer title="" className="text-center py-12">
                    <LifeBuoy className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                    <p className="text-muted-foreground">No tickets found</p>
                  </CardContainer>
                ) : (
                  <>
                    {tickets.map(ticket => (
                      <div
                        key={ticket.id}
                        onClick={() => selectTicket(ticket)}
                        className={`p-4 rounded-xl border bg-card shadow-sm hover:shadow-md transition-all cursor-pointer ${
                          selectedTicket?.id === ticket.id ? "ring-2 ring-primary" : ""
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 mb-2">
                          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                            {getPriorityIcon(ticket.priority)}
                            <span className="font-mono text-xs font-bold text-muted-foreground">{ticket.ticketNumber}</span>
                            <Link
                              href={`/tickets/${ticket.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={e => e.stopPropagation()}
                              title="Open Ticket in New Tab"
                              className="text-muted-foreground hover:text-primary"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                            <Badge className={`${getStatusColor(ticket.status)} text-[10px] px-2 py-0.5 font-semibold`}>{ticket.status.replace("_", " ")}</Badge>
                            {ticket.ticketTypeId && <Badge variant="outline" className="text-[10px] px-2 py-0.5">{ticketTypes.find(type => type.id === ticket.ticketTypeId)?.name || "Other"}</Badge>}
                          </div>
                          <div className="text-[11px] font-mono text-muted-foreground shrink-0 text-right">
                            <div>Created: {new Date(ticket.createdAt).toLocaleString()}</div>
                            <div>Updated: {new Date(ticket.updatedAt).toLocaleString()}</div>
                          </div>
                        </div>
                        <h3 className="font-semibold text-sm mb-1.5 text-foreground leading-snug">{ticket.title}</h3>
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-muted-foreground pt-1 border-t border-slate-100 dark:border-slate-800">
                          {ticket.subject && (
                            <Link href={subjectHref(ticket.subject)} onClick={event => event.stopPropagation()} className="flex items-center gap-1 font-semibold text-primary hover:underline truncate max-w-[200px]">
                              <Badge variant="outline" className="text-[9px] h-4 px-1 shrink-0">{ticket.subject.type}</Badge>
                              <span className="truncate">{ticket.subject.firstName} {ticket.subject.lastName}</span>
                            </Link>
                          )}
                          {ticket.createdBy && <span className="truncate">By: {ticket.createdBy.name}</span>}
                          {ticket.assignedTo && <span className="truncate">→ {ticket.assignedTo.name}</span>}
                          <Badge variant="outline" className="text-[10px] h-5 px-1.5 gap-1">
                            <Building className="h-2.5 w-2.5" />
                            {ticket.branch?.name || "Global / Main"}
                          </Badge>
                          {ticket._count && <span className="flex items-center gap-1 ml-auto shrink-0"><MessageSquare className="h-3 w-3" />{ticket._count.comments}</span>}
                        </div>
                      </div>
                    ))}
                    {/* Pagination */}
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Detail Panel */}
              <div className="space-y-4">
                {selectedTicket ? (
                  <CardContainer title={`Ticket ${selectedTicket.ticketNumber}`} className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 border-0 shadow-md">
                    <div className="space-y-4">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <h3 className="font-bold text-lg">{selectedTicket.title}</h3>
                          {selectedTicket.description && <p className="text-sm text-muted-foreground mt-2">{selectedTicket.description}</p>}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => handleEditOpen(selectedTicket)}>
                            <Edit className="h-4 w-4 text-slate-700" />
                          </Button>
                          {canDeleteTicket && (
                            <Button size="icon" variant="ghost" className="text-red-650 h-8 w-8 hover:bg-red-50" onClick={() => handleDelete(selectedTicket.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                      {hasPermission("tasks_create") && <Button asChild variant="outline" className="w-full"><Link href={`/tasks?ticketId=${selectedTicket.id}&create=true`}>Schedule as Task</Link></Button>}
                      <Button asChild variant="default" className="w-full gap-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white border-0 shadow">
                        <Link href={`/tickets/${selectedTicket.id}`}>
                          <ExternalLink className="h-3.5 w-3.5" /> View Full Details
                        </Link>
                      </Button>

                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div className="text-muted-foreground">Status:</div>
                        <div>
                          <Select value={selectedTicket.status} onValueChange={v => handleStatusChange(selectedTicket.id, v)}>
                            <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="OPEN">Open</SelectItem>
                              <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                              <SelectItem value="RESOLVED">Resolved</SelectItem>
                              {!isRestrictedCloseRole && <SelectItem value="CLOSED">Closed</SelectItem>}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="text-muted-foreground">Priority:</div>
                        <div className="flex items-center gap-1">{getPriorityIcon(selectedTicket.priority)} {selectedTicket.priority}</div>
                        
                        {selectedTicket.subject && (
                          <>
                            <div className="text-muted-foreground">{selectedTicket.subject.type === 'CUSTOMER' ? 'Customer:' : 'Lead:'}</div>
                            <Link href={subjectHref(selectedTicket.subject)} className="block rounded p-1 -m-1 text-primary hover:bg-primary/5 hover:underline font-bold inline-flex items-center gap-1.5">
                              {selectedTicket.subject.firstName} {selectedTicket.subject.lastName}
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          </>
                        )}
                        <div className="text-muted-foreground">Assigned To:</div>
                        <SearchableSelect
                          options={[
                            { value: "none", label: "Unassigned" },
                            ...assignableUsers.map(user => ({ value: String(user.id), label: user.name || user.email }))
                          ]}
                          value={selectedTicket.assignedTo ? String(selectedTicket.assignedTo.id) : "none"}
                          onValueChange={value => handleReassign(selectedTicket.id, Array.isArray(value) ? value[0] || "none" : value)}
                          placeholder="Search staff..."
                          className="w-full"
                        />
                        <div className="text-muted-foreground">Created By:</div>
                        <div>
                          <span className="font-medium">{selectedTicket.createdBy?.name || "System"}</span>
                          {selectedTicket.createdBy?.role?.name ? <span className="text-xs text-muted-foreground ml-1">({selectedTicket.createdBy.role.name})</span> : null}
                        </div>
                        <div className="text-muted-foreground">Created:</div>
                        <div>{new Date(selectedTicket.createdAt).toLocaleString()}</div>
                        <div className="text-muted-foreground">Updated:</div>
                        <div>{new Date(selectedTicket.updatedAt).toLocaleString()}</div>
                        <div className="text-muted-foreground">SLA:</div>
                        <div className="text-xs">Response {selectedTicket.responseDueAt ? new Date(selectedTicket.responseDueAt).toLocaleString() : "—"}<br/>Resolve {selectedTicket.resolutionDueAt ? new Date(selectedTicket.resolutionDueAt).toLocaleString() : "—"}<br/>Close {selectedTicket.closeDueAt ? new Date(selectedTicket.closeDueAt).toLocaleString() : "—"}</div>
                      </div>

                      {selectedTicket.subject?.address && (
                        <Button variant="outline" className="w-full gap-2" onClick={() => openDirectionsFromCurrentLocation(selectedTicket.subject!.address || "")}>
                          <Navigation className="h-4 w-4" /> Get Directions
                        </Button>
                      )}

                      {/* Comments */}
                      <div className="border-t pt-3 space-y-3">
                        <h4 className="text-sm font-medium">Comments</h4>
                        <div className="max-h-60 overflow-y-auto space-y-2">
                          {selectedTicket.comments?.map(c => (
                            <div key={c.id} className="bg-white dark:bg-slate-800 p-2 rounded-lg border text-sm">
                              <div className="flex justify-between text-xs mb-1">
                                <span className="font-medium">{c.user?.name}</span>
                                <span className="text-muted-foreground">{new Date(c.createdAt).toLocaleString()}</span>
                              </div>
                              <p className="text-muted-foreground">{c.content}</p>
                            </div>
                          ))}
                          {(!selectedTicket.comments || selectedTicket.comments.length === 0) && (
                            <p className="text-xs text-muted-foreground text-center py-3">No comments yet</p>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Input
                            placeholder="Add comment..."
                            value={newComment}
                            onChange={e => setNewComment(e.target.value)}
                            onKeyDown={e => e.key === "Enter" && handleAddComment()}
                            className="flex-1"
                          />
                          <Button size="icon" onClick={handleAddComment} disabled={submitting || !newComment.trim()}>
                            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContainer>
                ) : (
                  <CardContainer title="" className="text-center py-12 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 border-0 shadow-md">
                    <MessageSquare className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-muted-foreground text-sm">Select a ticket to view details</p>
                  </CardContainer>
                )}
              </div>
            </div>
          </div>
        )}
      {/* Re-assign Ticket Modal */}
      <Dialog open={Boolean(reassignTicket)} onOpenChange={(open) => { if (!open && !reassigning) setReassignTicket(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-indigo-600" />
              Re-assign Ticket {reassignTicket?.ticketNumber}
            </DialogTitle>
            <DialogDescription>
              Search and select a staff member to handle &quot;{reassignTicket?.title}&quot;.
            </DialogDescription>
          </DialogHeader>
          <div className="py-3 space-y-2">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Assignee Staff</Label>
            <SearchableSelect
              options={[
                { value: "none", label: "Unassigned" },
                ...assignableUsers.map(u => ({
                  value: String(u.id),
                  label: `${u.name || u.email}${u.role?.name ? ` (${u.role.name})` : ""}`
                }))
              ]}
              value={reassignUserId}
              onValueChange={(v) => setReassignUserId(Array.isArray(v) ? v[0] || "none" : v)}
              placeholder="Search staff member..."
              className="w-full"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReassignTicket(null)} disabled={reassigning}>Cancel</Button>
            <Button
              disabled={reassigning || !reassignTicket}
              onClick={async () => {
                if (!reassignTicket) return
                setReassigning(true)
                await handleReassign(reassignTicket.id, reassignUserId)
                setReassigning(false)
                setReassignTicket(null)
              }}
            >
              {reassigning && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Save Re-assignment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </DashboardLayout>
  )
}

export default function TicketsPage() {
  return (
    <Suspense fallback={<div className="p-6">Loading tickets...</div>}>
      <TicketsContent />
    </Suspense>
  )
}
