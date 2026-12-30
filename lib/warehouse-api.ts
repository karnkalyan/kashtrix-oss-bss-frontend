import { apiRequest } from "./api";

export interface WarehouseStockSummary {
  total: number;
  inStock: number;
  assigned: number;
  faulty: number;
}

export interface Warehouse {
  id: number;
  ispId: number;
  branchId?: number | null;
  name: string;
  code?: string | null;
  type: "CENTRAL" | "REGIONAL" | "ZONE_STOCKER" | "FIELD_VAN";
  address?: string | null;
  contactPerson?: string | null;
  contactPhone?: string | null;
  isPrimary: boolean;
  isActive: boolean;
  managerId?: number | null;
  stockSummary?: WarehouseStockSummary;
  _count?: {
    items: number;
    requisitions: number;
    dispatchedChallans: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface StockRequisitionItem {
  id: number;
  requisitionId: number;
  itemType: string;
  model?: string | null;
  requestedQty: number;
  approvedQty: number;
  dispatchedQty: number;
  allocatedSerials?: string | null;
  unitPrice?: number | null;
  notes?: string | null;
}

export interface StockRequisition {
  id: number;
  requisitionNumber: string;
  ispId: number;
  branchId?: number | null;
  targetWarehouseId?: number | null;
  targetWarehouse?: Warehouse | null;
  warehouse?: Warehouse | null;
  destinationWarehouseId?: number | null;
  destinationWarehouse?: Warehouse | null;
  requestedById: number;
  requestedBy?: { id: number; name: string; email: string };
  approvedById?: number | null;
  approvedBy?: { id: number; name: string; email: string } | null;
  dispatchedById?: number | null;
  dispatchedBy?: { id: number; name: string; email: string } | null;
  purpose: string;
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  status: "PENDING" | "APPROVED" | "REJECTED" | "DISPATCHED" | "RECEIVED" | "CANCELLED";
  notes?: string | null;
  approvalNotes?: string | null;
  items: StockRequisitionItem[];
  challans?: DeliveryChallan[];
  createdAt: string;
  approvedAt?: string | null;
  dispatchedAt?: string | null;
  receivedAt?: string | null;
}

export interface DeliveryChallanItem {
  id: number;
  challanId: number;
  inventoryItemId?: number | null;
  itemType: string;
  itemName: string;
  model?: string | null;
  serialNumber?: string | null;
  macAddress?: string | null;
  qty: number;
  unitPrice?: number;
  totalPrice?: number;
  condition?: string;
  remarks?: string | null;
}

export interface DeliveryChallan {
  id: number;
  challanNumber: string;
  proformaNumber?: string | null;
  ispId: number;
  branchId?: number | null;
  requisitionId?: number | null;
  requisition?: StockRequisition | null;
  fromWarehouseId: number;
  fromWarehouse?: Warehouse;
  warehouse?: Warehouse;
  toWarehouseId?: number | null;
  toWarehouse?: Warehouse | null;
  issuedToUserId?: number | null;
  issuedToUser?: { id: number; name: string; email: string } | null;
  issuedByUserId: number;
  issuedByUser?: { id: number; name: string; email: string } | null;
  deliveryMethod: "HAND_DELIVERY" | "VEHICLE" | "COURIER";
  vehicleNumber?: string | null;
  driverName?: string | null;
  driverPhone?: string | null;
  status: "DRAFT" | "ISSUED" | "IN_TRANSIT" | "DELIVERED" | "RECONCILED" | "CANCELLED";
  totalItems: number;
  totalAmount: number;
  notes?: string | null;
  receivedBySignature?: string | null;
  deliveredAt?: string | null;
  createdAt: string;
  updatedAt: string;
  items: DeliveryChallanItem[];
}

export interface StockReconciliationItem {
  id: number;
  reconciliationId: number;
  inventoryItemId?: number | null;
  itemType: string;
  itemName?: string | null;
  serialNumber?: string | null;
  expectedQty: number;
  actualQty: number;
  variance: number;
  condition: "Good" | "Faulty" | "Scrapped";
  returnReason?: string | null;
  actionTaken?: string | null;
}

export interface StockReconciliation {
  id: number;
  reconciliationNumber: string;
  ispId: number;
  warehouseId: number;
  warehouse?: Warehouse;
  challanId?: number | null;
  challan?: { id: number; challanNumber: string; proformaNumber?: string };
  type: "RETURN_FROM_FIELD" | "PHYSICAL_AUDIT" | "FAULTY_WRITE_OFF" | "ZONE_TRANSFER";
  conductedById: number;
  conductedBy?: { id: number; name: string; email: string };
  status: "DRAFT" | "COMPLETED" | "APPROVED";
  notes?: string | null;
  discrepancyCount: number;
  items: StockReconciliationItem[];
  createdAt: string;
}

// ==================== WAREHOUSE APIS ====================
export async function getWarehouses(params?: { type?: string; search?: string }) {
  const query = new URLSearchParams();
  if (params?.type && params.type !== "ALL") query.set("type", params.type);
  if (params?.search) query.set("search", params.search);
  const res = await apiRequest(`/warehouses?${query.toString()}`);
  return res?.data || [];
}

export async function getWarehouseStats() {
  const res = await apiRequest("/warehouses/stats");
  return res?.data || null;
}

export async function getWarehouse(id: number) {
  const res = await apiRequest(`/warehouses/${id}`);
  return res?.data || null;
}

export async function getWarehouseStock(id: number, params?: { status?: string; type?: string; search?: string; page?: number; limit?: number }) {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.type) query.set("type", params.type);
  if (params?.search) query.set("search", params.search);
  if (params?.page) query.set("page", String(params.page));
  if (params?.limit) query.set("limit", String(params.limit));
  const res = await apiRequest(`/warehouses/${id}/stock?${query.toString()}`);
  const payload = res?.data && typeof res.data === "object" ? res.data : res;
  return {
    items: Array.isArray(payload?.items) ? payload.items : [],
    pagination: payload?.pagination || null,
    summary: payload?.summary || {},
  };
}

export async function createWarehouse(data: Partial<Warehouse>) {
  return await apiRequest("/warehouses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export async function updateWarehouse(id: number, data: Partial<Warehouse>) {
  return await apiRequest(`/warehouses/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export async function deleteWarehouse(id: number) {
  return await apiRequest(`/warehouses/${id}`, {
    method: "DELETE",
  });
}

// ==================== REQUISITIONS APIS ====================
export async function getRequisitions(params?: {
  status?: string;
  priority?: string;
  warehouseId?: number;
  myRequestsOnly?: boolean;
  search?: string;
}) {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.priority) query.set("priority", params.priority);
  if (params?.warehouseId) query.set("warehouseId", params.warehouseId.toString());
  if (params?.myRequestsOnly) query.set("myRequestsOnly", "true");
  if (params?.search) query.set("search", params.search);
  return await apiRequest(`/warehouses/requisitions/list?${query.toString()}`);
}

export async function getRequisition(id: number) {
  const res = await apiRequest(`/warehouses/requisitions/${id}`);
  return res?.requisition || null;
}

export async function createRequisition(data: {
  targetWarehouseId: number;
  destinationWarehouseId?: number | null;
  priority?: string;
  purpose: string;
  notes?: string;
  items: Array<{
    itemType: string;
    model?: string;
    quantityRequested: number;
    unitPrice?: number;
    notes?: string;
  }>;
}) {
  return await apiRequest("/warehouses/requisitions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export async function approveRequisition(id: number, data: {
  approvalNotes?: string;
  itemApprovals?: Array<{ itemId: number; approvedQty: number; notes?: string }>;
}) {
  return await apiRequest(`/warehouses/requisitions/${id}/approve`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export async function rejectRequisition(id: number, rejectionReason: string) {
  return await apiRequest(`/warehouses/requisitions/${id}/reject`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rejectionReason }),
  });
}

export async function dispatchRequisition(id: number, data: {
  deliveryMethod?: string;
  driverName?: string;
  driverPhone?: string;
  vehicleNumber?: string;
  notes?: string;
  itemDispatches: Array<{
    reqItemId: number;
    dispatchedQty: number;
    serialNumbers?: string[];
    macAddresses?: string[];
    remarks?: string;
  }>;
}) {
  return await apiRequest(`/warehouses/requisitions/${id}/dispatch`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export async function acknowledgeReceipt(id: number, data: { receiverRemarks?: string; challanId?: number }) {
  return await apiRequest(`/warehouses/requisitions/${id}/acknowledge`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

// ==================== DELIVERY CHALLANS & PROFORMA ====================
export async function getChallans(params?: {
  status?: string;
  warehouseId?: number;
  issuedToUserId?: number;
  search?: string;
}) {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.warehouseId) query.set("warehouseId", params.warehouseId.toString());
  if (params?.issuedToUserId) query.set("issuedToUserId", params.issuedToUserId.toString());
  if (params?.search) query.set("search", params.search);
  return await apiRequest(`/warehouses/challans/list?${query.toString()}`);
}

export async function getChallan(id: number) {
  return await apiRequest(`/warehouses/challans/${id}`);
}

export async function createDirectChallan(data: {
  fromWarehouseId: number;
  toWarehouseId?: number | null;
  issuedToUserId?: number | null;
  deliveryMethod?: string;
  driverName?: string;
  driverPhone?: string;
  vehicleNumber?: string;
  notes?: string;
  items: Array<{
    itemType: string;
    itemName?: string;
    model?: string;
    qty: number;
    unitPrice?: number;
    serialNumber?: string;
    macAddress?: string;
    condition?: string;
    remarks?: string;
  }>;
}) {
  return await apiRequest("/warehouses/challans", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export async function updateChallanStatus(id: number, status: string, receiverRemarks?: string) {
  return await apiRequest(`/warehouses/challans/${id}/status`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status, receiverRemarks }),
  });
}

// ==================== STOCK RECONCILIATION & RETURNS ====================
export async function getReconciliations(params?: {
  type?: string;
  status?: string;
  warehouseId?: number;
  search?: string;
}) {
  const query = new URLSearchParams();
  if (params?.type) query.set("type", params.type);
  if (params?.status) query.set("status", params.status);
  if (params?.warehouseId) query.set("warehouseId", params.warehouseId.toString());
  if (params?.search) query.set("search", params.search);
  return await apiRequest(`/warehouses/reconciliations/list?${query.toString()}`);
}

export async function getReconciliation(id: number) {
  const res = await apiRequest(`/warehouses/reconciliations/${id}`);
  return res?.reconciliation || null;
}

export async function createReturnFromField(data: {
  warehouseId: number;
  fromUserId?: number;
  notes?: string;
  items: Array<{
    itemType?: string;
    itemName?: string;
    serialNumber: string;
    condition: "Good" | "Faulty" | "Scrapped";
    returnReason?: string;
  }>;
}) {
  return await apiRequest("/warehouses/reconciliations/return", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export async function createPhysicalAudit(data: {
  warehouseId: number;
  notes?: string;
  items: Array<{
    itemType?: string;
    itemName?: string;
    serialNumber?: string;
    expectedQty: number;
    actualQty: number;
    condition?: "Good" | "Faulty" | "Scrapped";
    returnReason?: string;
  }>;
}) {
  return await apiRequest("/warehouses/reconciliations/audit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}
