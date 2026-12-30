"use client"

import React, { useState, useEffect, useMemo } from "react"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { toast } from "react-hot-toast"
import {
    Save,
    Plus,
    Pencil,
    Trash2,
    MapPin,
    Building,
    Building2,
    Phone,
    Mail,
    Globe,
    User,
    BarChart3,
    Settings,
    WifiOff,
    Search,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    ChevronDown,
    FolderTree,
    List,
    ChevronsUpDown,
    Filter,
    GitBranch,
    X,
    ShieldCheck,
    Layers,
    CornerDownRight,
    SlidersHorizontal,
    Package,
    MessageSquare,
    Loader2,
    RefreshCw,
    Tag
} from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { apiRequest } from "@/lib/api"
import { useConfirmToast } from "@/hooks/use-confirm-toast"
import Link from "next/link"
import { BranchStatsCards } from "./branch-stat-cards"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useAuth } from "@/contexts/AuthContext"

type Branch = {
    id: string
    name: string
    code: string
    email: string | null
    phoneNumber: string | null
    address: string | null
    city: string | null
    state: string | null
    zipCode: string | null
    country: string | null
    contactPerson: string | null
    logoUrl: string | null
    isActive: boolean
    infraShareDeviceRequired: boolean
    receiptRequired: boolean
    invoiceNumberRequired?: boolean
    allowCredit?: boolean
    deductBalanceOnCredit?: boolean
    allowTrialToActive?: boolean
    isReseller?: boolean
    resellerRequireHardware?: boolean
    resellerSyncToAccounting?: boolean
    showNepalPayQr?: boolean
    accountingFinTag?: string | null
    accountingFinTagCategory?: string | null
    smsEnabled: boolean
    smsUseParentProvider: boolean
    smsProviderCode?: string | null
    createdAt: string
    updatedAt: string
    parent?: { id: string | number, name: string } | null
    parentId?: number | string | null
    assignedPlans?: Array<{
        id: number
        planName: string
        planCode: string
        downSpeed: number
        upSpeed: number
        packageType?: string | null
        isActive?: boolean
        allowRenew?: boolean
    }>
    _count?: {
        users: number
        customers: number
        leads: number
        olts: number
        onts: number
        plans?: number
        subBranches?: number
    }
}

interface TreeNode {
    branch: Branch
    level: "organization" | "branch" | "subbranch"
    depth: number
    children: TreeNode[]
    totalSubCount: number
    directSubCount: number
    matchesFilter: boolean
    hasMatchingDescendant: boolean
}

