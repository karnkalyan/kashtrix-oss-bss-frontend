"use client"

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import toast from "react-hot-toast"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { apiRequest } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { SearchableSelect } from "@/components/ui/searchable-select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  Loader2,
  Printer,
  Search,
} from "lucide-react"

export default function StockReceivePage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [receiving, setReceiving] = useState(false)
  const [rows, setRows] = useState<any[]>([])
  const [staffUsers, setStaffUsers] = useState<Array<{ id: number; name?: string | null; email?: string | null }>>([])
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [periodFilter, setPeriodFilter] = useState("THIS_YEAR")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)

  const [selected, setSelected] = useState<any | null>(null)
  const [receiveQtys, setReceiveQtys] = useState<Record<number, number>>({})
  const [selectedItemIds, setSelectedItemIds] = useState<Set<number>>(new Set())
  const [receivedById, setReceivedById] = useState<string>("")
  const [receiveRemarks, setReceiveRemarks] = useState("")
  const printRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    apiRequest<any>("/inventory/stock-flow/context", { suppressToast: true })
      .then((ctx) => {
        if (Array.isArray(ctx?.users)) setStaffUsers(ctx.users)
      })
      .catch(() => {})
  }, [])

  const loadReceives = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (statusFilter !== "ALL") params.set("status", statusFilter)
      if (periodFilter !== "ALL") params.set("period", periodFilter)
      if (search.trim()) params.set("search", search.trim())
      const res = await apiRequest<any>(`/inventory/stock-receives?${params.toString()}`)
      setRows(Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []))
    } catch (e: any) {
      toast.error(e.message || "Failed to load incoming stock transfers")
    } finally {
      setLoading(false)
    }
  }, [statusFilter, periodFilter, search])

  useEffect(() => {
    loadReceives()
  }, [loadReceives])

  useEffect(() => {
    setCurrentPage(1)
  }, [search, statusFilter, periodFilter, pageSize])

  const openDetailsModal = (row: any) => {
    setSelected(row)
    const qtyMap: Record<number, number> = {}
    const checkedSet = new Set<number>()
    for (const it of row.items || []) {
      const issued = Number(it.issueQty ?? 0)
      const already = Number(it.receivedQty ?? 0)
      const remaining = Math.max(0, issued - already)
      qtyMap[Number(it.id)] = row.status === "Received" ? already : remaining
      if (remaining > 0) checkedSet.add(Number(it.id))
    }
    setReceiveQtys(qtyMap)
    setSelectedItemIds(checkedSet)
    setReceivedById(row.receivedById ? String(row.receivedById) : (user?.id ? String(user.id) : ""))
    setReceiveRemarks(row.receiveRemarks || "")
  }

  const handleConfirmReceive = async (receiveAllDirect = false) => {
    if (!selected) return
    try {
      setReceiving(true)
      const receiverObj = staffUsers.find((u) => String(u.id) === String(receivedById))
      const itemsPayload = (selected.items || []).map((it: any) => {
        const idNum = Number(it.id)
        const issued = Number(it.issueQty ?? 0)
        const already = Number(it.receivedQty ?? 0)
        const remaining = Math.max(0, issued - already)
        const isChecked = receiveAllDirect ? remaining > 0 : selectedItemIds.has(idNum)
        return {
          id: idNum,
          selected: isChecked,
          receivedQty: receiveAllDirect ? remaining : Number(receiveQtys[idNum] ?? remaining),
        }
      })
      if (!itemsPayload.some((x: any) => x.selected && x.receivedQty > 0)) {
        toast.error("Please check at least one pending item with Receive Qty > 0")
        setReceiving(false)
        return
      }
      const res = await apiRequest<any>(`/inventory/stock-issues/${selected.id}/receive`, {
        method: "POST",
        body: JSON.stringify({
          receivedById: receivedById ? Number(receivedById) : undefined,
          receivedByName: receiverObj ? (receiverObj.name || receiverObj.email) : undefined,
          receiveRemarks: receiveRemarks.trim() || undefined,
          items: itemsPayload,
        }),
      })
      toast.success(res?.message || "Stock received and credited to branch stock!")
      setSelected(null)
      await loadReceives()
    } catch (e: any) {
      toast.error(e.message || "Failed to confirm stock receipt")
    } finally {
      setReceiving(false)
    }
  }

  const handlePrint = () => {
    if (!printRef.current) return
    const w = window.open("", "_blank", "width=900,height=700")
    if (!w) return
    w.document.write(`
      <html>
        <head>
          <title>${selected?.issueNo || "Stock Receive"}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 28px; color: #111827; }
            .center { text-align: center; }
            table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px; }
            th, td { border: 1px solid #e5e7eb; padding: 8px 10px; text-align: left; }
            th { background: #f8fafc; }
          </style>
        </head>
        <body>${printRef.current.innerHTML}</body>
      </html>
    `)
    w.document.close()
    w.focus()
    w.print()
  }

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return rows.slice(start, start + pageSize)
  }, [rows, safePage, pageSize])

  return (
    <DashboardLayout>
      <div className="w-full space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
          <div>
            <div className="text-xs text-muted-foreground">Inventory Management</div>
            <h1 className="text-2xl font-bold tracking-tight">Stock Receive</h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice no, from/to branch, receiver, remarks..."
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-medium">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="ALL">All</option>
              <option value="InTransit">InTransit</option>
              <option value="Partially Received">Partially Received</option>
              <option value="Received">Received</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-medium">Period:</span>
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="THIS_YEAR">This Year</option>
              <option value="THIS_MONTH">This Month</option>
              <option value="ALL">All Time</option>
            </select>
          </div>
        </div>

        <div className="bg-card border rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead>Invoice No</TableHead>
                  <TableHead>Date (BS / AD)</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>From</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Receive By</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Remarks</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-12">
                      <Loader2 className="h-7 w-7 animate-spin mx-auto text-primary" />
                    </TableCell>
                  </TableRow>
                ) : paginatedRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-12 text-muted-foreground">
                      No incoming or received stock transfers found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedRows.map((row) => (
                    <TableRow key={row.id} className="hover:bg-muted/30">
                      <TableCell className="font-mono text-xs font-semibold text-primary">
                        <button type="button" onClick={() => openDetailsModal(row)} className="hover:underline">
                          {row.issueNo}
                        </button>
                      </TableCell>
                      <TableCell className="font-mono text-xs whitespace-nowrap">
                        {row.dateBs} / {row.dateAd}
                      </TableCell>
                      <TableCell className="text-xs font-semibold">
                        {row.totalQty || "-"}
                      </TableCell>
                      <TableCell className="text-xs">{(row.from?.tags || []).join(" / ") || "-"}</TableCell>
                      <TableCell className="text-xs">{(row.to?.tags || []).join(" / ") || "-"}</TableCell>
                      <TableCell className="text-xs">{row.receivedByName || "-"}</TableCell>
                      <TableCell>
                        {row.status === "Received" ? (
                          <Badge className="bg-emerald-600 text-white">Received</Badge>
                        ) : row.status === "Partially Received" ? (
                          <Badge className="bg-sky-600 text-white">Partially Received</Badge>
                        ) : (
                          <Badge className="bg-amber-500 text-white">{row.status}</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                        {row.remarks || "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        {row.status === "InTransit" || row.status === "Partially Received" ? (
                          <Button
                            size="sm"
                            onClick={() => openDetailsModal(row)}
                            className="gap-1.5 bg-sky-600 hover:bg-sky-700 text-white"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Receive Stock
                          </Button>
                        ) : (
                          <Button variant="outline" size="sm" onClick={() => openDetailsModal(row)} className="gap-1.5">
                            <Eye className="h-3.5 w-3.5" />
                            Details
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t bg-muted/20">
            <div className="text-xs text-muted-foreground">
              Showing {paginatedRows.length} of {rows.length} rows
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage(1)} disabled={safePage <= 1}>
                <ChevronsLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-xs font-medium px-2">
                Page {safePage} of {totalPages}
              </span>
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages}>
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

        <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
          <DialogContent className="sm:max-w-[900px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center justify-between pr-6">
                <div>
                  <DialogTitle>{selected?.issueNo}</DialogTitle>
                  <DialogDescription>Select items to approve as received or receive all in one click</DialogDescription>
                </div>
                <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1.5">
                  <Printer className="h-4 w-4" />
                  Print
                </Button>
              </div>
            </DialogHeader>

            {selected && (() => {
              const isActionable = selected.status === "InTransit" || selected.status === "Partially Received"
              const pendingItems = (selected.items || []).filter((it: any) => Number(it.issueQty || 0) > Number(it.receivedQty || 0))
              const allPendingSelected = pendingItems.length > 0 && pendingItems.every((it: any) => selectedItemIds.has(Number(it.id)))
              return (
              <div className="space-y-4">
                <div ref={printRef} className="p-4 border rounded-lg bg-white text-slate-900 space-y-5">
                  <div className="center text-center">
                    <h1 className="text-xl font-bold">{selected.companyInfo?.companyName || "ISP Company"}</h1>
                    {(selected.companyInfo?.address || selected.companyInfo?.phoneNumber) && (
                      <div className="text-xs text-slate-500">
                        {[
                          selected.companyInfo?.address,
                          selected.companyInfo?.phoneNumber ? `Ph: ${selected.companyInfo.phoneNumber}` : "",
                        ]
                          .filter(Boolean)
                          .join(" | ")}
                      </div>
                    )}
                    <h2 className="mt-3 text-xs font-bold tracking-[0.2em] uppercase">STOCK RECEIVE</h2>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-xs border-t pt-3">
                    <div className="space-y-1">
                      <div><span className="font-semibold">Document No:</span> {selected.issueNo}</div>
                      <div><span className="font-semibold">From Branch:</span> {selected.from?.branchName || "-"}</div>
                      <div><span className="font-semibold">Destination Branch:</span> {selected.to?.branchName || "-"}</div>
                      <div><span className="font-semibold">Receive Status:</span> {selected.status}</div>
                      {selected.handledByName && (
                        <div><span className="font-semibold">Handled By:</span> {selected.handledByName}</div>
                      )}
                    </div>
                    <div className="space-y-1 text-right">
                      <div><span className="font-semibold">Date (AD):</span> {selected.dateAd}</div>
                      <div><span className="font-semibold">Date (BS):</span> {selected.dateBs}</div>
                      {selected.receivedByName && (
                        <div><span className="font-semibold">Received By:</span> {selected.receivedByName}</div>
                      )}
                    </div>
                  </div>

                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50">
                        {isActionable && (
                          <th className="border p-2 text-center w-[40px]">
                            <Checkbox
                              checked={allPendingSelected}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setSelectedItemIds(new Set(pendingItems.map((it: any) => Number(it.id))))
                                } else {
                                  setSelectedItemIds(new Set())
                                }
                              }}
                              aria-label="Select all pending items"
                            />
                          </th>
                        )}
                        <th className="border p-2 text-left">SN</th>
                        <th className="border p-2 text-left">ITEM</th>
                        <th className="border p-2 text-left">BATCH</th>
                        <th className="border p-2 text-right">ISSUED</th>
                        <th className="border p-2 text-right">RECEIVED</th>
                        {isActionable && <th className="border p-2 text-right">RECEIVE NOW</th>}
                        <th className="border p-2 text-left">UNIT</th>
                        <th className="border p-2 text-left">STATUS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selected.items || []).map((it: any, idx: number) => {
                        const idNum = Number(it.id)
                        const issued = Number(it.issueQty || 0)
                        const already = Number(it.receivedQty || 0)
                        const remaining = Math.max(0, issued - already)
                        const itemDone = remaining <= 0
                        const isChecked = selectedItemIds.has(idNum)
                        return (
                        <tr key={it.id || idx} className={itemDone ? "bg-emerald-50/40" : ""}>
                          {isActionable && (
                            <td className="border p-2 text-center">
                              <Checkbox
                                checked={itemDone ? true : isChecked}
                                disabled={itemDone}
                                onCheckedChange={(checked) => {
                                  setSelectedItemIds((prev) => {
                                    const next = new Set(prev)
                                    if (checked) next.add(idNum)
                                    else next.delete(idNum)
                                    return next
                                  })
                                }}
                                aria-label={`Select ${it.itemName}`}
                              />
                            </td>
                          )}
                          <td className="border p-2">{idx + 1}</td>
                          <td className="border p-2 text-sky-700 font-medium">{it.itemName}</td>
                          <td className="border p-2 font-mono">{it.batchInfo || it.itemCode || "-"}</td>
                          <td className="border p-2 text-right font-semibold">{issued}</td>
                          <td className="border p-2 text-right font-mono">{already}</td>
                          {isActionable && (
                            <td className="border p-1.5 text-right w-[110px]">
                              {itemDone ? (
                                <span className="text-emerald-700 font-semibold text-[11px]">Done</span>
                              ) : (
                                <Input
                                  type="number"
                                  min="0"
                                  max={remaining}
                                  disabled={!isChecked}
                                  value={receiveQtys[idNum] ?? remaining}
                                  onChange={(e) =>
                                    setReceiveQtys((prev) => ({
                                      ...prev,
                                      [idNum]: Math.min(remaining, Math.max(0, Number(e.target.value) || 0)),
                                    }))
                                  }
                                  className="h-8 text-right font-mono bg-white text-slate-900"
                                />
                              )}
                            </td>
                          )}
                          <td className="border p-2">{it.unitSymbol || it.unit || "Pcs"}</td>
                          <td className="border p-2">
                            {itemDone ? (
                              <Badge className="bg-emerald-600 text-white text-[10px]">Received</Badge>
                            ) : already > 0 ? (
                              <Badge className="bg-sky-600 text-white text-[10px]">Partial</Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px]">Pending</Badge>
                            )}
                          </td>
                        </tr>
                        )
                      })}
                    </tbody>
                  </table>

                  <div className="text-xs border-t pt-3">
                    <span className="font-semibold">Remarks:</span> {selected.remarks || "-"}
                  </div>
                </div>

                {isActionable && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold">Received By (User)</label>
                      <SearchableSelect
                        options={staffUsers.map((u) => ({
                          value: String(u.id),
                          label: u.name || u.email || `User #${u.id}`,
                          description: u.email || "",
                        }))}
                        value={receivedById}
                        onValueChange={(val) => setReceivedById(String(val || ""))}
                        placeholder="Select receiver user..."
                        searchPlaceholder="Search user..."
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold">Receive Note (Optional)</label>
                      <Textarea
                        rows={2}
                        value={receiveRemarks}
                        onChange={(e) => setReceiveRemarks(e.target.value)}
                        placeholder="Condition / verification note..."
                      />
                    </div>
                  </div>
                )}
              </div>
              )
            })()}

            <DialogFooter className="flex-wrap gap-2">
              <Button variant="outline" onClick={() => setSelected(null)}>
                Close
              </Button>
              {(selected?.status === "InTransit" || selected?.status === "Partially Received") && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => handleConfirmReceive(false)}
                    disabled={receiving || selectedItemIds.size === 0}
                    className="gap-1.5 border-sky-400 text-sky-700 hover:bg-sky-50"
                  >
                    {receiving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Approve Selected ({selectedItemIds.size})
                  </Button>
                  <Button onClick={() => handleConfirmReceive(true)} disabled={receiving} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white">
                    {receiving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Receive All Remaining
                  </Button>
                </>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  )
}
