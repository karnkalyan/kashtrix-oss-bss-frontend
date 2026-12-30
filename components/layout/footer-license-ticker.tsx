"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { AlertTriangle, Bell, ShieldAlert } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/api";
import { NepaliFunctions } from "@/lib/nepaliFunctions";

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
  "isp admin",
  "super_admin",
  "super admin",
  "global admin",
  "global_admin",
]);

function canSeeLicensePaymentTicker(user: any): boolean {
  if (!user) return false;
  if (user.isPlatformSuperAdmin) return true;

  const roleName = typeof user.role === "string" ? user.role : user.role?.name;
  const normalizedRole = String(roleName || "").trim().toLowerCase();
  if (!normalizedRole) return false;

  if (ADMIN_ROLES.has(normalizedRole)) return true;

  // Global Account / Finance users only (strictly NOT branch-scoped)
  const isBranchScoped = Boolean(user.branchId) || normalizedRole.includes("branch");
  if (isBranchScoped) return false;

  return normalizedRole.includes("account") || normalizedRole.includes("finance");
}

function formatExpiryMeta(isoDate: string) {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;

  const nepalParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(parsed);

  const year = Number(nepalParts.find((p) => p.type === "year")?.value);
  const month = Number(nepalParts.find((p) => p.type === "month")?.value);
  const day = Number(nepalParts.find((p) => p.type === "day")?.value);

  const adReadable = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kathmandu",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);

  let bsReadable = "";
  try {
    const bs = NepaliFunctions.AD2BS({ year, month, day });
    if (bs && bs.year && bs.month && bs.day) {
      const bsMonths: string[] = NepaliFunctions.GetBsMonths() || [];
      const monthName = bsMonths[bs.month - 1] || String(bs.month);
      bsReadable = `${String(bs.day).padStart(2, "0")} ${monthName} ${bs.year} BS`;
    }
  } catch {
    // Fallback to AD only
  }

  const diffMs = parsed.getTime() - Date.now();
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  return { adReadable, bsReadable, daysLeft };
}

export function FooterLicenseTicker() {
  const { user } = useAuth();
  const [status, setStatus] = useState<LicenseStatus | null>(null);
  const lastFetchedRef = useRef<number>(0);

  const eligible = canSeeLicensePaymentTicker(user);

  const fetchStatus = useCallback(async () => {
    if (!eligible) return;
    const now = Date.now();
    if (now - lastFetchedRef.current < 60_000) return;
    lastFetchedRef.current = now;
    try {
      const res = await apiRequest<LicenseStatus>("/license/status", {
        method: "GET",
        suppressToast: true,
      });
      if (res) setStatus(res);
    } catch {
      // Silently ignore so footer never breaks layout
    }
  }, [eligible]);

  useEffect(() => {
    if (!eligible) {
      setStatus(null);
      return;
    }
    fetchStatus();
  }, [eligible, fetchStatus]);

  if (!eligible || !status?.expiresAt) return null;

  const meta = formatExpiryMeta(status.expiresAt);
  if (!meta) return null;

  // Only show starting 5 days before expiration (or when already expired)
  const isExpired = !status.active || meta.daysLeft <= 0;
  if (!isExpired && meta.daysLeft > 5) return null;

  // Severity tiers:
  // <= 1 day (or expired): Danger
  // <= 3 days (2–3 days): Warning
  // <= 5 days (4–5 days): Normal
  const severity: "danger" | "warning" | "normal" =
    isExpired || meta.daysLeft <= 1
      ? "danger"
      : meta.daysLeft <= 3
        ? "warning"
        : "normal";

  const dateLabel = meta.bsReadable
    ? `${meta.adReadable} (${meta.bsReadable})`
    : meta.adReadable;

  const message = isExpired
    ? `Software License Expired: Your software license expired on ${dateLabel}. Please complete your renewal payment immediately to restore and maintain smooth, uninterrupted operation.`
    : meta.daysLeft === 1
      ? `Final Software Payment Reminder: Your software license is going to expire tomorrow on ${dateLabel}. Please complete your payment today to ensure uninterrupted and smooth operation.`
      : `Software Payment Reminder: Your software license is going to expire on ${dateLabel} (${meta.daysLeft} days remaining). Please complete your payment on time for smooth and uninterrupted operation.`;

  const barClasses =
    severity === "danger"
      ? "bg-red-600 text-white border-t border-red-700"
      : severity === "warning"
        ? "bg-amber-400 text-slate-950 border-t border-amber-500"
        : "bg-slate-900 text-slate-100 border-t border-slate-700/80 dark:bg-slate-950";

  const pillClasses =
    severity === "danger"
      ? "bg-white/20 text-white"
      : severity === "warning"
        ? "bg-slate-950/15 text-slate-950"
        : "bg-sky-500/20 text-sky-300";

  const pillText =
    severity === "danger"
      ? isExpired
        ? "License Expired"
        : "Urgent • 1 Day Left"
      : severity === "warning"
        ? `Warning • ${meta.daysLeft} Days Left`
        : `Reminder • ${meta.daysLeft} Days Left`;

  return (
    <footer
      role="status"
      aria-live="polite"
      data-ui="license-ticker"
      data-severity={severity}
      className={`app-license-ticker shrink-0 w-full h-9 flex items-center overflow-hidden select-none text-xs font-medium z-30 ${barClasses}`}
    >
      <style jsx>{`
        @keyframes license-ticker-scroll {
          0% {
            transform: translateX(0%);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .license-ticker-track {
          display: flex;
          width: max-content;
          animation: license-ticker-scroll 28s linear infinite;
        }
        .license-ticker-wrap:hover .license-ticker-track {
          animation-play-state: paused;
        }
      `}</style>

      <div className="shrink-0 flex items-center gap-1.5 px-3 h-full border-r border-current/15">
        {severity === "danger" ? (
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
        ) : severity === "warning" ? (
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <Bell className="h-3.5 w-3.5 shrink-0" />
        )}
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap ${pillClasses}`}>
          {pillText}
        </span>
      </div>

      <div className="license-ticker-wrap flex-1 overflow-hidden whitespace-nowrap">
        <div className="license-ticker-track">
          <span className="px-8 tracking-wide">{message}</span>
          <span className="px-8 tracking-wide" aria-hidden="true">
            {message}
          </span>
        </div>
      </div>
    </footer>
  );
}
