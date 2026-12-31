"use client"

import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { CardContainer } from "@/components/ui/card-container"
import { CustomerStyleChartsRow, CustomerStyleKpiCard } from "@/components/ui/customer-style-kit"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { 
    Package, 
    Search, 
    Filter, 
    ArrowRightLeft, 
    History,
    MoreVertical,
    CheckCircle2,
    AlertCircle,
    User,
    Building2,
    HardDrive,
    Users,
    Pencil,
    Trash2,
    Loader2,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Layers,
    UserCheck,
    RefreshCw,
    RotateCcw,
    ShieldCheck,
    Eye
} from "lucide-react"
import { apiRequest } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import { toast } from "@/hooks/use-toast"
import { Checkbox } from "@/components/ui/checkbox"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { AssignDeviceDialog } from "@/components/inventory/assign-device-dialog"
import { ItemBatchesDialog } from "@/components/inventory/item-batches-dialog"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

type InventoryGroup = {
    key: string
    primary: any
    records: any[]
    rootSerial: string
    totalQty: number
    availableQty: number
    usedQty: number
    lastUpdated: string
}

const formatEponMacAddress = (value: string) => {
    const hex = value.replace(/[^a-fA-F0-9]/g, "").slice(0, 12).toLowerCase()
    return hex.match(/.{1,4}/g)?.join(".") || ""
}

const serializedTypes = new Set(["ONT", "OLT", "ROUTE", "SWITCH"])

const getRootSerial = (serial?: string | null) => {
    if (!serial) return ""
    return serial.split("-part-")[0]
}

const getInventoryGroupKey = (item: any) => {
    const rootSerial = getRootSerial(item.serialNumber)
    if (rootSerial) return `${item.type || ""}:${item.name || ""}:${rootSerial}`
    return `${item.type || ""}:${item.name || ""}:${item.model || ""}:${item.macAddress || ""}:item-${item.id}`
}

const getItemLocationLabel = (item: any) => {
    if (item.customer) return item.customer.customerUniqueId || "Customer"
    if (item.user) return `${item.user.name} (Staff)`
    if (item.branch) return item.branch.name
    return "Head Office"
}

