"use client";

import React, { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { PageHeader } from "@/components/ui/page-header";
import {
  Building2,
  Boxes,
  Truck,
  Plus,
  Search,
  Layers,
  MapPin,
  Phone,
  User,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Eye,
  FileSpreadsheet,
  Edit,
  Trash2,
  ShieldCheck,
  PackageCheck
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { toast } from "react-hot-toast";
import Link from "next/link";
import {
  Warehouse,
  getWarehouses,
  getWarehouseStats,
  getWarehouseStock,
  createWarehouse,
  updateWarehouse,
  deleteWarehouse
} from "@/lib/warehouse-api";

export default function WarehousesPage() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");

  // Create / Edit modal state
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<Warehouse | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    type: "CENTRAL" as "CENTRAL" | "REGIONAL" | "ZONE_STOCKER" | "FIELD_VAN",
    address: "",
    contactPerson: "",
    contactPhone: "",
    isPrimary: false,
    isActive: true,
  });

  // Warehouse stock view modal
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [selectedWarehouse, setSelectedWarehouse] = useState<Warehouse | null>(null);
  const [warehouseStock, setWarehouseStock] = useState<any>({ items: [], summary: {} });
  const [stockLoading, setStockLoading] = useState(false);
  const [stockSearch, setStockSearch] = useState("");

  const fetchData = async () => {
    try {
      setLoading(true);
      const [list, statsData] = await Promise.all([
        getWarehouses({ type: typeFilter !== "ALL" ? typeFilter : undefined, search: search.trim() || undefined }),
        getWarehouseStats()
      ]);
      setWarehouses(list || []);
      setStats(statsData);
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to load warehouses");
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

  const openCreateDialog = () => {
    setEditingWarehouse(null);
    setFormData({
      name: "",
      code: "",
      type: "ZONE_STOCKER",
      address: "",
      contactPerson: "",
      contactPhone: "",
      isPrimary: false,
      isActive: true,
    });
    setIsDialogOpen(true);
  };

  const openEditDialog = (wh: Warehouse) => {
    setEditingWarehouse(wh);
    setFormData({
      name: wh.name,
      code: wh.code || "",
      type: wh.type,
      address: wh.address || "",
      contactPerson: wh.contactPerson || "",
      contactPhone: wh.contactPhone || "",
      isPrimary: wh.isPrimary,
      isActive: wh.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error("Warehouse name is required");
      return;
    }

    try {
      if (editingWarehouse) {
        await updateWarehouse(editingWarehouse.id, formData);
        toast.success("Warehouse updated successfully");
      } else {
        await createWarehouse(formData);
        toast.success("Warehouse created successfully");
      }
      setIsDialogOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to save warehouse");
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Are you sure you want to delete warehouse "${name}"?`)) return;
    try {
      await deleteWarehouse(id);
      toast.success("Warehouse deleted");
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to delete warehouse");
    }
  };

  const handleViewStock = async (wh: Warehouse, searchOverride?: string) => {
    setSelectedWarehouse(wh);
    setStockModalOpen(true);
    setStockLoading(true);
    const q = searchOverride !== undefined ? searchOverride : "";
    if (searchOverride === undefined) setStockSearch("");
    try {
      const stock = await getWarehouseStock(wh.id, { search: q.trim() || undefined, limit: 200 });
      setWarehouseStock(stock);
    } catch (err: any) {
      toast.error(err.message || "Failed to load warehouse stock");
    } finally {
      setStockLoading(false);
    }
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "CENTRAL":
        return <Badge variant="default" className="text-xs">Central Warehouse</Badge>;
      case "REGIONAL":
        return <Badge variant="secondary" className="text-xs">Regional Hub</Badge>;
      case "ZONE_STOCKER":
        return <Badge variant="outline" className="text-xs border-primary/50 text-primary">Zone Stocker</Badge>;
      case "FIELD_VAN":
        return <Badge variant="outline" className="text-xs">Field Van / Tech</Badge>;
      default:
        return <Badge variant="outline">{type}</Badge>;
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Standard Page Header */}
        <PageHeader
          title="Warehouse & Zone Management"
          description="Manage central depots, regional hubs, zone stockers, and field technician mobile units."
          icon={Building2}
          breadcrumbs={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "Inventory", href: "/inventory" },
            { label: "Warehouses & Zones" }
          ]}
          actions={[
            {
              label: "Stock Requisitions",
              href: "/inventory/requisitions",
              variant: "outline",
              icon: <Boxes className="h-4 w-4" />
            },
            {
              label: "Delivery Challans",
              href: "/inventory/challans",
              variant: "outline",
              icon: <FileSpreadsheet className="h-4 w-4" />
            },
            {
              label: "Add Warehouse / Zone",
              onClick: openCreateDialog,
              icon: <Plus className="h-4 w-4" />
            }
          ]}
        />

        {/* Top KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Warehouses</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.totalWarehouses ?? warehouses.length}</div>
              <p className="text-xs text-muted-foreground mt-1">Active depots & local zone stockers</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">In-Stock Equipment</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {stats?.totalInStock ?? warehouses.reduce((acc, w) => acc + (w.stockSummary?.inStock || 0), 0)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Available for field allocation</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Assigned to Field</CardTitle>
              <Truck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {warehouses.reduce((acc, w) => acc + (w.stockSummary?.assigned || 0), 0)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Dispatched to field technicians</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Faulty Equipment</CardTitle>
              <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">
                {warehouses.reduce((acc, w) => acc + (w.stockSummary?.faulty || 0), 0)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Pending RMA / repair</p>
            </CardContent>
          </Card>
        </div>

        {/* Search & Filters */}
        <Card>
          <CardContent className="p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full sm:w-auto flex-1 max-w-md">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search warehouse by name, code, address..."
                  className="pl-9 h-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Button type="submit" variant="secondary" size="sm" className="h-9">
                Search
              </Button>
            </form>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="h-9 w-44">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Depot Types</SelectItem>
                  <SelectItem value="CENTRAL">Central Warehouse</SelectItem>
                  <SelectItem value="REGIONAL">Regional Hub</SelectItem>
                  <SelectItem value="ZONE_STOCKER">Zone Stocker</SelectItem>
                  <SelectItem value="FIELD_VAN">Field Van / Tech</SelectItem>
                </SelectContent>
              </Select>

              <Button variant="outline" size="icon" className="h-9 w-9" onClick={fetchData} title="Refresh">
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Warehouses Grid */}
        {loading ? (
          <div className="flex items-center justify-center p-16 text-muted-foreground">
            <RefreshCw className="h-6 w-6 animate-spin mr-2" />
            Loading warehouses and stock counts...
          </div>
        ) : warehouses.length === 0 ? (
          <Card className="border-dashed p-12 text-center">
            <Building2 className="h-12 w-12 text-muted-foreground/40 mx-auto mb-3" />
            <h3 className="text-lg font-semibold">No warehouses found</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
              Create your primary logistics warehouse or add regional zone stockers to manage inventory.
            </p>
            <Button onClick={openCreateDialog} className="mt-4 gap-2">
              <Plus className="h-4 w-4" />
              Add Warehouse
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {warehouses.map((wh) => (
              <Card key={wh.id} className="flex flex-col justify-between">
                <div>
                  <CardHeader className="p-5 pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <CardTitle className="text-base font-semibold">{wh.name}</CardTitle>
                          {wh.isPrimary && (
                            <Badge variant="outline" className="text-xs py-0">
                              Primary
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs font-mono text-muted-foreground">{wh.code || `WH-${wh.id}`}</p>
                      </div>
                      {getTypeBadge(wh.type)}
                    </div>
                  </CardHeader>

                  <CardContent className="p-5 pt-0 space-y-4">
                    {/* Location & Contact info */}
                    <div className="text-xs space-y-1 text-muted-foreground bg-muted/40 p-2.5 rounded-md border border-border">
                      {wh.address && (
                        <div className="flex items-center gap-1.5 truncate">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          <span className="truncate">{wh.address}</span>
                        </div>
                      )}
                      {wh.contactPerson && (
                        <div className="flex items-center gap-1.5 truncate">
                          <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          <span>{wh.contactPerson}</span>
                        </div>
                      )}
                      {wh.contactPhone && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          <span>{wh.contactPhone}</span>
                        </div>
                      )}
                    </div>

                    {/* Stock Metrics */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-medium text-foreground">Stock Overview</span>
                        <span className="text-muted-foreground font-semibold">{wh.stockSummary?.total ?? wh._count?.items ?? 0} Total Items</span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="bg-muted/60 border border-border p-2 rounded-md">
                          <div className="text-sm font-bold text-foreground">
                            {wh.stockSummary?.inStock ?? 0}
                          </div>
                          <div className="text-[10px] text-muted-foreground uppercase font-semibold">In Stock</div>
                        </div>

                        <div className="bg-muted/60 border border-border p-2 rounded-md">
                          <div className="text-sm font-bold text-foreground">
                            {wh.stockSummary?.assigned ?? 0}
                          </div>
                          <div className="text-[10px] text-muted-foreground uppercase font-semibold">Assigned</div>
                        </div>

                        <div className="bg-muted/60 border border-border p-2 rounded-md">
                          <div className="text-sm font-bold text-destructive">
                            {wh.stockSummary?.faulty ?? 0}
                          </div>
                          <div className="text-[10px] text-muted-foreground uppercase font-semibold">Faulty</div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </div>

                {/* Card Footer Actions */}
                <div className="p-4 pt-0 border-t border-border mt-3 flex items-center justify-between gap-2">
                  <Button variant="outline" size="sm" onClick={() => handleViewStock(wh)} className="gap-1.5 text-xs h-8 flex-1">
                    <Eye className="h-3.5 w-3.5" />
                    Inspect Devices ({wh.stockSummary?.inStock ?? 0})
                  </Button>

                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" onClick={() => openEditDialog(wh)}>
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    {!wh.isPrimary && (
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive/70 hover:text-destructive" onClick={() => handleDelete(wh.id, wh.name)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Create / Edit Warehouse Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{editingWarehouse ? "Edit Warehouse / Zone" : "Add Warehouse or Zone Stocker"}</DialogTitle>
              <DialogDescription>
                Configure depot location, type, and manager details for inventory storage.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSave} className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="wh-name">Warehouse / Zone Name *</Label>
                <Input
                  id="wh-name"
                  placeholder="e.g. Central Logistics Depot, North Zone Stocker"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="wh-code">Depot Code</Label>
                  <Input
                    id="wh-code"
                    placeholder="WH-01"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wh-type">Type</Label>
                  <Select
                    value={formData.type}
                    onValueChange={(val: any) => setFormData({ ...formData, type: val })}
                  >
                    <SelectTrigger id="wh-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CENTRAL">Central Warehouse</SelectItem>
                      <SelectItem value="REGIONAL">Regional Hub</SelectItem>
                      <SelectItem value="ZONE_STOCKER">Zone Stocker</SelectItem>
                      <SelectItem value="FIELD_VAN">Field Van / Tech</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wh-address">Address / Physical Location</Label>
                <Input
                  id="wh-address"
                  placeholder="City, Street, Building or Zone"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="wh-contact">Contact Person</Label>
                  <Input
                    id="wh-contact"
                    placeholder="Manager / Lead"
                    value={formData.contactPerson}
                    onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wh-phone">Contact Phone</Label>
                  <Input
                    id="wh-phone"
                    placeholder="+977-98..."
                    value={formData.contactPhone}
                    onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="isPrimary"
                  checked={formData.isPrimary}
                  onChange={(e) => setFormData({ ...formData, isPrimary: e.target.checked })}
                  className="rounded border-border h-4 w-4 text-primary focus:ring-primary"
                />
                <Label htmlFor="isPrimary" className="text-sm cursor-pointer">
                  Set as Primary Central Warehouse for new stock
                </Label>
              </div>

              <DialogFooter className="pt-4">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">
                  {editingWarehouse ? "Save Changes" : "Create Warehouse"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Warehouse Stock View Modal */}
        <Dialog open={stockModalOpen} onOpenChange={setStockModalOpen}>
          <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <Boxes className="h-5 w-5 text-primary" />
                <DialogTitle>{selectedWarehouse?.name} - Equipment Inventory</DialogTitle>
              </div>
              <DialogDescription>
                Real-time stock list of ONTs, routers, switches, and materials currently assigned to this location.
              </DialogDescription>
            </DialogHeader>

            <div className="flex items-center gap-2 pt-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by serial, MAC, model, zone..."
                  className="pl-9 h-9"
                  value={stockSearch}
                  onChange={(e) => setStockSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && selectedWarehouse) {
                      e.preventDefault();
                      handleViewStock(selectedWarehouse, stockSearch);
                    }
                  }}
                />
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="h-9"
                onClick={() => selectedWarehouse && handleViewStock(selectedWarehouse, stockSearch)}
              >
                Search
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 py-2">
              {stockLoading ? (
                <div className="flex items-center justify-center p-12 text-muted-foreground">
                  <RefreshCw className="h-5 w-5 animate-spin mr-2" />
                  Loading warehouse devices...
                </div>
              ) : warehouseStock.items?.length === 0 ? (
                <div className="text-center p-8 border border-dashed rounded-md text-muted-foreground">
                  No equipment currently stored in this warehouse.
                </div>
              ) : (
                <div className="border rounded-md overflow-hidden text-xs">
                  <table className="w-full text-left">
                    <thead className="bg-muted font-medium text-muted-foreground border-b">
                      <tr>
                        <th className="p-2.5">Type & Model</th>
                        <th className="p-2.5">Serial / PON</th>
                        <th className="p-2.5">MAC Address</th>
                        <th className="p-2.5">Status</th>
                        <th className="p-2.5">Zone / Shelf</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {warehouseStock.items?.map((item: any) => (
                        <tr key={item.id} className="hover:bg-muted/40 transition-colors">
                          <td className="p-2.5 font-medium">
                            <div>{item.type}</div>
                            {item.model && <span className="text-[11px] text-muted-foreground">{item.model}</span>}
                          </td>
                          <td className="p-2.5 font-mono text-primary font-medium">
                            {item.serialNumber || item.ponSerialNumber || "-"}
                          </td>
                          <td className="p-2.5 font-mono text-muted-foreground">{item.macAddress || "-"}</td>
                          <td className="p-2.5">
                            <Badge
                              variant={item.status === "IN_STOCK" ? "default" : item.status === "FAULTY" ? "destructive" : "secondary"}
                              className="text-[10px]"
                            >
                              {item.status}
                            </Badge>
                          </td>
                          <td className="p-2.5 text-muted-foreground">{item.zone || "Main Bin"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <DialogFooter className="flex justify-between items-center sm:justify-between border-t pt-3">
              <span className="text-xs text-muted-foreground">
                Showing {warehouseStock.items?.length || 0}
                {warehouseStock.pagination?.total ? ` of ${warehouseStock.pagination.total}` : ""} items
              </span>
              <Button variant="outline" size="sm" onClick={() => setStockModalOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
