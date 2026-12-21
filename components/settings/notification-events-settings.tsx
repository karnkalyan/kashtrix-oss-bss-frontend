"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Bell, Plus, Play, Trash2, Edit2, Loader2, RefreshCw } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { toast } from "react-hot-toast";

interface EventRule {
  id: number;
  name: string;
  eventKey: string;
  daysOffset: number;
  sendSms: number | boolean;
  sendEmail: number | boolean;
  smsTemplate: string;
  emailSubject: string;
  emailTemplate: string;
  isActive: number | boolean;
}

interface NotificationLog {
  id: number;
  customerId: number;
  customerUniqueId?: string;
  firstName?: string;
  lastName?: string;
  eventKey: string;
  channel: string;
  recipient: string;
  message: string;
  status: string;
  sentAt: string;
}

const EVENT_OPTIONS = [
  { value: "before_expiry", label: "Before Expiring (Days Before)" },
  { value: "trial_before_expiry", label: "Before Trial Expiring (Days Before)" },
  { value: "on_expiry", label: "On Expiry Date" },
  { value: "after_expiry", label: "After Expiry (Days After)" },
  { value: "on_renew", label: "On Package Renew" },
  { value: "new_customer", label: "New Customer Registration" },
  { value: "invoice_paid", label: "Invoice Paid" },
  { value: "grace_period", label: "Grace Period Activated" },
  { value: "ticket_creation", label: "Ticket Created" },
];

