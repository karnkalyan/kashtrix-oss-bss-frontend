"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Loader2, MessageCircle, Send } from "lucide-react";
import { toast } from "react-hot-toast";
import { apiRequest } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface WhatsAppCustomerTarget {
  id?: number | string | null;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  name?: string | null;
  phoneNumber?: string | null;
  phone?: string | null;
  mobile?: string | null;
  customerUniqueId?: string | null;
}

interface SendWhatsAppDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: WhatsAppCustomerTarget | null;
  onSent?: () => void;
}

const QUICK_TEMPLATES = [
  {
    key: "renewal",
    label: "Renewal Reminder",
    build: (name: string) =>
      `Hello ${name}, your internet package is ready for renewal. Please renew soon to enjoy uninterrupted service.`,
  },
  {
    key: "recharge",
    label: "Recharge Confirmed",
    build: (name: string) =>
      `Hello ${name}, thank you for your recharge! Your internet subscription has been updated successfully.`,
  },
  {
    key: "support",
    label: "Service Update",
    build: (name: string) =>
      `Hello ${name}, here is an update regarding your internet service: `,
  },
];

/**
 * Resolves a human-readable customer name from varying customer payload shapes.
 */
const resolveCustomerName = (customer: WhatsAppCustomerTarget | null): string => {
  if (!customer) return "Customer";
  if (customer.fullName?.trim()) return customer.fullName.trim();
  if (customer.name?.trim()) return customer.name.trim();
  const joined = [customer.firstName, customer.lastName].filter(Boolean).join(" ").trim();
  return joined || "Customer";
};

/**
 * Resolves the primary phone field across list and profile customer objects.
 */
const resolveCustomerPhone = (customer: WhatsAppCustomerTarget | null): string => {
  if (!customer) return "";
  return String(customer.phoneNumber || customer.phone || customer.mobile || "").trim();
};

/**
 * Shared dialog for sending custom WhatsApp messages from customer list and profile views.
 */
export function SendWhatsAppDialog({
  open,
  onOpenChange,
  customer,
  onSent,
}: SendWhatsAppDialogProps) {
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const customerName = useMemo(() => resolveCustomerName(customer), [customer]);

  useEffect(() => {
    if (open) {
      setPhone(resolveCustomerPhone(customer));
      setMessage("");
    }
  }, [open, customer]);

  const handleSend = async () => {
    const cleanPhone = phone.trim();
    const cleanMessage = message.trim();

    if (!cleanPhone) {
      toast.error("Customer phone number is required");
      return;
    }
    if (!cleanMessage) {
      toast.error("Please enter a WhatsApp message to send");
      return;
    }

    setSending(true);
    try {
      const numericId = customer?.id !== undefined && customer?.id !== null && Number.isFinite(Number(customer.id))
        ? Number(customer.id)
        : null;

      await apiRequest("/settings/whatsapp/send-custom", {
        method: "POST",
        body: JSON.stringify({
          customerId: numericId,
          phone: cleanPhone,
          message: cleanMessage,
        }),
      });

      toast.success(`WhatsApp message sent to ${cleanPhone}`);
      onOpenChange(false);
      onSent?.();
    } catch (err: any) {
      toast.error(err?.message || "Failed to send WhatsApp message");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !sending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-emerald-600" />
            Send WhatsApp Message
          </DialogTitle>
          <DialogDescription>
            Send a direct WhatsApp message to <strong>{customerName}</strong>
            {customer?.customerUniqueId ? ` (${customer.customerUniqueId})` : ""}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="wa-custom-phone">Recipient Phone / WhatsApp Number</Label>
            <Input
              id="wa-custom-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 98XXXXXXXX"
              disabled={sending}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label>Quick Message Snippets</Label>
              {message && (
                <button
                  type="button"
                  onClick={() => setMessage("")}
                  className="text-[11px] text-muted-foreground hover:text-foreground"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_TEMPLATES.map((tpl) => (
                <Button
                  key={tpl.key}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  disabled={sending}
                  onClick={() => setMessage(tpl.build(customerName))}
                >
                  {tpl.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wa-custom-message">Message</Label>
            <Textarea
              id="wa-custom-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your WhatsApp message..."
              rows={5}
              disabled={sending}
            />
            <div className="flex justify-end text-[11px] text-muted-foreground">
              <span>{message.length} characters</span>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
            Cancel
          </Button>
          <Button
            onClick={handleSend}
            disabled={sending || !phone.trim() || !message.trim()}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {sending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <Send className="mr-2 h-4 w-4" />
                Send WhatsApp
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