export default function BranchForm() {
    const { user } = useAuth()
    const isGlobalAdmin = useMemo(() => {
        const roleStr = typeof user?.role === "string" ? user.role : user?.role?.name;
        const roleName = (roleStr || "").toLowerCase()
        return roleName === "administrator" || 
               roleName === "admin" || 
               roleName === "isp_admin" || 
               roleName === "super admin" || 
               roleName.startsWith("global ")
    }, [user])

    const [branches, setBranches] = useState<Branch[]>([])
    const [editingId, setEditingId] = useState<string | null>(null)
    const [isAdding, setIsAdding] = useState(false)
    const [loading, setLoading] = useState(false)
    const [statsLoading, setStatsLoading] = useState(false)
    const [disconnectingBranchId, setDisconnectingBranchId] = useState<string | null>(null)
    const [selectedBranchStats, setSelectedBranchStats] = useState<any>(null)

    // View Mode: 'tree' (expandable hierarchy) vs 'flat' (list view)
    const [viewMode, setViewMode] = useState<"tree" | "flat">("tree")
    const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())

    // Search and Filter states
    const [searchQuery, setSearchQuery] = useState("")
    const [branchFilterId, setBranchFilterId] = useState<string>("all")
    const [levelFilter, setLevelFilter] = useState<"all" | "organization" | "branch" | "subbranch">("all")
    const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all")
    const [currentPage, setCurrentPage] = useState(1)
    const [pageSize, setPageSize] = useState<number | "all">(10)

    // Assigned Plans modal states
    const [allPlans, setAllPlans] = useState<Array<{
        id: number
        planName: string
        planCode: string
        downSpeed: number
        upSpeed: number
        packageType?: string | null
        isActive?: boolean
        allowRenew?: boolean
    }>>([])
    const [plansBranch, setPlansBranch] = useState<Branch | null>(null)
    const [selectedPlanIds, setSelectedPlanIds] = useState<number[]>([])
    const [plansSearch, setPlansSearch] = useState("")
    const [includeSubBranchesPlans, setIncludeSubBranchesPlans] = useState(false)
    const [savingPlans, setSavingPlans] = useState(false)

    const [overallStats, setOverallStats] = useState({
        totalBranches: 0,
        totalOrganizations: 0,
        totalSubBranches: 0,
        totalUsers: 0,
        activeCustomers: 0,
        totalDevices: 0,
        activeBranches: 0,
        totalLeads: 0,
        totalOLTs: 0,
        totalONTs: 0
    })

    const { confirm, ConfirmDialog } = useConfirmToast()

    const [formData, setFormData] = useState({
        name: "",
        code: "",
        email: "",
        phoneNumber: "",
        address: "",
        city: "",
        state: "",
        zipCode: "",
        country: "",
        contactPerson: "",
        logoUrl: "",
        parentId: "none",
        infraShareDeviceRequired: false,
        receiptRequired: false,
        invoiceNumberRequired: true,
        allowCredit: true,
        deductBalanceOnCredit: true,
        isReseller: false,
        resellerRequireHardware: false,
        resellerSyncToAccounting: false,
        showNepalPayQr: false,
        accountingFinTag: "",
        accountingFinTagCategory: "",
        smsEnabled: true,
        smsUseParentProvider: true,
        smsProviderCode: "",
    })

    useEffect(() => {
        if (user && !isGlobalAdmin && formData.parentId === "none" && user.branchId) {
            setFormData(prev => ({ ...prev, parentId: String(user.branchId) }))
        }
    }, [user, isGlobalAdmin])

    const [isActive, setIsActive] = useState(true)
    const [controlsBranch, setControlsBranch] = useState<Branch | null>(null)
    const [controlsForm, setControlsForm] = useState({
        isActive: true,
        invoiceNumberRequired: true,
        allowCredit: true,
        deductBalanceOnCredit: true,
        allowTrialToActive: true,
        isReseller: false,
        resellerRequireHardware: false,
        resellerSyncToAccounting: false,
        showNepalPayQr: false,
        smsEnabled: true,
    })
    const [savingControls, setSavingControls] = useState(false)
    const [finTags, setFinTags] = useState<Array<{ category: string; finTag: string }>>([])
    const [syncingFinTags, setSyncingFinTags] = useState(false)

    const [smsBranch, setSmsBranch] = useState<Branch | null>(null)
    const [smsLoading, setSmsLoading] = useState(false)
    const [smsSaving, setSmsSaving] = useState(false)
    const [smsForm, setSmsForm] = useState<{
        smsEnabled: boolean
        smsUseParentProvider: boolean
        smsProviderCode: string
        smsApiKey: string
        smsApiKeyConfigured: boolean
        smsSenderId: string
        smsUseCustomTemplates: boolean
        smsEvents: Record<string, { enabled: boolean; label: string; template: string }>
    }>({
        smsEnabled: true,
        smsUseParentProvider: true,
        smsProviderCode: "AAKASHSMS",
        smsApiKey: "",
        smsApiKeyConfigured: false,
        smsSenderId: "",
        smsUseCustomTemplates: false,
        smsEvents: {},
    })

    const openSmsSettingsModal = async (branch: Branch) => {
        setSmsBranch(branch)
        setSmsLoading(true)
        try {
            const data = await apiRequest<any>(`/branch/${branch.id}/sms-settings`)
            setSmsForm({
                smsEnabled: data?.smsEnabled !== false,
                smsUseParentProvider: data?.smsUseParentProvider !== false,
                smsProviderCode: data?.smsProviderCode || "AAKASHSMS",
                smsApiKey: "",
                smsApiKeyConfigured: Boolean(data?.smsApiKeyConfigured),
                smsSenderId: data?.smsSenderId || "",
                smsUseCustomTemplates: Boolean(data?.smsUseCustomTemplates),
                smsEvents: data?.smsEvents || {},
            })
        } catch (err: any) {
            toast.error(err?.message || "Failed to load branch SMS settings")
        } finally {
            setSmsLoading(false)
        }
    }

    const handleSaveSmsSettings = async () => {
        if (!smsBranch) return
        if (!smsForm.smsUseParentProvider && !smsForm.smsApiKey.trim() && !smsForm.smsApiKeyConfigured) {
            toast.error("Please enter the API Key / Auth Token for the branch's own SMS gateway")
            return
        }
        try {
            setSmsSaving(true)
            await apiRequest(`/branch/${smsBranch.id}/sms-settings`, {
                method: "PUT",
                body: JSON.stringify({
                    smsEnabled: smsForm.smsEnabled,
                    smsUseParentProvider: smsForm.smsUseParentProvider,
                    smsProviderCode: smsForm.smsProviderCode,
                    smsApiKey: smsForm.smsApiKey.trim() || undefined,
                    smsSenderId: smsForm.smsSenderId.trim(),
                    smsUseCustomTemplates: smsForm.smsUseCustomTemplates,
                    smsEvents: smsForm.smsEvents,
                }),
            })
            toast.success(`SMS settings updated for ${smsBranch.name}`)
            setSmsBranch(null)
            fetchBranches()
        } catch (err: any) {
            toast.error(err?.message || "Failed to update branch SMS settings")
        } finally {
            setSmsSaving(false)
        }
    }

    useEffect(() => {
        fetchBranches()
        fetchOverallStats()
    }, [])

    const fetchBranches = async () => {
        try {
            setLoading(true)
            const data = await apiRequest<Branch[]>("/branches")
            setBranches(data || [])
            updateOverallStats(data || [])
        } catch (error) {
            console.error("Failed to fetch branches:", error)
            toast.error("Failed to load branches")
        } finally {
            setLoading(false)
        }
    }

    const fetchOverallStats = async () => {
        try {
            const stats = await apiRequest<any>("/branches/stats/overall")
            if (stats) {
                setOverallStats(prev => ({ ...prev, ...stats }))
            }
        } catch (error) {
            console.error("Failed to fetch overall stats:", error)
        }
    }

    const updateOverallStats = (branchesData: Branch[]) => {
        const totalOrganizations = branchesData.filter(b => !b.parentId || b.parentId === "none").length
        const totalSubBranches = branchesData.filter(b => b.parentId && b.parentId !== "none").length
        const activeBranches = branchesData.filter(b => b.isActive).length
        const totalUsers = branchesData.reduce((sum, branch) => sum + (branch._count?.users || 0), 0)
        const totalCustomers = branchesData.reduce((sum, branch) => sum + (branch._count?.customers || 0), 0)
        const totalLeads = branchesData.reduce((sum, branch) => sum + (branch._count?.leads || 0), 0)
        const totalOLTs = branchesData.reduce((sum, branch) => sum + (branch._count?.olts || 0), 0)
        const totalONTs = branchesData.reduce((sum, branch) => sum + (branch._count?.onts || 0), 0)

        setOverallStats(prev => ({
            ...prev,
            totalBranches: branchesData.length,
            totalOrganizations,
            totalSubBranches,
            activeBranches,
            totalUsers,
            activeCustomers: totalCustomers,
            totalLeads,
            totalOLTs,
            totalONTs,
            totalDevices: totalOLTs + totalONTs
        }))
    }

    const fetchBranchStats = async (branchId: string) => {
        try {
            setStatsLoading(true)
            const stats = await apiRequest(`/branches/${branchId}/stats`)
            setSelectedBranchStats(stats)
        } catch (error) {
            console.error("Failed to fetch branch stats:", error)
            toast.error("Failed to load branch statistics")
        } finally {
            setStatsLoading(false)
        }
    }

    const validate = () => {
        if (!formData.name.trim()) {
            toast.error("Branch name is required")
            return false
        }
        if (!formData.code.trim()) {
            toast.error("Branch code is required")
            return false
        }
        if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            toast.error("Please enter a valid email address")
            return false
        }
        return true
    }

    const saveBranch = async () => {
        if (!validate()) return

        const payload = {
            name: formData.name.trim(),
            code: formData.code.trim().toUpperCase(),
            email: formData.email.trim() || null,
            phoneNumber: formData.phoneNumber.trim() || null,
            address: formData.address.trim() || null,
            city: formData.city.trim() || null,
            state: formData.state.trim() || null,
            zipCode: formData.zipCode.trim() || null,
            country: formData.country.trim() || null,
            contactPerson: formData.contactPerson.trim() || null,
            logoUrl: formData.logoUrl.trim() || null,
            isActive: isActive,
            parentId: formData.parentId !== "none" ? formData.parentId : null,
            infraShareDeviceRequired: formData.infraShareDeviceRequired,
            receiptRequired: formData.receiptRequired,
            invoiceNumberRequired: formData.invoiceNumberRequired,
            allowCredit: formData.allowCredit,
            deductBalanceOnCredit: formData.deductBalanceOnCredit,
            isReseller: formData.isReseller,
            resellerRequireHardware: formData.resellerRequireHardware,
            resellerSyncToAccounting: formData.resellerSyncToAccounting,
            showNepalPayQr: formData.showNepalPayQr,
            accountingFinTag: formData.accountingFinTag.trim() || null,
            accountingFinTagCategory: formData.accountingFinTagCategory.trim() || null,
            smsEnabled: formData.smsEnabled,
            smsUseParentProvider: formData.smsUseParentProvider,
            smsProviderCode: formData.smsProviderCode || null,
        }

        try {
            setLoading(true)

            if (editingId) {
                await apiRequest(`/branches/${editingId}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload),
                })
                toast.success("Branch updated successfully")
            } else {
                await apiRequest("/branches", {
                    method: 'POST',
                    body: JSON.stringify(payload),
                })
                toast.success("Branch created successfully")
            }

            await fetchBranches()
            resetForm()
        } catch (error: any) {
            console.error("Save error:", error)
            toast.error(error.message || "Failed to save branch")
        } finally {
            setLoading(false)
        }
    }

    const editBranch = (branch: Branch) => {
        setEditingId(branch.id)
        setFormData({
            name: branch.name,
            code: branch.code,
            email: branch.email || "",
            phoneNumber: branch.phoneNumber || "",
            address: branch.address || "",
            city: branch.city || "",
            state: branch.state || "",
            zipCode: branch.zipCode || "",
            country: branch.country || "",
            contactPerson: branch.contactPerson || "",
            logoUrl: branch.logoUrl || "",
            parentId: branch.parent?.id ? String(branch.parent.id) : (branch.parentId ? String(branch.parentId) : "none"),
            infraShareDeviceRequired: branch.infraShareDeviceRequired === true,
            receiptRequired: branch.receiptRequired === true,
            invoiceNumberRequired: branch.invoiceNumberRequired !== false,
            allowCredit: branch.allowCredit !== false,
            deductBalanceOnCredit: branch.deductBalanceOnCredit !== false,
            isReseller: branch.isReseller === true,
            resellerRequireHardware: branch.resellerRequireHardware === true,
            resellerSyncToAccounting: branch.resellerSyncToAccounting === true,
            showNepalPayQr: branch.showNepalPayQr === true,
            accountingFinTag: branch.accountingFinTag || "",
            accountingFinTagCategory: branch.accountingFinTagCategory || "",
            smsEnabled: branch.smsEnabled !== false,
            smsUseParentProvider: branch.smsUseParentProvider !== false,
            smsProviderCode: branch.smsProviderCode || ""
        })
        setIsActive(branch.isActive)
    }

    const deleteBranch = async (id: string) => {
        const isConfirmed = await confirm({
            title: "Delete Branch",
            message: "Are you sure you want to delete this branch? This action cannot be undone.",
            type: "danger",
            confirmText: "Delete",
            cancelText: "Cancel",
        })

        if (!isConfirmed) return

        try {
            setLoading(true)
            await apiRequest(`/branches/${id}`, {
                method: 'DELETE',
            })
            toast.success("Branch deleted successfully")
            await fetchBranches()
        } catch (error: any) {
            console.error("Delete error:", error)
            toast.error(error.message || "Failed to delete branch")
        } finally {
            setLoading(false)
        }
    }

    const disconnectBranchSessions = async (branch: Branch) => {
        const customerCount = branch._count?.customers || 0
        const isConfirmed = await confirm({
            title: "Disconnect Branch Sessions",
            message: `Disconnect all active RADIUS sessions for ${branch.name}${customerCount ? ` (${customerCount} customers)` : ""}? Sub-branches under this branch are included.`,
            type: "danger",
            confirmText: "Disconnect",
            cancelText: "Cancel",
        })

        if (!isConfirmed) return

        try {
            setDisconnectingBranchId(branch.id)
            const response = await apiRequest<{
                success: boolean
                partialSuccess?: boolean
                message?: string
                totalUsers?: number
                disconnected?: any[]
                failed?: any[]
            }>(`/customer/disconnect/branch/${branch.id}/all`, {
                method: "POST",
                body: JSON.stringify({ includeSubBranches: true }),
            })

            const disconnected = response?.disconnected?.length || 0
            const failed = response?.failed?.length || 0
            if (failed > 0) {
                toast.error(response?.message || `Disconnected ${disconnected}; ${failed} failed`)
            } else {
                toast.success(response?.message || `Disconnected sessions for ${disconnected} users`)
            }
        } catch (error: any) {
            console.error("Branch disconnect error:", error)
            toast.error(error.message || "Failed to disconnect branch sessions")
        } finally {
            setDisconnectingBranchId(null)
        }
    }

    const resetForm = () => {
        setFormData({
            name: "",
            code: "",
            email: "",
            phoneNumber: "",
            address: "",
            city: "",
            state: "",
            zipCode: "",
            country: "",
            contactPerson: "",
            logoUrl: "",
            parentId: isGlobalAdmin ? "none" : (user?.branchId ? String(user.branchId) : "none"),
            infraShareDeviceRequired: false,
            receiptRequired: false,
            invoiceNumberRequired: true,
            allowCredit: true,
            deductBalanceOnCredit: true,
            isReseller: false,
            resellerRequireHardware: false,
            resellerSyncToAccounting: false,
            showNepalPayQr: false,
            accountingFinTag: "",
            accountingFinTagCategory: "",
            smsEnabled: true,
            smsUseParentProvider: true,
            smsProviderCode: "",
        })
        setIsActive(true)
        setEditingId(null)
        setIsAdding(false)
        setSelectedBranchStats(null)
    }

    const startAdding = () => {
        resetForm()
        setIsAdding(true)
        if (finTags.length === 0) fetchAccountingFinTags()
    }

    const fetchAccountingFinTags = async () => {
        try {
            const res = await apiRequest<{ finTags?: Array<{ category: string; finTag: string }> }>("/branches/fintags")
            if (Array.isArray(res?.finTags)) setFinTags(res.finTags)
        } catch {
            // Optional when accounting is not connected
        }
    }

    const handleSyncFinTags = async () => {
        try {
            setSyncingFinTags(true)
            const res = await apiRequest<{ matchedCount?: number; totalBranches?: number; finTags?: Array<{ category: string; finTag: string }> }>("/branches/sync-fintags", {
                method: "POST"
            })
            if (Array.isArray(res?.finTags)) setFinTags(res.finTags)
            toast.success(`Synced accounting FinTags: ${res?.matchedCount || 0} of ${res?.totalBranches || 0} matched by name`)
            await fetchBranches()
        } catch (err: any) {
            toast.error(err?.message || "Failed to sync accounting FinTags")
        } finally {
            setSyncingFinTags(false)
        }
    }

    const cancelEdit = () => {
        resetForm()
    }

    const viewStats = async (branch: Branch) => {
        if (selectedBranchStats?.branch?.id === branch.id) {
            setSelectedBranchStats(null)
        } else {
            await fetchBranchStats(branch.id)
        }
    }

    const handleRefreshStats = async () => {
        await Promise.all([fetchBranches(), fetchOverallStats()])
    }

    const openPlansModal = async (branch: Branch) => {
        setPlansBranch(branch)
        setSelectedPlanIds((branch.assignedPlans || []).map(p => Number(p.id)))
        setPlansSearch("")
        setIncludeSubBranchesPlans(false)
        if (allPlans.length === 0) {
            try {
                const res = await apiRequest<any>("/package-plan")
                const list = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : [])
                setAllPlans(list)
            } catch {
                toast.error("Failed to load internet plans")
            }
        }
    }

    const handleSaveBranchPlans = async () => {
        if (!plansBranch) return
        try {
            setSavingPlans(true)
            await apiRequest(`/branches/${plansBranch.id}/plans`, {
                method: "PUT",
                body: JSON.stringify({
                    planIds: selectedPlanIds,
                    includeSubBranches: includeSubBranchesPlans
                })
            })
            toast.success(`Assigned plans updated for ${plansBranch.name}`)
            setPlansBranch(null)
            await fetchBranches()
        } catch (err: any) {
            toast.error(err?.message || "Failed to update assigned plans")
        } finally {
            setSavingPlans(false)
        }
    }

    // ==========================================
    // HIERARCHICAL TREE BUILDING & FILTER LOGIC
    // ==========================================
    const { treeRoots, allTreeNodesMap, totalOrgCount, totalBranchCount, totalSubCount } = useMemo(() => {
        const bMap = new Map<string, Branch>()
        branches.forEach(b => bMap.set(String(b.id), b))

        const childrenMap = new Map<string, Branch[]>()
        const rootBranches: Branch[] = []

        branches.forEach(b => {
            const pId = b.parentId || b.parent?.id
            if (pId && pId !== "none" && bMap.has(String(pId)) && String(pId) !== String(b.id)) {
                const list = childrenMap.get(String(pId)) || []
                list.push(b)
                childrenMap.set(String(pId), list)
            } else {
                rootBranches.push(b)
            }
        })

        let orgCount = 0
        let branchCount = 0
        let subCount = 0

        const nodesMap = new Map<string, TreeNode>()

        // Precompute selected subtree IDs when filtering by Organization / Branch
        const selectedSubtreeIds = new Set<string>()
        if (branchFilterId !== "all") {
            const queue = [String(branchFilterId)]
            while (queue.length > 0) {
                const cur = queue.shift()!
                if (selectedSubtreeIds.has(cur)) continue
                selectedSubtreeIds.add(cur)
                const ch = childrenMap.get(cur) || []
                ch.forEach(c => queue.push(String(c.id)))
            }
        }

        const createNode = (b: Branch, depth: number): TreeNode => {
            const directChildren = childrenMap.get(String(b.id)) || []
            const childNodes = directChildren.map(child => createNode(child, depth + 1))

            let totalSubs = childNodes.length
            childNodes.forEach(cn => { totalSubs += cn.totalSubCount })

            let level: "organization" | "branch" | "subbranch" = "organization"
            if (depth === 0) {
                level = "organization"
                orgCount++
            } else if (depth === 1) {
                level = "branch"
                branchCount++
            } else {
                level = "subbranch"
                subCount++
            }

            let matches = true
            if (branchFilterId !== "all" && !selectedSubtreeIds.has(String(b.id))) matches = false
            if (levelFilter === "organization" && level !== "organization") matches = false
            if (levelFilter === "branch" && level !== "branch") matches = false
            if (levelFilter === "subbranch" && level !== "subbranch") matches = false
            if (statusFilter === "active" && !b.isActive) matches = false
            if (statusFilter === "inactive" && b.isActive) matches = false

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim()
                const matchName = (b.name || "").toLowerCase().includes(q)
                const matchCode = (b.code || "").toLowerCase().includes(q)
                const matchCity = (b.city || "").toLowerCase().includes(q)
                const matchState = (b.state || "").toLowerCase().includes(q)
                const matchAddress = (b.address || "").toLowerCase().includes(q)
                const matchContact = (b.contactPerson || "").toLowerCase().includes(q)
                const matchPhone = (b.phoneNumber || "").toLowerCase().includes(q)
                const matchEmail = (b.email || "").toLowerCase().includes(q)
                const matchParent = (b.parent?.name || "").toLowerCase().includes(q)
                const matchPlans = (b.assignedPlans || []).some(
                    p => (p.planName || "").toLowerCase().includes(q) || (p.planCode || "").toLowerCase().includes(q)
                )
                if (!(matchName || matchCode || matchCity || matchState || matchAddress || matchContact || matchPhone || matchEmail || matchParent || matchPlans)) {
                    matches = false
                }
            }

            const hasMatchingChild = childNodes.some(cn => cn.matchesFilter || cn.hasMatchingDescendant)

            const node: TreeNode = {
                branch: b,
                level,
                depth,
                children: childNodes,
                totalSubCount: totalSubs,
                directSubCount: childNodes.length,
                matchesFilter: matches,
                hasMatchingDescendant: hasMatchingChild
            }

            nodesMap.set(String(b.id), node)
            return node
        }

        const roots = rootBranches.map(root => createNode(root, 0))

        return {
            treeRoots: roots,
            allTreeNodesMap: nodesMap,
            totalOrgCount: orgCount,
            totalBranchCount: branchCount,
            totalSubCount: subCount
        }
    }, [branches, searchQuery, branchFilterId, levelFilter, statusFilter])

    const hierarchicalBranchOptions = useMemo(() => {
        const opts: Array<{ id: string; label: string }> = []
        const walk = (nodes: TreeNode[], depth: number) => {
            nodes.forEach((n) => {
                const prefix = depth === 0 ? "" : `${"— ".repeat(depth)}↳ `
                opts.push({
                    id: String(n.branch.id),
                    label: `${prefix}${n.branch.name}${n.branch.code ? ` (${n.branch.code})` : ""}`
                })
                if (n.children.length > 0) walk(n.children, depth + 1)
            })
        }
        walk(treeRoots, 0)
        return opts
    }, [treeRoots])

    useEffect(() => {
        if (searchQuery.trim() || branchFilterId !== "all" || levelFilter !== "all" || statusFilter !== "all") {
            const toExpand = new Set<string>()
            allTreeNodesMap.forEach((node, id) => {
                if (node.hasMatchingDescendant || (branchFilterId !== "all" && String(id) === branchFilterId && node.children.length > 0)) {
                    toExpand.add(id)
                }
            })
            setExpandedIds(prev => new Set([...prev, ...toExpand]))
        }
    }, [searchQuery, branchFilterId, levelFilter, statusFilter, allTreeNodesMap])

    const toggleExpand = (id: string, e?: React.MouseEvent) => {
        if (e) e.stopPropagation()
        setExpandedIds(prev => {
            const next = new Set(prev)
            const strId = String(id)
            if (next.has(strId)) next.delete(strId)
            else next.add(strId)
            return next
        })
    }

    const expandAll = () => {
        const allParentIds = new Set<string>()
        allTreeNodesMap.forEach((node, id) => {
            if (node.children.length > 0) {
                allParentIds.add(id)
            }
        })
        setExpandedIds(allParentIds)
    }

    const collapseAll = () => {
        setExpandedIds(new Set())
    }

    const visibleTreeRoots = useMemo(() => {
        if (!searchQuery.trim() && branchFilterId === "all" && levelFilter === "all" && statusFilter === "all") {
            return treeRoots
        }
        return treeRoots.filter(r => r.matchesFilter || r.hasMatchingDescendant)
    }, [treeRoots, searchQuery, branchFilterId, levelFilter, statusFilter])

    const flatMatchingNodes = useMemo(() => {
        const list: TreeNode[] = []
        allTreeNodesMap.forEach(node => {
            if (node.matchesFilter) list.push(node)
        })
        return list
    }, [allTreeNodesMap])

    const totalItemsCount = viewMode === "tree" ? visibleTreeRoots.length : flatMatchingNodes.length
    const effectivePageSize = pageSize === "all" ? Math.max(1, totalItemsCount) : pageSize
    const totalPages = pageSize === "all" ? 1 : Math.max(1, Math.ceil(totalItemsCount / effectivePageSize))

    useEffect(() => {
        if (currentPage > totalPages) setCurrentPage(1)
    }, [totalPages, currentPage])

    const visibleRowsToRender = useMemo(() => {
        if (viewMode === "flat") {
            if (pageSize === "all") return flatMatchingNodes
            const start = (currentPage - 1) * pageSize
            return flatMatchingNodes.slice(start, start + pageSize)
        }

        const paginatedRoots = pageSize === "all"
            ? visibleTreeRoots
            : visibleTreeRoots.slice((currentPage - 1) * pageSize, (currentPage - 1) * pageSize + pageSize)

        const rows: TreeNode[] = []
        const traverse = (node: TreeNode) => {
            const shouldInclude = node.matchesFilter || node.hasMatchingDescendant
            if (!shouldInclude && (searchQuery.trim() || branchFilterId !== "all" || levelFilter !== "all" || statusFilter !== "all")) {
                return
            }

            rows.push(node)

            if (expandedIds.has(String(node.branch.id))) {
                node.children.forEach(child => traverse(child))
            }
        }

        paginatedRoots.forEach(root => traverse(root))
        return rows
    }, [viewMode, visibleTreeRoots, flatMatchingNodes, expandedIds, currentPage, pageSize, searchQuery, branchFilterId, levelFilter, statusFilter])

    return (
        <div className="space-y-6">
            <Dialog open={Boolean(plansBranch)} onOpenChange={(open) => { if (!open && !savingPlans) setPlansBranch(null) }}>
                <DialogContent className="max-w-3xl max-h-[88vh] flex flex-col">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Package className="h-4 w-4 text-indigo-600" />
                            Assigned Internet Plans — {plansBranch?.name}
                        </DialogTitle>
                        <DialogDescription>
                            Inspect and manage internet plans assigned to {plansBranch?.name} ({plansBranch?.code}) and inside its child branches.
                        </DialogDescription>
                    </DialogHeader>
                    {plansBranch && (() => {
                        const q = plansSearch.trim().toLowerCase()
                        const childBranches = branches.filter(b => String(b.parentId || b.parent?.id || "") === String(plansBranch.id))
                        const filteredAllPlans = allPlans.filter(p =>
                            !q ||
                            (p.planName || "").toLowerCase().includes(q) ||
                            (p.planCode || "").toLowerCase().includes(q)
                        )

                        return (
                            <div className="space-y-4 overflow-y-auto pr-1 py-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="relative flex-1 min-w-[200px]">
                                        <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                        <Input
                                            value={plansSearch}
                                            onChange={(e) => setPlansSearch(e.target.value)}
                                            placeholder="Search plan name or code..."
                                            className="h-8 pl-8 text-xs"
                                        />
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="h-8 text-xs"
                                            onClick={() => setSelectedPlanIds(allPlans.map(p => Number(p.id)))}
                                        >
                                            Select All ({allPlans.length})
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="h-8 text-xs"
                                            onClick={() => setSelectedPlanIds([])}
                                        >
                                            Clear
                                        </Button>
                                    </div>
                                </div>

                                <div className="border rounded-lg p-3 space-y-2 max-h-[38vh] overflow-y-auto">
                                    <div className="text-xs font-semibold text-muted-foreground mb-1">
                                        Direct Plan Assignments ({selectedPlanIds.length} selected)
                                    </div>
                                    {filteredAllPlans.length === 0 ? (
                                        <p className="text-xs text-muted-foreground py-3 text-center">No plans match your search.</p>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            {filteredAllPlans.map(plan => {
                                                const pId = Number(plan.id)
                                                const checked = selectedPlanIds.includes(pId)
                                                return (
                                                    <label
                                                        key={pId}
                                                        className={`flex items-center justify-between gap-2 rounded-md border p-2 cursor-pointer text-xs transition-colors ${
                                                            checked ? "bg-indigo-500/10 border-indigo-500/40" : "hover:bg-muted/50"
                                                        }`}
                                                    >
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <input
                                                                type="checkbox"
                                                                checked={checked}
                                                                onChange={() => {
                                                                    setSelectedPlanIds(prev =>
                                                                        prev.includes(pId) ? prev.filter(id => id !== pId) : [...prev, pId]
                                                                    )
                                                                }}
                                                                className="rounded border-gray-300"
                                                            />
                                                            <div className="min-w-0">
                                                                <div className="font-semibold truncate">{plan.planName}</div>
                                                                <div className="text-[11px] text-muted-foreground font-mono">{plan.planCode} • {plan.downSpeed}/{plan.upSpeed} Mbps</div>
                                                            </div>
                                                        </div>
                                                        <Badge variant="outline" className="text-[10px] shrink-0">
                                                            {plan.isActive !== false ? "Active" : "Inactive"}
                                                        </Badge>
                                                    </label>
                                                )
                                            })}
                                        </div>
                                    )}
                                </div>

                                {childBranches.length > 0 && (
                                    <div className="border rounded-lg p-3 space-y-2 bg-muted/20">
                                        <div className="flex items-center justify-between gap-2 flex-wrap">
                                            <div className="text-xs font-semibold">
                                                Plans Inside Child Branches ({childBranches.length})
                                            </div>
                                            <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={includeSubBranchesPlans}
                                                    onChange={(e) => setIncludeSubBranchesPlans(e.target.checked)}
                                                    className="rounded border-gray-300"
                                                />
                                                <span>Also apply selected plans to all sub-branches</span>
                                            </label>
                                        </div>
                                        <div className="space-y-1.5 max-h-40 overflow-y-auto">
                                            {childBranches.map(cb => {
                                                const childPlans = cb.assignedPlans || []
                                                return (
                                                    <div key={cb.id} className="rounded border bg-background p-2 text-xs">
                                                        <div className="flex items-center justify-between">
                                                            <span className="font-semibold">↳ {cb.name} ({cb.code})</span>
                                                            <Badge variant="secondary" className="text-[10px]">
                                                                {childPlans.length} {childPlans.length === 1 ? "plan" : "plans"}
                                                            </Badge>
                                                        </div>
                                                        {childPlans.length > 0 ? (
                                                            <div className="flex flex-wrap gap-1 mt-1.5">
                                                                {childPlans.map(cp => (
                                                                    <Badge key={cp.id} variant="outline" className="text-[10px] font-normal">
                                                                        {cp.planName}
                                                                    </Badge>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <p className="text-[11px] text-muted-foreground mt-1">No specific plans assigned.</p>
                                                        )}
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )
                    })()}
                    <DialogFooter className="gap-2 pt-2">
                        <Button variant="outline" disabled={savingPlans} onClick={() => setPlansBranch(null)}>
                            Cancel
                        </Button>
                        <Button onClick={handleSaveBranchPlans} disabled={savingPlans}>
                            {savingPlans ? "Saving..." : "Save Assigned Plans"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <ConfirmDialog />

            {(isAdding || editingId) && (
                <CardContainer
                    title={editingId ? "Edit Organization / Branch" : "Add New Organization / Branch"}
                    description={editingId ? "Update branch details, hierarchy & network preferences" : "Create a new head organization, main branch, or regional sub-branch"}
                    className="dark:bg-[#0f172a] dark:border-[#1e293b]"
                >
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4">
                                <div>
                                    <Label className="dark:text-slate-300">Branch Name *</Label>
                                    <Input
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="e.g., Arrownet Pvt Ltd or Charikot Branch"
                                        className="dark:bg-[#1e293b] dark:border-[#334155] dark:text-white"
                                    />
                                </div>
                                <div>
                                    <Label className="dark:text-slate-300">Branch Code *</Label>
                                    <Input
                                        value={formData.code}
                                        onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                                        placeholder="e.g., BR-ARROWNET or SB-YATKHA"
                                        disabled={!!editingId}
                                        className="dark:bg-[#1e293b] dark:border-[#334155] dark:text-white uppercase font-mono"
                                    />
                                </div>
                                <div>
                                    <Label className="dark:text-slate-300">Contact Person</Label>
                                    <Input
                                        value={formData.contactPerson}
                                        onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                                        placeholder="e.g., Sushila Sharma"
                                        className="dark:bg-[#1e293b] dark:border-[#334155] dark:text-white"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label className="dark:text-slate-300">Phone Number</Label>
                                        <Input
                                            value={formData.phoneNumber}
                                            onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                                            placeholder="9802022600"
                                            className="dark:bg-[#1e293b] dark:border-[#334155] dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <Label className="dark:text-slate-300">Email Address</Label>
                                        <Input
                                            value={formData.email}
                                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                            placeholder="info@arrownet.com.np"
                                            className="dark:bg-[#1e293b] dark:border-[#334155] dark:text-white"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <Label className="dark:text-slate-300">Website / Logo URL</Label>
                                    <Input
                                        value={formData.logoUrl}
                                        onChange={(e) => setFormData({ ...formData, logoUrl: e.target.value })}
                                        placeholder="https://..."
                                        className="dark:bg-[#1e293b] dark:border-[#334155] dark:text-white"
                                    />
                                </div>
                            </div>
                            <div className="space-y-4">
                                <div>
                                    <Label className="dark:text-slate-300">Address</Label>
                                    <Textarea
                                        value={formData.address}
                                        onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                        placeholder="Full street address..."
                                        rows={2}
                                        className="dark:bg-[#1e293b] dark:border-[#334155] dark:text-white"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label className="dark:text-slate-300">City</Label>
                                        <Input
                                            value={formData.city}
                                            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                            placeholder="Kathmandu"
                                            className="dark:bg-[#1e293b] dark:border-[#334155] dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <Label className="dark:text-slate-300">State / Province</Label>
                                        <Input
                                            value={formData.state}
                                            onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                                            placeholder="Bagmati"
                                            className="dark:bg-[#1e293b] dark:border-[#334155] dark:text-white"
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label className="dark:text-slate-300">Zip / Postal Code</Label>
                                        <Input
                                            value={formData.zipCode}
                                            onChange={(e) => setFormData({ ...formData, zipCode: e.target.value })}
                                            placeholder="44600"
                                            className="dark:bg-[#1e293b] dark:border-[#334155] dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <Label className="dark:text-slate-300">Country</Label>
                                        <Input
                                            value={formData.country}
                                            onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                                            placeholder="Nepal"
                                            className="dark:bg-[#1e293b] dark:border-[#334155] dark:text-white"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <Label className="dark:text-slate-300">Parent Organization / Branch</Label>
                                    <SearchableSelect
                                        options={[
                                            { value: "none", label: "-- None (Head Organization) --" },
                                            ...branches
                                                .filter((b) => !editingId || b.id !== editingId)
                                                .map((b) => ({
                                                    value: String(b.id),
                                                    label: `${b.name} (${b.code})`
                                                }))
                                        ]}
                                        value={formData.parentId}
                                        onValueChange={(val) => setFormData({ ...formData, parentId: Array.isArray(val) ? val[0] : val })}
                                        disabled={!isGlobalAdmin && !editingId}
                                        placeholder="Select Parent (None for Head Org)"
                                    />
                                </div>
                                <div className="flex items-center justify-between p-3 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]">
                                    <div className="pr-3">
                                        <Label className="text-sm font-semibold dark:text-white">Tag as Reseller</Label>
                                        <p className="text-xs text-muted-foreground">
                                            Mark this organization or branch as a Reseller. All invoices under it will include &quot;Reseller - PaymentMethod&quot;.
                                        </p>
                                    </div>
                                    <Switch
                                        checked={formData.isReseller}
                                        onCheckedChange={(checked) => setFormData({ ...formData, isReseller: checked })}
                                        className="data-[state=checked]:bg-amber-600"
                                    />
                                </div>
                                {formData.isReseller && (
                                    <div className="ml-4 pl-3 border-l-2 border-amber-500/40 space-y-2.5">
                                        <div className="flex items-center justify-between p-2.5 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]/70">
                                            <div className="pr-3">
                                                <Label className="text-xs font-semibold dark:text-white">Require ONT &amp; Drop Wire on Add Customer</Label>
                                                <p className="text-[11px] text-muted-foreground">
                                                    Default OFF: If enabled, ONT &amp; Drop Wire from inventory are compulsory for this reseller&apos;s new customers.
                                                </p>
                                            </div>
                                            <Switch
                                                checked={formData.resellerRequireHardware}
                                                onCheckedChange={(checked) => setFormData({ ...formData, resellerRequireHardware: checked })}
                                            />
                                        </div>
                                        <div className="flex items-center justify-between p-2.5 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]/70">
                                            <div className="pr-3">
                                                <Label className="text-xs font-semibold dark:text-white">Send Customers &amp; Invoices to Accounting</Label>
                                                <p className="text-[11px] text-muted-foreground">
                                                    Default OFF: Keep disabled so reseller customer invoices are not pushed to Nepurix/Accounting.
                                                </p>
                                            </div>
                                            <Switch
                                                checked={formData.resellerSyncToAccounting}
                                                onCheckedChange={(checked) => setFormData({ ...formData, resellerSyncToAccounting: checked })}
                                            />
                                        </div>
                                    </div>
                                )}
                                <div className="flex items-center justify-between p-3 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]">
                                    <div className="pr-3">
                                        <Label className="text-sm font-semibold dark:text-white">Show NEPALPAY QR Top-Up</Label>
                                        <p className="text-xs text-muted-foreground">
                                            Allow users in this branch/reseller to generate NEPALPAY QR in the navbar and top up their wallet.
                                        </p>
                                    </div>
                                    <Switch
                                        checked={formData.showNepalPayQr}
                                        onCheckedChange={(checked) => setFormData({ ...formData, showNepalPayQr: checked })}
                                        className="data-[state=checked]:bg-red-600"
                                    />
                                </div>
                                <div className="space-y-2 p-3 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]">
                                    <div className="flex items-center justify-between gap-2">
                                        <Label className="text-sm font-semibold dark:text-white flex items-center gap-1.5">
                                            <Tag className="h-3.5 w-3.5 text-indigo-500" />
                                            Accounting FinTag (Nepurix)
                                        </Label>
                                        {isGlobalAdmin && (
                                            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={fetchAccountingFinTags}>
                                                <RefreshCw className="h-3 w-3 mr-1" /> Fetch FinTags
                                            </Button>
                                        )}
                                    </div>
                                    {finTags.length > 0 && (
                                        <SearchableSelect
                                            options={[
                                                { value: "__none__", label: "-- Select Nepurix FinTag --" },
                                                ...finTags.map((t) => ({
                                                    value: `${t.category}::${t.finTag}`,
                                                    label: `${t.finTag} (${t.category || "Tag"})`
                                                }))
                                            ]}
                                            value={
                                                formData.accountingFinTag
                                                    ? `${formData.accountingFinTagCategory || (formData.parentId !== "none" ? "Branch" : "Organization")}::${formData.accountingFinTag}`
                                                    : "__none__"
                                            }
                                            onValueChange={(val) => {
                                                const picked = Array.isArray(val) ? val[0] : val
                                                if (!picked || picked === "__none__") {
                                                    setFormData({ ...formData, accountingFinTag: "", accountingFinTagCategory: "" })
                                                } else {
                                                    const [cat, ...rest] = picked.split("::")
                                                    setFormData({ ...formData, accountingFinTagCategory: cat, accountingFinTag: rest.join("::") })
                                                }
                                            }}
                                            placeholder="Search Nepurix FinTag..."
                                        />
                                    )}
                                    <div className="grid grid-cols-2 gap-2">
                                        <Input
                                            value={formData.accountingFinTag}
                                            onChange={(e) => setFormData({ ...formData, accountingFinTag: e.target.value })}
                                            placeholder="FinTag name (e.g. Kathmandu)"
                                            className="dark:bg-[#0f172a] dark:border-[#334155] dark:text-white text-xs"
                                        />
                                        <Input
                                            value={formData.accountingFinTagCategory}
                                            onChange={(e) => setFormData({ ...formData, accountingFinTagCategory: e.target.value })}
                                            placeholder={formData.parentId !== "none" ? "Category (Branch)" : "Category (Organization)"}
                                            className="dark:bg-[#0f172a] dark:border-[#334155] dark:text-white text-xs"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 pt-4 border-t dark:border-[#334155]">
                            <Button
                                onClick={saveBranch}
                                disabled={loading}
                                className="flex items-center gap-2 bg-primary text-primary-foreground font-semibold px-6"
                            >
                                <Save className="h-4 w-4" />
                                {loading ? "Saving..." : editingId ? "Update Branch" : "Create Branch"}
                            </Button>
                            <Button variant="outline" onClick={cancelEdit} disabled={loading} className="dark:border-[#334155] dark:text-slate-300">
                                Cancel
                            </Button>
                        </div>
                    </div>
                </CardContainer>
            )}

            {!isAdding && !editingId && (
                <>
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div>
                            <h2 className="text-2xl font-bold tracking-tight dark:text-white">Organization & Branch Directory</h2>
                            <p className="text-sm text-muted-foreground dark:text-slate-400">
                                Explore and manage head organizations, operational branches, and regional sub-branches
                            </p>
                        </div>
                        <Button onClick={startAdding} className="flex items-center gap-2 bg-primary text-primary-foreground font-semibold">
                            <Plus className="h-4 w-4" /> Add Branch
                        </Button>
                    </div>

                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                            <div>
                                <h3 className="text-base font-semibold dark:text-white">Branch Overview & Hierarchy</h3>
                                <p className="text-xs text-muted-foreground dark:text-slate-400">
                                    Live summary of Organizations ({totalOrgCount}), Branches ({totalBranchCount}), and Sub-Branches ({totalSubCount})
                                </p>
                            </div>
                        </div>
                        <BranchStatsCards
                            stats={overallStats}
                            loading={statsLoading}
                            onRefresh={handleRefreshStats}
                        />
                    </div>

                    {selectedBranchStats && (
                        <CardContainer title="Branch Statistics" className="mb-6 dark:bg-[#0f172a] dark:border-[#1e293b]">
                            {statsLoading ? (
                                <div className="text-center py-4 dark:text-slate-400">Loading statistics...</div>
                            ) : (
                                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                                    <div className="bg-blue-50 dark:bg-blue-500/10 p-4 rounded-lg border dark:border-blue-500/20">
                                        <div className="text-sm text-blue-600 dark:text-blue-400 font-medium">Users</div>
                                        <div className="text-2xl font-bold dark:text-white">{selectedBranchStats.counts?.users || 0}</div>
                                    </div>
                                    <div className="bg-emerald-50 dark:bg-emerald-500/10 p-4 rounded-lg border dark:border-emerald-500/20">
                                        <div className="text-sm text-emerald-600 dark:text-emerald-400 font-medium">Customers</div>
                                        <div className="text-2xl font-bold dark:text-white">{selectedBranchStats.counts?.customers || 0}</div>
                                    </div>
                                    <div className="bg-purple-50 dark:bg-purple-500/10 p-4 rounded-lg border dark:border-purple-500/20">
                                        <div className="text-sm text-purple-600 dark:text-purple-400 font-medium">Leads</div>
                                        <div className="text-2xl font-bold dark:text-white">{selectedBranchStats.counts?.leads || 0}</div>
                                    </div>
                                    <div className="bg-amber-50 dark:bg-amber-500/10 p-4 rounded-lg border dark:border-amber-500/20">
                                        <div className="text-sm text-amber-600 dark:text-amber-400 font-medium">OLTs</div>
                                        <div className="text-2xl font-bold dark:text-white">{selectedBranchStats.counts?.olts || 0}</div>
                                    </div>
                                    <div className="bg-pink-50 dark:bg-pink-500/10 p-4 rounded-lg border dark:border-pink-500/20">
                                        <div className="text-sm text-pink-600 dark:text-pink-400 font-medium">ONTs</div>
                                        <div className="text-2xl font-bold dark:text-white">{selectedBranchStats.counts?.onts || 0}</div>
                                    </div>
                                    <div className="bg-indigo-50 dark:bg-indigo-500/10 p-4 rounded-lg border dark:border-indigo-500/20">
                                        <div className="text-sm text-indigo-600 dark:text-indigo-400 font-medium">Splitters</div>
                                        <div className="text-2xl font-bold dark:text-white">{selectedBranchStats.counts?.splitters || 0}</div>
                                    </div>
                                </div>
                            )}
                        </CardContainer>
                    )}

                    <CardContainer
                        title="Branch Directory & Hierarchy"
                        description={`Total ${branches.length} records in system (${totalOrgCount} Organizations, ${totalBranchCount} Branches, ${totalSubCount} Sub-Branches)`}
                        className="dark:bg-[#0f172a] dark:border-[#1e293b]"
                    >
                        <div className="space-y-4">
                            <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between pb-1">
                                <div className="relative flex-1">
                                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search by branch name, code, contact, phone, location, parent organization..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-9 pr-8 text-xs h-9 dark:bg-[#1e293b] dark:border-[#334155]"
                                    />
                                    {searchQuery && (
                                        <button
                                            onClick={() => setSearchQuery("")}
                                            className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="inline-flex rounded-lg border border-border p-0.5 bg-muted/40 dark:bg-[#1e293b]">
                                        <button
                                            type="button"
                                            onClick={() => setViewMode("tree")}
                                            className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
                                                viewMode === "tree"
                                                    ? "bg-primary text-primary-foreground shadow-sm"
                                                    : "text-muted-foreground hover:text-foreground"
                                            }`}
                                            title="Interactive Expandable Tree View"
                                        >
                                            <FolderTree className="h-3.5 w-3.5" />
                                            Tree View
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setViewMode("flat")}
                                            className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
                                                viewMode === "flat"
                                                    ? "bg-primary text-primary-foreground shadow-sm"
                                                    : "text-muted-foreground hover:text-foreground"
                                            }`}
                                            title="Flat Tabular List View"
                                        >
                                            <List className="h-3.5 w-3.5" />
                                            Flat List
                                        </button>
                                    </div>

                                    {viewMode === "tree" && (
                                        <div className="flex gap-1">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => {
                                                    setPageSize("all")
                                                    expandAll()
                                                }}
                                                className="h-9 text-xs px-2.5 dark:bg-[#1e293b] dark:border-[#334155]"
                                                title="Show and expand all organizations & branches"
                                            >
                                                Show All
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={expandAll}
                                                className="h-9 text-xs px-2.5 dark:bg-[#1e293b] dark:border-[#334155]"
                                                title="Expand all branches & sub-branches"
                                            >
                                                Expand All
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={collapseAll}
                                                className="h-9 text-xs px-2.5 dark:bg-[#1e293b] dark:border-[#334155]"
                                                title="Collapse to top-level organizations"
                                            >
                                                Collapse All
                                            </Button>
                                        </div>
                                    )}

                                    {isGlobalAdmin && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={handleSyncFinTags}
                                            disabled={syncingFinTags}
                                            className="h-9 text-xs px-3 gap-1.5 border-indigo-500/40 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10"
                                            title="Fetch FinTags from Accounting and match Organizations & Branches by name"
                                        >
                                            {syncingFinTags ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Tag className="h-3.5 w-3.5" />}
                                            Sync Accounting FinTags
                                        </Button>
                                    )}

                                    <Select value={branchFilterId} onValueChange={(val) => { setBranchFilterId(val); setCurrentPage(1) }}>
                                        <SelectTrigger className="w-[210px] h-9 text-xs dark:bg-[#1e293b] dark:border-[#334155]">
                                            <SelectValue placeholder="Check Inside Organization / Branch" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Organizations &amp; Branches</SelectItem>
                                            {hierarchicalBranchOptions.map((opt) => (
                                                <SelectItem key={opt.id} value={opt.id}>
                                                    {opt.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>

                                    <Select value={levelFilter} onValueChange={(val: any) => setLevelFilter(val)}>
                                        <SelectTrigger className="w-[170px] h-9 text-xs dark:bg-[#1e293b] dark:border-[#334155]">
                                            <SelectValue placeholder="All Levels" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Levels ({branches.length})</SelectItem>
                                            <SelectItem value="organization">Organizations ({totalOrgCount})</SelectItem>
                                            <SelectItem value="branch">Branches ({totalBranchCount})</SelectItem>
                                            <SelectItem value="subbranch">Sub-Branches ({totalSubCount})</SelectItem>
                                        </SelectContent>
                                    </Select>

                                    <Select value={statusFilter} onValueChange={(val: any) => setStatusFilter(val)}>
                                        <SelectTrigger className="w-[130px] h-9 text-xs dark:bg-[#1e293b] dark:border-[#334155]">
                                            <SelectValue placeholder="All Status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Status</SelectItem>
                                            <SelectItem value="active">Active Only</SelectItem>
                                            <SelectItem value="inactive">Inactive Only</SelectItem>
                                        </SelectContent>
                                    </Select>

                                    <Select
                                        value={String(pageSize)}
                                        onValueChange={(val) => {
                                            setPageSize(val === "all" ? "all" : Number(val))
                                            setCurrentPage(1)
                                        }}
                                    >
                                        <SelectTrigger className="w-[115px] h-9 text-xs dark:bg-[#1e293b] dark:border-[#334155]">
                                            <SelectValue placeholder="10 / page" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="10">10 / page</SelectItem>
                                            <SelectItem value="25">25 / page</SelectItem>
                                            <SelectItem value="50">50 / page</SelectItem>
                                            <SelectItem value="100">100 / page</SelectItem>
                                            <SelectItem value="all">Show All</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            {loading ? (
                                <div className="text-center py-12 text-muted-foreground dark:text-slate-400">Loading branches...</div>
                            ) : visibleRowsToRender.length === 0 ? (
                                <div className="text-center py-12 text-muted-foreground dark:text-slate-400 border rounded-lg border-dashed">
                                    {searchQuery || levelFilter !== "all" || statusFilter !== "all"
                                        ? "No branches match the specified search and filter criteria."
                                        : "No branches found. Click 'Add Branch' or use 'Import Branches' to add records."}
                                </div>
                            ) : (
                                <div className="rounded-xl border dark:border-[#1e293b] overflow-hidden">
                                    <Table>
                                        <TableHeader className="bg-muted/50 dark:bg-[#1e293b]">
                                            <TableRow className="dark:border-b-[#1e293b]">
                                                <TableHead className="w-32 dark:text-slate-400 font-semibold text-xs">Code</TableHead>
                                                <TableHead className="dark:text-slate-400 font-semibold text-xs">Name & Hierarchy</TableHead>
                                                <TableHead className="w-36 dark:text-slate-400 font-semibold text-xs">Level</TableHead>
                                                <TableHead className="dark:text-slate-400 font-semibold text-xs">Contact</TableHead>
                                                <TableHead className="dark:text-slate-400 font-semibold text-xs">Location</TableHead>
                                                <TableHead className="dark:text-slate-400 font-semibold text-xs">Subscribers & Devices</TableHead>
                                                <TableHead className="w-24 dark:text-slate-400 font-semibold text-xs">Status</TableHead>
                                                <TableHead className="w-24 dark:text-slate-400 font-semibold text-xs">Created</TableHead>
                                                <TableHead className="text-right dark:text-slate-400 font-semibold text-xs">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {visibleRowsToRender.map((node) => {
                                                const { branch, level, depth, children, totalSubCount } = node
                                                const isExpanded = expandedIds.has(String(branch.id))
                                                const hasChildren = children.length > 0
                                                const indentStyle = viewMode === "tree" ? { paddingLeft: `${Math.max(12, depth * 28 + 12)}px` } : {}

                                                return (
                                                    <TableRow
                                                        key={branch.id}
                                                        onClick={() => hasChildren && toggleExpand(branch.id)}
                                                        className={`dark:border-b-[#1e293b] transition-colors ${
                                                            hasChildren ? "cursor-pointer" : ""
                                                        } ${
                                                            level === "organization"
                                                                ? "bg-card hover:bg-muted/40 font-medium"
                                                                : level === "branch"
                                                                ? "bg-amber-500/[0.02] dark:bg-amber-500/[0.03] hover:bg-amber-500/[0.06]"
                                                                : "bg-purple-500/[0.02] dark:bg-purple-500/[0.03] hover:bg-purple-500/[0.06]"
                                                        }`}
                                                    >
                                                        <TableCell className="font-medium dark:text-white">
                                                            <Badge variant="outline" className="font-mono text-xs dark:border-[#334155] dark:text-slate-300">
                                                                {branch.code}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell style={indentStyle}>
                                                            <div className="flex items-center gap-2">
                                                                {viewMode === "tree" && (
                                                                    <div className="shrink-0">
                                                                        {hasChildren ? (
                                                                            <button
                                                                                type="button"
                                                                                onClick={(e) => toggleExpand(branch.id, e)}
                                                                                className="h-6 w-6 rounded-md hover:bg-muted flex items-center justify-center text-foreground transition-transform"
                                                                                title={isExpanded ? "Collapse sub-items" : "Expand sub-items"}
                                                                            >
                                                                                {isExpanded ? (
                                                                                    <ChevronDown className="h-4 w-4 text-primary" />
                                                                                ) : (
                                                                                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                                                                )}
                                                                            </button>
                                                                        ) : depth > 0 ? (
                                                                            <CornerDownRight className="h-3.5 w-3.5 text-muted-foreground ml-1 mr-1.5 opacity-60" />
                                                                        ) : (
                                                                            <div className="w-6" />
                                                                        )}
                                                                    </div>
                                                                )}
                                                                <div className="flex-1 min-w-0">
                                                                    <div className="font-semibold text-sm dark:text-white flex items-center gap-1.5 flex-wrap">
                                                                        {level === "organization" ? (
                                                                            <Building2 className="h-4 w-4 text-blue-500 shrink-0" />
                                                                        ) : level === "branch" ? (
                                                                            <Building className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                                                        ) : (
                                                                            <GitBranch className="h-3.5 w-3.5 text-purple-500 shrink-0" />
                                                                        )}
                                                                        <span className="truncate">{branch.name}</span>
                                                                        {branch.isReseller && (
                                                                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 font-semibold">
                                                                                Reseller
                                                                            </Badge>
                                                                        )}
                                                                        {branch.accountingFinTag && (
                                                                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30 font-medium" title={`FinTag Category: ${branch.accountingFinTagCategory || (branch.parentId ? "Branch" : "Organization")}`}>
                                                                                <Tag className="h-2.5 w-2.5 mr-1" />
                                                                                {branch.accountingFinTag}
                                                                            </Badge>
                                                                        )}
                                                                        {hasChildren && (
                                                                            <span
                                                                                onClick={(e) => toggleExpand(branch.id, e)}
                                                                                className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-medium bg-muted/80 hover:bg-muted text-foreground border border-border transition-colors cursor-pointer"
                                                                            >
                                                                                <GitBranch className="h-3 w-3 text-purple-500" />
                                                                                {totalSubCount} {totalSubCount === 1 ? 'sub-item' : 'sub-items'}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    {branch.parent && (
                                                                        <div className="text-[11px] text-muted-foreground dark:text-slate-400 mt-0.5 flex items-center gap-1">
                                                                            <span>Parent:</span>
                                                                            <span className="font-medium text-foreground">{branch.parent.name}</span>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell>
                                                            {level === "organization" ? (
                                                                <Badge variant="outline" className="text-xs bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30 font-medium">
                                                                    <Building2 className="h-3 w-3 mr-1" />
                                                                    Organization
                                                                </Badge>
                                                            ) : level === "branch" ? (
                                                                <Badge variant="outline" className="text-xs bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 font-medium">
                                                                    <Building className="h-3 w-3 mr-1" />
                                                                    Branch
                                                                </Badge>
                                                            ) : (
                                                                <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30 font-medium">
                                                                    <GitBranch className="h-3 w-3 mr-1" />
                                                                    Sub-Branch
                                                                </Badge>
                                                            )}
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="space-y-0.5 text-xs">
                                                                {branch.contactPerson && (
                                                                    <div className="font-medium text-foreground">{branch.contactPerson}</div>
                                                                )}
                                                                {branch.phoneNumber && (
                                                                    <div className="flex items-center gap-1 text-muted-foreground">
                                                                        <Phone className="h-3 w-3 shrink-0" />
                                                                        <span>{branch.phoneNumber}</span>
                                                                    </div>
                                                                )}
                                                                {branch.email && (
                                                                    <div className="flex items-center gap-1 text-muted-foreground">
                                                                        <Mail className="h-3 w-3 shrink-0" />
                                                                        <span className="truncate max-w-[150px]">{branch.email}</span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell>
                                                            {branch.city || branch.address ? (
                                                                <div className="space-y-0.5 text-xs">
                                                                    {branch.city && (
                                                                        <div className="flex items-center gap-1 font-medium text-foreground">
                                                                            <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                                                                            <span>{branch.city}{branch.state ? `, ${branch.state}` : ''}</span>
                                                                        </div>
                                                                    )}
                                                                    {branch.address && (
                                                                        <div className="text-muted-foreground truncate max-w-[160px]">
                                                                            {branch.address}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <span className="text-xs text-muted-foreground">-</span>
                                                            )}
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="flex flex-wrap gap-1">
                                                                <Badge variant="secondary" className="text-[11px] bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none">
                                                                    Users: {branch._count?.users || 0}
                                                                </Badge>
                                                                <Badge variant="secondary" className="text-[11px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-none">
                                                                    Cust: {branch._count?.customers || 0}
                                                                </Badge>
                                                                <Badge variant="secondary" className="text-[11px] bg-purple-500/10 text-purple-600 dark:text-purple-400 border-none">
                                                                    Leads: {branch._count?.leads || 0}
                                                                </Badge>
                                                                {(branch._count?.olts || 0) > 0 && (
                                                                    <Badge variant="secondary" className="text-[11px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border-none">
                                                                        OLT: {branch._count?.olts}
                                                                    </Badge>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation()
                                                                        openPlansModal(branch)
                                                                    }}
                                                                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20 transition-colors cursor-pointer"
                                                                    title="View & manage assigned internet plans"
                                                                >
                                                                    <Package className="h-3 w-3" />
                                                                    Plans: {branch.assignedPlans?.length ?? branch._count?.plans ?? 0}
                                                                </button>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell>
                                                            <Badge
                                                                className={`text-xs ${
                                                                    branch.isActive
                                                                        ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                                                        : "bg-red-500/10 text-red-600 border-red-500/20"
                                                                }`}
                                                                variant="outline"
                                                            >
                                                                {branch.isActive ? "Active" : "Inactive"}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="text-xs text-muted-foreground">
                                                                {new Date(branch.createdAt).toLocaleDateString()}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                                                            <div className="flex justify-end gap-1">
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    onClick={() => openPlansModal(branch)}
                                                                    className="h-7 w-7 text-indigo-600 hover:bg-indigo-100 dark:text-indigo-400 dark:hover:bg-indigo-500/20"
                                                                    title="Assigned Internet Plans"
                                                                >
                                                                    <Package className="h-3.5 w-3.5" />
                                                                </Button>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    onClick={() => viewStats(branch)}
                                                                    className="h-7 w-7 hover:bg-blue-100 dark:hover:bg-blue-500/20"
                                                                    title="View Statistics"
                                                                    disabled={statsLoading}
                                                                >
                                                                    {statsLoading && selectedBranchStats?.branch?.id === branch.id ? (
                                                                        <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
                                                                    ) : (
                                                                        <BarChart3 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                                                                    )}
                                                                </Button>
                                                                {isGlobalAdmin && (
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        asChild
                                                                        className="h-7 w-7 text-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-500/20"
                                                                        title="Branch Settings"
                                                                    >
                                                                        <Link href={`/branch/${branch.id}/settings`}>
                                                                            <Settings className="h-3.5 w-3.5" />
                                                                        </Link>
                                                                    </Button>
                                                                )}
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    onClick={() => disconnectBranchSessions(branch)}
                                                                    className="h-7 w-7 text-orange-600 hover:bg-orange-100 dark:hover:bg-orange-500/20"
                                                                    title="Disconnect RADIUS sessions"
                                                                    disabled={disconnectingBranchId === branch.id || !(branch._count?.customers || 0)}
                                                                >
                                                                    {disconnectingBranchId === branch.id ? (
                                                                        <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-orange-600 border-t-transparent" />
                                                                    ) : (
                                                                        <WifiOff className="h-3.5 w-3.5" />
                                                                    )}
                                                                </Button>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    onClick={() => {
                                                                        setControlsBranch(branch)
                                                                        setControlsForm({
                                                                            isActive: branch.isActive !== false,
                                                                            invoiceNumberRequired: branch.invoiceNumberRequired !== false,
                                                                            allowCredit: branch.allowCredit !== false,
                                                                            deductBalanceOnCredit: branch.deductBalanceOnCredit !== false,
                                                                            allowTrialToActive: branch.allowTrialToActive !== false,
                                                                            isReseller: branch.isReseller === true,
                                                                            resellerRequireHardware: branch.resellerRequireHardware === true,
                                                                            resellerSyncToAccounting: branch.resellerSyncToAccounting === true,
                                                                            showNepalPayQr: branch.showNepalPayQr === true,
                                                                            smsEnabled: branch.smsEnabled !== false,
                                                                        })
                                                                    }}
                                                                    className="h-7 w-7 text-indigo-600 hover:bg-indigo-100 dark:text-indigo-400 dark:hover:bg-indigo-500/20"
                                                                    title="Branch Controls (Active, Invoice #, Credit, Balance, Trial, SMS)"
                                                                >
                                                                    <SlidersHorizontal className="h-3.5 w-3.5" />
                                                                </Button>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    onClick={() => openSmsSettingsModal(branch)}
                                                                    className="h-7 w-7 text-sky-600 hover:bg-sky-100 dark:text-sky-400 dark:hover:bg-sky-500/20"
                                                                    title="Branch SMS Settings, Gateway & Event Templates"
                                                                >
                                                                    <MessageSquare className="h-3.5 w-3.5" />
                                                                </Button>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    onClick={() => editBranch(branch)}
                                                                    className="h-7 w-7 text-foreground hover:bg-muted"
                                                                    title="Edit"
                                                                >
                                                                    <Pencil className="h-3.5 w-3.5" />
                                                                </Button>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    onClick={() => deleteBranch(branch.id)}
                                                                    className="h-7 w-7 text-destructive hover:bg-red-100 dark:hover:bg-red-500/20"
                                                                    title="Delete"
                                                                    disabled={branch._count && (branch._count.users > 0 || branch._count.customers > 0)}
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </Button>
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                )
                                            })}
                                        </TableBody>
                                    </Table>
                                </div>
                            )}

                            {totalItemsCount > 0 && (
                                <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-2 text-xs text-muted-foreground">
                                    <div>
                                        {viewMode === "tree" ? (
                                            <>
                                                Showing <span className="font-semibold text-foreground">{(currentPage - 1) * effectivePageSize + 1}</span> to{" "}
                                                <span className="font-semibold text-foreground">
                                                    {Math.min(currentPage * effectivePageSize, totalItemsCount)}
                                                </span>{" "}
                                                of <span className="font-semibold text-foreground">{totalItemsCount}</span> root organizations (with expandable sub-branches)
                                            </>
                                        ) : (
                                            <>
                                                Showing <span className="font-semibold text-foreground">{(currentPage - 1) * effectivePageSize + 1}</span> to{" "}
                                                <span className="font-semibold text-foreground">
                                                    {Math.min(currentPage * effectivePageSize, totalItemsCount)}
                                                </span>{" "}
                                                of <span className="font-semibold text-foreground">{totalItemsCount}</span> branches
                                            </>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <Button
                                            variant="outline"
                                            size="icon"
                                            className="h-8 w-8 text-xs"
                                            onClick={() => setCurrentPage(1)}
                                            disabled={currentPage === 1}
                                            title="First Page"
                                        >
                                            <ChevronsLeft className="h-3.5 w-3.5" />
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="icon"
                                            className="h-8 w-8 text-xs"
                                            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                                            disabled={currentPage === 1}
                                            title="Previous Page"
                                        >
                                            <ChevronLeft className="h-3.5 w-3.5" />
                                        </Button>
                                        <span className="px-2 font-medium text-foreground">
                                            Page {currentPage} of {totalPages}
                                        </span>
                                        <Button
                                            variant="outline"
                                            size="icon"
                                            className="h-8 w-8 text-xs"
                                            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                                            disabled={currentPage === totalPages}
                                            title="Next Page"
                                        >
                                            <ChevronRight className="h-3.5 w-3.5" />
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="icon"
                                            className="h-8 w-8 text-xs"
                                            onClick={() => setCurrentPage(totalPages)}
                                            disabled={currentPage === totalPages}
                                            title="Last Page"
                                        >
                                            <ChevronsRight className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </CardContainer>
                </>
            )}

            <Dialog open={Boolean(controlsBranch)} onOpenChange={(open) => { if (!open && !savingControls) setControlsBranch(null) }}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
                            Branch Controls — {controlsBranch?.name}
                        </DialogTitle>
                        <DialogDescription>
                            Configure operational permissions and billing controls for {controlsBranch?.name} ({controlsBranch?.code}).
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 py-2 max-h-[65vh] overflow-y-auto">
                        <div className="flex items-center justify-between p-3.5 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]">
                            <div className="pr-3">
                                <h4 className="text-sm font-semibold dark:text-white">Active Status</h4>
                                <p className="text-xs text-muted-foreground">Enable/Disable branch location</p>
                            </div>
                            <Switch
                                checked={controlsForm.isActive}
                                onCheckedChange={(checked) => setControlsForm((prev) => ({ ...prev, isActive: checked }))}
                                className="data-[state=checked]:bg-emerald-600"
                            />
                        </div>
                        <div className="flex items-center justify-between p-3.5 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]">
                            <div className="pr-3">
                                <h4 className="text-sm font-semibold dark:text-white">Invoice Number Required</h4>
                                <p className="text-xs text-muted-foreground">
                                    Require &amp; validate invoice numbers during recharge/renew. If enabled on a parent Organization, it applies to all its sub-branches automatically; if disabled on the parent, individual sub-branches can still enable it.
                                </p>
                            </div>
                            <Switch
                                checked={controlsForm.invoiceNumberRequired}
                                onCheckedChange={(checked) => setControlsForm((prev) => ({ ...prev, invoiceNumberRequired: checked }))}
                                className="data-[state=checked]:bg-blue-600"
                            />
                        </div>
                        <div className="flex items-center justify-between p-3.5 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]">
                            <div className="pr-3">
                                <h4 className="text-sm font-semibold dark:text-white">Allow Credit Recharge / Invoices</h4>
                                <p className="text-xs text-muted-foreground">
                                    Allow this branch to issue Credit / Unpaid recharges and custom invoices. Disable to require immediate paid payment modes only.
                                </p>
                            </div>
                            <Switch
                                checked={controlsForm.allowCredit}
                                onCheckedChange={(checked) => setControlsForm((prev) => ({ ...prev, allowCredit: checked }))}
                                className="data-[state=checked]:bg-amber-600"
                            />
                        </div>
                        <div className="flex items-center justify-between p-3.5 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]">
                            <div className="pr-3">
                                <h4 className="text-sm font-semibold dark:text-white">Deduct Balance on Credit</h4>
                                <p className="text-xs text-muted-foreground">
                                    When enabled (default), credit recharges &amp; invoices validate and deduct from the branch&apos;s main wallet balance immediately.
                                </p>
                            </div>
                            <Switch
                                checked={controlsForm.deductBalanceOnCredit}
                                onCheckedChange={(checked) => setControlsForm((prev) => ({ ...prev, deductBalanceOnCredit: checked }))}
                                className="data-[state=checked]:bg-indigo-600"
                            />
                        </div>
                        <div className="flex items-center justify-between p-3.5 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]">
                            <div className="pr-3">
                                <h4 className="text-sm font-semibold dark:text-white">Allow Trial to Active Conversion</h4>
                                <p className="text-xs text-muted-foreground">
                                    Allow this branch to recharge &amp; convert trial subscribers to active (subject to Master System Setting).
                                </p>
                            </div>
                            <Switch
                                checked={controlsForm.allowTrialToActive}
                                onCheckedChange={(checked) => setControlsForm((prev) => ({ ...prev, allowTrialToActive: checked }))}
                                className="data-[state=checked]:bg-teal-600"
                            />
                        </div>
                        <div className="flex items-center justify-between p-3.5 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]">
                            <div className="pr-3">
                                <h4 className="text-sm font-semibold dark:text-white">Tag as Reseller</h4>
                                <p className="text-xs text-muted-foreground">
                                    Mark this organization or branch as a Reseller so all customer invoices show &quot;Reseller - PaymentMethod&quot; in ISP &amp; Accounting.
                                </p>
                            </div>
                            <Switch
                                checked={controlsForm.isReseller}
                                onCheckedChange={(checked) => setControlsForm((prev) => ({ ...prev, isReseller: checked }))}
                                className="data-[state=checked]:bg-amber-600"
                            />
                        </div>
                        {controlsForm.isReseller && (
                            <div className="ml-3 pl-3 border-l-2 border-amber-500/40 space-y-2">
                                <div className="flex items-center justify-between p-3 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]/70">
                                    <div className="pr-3">
                                        <h4 className="text-xs font-semibold dark:text-white">Require ONT &amp; Drop Wire on Add Customer</h4>
                                        <p className="text-[11px] text-muted-foreground">
                                            Default OFF: Require ONT &amp; Drop Wire selection when adding customers under this reseller.
                                        </p>
                                    </div>
                                    <Switch
                                        checked={controlsForm.resellerRequireHardware}
                                        onCheckedChange={(checked) => setControlsForm((prev) => ({ ...prev, resellerRequireHardware: checked }))}
                                    />
                                </div>
                                <div className="flex items-center justify-between p-3 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]/70">
                                    <div className="pr-3">
                                        <h4 className="text-xs font-semibold dark:text-white">Send Customers &amp; Invoices to Accounting</h4>
                                        <p className="text-[11px] text-muted-foreground">
                                            Default OFF: When OFF, reseller invoices &amp; customer data are not sent to Accounting.
                                        </p>
                                    </div>
                                    <Switch
                                        checked={controlsForm.resellerSyncToAccounting}
                                        onCheckedChange={(checked) => setControlsForm((prev) => ({ ...prev, resellerSyncToAccounting: checked }))}
                                    />
                                </div>
                            </div>
                        )}
                        <div className="flex items-center justify-between p-3.5 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]">
                            <div className="pr-3">
                                <h4 className="text-sm font-semibold dark:text-white">Show NEPALPAY QR Top-Up</h4>
                                <p className="text-xs text-muted-foreground">
                                    Allow this organization, branch, or reseller to generate NEPALPAY QR in the navbar for instant wallet top-up.
                                </p>
                            </div>
                            <Switch
                                checked={controlsForm.showNepalPayQr}
                                onCheckedChange={(checked) => setControlsForm((prev) => ({ ...prev, showNepalPayQr: checked }))}
                                className="data-[state=checked]:bg-red-600"
                            />
                        </div>
                        <div className="flex items-center justify-between p-3.5 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]">
                            <div className="pr-3">
                                <h4 className="text-sm font-semibold dark:text-white">Enable Branch SMS</h4>
                                <p className="text-xs text-muted-foreground">
                                    Allow automated &amp; manual SMS for this organization/branch. Disable to block all SMS for this branch.
                                </p>
                                {controlsBranch && (
                                    <button
                                        type="button"
                                        className="mt-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
                                        onClick={() => {
                                            const b = controlsBranch
                                            setControlsBranch(null)
                                            openSmsSettingsModal(b)
                                        }}
                                    >
                                        Configure SMS Gateway (ISP vs Own) &amp; Event Templates →
                                    </button>
                                )}
                            </div>
                            <Switch
                                checked={controlsForm.smsEnabled}
                                onCheckedChange={(checked) => setControlsForm((prev) => ({ ...prev, smsEnabled: checked }))}
                                className="data-[state=checked]:bg-sky-600"
                            />
                        </div>
                    </div>
                    <DialogFooter className="gap-2">
                        <Button variant="outline" disabled={savingControls} onClick={() => setControlsBranch(null)}>
                            Cancel
                        </Button>
                        <Button
                            disabled={savingControls}
                            onClick={async () => {
                                if (!controlsBranch) return
                                try {
                                    setSavingControls(true)
                                    await apiRequest(`/branch/${controlsBranch.id}`, {
                                        method: "PUT",
                                        body: JSON.stringify(controlsForm),
                                    })
                                    toast.success(`Controls updated for ${controlsBranch.name}`)
                                    setControlsBranch(null)
                                    fetchBranches()
                                } catch (err: any) {
                                    toast.error(err?.message || "Failed to update branch controls")
                                } finally {
                                    setSavingControls(false)
                                }
                            }}
                        >
                            {savingControls ? "Saving..." : "Save Controls"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Branch SMS Gateway & Event Templates Dialog */}
            <Dialog open={Boolean(smsBranch)} onOpenChange={(open) => { if (!open && !smsSaving) setSmsBranch(null) }}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <MessageSquare className="h-4 w-4 text-sky-600" />
                            Branch SMS Settings — {smsBranch?.name}
                        </DialogTitle>
                        <DialogDescription>
                            Configure SMS access, gateway credentials (ISP vs Own Gateway), and custom SMS event templates for {smsBranch?.name} ({smsBranch?.code}).
                        </DialogDescription>
                    </DialogHeader>

                    {smsLoading ? (
                        <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
                            <Loader2 className="h-5 w-5 animate-spin mr-2" />
                            Loading branch SMS configuration...
                        </div>
                    ) : (
                        <div className="space-y-4 py-2">
                            <div className="flex items-center justify-between p-3.5 border rounded-lg dark:border-[#334155] dark:bg-[#1e293b]">
                                <div className="pr-3">
                                    <h4 className="text-sm font-semibold dark:text-white">Allow SMS for This Branch / Organization</h4>
                                    <p className="text-xs text-muted-foreground">
                                        When disabled, no automated event SMS or manual/campaign SMS will be sent to subscribers of this branch. Branch users can never send SMS to other organizations/branches.
                                    </p>
                                </div>
                                <Switch
                                    checked={smsForm.smsEnabled}
                                    onCheckedChange={(checked) => setSmsForm((prev) => ({ ...prev, smsEnabled: checked }))}
                                    className="data-[state=checked]:bg-sky-600"
                                />
                            </div>

                            {smsForm.smsEnabled && (
                                <>
                                    <div className="p-3.5 border rounded-lg space-y-3 dark:border-[#334155] dark:bg-[#1e293b]">
                                        <div className="space-y-1">
                                            <Label className="text-sm font-semibold dark:text-white">SMS Gateway Source</Label>
                                            <Select
                                                value={smsForm.smsUseParentProvider ? "isp" : "own"}
                                                onValueChange={(val) => setSmsForm((prev) => ({ ...prev, smsUseParentProvider: val === "isp" }))}
                                            >
                                                <SelectTrigger className="dark:bg-[#0f172a] dark:border-[#334155]">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="isp">Use ISP / Parent Organization SMS Gateway</SelectItem>
                                                    <SelectItem value="own">Use Own SMS Gateway (Branch API Key &amp; Sender ID)</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        {!smsForm.smsUseParentProvider && (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t dark:border-[#334155]">
                                                <div className="space-y-1.5">
                                                    <Label className="text-xs">SMS Gateway Provider *</Label>
                                                    <Select
                                                        value={smsForm.smsProviderCode || "AAKASHSMS"}
                                                        onValueChange={(val) => setSmsForm((prev) => ({ ...prev, smsProviderCode: val }))}
                                                    >
                                                        <SelectTrigger className="dark:bg-[#0f172a] dark:border-[#334155]">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="KASHTRIX_SMS_GATEWAY">Kashtrix SMS Gateway</SelectItem>
                                                            <SelectItem value="AAKASHSMS">Aakash SMS</SelectItem>
                                                            <SelectItem value="SPARROWSMS">Sparrow SMS</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="space-y-1.5">
                                                    <Label className="text-xs">Sender ID / Identity</Label>
                                                    <Input
                                                        value={smsForm.smsSenderId}
                                                        onChange={(e) => setSmsForm((prev) => ({ ...prev, smsSenderId: e.target.value }))}
                                                        placeholder={smsForm.smsProviderCode === "SPARROWSMS" ? "e.g. InfoSMS" : "Optional sender ID"}
                                                        className="dark:bg-[#0f172a] dark:border-[#334155]"
                                                    />
                                                </div>
                                                <div className="space-y-1.5 sm:col-span-2">
                                                    <div className="flex items-center justify-between">
                                                        <Label className="text-xs">API Key / Auth Token *</Label>
                                                        {smsForm.smsApiKeyConfigured && (
                                                            <Badge variant="outline" className="text-[10px] border-emerald-500 text-emerald-600">
                                                                Token Saved (leave blank to keep existing)
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <Input
                                                        type="password"
                                                        value={smsForm.smsApiKey}
                                                        onChange={(e) => setSmsForm((prev) => ({ ...prev, smsApiKey: e.target.value }))}
                                                        placeholder={smsForm.smsApiKeyConfigured ? "•••••••••••••••• (enter new token to replace)" : "Enter Aakash / Sparrow SMS auth token"}
                                                        className="dark:bg-[#0f172a] dark:border-[#334155]"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div className="p-3.5 border rounded-lg space-y-3 dark:border-[#334155] dark:bg-[#1e293b]">
                                        <div className="flex items-center justify-between">
                                            <div className="pr-3">
                                                <h4 className="text-sm font-semibold dark:text-white">Custom Branch SMS Events &amp; Message Formats</h4>
                                                <p className="text-xs text-muted-foreground">
                                                    Override which SMS events are enabled and customize the exact SMS text for this branch. Placeholders:{" "}
                                                    <code>{"{customerName}"}</code>, <code>{"{customerUniqueId}"}</code>, <code>{"{username}"}</code>,{" "}
                                                    <code>{"{packageName}"}</code>, <code>{"{amount}"}</code>, <code>{"{expiryDate}"}</code>.
                                                </p>
                                            </div>
                                            <Switch
                                                checked={smsForm.smsUseCustomTemplates}
                                                onCheckedChange={(checked) => setSmsForm((prev) => ({ ...prev, smsUseCustomTemplates: checked }))}
                                                className="data-[state=checked]:bg-indigo-600"
                                            />
                                        </div>

                                        {smsForm.smsUseCustomTemplates && (
                                            <div className="space-y-3 pt-2 border-t dark:border-[#334155] max-h-72 overflow-y-auto pr-1">
                                                {Object.entries(smsForm.smsEvents || {}).map(([eventKey, evt]) => (
                                                    <div key={eventKey} className="p-2.5 rounded-md border bg-background/60 dark:bg-[#0f172a] dark:border-[#334155] space-y-2">
                                                        <div className="flex items-center justify-between">
                                                            <div>
                                                                <span className="text-xs font-semibold">{evt.label || eventKey}</span>
                                                                <span className="ml-2 font-mono text-[10px] text-muted-foreground">({eventKey})</span>
                                                            </div>
                                                            <Switch
                                                                checked={evt.enabled !== false}
                                                                onCheckedChange={(checked) =>
                                                                    setSmsForm((prev) => ({
                                                                        ...prev,
                                                                        smsEvents: {
                                                                            ...prev.smsEvents,
                                                                            [eventKey]: { ...evt, enabled: checked },
                                                                        },
                                                                    }))
                                                                }
                                                            />
                                                        </div>
                                                        {evt.enabled !== false && (
                                                            <Textarea
                                                                rows={2}
                                                                value={evt.template || ""}
                                                                onChange={(e) =>
                                                                    setSmsForm((prev) => ({
                                                                        ...prev,
                                                                        smsEvents: {
                                                                            ...prev.smsEvents,
                                                                            [eventKey]: { ...evt, template: e.target.value },
                                                                        },
                                                                    }))
                                                                }
                                                                className="text-xs dark:bg-[#1e293b] dark:border-[#334155]"
                                                            />
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    )}

                    <DialogFooter className="gap-2">
                        <Button variant="outline" disabled={smsSaving} onClick={() => setSmsBranch(null)}>
                            Cancel
                        </Button>
                        <Button onClick={handleSaveSmsSettings} disabled={smsSaving || smsLoading}>
                            {smsSaving ? "Saving..." : "Save SMS Settings"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    )
}
