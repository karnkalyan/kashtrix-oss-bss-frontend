"use client";

import React, { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { PageHeader } from "@/components/ui/page-header";
import {
  Boxes,
  Plus,
  Search,
  CheckCircle,
  XCircle,
  Clock,
  Truck,
  PackageCheck,
  FileText,
  Building2,
  Eye,
  RefreshCw,
  Send,
  ShieldCheck,
  FileSpreadsheet
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "react-hot-toast";
import Link from "next/link";
import {
  StockRequisition,
  Warehouse,
  getRequisitions,
  getRequisition,
  createRequisition,
  approveRequisition,
  rejectRequisition,
  dispatchRequisition,
  acknowledgeReceipt,
  getWarehouses,
  getWarehouseStock
} from "@/lib/warehouse-api";

export default function StockRequisitionsPage() {
  const [activeTab, setActiveTab] = useState("list");
  const [requisitions, setRequisitions] = useState<StockRequisition[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  // New Requisition Form state
  const [newReq, setNewReq] = useState({
    targetWarehouseId: "",
    priority: "NORMAL",
    purpose: "",
    notes: "",
    items: [
      { itemType: "ONU_ONT", model: "", quantityRequested: 1, unitPrice: 0, notes: "" }
    ]
  });
  const [submittingReq, setSubmittingReq] = useState(false);

  // Detail Modal
  const [selectedReq, setSelectedReq] = useState<StockRequisition | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  // Approval Modal
  const [approvalModalOpen, setApprovalModalOpen] = useState(false);
  const [approvalNotes, setApprovalNotes] = useState("");
  const [approvalItems, setApprovalItems] = useState<Array<{ itemId: number; approvedQty: number }>>([]);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);

  // Dispatch / Fulfillment Modal
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [dispatchForm, setDispatchForm] = useState({
    deliveryMethod: "HAND_DELIVERY",
    driverName: "",
    driverPhone: "",
    vehicleNumber: "",
    notes: "",
    itemDispatches: [] as Array<{
      reqItemId: number;
      itemType: string;
      model: string;
      approvedQty: number;
      dispatchedQty: number;
      serialInput: string;
      macInput: string;
    }>
  });
  const [availableStockSerials, setAvailableStockSerials] = useState<any[]>([]);

  // Acknowledge Receipt Modal
  const [ackModalOpen, setAckModalOpen] = useState(false);
  const [ackRemarks, setAckRemarks] = useState("");

  const fetchData = async () => {
    try {
      setLoading(true);
      const [reqData, whData] = await Promise.all([
        getRequisitions({
          status: statusFilter !== "ALL" ? statusFilter : undefined,
          priority: priorityFilter !== "ALL" ? priorityFilter : undefined,
          search: search.trim() || undefined
        }),
        getWarehouses()
      ]);
      setRequisitions(reqData?.requisitions || []);
      setStats(reqData?.stats || null);
      setWarehouses(whData || []);
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to load requisitions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [statusFilter, priorityFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData();
  };

  // Add line item
  const addLineItem = () => {
    setNewReq({
      ...newReq,
      items: [
        ...newReq.items,
        { itemType: "ONU_ONT", model: "", quantityRequested: 1, unitPrice: 0, notes: "" }
      ]
    });
  };

  const removeLineItem = (index: number) => {
    if (newReq.items.length <= 1) return;
    const next = [...newReq.items];
    next.splice(index, 1);
    setNewReq({ ...newReq, items: next });
  };

  const updateLineItem = (index: number, field: string, val: any) => {
    const next = [...newReq.items];
    next[index] = { ...next[index], [field]: val };
    setNewReq({ ...newReq, items: next });
  };

  // Submit new requisition
  const handleCreateRequisition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReq.targetWarehouseId) {
      toast.error("Please select a source warehouse / zone stocker");
      return;
    }
    if (!newReq.purpose.trim()) {
      toast.error("Please specify requisition purpose");
      return;
    }

    try {
      setSubmittingReq(true);
      const payload = {
        targetWarehouseId: parseInt(newReq.targetWarehouseId),
        priority: newReq.priority,
        purpose: newReq.purpose,
        notes: newReq.notes,
        items: newReq.items.map(it => ({
          itemType: it.itemType,
          model: it.model,
          quantityRequested: parseInt(it.quantityRequested as any) || 1,
          unitPrice: parseFloat(it.unitPrice as any) || 0,
          notes: it.notes
        }))
      };

      const res = await createRequisition(payload);
      toast.success(res.message || "Requisition submitted successfully!");
      setNewReq({
        targetWarehouseId: "",
        priority: "NORMAL",
        purpose: "",
        notes: "",
        items: [{ itemType: "ONU_ONT", model: "", quantityRequested: 1, unitPrice: 0, notes: "" }]
      });
      setActiveTab("list");
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to submit requisition");
    } finally {
      setSubmittingReq(false);
    }
  };

  // Open Approval Dialog
  const openApprovalModal = (req: StockRequisition) => {
    setSelectedReq(req);
    setIsRejecting(false);
    setApprovalNotes("");
    setRejectionReason("");
    setApprovalItems(
      req.items.map(it => ({ itemId: it.id, approvedQty: it.requestedQty }))
    );
    setApprovalModalOpen(true);
  };

  const handleApprove = async () => {
    if (!selectedReq) return;
    try {
      const res = await approveRequisition(selectedReq.id, {
        approvalNotes,
        itemApprovals: approvalItems
      });
      toast.success(res.message || "Requisition approved and forwarded to warehouse!");
      setApprovalModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to approve requisition");
    }
  };

  const handleReject = async () => {
    if (!selectedReq) return;
    if (!rejectionReason.trim()) {
      toast.error("Please provide a reason for rejection");
      return;
    }
    try {
      const res = await rejectRequisition(selectedReq.id, rejectionReason);
      toast.success(res.message || "Requisition rejected");
      setApprovalModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to reject requisition");
    }
  };

  // Open Dispatch Dialog
  const openDispatchModal = async (req: StockRequisition) => {
    setSelectedReq(req);
    setDispatchForm({
      deliveryMethod: "HAND_DELIVERY",
      driverName: "",
      driverPhone: "",
      vehicleNumber: "",
      notes: "",
      itemDispatches: req.items.map(it => ({
        reqItemId: it.id,
        itemType: it.itemType,
        model: it.model || "",
        approvedQty: it.approvedQty,
        dispatchedQty: it.approvedQty,
        serialInput: "",
        macInput: ""
      }))
    });

    if (req.targetWarehouseId) {
      try {
        const stockData = await getWarehouseStock(req.targetWarehouseId, { status: "IN_STOCK" });
        setAvailableStockSerials(stockData.items || []);
      } catch (e) {
        console.error("Could not fetch warehouse stock serials", e);
      }
    }

    setDispatchModalOpen(true);
  };

  const handleDispatch = async () => {
    if (!selectedReq) return;
    try {
      const payload = {
        deliveryMethod: dispatchForm.deliveryMethod,
        driverName: dispatchForm.driverName,
        driverPhone: dispatchForm.driverPhone,
        vehicleNumber: dispatchForm.vehicleNumber,
        notes: dispatchForm.notes,
        itemDispatches: dispatchForm.itemDispatches.map(d => ({
          reqItemId: d.reqItemId,
          dispatchedQty: d.dispatchedQty,
          serialNumbers: d.serialInput ? d.serialInput.split(",").map(s => s.trim()).filter(Boolean) : [],
          macAddresses: d.macInput ? d.macInput.split(",").map(m => m.trim()).filter(Boolean) : []
        }))
      };

      const res = await dispatchRequisition(selectedReq.id, payload);
      toast.success(res.message || "Requisition dispatched and Delivery Challan generated!");
      setDispatchModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to dispatch requisition");
    }
  };

  const openAckModal = (req: StockRequisition) => {
    setSelectedReq(req);
    setAckRemarks("");
    setAckModalOpen(true);
  };

  const handleAcknowledge = async () => {
    if (!selectedReq) return;
    try {
      const challanId = selectedReq.challans?.[0]?.id;
      const res = await acknowledgeReceipt(selectedReq.id, {
        receiverRemarks: ackRemarks || "Received in good condition",
        challanId
      });
      toast.success(res.message || "Receipt acknowledged!");
      setAckModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to acknowledge receipt");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return <Badge variant="warning" className="gap-1"><Clock className="h-3 w-3" /> Pending Approval</Badge>;
      case "APPROVED":
        return <Badge variant="secondary" className="gap-1"><CheckCircle className="h-3 w-3" /> Approved / In Queue</Badge>;
      case "DISPATCHED":
        return <Badge variant="default" className="gap-1"><Truck className="h-3 w-3" /> Dispatched / In Transit</Badge>;
      case "RECEIVED":
        return <Badge variant="success" className="gap-1"><PackageCheck className="h-3 w-3" /> Received</Badge>;
      case "REJECTED":
        return <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" /> Rejected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case "URGENT":
        return <Badge variant="destructive">URGENT</Badge>;
      case "HIGH":
        return <Badge variant="warning">HIGH</Badge>;
      case "NORMAL":
        return <Badge variant="secondary">NORMAL</Badge>;
      case "LOW":
        return <Badge variant="outline">LOW</Badge>;
      default:
        return <Badge variant="outline">{priority}</Badge>;
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Standard Page Header */}
        <PageHeader
          title="Stock Requisitions & Approvals"
          description="End-to-end device requisition workflow: Field request → Manager approval → Warehouse dispatch & challan → Technician receipt."
          icon={Boxes}
          breadcrumbs={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "Inventory", href: "/inventory" },
            { label: "Requisitions" }
          ]}
          actions={[
            {
              label: "Warehouses & Zones",
              href: "/inventory/warehouses",
              variant: "outline",
              icon: <Building2 className="h-4 w-4" />
            },
            {
              label: "Delivery Challans",
              href: "/inventory/challans",
              variant: "outline",
              icon: <FileSpreadsheet className="h-4 w-4" />
            },
            {
              label: "New Requisition",
              onClick: () => setActiveTab("new"),
              icon: <Plus className="h-4 w-4" />
            }
          ]}
        />

        {/* Top KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <Card className="p-3">
            <div className="text-xs text-muted-foreground font-medium">Total Requests</div>
            <div className="text-xl font-bold mt-0.5">{stats?.total || requisitions.length}</div>
          </Card>
          <Card className="p-3">
            <div className="text-xs text-muted-foreground font-medium">Pending Approval</div>
            <div className="text-xl font-bold mt-0.5">{stats?.pending || 0}</div>
          </Card>
          <Card className="p-3">
            <div className="text-xs text-muted-foreground font-medium">Approved / Ready</div>
            <div className="text-xl font-bold mt-0.5">{stats?.approved || 0}</div>
          </Card>
          <Card className="p-3">
            <div className="text-xs text-muted-foreground font-medium">Dispatched</div>
            <div className="text-xl font-bold mt-0.5">{stats?.dispatched || 0}</div>
          </Card>
          <Card className="p-3">
            <div className="text-xs text-muted-foreground font-medium">Received</div>
            <div className="text-xl font-bold mt-0.5">{stats?.received || 0}</div>
          </Card>
          <Card className="p-3">
            <div className="text-xs text-muted-foreground font-medium">Rejected</div>
            <div className="text-xl font-bold mt-0.5 text-destructive">{stats?.rejected || 0}</div>
          </Card>
        </div>

        {/* Main Tabs Container */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid grid-cols-4 max-w-xl">
            <TabsTrigger value="list" className="gap-2">
              <Boxes className="h-4 w-4" />
              All Requests
            </TabsTrigger>
            <TabsTrigger value="pending" className="gap-2 relative">
              <ShieldCheck className="h-4 w-4" />
              Approvals
              {(stats?.pending || 0) > 0 && (
                <span className="ml-1 bg-primary text-primary-foreground text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                  {stats?.pending}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="fulfillment" className="gap-2 relative">
              <Truck className="h-4 w-4" />
              Dispatch
              {(stats?.approved || 0) > 0 && (
                <span className="ml-1 bg-primary text-primary-foreground text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                  {stats?.approved}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="new" className="gap-2">
              <Plus className="h-4 w-4" />
              New Request
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: ALL REQUISITIONS */}
          <TabsContent value="list" className="space-y-4">
            <Card>
              <CardContent className="p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full max-w-md">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search REQ #, purpose, notes..."
                    className="pl-9 h-9"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </form>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="h-9 w-36">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Status</SelectItem>
                      <SelectItem value="PENDING">Pending</SelectItem>
                      <SelectItem value="APPROVED">Approved</SelectItem>
                      <SelectItem value="DISPATCHED">Dispatched</SelectItem>
                      <SelectItem value="RECEIVED">Received</SelectItem>
                      <SelectItem value="REJECTED">Rejected</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                    <SelectTrigger className="h-9 w-32">
                      <SelectValue placeholder="Priority" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Priorities</SelectItem>
                      <SelectItem value="URGENT">Urgent</SelectItem>
                      <SelectItem value="HIGH">High</SelectItem>
                      <SelectItem value="NORMAL">Normal</SelectItem>
                      <SelectItem value="LOW">Low</SelectItem>
                    </SelectContent>
                  </Select>

                  <Button variant="outline" size="icon" className="h-9 w-9" onClick={fetchData}>
                    <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              {loading ? (
                <div className="p-12 text-center text-muted-foreground">
                  <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                  Loading requisitions...
                </div>
              ) : requisitions.length === 0 ? (
                <div className="p-12 text-center text-muted-foreground">
                  <Boxes className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
                  No requisitions found matching current filters.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/70 text-muted-foreground font-medium border-b">
                      <tr>
                        <th className="p-3">Req Number</th>
                        <th className="p-3">Purpose & Target Depot</th>
                        <th className="p-3">Requested By</th>
                        <th className="p-3">Items Count</th>
                        <th className="p-3">Priority</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {requisitions.map((req) => (
                        <tr key={req.id} className="hover:bg-muted/30 transition-colors">
                          <td className="p-3 font-mono font-semibold text-primary">
                            {req.requisitionNumber}
                            <div className="text-[10px] text-muted-foreground font-normal">
                              {new Date(req.createdAt).toLocaleDateString()}
                            </div>
                          </td>
                          <td className="p-3 max-w-xs">
                            <div className="font-medium text-foreground truncate">{req.purpose}</div>
                            <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                              <Building2 className="h-3 w-3 shrink-0" />
                              <span>{req.targetWarehouse?.name || req.warehouse?.name || "Main Warehouse"}</span>
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="font-medium">{req.requestedBy?.name || `Staff #${req.requestedById}`}</div>
                            <div className="text-[10px] text-muted-foreground">{req.requestedBy?.email}</div>
                          </td>
                          <td className="p-3">
                            <Badge variant="secondary" className="font-mono text-xs">
                              {req.items?.reduce((sum, it) => sum + it.requestedQty, 0)} Items
                            </Badge>
                          </td>
                          <td className="p-3">{getPriorityBadge(req.priority)}</td>
                          <td className="p-3">{getStatusBadge(req.status)}</td>
                          <td className="p-3 text-right space-x-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              onClick={() => {
                                setSelectedReq(req);
                                setDetailModalOpen(true);
                              }}
                            >
                              <Eye className="h-3.5 w-3.5 mr-1" />
                              View
                            </Button>

                            {req.status === "PENDING" && (
                              <Button
                                variant="default"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => openApprovalModal(req)}
                              >
                                Review
                              </Button>
                            )}

                            {req.status === "APPROVED" && (
                              <Button
                                variant="default"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => openDispatchModal(req)}
                              >
                                Dispatch
                              </Button>
                            )}

                            {req.status === "DISPATCHED" && (
                              <Button
                                variant="default"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => openAckModal(req)}
                              >
                                Confirm Receipt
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
          </TabsContent>

          {/* TAB 2: PENDING APPROVALS */}
          <TabsContent value="pending" className="space-y-4">
            <Card className="p-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-semibold">Manager / Admin Approval Center</h3>
                  <p className="text-xs text-muted-foreground">Review equipment requests from field technicians and approve/reject with notes.</p>
                </div>
                <Badge variant="outline">
                  {requisitions.filter(r => r.status === "PENDING").length} Pending
                </Badge>
              </div>

              {requisitions.filter(r => r.status === "PENDING").length === 0 ? (
                <div className="p-10 text-center border border-dashed rounded-md text-muted-foreground">
                  <CheckCircle className="h-8 w-8 text-muted-foreground/60 mx-auto mb-2" />
                  All pending requisitions have been approved or processed!
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {requisitions.filter(r => r.status === "PENDING").map((req) => (
                    <Card key={req.id} className="p-4 space-y-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-mono font-bold text-sm text-primary">{req.requisitionNumber}</div>
                          <div className="text-xs text-muted-foreground">Requested by {req.requestedBy?.name}</div>
                        </div>
                        {getPriorityBadge(req.priority)}
                      </div>

                      <div className="text-xs bg-muted/40 p-2.5 rounded-md border border-border">
                        <div className="font-semibold">{req.purpose}</div>
                        <div className="text-muted-foreground text-[11px] mt-1">Warehouse: {req.targetWarehouse?.name || "Main Warehouse"}</div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-muted-foreground uppercase">Requested Items:</div>
                        {req.items?.map((it) => (
                          <div key={it.id} className="text-xs flex justify-between bg-muted/30 p-1.5 rounded">
                            <span>{it.itemType} {it.model ? `(${it.model})` : ""}</span>
                            <span className="font-bold font-mono">{it.requestedQty} pcs</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                        <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => { setSelectedReq(req); setDetailModalOpen(true); }}>
                          Inspect
                        </Button>
                        <Button size="sm" className="h-8 text-xs" onClick={() => openApprovalModal(req)}>
                          Review & Approve
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          {/* TAB 3: WAREHOUSE DISPATCH QUEUE */}
          <TabsContent value="fulfillment" className="space-y-4">
            <Card className="p-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-semibold">Warehouse Fulfillment & Dispatch Queue</h3>
                  <p className="text-xs text-muted-foreground">Approved requisitions awaiting device allocation, serial number assignment, and delivery challan generation.</p>
                </div>
                <Badge variant="outline">
                  {requisitions.filter(r => r.status === "APPROVED").length} Ready for Dispatch
                </Badge>
              </div>

              {requisitions.filter(r => r.status === "APPROVED").length === 0 ? (
                <div className="p-10 text-center border border-dashed rounded-md text-muted-foreground">
                  <Truck className="h-8 w-8 text-muted-foreground/60 mx-auto mb-2" />
                  No approved requisitions waiting for warehouse dispatch right now.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {requisitions.filter(r => r.status === "APPROVED").map((req) => (
                    <Card key={req.id} className="p-4 space-y-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-mono font-bold text-sm text-primary">{req.requisitionNumber}</div>
                          <div className="text-xs text-muted-foreground">Approved for {req.requestedBy?.name}</div>
                        </div>
                        <Badge variant="secondary" className="text-xs">Approved</Badge>
                      </div>

                      <div className="text-xs bg-muted/40 p-2.5 rounded-md border border-border">
                        <div className="font-semibold">{req.purpose}</div>
                        {req.approvalNotes && (
                          <div className="text-[11px] text-muted-foreground italic mt-1">Approval note: &ldquo;{req.approvalNotes}&rdquo;</div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-muted-foreground uppercase">Items to Fulfill:</div>
                        {req.items?.map((it) => (
                          <div key={it.id} className="text-xs flex justify-between bg-muted/30 p-1.5 rounded">
                            <span>{it.itemType} {it.model ? `(${it.model})` : ""}</span>
                            <span className="font-bold font-mono">{it.approvedQty} pcs approved</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                        <Button size="sm" className="h-8 text-xs gap-1.5" onClick={() => openDispatchModal(req)}>
                          <Truck className="h-3.5 w-3.5" />
                          Fulfill & Issue Challan
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          {/* TAB 4: CREATE NEW REQUISITION */}
          <TabsContent value="new">
            <Card className="max-w-3xl mx-auto">
              <CardHeader className="p-5 border-b">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Boxes className="h-5 w-5 text-primary" />
                  Field Staff Equipment Requisition
                </CardTitle>
                <CardDescription>
                  Request ONTs, routers, drop wire, or accessories from warehouse depots. Forwarded to admin/manager for approval.
                </CardDescription>
              </CardHeader>

              <form onSubmit={handleCreateRequisition}>
                <CardContent className="p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="req-warehouse">Source Warehouse / Zone Depot *</Label>
                      <Select
                        value={newReq.targetWarehouseId}
                        onValueChange={(val) => setNewReq({ ...newReq, targetWarehouseId: val })}
                        required
                      >
                        <SelectTrigger id="req-warehouse">
                          <SelectValue placeholder="Select Warehouse" />
                        </SelectTrigger>
                        <SelectContent>
                          {warehouses.map((wh) => (
                            <SelectItem key={wh.id} value={wh.id.toString()}>
                              {wh.name} ({wh.type} - {wh.stockSummary?.inStock || 0} in stock)
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="req-priority">Priority</Label>
                      <Select
                        value={newReq.priority}
                        onValueChange={(val) => setNewReq({ ...newReq, priority: val })}
                      >
                        <SelectTrigger id="req-priority">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="LOW">Low</SelectItem>
                          <SelectItem value="NORMAL">Normal</SelectItem>
                          <SelectItem value="HIGH">High (Urgent Deployment)</SelectItem>
                          <SelectItem value="URGENT">Urgent (Customer Outage)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="req-purpose">Purpose of Request *</Label>
                    <Input
                      id="req-purpose"
                      placeholder="e.g. New Fiber Client Installation at Sector 5, or Van Stock Refill"
                      value={newReq.purpose}
                      onChange={(e) => setNewReq({ ...newReq, purpose: e.target.value })}
                      required
                    />
                  </div>

                  {/* Line Items */}
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-semibold">Equipment & Materials</Label>
                      <Button type="button" variant="outline" size="sm" onClick={addLineItem} className="h-7 text-xs gap-1">
                        <Plus className="h-3 w-3" />
                        Add Item
                      </Button>
                    </div>

                    {newReq.items.map((item, idx) => (
                      <div key={idx} className="p-3 bg-muted/40 rounded-md border border-border space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <div className="sm:col-span-4">
                            <Label className="text-[11px] text-muted-foreground">Item Type</Label>
                            <Select
                              value={item.itemType}
                              onValueChange={(val) => updateLineItem(idx, "itemType", val)}
                            >
                              <SelectTrigger className="h-8 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="ONU_ONT">ONU / ONT</SelectItem>
                                <SelectItem value="ROUTER">Wi-Fi Router</SelectItem>
                                <SelectItem value="SWITCH">Switch</SelectItem>
                                <SelectItem value="DROPWIRE">Drop Wire / Cable</SelectItem>
                                <SelectItem value="PATCHCORD">Patch Cord</SelectItem>
                                <SelectItem value="STB">Set-Top Box (IPTV)</SelectItem>
                                <SelectItem value="SFP">SFP Optical Module</SelectItem>
                                <SelectItem value="OTHER">Other Equipment</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="sm:col-span-4">
                            <Label className="text-[11px] text-muted-foreground">Model / Spec</Label>
                            <Input
                              placeholder="e.g. HG8145V5, Archer C6"
                              className="h-8 text-xs"
                              value={item.model}
                              onChange={(e) => updateLineItem(idx, "model", e.target.value)}
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <Label className="text-[11px] text-muted-foreground">Qty Requested</Label>
                            <Input
                              type="number"
                              min="1"
                              className="h-8 text-xs"
                              value={item.quantityRequested}
                              onChange={(e) => updateLineItem(idx, "quantityRequested", e.target.value)}
                            />
                          </div>

                          <div className="sm:col-span-1 flex justify-end pt-4 sm:pt-0">
                            {newReq.items.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive"
                                onClick={() => removeLineItem(idx)}
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="req-notes">Additional Notes / Remarks</Label>
                    <Textarea
                      id="req-notes"
                      placeholder="Enter customer details, ticket number, or specific hardware requirements..."
                      rows={2}
                      value={newReq.notes}
                      onChange={(e) => setNewReq({ ...newReq, notes: e.target.value })}
                    />
                  </div>
                </CardContent>

                <DialogFooter className="p-5 border-t">
                  <Button type="button" variant="outline" onClick={() => setActiveTab("list")}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submittingReq} className="gap-1.5">
                    {submittingReq ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    Submit Requisition
                  </Button>
                </DialogFooter>
              </form>
            </Card>
          </TabsContent>
        </Tabs>

        {/* MODAL: DETAILS */}
        <Dialog open={detailModalOpen} onOpenChange={setDetailModalOpen}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <DialogTitle className="font-mono text-lg">{selectedReq?.requisitionNumber}</DialogTitle>
                {selectedReq && getStatusBadge(selectedReq.status)}
              </div>
              <DialogDescription>
                Detailed view of equipment requisition, approval logs, and delivery challans.
              </DialogDescription>
            </DialogHeader>

            {selectedReq && (
              <div className="space-y-4 py-2 text-xs">
                <div className="grid grid-cols-2 gap-3 bg-muted/40 p-3 rounded-md border border-border">
                  <div>
                    <span className="text-muted-foreground">Requested By:</span>
                    <div className="font-semibold mt-0.5">{selectedReq.requestedBy?.name || `User #${selectedReq.requestedById}`}</div>
                    <div className="text-muted-foreground text-[11px]">{selectedReq.requestedBy?.email}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Source Warehouse:</span>
                    <div className="font-semibold mt-0.5">{selectedReq.targetWarehouse?.name || selectedReq.warehouse?.name || "Main Warehouse"}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Purpose:</span>
                    <div className="font-medium mt-0.5">{selectedReq.purpose}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Priority:</span>
                    <div className="mt-0.5">{getPriorityBadge(selectedReq.priority)}</div>
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Requisition Items</h4>
                  <div className="border rounded-md overflow-hidden">
                    <table className="w-full text-left">
                      <thead className="bg-muted font-medium text-muted-foreground border-b">
                        <tr>
                          <th className="p-2">Item Type</th>
                          <th className="p-2">Model</th>
                          <th className="p-2 text-center">Requested</th>
                          <th className="p-2 text-center">Approved</th>
                          <th className="p-2 text-center">Dispatched</th>
                          <th className="p-2">Allocated Serials</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {selectedReq.items?.map((it) => (
                          <tr key={it.id}>
                            <td className="p-2 font-medium">{it.itemType}</td>
                            <td className="p-2 text-muted-foreground">{it.model || "-"}</td>
                            <td className="p-2 text-center font-bold">{it.requestedQty}</td>
                            <td className="p-2 text-center font-bold">{it.approvedQty}</td>
                            <td className="p-2 text-center font-bold">{it.dispatchedQty}</td>
                            <td className="p-2 font-mono text-[11px] text-primary">
                              {it.allocatedSerials || "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {selectedReq.approvalNotes && (
                  <div className="bg-muted/40 border border-border p-2.5 rounded-md text-xs">
                    <span className="font-semibold">Approval / Manager Notes:</span>
                    <p className="mt-0.5 text-muted-foreground">{selectedReq.approvalNotes}</p>
                  </div>
                )}

                {selectedReq.challans && selectedReq.challans.length > 0 && (
                  <div className="border rounded-md p-3 bg-muted/20 space-y-2">
                    <div className="font-semibold flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <FileText className="h-4 w-4" />
                        Generated Delivery Challan
                      </span>
                      <Badge variant="outline" className="font-mono">
                        {selectedReq.challans[0].challanNumber}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Proforma Number: <span className="font-mono text-foreground">{selectedReq.challans[0].proformaNumber || "N/A"}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setDetailModalOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* MODAL: APPROVAL / REJECTION */}
        <Dialog open={approvalModalOpen} onOpenChange={setApprovalModalOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Requisition Approval - {selectedReq?.requisitionNumber}
              </DialogTitle>
              <DialogDescription>
                Review quantities and decide whether to approve or reject this request.
              </DialogDescription>
            </DialogHeader>

            {selectedReq && (
              <div className="space-y-4 py-2 text-xs">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Approved Quantities per Item</Label>
                  {selectedReq.items?.map((it) => {
                    const curr = approvalItems.find(a => a.itemId === it.id);
                    return (
                      <div key={it.id} className="flex items-center justify-between bg-muted/40 p-2 rounded-md border">
                        <div>
                          <div className="font-semibold">{it.itemType} {it.model ? `(${it.model})` : ""}</div>
                          <div className="text-[11px] text-muted-foreground">Requested: {it.requestedQty} pcs</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Label className="text-[11px]">Approve:</Label>
                          <Input
                            type="number"
                            min="0"
                            max={it.requestedQty}
                            className="h-8 w-20 text-xs font-bold"
                            value={curr?.approvedQty ?? it.requestedQty}
                            onChange={(e) => {
                              const val = parseInt(e.target.value) || 0;
                              setApprovalItems(
                                approvalItems.map(a => a.itemId === it.id ? { ...a, approvedQty: val } : a)
                              );
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {!isRejecting ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="appr-notes">Approval Notes / Instructions for Warehouse</Label>
                    <Textarea
                      id="appr-notes"
                      placeholder="e.g. Approved for sector 4 customer. Issue dual-band HG8145V5 ONTs."
                      rows={2}
                      value={approvalNotes}
                      onChange={(e) => setApprovalNotes(e.target.value)}
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5 bg-destructive/10 p-3 rounded-md border border-destructive/30">
                    <Label htmlFor="rej-notes" className="text-destructive font-semibold">Reason for Rejection *</Label>
                    <Textarea
                      id="rej-notes"
                      placeholder="Specify why this requisition cannot be approved at this time..."
                      rows={2}
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      required
                    />
                  </div>
                )}
              </div>
            )}

            <DialogFooter className="flex justify-between items-center sm:justify-between pt-2">
              {!isRejecting ? (
                <>
                  <Button type="button" variant="ghost" className="text-destructive hover:bg-destructive/10" onClick={() => setIsRejecting(true)}>
                    Reject Request
                  </Button>
                  <div className="space-x-2">
                    <Button type="button" variant="outline" onClick={() => setApprovalModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="button" onClick={handleApprove}>
                      Approve Request
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <Button type="button" variant="outline" onClick={() => setIsRejecting(false)}>
                    Back
                  </Button>
                  <Button type="button" variant="destructive" onClick={handleReject}>
                    Confirm Rejection
                  </Button>
                </>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* MODAL: DISPATCH */}
        <Dialog open={dispatchModalOpen} onOpenChange={setDispatchModalOpen}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-primary" />
                Warehouse Fulfillment & Challan Issuance
              </DialogTitle>
              <DialogDescription>
                Assign physical devices, enter driver / carrier details, and issue Delivery Challan for {selectedReq?.requisitionNumber}.
              </DialogDescription>
            </DialogHeader>

            {selectedReq && (
              <div className="space-y-4 py-2 text-xs">
                <div className="bg-muted/40 p-3 rounded-md border border-border space-y-3">
                  <h4 className="font-semibold text-sm">Transport & Driver Information</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-[11px]">Delivery Method</Label>
                      <Select
                        value={dispatchForm.deliveryMethod}
                        onValueChange={(val) => setDispatchForm({ ...dispatchForm, deliveryMethod: val })}
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="HAND_DELIVERY">Hand Delivery (Technician Pickup)</SelectItem>
                          <SelectItem value="VEHICLE">Company Vehicle</SelectItem>
                          <SelectItem value="COURIER">Courier / Parcel</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[11px]">Vehicle / Van Number</Label>
                      <Input
                        placeholder="e.g. BA-2-PA-9921"
                        className="h-8 text-xs"
                        value={dispatchForm.vehicleNumber}
                        onChange={(e) => setDispatchForm({ ...dispatchForm, vehicleNumber: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[11px]">Carrier / Driver Name</Label>
                      <Input
                        placeholder="Driver / Field Carrier name"
                        className="h-8 text-xs"
                        value={dispatchForm.driverName}
                        onChange={(e) => setDispatchForm({ ...dispatchForm, driverName: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[11px]">Driver Contact Phone</Label>
                      <Input
                        placeholder="+977-98..."
                        className="h-8 text-xs"
                        value={dispatchForm.driverPhone}
                        onChange={(e) => setDispatchForm({ ...dispatchForm, driverPhone: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <h4 className="font-semibold text-sm">Device Serial Numbers & MAC Assignment</h4>
                    <span className="text-[11px] text-muted-foreground">
                      Available in depot: {availableStockSerials.length} devices
                    </span>
                  </div>

                  {dispatchForm.itemDispatches.map((item, idx) => (
                    <div key={idx} className="p-3 border rounded-md bg-card space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-foreground">
                          {item.itemType} {item.model ? `(${item.model})` : ""}
                        </span>
                        <Badge variant="outline" className="font-mono text-xs">
                          {item.approvedQty} pcs required
                        </Badge>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px]">Serial Numbers (comma-separated)</Label>
                        <Input
                          placeholder="e.g. ALCLB2C86611, HWTC88220011"
                          className="h-8 text-xs font-mono"
                          value={item.serialInput}
                          onChange={(e) => {
                            const next = [...dispatchForm.itemDispatches];
                            next[idx].serialInput = e.target.value;
                            setDispatchForm({ ...dispatchForm, itemDispatches: next });
                          }}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px]">MAC Addresses (optional, comma-separated)</Label>
                        <Input
                          placeholder="e.g. 00:1A:2B:3C:4D:5E"
                          className="h-8 text-xs font-mono"
                          value={item.macInput}
                          onChange={(e) => {
                            const next = [...dispatchForm.itemDispatches];
                            next[idx].macInput = e.target.value;
                            setDispatchForm({ ...dispatchForm, itemDispatches: next });
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px]">Dispatch Notes</Label>
                  <Textarea
                    placeholder="Special instructions or packing notes for delivery challan..."
                    rows={2}
                    value={dispatchForm.notes}
                    onChange={(e) => setDispatchForm({ ...dispatchForm, notes: e.target.value })}
                  />
                </div>
              </div>
            )}

            <DialogFooter className="pt-2">
              <Button variant="outline" onClick={() => setDispatchModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleDispatch} className="gap-1.5">
                <Truck className="h-4 w-4" />
                Dispatch & Generate Challan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* MODAL: ACKNOWLEDGE RECEIPT */}
        <Dialog open={ackModalOpen} onOpenChange={setAckModalOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <PackageCheck className="h-5 w-5 text-primary" />
                Confirm Goods Receipt
              </DialogTitle>
              <DialogDescription>
                Confirm physical receipt of dispatched inventory for {selectedReq?.requisitionNumber}.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2 text-xs">
              <p className="text-muted-foreground">
                By confirming, you acknowledge that all dispatched items, serial numbers, and equipment packages have been physically verified and received in good working condition.
              </p>

              <div className="space-y-1.5">
                <Label htmlFor="ack-notes">Receiver Signature / Inspection Remarks</Label>
                <Textarea
                  id="ack-notes"
                  placeholder="e.g. Received intact, tested and powered on OK by Technician"
                  rows={2}
                  value={ackRemarks}
                  onChange={(e) => setAckRemarks(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setAckModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAcknowledge} className="gap-1.5">
                <PackageCheck className="h-4 w-4" />
                Confirm Receipt
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