export function NotificationEventsSettings() {
  const [rules, setRules] = useState<EventRule[]>([]);
  const [logs, setLogs] = useState<NotificationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EventRule | null>(null);
  const [form, setForm] = useState({
    name: "",
    eventKey: "before_expiry",
    daysOffset: 3,
    sendSms: true,
    sendEmail: false,
    smsTemplate: "Dear {{customerName}}, your {{planName}} expires on {{expiryDate}}. Please renew on time.",
    emailSubject: "Internet Subscription Reminder",
    emailTemplate: "Dear {{customerName}},\n\nYour {{planName}} expires on {{expiryDate}}.",
    isActive: true,
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rulesRes, logsRes] = await Promise.allSettled([
        apiRequest<{ success: boolean; data?: EventRule[] }>("/settings/notification-events"),
        apiRequest<{ success: boolean; data?: NotificationLog[] }>("/settings/notification-events/logs", { suppressToast: true }),
      ]);
      if (rulesRes.status === "fulfilled") setRules(rulesRes.value?.data || []);
      if (logsRes.status === "fulfilled") setLogs(logsRes.value?.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openNew = () => {
    setEditing(null);
    setForm({
      name: "",
      eventKey: "before_expiry",
      daysOffset: 3,
      sendSms: true,
      sendEmail: false,
      smsTemplate: "Dear {{customerName}}, your {{planName}} expires on {{expiryDate}}. Please renew on time.",
      emailSubject: "Internet Subscription Reminder",
      emailTemplate: "Dear {{customerName}},\n\nYour {{planName}} expires on {{expiryDate}}.",
      isActive: true,
    });
    setDialogOpen(true);
  };

  const openEdit = (r: EventRule) => {
    setEditing(r);
    setForm({
      name: r.name,
      eventKey: r.eventKey,
      daysOffset: Number(r.daysOffset || 0),
      sendSms: Boolean(r.sendSms),
      sendEmail: Boolean(r.sendEmail),
      smsTemplate: r.smsTemplate || "",
      emailSubject: r.emailSubject || "",
      emailTemplate: r.emailTemplate || "",
      isActive: Boolean(r.isActive),
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error("Event name is required");
      return;
    }
    try {
      if (editing) {
        await apiRequest(`/settings/notification-events/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(form),
        });
        toast.success("Event rule updated");
      } else {
        await apiRequest("/settings/notification-events", {
          method: "POST",
          body: JSON.stringify(form),
        });
        toast.success("Event rule created");
      }
      setDialogOpen(false);
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save rule");
    }
  };

  const handleToggleActive = async (r: EventRule) => {
    try {
      await apiRequest(`/settings/notification-events/${r.id}`, {
        method: "PUT",
        body: JSON.stringify({
          ...r,
          sendSms: Boolean(r.sendSms),
          sendEmail: Boolean(r.sendEmail),
          isActive: !Boolean(r.isActive),
        }),
      });
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to toggle rule");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this SMS/Email event rule?")) return;
    try {
      await apiRequest(`/settings/notification-events/${id}`, { method: "DELETE" });
      toast.success("Event rule deleted");
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete rule");
    }
  };

  const handleRunNow = async () => {
    setRunning(true);
    try {
      const res = await apiRequest<{ success: boolean; data?: { smsSent: number; emailSent: number; skipped: number } }>(
        "/settings/notification-events/run",
        { method: "POST" }
      );
      const d = res?.data;
      toast.success(`Processed events: ${d?.smsSent || 0} SMS sent, ${d?.emailSent || 0} Emails sent, ${d?.skipped || 0} skipped/deduped`);
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to run scheduled events");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            SMS & Email Event Automation
          </h3>
          <p className="text-xs text-muted-foreground">
            Configure automated SMS & Email events (e.g. 3 days before expiry). Duplicate messages are automatically prevented per customer/channel/cycle.
            Variables: <code>{"{{customerName}}"}</code>, <code>{"{{planName}}"}</code>, <code>{"{{expiryDate}}"}</code>, <code>{"{{customerId}}"}</code>, <code>{"{{username}}"}</code>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRunNow} disabled={running}>
            {running ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Play className="h-4 w-4 mr-1.5" />}
            Run Scheduled Events
          </Button>
          <Button size="sm" onClick={openNew}>
            <Plus className="h-4 w-4 mr-1.5" />
            Add Event
          </Button>
        </div>
      </div>

      <div className="rounded-md border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Event Name</TableHead>
              <TableHead>Trigger</TableHead>
              <TableHead>Days</TableHead>
              <TableHead>Channels</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rules.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-6 text-muted-foreground">
                  {loading ? "Loading..." : "No event rules configured."}
                </TableCell>
              </TableRow>
            ) : (
              rules.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell className="text-xs">
                    {EVENT_OPTIONS.find((o) => o.value === r.eventKey)?.label || r.eventKey}
                  </TableCell>
                  <TableCell className="text-xs">{r.daysOffset}</TableCell>
                  <TableCell className="space-x-1">
                    {Boolean(r.sendSms) && <Badge variant="secondary">SMS</Badge>}
                    {Boolean(r.sendEmail) && <Badge variant="outline">Email</Badge>}
                  </TableCell>
                  <TableCell>
                    <Switch checked={Boolean(r.isActive)} onCheckedChange={() => handleToggleActive(r)} />
                  </TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button size="icon" variant="ghost" onClick={() => openEdit(r)}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDelete(r.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold">Recent Sent SMS & Email Records (Deduplicated)</h4>
          <Button variant="ghost" size="sm" onClick={loadAll}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" /> Refresh
          </Button>
        </div>
        <div className="rounded-md border overflow-x-auto max-h-80">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Event</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Recipient</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-6 text-muted-foreground">
                    No sent SMS or Email logs yet.
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="text-xs whitespace-nowrap">{new Date(l.sentAt).toLocaleString()}</TableCell>
                    <TableCell className="text-xs">
                      {`${l.firstName || ""} ${l.lastName || ""}`.trim() || `#${l.customerId}`}
                      {l.customerUniqueId ? ` (${l.customerUniqueId})` : ""}
                    </TableCell>
                    <TableCell className="text-xs">{l.eventKey}</TableCell>
                    <TableCell><Badge variant="outline">{l.channel}</Badge></TableCell>
                    <TableCell className="text-xs">{l.recipient}</TableCell>
                    <TableCell className="text-xs max-w-xs truncate" title={l.message}>{l.message}</TableCell>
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit SMS & Email Event" : "Create SMS & Email Event"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Event Name</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. 3 Days Before Expiry" />
              </div>
              <div className="space-y-1">
                <Label>Trigger Condition</Label>
                <Select value={form.eventKey} onValueChange={(v) => setForm({ ...form, eventKey: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {EVENT_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {(form.eventKey === "before_expiry" || form.eventKey === "after_expiry" || form.eventKey === "trial_before_expiry") && (
              <div className="space-y-1">
                <Label>Days Offset</Label>
                <Input type="number" min={0} value={form.daysOffset} onChange={(e) => setForm({ ...form, daysOffset: Number(e.target.value || 0) })} />
              </div>
            )}
            <div className="flex items-center gap-6 pt-1">
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={form.sendSms} onCheckedChange={(v) => setForm({ ...form, sendSms: v })} />
                Send SMS
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={form.sendEmail} onCheckedChange={(v) => setForm({ ...form, sendEmail: v })} />
                Send Email
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
                Active
              </label>
            </div>
            {form.sendSms && (
              <div className="space-y-1">
                <Label>SMS Template</Label>
                <Textarea rows={3} value={form.smsTemplate} onChange={(e) => setForm({ ...form, smsTemplate: e.target.value })} />
              </div>
            )}
            {form.sendEmail && (
              <>
                <div className="space-y-1">
                  <Label>Email Subject</Label>
                  <Input value={form.emailSubject} onChange={(e) => setForm({ ...form, emailSubject: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>Email Body</Label>
                  <Textarea rows={3} value={form.emailTemplate} onChange={(e) => setForm({ ...form, emailTemplate: e.target.value })} />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>Save Event</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
