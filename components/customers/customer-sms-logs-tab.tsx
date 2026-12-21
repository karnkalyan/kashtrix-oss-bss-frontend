"use client";

import React, { useEffect, useState, useCallback } from "react";
import { CardContainer } from "@/components/ui/card-container";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RefreshCw, MessageSquare } from "lucide-react";
import { apiRequest } from "@/lib/api";

interface CustomerSmsLogItem {
  id: number;
  eventKey: string;
  channel: string;
  recipient: string;
  subject?: string | null;
  message: string;
  status: string;
  providerResponse?: string | null;
  sentAt: string;
}

export function CustomerSmsLogsTab({ customerId }: { customerId: number | string }) {
  const [logs, setLogs] = useState<CustomerSmsLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; data?: CustomerSmsLogItem[] }>(
        `/settings/notification-events/logs?customerId=${encodeURIComponent(String(customerId))}`,
        { suppressToast: true }
      );
      setLogs(res?.data || []);
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <CardContainer title="Customer SMS & Notification Logs" className="border border-slate-200/80 shadow-md">
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="text-xs text-muted-foreground flex items-center gap-1.5">
            <MessageSquare className="h-4 w-4 text-sky-600" />
            All SMS &amp; Email messages sent to this customer
          </div>
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sent At</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Event</TableHead>
                <TableHead>Recipient</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    {loading ? "Loading SMS logs..." : "No SMS or Email notifications sent to this customer yet."}
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="text-xs whitespace-nowrap">{new Date(l.sentAt).toLocaleString()}</TableCell>
                    <TableCell><Badge variant="outline">{l.channel}</Badge></TableCell>
                    <TableCell className="text-xs">{l.eventKey}</TableCell>
                    <TableCell className="text-xs font-mono">{l.recipient}</TableCell>
                    <TableCell className="text-xs max-w-md whitespace-pre-wrap">{l.message}</TableCell>
                    <TableCell>
                      <Badge variant={l.status === "SENT" ? "default" : "destructive"}>{l.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </CardContainer>
  );
}
