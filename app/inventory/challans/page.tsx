"use client";

import React, { useState, useEffect, useRef } from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { PageHeader } from "@/components/ui/page-header";
import {
  FileSpreadsheet,
  Printer,
  Search,
  Truck,
  CheckCircle,
  Clock,
  Plus,
  RefreshCw,
  Boxes,
  Building2,
  FileText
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
  DeliveryChallan,
  Warehouse,
  getChallans,
  getChallan,
  createDirectChallan,
  updateChallanStatus,
  getWarehouses
} from "@/lib/warehouse-api";

export default function DeliveryChallansPage() {
  const [challans, setChallans] = useState<DeliveryChallan[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Printable Modal State
  const [printableModalOpen, setPrintableModalOpen] = useState(false);
  const [selectedChallan, setSelectedChallan] = useState<DeliveryChallan | null>(null);
  const [companyInfo, setCompanyInfo] = useState<any>(null);
  const printRef = useRef<HTMLDivElement>(null);

  // Direct Challan Modal State
  const [directModalOpen, setDirectModalOpen] = useState(false);
  const [directForm, setDirectForm] = useState({
    fromWarehouseId: "",
    toWarehouseId: "",
    issuedToUserId: "",
    deliveryMethod: "HAND_DELIVERY",
    driverName: "",
    driverPhone: "",
    vehicleNumber: "",
    notes: "",
    items: [
      { itemType: "ONU_ONT", itemName: "GPON ONU", model: "HG8145V5", qty: 1, unitPrice: 0, serialNumber: "", macAddress: "", remarks: "" }
    ]
  });
  const [submittingDirect, setSubmittingDirect] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [res, whs] = await Promise.all([
        getChallans({
          status: statusFilter !== "ALL" ? statusFilter : undefined,
          search: search.trim() || undefined
        }),
        getWarehouses()
      ]);
      setChallans(res?.challans || []);
      setStats(res?.stats || null);
      setWarehouses(whs || []);
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to load challans");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData();
  };

  const openPrintModal = async (challan: DeliveryChallan) => {
    try {
      const res = await getChallan(challan.id);
      setSelectedChallan(res?.challan || challan);
      setCompanyInfo(res?.company || null);
      setPrintableModalOpen(true);
    } catch (e: any) {
      setSelectedChallan(challan);
      setPrintableModalOpen(true);
    }
  };

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) {
      window.print();
      return;
    }
    const win = window.open("", "_blank", "width=960,height=780");
    if (!win) {
      window.print();
      return;
    }
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map(el => el.outerHTML)
      .join("\n");
    const title = selectedChallan?.challanNumber
      ? `Delivery Challan - ${selectedChallan.challanNumber}`
      : "Delivery Challan";
    win.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${title}</title>
    ${styles}
    <style>
      @page { size: A4; margin: 12mm; }
      body { background: #ffffff !important; color: #0f172a !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    </style>
  </head>
  <body>
    ${content.outerHTML}
    <script>
      window.onload = function() {
        setTimeout(function() { window.focus(); window.print(); }, 250);
      };
    </script>
  </body>
</html>`);
    win.document.close();
  };

  const addDirectItem = () => {
    setDirectForm({
      ...directForm,
      items: [
        ...directForm.items,
        { itemType: "ONU_ONT", itemName: "GPON ONU", model: "", qty: 1, unitPrice: 0, serialNumber: "", macAddress: "", remarks: "" }
      ]
    });
  };

  const removeDirectItem = (idx: number) => {
    if (directForm.items.length <= 1) return;
    const next = [...directForm.items];
    next.splice(idx, 1);
    setDirectForm({ ...directForm, items: next });
  };

  const updateDirectItem = (idx: number, field: string, val: any) => {
    const next = [...directForm.items];
    next[idx] = { ...next[idx], [field]: val };
    setDirectForm({ ...directForm, items: next });
  };

  const handleCreateDirectChallan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directForm.fromWarehouseId) {
      toast.error("Source warehouse is required");
      return;
    }

    try {
      setSubmittingDirect(true);
      const res = await createDirectChallan({
        fromWarehouseId: parseInt(directForm.fromWarehouseId),
        toWarehouseId: directForm.toWarehouseId ? parseInt(directForm.toWarehouseId) : null,
        deliveryMethod: directForm.deliveryMethod,
        driverName: directForm.driverName,
        driverPhone: directForm.driverPhone,
        vehicleNumber: directForm.vehicleNumber,
        notes: directForm.notes,
        items: directForm.items.map(it => ({
          itemType: it.itemType,
          itemName: it.itemName || it.itemType,
          model: it.model,
          qty: parseInt(it.qty as any) || 1,
          unitPrice: parseFloat(it.unitPrice as any) || 0,
          serialNumber: it.serialNumber,
          macAddress: it.macAddress,
          remarks: it.remarks
        }))
      });

      toast.success(res.message || "Direct Challan generated successfully!");
      setDirectModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to create direct challan");
    } finally {
      setSubmittingDirect(false);
    }
  };

  const handleMarkDelivered = async (id: number) => {
    try {
      await updateChallanStatus(id, "DELIVERED", "Confirmed delivered by logistics officer");
      toast.success("Challan marked as DELIVERED");
      fetchData();
    } catch (e: any) {
      toast.error(e.message || "Failed to update challan");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "IN_TRANSIT":
        return <Badge variant="default" className="gap-1"><Truck className="h-3 w-3" /> In Transit</Badge>;
      case "DELIVERED":
        return <Badge variant="success" className="gap-1"><CheckCircle className="h-3 w-3" /> Delivered</Badge>;
      case "ISSUED":
      case "DRAFT":
        return <Badge variant="secondary" className="gap-1"><Clock className="h-3 w-3" /> Issued</Badge>;
      case "CANCELLED":
        return <Badge variant="destructive">Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Standard Page Header */}
        <PageHeader
          title="Delivery Challans & Proforma Invoices"
          description="Dispatch documentation, material transit notes, proforma invoices, carrier tracking, and physical signoff slips."
          icon={FileSpreadsheet}
          breadcrumbs={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "Inventory", href: "/inventory" },
            { label: "Delivery Challans" }
          ]}
          actions={[
            {
              label: "Warehouses & Zones",
              href: "/inventory/warehouses",
              variant: "outline",
              icon: <Building2 className="h-4 w-4" />
            },
            {
              label: "Requisitions",
              href: "/inventory/requisitions",
              variant: "outline",
              icon: <Boxes className="h-4 w-4" />
            },
            {
              label: "Direct Challan / Transfer",
              onClick: () => setDirectModalOpen(true),
              icon: <Plus className="h-4 w-4" />
            }
          ]}
        />

        {/* Top KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Challans Issued</CardTitle>
              <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.total || challans.length}</div>
              <p className="text-xs text-muted-foreground mt-1">Official dispatch documents</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">In Transit / Dispatched</CardTitle>
              <Truck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{stats?.inTransit || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">Currently in field transit</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Delivered & Signed</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{stats?.delivered || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">Receipt acknowledged</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Draft / Pending</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.draft || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">Pending carrier departure</p>
            </CardContent>
          </Card>
        </div>

        {/* Search & Filter Bar */}
        <Card>
          <CardContent className="p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search Challan #, Proforma #, vehicle, driver..."
                className="pl-9 h-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </form>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 w-40">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Status</SelectItem>
                  <SelectItem value="IN_TRANSIT">In Transit</SelectItem>
                  <SelectItem value="DELIVERED">Delivered</SelectItem>
                  <SelectItem value="ISSUED">Issued</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                </SelectContent>
              </Select>

              <Button variant="outline" size="icon" className="h-9 w-9" onClick={fetchData}>
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Challans Table */}
        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-muted-foreground">
              <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
              Loading delivery challans...
            </div>
          ) : challans.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <FileSpreadsheet className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
              No delivery challans found. Issue a challan from warehouse or dispatch an approved requisition.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/70 text-muted-foreground font-medium border-b">
                  <tr>
                    <th className="p-3">Challan & Proforma #</th>
                    <th className="p-3">Source Warehouse</th>
                    <th className="p-3">Recipient / Consignee</th>
                    <th className="p-3">Transport / Driver</th>
                    <th className="p-3 text-center">Items</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {challans.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/30 transition-colors">
                      <td className="p-3 font-mono font-bold">
                        <div className="text-primary">{c.challanNumber}</div>
                        {c.proformaNumber && (
                          <div className="text-[10px] text-muted-foreground font-normal">
                            PI: {c.proformaNumber}
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="font-medium">{c.fromWarehouse?.name || c.warehouse?.name || "Main Warehouse"}</div>
                        <div className="text-[10px] text-muted-foreground">{c.fromWarehouse?.address || "Logistics Depot"}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-medium">{c.issuedToUser?.name || (c.toWarehouse ? `Warehouse: ${c.toWarehouse.name}` : "Field Technician")}</div>
                        <div className="text-[10px] text-muted-foreground">{c.issuedToUser?.email}</div>
                      </td>
                      <td className="p-3">
                        <div>{c.driverName || c.deliveryMethod}</div>
                        <div className="text-[10px] font-mono text-muted-foreground">
                          {c.vehicleNumber || c.driverPhone || "-"}
                        </div>
                      </td>
                      <td className="p-3 text-center">
                        <Badge variant="secondary" className="font-mono">
                          {c.totalItems || c.items?.length || 1} pcs
                        </Badge>
                      </td>
                      <td className="p-3 text-muted-foreground">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </td>
                      <td className="p-3">{getStatusBadge(c.status)}</td>
                      <td className="p-3 text-right space-x-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs gap-1"
                          onClick={() => openPrintModal(c)}
                        >
                          <Printer className="h-3 w-3" />
                          Print Slip
                        </Button>

                        {c.status === "IN_TRANSIT" && (
                          <Button
                            variant="default"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() => handleMarkDelivered(c.id)}
                          >
                            Mark Delivered
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* PRINTABLE CHALLAN & PROFORMA MODAL */}
        <Dialog open={printableModalOpen} onOpenChange={setPrintableModalOpen}>
          <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto p-0 border">
            <div className="p-4 border-b flex items-center justify-between bg-muted/30 print:hidden">
              <div className="flex items-center gap-2">
                <Printer className="h-5 w-5 text-primary" />
                <DialogTitle className="text-base font-semibold">Delivery Challan & Proforma Slip</DialogTitle>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={handlePrint} className="gap-1.5 h-8">
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save PDF
                </Button>
                <Button size="sm" variant="outline" className="h-8" onClick={() => setPrintableModalOpen(false)}>
                  Close
                </Button>
              </div>
            </div>

            {/* Document Body Formatted for Print */}
            <div ref={printRef} className="p-8 sm:p-10 bg-white text-slate-900 font-sans space-y-6">
              <div className="flex justify-between items-start border-b-2 border-slate-900 pb-5">
                <div className="space-y-1 max-w-md">
                  <h2 className="text-2xl font-black tracking-tight text-slate-900 uppercase">
                    {companyInfo?.name || "KASHTRIX TELECOM & BROADBAND"}
                  </h2>
                  <p className="text-xs text-slate-600 font-medium">
                    {companyInfo?.address || "Central Telecom Hub & Logistics Division"}
                  </p>
                  <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-4">
                    <span>Tel: {companyInfo?.contactPhone || "+977-1-4XXXXXX"}</span>
                    <span>Email: {companyInfo?.contactEmail || "logistics@kashtrix.com"}</span>
                  </div>
                </div>

                <div className="text-right space-y-1">
                  <div className="inline-block bg-slate-900 text-white px-3 py-1 text-xs font-bold uppercase tracking-wider rounded">
                    Delivery Challan & Proforma
                  </div>
                  <div className="font-mono text-xs font-bold text-slate-900 mt-1">
                    Challan No: <span>{selectedChallan?.challanNumber}</span>
                  </div>
                  {selectedChallan?.proformaNumber && (
                    <div className="font-mono text-xs text-slate-600">
                      Proforma No: {selectedChallan?.proformaNumber}
                    </div>
                  )}
                  <div className="text-xs text-slate-500">
                    Date: {selectedChallan?.createdAt ? new Date(selectedChallan.createdAt).toLocaleDateString() : ""}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6 text-xs bg-slate-50 p-4 rounded-lg border border-slate-200">
                <div className="space-y-1">
                  <div className="font-bold text-slate-700 uppercase tracking-wide text-[10px]">
                    Consignor (Dispatched From):
                  </div>
                  <div className="font-semibold text-sm text-slate-900">
                    {selectedChallan?.fromWarehouse?.name || selectedChallan?.warehouse?.name || "Central Logistics Center"}
                  </div>
                  <div className="text-slate-600">
                    {selectedChallan?.fromWarehouse?.address || "Main ISP Central Warehouse"}
                  </div>
                  <div className="text-slate-600">
                    Contact: {selectedChallan?.fromWarehouse?.contactPhone || "Logistics Dispatch"}
                  </div>
                </div>

                <div className="space-y-1 border-l pl-6 border-slate-200">
                  <div className="font-bold text-slate-700 uppercase tracking-wide text-[10px]">
                    Consignee (Recipient / Destination):
                  </div>
                  <div className="font-semibold text-sm text-slate-900">
                    {selectedChallan?.issuedToUser?.name || (selectedChallan?.toWarehouse ? selectedChallan.toWarehouse.name : "Field Staff / Technician")}
                  </div>
                  <div className="text-slate-600">
                    {selectedChallan?.issuedToUser?.email || "Field Operations Unit"}
                  </div>
                  <div className="text-slate-600">
                    Requisition Ref: {selectedChallan?.requisition?.requisitionNumber || "Direct Transfer"}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3 text-xs bg-slate-100/60 p-3 rounded border border-slate-200">
                <div>
                  <span className="text-slate-500 text-[10px] uppercase font-bold block">Delivery Mode</span>
                  <span className="font-medium text-slate-800">{selectedChallan?.deliveryMethod || "Hand Delivery"}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] uppercase font-bold block">Vehicle Number</span>
                  <span className="font-medium text-slate-800">{selectedChallan?.vehicleNumber || "N/A"}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] uppercase font-bold block">Carrier / Driver</span>
                  <span className="font-medium text-slate-800">{selectedChallan?.driverName || "Field Staff"}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] uppercase font-bold block">Driver Phone</span>
                  <span className="font-medium text-slate-800">{selectedChallan?.driverPhone || "N/A"}</span>
                </div>
              </div>

              <div className="space-y-2">
                <table className="w-full text-xs text-left border border-slate-300">
                  <thead className="bg-slate-200/80 text-slate-800 font-bold border-b border-slate-300">
                    <tr>
                      <th className="p-2.5 w-12 text-center">S.N.</th>
                      <th className="p-2.5">Item Description & Specification</th>
                      <th className="p-2.5">Serial Number / MAC Address</th>
                      <th className="p-2.5 text-center w-16">Qty</th>
                      <th className="p-2.5 text-right w-24">Unit Rate</th>
                      <th className="p-2.5 text-right w-24">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {selectedChallan?.items && selectedChallan.items.length > 0 ? (
                      selectedChallan.items.map((it, idx) => (
                        <tr key={it.id || idx}>
                          <td className="p-2.5 text-center text-slate-500">{idx + 1}</td>
                          <td className="p-2.5">
                            <div className="font-semibold text-slate-900">{it.itemName || it.itemType}</div>
                            {it.model && <div className="text-[11px] text-slate-500">Model: {it.model}</div>}
                          </td>
                          <td className="p-2.5 font-mono text-[11px] text-slate-800">
                            {it.serialNumber ? (
                              <div>SN: <span className="font-semibold">{it.serialNumber}</span></div>
                            ) : null}
                            {it.macAddress ? (
                              <div className="text-slate-500">MAC: {it.macAddress}</div>
                            ) : null}
                            {!it.serialNumber && !it.macAddress && <span className="text-slate-400">Non-serialized</span>}
                          </td>
                          <td className="p-2.5 text-center font-bold text-slate-900">{it.qty}</td>
                          <td className="p-2.5 text-right font-mono">{it.unitPrice ? it.unitPrice.toFixed(2) : "0.00"}</td>
                          <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                            {it.totalPrice ? it.totalPrice.toFixed(2) : ((it.qty || 1) * (it.unitPrice || 0)).toFixed(2)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="p-4 text-center text-slate-400">No items listed on challan</td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot className="bg-slate-50 font-bold border-t border-slate-300">
                    <tr>
                      <td colSpan={3} className="p-2.5 text-right uppercase">Total Equipment Quantity:</td>
                      <td className="p-2.5 text-center">{selectedChallan?.totalItems || selectedChallan?.items?.reduce((s, it) => s + it.qty, 0) || 0} pcs</td>
                      <td className="p-2.5 text-right">Total:</td>
                      <td className="p-2.5 text-right font-mono">{selectedChallan?.totalAmount ? selectedChallan.totalAmount.toFixed(2) : "0.00"}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="text-[11px] text-slate-600 bg-slate-50 p-3 rounded border border-slate-200 space-y-1">
                <span className="font-bold text-slate-800 block">Dispatch Notes & Terms of Transfer:</span>
                <p>
                  {selectedChallan?.notes || "1. Goods dispatched are company assets for field installation, customer premise provisioning, or zone branch transfer. 2. Not for resale."}
                </p>
                <p>
                  3. The receiver must inspect all serial numbers and verify physical condition upon receipt before field commissioning.
                </p>
              </div>

              <div className="grid grid-cols-4 gap-4 pt-12 text-center text-xs">
                <div className="border-t border-slate-400 pt-2">
                  <div className="font-bold text-slate-900">Prepared By</div>
                  <div className="text-[10px] text-slate-500">Logistics Officer</div>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <div className="font-bold text-slate-900">Dispatched By</div>
                  <div className="text-[10px] text-slate-500">Warehouse Manager</div>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <div className="font-bold text-slate-900">Carrier / Driver</div>
                  <div className="text-[10px] text-slate-500">Transit Vehicle Sign</div>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <div className="font-bold text-slate-900">Received By</div>
                  <div className="text-[10px] text-slate-500">Technician Signature & Stamp</div>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* MODAL: CREATE DIRECT CHALLAN */}
        <Dialog open={directModalOpen} onOpenChange={setDirectModalOpen}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-primary" />
                Create Direct Delivery Challan & Proforma
              </DialogTitle>
              <DialogDescription>
                Direct inter-warehouse transfer or urgent technician dispatch without an initial requisition ticket.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreateDirectChallan} className="space-y-4 py-2 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Source Warehouse *</Label>
                  <Select
                    value={directForm.fromWarehouseId}
                    onValueChange={(val) => setDirectForm({ ...directForm, fromWarehouseId: val })}
                    required
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="Select Warehouse" />
                    </SelectTrigger>
                    <SelectContent>
                      {warehouses.map(w => (
                        <SelectItem key={w.id} value={w.id.toString()}>{w.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label>Destination Warehouse (Optional Transfer)</Label>
                  <Select
                    value={directForm.toWarehouseId}
                    onValueChange={(val) => setDirectForm({ ...directForm, toWarehouseId: val })}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="None (Field Dispatch)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">None (Direct to Staff)</SelectItem>
                      {warehouses.map(w => (
                        <SelectItem key={w.id} value={w.id.toString()}>{w.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label>Delivery Mode</Label>
                  <Select
                    value={directForm.deliveryMethod}
                    onValueChange={(val) => setDirectForm({ ...directForm, deliveryMethod: val })}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="HAND_DELIVERY">Hand Delivery</SelectItem>
                      <SelectItem value="VEHICLE">Company Vehicle</SelectItem>
                      <SelectItem value="COURIER">Courier</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label>Driver / Carrier Name</Label>
                  <Input
                    className="h-8 text-xs"
                    value={directForm.driverName}
                    onChange={(e) => setDirectForm({ ...directForm, driverName: e.target.value })}
                  />
                </div>

                <div className="space-y-1">
                  <Label>Vehicle Number</Label>
                  <Input
                    className="h-8 text-xs"
                    placeholder="BA-1-JA-1234"
                    value={directForm.vehicleNumber}
                    onChange={(e) => setDirectForm({ ...directForm, vehicleNumber: e.target.value })}
                  />
                </div>
              </div>

              {/* Line Items */}
              <div className="space-y-2 pt-2">
                <div className="flex justify-between items-center">
                  <Label className="font-semibold text-xs">Dispatch Items</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addDirectItem} className="h-6 text-[11px] gap-1">
                    <Plus className="h-3 w-3" /> Add Item
                  </Button>
                </div>

                {directForm.items.map((it, idx) => (
                  <div key={idx} className="p-3 bg-muted/40 rounded-md border space-y-2">
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-4">
                        <Label className="text-[10px]">Item Description</Label>
                        <Input
                          className="h-7 text-xs"
                          value={it.itemName}
                          onChange={(e) => updateDirectItem(idx, "itemName", e.target.value)}
                        />
                      </div>
                      <div className="col-span-3">
                        <Label className="text-[10px]">Model</Label>
                        <Input
                          className="h-7 text-xs"
                          value={it.model}
                          onChange={(e) => updateDirectItem(idx, "model", e.target.value)}
                        />
                      </div>
                      <div className="col-span-2">
                        <Label className="text-[10px]">Quantity</Label>
                        <Input
                          type="number"
                          min="1"
                          className="h-7 text-xs"
                          value={it.qty}
                          onChange={(e) => updateDirectItem(idx, "qty", e.target.value)}
                        />
                      </div>
                      <div className="col-span-2">
                        <Label className="text-[10px]">Unit Rate</Label>
                        <Input
                          type="number"
                          className="h-7 text-xs"
                          value={it.unitPrice}
                          onChange={(e) => updateDirectItem(idx, "unitPrice", e.target.value)}
                        />
                      </div>
                      <div className="col-span-1 flex items-end">
                        {directForm.items.length > 1 && (
                          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeDirectItem(idx)}>
                            ×
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-[10px]">Serial Numbers (comma-separated)</Label>
                        <Input
                          className="h-7 text-xs font-mono"
                          placeholder="ALCL..., HWTC..."
                          value={it.serialNumber}
                          onChange={(e) => updateDirectItem(idx, "serialNumber", e.target.value)}
                        />
                      </div>
                      <div>
                        <Label className="text-[10px]">MAC Address</Label>
                        <Input
                          className="h-7 text-xs font-mono"
                          placeholder="00:1A:..."
                          value={it.macAddress}
                          onChange={(e) => updateDirectItem(idx, "macAddress", e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <Label>Notes & Remarks</Label>
                <Textarea
                  rows={2}
                  className="text-xs"
                  placeholder="Transit instructions, project details..."
                  value={directForm.notes}
                  onChange={(e) => setDirectForm({ ...directForm, notes: e.target.value })}
                />
              </div>

              <DialogFooter className="pt-3">
                <Button type="button" variant="outline" onClick={() => setDirectModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submittingDirect}>
                  {submittingDirect ? "Generating..." : "Generate Challan"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
