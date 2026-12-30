"use client"

import { useState, useEffect, useMemo } from "react"
import { apiRequest } from "@/lib/api"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useBranch } from "@/contexts/BranchContext"
import { Loader2, History, Package, Search, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from "@/components/ui/dialog"

export function InventoryLifecycle() {
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [selectedItem, setSelectedItem] = useState<any | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [loadingBatchHistory, setLoadingBatchHistory] = useState(false)
  const { selectedBranchId } = useBranch()

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const params = new URLSearchParams({ includeLogs: "true" })
        if (selectedBranchId && String(selectedBranchId) !== "all") {
          params.set("branchId", String(selectedBranchId))
        }
        if (search.trim()) {
          params.set("search", search.trim())
        }
        const response = await apiRequest(`/inventory?${params.toString()}`)
        if (cancelled) return
        const list = Array.isArray(response)
          ? response
          : Array.isArray(response?.data)
            ? response.data
            : Array.isArray(response?.items)
              ? response.items
              : Array.isArray(response?.data?.items)
                ? response.data.items
                : []
        setItems(list)
      } catch (err) {
        console.error("Failed to fetch inventory lifecycle", err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, search.trim() ? 300 : 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [selectedBranchId, search])

  const normalizeIdentifier = (value: any) => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "")
  const searchTerm = search.toLowerCase().trim()
  const identifierSearch = normalizeIdentifier(search)
  const filteredItems = useMemo(() => items.filter(item => {
    if (statusFilter === "IN_STOCK" && !["IN_STOCK", "RETURNED", "REFURBISHED"].includes(item.status)) return false
    if (statusFilter === "ASSIGNED" && !(item.status?.startsWith("ASSIGNED_") || item.status === "INSTALLED_AT_CUSTOMER")) return false
    if (statusFilter === "FAULTY" && !["FAULTY", "DAMAGED"].includes(item.status)) return false

    if (!searchTerm) return true
    const customerName = `${item.customer?.lead?.firstName || ""} ${item.customer?.lead?.lastName || ""}`.trim()
    const searchable = [
      item.name,
      item.itemCode,
      item.itemGroup,
      item.unit,
      item.unitSymbol,
      item.batchNo,
      item.accountingBatchId ? `#${item.accountingBatchId}` : "",
      item.serialNumber,
      item.ponSerialNumber,
      item.macAddress,
      item.type,
      item.status,
      item.customer?.customerUniqueId,
      customerName,
      item.user?.name,
      item.user?.email,
      item.branch?.name,
    ].filter(Boolean).join(" ").toLowerCase()

    return searchable.includes(searchTerm)
      || (identifierSearch && normalizeIdentifier(item.batchNo).includes(identifierSearch))
      || (identifierSearch && normalizeIdentifier(item.serialNumber).includes(identifierSearch))
      || (identifierSearch && normalizeIdentifier(item.ponSerialNumber).includes(identifierSearch))
      || (identifierSearch && normalizeIdentifier(item.macAddress).includes(identifierSearch))
  }), [items, searchTerm, identifierSearch, statusFilter])

  useEffect(() => {
    setCurrentPage(1)
  }, [search, statusFilter, pageSize, selectedBranchId])

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredItems.slice(start, start + pageSize)
  }, [filteredItems, safePage, pageSize])

  const handleOpenHistory = async (item: any) => {
    setSelectedItem(item)
    setDialogOpen(true)
    if (item?.recordKind === "BATCH" && item?.batchId) {
      setLoadingBatchHistory(true)
      try {
        const res: any = await apiRequest(`/inventory/batches/${item.batchId}/logs`)
        if (Array.isArray(res?.logs)) {
          setSelectedItem((prev: any) => prev && prev.id === item.id ? { ...prev, logs: res.logs } : prev)
        }
      } catch {
      } finally {
        setLoadingBatchHistory(false)
      }
    }
  }

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto flex-1">
          <div className="relative sm:max-w-md w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search by name, code, type, sn, mac, customer, branch..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="ALL">All Statuses</option>
            <option value="IN_STOCK">In Stock</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="FAULTY">Faulty / Damaged</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center bg-muted/30 p-2 rounded-lg text-sm gap-4">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-emerald-500"></span> In Stock
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-blue-500"></span> Assigned
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-rose-500"></span> Faulty
          </div>
          <span className="text-xs text-muted-foreground font-medium pl-2 border-l">
            {filteredItems.length} item{filteredItems.length === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center p-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="text-center p-12 bg-muted/20 rounded-xl border-2 border-dashed">
          <Package className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
          <p className="text-muted-foreground">No inventory lifecycle data found.</p>
        </div>
      ) : (
        <div className="bg-card border rounded-xl overflow-hidden shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Device / Type</TableHead>
                <TableHead>Identifiers</TableHead>
                <TableHead>Current Location</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedItems.map(item => (
                <TableRow key={item.id} className="hover:bg-muted/30">
                  <TableCell className="font-medium">
                    <div className="flex flex-col gap-1">
                      <span>{item.name}</span>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                          {item.type}
                        </Badge>
                        {item.recordKind === "BATCH" && (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-mono">
                            Batch #{item.accountingBatchId}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {item.batchNo && <div>Batch: {item.batchNo}</div>}
                    <div>SN: {item.serialNumber || "-"}</div>
                    {item.ponSerialNumber && <div>PON: {item.ponSerialNumber}</div>}
                    {item.macAddress && <div>MAC: {item.macAddress}</div>}
                  </TableCell>
                  <TableCell className="text-sm">
                    {item.customer ? (
                      <div>
                        <div className="font-medium">{item.customer.customerUniqueId || `Customer #${item.customer.id}`}</div>
                        <div className="text-xs text-muted-foreground">
                          {`${item.customer.lead?.firstName || ""} ${item.customer.lead?.lastName || ""}`.trim() || "Customer Assigned"}
                        </div>
                      </div>
                    ) : item.user ? (
                      <div>
                        <div className="font-medium">{item.user.name || item.user.email}</div>
                        <div className="text-xs text-muted-foreground">Staff/User</div>
                      </div>
                    ) : item.branch ? (
                      <div>
                        <div className="font-medium">{item.branch.name}</div>
                        <div className="text-xs text-muted-foreground">Branch</div>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">Head office / stock</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={
                      item.status === 'IN_STOCK' ? 'success' : 
                      item.status?.startsWith('ASSIGNED_') || item.status === 'INSTALLED_AT_CUSTOMER' ? 'default' : 
                      item.status === 'FAULTY' ? 'destructive' : 'secondary'
                    }>
                      {(item.status || '').replace(/_/g, ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => handleOpenHistory(item)}
                      className="gap-2"
                    >
                      <History className="h-3.5 w-3.5" />
                      View History
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t bg-muted/20">
            <div className="text-xs text-muted-foreground">
              Showing {filteredItems.length === 0 ? 0 : (safePage - 1) * pageSize + 1} to {Math.min(safePage * pageSize, filteredItems.length)} of {filteredItems.length} rows
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage(1)} disabled={safePage <= 1}>
                <ChevronsLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={safePage <= 1}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-xs font-medium px-2">
                Page {safePage} of {totalPages}
              </span>
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages}>
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage(totalPages)} disabled={safePage >= totalPages}>
                <ChevronsRight className="h-4 w-4" />
              </Button>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="h-8 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value={25}>Show 25</option>
                <option value={50}>Show 50</option>
                <option value={100}>Show 100</option>
              </select>
            </div>
          </div>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              Device Lifecycle History
            </DialogTitle>
            <DialogDescription>
              Timeline tracking for {selectedItem?.name}{selectedItem?.batchNo ? ` (Batch: ${selectedItem.batchNo})` : ` (SN: ${selectedItem?.serialNumber || "N/A"})`}
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            <div className="max-h-[380px] overflow-y-auto pr-2 space-y-6 relative pl-6 before:absolute before:inset-y-0 before:left-2.5 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-700">
              {loadingBatchHistory ? (
                <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading full batch history...
                </div>
              ) : selectedItem?.logs && selectedItem.logs.length > 0 ? (
                selectedItem.logs.map((log: any, idx: number) => (
                  <div key={log.id} className="relative flex flex-col gap-1">
                    <div className="absolute -left-[20px] top-1.5 flex items-center justify-center w-3 h-3 rounded-full border border-background bg-primary">
                      <span className="w-1.5 h-1.5 rounded-full bg-background" />
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="font-bold text-sm">{(log.toStatus || log.action || '').replace(/_/g, ' ').toLowerCase()}</span>
                      <time className="text-[10px] text-muted-foreground">
                        {new Date(log.createdAt).toLocaleString()}
                      </time>
                    </div>
                    {(log.actionByUser || log.toUser || log.toBranch) && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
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
                    <div className="text-xs text-muted-foreground bg-muted/40 p-2.5 rounded border border-muted/50 mt-1 break-words">
                      {log.note || 'No notes left during this action.'}
                    </div>
                    {idx === 0 && (
                      <div className="mt-1">
                        <Badge variant="secondary" className="text-[9px] px-1 py-0 font-normal">
                          LATEST
                        </Badge>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="text-sm text-muted-foreground text-center py-6">
                  No tracking logs recorded yet.
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
