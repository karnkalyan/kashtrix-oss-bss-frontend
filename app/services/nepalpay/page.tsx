"use client";

import React, { useEffect, useState, useCallback } from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { CardContainer } from "@/components/ui/card-container";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { QrCode, RefreshCw, Search } from "lucide-react";
import { apiRequest } from "@/lib/api";

interface NepalPayTxn {
  id: number;
  customerId: number;
  customerUniqueId?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  orderId?: number | null;
  completedOrderId?: number | null;
  traceId: string;
  billNumber: string;
  amount: number;
  status: string;
  paymentRef?: string | null;
  payerMobile?: string | null;
  paidAt?: string | null;
  createdAt: string;
}

export default function NepalPayTransactionsPage() {
  const [rows, setRows] = useState<NepalPayTxn[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; data?: NepalPayTxn[] }>("/nepalpay/transactions");
      setRows(res?.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = rows.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const name = `${r.firstName || ""} ${r.lastName || ""}`.toLowerCase();
    return (
      r.traceId.toLowerCase().includes(q) ||
      r.billNumber.toLowerCase().includes(q) ||
      (r.customerUniqueId || "").toLowerCase().includes(q) ||
      name.includes(q) ||
      (r.paymentRef || "").toLowerCase().includes(q)
    );
  });

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold">
              <QrCode className="h-6 w-6 text-red-600" />
              NEPALPAY QR Transactions
            </h1>
            <p className="text-sm text-muted-foreground">
              Dynamic QR payment history and confirmation statuses.
            </p>
          </div>
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        <CardContainer title="Transaction History">
          <div className="mb-4 relative max-w-sm">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search trace ID, bill #, customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Trace ID</TableHead>
                  <TableHead>Bill #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment Ref</TableHead>
                  <TableHead>Order #</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      {loading ? "Loading..." : "No NEPALPAY QR transactions found."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="text-xs whitespace-nowrap">
                        {new Date(r.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{r.traceId}</TableCell>
                      <TableCell className="text-xs">{r.billNumber}</TableCell>
                      <TableCell className="text-xs">
                        {`${r.firstName || ""} ${r.lastName || ""}`.trim() || `#${r.customerId}`}
                        {r.customerUniqueId ? ` (${r.customerUniqueId})` : ""}
                      </TableCell>
                      <TableCell className="font-semibold text-xs">
                        NPR {Number(r.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell>
                        <Badge variant={r.status === "SUCCESS" ? "default" : "secondary"}>
                          {r.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{r.paymentRef || "—"}</TableCell>
                      <TableCell className="text-xs">{r.completedOrderId || r.orderId || "—"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContainer>
      </div>
    </DashboardLayout>
  );
}
