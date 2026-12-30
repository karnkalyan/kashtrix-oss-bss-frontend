"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { MessageSquare, RefreshCw } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/api";

interface SmsCreditData {
  available_credit?: number;
  consumed_credit?: number;
}

export function NavbarSmsCreditBadge() {
  const { user, hasPermission } = useAuth();
  const [credit, setCredit] = useState<number | string | null>(null);
  const [loading, setLoading] = useState(false);
  const [serviceDisabled, setServiceDisabled] = useState(false);
  const lastFetchedAtRef = useRef<number>(0);

  const roleName = typeof user?.role === "string" ? user.role : user?.role?.name;
  const isCustomer = String(roleName || "").toLowerCase() === "customer";
  const canShowSmsCredit = Boolean(user && !isCustomer && hasPermission("sms_show_credit_header"));

  const fetchCredit = useCallback(
    async (force = false) => {
      if (!canShowSmsCredit) return;
      const now = Date.now();
      if (!force && now - lastFetchedAtRef.current < 5000) return;
      lastFetchedAtRef.current = now;
      setLoading(true);
      try {
        const res = await apiRequest<{ success: boolean; enabled?: boolean; disabled?: boolean; message?: string; data?: SmsCreditData }>(
          "/services/sms/credit",
          { method: "GET", suppressToast: true }
        );
        if (res?.disabled || res?.enabled === false) {
          setServiceDisabled(true);
          setCredit(null);
        } else if (res?.success && res?.data && res.data.available_credit !== undefined) {
          const rawCredit = res.data.available_credit;
          const numericCredit = Number(rawCredit);
          setCredit(Number.isFinite(numericCredit) ? numericCredit : String(rawCredit));
          setServiceDisabled(false);
        } else {
          setServiceDisabled(true);
        }
      } catch {
        setServiceDisabled(true);
      } finally {
        setLoading(false);
      }
    },
    [canShowSmsCredit]
  );

  useEffect(() => {
    if (!canShowSmsCredit) {
      setCredit(null);
      return;
    }
    fetchCredit(true);
  }, [canShowSmsCredit, fetchCredit]);

  if (!canShowSmsCredit) return null;
  if (serviceDisabled && credit === null) {
    return (
      <span
        title="SMS service is not enabled"
        className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border border-border/50 bg-muted/40 text-[11px] text-muted-foreground shrink-0 whitespace-nowrap"
      >
        <MessageSquare className="h-3.5 w-3.5 opacity-70 shrink-0" />
        <span>SMS: Off</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => fetchCredit(true)}
      disabled={loading}
      title="Remaining SMS Credit (Click to refresh)"
      className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border border-border/60 bg-background/70 hover:bg-background/95 hover:border-primary/40 transition-all text-[11px] font-medium shadow-sm cursor-pointer shrink-0 whitespace-nowrap"
    >
      <MessageSquare className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
      <span className="text-muted-foreground">SMS:</span>
      <span className="font-semibold text-sky-600 dark:text-sky-400">
        {credit === null ? "..." : credit.toLocaleString("en-IN")}
      </span>
      {loading && <RefreshCw className="h-3 w-3 animate-spin text-muted-foreground" />}
    </button>
  );
}
