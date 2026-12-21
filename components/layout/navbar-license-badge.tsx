"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { ShieldCheck, ShieldAlert, CalendarClock, RefreshCw } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/api";
import { NepaliFunctions } from "@/lib/nepaliFunctions";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface LicenseStatus {
  active: boolean;
  configured?: boolean;
  company?: string;
  licenseId?: string;
  expiresAt?: string | null;
  message?: string;
}

const ADMIN_ROLES = new Set([
  "admin",
  "administrator",
  "isp_admin",
  "super_admin",
  "super admin",
  "global admin",
  "global_admin",
]);

function formatAdAndBsDates(isoDate: string) {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;

  // Resolve calendar date in Nepal Time (Asia/Kathmandu) so AD -> BS is never off by a day
  const nepalParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(parsed);

  const year = Number(nepalParts.find((p) => p.type === "year")?.value);
  const month = Number(nepalParts.find((p) => p.type === "month")?.value);
  const day = Number(nepalParts.find((p) => p.type === "day")?.value);

  const adIso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const adReadable = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kathmandu",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);

  let bsIso = "";
  let bsReadable = "";
  try {
    const bs = NepaliFunctions.AD2BS({ year, month, day });
    if (bs && bs.year && bs.month && bs.day) {
      const bsMonths: string[] = NepaliFunctions.GetBsMonths() || [];
      const monthName = bsMonths[bs.month - 1] || String(bs.month);
      bsIso = `${bs.year}-${String(bs.month).padStart(2, "0")}-${String(bs.day).padStart(2, "0")}`;
      bsReadable = `${String(bs.day).padStart(2, "0")} ${monthName} ${bs.year}`;
    }
  } catch {
    // Fallback if date is outside BS table range
  }

  const diffMs = parsed.getTime() - Date.now();
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  return {
    adIso,
    adReadable,
    bsIso,
    bsReadable,
    daysLeft,
  };
}

export function NavbarLicenseBadge() {
  const { user } = useAuth();
  const [status, setStatus] = useState<LicenseStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const lastFetchedAtRef = useRef<number>(0);

  const roleName = typeof user?.role === "string" ? user.role : user?.role?.name;
  const normalizedRole = String(roleName || "").trim().toLowerCase();
  const isAdmin = Boolean(user && ADMIN_ROLES.has(normalizedRole));

  const fetchLicenseStatus = useCallback(
    async (force = false) => {
      if (!isAdmin) return;
      const now = Date.now();
      if (!force && now - lastFetchedAtRef.current < 60_000) return;
      lastFetchedAtRef.current = now;
      setLoading(true);
      try {
        const res = await apiRequest<LicenseStatus>("/license/status", {
          method: "GET",
          suppressToast: true,
        });
        if (res) setStatus(res);
      } catch {
        // Silently ignore so navbar never breaks
      } finally {
        setLoading(false);
      }
    },
    [isAdmin]
  );

  useEffect(() => {
    if (!isAdmin) {
      setStatus(null);
      return;
    }
    fetchLicenseStatus(true);
  }, [isAdmin, fetchLicenseStatus]);

  if (!isAdmin || !status?.expiresAt) return null;

  const formatted = formatAdAndBsDates(status.expiresAt);
  if (!formatted) return null;

  const isExpired = !status.active || formatted.daysLeft <= 0;
  const isExpiringSoon = !isExpired && formatted.daysLeft <= 30;

  const toneClasses = isExpired
    ? "border-red-500/40 bg-red-500/10 text-red-700 hover:bg-red-500/15 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25"
    : isExpiringSoon
      ? "border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/15 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/15 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25";

  const statusHeadline = isExpired
    ? "Your software license has expired on"
    : "Your license is going to expire on";

  const tooltipText = formatted.bsReadable
    ? `${statusHeadline} ${formatted.adReadable} (AD) / ${formatted.bsReadable} (BS)`
    : `${statusHeadline} ${formatted.adReadable} (AD)`;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={tooltipText}
          className={`hidden md:inline-flex items-center gap-1.5 h-9 px-2.5 lg:px-3 rounded-full border transition-all text-xs font-medium shadow-sm cursor-pointer shrink-0 ${toneClasses}`}
        >
          {isExpired || isExpiringSoon ? (
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          )}
          <span className="hidden xl:inline opacity-80">License expires:</span>
          <span className="font-semibold whitespace-nowrap">
            {formatted.adIso} AD
          </span>
          {formatted.bsIso && (
            <>
              <span className="opacity-50">|</span>
              <span className="font-semibold whitespace-nowrap">
                {formatted.bsIso} BS
              </span>
            </>
          )}
          <span className="hidden 2xl:inline-flex items-center rounded-full bg-background/60 dark:bg-background/40 px-1.5 py-0.5 text-[10px] font-semibold">
            {isExpired ? "Expired" : `${formatted.daysLeft}d`}
          </span>
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-primary shrink-0" />
            <h4 className="text-sm font-semibold leading-none">Software License</h4>
          </div>
          <Badge variant={isExpired ? "destructive" : isExpiringSoon ? "secondary" : "default"}>
            {isExpired ? "Expired" : isExpiringSoon ? `${formatted.daysLeft} days left` : `Active (${formatted.daysLeft}d)`}
          </Badge>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          {statusHeadline}:
        </p>

        <div className="rounded-lg border border-border/60 bg-muted/40 p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">AD Date:</span>
            <span className="font-semibold text-foreground">
              {formatted.adReadable} ({formatted.adIso})
            </span>
          </div>
          {formatted.bsReadable && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">BS Date:</span>
              <span className="font-semibold text-foreground">
                {formatted.bsReadable} ({formatted.bsIso} BS)
              </span>
            </div>
          )}
          {status.company && (
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/50">
              <span className="text-muted-foreground">Licensed To:</span>
              <span className="font-medium text-foreground truncate max-w-[170px]">{status.company}</span>
            </div>
          )}
          {status.licenseId && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">License ID:</span>
              <span className="font-mono text-[11px] text-foreground">{status.licenseId}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-xs gap-1.5"
            disabled={loading}
            onClick={() => fetchLicenseStatus(true)}
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
