"use client"

import React, { useEffect, useMemo, useState } from "react"
import { apiRequest, getDynamicBaseUrl } from "@/lib/api"
import { compressImageFile } from "@/lib/imageCompression"
import { useAuth } from "@/contexts/AuthContext"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
  Check,
  CheckCircle2,
  ChevronsUpDown,
  Clock,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Lock,
  MapPin,
  Navigation,
  Package,
  Plus,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { toast } from "sonner"

type EligibleItem = {
  id: number
  type: string
  name: string
  model?: string | null
  serialNumber?: string | null
  macAddress?: string | null
  itemGroup?: string | null
  unit?: string | null
  unitSymbol?: string | null
  qty: number
  availableQty: number
  status: string
  branchId?: number | null
  branchName?: string
  isAssignedToMe?: boolean
}

type UsageRecord = {
  id: number
  inventoryItemId: number
  branchId: number | null
  branchName: string
  submittedById: number
  submittedBy?: { id: number; name?: string | null; email?: string | null } | null
  quantity: number
  title: string
  description?: string
  latitude: number | null
  longitude: number | null
  locationName?: string
  imageUrl?: string | null
  status: "PENDING" | "APPROVED" | "REJECTED"
  approvedById?: number | null
  approvedBy?: { id: number; name?: string | null; email?: string | null } | null
  approvedAt?: string | null
  approvalNote?: string
  createdAt: string
  item?: {
    id: number
    type: string
    name?: string | null
    model?: string | null
    serialNumber?: string | null
    macAddress?: string | null
    unitSymbol?: string | null
    qty?: number
    availableQty?: number
  } | null
}

