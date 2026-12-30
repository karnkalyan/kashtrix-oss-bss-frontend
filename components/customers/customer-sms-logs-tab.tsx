"use client";

import React, { useEffect, useState, useCallback } from "react";
import { ProfileSectionCard } from "@/components/customers/customer-profile-artwork";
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
    <ProfileSectionCard
      icon={<MessageSquare className="h-4 w-4" />}
      title="Customer SMS & Notification Logs"
      subtitle="All SMS & Email messages dispatched to this subscriber"
      badge={`${logs.length} record${logs.length === 1 ? "" : "s"}`}
      badgeTone="violet"
      actions={
        <Button variant="outline" size="sm" className="h-8 rounded-xl border-violet-200 text-xs font-semibold" onClick={load} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 text-violet-600 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      }
    >
      <div className="rounded-xl border border-violet-100/80 overflow-x-auto dark:border-slate-800">
        <Table>
          <TableHeader>
            <TableRow className="bg-violet-50/70 dark:bg-slate-800/60 hover:bg-violet-50/70">
              <TableHead className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Sent At</TableHead>
              <TableHead className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Channel</TableHead>
              <TableHead className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Event</TableHead>
              <TableHead className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Recipient</TableHead>
              <TableHead className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Message</TableHead>
              <TableHead className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-muted-foreground text-xs">
                  {loading ? "Loading SMS logs..." : "No SMS or Email notifications sent to this customer yet."}
                </TableCell>
              </TableRow>
            ) : (
              logs.map((l) => (
                <TableRow key={l.id} className="hover:bg-violet-50/40 dark:hover:bg-slate-800/40">
                  <TableCell className="text-xs whitespace-nowrap font-mono text-slate-600 dark:text-slate-300">{new Date(l.sentAt).toLocaleString()}</TableCell>
                  <TableCell>
                    <span className="inline-flex rounded-full bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                      {l.channel}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs font-medium">{l.eventKey}</TableCell>
                  <TableCell className="text-xs font-mono text-slate-700 dark:text-slate-200">{l.recipient}</TableCell>
                  <TableCell className="text-xs max-w-md whitespace-pre-wrap text-slate-600 dark:text-slate-300">{l.message}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        l.status === "SENT"
                          ? "border-emerald-200 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border-rose-200 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                      }
                    >
                      {l.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </ProfileSectionCard>
  );
}