export function InventoryOverview() {
    const router = useRouter()
    const { user, hasPermission } = useAuth()
    const currentRoleLower = String(typeof user?.role === "string" ? user.role : (user?.role as any)?.name || "").toLowerCase()
    const isAdminUser = Boolean((user as any)?.isPlatformSuperAdmin) || ["administrator", "admin", "isp_admin", "super_admin", "super admin", "global admin", "global_admin"].includes(currentRoleLower)
    const isGlobalSupportUser = !(user as any)?.branchId && (currentRoleLower.startsWith("global") || currentRoleLower.includes("support"))
    const canReturnToStock = isAdminUser || isGlobalSupportUser || hasPermission("inventory_return_to_stock")
    const [inventoryTab, setInventoryTab] = useState<string>("stock")
    const [items, setItems] = useState<any[]>([])
    const [branches, setBranches] = useState<any[]>([])
    const [vendors, setVendors] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [searchTerm, setSearchTerm] = useState("")
    const [statusFilter, setStatusFilter] = useState("all")
    const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
    const [assignItem, setAssignItem] = useState<any>(null)

    const [users, setUsers] = useState<any[]>([])
    const [customers, setCustomers] = useState<any[]>([])
    const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>("ALL")
    const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>("ALL")
    const [currentPage, setCurrentPage] = useState<number>(1)
    const [pageSize, setPageSize] = useState<number>(25)

    // Bulk Assignment state
    const [bulkAssignOpen, setBulkAssignOpen] = useState<boolean>(false)
    const [bulkAssignTarget, setBulkAssignTarget] = useState<"BRANCH" | "USER" | "CUSTOMER">("BRANCH")
    const [bulkAssignTargetId, setBulkAssignTargetId] = useState<string>("")
    const [bulkAssignCustomerSearch, setBulkAssignCustomerSearch] = useState<string>("")
    const [bulkAssignNote, setBulkAssignNote] = useState<string>("")
    const [isSubmittingBulkAssign, setIsSubmittingBulkAssign] = useState<boolean>(false)
    const [searchingCustomers, setSearchingCustomers] = useState<boolean>(false)

    // New dialog and history state
    const [bulkTransferOpen, setBulkTransferOpen] = useState(false)
    const [transferBranchId, setTransferBranchId] = useState("")

    const [returnDialogOpen, setReturnDialogOpen] = useState(false)
    const [returnItemObj, setReturnItemObj] = useState<any>(null)

    const [faultyDialogOpen, setFaultyDialogOpen] = useState(false)
    const [faultyItemObj, setFaultyItemObj] = useState<any>(null)

    const [historyOpen, setHistoryOpen] = useState(false)
    const [historyItemObj, setHistoryItemObj] = useState<any>(null)
    const [historyLogs, setHistoryLogs] = useState<any[]>([])
    const [loadingLogs, setLoadingLogs] = useState(false)
    const [detailsGroup, setDetailsGroup] = useState<InventoryGroup | null>(null)
    const [batchModalItem, setBatchModalItem] = useState<any>(null)
    const [editingItem, setEditingItem] = useState<any>(null)
    const [editForm, setEditForm] = useState({
        type: "ONT",
        name: "",
        model: "",
        serialNumber: "",
        ponSerialNumber: "",
        ponVendorIdIncluded: true,
        macAddress: "",
        branchId: "none",
        qty: "1",
        unit: "",
        unitSymbol: "",
        condition: "Good",
        vendorId: "none"
    })
    const [savingEdit, setSavingEdit] = useState(false)
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
    const [deleteItemObj, setDeleteItemObj] = useState<any>(null)
    const [syncingAccounting, setSyncingAccounting] = useState(false)
    const [revalidatingAccounting, setRevalidatingAccounting] = useState(false)

    const handleSyncFromAccounting = async () => {
        try {
            setSyncingAccounting(true)
            const res = await apiRequest<any>("/inventory/sync-accounting", { method: "POST" })
            toast({
                title: "Accounting Sync Complete",
                description: `Synced ${res?.syncedCount ?? 0} items (${res?.createdCount ?? 0} added, ${res?.updatedCount ?? 0} updated).`
            })
            await fetchInventory()
        } catch (err: any) {
            toast({
                title: "Sync Failed",
                description: err?.message || "Failed to sync items from accounting system.",
                variant: "destructive"
            })
        } finally {
            setSyncingAccounting(false)
        }
    }

    const handleRevalidateAccounting = async () => {
        try {
            setRevalidatingAccounting(true)
            const res = await apiRequest<any>("/inventory/revalidate-accounting", { method: "POST" })
            toast({
                title: "Revalidation Complete",
                description: `Checked ${res?.revalidatedCount ?? 0} items. ${res?.usedCount ?? 0} marked as used in accounting.`
            })
            await fetchInventory()
        } catch (err: any) {
            toast({
                title: "Revalidation Failed",
                description: err?.message || "Failed to revalidate accounting items.",
                variant: "destructive"
            })
        } finally {
            setRevalidatingAccounting(false)
        }
    }
    const [branchBreakdownModal, setBranchBreakdownModal] = useState<any>(null)
    const [breakdownTypeSearch, setBreakdownTypeSearch] = useState("")
    const [serverPagination, setServerPagination] = useState<{ total: number; page: number; limit: number; totalPages: number } | null>(null)
    const [serverStats, setServerStats] = useState<{ total: number; inStock: number; installed: number; faulty: number; customerAssigned: number; userAssigned: number; unassigned: number } | null>(null)
    const [serverBreakdown, setServerBreakdown] = useState<any[] | null>(null)
    const [serverItemGroups, setServerItemGroups] = useState<Array<{ name: string; count: number }>>([])

    // All Batch Items tab state
    const [allBatches, setAllBatches] = useState<any[]>([])
    const [loadingAllBatches, setLoadingAllBatches] = useState(false)
    const [batchSearch, setBatchSearch] = useState("")
    const [batchStatusFilter, setBatchStatusFilter] = useState("ALL")
    const [batchPage, setBatchPage] = useState(1)
    const [batchLimit, setBatchLimit] = useState(25)
    const [batchPagination, setBatchPagination] = useState<{ page: number; limit: number; total: number; totalPages: number }>({
        page: 1,
        limit: 25,
        total: 0,
        totalPages: 1,
    })
    const [allBatchesStats, setAllBatchesStats] = useState<{ total: number; available: number; used: number; missingPon: number } | null>(null)
    const [assigningBatchRow, setAssigningBatchRow] = useState<any>(null)
    const [assignBatchBranchId, setAssignBatchBranchId] = useState("none")
    const [assignBatchUserId, setAssignBatchUserId] = useState("none")
    const [reassignBatchReceivedByUserId, setReassignBatchReceivedByUserId] = useState("")
    const [reassignBatchNote, setReassignBatchNote] = useState("")
    const [savingBatchAssign, setSavingBatchAssign] = useState(false)

    const [returningBatchRow, setReturningBatchRow] = useState<any>(null)
    const [returnBatchReceivedByUserId, setReturnBatchReceivedByUserId] = useState("")
    const [returnBatchMode, setReturnBatchMode] = useState<"USER_CUSTODY" | "BRANCH_STOCK" | "HEAD_OFFICE">("USER_CUSTODY")
    const [returnBatchTargetBranchId, setReturnBatchTargetBranchId] = useState("none")
    const [returnBatchNote, setReturnBatchNote] = useState("")
    const [savingBatchReturn, setSavingBatchReturn] = useState(false)

    const fetchAllBatches = async (opts?: { page?: number; limit?: number; search?: string; status?: string }) => {
        setLoadingAllBatches(true)
        try {
            const p = opts?.page ?? batchPage
            const l = opts?.limit ?? batchLimit
            const q = opts?.search ?? batchSearch
            const st = opts?.status ?? batchStatusFilter
            const params = new URLSearchParams({ page: String(p), limit: String(l) })
            if (q && q.trim()) params.set("search", q.trim())
            if (st && st !== "ALL") params.set("status", st)
            const res: any = await apiRequest(`/inventory/batches?${params.toString()}`)
            setAllBatches(Array.isArray(res?.data) ? res.data : [])
            if (res?.pagination) setBatchPagination(res.pagination)
            if (res?.stats) setAllBatchesStats(res.stats)
        } catch (error: any) {
            toast({ title: "Error", description: error?.message || "Failed to fetch batch items", variant: "destructive" })
        } finally {
            setLoadingAllBatches(false)
        }
    }

    const handleSaveBatchRowAssign = async () => {
        if (!assigningBatchRow) return
        const isCustomerReassign = Boolean(assigningBatchRow.customerId || assigningBatchRow.status === "ASSIGNED_TO_CUSTOMER")
        if (isCustomerReassign && !reassignBatchReceivedByUserId) {
            toast({ title: "Required", description: "Please select the staff user who physically received this device from the customer.", variant: "destructive" })
            return
        }
        setSavingBatchAssign(true)
        try {
            await apiRequest(`/inventory/batches/${assigningBatchRow.id}/assign`, {
                method: "PUT",
                body: JSON.stringify({
                    branchId: assignBatchBranchId === "none" ? null : Number(assignBatchBranchId),
                    userId: assignBatchUserId === "none" ? null : Number(assignBatchUserId),
                    ...(isCustomerReassign ? { reassign: true, receivedByUserId: Number(reassignBatchReceivedByUserId) } : {}),
                    ...(reassignBatchNote.trim() ? { note: reassignBatchNote.trim() } : {}),
                }),
            })
            toast({ title: "Success", description: `Batch #${assigningBatchRow.accountingBatchId} ${isCustomerReassign ? "reassigned" : "assignment updated"}` })
            setAssigningBatchRow(null)
            setReassignBatchReceivedByUserId("")
            setReassignBatchNote("")
            await fetchAllBatches()
            await fetchInventory()
        } catch (err: any) {
            toast({ title: "Error", description: err?.message || "Failed to assign batch", variant: "destructive" })
        } finally {
            setSavingBatchAssign(false)
        }
    }

    const handleSaveBatchRowReturn = async () => {
        if (!returningBatchRow) return
        if (!returnBatchReceivedByUserId) {
            toast({ title: "Required", description: "Please select the staff user who physically received this device.", variant: "destructive" })
            return
        }
        setSavingBatchReturn(true)
        try {
            const res: any = await apiRequest(`/inventory/batches/${returningBatchRow.id}/return`, {
                method: "POST",
                body: JSON.stringify({
                    receivedByUserId: Number(returnBatchReceivedByUserId),
                    returnMode: returnBatchMode,
                    targetBranchId: returnBatchMode === "BRANCH_STOCK" && returnBatchTargetBranchId !== "none" ? Number(returnBatchTargetBranchId) : null,
                    note: returnBatchNote.trim() || undefined,
                }),
            })
            toast({ title: "Returned", description: res?.message || `Batch #${returningBatchRow.accountingBatchId} returned successfully` })
            setReturningBatchRow(null)
            setReturnBatchReceivedByUserId("")
            setReturnBatchNote("")
            await fetchAllBatches()
            await fetchInventory()
        } catch (err: any) {
            toast({ title: "Error", description: err?.message || "Failed to return batch", variant: "destructive" })
        } finally {
            setSavingBatchReturn(false)
        }
    }

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchAllBatches()
        }, batchSearch ? 250 : 0)
        return () => clearTimeout(timer)
    }, [batchPage, batchLimit, batchSearch, batchStatusFilter])

    const fetchInventory = async (opts?: { page?: number; limit?: number; search?: string; type?: string; itemGroup?: string; status?: string }) => {
        setLoading(true)
        try {
            const p = opts?.page ?? currentPage
            const l = opts?.limit ?? pageSize
            const q = opts?.search ?? searchTerm
            const t = opts?.type ?? selectedTypeFilter
            const g = opts?.itemGroup ?? selectedGroupFilter
            const sf = opts?.status ?? statusFilter
            const params = new URLSearchParams({
                page: String(p),
                limit: String(l),
            })
            if (q && q.trim()) params.set("search", q.trim())
            if (t && t !== "ALL") params.set("type", t)
            if (g && g !== "ALL") params.set("itemGroup", g)
            if (sf && sf !== "all") params.set("statusFilter", sf)

            const res: any = await apiRequest(`/inventory?${params.toString()}`)
            if (Array.isArray(res)) {
                setItems(res)
                setServerPagination(null)
                setServerStats(null)
                setServerBreakdown(null)
                setServerItemGroups([])
            } else {
                setItems(Array.isArray(res?.items) ? res.items : [])
                setServerPagination(res?.pagination || null)
                setServerStats(res?.stats || null)
                setServerBreakdown(Array.isArray(res?.breakdown) ? res.breakdown : null)
                setServerItemGroups(Array.isArray(res?.itemGroups) ? res.itemGroups : [])
            }
        } catch (error: any) {
            toast({ title: "Error", description: "Failed to fetch inventory", variant: "destructive" })
        } finally {
            setLoading(false)
        }
    }

    const searchCustomers = async (query: string) => {
        setSearchingCustomers(true)
        try {
            const data = await apiRequest(`/customers?search=${encodeURIComponent(query)}&limit=30`)
            const list = Array.isArray(data) ? data : (Array.isArray(data?.customers) ? data.customers : (Array.isArray(data?.data) ? data.data : []))
            setCustomers(list)
        } catch (e) {
            console.error("Customer search error:", e)
        } finally {
            setSearchingCustomers(false)
        }
    }

    useEffect(() => {
        apiRequest("/branches").then(data => setBranches(Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [])).catch(() => {})
        apiRequest("/vendors").then(data => setVendors(Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [])).catch(() => {})
        apiRequest("/users").then(data => {
            const raw = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : []
            setUsers(raw.filter((u: any) => {
                if (u?.customerId !== null && u?.customerId !== undefined) return false
                const r = String(typeof u?.role === "string" ? u.role : u?.role?.name || "").trim().toLowerCase()
                return r !== "customer"
            }))
        }).catch(() => {})
    }, [])

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchInventory()
        }, searchTerm ? 250 : 0)
        return () => clearTimeout(timer)
    }, [currentPage, pageSize, searchTerm, selectedTypeFilter, selectedGroupFilter, statusFilter])

    useEffect(() => {
        if (bulkAssignOpen && bulkAssignTarget === "CUSTOMER" && customers.length === 0) {
            searchCustomers("")
        }
    }, [bulkAssignOpen, bulkAssignTarget])

    const submitBulkAssign = async () => {
        if (selectedIds.size === 0 || !bulkAssignTargetId) {
            toast({ title: "Validation Error", description: "Please select a destination target", variant: "destructive" })
            return
        }
        setIsSubmittingBulkAssign(true)
        try {
            const payload: any = {
                itemIds: Array.from(selectedIds),
                note: bulkAssignNote || `Bulk assignment to ${bulkAssignTarget.toLowerCase()}`
            }
            if (bulkAssignTarget === "BRANCH") {
                payload.toBranchId = Number(bulkAssignTargetId)
                payload.status = "ASSIGNED_TO_BRANCH"
            } else if (bulkAssignTarget === "USER") {
                payload.toUserId = Number(bulkAssignTargetId)
                payload.status = "ASSIGNED_TO_USER"
            } else if (bulkAssignTarget === "CUSTOMER") {
                payload.toCustomerId = Number(bulkAssignTargetId)
                payload.status = "ASSIGNED_TO_CUSTOMER"
            }

            await apiRequest("/inventory/bulk-transfer", {
                method: "POST",
                body: JSON.stringify(payload)
            })

            toast({ title: "Success", description: `Successfully assigned ${selectedIds.size} devices to ${bulkAssignTarget.toLowerCase()}!` })
            setSelectedIds(new Set())
            setBulkAssignOpen(false)
            fetchInventory()
        } catch (err: any) {
            toast({ title: "Error", description: err.message || "Failed to bulk assign devices", variant: "destructive" })
        } finally {
            setIsSubmittingBulkAssign(false)
        }
    }

    const toggleSelection = (id: number) => {
        const newSet = new Set(selectedIds)
        if (newSet.has(id)) newSet.delete(id)
        else newSet.add(id)
        setSelectedIds(newSet)
    }

    const toggleSelectAll = () => {
        if (selectedIds.size === selectableGroupedItems.length) {
            setSelectedIds(new Set())
        } else {
            setSelectedIds(new Set(selectableGroupedItems.map(group => group.primary.id)))
        }
    }

    const fetchItemLogs = async (itemId: number) => {
        setLoadingLogs(true)
        try {
            const data = await apiRequest(`/inventory/${itemId}/logs`)
            setHistoryLogs(Array.isArray(data) ? data : [])
        } catch (error) {
            toast({ title: "Error", description: "Failed to fetch item history logs", variant: "destructive" })
        } finally {
            setLoadingLogs(false)
        }
    }

    const openEditDialog = (item: any) => {
        setEditingItem(item)
        setEditForm({
            type: item.type || "ONT",
            name: item.name || "",
            model: item.model || "",
            serialNumber: item.serialNumber || "",
            ponSerialNumber: item.ponSerialNumber || "",
            ponVendorIdIncluded: item.ponVendorIdIncluded !== false,
            macAddress: item.macAddress || "",
            branchId: item.branchId ? String(item.branchId) : "none",
            qty: String(item.qty || 1),
            unit: item.unit || "",
            unitSymbol: item.unitSymbol || "",
            condition: item.condition || "Good",
            vendorId: item.vendorId ? String(item.vendorId) : "none"
        })
    }

    const updateEditForm = (field: string, value: string | boolean) => {
        setEditForm(prev => ({
            ...prev,
            [field]: field === "macAddress" ? formatEponMacAddress(String(value)) : value
        }))
    }

    const submitEdit = async () => {
        if (!editingItem) return
        const isSerialized = serializedTypes.has(editForm.type)
        setSavingEdit(true)
        try {
            await apiRequest(`/inventory/${editingItem.id}`, {
                method: "PUT",
                body: JSON.stringify({
                    ...editForm,
                    branchId: editForm.branchId === "none" ? null : editForm.branchId,
                    qty: isSerialized ? 1 : parseInt(editForm.qty) || 1,
                    vendorId: editForm.vendorId === "none" ? null : editForm.vendorId
                })
            })
            toast({ title: "Success", description: "Inventory item updated successfully" })
            setEditingItem(null)
            fetchInventory()
        } catch (err: any) {
            toast({ title: "Error", description: err.message || "Failed to update inventory item", variant: "destructive" })
        } finally {
            setSavingEdit(false)
        }
    }

    const confirmDeleteItem = (item: any) => {
        setDeleteItemObj(item)
        setDeleteDialogOpen(true)
    }

    const deleteInventoryItem = async () => {
        if (!deleteItemObj) return
        try {
            await apiRequest(`/inventory/${deleteItemObj.id}`, { method: "DELETE" })
            toast({ title: "Success", description: "Inventory item deleted successfully" })
            setSelectedIds(prev => {
                const next = new Set(prev)
                next.delete(deleteItemObj.id)
                return next
            })
            setDeleteItemObj(null)
            fetchInventory()
        } catch (err: any) {
            toast({ title: "Error", description: err.message || "Failed to delete inventory item", variant: "destructive" })
        }
    }

    const handleBulkTransferClick = () => {
        if (selectedIds.size === 0) return
        setTransferBranchId("")
        setBulkTransferOpen(true)
    }

    const submitBulkTransfer = async () => {
        if (selectedIds.size === 0 || !transferBranchId) return
        const branchId = parseInt(transferBranchId)

        try {
            await apiRequest("/inventory/bulk-transfer", {
                method: "POST",
                body: JSON.stringify({
                    itemIds: Array.from(selectedIds),
                    toBranchId: branchId,
                    status: "ASSIGNED_TO_BRANCH",
                    note: "Bulk Transfer to Branch " + branchId
                })
            })
            toast({ title: "Success", description: "Items transferred successfully!" })
            setSelectedIds(new Set())
            setBulkTransferOpen(false)
            fetchInventory()
        } catch (err: any) {
            toast({ title: "Error", description: err.message, variant: "destructive" })
        }
    }

    const groupedItems = React.useMemo<InventoryGroup[]>(() => {
        const groups = new Map<string, any[]>()

        items.forEach(item => {
            const key = getInventoryGroupKey(item)
            if (!groups.has(key)) groups.set(key, [])
            groups.get(key)!.push(item)
        })

        return Array.from(groups.entries()).map(([key, records]) => {
            const sortedRecords = [...records].sort((a, b) => {
                const aIsRoot = a.serialNumber && !String(a.serialNumber).includes("-part-")
                const bIsRoot = b.serialNumber && !String(b.serialNumber).includes("-part-")
                if (aIsRoot && !bIsRoot) return -1
                if (!aIsRoot && bIsRoot) return 1
                return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
            })
            const primary = sortedRecords.find(record => record.status === "IN_STOCK" && Number(record.availableQty || 0) > 0) || sortedRecords[0]
            const lastUpdated = sortedRecords.reduce((latest, record) => {
                return new Date(record.updatedAt).getTime() > new Date(latest).getTime() ? record.updatedAt : latest
            }, sortedRecords[0]?.updatedAt)

            const hasBatchTracked = Number(primary?.batchCount || 0) > 0 && Number(primary?.batchTotalQty || 0) > 0
            const totalQty = hasBatchTracked
                ? Number(primary.batchTotalQty)
                : sortedRecords.reduce((sum, record) => sum + Number(record.qty || 1), 0)
            const availableQty = hasBatchTracked
                ? Number(primary.batchRemainingQty ?? 0)
                : sortedRecords
                    .filter(record => record.status === "IN_STOCK" || record.status === "ASSIGNED_TO_BRANCH")
                    .reduce((sum, record) => sum + Number(record.availableQty || 0), 0)
            const usedQty = hasBatchTracked
                ? Number(primary.batchUsedQty ?? Math.max(0, totalQty - availableQty))
                : Math.max(0, totalQty - availableQty)

            return {
                key,
                primary,
                records: sortedRecords,
                rootSerial: getRootSerial(primary.serialNumber),
                totalQty,
                availableQty,
                usedQty,
                lastUpdated
            }
        }).sort((a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime())
    }, [items])

    type BranchQuantity = {
        branchId: number | null
        branchName: string
        total: number
        inStock: number
        branch: number
        customer: number
        technician: number
        faulty: number
    }

    type TypeBreakdown = {
        type: string
        total: number
        inStock: number
        branch: number
        customer: number
        technician: number
        faulty: number
        branchBreakdown: BranchQuantity[]
    }

    const typeBreakdowns = React.useMemo<TypeBreakdown[]>(() => {
        if (serverBreakdown && serverBreakdown.length > 0) {
            return serverBreakdown
        }
        const map = new Map<string, {
            type: string
            total: number
            inStock: number
            branch: number
            customer: number
            technician: number
            faulty: number
            branchMap: Map<string, BranchQuantity>
        }>()

        items.forEach(item => {
            const type = (item.type || "OTHER").toUpperCase().trim()
            if (!map.has(type)) {
                map.set(type, {
                    type,
                    total: 0,
                    inStock: 0,
                    branch: 0,
                    customer: 0,
                    technician: 0,
                    faulty: 0,
                    branchMap: new Map()
                })
            }
            const b = map.get(type)!
            const qty = Number(item.qty || 1)
            b.total += qty

            // Branch info for this item
            const bId = item.branchId || (item.branch?.id ? item.branch.id : null)
            const bName = item.branch?.name || (bId ? branches.find((br: any) => br.id === bId)?.name : null) || "Main Office / HQ"
            const bKey = String(bId || bName)

            if (!b.branchMap.has(bKey)) {
                b.branchMap.set(bKey, {
                    branchId: bId,
                    branchName: bName,
                    total: 0,
                    inStock: 0,
                    branch: 0,
                    customer: 0,
                    technician: 0,
                    faulty: 0
                })
            }
            const branchEntry = b.branchMap.get(bKey)!
            branchEntry.total += qty

            const userRoleName = String(item.user?.role?.name || item.user?.role || "").toLowerCase()
            const isBranchAdmin = userRoleName.includes("branch admin") || userRoleName.includes("branch_admin")

            if (item.status === "IN_STOCK") {
                b.inStock += qty
                branchEntry.inStock += qty
            } else if (item.status === "ASSIGNED_TO_BRANCH" || (item.status === "ASSIGNED_TO_USER" && isBranchAdmin)) {
                b.branch += qty
                branchEntry.branch += qty
            } else if (item.status === "ASSIGNED_TO_CUSTOMER" || item.status === "INSTALLED_AT_CUSTOMER" || item.customerId) {
                b.customer += qty
                branchEntry.customer += qty
            } else if (item.status === "ASSIGNED_TO_USER" || item.status === "ASSIGNED_TO_ROLE" || item.userId) {
                b.technician += qty
                branchEntry.technician += qty
            } else if (item.status === "FAULTY") {
                b.faulty += qty
                branchEntry.faulty += qty
            } else {
                b.inStock += qty
                branchEntry.inStock += qty
            }
        })

        return Array.from(map.values()).map(tb => ({
            type: tb.type,
            total: tb.total,
            inStock: tb.inStock,
            branch: tb.branch,
            customer: tb.customer,
            technician: tb.technician,
            faulty: tb.faulty,
            branchBreakdown: Array.from(tb.branchMap.values()).sort((x, y) => y.total - x.total)
        })).sort((a, b) => b.total - a.total)
    }, [items, branches, serverBreakdown])

    const filteredGroupedItems = groupedItems.filter(group => {
        const search = searchTerm.trim().toLowerCase()
        const matchesSearch = Boolean(serverPagination) || !search || group.records.some(item =>
            item.name?.toLowerCase().includes(search) ||
            item.itemCode?.toLowerCase().includes(search) ||
            item.serialNumber?.toLowerCase().includes(search) ||
            item.macAddress?.toLowerCase().includes(search) ||
            item.customer?.customerUniqueId?.toLowerCase().includes(search) ||
            item.user?.name?.toLowerCase().includes(search) ||
            item.branch?.name?.toLowerCase().includes(search)
        )
        const matchesType = selectedTypeFilter === "ALL" || group.records.some(item => (item.type || "").toUpperCase().trim() === selectedTypeFilter)
        const matchesStatus = statusFilter === "all" || group.records.some(item => {
            if (statusFilter === "customer_assigned") return Boolean(item.customerId) || ["ASSIGNED_TO_CUSTOMER", "INSTALLED_AT_CUSTOMER"].includes(item.status)
            if (statusFilter === "user_assigned") return Boolean(item.userId) || item.status === "ASSIGNED_TO_USER"
            if (statusFilter === "unassigned") return !item.customerId && !item.userId && !item.assignedRoleId && ["IN_STOCK", "RETURNED", "REFURBISHED"].includes(item.status)
            return item.status === statusFilter
        })
        return matchesSearch && matchesStatus && matchesType
    })

    const totalPages = serverPagination ? serverPagination.totalPages : Math.max(1, Math.ceil(filteredGroupedItems.length / pageSize))
    const paginatedGroupedItems = React.useMemo(() => {
        if (serverPagination) return filteredGroupedItems
        const start = (currentPage - 1) * pageSize
        return filteredGroupedItems.slice(start, start + pageSize)
    }, [filteredGroupedItems, currentPage, pageSize, serverPagination])

    const selectableGroupedItems = filteredGroupedItems.filter(group => group.primary)

    const getGroupedStatusSummary = (group: InventoryGroup) => {
        const statuses = group.records.reduce((acc: Record<string, number>, record) => {
            acc[record.status] = (acc[record.status] || 0) + 1
            return acc
        }, {})
        return Object.entries(statuses)
    }

    const totalGroupedStock = serverStats ? serverStats.total : groupedItems.length
    const availableGroupedStock = serverStats ? serverStats.inStock : groupedItems.filter(group => group.records.some(item => item.status === 'IN_STOCK')).length
    const installedGroupedStock = serverStats ? serverStats.installed : groupedItems.filter(group => group.records.some(item => item.status === 'INSTALLED_AT_CUSTOMER' || item.status === 'ASSIGNED_TO_CUSTOMER')).length
    const faultyGroupedStock = serverStats ? serverStats.faulty : groupedItems.filter(group => group.records.some(item => item.status === 'FAULTY')).length
    const customerAssignedStock = serverStats ? serverStats.customerAssigned : groupedItems.filter(group => group.records.some(item => item.customerId || ['ASSIGNED_TO_CUSTOMER', 'INSTALLED_AT_CUSTOMER'].includes(item.status))).length
    const userAssignedStock = serverStats ? serverStats.userAssigned : groupedItems.filter(group => group.records.some(item => item.userId || item.status === 'ASSIGNED_TO_USER')).length
    const unassignedStock = serverStats ? serverStats.unassigned : groupedItems.filter(group => group.records.some(item => !item.customerId && !item.userId && !item.assignedRoleId && ['IN_STOCK', 'RETURNED'].includes(item.status))).length

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'IN_STOCK': return <Badge variant="success">In Stock</Badge>
            case 'ASSIGNED_TO_BRANCH': return <Badge variant="secondary">Branch Assigned</Badge>
            case 'ASSIGNED_TO_USER': return <Badge variant="warning">Staff Assigned</Badge>
            case 'ASSIGNED_TO_CUSTOMER': return <Badge className="bg-purple-500">Customer Assigned</Badge>
            case 'INSTALLED_AT_CUSTOMER': return <Badge className="bg-purple-500">Installed</Badge>
            case 'FAULTY': return <Badge variant="destructive">Faulty</Badge>
            case 'DAMAGED': return <Badge variant="destructive" className="bg-red-700 text-white">Damaged</Badge>
            case 'REFURBISHED': return <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/30">Refurbished</Badge>
            default: return <Badge variant="secondary">{status}</Badge>
        }
    }

    return (
        <div className="space-y-6">
            {/* Customer-Management Style KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <CustomerStyleKpiCard
                    label="Total Stock"
                    value={totalGroupedStock}
                    sublabel="All grouped inventory"
                    tone="violet"
                    variant="server"
                    sparkline={[Math.max(1, totalGroupedStock - 5), totalGroupedStock, totalGroupedStock]}
                />
                <CustomerStyleKpiCard
                    label="Available Items"
                    value={availableGroupedStock}
                    percent={totalGroupedStock > 0 ? Math.round((availableGroupedStock / totalGroupedStock) * 100) : 0}
                    sublabel="Ready in stock"
                    tone="emerald"
                    variant="check"
                />
                <CustomerStyleKpiCard
                    label="Active Installations"
                    value={installedGroupedStock}
                    percent={totalGroupedStock > 0 ? Math.round((installedGroupedStock / totalGroupedStock) * 100) : 0}
                    sublabel="Deployed to customers"
                    tone="cyan"
                    variant="wifi"
                />
                <CustomerStyleKpiCard
                    label="Faulty / Returned"
                    value={faultyGroupedStock}
                    percent={totalGroupedStock > 0 ? Math.round((faultyGroupedStock / totalGroupedStock) * 100) : 0}
                    sublabel="Needs RMA or repair"
                    tone="rose"
                    variant="alert"
                />
            </div>

            <CustomerStyleChartsRow
                trendTitle="Stock Lifecycle Snapshot"
                trendPoints={[
                    { label: "Total", value: totalGroupedStock },
                    { label: "Available", value: availableGroupedStock },
                    { label: "Installed", value: installedGroupedStock },
                    { label: "Faulty", value: faultyGroupedStock },
                ]}
                donutTitle="Inventory Status Mix"
                donutSlices={[
                    { label: "Available", value: availableGroupedStock, color: "#7c3aed" },
                    { label: "Installed", value: installedGroupedStock, color: "#0891b2" },
                    { label: "Faulty / Returned", value: faultyGroupedStock, color: "#e11d48" },
                ]}
                barTitle="Stock Buckets"
                barItems={[
                    { label: "Total", value: totalGroupedStock, color: "#7c3aed" },
                    { label: "Avail", value: availableGroupedStock, color: "#10b981" },
                    { label: "Inst", value: installedGroupedStock, color: "#0891b2" },
                    { label: "Faulty", value: faultyGroupedStock, color: "#e11d48" },
                ]}
            />

            {/* Tabs for Inventory Management (Stock Items vs Hardware Breakdown) */}
            <Tabs value={inventoryTab} onValueChange={setInventoryTab} className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-3">
                    <TabsList className="bg-muted/70 p-1">
                        <TabsTrigger value="stock" className="gap-2 px-4">
                            <Package className="h-4 w-4" />
                            Stock Items ({filteredGroupedItems.length})
                        </TabsTrigger>
                        <TabsTrigger value="batches" className="gap-2 px-4">
                            <HardDrive className="h-4 w-4" />
                            Batch Items ({allBatchesStats?.total ?? allBatches.length})
                        </TabsTrigger>
                        <TabsTrigger value="breakdown" className="gap-2 px-4">
                            <Layers className="h-4 w-4" />
                            Hardware Breakdown ({typeBreakdowns.length})
                        </TabsTrigger>
                    </TabsList>

                    {(selectedTypeFilter !== "ALL" || selectedGroupFilter !== "ALL") && (
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">Filter active:</span>
                            <Badge variant="outline" className="text-xs px-2.5 py-0.5 border-primary text-primary font-semibold">
                                {selectedGroupFilter !== "ALL" ? selectedGroupFilter : selectedTypeFilter}
                            </Badge>
                            <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => { setSelectedTypeFilter("ALL"); setSelectedGroupFilter("ALL"); setCurrentPage(1); }}
                                className="text-xs h-7 px-2"
                            >
                                Reset Filter
                            </Button>
                        </div>
                    )}
                </div>

                {/* TAB 1: Stock Items */}
                <TabsContent value="stock" className="m-0 space-y-4">
                    <CardContainer title="Stock Items">
                        {serverItemGroups.length > 0 && (
                            <div className="mb-4 flex flex-wrap items-center gap-1.5 rounded-lg border bg-muted/20 p-2.5">
                                <span className="text-xs font-semibold text-muted-foreground mr-1">Groups:</span>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={selectedGroupFilter === "ALL" ? "default" : "outline"}
                                    onClick={() => { setSelectedGroupFilter("ALL"); setCurrentPage(1); }}
                                    className="h-7 px-2.5 text-xs"
                                >
                                    All Groups
                                </Button>
                                {serverItemGroups.map((g) => (
                                    <Button
                                        key={g.name}
                                        type="button"
                                        size="sm"
                                        variant={selectedGroupFilter === g.name ? "default" : "outline"}
                                        onClick={() => {
                                            setSelectedGroupFilter(selectedGroupFilter === g.name ? "ALL" : g.name)
                                            setSelectedTypeFilter("ALL")
                                            setCurrentPage(1)
                                        }}
                                        className="h-7 px-2.5 text-xs"
                                    >
                                        {g.name} ({g.count})
                                    </Button>
                                ))}
                            </div>
                        )}
                        <div className="flex flex-col md:flex-row gap-4 mb-6">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input 
                            placeholder="Search by item name, code, serial, batch MAC (BatchNo), SNO, or PON SNO..." 
                            className="pl-10"
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        />
                    </div>
                    <div className="flex max-w-full items-center gap-2 overflow-x-auto pb-1">
                        {selectedIds.size > 0 && (
                            <div className="flex items-center gap-2 shrink-0">
                                <Button 
                                    variant="default" 
                                    size="sm"
                                    onClick={() => {
                                        setBulkAssignTarget("BRANCH")
                                        setBulkAssignTargetId("")
                                        setBulkAssignNote("")
                                        setBulkAssignOpen(true)
                                    }} 
                                    className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5 whitespace-nowrap shadow-sm"
                                >
                                    <ArrowRightLeft className="h-4 w-4" />
                                    Bulk Assign Devices ({selectedIds.size})
                                </Button>
                                <Button 
                                    variant="secondary" 
                                    size="sm"
                                    onClick={handleBulkTransferClick} 
                                    className="bg-indigo-100 text-indigo-700 hover:bg-indigo-200 dark:bg-indigo-900 dark:text-indigo-300 whitespace-nowrap"
                                >
                                    <Users className="h-4 w-4 mr-1.5" />
                                    Branch Transfer ({selectedIds.size})
                                </Button>
                            </div>
                        )}
                        <Button 
                            variant={statusFilter === 'all' ? 'default' : 'outline'} 
                            onClick={() => setStatusFilter('all')}
                            size="sm"
                        >
                            All
                        </Button>
                        <Button 
                            variant={statusFilter === 'customer_assigned' ? 'default' : 'outline'}
                            onClick={() => setStatusFilter('customer_assigned')}
                            size="sm"
                            className="whitespace-nowrap"
                        >
                            Customer Assigned ({customerAssignedStock})
                        </Button>
                        <Button 
                            variant={statusFilter === 'user_assigned' ? 'default' : 'outline'}
                            onClick={() => setStatusFilter('user_assigned')}
                            size="sm"
                            className="whitespace-nowrap"
                        >
                            User Assigned ({userAssignedStock})
                        </Button>
                        <Button
                            variant={statusFilter === 'unassigned' ? 'default' : 'outline'}
                            onClick={() => setStatusFilter('unassigned')}
                            size="sm"
                            className="whitespace-nowrap"
                        >
                            Unassigned ({unassignedStock})
                        </Button>
                        <Button
                            variant={statusFilter === 'FAULTY' ? 'destructive' : 'outline'}
                            onClick={() => setStatusFilter('FAULTY')}
                            size="sm"
                            className="whitespace-nowrap"
                        >
                            Faulty ({faultyGroupedStock})
                        </Button>
                        <Button
                            variant={statusFilter === 'DAMAGED' ? 'destructive' : 'outline'}
                            onClick={() => setStatusFilter('DAMAGED')}
                            size="sm"
                            className="whitespace-nowrap"
                        >
                            Damaged
                        </Button>
                        <Button
                            variant={statusFilter === 'REFURBISHED' ? 'default' : 'outline'}
                            onClick={() => setStatusFilter('REFURBISHED')}
                            size="sm"
                            className="whitespace-nowrap"
                        >
                            Refurbished
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleSyncFromAccounting}
                            disabled={syncingAccounting}
                            className="whitespace-nowrap border-emerald-500/40 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                        >
                            {syncingAccounting ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5 mr-1.5" />}
                            Sync Accounting Items
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleRevalidateAccounting}
                            disabled={revalidatingAccounting}
                            className="whitespace-nowrap border-amber-500/40 text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40"
                        >
                            {revalidatingAccounting ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />}
                            Revalidate Used
                        </Button>
                    </div>
                </div>

                <div className="rounded-xl border overflow-hidden">
                    <Table>
                        <TableHeader className="bg-slate-50 dark:bg-slate-800">
                            <TableRow>
                                <TableHead className="w-[40px]">
                                    <Checkbox 
                                        checked={selectedIds.size > 0 && selectedIds.size === selectableGroupedItems.length}
                                        onCheckedChange={toggleSelectAll}
                                        aria-label="Select all"
                                    />
                                </TableHead>
                                <TableHead>Item / Model</TableHead>
                                <TableHead>Identifiers</TableHead>
                                <TableHead>Current Location</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Last Activity</TableHead>
                                <TableHead className="w-[50px]"></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="text-center py-12">
                                        <div className="flex flex-col items-center gap-2">
                                            <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                                            <span className="text-sm text-muted-foreground">Loading inventory...</span>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : filteredGroupedItems.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                                        No items found matching your criteria.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginatedGroupedItems.map((group) => {
                                    const item = group.primary
                                    return (
                                    <TableRow key={group.key} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                                        <TableCell>
                                            <Checkbox 
                                                checked={selectedIds.has(item.id)}
                                                onCheckedChange={() => toggleSelection(item.id)}
                                                aria-label="Select row"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800">
                                                    <HardDrive className="h-4 w-4 text-slate-500" />
                                                </div>
                                                <div>
                                                    <div className="font-bold text-sm flex items-center gap-1.5 flex-wrap">
                                                        <span>{item.name}</span>
                                                        {Number(item.batchCount || 0) > 0 && (
                                                            <Badge
                                                                variant="outline"
                                                                className="text-[10px] cursor-pointer border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300"
                                                                onClick={() => setBatchModalItem(item)}
                                                            >
                                                                {item.batchCount} {Number(item.batchCount) === 1 ? "batch" : "batches"}
                                                            </Badge>
                                                        )}
                                                        {item.isUsedInAccounting && (
                                                            <Badge variant="secondary" className="text-[10px] bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                                                                Used in Accounting
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <div className="text-[10px] uppercase font-semibold text-muted-foreground tracking-widest flex items-center gap-2 flex-wrap">
                                                        <span>{item.type}</span>
                                                        {item.itemGroup && <span>• {item.itemGroup}</span>}
                                                        {item.itemCode && <span>• {item.itemCode}</span>}
                                                        {(item.unitSymbol || item.unit) && <span>• {item.unitSymbol || item.unit}</span>}
                                                    </div>
                                                    {group.records.length > 1 && (
                                                        <Badge variant="outline" className="mt-1 text-[10px]">
                                                            {group.records.length} assignment records
                                                        </Badge>
                                                    )}
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="space-y-1">
                                                {Number(item.batchCount || 0) > 1 ? (
                                                    <div className="text-xs font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded w-fit">SN: N/A (Batch-Tracked)</div>
                                                ) : (
                                                    <>
                                                        <div className="text-xs font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded w-fit">SN: {group.rootSerial || item.serialNumber || "N/A"}</div>
                                                        {item.macAddress && <div className="text-xs font-mono text-muted-foreground">MAC: {item.macAddress}</div>}
                                                    </>
                                                )}
                                                <div className="text-xs text-muted-foreground">
                                                    Remaining Qty <span className="font-bold text-foreground">{group.availableQty}</span>/{group.totalQty}{(item.unitSymbol || item.unit) ? ` ${item.unitSymbol || item.unit}` : ""}
                                                    {group.usedQty > 0 && (
                                                        <span className="ml-1.5 text-amber-600 dark:text-amber-400 font-medium">
                                                            ({group.usedQty} used)
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="space-y-1">
                                                {group.records.slice(0, 2).map(record => (
                                                    <div key={record.id} className="flex items-center gap-2 text-xs">
                                                        {record.customer || record.user ? (
                                                            <User className="h-3 w-3 text-purple-500" />
                                                        ) : (
                                                            <Building2 className="h-3 w-3 text-blue-500" />
                                                        )}
                                                        <span>{getItemLocationLabel(record)}</span>
                                                    </div>
                                                ))}
                                                {group.records.length > 2 && (
                                                    <button
                                                        className="text-xs text-primary hover:underline"
                                                        onClick={() => setDetailsGroup(group)}
                                                    >
                                                        +{group.records.length - 2} more in details
                                                    </button>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-wrap gap-1">
                                                {getGroupedStatusSummary(group).slice(0, 3).map(([status, count]) => (
                                                    <div key={status} className="flex items-center gap-1">
                                                        {getStatusBadge(status)}
                                                        {count > 1 && <span className="text-xs text-muted-foreground">x{count}</span>}
                                                    </div>
                                                ))}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="text-xs">
                                                <div className="text-muted-foreground">{new Date(group.lastUpdated).toLocaleDateString()}</div>
                                                <div className="font-medium text-[10px]">{new Date(group.lastUpdated).toLocaleTimeString()}</div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center justify-end gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-8 w-8 text-sky-600 hover:text-sky-700 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950/40"
                                                    title="View Batch Details (MAC / SNO / PON SNO)"
                                                    onClick={() => setBatchModalItem(item)}
                                                >
                                                    <Eye className="h-4 w-4" />
                                                </Button>
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" size="icon" className="h-8 w-8">
                                                            <MoreVertical className="h-4 w-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                        <DropdownMenuItem
                                                            className="gap-2 cursor-pointer"
                                                            onClick={() => setBatchModalItem(item)}
                                                        >
                                                            <Eye className="h-4 w-4" /> View Batch Details
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            className="gap-2 cursor-pointer"
                                                            onClick={() => setDetailsGroup(group)}
                                                        >
                                                            <HardDrive className="h-4 w-4" /> View Details
                                                        </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        className="gap-2 cursor-pointer"
                                                        onClick={() => openEditDialog(item)}
                                                    >
                                                        <Pencil className="h-4 w-4" /> Edit Item
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        className="gap-2 cursor-pointer"
                                                        onClick={() => {
                                                            setAssignItem(item)
                                                        }}
                                                    >
                                                        <ArrowRightLeft className="h-4 w-4" /> Assign Hardware
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        className="gap-2 cursor-pointer"
                                                        onClick={() => {
                                                            fetchItemLogs(item.id)
                                                            setHistoryItemObj(item)
                                                            setHistoryOpen(true)
                                                        }}
                                                    >
                                                        <History className="h-4 w-4" /> View History
                                                    </DropdownMenuItem>
                                                    {canReturnToStock && (
                                                        <>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem
                                                                className="gap-2 cursor-pointer text-amber-600 dark:text-amber-500"
                                                                onClick={() => {
                                                                    setReturnItemObj(item)
                                                                    setReturnDialogOpen(true)
                                                                }}
                                                            >
                                                                <CheckCircle2 className="h-4 w-4" /> Return to Stock
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem
                                                                className="gap-2 cursor-pointer text-rose-600 dark:text-rose-500"
                                                                onClick={() => {
                                                                    setFaultyItemObj(item)
                                                                    setFaultyDialogOpen(true)
                                                                }}
                                                            >
                                                                <AlertCircle className="h-4 w-4" /> Mark Faulty
                                                            </DropdownMenuItem>
                                                        </>
                                                    )}
                                                    {item.status === "FAULTY" && (
                                                        <>
                                                            <DropdownMenuItem
                                                                className="gap-2 cursor-pointer text-emerald-600 dark:text-emerald-400"
                                                                onClick={async () => {
                                                                    try {
                                                                        await apiRequest(`/inventory/${item.id}`, {
                                                                            method: "PUT",
                                                                            body: JSON.stringify({ status: "REFURBISHED" })
                                                                        })
                                                                        toast({ title: "Updated", description: "Item marked as Refurbished (assignable)" })
                                                                        fetchInventory()
                                                                    } catch (err: any) {
                                                                        toast({ title: "Error", description: err?.message || "Failed to update item", variant: "destructive" })
                                                                    }
                                                                }}
                                                            >
                                                                <CheckCircle2 className="h-4 w-4" /> Mark Refurbished
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem
                                                                className="gap-2 cursor-pointer text-red-700 dark:text-red-400"
                                                                onClick={async () => {
                                                                    try {
                                                                        await apiRequest(`/inventory/${item.id}`, {
                                                                            method: "PUT",
                                                                            body: JSON.stringify({ status: "DAMAGED" })
                                                                        })
                                                                        toast({ title: "Updated", description: "Item marked as Damaged (non-assignable)" })
                                                                        fetchInventory()
                                                                    } catch (err: any) {
                                                                        toast({ title: "Error", description: err?.message || "Failed to update item", variant: "destructive" })
                                                                    }
                                                                }}
                                                            >
                                                                <AlertCircle className="h-4 w-4" /> Mark Damaged
                                                            </DropdownMenuItem>
                                                        </>
                                                    )}
                                                    <DropdownMenuItem 
                                                        className="text-destructive gap-2 cursor-pointer"
                                                        onClick={() => confirmDeleteItem(item)}
                                                    >
                                                        <Trash2 className="h-4 w-4" /> Delete Item
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                    )
                                })
                            )}
                        </TableBody>
                    </Table>

                    {/* Pagination Controls */}
                    {filteredGroupedItems.length > 0 && (
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t bg-slate-50/50 dark:bg-slate-900/50">
                            <div className="text-xs text-muted-foreground">
                                Showing <span className="font-semibold text-foreground">{(currentPage - 1) * pageSize + 1}</span> to <span className="font-semibold text-foreground">{Math.min(currentPage * pageSize, filteredGroupedItems.length)}</span> of <span className="font-semibold text-foreground">{filteredGroupedItems.length}</span> items
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mr-3">
                                    <span>Rows:</span>
                                    <Select value={String(pageSize)} onValueChange={(val) => { setPageSize(Number(val)); setCurrentPage(1); }}>
                                        <SelectTrigger className="h-8 w-18 text-xs bg-white dark:bg-slate-800">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="10">10</SelectItem>
                                            <SelectItem value="25">25</SelectItem>
                                            <SelectItem value="50">50</SelectItem>
                                            <SelectItem value="100">100</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    onClick={() => setCurrentPage(1)} 
                                    disabled={currentPage === 1} 
                                    className="h-8 w-8 p-0"
                                    title="First Page"
                                >
                                    <ChevronsLeft className="h-4 w-4" />
                                </Button>
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))} 
                                    disabled={currentPage === 1} 
                                    className="h-8 w-8 p-0"
                                    title="Previous Page"
                                >
                                    <ChevronLeft className="h-4 w-4" />
                                </Button>
                                <span className="text-xs px-2 font-medium">
                                    Page {currentPage} of {totalPages}
                                </span>
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} 
                                    disabled={currentPage === totalPages} 
                                    className="h-8 w-8 p-0"
                                    title="Next Page"
                                >
                                    <ChevronRight className="h-4 w-4" />
                                </Button>
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    onClick={() => setCurrentPage(totalPages)} 
                                    disabled={currentPage === totalPages} 
                                    className="h-8 w-8 p-0"
                                    title="Last Page"
                                >
                                    <ChevronsRight className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </CardContainer>
                </TabsContent>

                {/* TAB 2: All Batch Items */}
                <TabsContent value="batches" className="m-0 space-y-4">
                    <CardContainer title="All Batch Items">
                        <div className="flex flex-col md:flex-row gap-3 mb-4">
                            <div className="relative flex-1">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search by BatchNo (MAC), SNO, PON SNO, Batch ID, parent item name/code, or customer..."
                                    className="pl-10"
                                    value={batchSearch}
                                    onChange={(e) => { setBatchSearch(e.target.value); setBatchPage(1); }}
                                />
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                                {[
                                    { key: "ALL", label: `All (${allBatchesStats?.total ?? 0})` },
                                    { key: "IN_STOCK", label: `Available (${allBatchesStats?.available ?? 0})` },
                                    { key: "ASSIGNED_TO_USER", label: "User Assigned" },
                                    { key: "ASSIGNED_TO_CUSTOMER", label: `Used (${allBatchesStats?.used ?? 0})` },
                                ].map((st) => (
                                    <Button
                                        key={st.key}
                                        size="sm"
                                        variant={batchStatusFilter === st.key ? "default" : "outline"}
                                        onClick={() => { setBatchStatusFilter(st.key); setBatchPage(1); }}
                                        className="h-8 text-xs"
                                    >
                                        {st.label}
                                    </Button>
                                ))}
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => fetchAllBatches()}
                                    disabled={loadingAllBatches}
                                    className="h-8 text-xs"
                                >
                                    <RefreshCw className={`h-3.5 w-3.5 mr-1 ${loadingAllBatches ? "animate-spin" : ""}`} />
                                    Refresh
                                </Button>
                            </div>
                        </div>

                        {returningBatchRow && (
                            <div className="mb-4 rounded-lg border border-amber-300/80 bg-amber-50/50 dark:border-amber-800/70 dark:bg-amber-950/20 p-3 space-y-2.5">
                                <div className="flex items-center justify-between text-xs font-semibold">
                                    <span className="flex items-center gap-1.5 text-amber-900 dark:text-amber-200">
                                        <RotateCcw className="h-3.5 w-3.5" />
                                        Return Batch #{returningBatchRow.accountingBatchId} ({returningBatchRow.batchNo || returningBatchRow.serialNumber || "Unit"})
                                        {returningBatchRow.customer?.customerUniqueId ? ` from ${returningBatchRow.customer.customerUniqueId}` : ""}
                                    </span>
                                    <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setReturningBatchRow(null)}>
                                        Cancel
                                    </Button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <Select value={returnBatchReceivedByUserId} onValueChange={setReturnBatchReceivedByUserId}>
                                        <SelectTrigger className="h-8 text-xs">
                                            <SelectValue placeholder="Physically Received By (Staff) *" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {users.map((u) => (
                                                <SelectItem key={u.id} value={String(u.id)}>
                                                    {u.name || u.email}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>

                                    <Select value={returnBatchMode} onValueChange={(v) => setReturnBatchMode(v as any)}>
                                        <SelectTrigger className="h-8 text-xs">
                                            <SelectValue placeholder="Return Custody Mode" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="USER_CUSTODY">Assign to Receiver (My Assigned)</SelectItem>
                                            <SelectItem value="BRANCH_STOCK">Direct to Branch Stock</SelectItem>
                                            <SelectItem value="HEAD_OFFICE">Direct to Head Office Stock</SelectItem>
                                        </SelectContent>
                                    </Select>

                                    {returnBatchMode === "BRANCH_STOCK" ? (
                                        <Select value={returnBatchTargetBranchId} onValueChange={setReturnBatchTargetBranchId}>
                                            <SelectTrigger className="h-8 text-xs">
                                                <SelectValue placeholder="Target Branch" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="none">Receiver&apos;s Branch / Head Office</SelectItem>
                                                {branches.map((b) => (
                                                    <SelectItem key={b.id} value={String(b.id)}>
                                                        {b.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    ) : (
                                        <Input
                                            value={returnBatchNote}
                                            onChange={(e) => setReturnBatchNote(e.target.value)}
                                            placeholder="Return remarks (optional)"
                                            className="h-8 text-xs"
                                        />
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    {returnBatchMode === "BRANCH_STOCK" ? (
                                        <Input
                                            value={returnBatchNote}
                                            onChange={(e) => setReturnBatchNote(e.target.value)}
                                            placeholder="Return remarks (optional)"
                                            className="h-8 text-xs flex-1 min-w-[200px]"
                                        />
                                    ) : (
                                        <span className="text-[11px] text-muted-foreground">
                                            Logs both who performed this return and who physically received the device.
                                        </span>
                                    )}
                                    <Button
                                        size="sm"
                                        className="h-8 text-xs bg-amber-600 hover:bg-amber-700 text-white"
                                        disabled={savingBatchReturn || !returnBatchReceivedByUserId}
                                        onClick={handleSaveBatchRowReturn}
                                    >
                                        {savingBatchReturn ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="mr-1.5 h-3.5 w-3.5" />}
                                        Confirm Return
                                    </Button>
                                </div>
                            </div>
                        )}

                        {assigningBatchRow && (
                            <div className="mb-4 rounded-lg border bg-muted/30 p-3 space-y-2.5">
                                <div className="flex items-center justify-between text-xs font-semibold">
                                    <span>
                                        {assigningBatchRow.customerId ? "Reassign" : "Assign"} Batch #{assigningBatchRow.accountingBatchId} ({assigningBatchRow.batchNo || assigningBatchRow.serialNumber || "Unit"})
                                        {assigningBatchRow.parentItem?.name ? ` — ${assigningBatchRow.parentItem.name}` : ""}
                                        {assigningBatchRow.customer?.customerUniqueId ? ` (${assigningBatchRow.customer.customerUniqueId})` : ""}
                                    </span>
                                    <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setAssigningBatchRow(null)}>
                                        Cancel
                                    </Button>
                                </div>
                                {Boolean(assigningBatchRow.customerId || assigningBatchRow.status === "ASSIGNED_TO_CUSTOMER") && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <Select value={reassignBatchReceivedByUserId} onValueChange={setReassignBatchReceivedByUserId}>
                                            <SelectTrigger className="h-8 text-xs border-amber-400">
                                                <SelectValue placeholder="Physically Received From Customer By (Staff) *" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {users.map((u) => (
                                                    <SelectItem key={u.id} value={String(u.id)}>
                                                        {u.name || u.email}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <Input
                                            value={reassignBatchNote}
                                            onChange={(e) => setReassignBatchNote(e.target.value)}
                                            placeholder="Reassignment remarks (optional)"
                                            className="h-8 text-xs"
                                        />
                                    </div>
                                )}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <Select value={assignBatchBranchId} onValueChange={setAssignBatchBranchId}>
                                        <SelectTrigger className="h-8 text-xs">
                                            <SelectValue placeholder="Assign to Branch" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">Head Office / Unassigned</SelectItem>
                                            {branches.map((b) => (
                                                <SelectItem key={b.id} value={String(b.id)}>
                                                    {b.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>

                                    <Select value={assignBatchUserId} onValueChange={setAssignBatchUserId}>
                                        <SelectTrigger className="h-8 text-xs">
                                            <SelectValue placeholder="Assign to Staff User" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">No Specific User</SelectItem>
                                            {users.map((u) => (
                                                <SelectItem key={u.id} value={String(u.id)}>
                                                    {u.name || u.email}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>

                                    <Button
                                        size="sm"
                                        className="h-8 text-xs"
                                        disabled={savingBatchAssign || (Boolean(assigningBatchRow.customerId) && !reassignBatchReceivedByUserId)}
                                        onClick={handleSaveBatchRowAssign}
                                    >
                                        {savingBatchAssign ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <UserCheck className="mr-1.5 h-3.5 w-3.5" />}
                                        {assigningBatchRow.customerId ? "Confirm Reassign" : "Save Assignment"}
                                    </Button>
                                </div>
                            </div>
                        )}

                        <div className="rounded-lg border overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-slate-50/70 dark:bg-slate-900/70">
                                        <TableHead className="w-[90px]">Batch ID</TableHead>
                                        <TableHead>Batch No</TableHead>
                                        <TableHead>Parent Item</TableHead>
                                        <TableHead>Batch Attributes</TableHead>
                                        <TableHead className="w-[85px] text-right">Qty</TableHead>
                                        <TableHead>Status / Location</TableHead>
                                        <TableHead className="w-[90px] text-right">Action</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {loadingAllBatches ? (
                                        <TableRow>
                                            <TableCell colSpan={7} className="h-32 text-center">
                                                <div className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                                                    <Loader2 className="h-4 w-4 animate-spin" /> Loading batch items...
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ) : allBatches.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={7} className="h-32 text-center text-sm text-muted-foreground">
                                                No batch items found matching your search.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        allBatches.map((b) => {
                                            const isOntOrRouter = ["ONT", "ROUTE", "ROUTER"].includes(String(b.parentItem?.type || "").trim().toUpperCase())
                                            let parsedAttrs: Array<{ attribute: string; value: string }> = []
                                            if (b.rawAttributesJson) {
                                                try {
                                                    const rawArr = JSON.parse(b.rawAttributesJson)
                                                    if (Array.isArray(rawArr)) {
                                                        parsedAttrs = rawArr
                                                            .map((e: any) => ({
                                                                attribute: String(e?.Attribute ?? e?.attribute ?? e?.Name ?? e?.name ?? "").trim(),
                                                                value: String(e?.Value ?? e?.value ?? "").trim(),
                                                            }))
                                                            .filter((x) => x.attribute || x.value)
                                                    }
                                                } catch {}
                                            }
                                            return (
                                            <TableRow key={b.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                                                <TableCell className="font-mono text-xs font-semibold">
                                                    #{b.accountingBatchId}
                                                </TableCell>
                                                <TableCell className="font-mono text-xs">
                                                    <div className="flex flex-col">
                                                        <span>{b.batchNo || "—"}</span>
                                                        {isOntOrRouter && b.batchNo && (
                                                            <span className="text-[10px] text-muted-foreground">MAC</span>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <Badge
                                                            variant="outline"
                                                            className="text-[11px] font-medium cursor-pointer border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300"
                                                            onClick={() => {
                                                                if (b.parentItem) {
                                                                    setBatchModalItem(b.parentItem)
                                                                }
                                                            }}
                                                        >
                                                            {b.parentItem?.name || b.itemName || `Item #${b.accountingItemId}`}
                                                        </Badge>
                                                        {b.parentItem?.itemCode && (
                                                            <span className="text-[10px] font-mono text-muted-foreground">
                                                                {b.parentItem.itemCode}
                                                            </span>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-xs">
                                                    {isOntOrRouter ? (
                                                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                                                            <Badge variant="secondary" className="font-normal">
                                                                SNO: {b.serialNumber || "—"}
                                                            </Badge>
                                                            {b.ponSerialNumber ? (
                                                                <Badge variant="outline" className="border-emerald-300 text-emerald-700 dark:text-emerald-400 font-normal">
                                                                    PON: {b.ponSerialNumber}
                                                                </Badge>
                                                            ) : (
                                                                <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 font-normal">
                                                                    PON: Missing
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    ) : parsedAttrs.length > 0 ? (
                                                        <div className="flex flex-wrap gap-1">
                                                            {parsedAttrs.map((a, idx) => (
                                                                <Badge key={idx} variant="secondary" className="font-mono text-[11px] font-normal">
                                                                    {a.attribute ? `${a.attribute}: ` : ""}{a.value || "—"}
                                                                </Badge>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted-foreground">—</span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right font-mono text-xs">
                                                    {b.stockQty}{b.parentItem?.unitSymbol || b.parentItem?.unit ? ` ${b.parentItem.unitSymbol || b.parentItem.unit}` : ""}
                                                </TableCell>
                                                <TableCell className="text-xs">
                                                    <div className="flex flex-wrap items-center gap-1">
                                                        <Badge variant="outline" className="text-[10px]">
                                                            {b.status}
                                                        </Badge>
                                                        {b.branch?.name && (
                                                            <span className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground">
                                                                <Building2 className="h-3 w-3" /> {b.branch.name}
                                                            </span>
                                                        )}
                                                        {b.user?.name && (
                                                            <span className="text-[11px] text-muted-foreground">• {b.user.name}</span>
                                                        )}
                                                        {b.customer?.customerUniqueId && (
                                                            <span className="text-[11px] font-medium text-primary">• {b.customer.customerUniqueId}</span>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="inline-flex items-center justify-end gap-1.5">
                                                        {!b.customerId ? (
                                                            <>
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="h-7 px-2 text-xs"
                                                                    onClick={() => {
                                                                        setReturningBatchRow(null)
                                                                        setAssigningBatchRow(b)
                                                                        setAssignBatchBranchId(b.branchId ? String(b.branchId) : "none")
                                                                        setAssignBatchUserId(b.userId ? String(b.userId) : "none")
                                                                        setReassignBatchReceivedByUserId("")
                                                                        setReassignBatchNote("")
                                                                    }}
                                                                >
                                                                    Assign
                                                                </Button>
                                                                {canReturnToStock && (b.userId || b.branchId) && (
                                                                    <Button
                                                                        size="sm"
                                                                        variant="outline"
                                                                        className="h-7 px-2 text-xs border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
                                                                        onClick={() => {
                                                                            setAssigningBatchRow(null)
                                                                            setReturningBatchRow(b)
                                                                            setReturnBatchReceivedByUserId("")
                                                                            setReturnBatchMode("HEAD_OFFICE")
                                                                            setReturnBatchTargetBranchId("none")
                                                                            setReturnBatchNote("")
                                                                        }}
                                                                    >
                                                                        <RotateCcw className="h-3 w-3 mr-1" />
                                                                        Return
                                                                    </Button>
                                                                )}
                                                            </>
                                                        ) : canReturnToStock ? (
                                                            <>
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="h-7 px-2 text-xs border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
                                                                    onClick={() => {
                                                                        setAssigningBatchRow(null)
                                                                        setReturningBatchRow(b)
                                                                        setReturnBatchReceivedByUserId("")
                                                                        setReturnBatchMode("USER_CUSTODY")
                                                                        setReturnBatchTargetBranchId(b.branchId ? String(b.branchId) : "none")
                                                                        setReturnBatchNote("")
                                                                    }}
                                                                >
                                                                    <RotateCcw className="h-3 w-3 mr-1" />
                                                                    Return
                                                                </Button>
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="h-7 px-2 text-xs"
                                                                    onClick={() => {
                                                                        setReturningBatchRow(null)
                                                                        setAssigningBatchRow(b)
                                                                        setAssignBatchBranchId(b.branchId ? String(b.branchId) : "none")
                                                                        setAssignBatchUserId("none")
                                                                        setReassignBatchReceivedByUserId("")
                                                                        setReassignBatchNote("")
                                                                    }}
                                                                >
                                                                    <ArrowRightLeft className="h-3 w-3 mr-1" />
                                                                    Reassign
                                                                </Button>
                                                            </>
                                                        ) : null}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                            )
                                        })
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        {batchPagination.total > 0 && (
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t mt-4">
                                <div className="text-sm text-muted-foreground">
                                    Showing{" "}
                                    <span className="font-medium text-foreground">
                                        {Math.min(batchPagination.total, (batchPage - 1) * batchLimit + 1)}
                                    </span>{" "}
                                    to{" "}
                                    <span className="font-medium text-foreground">
                                        {Math.min(batchPagination.total, batchPage * batchLimit)}
                                    </span>{" "}
                                    of <span className="font-medium text-foreground">{batchPagination.total.toLocaleString()}</span> batch items
                                </div>
                                <div className="flex flex-wrap items-center gap-3">
                                    <div className="flex items-center space-x-2">
                                        <span className="text-sm text-muted-foreground">Rows per page:</span>
                                        <select
                                            className="h-8 rounded-md border border-input bg-background px-2 py-1 text-sm"
                                            value={batchLimit}
                                            onChange={(e) => {
                                                setBatchLimit(Number(e.target.value) || 25)
                                                setBatchPage(1)
                                            }}
                                        >
                                            {[10, 25, 50, 100].map((lim) => (
                                                <option key={lim} value={lim}>{lim}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="flex items-center space-x-1">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setBatchPage((p) => Math.max(1, p - 1))}
                                            disabled={batchPage <= 1}
                                        >
                                            Previous
                                        </Button>
                                        {Array.from({ length: batchPagination.totalPages }, (_, i) => i + 1)
                                            .filter((p) => Math.abs(p - batchPage) <= 2 || p === 1 || p === batchPagination.totalPages)
                                            .map((p, idx, arr) => (
                                                <React.Fragment key={p}>
                                                    {idx > 0 && arr[idx - 1] !== p - 1 && (
                                                        <span className="px-2 text-muted-foreground">…</span>
                                                    )}
                                                    <Button
                                                        variant={batchPage === p ? "default" : "outline"}
                                                        size="sm"
                                                        onClick={() => setBatchPage(p)}
                                                    >
                                                        {p}
                                                    </Button>
                                                </React.Fragment>
                                            ))}
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setBatchPage((p) => Math.min(batchPagination.totalPages, p + 1))}
                                            disabled={batchPage >= batchPagination.totalPages}
                                        >
                                            Next
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </CardContainer>
                </TabsContent>

                {/* TAB 3: Hardware Inventory Breakdown */}
                <TabsContent value="breakdown" className="m-0 space-y-4">
                    <div className="space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                                    <Layers className="h-4 w-4 text-primary" />
                                    Hardware Inventory Breakdown
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                    Live device totals with assignment breakdown across branches, customers, and field staff. Click on any Total to see branch-wise distribution.
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="relative">
                                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                    <Input
                                        placeholder="Search device type..."
                                        value={breakdownTypeSearch}
                                        onChange={(e) => setBreakdownTypeSearch(e.target.value)}
                                        className="h-8 w-44 pl-8 text-xs bg-background"
                                    />
                                </div>
                                {selectedTypeFilter !== "ALL" && (
                                    <Button 
                                        variant="outline" 
                                        size="sm" 
                                        onClick={() => { setSelectedTypeFilter("ALL"); setCurrentPage(1); }}
                                        className="text-xs h-8 px-2.5 text-primary border-primary/30"
                                    >
                                        Showing {selectedTypeFilter} (Reset)
                                    </Button>
                                )}
                            </div>
                        </div>

                        <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
                            <Table>
                                <TableHeader className="bg-muted/50">
                                    <TableRow>
                                        <TableHead className="w-[180px]">Device Type</TableHead>
                                        <TableHead className="text-center font-bold">Total Qty (Click for Branches)</TableHead>
                                        <TableHead className="text-center">In Stock</TableHead>
                                        <TableHead className="text-center">Branch Assigned</TableHead>
                                        <TableHead className="text-center">Customer Assigned</TableHead>
                                        <TableHead className="text-center">Field Staff / Tech</TableHead>
                                        <TableHead className="text-center">Faulty</TableHead>
                                        <TableHead className="text-right">Filter</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {typeBreakdowns
                                        .filter(tb => !breakdownTypeSearch.trim() || tb.type.toLowerCase().includes(breakdownTypeSearch.toLowerCase().trim()))
                                        .map((tb: any) => {
                                            const isGroup = tb.filterKind === "itemGroup"
                                            const isSelected = isGroup ? selectedGroupFilter === tb.type : selectedTypeFilter === tb.type
                                            return (
                                                <TableRow 
                                                    key={`${tb.filterKind || "type"}-${tb.type}`}
                                                    className={`transition-colors cursor-pointer ${
                                                        isSelected ? "bg-primary/10 hover:bg-primary/15 font-medium" : "hover:bg-muted/40"
                                                    }`}
                                                    onClick={() => {
                                                        if (isGroup) {
                                                            setSelectedGroupFilter(isSelected ? "ALL" : tb.type)
                                                            setSelectedTypeFilter("ALL")
                                                        } else {
                                                            setSelectedTypeFilter(isSelected ? "ALL" : tb.type)
                                                            setSelectedGroupFilter("ALL")
                                                        }
                                                        setInventoryTab("stock")
                                                        setCurrentPage(1)
                                                    }}
                                                >
                                                    <TableCell className="font-semibold text-sm">
                                                        <div className="flex items-center gap-2">
                                                            <HardDrive className="h-4 w-4 text-indigo-500 shrink-0" />
                                                            <span>{tb.type}</span>
                                                            {isSelected && (
                                                                <Badge variant="outline" className="text-[10px] h-4 px-1 border-primary text-primary">
                                                                    Active
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-center" onClick={(e) => {
                                                        e.stopPropagation()
                                                        router.push(`/inventory/branch-quantities?type=${encodeURIComponent(tb.type)}`)
                                                    }}>
                                                        <button 
                                                            type="button"
                                                            title="Click to view branch quantities page"
                                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono font-bold text-xs bg-slate-100 hover:bg-primary/20 dark:bg-slate-800 dark:hover:bg-primary/30 transition-all border border-slate-200 dark:border-slate-700 shadow-sm"
                                                        >
                                                            <Building2 className="h-3 w-3 text-primary" />
                                                            <span>{tb.total}</span>
                                                            <span className="text-[10px] text-muted-foreground font-normal">→ view branches</span>
                                                        </button>
                                                    </TableCell>
                                                    <TableCell className="text-center">
                                                        <Badge variant="success" className="text-xs font-semibold py-0.5 px-2">
                                                            {tb.inStock}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-center">
                                                        <Badge variant="secondary" className="text-xs font-semibold py-0.5 px-2 bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
                                                            {tb.branch}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-center">
                                                        <Badge className="text-xs font-semibold py-0.5 px-2 bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300">
                                                            {tb.customer}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-center">
                                                        <Badge variant="warning" className="text-xs font-semibold py-0.5 px-2">
                                                            {tb.technician}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-center">
                                                        {tb.faulty > 0 ? (
                                                            <Badge variant="destructive" className="text-xs font-semibold py-0.5 px-2">
                                                                {tb.faulty}
                                                            </Badge>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground font-mono">0</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <Button
                                                            variant={isSelected ? "default" : "outline"}
                                                            size="sm"
                                                            className="h-7 text-xs px-2.5"
                                                            onClick={(e) => {
                                                                e.stopPropagation()
                                                                setSelectedTypeFilter(isSelected ? "ALL" : tb.type)
                                                                setInventoryTab("stock")
                                                                setCurrentPage(1)
                                                            }}
                                                        >
                                                            {isSelected ? "Filtered" : "Filter"}
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            )
                                        })}
                                    {typeBreakdowns.length === 0 && (
                                        <TableRow>
                                            <TableCell colSpan={8} className="text-center py-6 text-muted-foreground text-xs">
                                                No inventory devices found.
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                </TabsContent>
            </Tabs>

            {/* Bulk Assign Devices Dialog */}
            <Dialog open={bulkAssignOpen} onOpenChange={setBulkAssignOpen}>
                <DialogContent className="sm:max-w-[550px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <ArrowRightLeft className="h-5 w-5 text-blue-600" />
                            Bulk Assign Devices ({selectedIds.size} selected)
                        </DialogTitle>
                        <DialogDescription>
                            Assign selected hardware devices in bulk to a Branch, Staff/Technician, or Customer.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 py-2">
                        <div className="space-y-2">
                            <Label className="text-xs font-semibold">Assignment Destination Type</Label>
                            <div className="grid grid-cols-3 gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={bulkAssignTarget === "BRANCH" ? "default" : "outline"}
                                    onClick={() => { setBulkAssignTarget("BRANCH"); setBulkAssignTargetId(""); }}
                                    className="gap-1.5 text-xs"
                                >
                                    <Building2 className="h-4 w-4" />
                                    Branch
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={bulkAssignTarget === "USER" ? "default" : "outline"}
                                    onClick={() => { setBulkAssignTarget("USER"); setBulkAssignTargetId(""); }}
                                    className="gap-1.5 text-xs"
                                >
                                    <UserCheck className="h-4 w-4" />
                                    Staff / Tech
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={bulkAssignTarget === "CUSTOMER" ? "default" : "outline"}
                                    onClick={() => { setBulkAssignTarget("CUSTOMER"); setBulkAssignTargetId(""); }}
                                    className="gap-1.5 text-xs"
                                >
                                    <Users className="h-4 w-4" />
                                    Customer
                                </Button>
                            </div>
                        </div>

                        {bulkAssignTarget === "BRANCH" && (
                            <div className="space-y-2">
                                <Label htmlFor="bulk-assign-branch" className="text-xs font-semibold">Select Destination Branch</Label>
                                <Select value={bulkAssignTargetId} onValueChange={setBulkAssignTargetId}>
                                    <SelectTrigger id="bulk-assign-branch">
                                        <SelectValue placeholder="Choose branch..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {branches.map(b => (
                                            <SelectItem key={b.id} value={String(b.id)}>
                                                {b.name} {b.code ? `(${b.code})` : ""}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        {bulkAssignTarget === "USER" && (
                            <div className="space-y-2">
                                <Label htmlFor="bulk-assign-user" className="text-xs font-semibold">Select Staff / Technician</Label>
                                <Select value={bulkAssignTargetId} onValueChange={setBulkAssignTargetId}>
                                    <SelectTrigger id="bulk-assign-user">
                                        <SelectValue placeholder="Choose staff / technician..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {users.map(u => (
                                            <SelectItem key={u.id} value={String(u.id)}>
                                                {u.name} {u.role?.name ? `(${u.role.name})` : ""}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        {bulkAssignTarget === "CUSTOMER" && (
                            <div className="space-y-2">
                                <Label htmlFor="bulk-assign-customer" className="text-xs font-semibold">Search & Select Customer</Label>
                                <div className="space-y-2">
                                    <Input
                                        placeholder="Type customer name, code or phone to search..."
                                        value={bulkAssignCustomerSearch}
                                        onChange={(e) => {
                                            setBulkAssignCustomerSearch(e.target.value)
                                            searchCustomers(e.target.value)
                                        }}
                                        className="h-9 text-xs"
                                    />
                                    <Select value={bulkAssignTargetId} onValueChange={setBulkAssignTargetId}>
                                        <SelectTrigger id="bulk-assign-customer">
                                            <SelectValue placeholder={searchingCustomers ? "Searching..." : "Select customer..."} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {customers.map(c => (
                                                <SelectItem key={c.id} value={String(c.id)}>
                                                    {c.customerUniqueId || c.id} - {c.lead?.firstName || c.name || "Customer"} {c.lead?.lastName || ""} ({c.lead?.phoneNumber || "No Phone"})
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        )}

                        <div className="space-y-2">
                            <Label htmlFor="bulk-assign-note" className="text-xs font-semibold">Assignment Remarks / Notes</Label>
                            <Textarea
                                id="bulk-assign-note"
                                placeholder="Optional note for assignment audit log..."
                                value={bulkAssignNote}
                                onChange={(e) => setBulkAssignNote(e.target.value)}
                                rows={2}
                                className="text-xs"
                            />
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" size="sm" onClick={() => setBulkAssignOpen(false)} disabled={isSubmittingBulkAssign}>
                            Cancel
                        </Button>
                        <Button size="sm" onClick={submitBulkAssign} disabled={isSubmittingBulkAssign || !bulkAssignTargetId} className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
                            {isSubmittingBulkAssign ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRightLeft className="h-4 w-4" />}
                            Confirm Bulk Assignment
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Edit Inventory Item */}
            <Dialog open={!!editingItem} onOpenChange={(open) => { if (!open) setEditingItem(null) }}>
                <DialogContent className="sm:max-w-[620px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Pencil className="h-5 w-5 text-indigo-500" />
                            Edit Inventory Item
                        </DialogTitle>
                        <DialogDescription>
                            Update item details, identifiers, MAC address, and stock location.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-2">
                        <div className="space-y-2">
                            <Label>Item Type</Label>
                            <select
                                value={editForm.type}
                                onChange={(e) => updateEditForm("type", e.target.value)}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            >
                                <option value="ONT">ONT</option>
                                <option value="OLT">OLT</option>
                                <option value="DROPWIRE">Drop Wire / Cable</option>
                                <option value="ROUTE">Router</option>
                                <option value="SWITCH">Switch</option>
                                <option value="STB">STB</option>
                                <option value="OTHER">Other</option>
                            </select>
                        </div>
                        <div className="space-y-2">
                            <Label>Item Name</Label>
                            <Input value={editForm.name} onChange={(e) => updateEditForm("name", e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label>Model</Label>
                            <Input value={editForm.model} onChange={(e) => updateEditForm("model", e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label>Serial Number</Label>
                            <Input value={editForm.serialNumber} onChange={(e) => updateEditForm("serialNumber", e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label>PON Serial Number</Label>
                            <Input value={editForm.ponSerialNumber} onChange={(e) => updateEditForm("ponSerialNumber", e.target.value)} />
                        </div>
                        <div className="flex items-center justify-between rounded-md border p-3">
                            <div className="pr-3">
                                <Label>Vendor ID included</Label>
                                <p className="text-xs text-muted-foreground">Encode the four-character vendor prefix when provisioning the OLT.</p>
                            </div>
                            <Switch checked={editForm.ponVendorIdIncluded} onCheckedChange={(checked) => updateEditForm("ponVendorIdIncluded", checked)} />
                        </div>
                        <div className="space-y-2">
                            <Label>MAC Address</Label>
                            <Input
                                value={editForm.macAddress}
                                onChange={(e) => updateEditForm("macAddress", e.target.value)}
                                placeholder="d05f.af07.c908"
                                className="font-mono lowercase"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Branch</Label>
                            <select
                                value={editForm.branchId}
                                onChange={(e) => updateEditForm("branchId", e.target.value)}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            >
                                <option value="none">Head Office</option>
                            {branches.map(branch => (
                                    <option key={branch.id} value={String(branch.id)}>{branch.parentId ? "Sub-branch: " : "Branch: "}{branch.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <Label>Vendor</Label>
                            <select
                                value={editForm.vendorId}
                                onChange={(e) => updateEditForm("vendorId", e.target.value)}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            >
                                <option value="none">No Vendor</option>
                                {vendors.map(vendor => (
                                    <option key={vendor.id} value={String(vendor.id)}>
                                        {vendor.name}{vendor.companyName ? ` - ${vendor.companyName}` : ""}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <Label>Quantity</Label>
                            <Input
                                type="number"
                                min="1"
                                value={serializedTypes.has(editForm.type) ? "1" : editForm.qty}
                                onChange={(e) => updateEditForm("qty", e.target.value)}
                                disabled={serializedTypes.has(editForm.type)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Unit (e.g. Pieces, Roll, Meter)</Label>
                            <Input
                                value={editForm.unit}
                                onChange={(e) => updateEditForm("unit", e.target.value)}
                                placeholder="Pieces"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Unit Symbol (e.g. Pcs, Mtr, Roll)</Label>
                            <Input
                                value={editForm.unitSymbol}
                                onChange={(e) => updateEditForm("unitSymbol", e.target.value)}
                                placeholder="Pcs"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Condition</Label>
                            <Input value={editForm.condition} onChange={(e) => updateEditForm("condition", e.target.value)} />
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setEditingItem(null)}>Cancel</Button>
                        <Button onClick={submitEdit} disabled={savingEdit}>
                            {savingEdit && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Save Changes
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Grouped Assignment Details */}
            <Dialog open={!!detailsGroup} onOpenChange={(open) => { if (!open) setDetailsGroup(null) }}>
                <DialogContent className="sm:max-w-[850px] max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <HardDrive className="h-5 w-5 text-indigo-500" />
                            Inventory Assignment Details
                        </DialogTitle>
                        <DialogDescription>
                            Assignment records and split quantities for the selected stock item.
                        </DialogDescription>
                    </DialogHeader>

                    {detailsGroup && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                <div className="rounded-lg border p-3">
                                    <div className="text-xs text-muted-foreground">Item</div>
                                    <div className="font-semibold">{detailsGroup.primary.name}</div>
                                    <div className="text-xs text-muted-foreground">{detailsGroup.primary.type}</div>
                                </div>
                                <div className="rounded-lg border p-3">
                                    <div className="text-xs text-muted-foreground">Root Serial</div>
                                    <div className="font-mono text-sm">{detailsGroup.rootSerial || "N/A"}</div>
                                </div>
                                <div className="rounded-lg border p-3">
                                    <div className="text-xs text-muted-foreground">Quantity</div>
                                    <div className="font-semibold">
                                        <span className="font-bold text-foreground">{detailsGroup.availableQty}</span>/{detailsGroup.totalQty} remaining
                                        {detailsGroup.usedQty > 0 && (
                                            <span className="ml-1.5 text-xs text-amber-600 dark:text-amber-400">({detailsGroup.usedQty} used)</span>
                                        )}
                                    </div>
                                </div>
                                <div className="rounded-lg border p-3">
                                    <div className="text-xs text-muted-foreground">Records</div>
                                    <div className="font-semibold">{detailsGroup.records.length}</div>
                                </div>
                            </div>

                            <div className="rounded-lg border overflow-hidden">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Serial / Part</TableHead>
                                            <TableHead>Assigned To</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Qty</TableHead>
                                            <TableHead>Last Activity</TableHead>
                                            <TableHead className="w-[120px]">Action</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {detailsGroup.records.map(record => (
                                            <TableRow key={record.id}>
                                                <TableCell>
                                                    <div className="font-mono text-xs">{record.serialNumber || "N/A"}</div>
                                                    {record.serialNumber?.includes("-part-") && (
                                                        <Badge variant="outline" className="mt-1 text-[10px]">Split assignment</Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="text-sm">{getItemLocationLabel(record)}</div>
                                                    {record.customer?.lead && (
                                                        <div className="text-xs text-muted-foreground">
                                                            {[record.customer.lead.firstName, record.customer.lead.lastName].filter(Boolean).join(" ")}
                                                        </div>
                                                    )}
                                                </TableCell>
                                                <TableCell>{getStatusBadge(record.status)}</TableCell>
                                                <TableCell>
                                                    <div className="text-sm font-medium">
                                                        <span className="font-bold text-foreground">{record.availableQty || 0}</span>/{record.qty || 1}{(record.unitSymbol || record.unit) ? ` ${record.unitSymbol || record.unit}` : ""}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="text-xs">
                                                        <div>{new Date(record.updatedAt).toLocaleDateString()}</div>
                                                        <div className="text-muted-foreground">{new Date(record.updatedAt).toLocaleTimeString()}</div>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-1">
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => openEditDialog(record)}
                                                        >
                                                            <Pencil className="h-3.5 w-3.5" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => {
                                                                setHistoryItemObj(record)
                                                                setHistoryLogs([])
                                                                setHistoryOpen(true)
                                                                fetchItemLogs(record.id)
                                                            }}
                                                        >
                                                            <History className="h-3.5 w-3.5" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            className="text-destructive hover:text-destructive"
                                                            onClick={() => confirmDeleteItem(record)}
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Assign Item Dialog */}
            <AssignDeviceDialog 
                open={!!assignItem}
                onOpenChange={(open) => { if (!open) setAssignItem(null) }}
                item={assignItem}
                onSuccess={fetchInventory}
            />

            {/* Bulk Transfer Dialog */}
            <Dialog open={bulkTransferOpen} onOpenChange={setBulkTransferOpen}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Bulk Transfer Items</DialogTitle>
                        <DialogDescription>
                            Transfer {selectedIds.size} selected item(s) to a branch.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-2">
                            <Label htmlFor="branch-select">Target Branch</Label>
                            <select
                                id="branch-select"
                                value={transferBranchId}
                                onChange={(e) => setTransferBranchId(e.target.value)}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <option value="">Select a branch...</option>
                                {branches.map(b => (
                                    <option key={b.id} value={b.id.toString()}>
                                        {b.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setBulkTransferOpen(false)}>Cancel</Button>
                        <Button onClick={submitBulkTransfer} disabled={!transferBranchId}>Transfer</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Return to Stock ConfirmDialog */}
            <ConfirmDialog
                open={returnDialogOpen}
                onOpenChange={setReturnDialogOpen}
                title="Return to Stock"
                description={`Return "${returnItemObj?.name || 'device'}" to stock.`}
                showInput={true}
                inputLabel="Return Note"
                inputPlaceholder="Enter reason or condition details..."
                showCheckbox={true}
                checkboxLabel="Mark device as faulty"
                confirmLabel="Return"
                onConfirm={async (note, isFaulty) => {
                    if (!returnItemObj) return
                    const status = isFaulty ? 'FAULTY' : 'IN_STOCK'
                    try {
                        await apiRequest(`/inventory/${returnItemObj.id}/return`, {
                            method: "PUT",
                            body: JSON.stringify({ status, note })
                        })
                        toast({ title: "Success", description: "Device returned successfully" })
                        fetchInventory()
                    } catch (err: any) {
                        toast({ title: "Error", description: err.message, variant: "destructive" })
                    }
                }}
            />

            {/* Mark Faulty ConfirmDialog */}
            <ConfirmDialog
                open={faultyDialogOpen}
                onOpenChange={setFaultyDialogOpen}
                title="Mark Device as Faulty"
                description={`Are you sure you want to mark "${faultyItemObj?.name || 'this device'}" as faulty? This will return the device to stock under FAULTY status.`}
                variant="destructive"
                showInput={true}
                inputLabel="Faulty Note / Description"
                inputPlaceholder="Describe the issue with the device..."
                confirmLabel="Mark Faulty"
                onConfirm={async (note) => {
                    if (!faultyItemObj) return
                    try {
                        await apiRequest(`/inventory/${faultyItemObj.id}/return`, {
                            method: "PUT",
                            body: JSON.stringify({ status: 'FAULTY', note })
                        })
                        toast({ title: "Success", description: "Device marked as faulty" })
                        fetchInventory()
                    } catch (err: any) {
                        toast({ title: "Error", description: err.message, variant: "destructive" })
                    }
                }}
            />

            <ConfirmDialog
                open={deleteDialogOpen}
                onOpenChange={setDeleteDialogOpen}
                title="Delete Inventory Item"
                description={`Delete "${deleteItemObj?.name || 'this item'}" from inventory? This also removes its lifecycle history.`}
                variant="destructive"
                confirmLabel="Delete"
                onConfirm={deleteInventoryItem}
            />

            {/* View History Slide-over (Sheet) */}
            <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
                <SheetContent className="overflow-y-auto sm:max-w-md w-full">
                    <SheetHeader className="pb-4 border-b">
                        <SheetTitle className="flex items-center gap-2">
                            <History className="h-5 w-5 text-indigo-500" />
                            Device History
                        </SheetTitle>
                        <SheetDescription>
                            Timeline of lifecycle logs for this device.
                        </SheetDescription>
                    </SheetHeader>
                    {historyItemObj && (
                        <div className="py-4 space-y-4">
                            <div className="bg-slate-50 dark:bg-slate-900 p-3 rounded-lg border text-sm space-y-1">
                                <div><span className="font-semibold">Device:</span> {historyItemObj.name}</div>
                                <div><span className="font-semibold">Type:</span> {historyItemObj.type}</div>
                                <div><span className="font-semibold">SN:</span> <span className="font-mono">{historyItemObj.serialNumber}</span></div>
                                {historyItemObj.macAddress && <div><span className="font-semibold">MAC:</span> <span className="font-mono">{historyItemObj.macAddress}</span></div>}
                            </div>

                            <div className="relative border-l-2 border-slate-200 dark:border-slate-800 ml-4 pl-6 space-y-6">
                                {loadingLogs ? (
                                    <div className="flex items-center gap-2 py-4">
                                        <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                                        <span className="text-xs text-muted-foreground">Loading history...</span>
                                    </div>
                                ) : historyLogs.length === 0 ? (
                                    <div className="text-xs text-muted-foreground py-4">No history records found.</div>
                                ) : (
                                    historyLogs.map((log) => (
                                        <div key={log.id} className="relative">
                                            {/* Bullet dot */}
                                            <div className="absolute -left-[31px] top-1.5 w-4 h-4 rounded-full border bg-white dark:bg-slate-900 flex items-center justify-center">
                                                <div className="w-2 h-2 rounded-full bg-indigo-500" />
                                            </div>
                                            <div>
                                                <div className="flex items-center justify-between text-xs font-semibold mb-1">
                                                    <span className="text-foreground capitalize">{((log.toStatus || log.action || '').replace(/_/g, ' ')).toLowerCase()}</span>
                                                    <span className="text-muted-foreground font-normal">{new Date(log.createdAt).toLocaleString()}</span>
                                                </div>
                                                {(log.actionByUser || log.toUser || log.toBranch) && (
                                                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                                        {log.actionByUser && (
                                                            <Badge variant="outline" className="text-[10px] font-normal">
                                                                Action By: {log.actionByUser.name || log.actionByUser.email}
                                                            </Badge>
                                                        )}
                                                        {log.toUser && (
                                                            <Badge variant="secondary" className="text-[10px] font-normal bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                                                                Received / Assigned To: {log.toUser.name || log.toUser.email}
                                                            </Badge>
                                                        )}
                                                        {log.toBranch && (
                                                            <Badge variant="secondary" className="text-[10px] font-normal">
                                                                Branch: {log.toBranch.name}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                )}
                                                <div className="text-xs text-muted-foreground break-words">{log.note || 'No notes provided.'}</div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    )}
                </SheetContent>
            </Sheet>
            <ItemBatchesDialog
                open={Boolean(batchModalItem)}
                onOpenChange={(open) => {
                    if (!open) setBatchModalItem(null)
                }}
                item={batchModalItem}
                branches={branches}
                users={users}
                onBatchUpdated={fetchInventory}
            />
        </div>
    )
}