function resolveUploadUrl(url?: string | null): string {
  if (!url) return ""
  if (/^https?:\/\//i.test(url)) return url
  const base = getDynamicBaseUrl().replace(/\/+$/, "")
  return `${base}${url.startsWith("/") ? "" : "/"}${url}`
}

export function ItemUsageRecordsView() {
  const { user } = useAuth()
  const [records, setRecords] = useState<UsageRecord[]>([])
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, approvedQty: 0 })
  const [eligibleItems, setEligibleItems] = useState<EligibleItem[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<string>("ALL")
  const [search, setSearch] = useState("")

  // Submit modal state
  const [submitOpen, setSubmitOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [itemPickerOpen, setItemPickerOpen] = useState(false)
  const [itemSearch, setItemSearch] = useState("")
  const [selectedItemId, setSelectedItemId] = useState<string>("")
  const [quantity, setQuantity] = useState<string>("1")
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [locationName, setLocationName] = useState("")
  const [latitude, setLatitude] = useState("")
  const [longitude, setLongitude] = useState("")
  const [gettingGps, setGettingGps] = useState(false)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [compressionInfo, setCompressionInfo] = useState<string>("")
  const [compressing, setCompressing] = useState(false)

  // Approve / Reject modal state
  const [actionTarget, setActionTarget] = useState<{ record: UsageRecord; mode: "approve" | "reject" } | null>(null)
  const [approvalNote, setApprovalNote] = useState("")
  const [processingAction, setProcessingAction] = useState(false)

  // Image preview modal
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null)

  // Return / Status / Reassign modal (only for Admin, Global Support, Branch Admin, Inventory users)
  const [manageItemTarget, setManageItemTarget] = useState<UsageRecord | null>(null)
  const [manageMode, setManageMode] = useState<"STATUS" | "REASSIGN">("STATUS")
  const [manageStatus, setManageStatus] = useState<string>("FAULTY")
  const [manageBranchId, setManageBranchId] = useState<string>("")
  const [manageUserId, setManageUserId] = useState<string>("")
  const [manageNote, setManageNote] = useState<string>("")
  const [managingItem, setManagingItem] = useState(false)
  const [branches, setBranches] = useState<Array<{ id: number; name: string }>>([])
  const [staffUsers, setStaffUsers] = useState<Array<{ id: number; name?: string; email?: string }>>([])

  const canApprove = useMemo(() => {
    const roleLower = String(typeof user?.role === "string" ? user.role : (user?.role as any)?.name || "").toLowerCase()
    const perms: string[] = Array.isArray((user as any)?.permissions) ? (user as any).permissions : []
    return (
      perms.includes("inventory_usage_approve") ||
      perms.includes("inventory_manage") ||
      ["administrator", "admin", "super admin", "superadmin", "isp_admin", "global manager", "global support", "branch admin"].includes(roleLower) ||
      roleLower.startsWith("global") ||
      roleLower.includes("inventory")
    )
  }, [user])

  const loadData = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (statusFilter !== "ALL") params.set("status", statusFilter)
      if (search.trim()) params.set("search", search.trim())
      const [recRes, itemRes] = await Promise.all([
        apiRequest<any>(`/inventory/usage-records?${params.toString()}`),
        apiRequest<any>("/inventory/usage-records/eligible-items").catch(() => ({ items: [] })),
      ])
      setRecords(Array.isArray(recRes?.records) ? recRes.records : [])
      if (recRes?.stats) setStats(recRes.stats)
      setEligibleItems(Array.isArray(itemRes?.items) ? itemRes.items : [])
    } catch (err: any) {
      toast.error(err?.message || "Failed to load item usage records")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!canApprove) return
    apiRequest<any>("/branches").then(d => setBranches(Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [])).catch(() => {})
    apiRequest<any>("/users").then(d => {
      const list = Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : []
      setStaffUsers(list.filter((u: any) => String(u?.role?.name || u?.role || "").toLowerCase() !== "customer"))
    }).catch(() => {})
  }, [canApprove])

  const handleManageItemSubmit = async () => {
    if (!manageItemTarget) return
    setManagingItem(true)
    try {
      if (manageMode === "STATUS") {
        await apiRequest(`/inventory/${manageItemTarget.inventoryItemId}/return`, {
          method: "PUT",
          body: JSON.stringify({
            status: manageStatus,
            ...(manageBranchId ? { toBranchId: Number(manageBranchId) } : {}),
            note: manageNote.trim() || `Updated from Usage Record #${manageItemTarget.id}`,
          }),
        })
        toast.success(`Item status updated to ${manageStatus}`)
      } else {
        if (!manageBranchId && !manageUserId) {
          toast.error("Please select a branch or staff user to reassign")
          setManagingItem(false)
          return
        }
        await apiRequest(`/inventory/${manageItemTarget.inventoryItemId}/assign`, {
          method: "PUT",
          body: JSON.stringify({
            ...(manageBranchId ? { branchId: Number(manageBranchId) } : {}),
            ...(manageUserId ? { userId: Number(manageUserId) } : {}),
            qty: 1,
            note: manageNote.trim() || `Reassigned from Usage Record #${manageItemTarget.id}`,
          }),
        })
        toast.success("Item reassigned successfully")
      }
      setManageItemTarget(null)
      setManageNote("")
      await loadData()
    } catch (err: any) {
      toast.error(err?.message || "Failed to update item")
    } finally {
      setManagingItem(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData()
    }, search ? 250 : 0)
    return () => clearTimeout(timer)
  }, [statusFilter, search])

  const filteredEligibleItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase()
    if (!q) return eligibleItems
    return eligibleItems.filter((it) =>
      `${it.name} ${it.type} ${it.serialNumber || ""} ${it.model || ""} ${it.branchName || ""}`.toLowerCase().includes(q)
    )
  }, [eligibleItems, itemSearch])

  const selectedItem = useMemo(
    () => eligibleItems.find((i) => String(i.id) === selectedItemId) || null,
    [eligibleItems, selectedItemId]
  )

  const handleUseCurrentGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("GPS geolocation is not supported in this browser")
      return
    }
    setGettingGps(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6))
        setLongitude(pos.coords.longitude.toFixed(6))
        setGettingGps(false)
        toast.success("GPS coordinates captured")
      },
      (err) => {
        setGettingGps(false)
        toast.error(err.message || "Unable to fetch GPS location")
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) {
      setImageFile(null)
      setImagePreview(null)
      setCompressionInfo("")
      return
    }
    setCompressing(true)
    try {
      const result = await compressImageFile(file, { maxDimension: 1280, quality: 0.72 })
      setImageFile(result.file)
      const origKb = Math.max(1, Math.round(result.originalSize / 1024))
      const compKb = Math.max(1, Math.round(result.compressedSize / 1024))
      setCompressionInfo(
        result.compressedSize < result.originalSize
          ? `Auto-compressed: ${origKb} KB → ${compKb} KB`
          : `Size: ${compKb} KB`
      )
      const url = URL.createObjectURL(result.file)
      setImagePreview(url)
    } finally {
      setCompressing(false)
    }
  }

  const resetSubmitForm = () => {
    setSelectedItemId("")
    setItemSearch("")
    setQuantity("1")
    setTitle("")
    setDescription("")
    setLocationName("")
    setLatitude("")
    setLongitude("")
    setImageFile(null)
    setImagePreview(null)
    setCompressionInfo("")
  }

  const handleSubmitUsage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedItemId) {
      toast.error("Please select an item")
      return
    }
    if (!title.trim()) {
      toast.error("Please enter a usage title")
      return
    }
    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append("inventoryItemId", selectedItemId)
      formData.append("quantity", String(Math.max(1, parseInt(quantity, 10) || 1)))
      formData.append("title", title.trim())
      if (description.trim()) formData.append("description", description.trim())
      if (locationName.trim()) formData.append("locationName", locationName.trim())
      if (latitude.trim()) formData.append("latitude", latitude.trim())
      if (longitude.trim()) formData.append("longitude", longitude.trim())
      if (imageFile) formData.append("image", imageFile)

      await apiRequest("/inventory/usage-records", {
        method: "POST",
        body: formData,
      })

      toast.success("Item usage submitted for branch approval")
      setSubmitOpen(false)
      resetSubmitForm()
      await loadData()
    } catch (err: any) {
      toast.error(err?.message || "Failed to submit item usage")
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmAction = async () => {
    if (!actionTarget) return
    setProcessingAction(true)
    try {
      const endpoint =
        actionTarget.mode === "approve"
          ? `/inventory/usage-records/${actionTarget.record.id}/approve`
          : `/inventory/usage-records/${actionTarget.record.id}/reject`
      await apiRequest(endpoint, {
        method: "PUT",
        body: JSON.stringify({ approvalNote: approvalNote.trim() || undefined }),
      })
      toast.success(
        actionTarget.mode === "approve"
          ? "Usage approved and stock deducted"
          : "Usage record rejected"
      )
      setActionTarget(null)
      setApprovalNote("")
      await loadData()
    } catch (err: any) {
      toast.error(err?.message || "Failed to process usage record")
    } finally {
      setProcessingAction(false)
    }
  }

  const renderStatusBadge = (status: string) => {
    if (status === "APPROVED") {
      return (
        <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
          <CheckCircle2 className="h-3 w-3 mr-1" /> Approved
        </Badge>
      )
    }
    if (status === "REJECTED") {
      return (
        <Badge className="bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30">
          <XCircle className="h-3 w-3 mr-1" /> Rejected
        </Badge>
      )
    }
    return (
      <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30">
        <Clock className="h-3 w-3 mr-1" /> Pending Approval
      </Badge>
    )
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <CardContainer title="Total Usage Entries">
          <div className="text-2xl font-bold">{stats.total}</div>
          <p className="text-xs text-muted-foreground mt-1">All submitted field records</p>
        </CardContainer>
        <CardContainer title="Pending Approval">
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{stats.pending}</div>
          <p className="text-xs text-muted-foreground mt-1">Awaiting branch/admin approval</p>
        </CardContainer>
        <CardContainer title="Approved & Deducted">
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{stats.approved}</div>
          <p className="text-xs text-muted-foreground mt-1">{stats.approvedQty} total unit(s) deducted</p>
        </CardContainer>
        <CardContainer title="Rejected">
          <div className="text-2xl font-bold text-rose-600 dark:text-rose-400">{stats.rejected}</div>
          <p className="text-xs text-muted-foreground mt-1">Stock unchanged</p>
        </CardContainer>
      </div>

      {/* Main List */}
      <CardContainer
        title="Field & Branch Item Usage Records"
        description="Track where OLT, bamboo, poles, or devices were installed. Stock is deducted only after branch approval."
        actions={[
          {
            label: "Record Item Used",
            onClick: () => setSubmitOpen(true),
            icon: <Plus className="h-4 w-4" />,
          },
        ]}
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, item, serial, location, or staff..."
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="PENDING">Pending Approval</SelectItem>
                <SelectItem value="APPROVED">Approved</SelectItem>
                <SelectItem value="REJECTED">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
            </div>
          ) : records.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              No item usage records found. Click &ldquo;Record Item Used&rdquo; to log field usage.
            </div>
          ) : (
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item & Qty</TableHead>
                    <TableHead>Usage Title & Description</TableHead>
                    <TableHead>Location (Lat / Lon)</TableHead>
                    <TableHead>Photo</TableHead>
                    <TableHead>Staff / Branch</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((rec) => {
                    const hasGps = rec.latitude !== null && rec.longitude !== null
                    const imgSrc = resolveUploadUrl(rec.imageUrl)
                    return (
                      <TableRow key={rec.id}>
                        <TableCell className="align-top min-w-[170px]">
                          <div className="font-medium flex items-center gap-1.5">
                            <Package className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span>{rec.item?.name || `Item #${rec.inventoryItemId}`}</span>
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {rec.item?.type || "DEVICE"}
                            {rec.item?.serialNumber ? ` • SN: ${rec.item.serialNumber}` : ""}
                          </div>
                          <Badge variant="secondary" className="mt-1 text-[11px]">
                            Qty Used: {rec.quantity} {rec.item?.unitSymbol || "unit"}
                          </Badge>
                        </TableCell>
                        <TableCell className="align-top min-w-[200px]">
                          <div className="font-medium">{rec.title}</div>
                          {rec.description && (
                            <p className="text-xs text-muted-foreground mt-0.5 whitespace-pre-line">
                              {rec.description}
                            </p>
                          )}
                          <div className="text-[11px] text-muted-foreground mt-1">
                            {new Date(rec.createdAt).toLocaleString()}
                          </div>
                        </TableCell>
                        <TableCell className="align-top min-w-[170px]">
                          {rec.locationName && (
                            <div className="text-xs font-medium flex items-center gap-1">
                              <MapPin className="h-3 w-3 text-rose-500 shrink-0" />
                              <span>{rec.locationName}</span>
                            </div>
                          )}
                          {hasGps ? (
                            <a
                              href={`https://maps.google.com/?q=${rec.latitude},${rec.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-0.5"
                            >
                              {rec.latitude?.toFixed(5)}, {rec.longitude?.toFixed(5)}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            !rec.locationName && <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="align-top">
                          {imgSrc ? (
                            <button
                              type="button"
                              onClick={() => setPreviewImage({ url: imgSrc, title: rec.title })}
                              className="group relative h-12 w-12 rounded border overflow-hidden hover:opacity-90"
                              title="Click to preview photo"
                            >
                              <img src={imgSrc} alt={rec.title} className="h-full w-full object-cover" />
                            </button>
                          ) : (
                            <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                              <ImageIcon className="h-3.5 w-3.5 opacity-50" /> None
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="align-top min-w-[140px]">
                          <div className="text-sm font-medium">{rec.submittedBy?.name || `User #${rec.submittedById}`}</div>
                          <div className="text-xs text-muted-foreground">{rec.branchName}</div>
                        </TableCell>
                        <TableCell className="align-top min-w-[150px]">
                          {renderStatusBadge(rec.status)}
                          {rec.approvedBy && (
                            <div className="text-[11px] text-muted-foreground mt-1">
                              By: {rec.approvedBy.name || rec.approvedBy.email}
                            </div>
                          )}
                          {rec.approvalNote && (
                            <div className="text-[11px] text-muted-foreground italic mt-0.5">
                              &ldquo;{rec.approvalNote}&rdquo;
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="align-top text-right">
                          {rec.status === "PENDING" && canApprove ? (
                            <div className="flex justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="default"
                                className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700"
                                onClick={() => {
                                  setApprovalNote("")
                                  setActionTarget({ record: rec, mode: "approve" })
                                }}
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                className="h-7 px-2.5 text-xs"
                                onClick={() => {
                                  setApprovalNote("")
                                  setActionTarget({ record: rec, mode: "reject" })
                                }}
                              >
                                Reject
                              </Button>
                            </div>
                          ) : rec.status === "APPROVED" ? (
                            canApprove ? (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2.5 text-xs gap-1"
                                onClick={() => {
                                  setManageMode("STATUS")
                                  setManageStatus("FAULTY")
                                  setManageBranchId(rec.branchId ? String(rec.branchId) : "")
                                  setManageUserId("")
                                  setManageNote("")
                                  setManageItemTarget(rec)
                                }}
                              >
                                <RotateCcw className="h-3 w-3" />
                                Return / Status
                              </Button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                <Lock className="h-3 w-3" /> Locked
                              </span>
                            )
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </CardContainer>

      {/* Submit Usage Dialog */}
      <Dialog open={submitOpen} onOpenChange={setSubmitOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Record Item Used in Field</DialogTitle>
            <DialogDescription>
              Log where an assigned device, bamboo, pole, or OLT was used. Branch approval will deduct it from stock.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitUsage} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Search & Select Assigned Item *</Label>
              <Popover open={itemPickerOpen} onOpenChange={setItemPickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={itemPickerOpen}
                    className="w-full justify-between font-normal"
                  >
                    <span className="truncate">
                      {selectedItem
                        ? `${selectedItem.name || selectedItem.type}${selectedItem.serialNumber ? ` (${selectedItem.serialNumber})` : ""} — Avail: ${selectedItem.availableQty} [${selectedItem.branchName}]`
                        : "Search & select item..."}
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[460px] max-w-[90vw] p-2" align="start">
                  <div className="flex items-center border-b px-2 pb-2 mb-1.5">
                    <Search className="h-4 w-4 mr-2 text-muted-foreground shrink-0" />
                    <input
                      value={itemSearch}
                      onChange={(e) => setItemSearch(e.target.value)}
                      placeholder="Type item name, serial, type, or branch..."
                      className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                      autoFocus
                    />
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-0.5">
                    {filteredEligibleItems.length === 0 ? (
                      <div className="p-3 text-center text-xs text-muted-foreground">No available items found</div>
                    ) : (
                      filteredEligibleItems.map((it) => {
                        const isSelected = String(it.id) === selectedItemId
                        return (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => {
                              setSelectedItemId(String(it.id))
                              setQuantity("1")
                              setItemPickerOpen(false)
                            }}
                            className={`flex w-full items-center justify-between rounded px-2.5 py-2 text-left text-sm hover:bg-accent ${
                              isSelected ? "bg-accent font-medium" : ""
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <div className="truncate">
                                {it.name || it.type} {it.serialNumber ? `(${it.serialNumber})` : ""}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {it.type} • Avail: {it.availableQty} • {it.branchName}
                              </div>
                            </div>
                            {isSelected && <Check className="h-4 w-4 text-primary shrink-0" />}
                          </button>
                        )
                      })
                    )}
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <Label>Title *</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Bamboo Pole #14 / POP OLT"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Quantity Used *</Label>
                <Input
                  type="number"
                  min={1}
                  max={selectedItem?.availableQty || 9999}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Description / Notes</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Where and how this item was installed..."
                rows={2}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Location / Pole / Area Name</Label>
              <Input
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="e.g. Charikot Bazar Chowk Pole #4"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>GPS Coordinates (Latitude / Longitude)</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1"
                  onClick={handleUseCurrentGps}
                  disabled={gettingGps}
                >
                  {gettingGps ? <Loader2 className="h-3 w-3 animate-spin" /> : <Navigation className="h-3 w-3" />}
                  Use Current GPS
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="number"
                  step="any"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="Latitude (e.g. 27.7172)"
                />
                <Input
                  type="number"
                  step="any"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="Longitude (e.g. 85.3240)"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Site Photo (Optional — Auto-Compressed)</Label>
              <Input type="file" accept="image/*" onChange={handleFileChange} disabled={compressing} />
              {compressing && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" /> Compressing image...
                </p>
              )}
              {compressionInfo && <p className="text-xs text-emerald-600 dark:text-emerald-400">{compressionInfo}</p>}
              {imagePreview && (
                <img src={imagePreview} alt="Preview" className="h-28 w-auto rounded border object-cover mt-1" />
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSubmitOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || compressing}>
                {submitting && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
                Submit for Approval
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Approve / Reject Confirmation Dialog */}
      <Dialog open={Boolean(actionTarget)} onOpenChange={(open) => !open && setActionTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionTarget?.mode === "approve" ? "Approve Usage & Deduct Stock" : "Reject Usage Record"}
            </DialogTitle>
            <DialogDescription>
              {actionTarget?.mode === "approve"
                ? `Approving "${actionTarget?.record.title}" will deduct ${actionTarget?.record.quantity} unit(s) from "${actionTarget?.record.item?.name || "item"}" available stock.`
                : `Rejecting "${actionTarget?.record.title}" will keep stock unchanged.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Approval / Rejection Note (Optional)</Label>
            <Textarea
              value={approvalNote}
              onChange={(e) => setApprovalNote(e.target.value)}
              placeholder={actionTarget?.mode === "approve" ? "Verified at site..." : "Reason for rejection..."}
              rows={2}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionTarget(null)}>
              Cancel
            </Button>
            <Button
              variant={actionTarget?.mode === "approve" ? "default" : "destructive"}
              onClick={handleConfirmAction}
              disabled={processingAction}
            >
              {processingAction && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
              {actionTarget?.mode === "approve" ? "Confirm Approve & Deduct" : "Confirm Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Image Preview Dialog */}
      <Dialog open={Boolean(previewImage)} onOpenChange={(open) => !open && setPreviewImage(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{previewImage?.title || "Site Photo"}</DialogTitle>
          </DialogHeader>
          {previewImage && (
            <img src={previewImage.url} alt={previewImage.title} className="w-full max-h-[70vh] object-contain rounded" />
          )}
        </DialogContent>
      </Dialog>

      {/* Privileged Return / Status / Reassign Dialog */}
      <Dialog open={Boolean(manageItemTarget)} onOpenChange={(open) => !open && setManageItemTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Return, Reassign, or Update Item Status</DialogTitle>
            <DialogDescription>
              {manageItemTarget?.item?.name || "Item"} {manageItemTarget?.item?.serialNumber ? `(${manageItemTarget.item.serialNumber})` : ""} — Allowed for Admin, Global Support, Branch Admin, and Inventory users.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={manageMode === "STATUS" ? "default" : "outline"}
                onClick={() => setManageMode("STATUS")}
                size="sm"
              >
                Return / Mark Status
              </Button>
              <Button
                type="button"
                variant={manageMode === "REASSIGN" ? "default" : "outline"}
                onClick={() => setManageMode("REASSIGN")}
                size="sm"
              >
                Reassign Item
              </Button>
            </div>

            {manageMode === "STATUS" ? (
              <>
                <div className="space-y-1.5">
                  <Label>New Item Status</Label>
                  <Select value={manageStatus} onValueChange={setManageStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FAULTY">Faulty</SelectItem>
                      <SelectItem value="DAMAGED">Damaged</SelectItem>
                      <SelectItem value="REFURBISHED">Refurbished</SelectItem>
                      <SelectItem value="SCRAPPED">Scrapped</SelectItem>
                      <SelectItem value="ASSIGNED_TO_BRANCH">Return to Branch Stock</SelectItem>
                      <SelectItem value="IN_STOCK">Return to Head Office Stock</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {manageStatus === "ASSIGNED_TO_BRANCH" && (
                  <div className="space-y-1.5">
                    <Label>Target Branch</Label>
                    <Select value={manageBranchId} onValueChange={setManageBranchId}>
                      <SelectTrigger><SelectValue placeholder="Keep current branch" /></SelectTrigger>
                      <SelectContent>
                        {branches.map((b) => (
                          <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label>Reassign to Branch</Label>
                  <Select value={manageBranchId} onValueChange={setManageBranchId}>
                    <SelectTrigger><SelectValue placeholder="Select branch (optional)" /></SelectTrigger>
                    <SelectContent>
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Reassign to Staff User (Optional)</Label>
                  <Select value={manageUserId} onValueChange={setManageUserId}>
                    <SelectTrigger><SelectValue placeholder="Select staff user (optional)" /></SelectTrigger>
                    <SelectContent>
                      {staffUsers.map((u) => (
                        <SelectItem key={u.id} value={String(u.id)}>{u.name || u.email}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <Label>Note / Reason</Label>
              <Textarea
                value={manageNote}
                onChange={(e) => setManageNote(e.target.value)}
                placeholder="Reason for return, fault, damage, or reassignment..."
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setManageItemTarget(null)}>Cancel</Button>
            <Button onClick={handleManageItemSubmit} disabled={managingItem}>
              {managingItem && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
