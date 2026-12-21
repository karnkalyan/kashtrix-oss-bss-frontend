"use client";

import React, { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { PageHeader } from "@/components/ui/page-header";
import {
  RotateCcw,
  ClipboardCheck,
  Building2,
  Boxes,
  Plus,
  Search,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  Eye,
  FileSpreadsheet
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "react-hot-toast";
import Link from "next/link";
import {
  StockReconciliation,
  Warehouse,
  getReconciliations,
  getReconciliation,
  createReturnFromField,
  createPhysicalAudit,
  getWarehouses
} from "@/lib/warehouse-api";

export default function StockReconciliationPage() {
  const [reconciliations, setReconciliations] = useState<StockReconciliation[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");

  // Field Return Modal
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnForm, setReturnForm] = useState({
    warehouseId: "",
    notes: "",
    items: [
      { itemType: "ONU_ONT", serialNumber: "", condition: "Good" as "Good" | "Faulty" | "Scrapped", returnReason: "Customer postponed installation" }
    ]
  });
  const [submittingReturn, setSubmittingReturn] = useState(false);

  // Physical Audit Modal
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [auditForm, setAuditForm] = useState({
    warehouseId: "",
    notes: "",
    items: [
      { itemType: "ONU_ONT", itemName: "GPON ONT HG8145V5", serialNumber: "", expectedQty: 10, actualQty: 10, condition: "Good" as "Good" | "Faulty", returnReason: "" }
    ]
  });
  const [submittingAudit, setSubmittingAudit] = useState(false);

  // Detail Modal
  const [selectedRec, setSelectedRec] = useState<StockReconciliation | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [res, whs] = await Promise.all([
        getReconciliations({
          type: typeFilter !== "ALL" ? typeFilter : undefined,
          search: search.trim() || undefined
        }),
        getWarehouses()
      ]);
      setReconciliations(res?.reconciliations || []);
      setStats(res?.stats || null);
      setWarehouses(whs || []);
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to load reconciliations");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [typeFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData();
  };

  const addReturnItem = () => {
    setReturnForm({
      ...returnForm,
      items: [
        ...returnForm.items,
        { itemType: "ONU_ONT", serialNumber: "", condition: "Good", returnReason: "Unused surplus stock" }
      ]
    });
  };

  const removeReturnItem = (idx: number) => {
    if (returnForm.items.length <= 1) return;
    const next = [...returnForm.items];
    next.splice(idx, 1);
    setReturnForm({ ...returnForm, items: next });
  };

  const updateReturnItem = (idx: number, field: string, val: any) => {
    const next = [...returnForm.items];
    next[idx] = { ...next[idx], [field]: val };
    setReturnForm({ ...returnForm, items: next });
  };

  const handleCreateReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnForm.warehouseId) {
      toast.error("Please select a target warehouse to restock equipment");
      return;
    }

    try {
      setSubmittingReturn(true);
      const res = await createReturnFromField({
        warehouseId: parseInt(returnForm.warehouseId),
        notes: returnForm.notes,
        items: returnForm.items.map(it => ({
          itemType: it.itemType,
          serialNumber: it.serialNumber.trim(),
          condition: it.condition,
          returnReason: it.returnReason
        }))
      });

      toast.success(res.message || "Return & Reconciliation recorded successfully!");
      setReturnModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to process return");
    } finally {
      setSubmittingReturn(false);
    }
  };

  const addAuditItem = () => {
    setAuditForm({
      ...auditForm,
      items: [
        ...auditForm.items,
        { itemType: "ONU_ONT", itemName: "ONU Equipment", serialNumber: "", expectedQty: 1, actualQty: 1, condition: "Good", returnReason: "" }
      ]
    });
  };

  const removeAuditItem = (idx: number) => {
    if (auditForm.items.length <= 1) return;
    const next = [...auditForm.items];
    next.splice(idx, 1);
    setAuditForm({ ...auditForm, items: next });
  };

  const updateAuditItem = (idx: number, field: string, val: any) => {
    const next = [...auditForm.items];
    next[idx] = { ...next[idx], [field]: val };
    setAuditForm({ ...auditForm, items: next });
  };

  const handleCreateAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditForm.warehouseId) {
      toast.error("Warehouse is required for physical audit");
      return;
    }

    try {
      setSubmittingAudit(true);
      const res = await createPhysicalAudit({
        warehouseId: parseInt(auditForm.warehouseId),
        notes: auditForm.notes,
        items: auditForm.items.map(it => ({
          itemType: it.itemType,
          itemName: it.itemName,
          serialNumber: it.serialNumber,
          expectedQty: parseInt(it.expectedQty as any) || 0,
          actualQty: parseInt(it.actualQty as any) || 0,
          condition: it.condition,
          returnReason: it.returnReason
        }))
      });

      toast.success(res.message || "Physical audit completed!");
      setAuditModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to complete physical audit");
    } finally {
      setSubmittingAudit(false);
    }
  };

  const openDetailModal = async (rec: StockReconciliation) => {
    try {
      const full = await getReconciliation(rec.id);
      setSelectedRec(full || rec);
    } catch (e) {
      setSelectedRec(rec);
    }
    setDetailModalOpen(true);
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "RETURN_FROM_FIELD":
        return <Badge variant="secondary" className="gap-1"><RotateCcw className="h-3 w-3" /> Field Return</Badge>;
      case "PHYSICAL_AUDIT":
        return <Badge variant="default" className="gap-1"><ClipboardCheck className="h-3 w-3" /> Physical Count Audit</Badge>;
      case "FAULTY_WRITE_OFF":
        return <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" /> Faulty / RMA</Badge>;
      default:
        return <Badge variant="outline">{type}</Badge>;
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Standard Page Header */}
        <PageHeader
          title="Stock Reconciliation & Field Returns"
          description="Restock unused devices, log faulty customer-returned units, and conduct physical depot inventory count audits."
          icon={RotateCcw}
          breadcrumbs={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "Inventory", href: "/inventory" },
            { label: "Reconciliation" }
          ]}
          actions={[
            {
              label: "Warehouses & Zones",
              href: "/inventory/warehouses",
              variant: "outline",
              icon: <Building2 className="h-4 w-4" />
            },
            {
              label: "Physical Count Audit",
              onClick: () => setAuditModalOpen(true),
              variant: "outline",
              icon: <ClipboardCheck className="h-4 w-4" />
            },
            {
              label: "Return Equipment from Field",
              onClick: () => setReturnModalOpen(true),
              icon: <RotateCcw className="h-4 w-4" />
            }
          ]}
        />

        {/* Top KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Reconciliations</CardTitle>
              <RotateCcw className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.total || reconciliations.length}</div>
              <p className="text-xs text-muted-foreground mt-1">Audit & reconciliation events</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Field Device Returns</CardTitle>
              <Boxes className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{stats?.returns || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">Returned from field staff</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Depot Physical Audits</CardTitle>
              <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{stats?.audits || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">Physical count verifications</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Completed & Restocked</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{stats?.completed || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">Inventory synchronized</p>
            </CardContent>
          </Card>
        </div>

        {/* Search & Filter Bar */}
        <Card>
          <CardContent className="p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search REC #, notes, serial..."
                className="pl-9 h-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </form>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="h-9 w-44">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Reconciliations</SelectItem>
                  <SelectItem value="RETURN_FROM_FIELD">Field Returns</SelectItem>
                  <SelectItem value="PHYSICAL_AUDIT">Physical Audits</SelectItem>
                  <SelectItem value="FAULTY_WRITE_OFF">Faulty Write-Offs</SelectItem>
                </SelectContent>
              </Select>

              <Button variant="outline" size="icon" className="h-9 w-9" onClick={fetchData}>
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Reconciliations Table */}
        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-muted-foreground">
              <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
              Loading reconciliation logs...
            </div>
          ) : reconciliations.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <RotateCcw className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
              No reconciliation logs found. Log field returns or run physical count audits.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/70 text-muted-foreground font-medium border-b">
                  <tr>
                    <th className="p-3">Rec Number</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Warehouse Restocked</th>
                    <th className="p-3">Conducted By</th>
                    <th className="p-3 text-center">Items Reconciled</th>
                    <th className="p-3 text-center">Discrepancy</th>
                    <th className="p-3">Date</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {reconciliations.map((rec) => (
                    <tr key={rec.id} className="hover:bg-muted/30 transition-colors">
                      <td className="p-3 font-mono font-bold text-primary">
                        {rec.reconciliationNumber}
                      </td>
                      <td className="p-3">{getTypeBadge(rec.type)}</td>
                      <td className="p-3">
                        <div className="font-medium">{rec.warehouse?.name || "Main Warehouse"}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-medium">{rec.conductedBy?.name || `User #${rec.conductedById}`}</div>
                      </td>
                      <td className="p-3 text-center">
                        <Badge variant="secondary" className="font-mono">
                          {rec.items?.length || 1} items
                        </Badge>
                      </td>
                      <td className="p-3 text-center">
                        {rec.discrepancyCount > 0 ? (
                          <Badge variant="destructive" className="font-mono">
                            {rec.discrepancyCount} Variances
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="font-mono">
                            Matched
                          </Badge>
                        )}
                      </td>
                      <td className="p-3 text-muted-foreground">
                        {new Date(rec.createdAt).toLocaleDateString()}
                      </td>
                      <td className="p-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => openDetailModal(rec)}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" />
                          Inspect Items
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* MODAL: FIELD RETURN */}
        <Dialog open={returnModalOpen} onOpenChange={setReturnModalOpen}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <RotateCcw className="h-5 w-5 text-primary" />
                Return Equipment from Field Staff to Warehouse
              </DialogTitle>
              <DialogDescription>
                Restock unused ONTs or log faulty customer hardware. Serial numbers will be unassigned from technician liability.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreateReturn} className="space-y-4 py-2 text-xs">
              <div className="space-y-1">
                <Label>Target Warehouse / Depot to Restock *</Label>
                <Select
                  value={returnForm.warehouseId}
                  onValueChange={(val) => setReturnForm({ ...returnForm, warehouseId: val })}
                  required
                >
                  <SelectTrigger className="h-8">
                    <SelectValue placeholder="Select Warehouse" />
                  </SelectTrigger>
                  <SelectContent>
                    {warehouses.map(w => (
                      <SelectItem key={w.id} value={w.id.toString()}>{w.name} ({w.type})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Return Items */}
              <div className="space-y-2 pt-2">
                <div className="flex justify-between items-center">
                  <Label className="font-semibold text-xs">Returned Devices</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addReturnItem} className="h-6 text-[11px] gap-1">
                    <Plus className="h-3 w-3" /> Add Device
                  </Button>
                </div>

                {returnForm.items.map((it, idx) => (
                  <div key={idx} className="p-3 bg-muted/40 rounded-md border space-y-2">
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-3">
                        <Label className="text-[10px]">Item Type</Label>
                        <Select
                          value={it.itemType}
                          onValueChange={(val) => updateReturnItem(idx, "itemType", val)}
                        >
                          <SelectTrigger className="h-7 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ONU_ONT">ONU / ONT</SelectItem>
                            <SelectItem value="ROUTER">Router</SelectItem>
                            <SelectItem value="SWITCH">Switch</SelectItem>
                            <SelectItem value="STB">Set-Top Box</SelectItem>
                            <SelectItem value="OTHER">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="col-span-4">
                        <Label className="text-[10px]">Device Serial Number *</Label>
                        <Input
                          placeholder="ALCL..., HWTC..."
                          className="h-7 text-xs font-mono font-medium"
                          value={it.serialNumber}
                          onChange={(e) => updateReturnItem(idx, "serialNumber", e.target.value)}
                          required
                        />
                      </div>

                      <div className="col-span-3">
                        <Label className="text-[10px]">Condition</Label>
                        <Select
                          value={it.condition}
                          onValueChange={(val) => updateReturnItem(idx, "condition", val)}
                        >
                          <SelectTrigger className="h-7 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Good">Good (In-Stock)</SelectItem>
                            <SelectItem value="Faulty">Faulty (Send to RMA)</SelectItem>
                            <SelectItem value="Scrapped">Scrapped / Damaged</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="col-span-2 flex items-end">
                        {returnForm.items.length > 1 && (
                          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeReturnItem(idx)}>
                            ×
                          </Button>
                        )}
                      </div>
                    </div>

                    <div>
                      <Label className="text-[10px]">Return Reason</Label>
                      <Input
                        placeholder="e.g. Unused installation surplus, LOS LED flashing, or customer disconnected"
                        className="h-7 text-xs"
                        value={it.returnReason}
                        onChange={(e) => updateReturnItem(idx, "returnReason", e.target.value)}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <Label>General Notes</Label>
                <Textarea
                  rows={2}
                  className="text-xs"
                  placeholder="Technician details, ticket reference, or inspection notes..."
                  value={returnForm.notes}
                  onChange={(e) => setReturnForm({ ...returnForm, notes: e.target.value })}
                />
              </div>

              <DialogFooter className="pt-3">
                <Button type="button" variant="outline" onClick={() => setReturnModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submittingReturn}>
                  {submittingReturn ? "Processing..." : "Confirm Return & Restock"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* MODAL: PHYSICAL COUNT AUDIT */}
        <Dialog open={auditModalOpen} onOpenChange={setAuditModalOpen}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-primary" />
                Warehouse Physical Stock Count Audit
              </DialogTitle>
              <DialogDescription>
                Verify physical counts vs system quantities, detect variances, and record audit adjustments.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreateAudit} className="space-y-4 py-2 text-xs">
              <div className="space-y-1">
                <Label>Audited Warehouse *</Label>
                <Select
                  value={auditForm.warehouseId}
                  onValueChange={(val) => setAuditForm({ ...auditForm, warehouseId: val })}
                  required
                >
                  <SelectTrigger className="h-8">
                    <SelectValue placeholder="Select Warehouse" />
                  </SelectTrigger>
                  <SelectContent>
                    {warehouses.map(w => (
                      <SelectItem key={w.id} value={w.id.toString()}>{w.name} ({w.type})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex justify-between items-center">
                  <Label className="font-semibold text-xs">Audit Line Items</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addAuditItem} className="h-6 text-[11px] gap-1">
                    <Plus className="h-3 w-3" /> Add Item
                  </Button>
                </div>

                {auditForm.items.map((it, idx) => (
                  <div key={idx} className="p-3 bg-muted/40 rounded-md border space-y-2">
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-4">
                        <Label className="text-[10px]">Item Description</Label>
                        <Input
                          className="h-7 text-xs"
                          value={it.itemName}
                          onChange={(e) => updateAuditItem(idx, "itemName", e.target.value)}
                        />
                      </div>

                      <div className="col-span-3">
                        <Label className="text-[10px]">System Expected Qty</Label>
                        <Input
                          type="number"
                          className="h-7 text-xs font-mono"
                          value={it.expectedQty}
                          onChange={(e) => updateAuditItem(idx, "expectedQty", e.target.value)}
                        />
                      </div>

                      <div className="col-span-3">
                        <Label className="text-[10px]">Actual Physical Count</Label>
                        <Input
                          type="number"
                          className="h-7 text-xs font-mono font-bold"
                          value={it.actualQty}
                          onChange={(e) => updateAuditItem(idx, "actualQty", e.target.value)}
                        />
                      </div>

                      <div className="col-span-2 flex items-end">
                        {auditForm.items.length > 1 && (
                          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeAuditItem(idx)}>
                            ×
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="text-[11px]">
                      {it.actualQty - it.expectedQty === 0 ? (
                        <span className="font-semibold">✓ Quantities Match</span>
                      ) : it.actualQty - it.expectedQty > 0 ? (
                        <span className="text-primary font-semibold">+ Surplus: {it.actualQty - it.expectedQty} pcs</span>
                      ) : (
                        <span className="text-destructive font-semibold">- Deficit / Shortage: {Math.abs(it.actualQty - it.expectedQty)} pcs</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <Label>Audit Observations</Label>
                <Textarea
                  rows={2}
                  className="text-xs"
                  placeholder="Physical bin count, shelf condition, reasons for any observed discrepancies..."
                  value={auditForm.notes}
                  onChange={(e) => setAuditForm({ ...auditForm, notes: e.target.value })}
                />
              </div>

              <DialogFooter className="pt-3">
                <Button type="button" variant="outline" onClick={() => setAuditModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submittingAudit}>
                  {submittingAudit ? "Saving..." : "Submit Physical Audit"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* MODAL: DETAILS */}
        <Dialog open={detailModalOpen} onOpenChange={setDetailModalOpen}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex justify-between items-center">
                <DialogTitle className="font-mono text-base">{selectedRec?.reconciliationNumber}</DialogTitle>
                {selectedRec && getTypeBadge(selectedRec.type)}
              </div>
              <DialogDescription>
                Detailed view of items reconciled and actions taken on warehouse inventory.
              </DialogDescription>
            </DialogHeader>

            {selectedRec && (
              <div className="space-y-4 py-2 text-xs">
                <div className="grid grid-cols-2 gap-3 bg-muted/40 p-3 rounded-md border">
                  <div>
                    <span className="text-muted-foreground">Warehouse:</span>
                    <div className="font-semibold">{selectedRec.warehouse?.name || "Main Warehouse"}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Conducted By:</span>
                    <div className="font-semibold">{selectedRec.conductedBy?.name || `User #${selectedRec.conductedById}`}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Date:</span>
                    <div className="font-medium">{new Date(selectedRec.createdAt).toLocaleString()}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Discrepancy Count:</span>
                    <div className="font-bold text-destructive">{selectedRec.discrepancyCount} items</div>
                  </div>
                </div>

                {selectedRec.notes && (
                  <div className="bg-muted/30 p-2.5 rounded-md border text-muted-foreground">
                    <span className="font-semibold text-foreground block">Notes:</span>
                    {selectedRec.notes}
                  </div>
                )}

                <div>
                  <h4 className="font-semibold mb-2">Reconciliation Line Items</h4>
                  <div className="border rounded-md overflow-hidden">
                    <table className="w-full text-left">
                      <thead className="bg-muted font-medium text-muted-foreground border-b">
                        <tr>
                          <th className="p-2">Item Type</th>
                          <th className="p-2">Serial / Item Name</th>
                          <th className="p-2 text-center">Expected</th>
                          <th className="p-2 text-center">Actual</th>
                          <th className="p-2">Condition</th>
                          <th className="p-2">Action Taken</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {selectedRec.items?.map((it) => (
                          <tr key={it.id}>
                            <td className="p-2 font-medium">{it.itemType}</td>
                            <td className="p-2 font-mono">
                              {it.serialNumber || it.itemName || "-"}
                            </td>
                            <td className="p-2 text-center">{it.expectedQty}</td>
                            <td className="p-2 text-center font-bold">{it.actualQty}</td>
                            <td className="p-2">
                              <Badge variant={it.condition === "Good" ? "default" : "destructive"} className="text-[10px]">
                                {it.condition}
                              </Badge>
                            </td>
                            <td className="p-2 font-medium">
                              {it.actionTaken || "RESTOCKED"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setDetailModalOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
