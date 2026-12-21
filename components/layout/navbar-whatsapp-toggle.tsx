"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MessageCircle, Settings, BellRing, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface WhatsAppStatusState {
  enabled: boolean;
  connected: boolean;
  provider: "META" | "QR" | string;
  qrState: string;
}

const DEFAULT_STATUS: WhatsAppStatusState = {
  enabled: false,
  connected: false,
  provider: "META",
  qrState: "DISCONNECTED",
};

/**
 * Unwraps standard `{ success, data }` API envelopes cleanly.
 */
const unwrapData = <T,>(res: any): T | null => {
  if (!res || typeof res !== "object") return null;
  return ("data" in res ? res.data : res) as T;
};

/**
 * Dispatches a global browser event so all open views sync when WhatsApp is toggled.
 */
export function broadcastWhatsAppSettingsUpdate(enabled: boolean) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("whatsapp-settings-updated", { detail: { enabled } }));
}

/**
 * Compact navbar control displaying live WhatsApp integration status and a global toggle switch.
 */
export function NavbarWhatsAppToggle() {
  const { user, hasPermission } = useAuth();
  const [status, setStatus] = useState<WhatsAppStatusState>(DEFAULT_STATUS);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

  const roleName = typeof user?.role === "string" ? user.role : user?.role?.name;
  const roleLower = String(roleName || "").toLowerCase();
  const isCustomer = roleLower === "customer";
  const isAdmin = roleLower === "super admin" || roleLower === "superadmin" || roleLower === "admin";
  const canToggle = Boolean(user && !isCustomer && (isAdmin || hasPermission("settings_update")));

  const fetchStatus = useCallback(async () => {
    if (!user || isCustomer) return;
    try {
      const res = await apiRequest<any>("/settings/whatsapp/status", { suppressToast: true });
      const data = unwrapData<Partial<WhatsAppStatusState>>(res);
      if (data) {
        setStatus({
          enabled: Boolean(data.enabled),
          connected: Boolean(data.connected),
          provider: data.provider || "META",
          qrState: data.qrState || "DISCONNECTED",
        });
      }
    } catch {
      // Leave defaults silently if unavailable
    } finally {
      setLoading(false);
    }
  }, [user, isCustomer]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    const onUpdated = (evt: Event) => {
      const customEvt = evt as CustomEvent<{ enabled?: boolean }>;
      if (typeof customEvt?.detail?.enabled === "boolean") {
        setStatus((prev) => ({ ...prev, enabled: customEvt.detail.enabled as boolean }));
      }
      fetchStatus();
    };
    window.addEventListener("whatsapp-settings-updated", onUpdated);
    return () => window.removeEventListener("whatsapp-settings-updated", onUpdated);
  }, [fetchStatus]);

  if (!user || isCustomer) {
    return null;
  }

  const handleToggle = async (nextEnabled: boolean) => {
    if (!canToggle) {
      toast.error("You do not have permission to update WhatsApp settings");
      return;
    }
    setToggling(true);
    try {
      const res = await apiRequest<any>("/settings/whatsapp", {
        method: "POST",
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      const updated = unwrapData<Partial<WhatsAppStatusState>>(res);
      const resolvedEnabled = typeof updated?.enabled === "boolean" ? updated.enabled : nextEnabled;
      setStatus((prev) => ({
        ...prev,
        enabled: resolvedEnabled,
        connected: typeof updated?.connected === "boolean" ? updated.connected : prev.connected,
        provider: updated?.provider || prev.provider,
        qrState: updated?.qrState || prev.qrState,
      }));
      broadcastWhatsAppSettingsUpdate(resolvedEnabled);
      toast.success(resolvedEnabled ? "WhatsApp notifications & messaging enabled" : "WhatsApp notifications & messaging disabled");
    } catch (err: any) {
      toast.error(err?.message || "Failed to update WhatsApp status");
    } finally {
      setToggling(false);
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={`h-8 gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors ${
            status.enabled
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
              : "border-border bg-background text-muted-foreground hover:bg-accent"
          }`}
          title={status.enabled ? "WhatsApp Enabled" : "WhatsApp Disabled"}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              status.enabled
                ? status.connected
                  ? "bg-emerald-500 animate-pulse"
                  : "bg-amber-500"
                : "bg-slate-400"
            }`}
          />
          <MessageCircle className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">{status.enabled ? "WA On" : "WA Off"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-76 p-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span className="text-sm font-semibold">WhatsApp Integration</span>
            </div>
            <Badge variant={status.enabled ? "default" : "secondary"} className="text-[11px]">
              {loading ? "..." : status.enabled ? "Enabled" : "Disabled"}
            </Badge>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 p-3">
            <div className="space-y-0.5 pr-3">
              <Label htmlFor="navbar-whatsapp-switch" className="text-xs font-medium cursor-pointer">
                Master WhatsApp Switch
              </Label>
              <p className="text-[11px] text-muted-foreground leading-snug">
                Controls automated event alerts and customer custom messages.
              </p>
            </div>
            {toggling ? (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground shrink-0" />
            ) : (
              <Switch
                id="navbar-whatsapp-switch"
                checked={status.enabled}
                disabled={toggling || !canToggle}
                onCheckedChange={handleToggle}
              />
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground px-0.5">
            <span>
              Mode: <strong className="text-foreground">{status.provider || "META"}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              {status.connected ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">Gateway Ready</span>
                </>
              ) : (
                <>
                  <XCircle className="h-3.5 w-3.5 text-amber-500" />
                  <span>{status.provider === "QR" ? status.qrState : "Setup Needed"}</span>
                </>
              )}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border">
            <Link
              href="/services/whatsapp"
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-accent transition-colors"
            >
              <Settings className="h-3.5 w-3.5" />
              Gateway Setup
            </Link>
            <Link
              href="/settings/notification-events"
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-accent transition-colors"
            >
              <BellRing className="h-3.5 w-3.5" />
              Event Rules
            </Link>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
