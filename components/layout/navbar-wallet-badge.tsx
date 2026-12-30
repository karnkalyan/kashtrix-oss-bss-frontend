"use client";

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import Link from "next/link";
import { Wallet, Building2, GitBranch, RefreshCw, ChevronDown, ArrowRightLeft } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { useBranch } from "@/contexts/BranchContext";
import { apiRequest } from "@/lib/api";

interface SubBranchItem {
  id: number;
  name: string;
  code?: string | null;
  parentId?: number | null;
  parentName?: string;
  walletBalance: number;
}

interface OrganizationItem {
  id: number;
  name: string;
  code?: string | null;
  walletBalance: number;
  subBranchCount?: number;
  subBranchesBalance?: number;
  subBranches?: SubBranchItem[];
}

interface MyWalletBalanceData {
  scope: "GLOBAL" | "ORGANIZATION" | "BRANCH";
  canManageCompanyWallet?: boolean;
  company: { id: number; name: string; walletBalance: number } | null;
  organization: { id: number; name: string; code?: string | null; walletBalance: number } | null;
  branch: { id: number; name: string; code?: string | null; parentId?: number | null; walletBalance: number } | null;
  totalOrganizationBalance: number;
  totalSubBranchBalance: number;
  totalRemaining: number;
  organizations: OrganizationItem[];
  subBranches: SubBranchItem[];
}

function formatNPRFull(value: number | null | undefined): string {
  const num = Number(value || 0);
  return `NPR ${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatNPRCompact(value: number | null | undefined): string {
  const num = Number(value || 0);
  return `NPR ${num.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export function NavbarWalletBadge() {
  const { user, hasPermission } = useAuth();
  const { selectedBranchId } = useBranch();
  const [data, setData] = useState<MyWalletBalanceData | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [filterText, setFilterText] = useState("");
  const lastFetchedAtRef = useRef<number>(0);

  const roleName = typeof user?.role === "string" ? user.role : user?.role?.name;
  const isCustomer = String(roleName || "").toLowerCase() === "customer";
  const canShowBalanceHeader = Boolean(user && !isCustomer && hasPermission("finance_show_balance_header"));

  const fetchBalance = useCallback(
    async (force = false) => {
      if (!canShowBalanceHeader) return;
      const now = Date.now();
      if (!force && now - lastFetchedAtRef.current < 1500) return;
      lastFetchedAtRef.current = now;
      setLoading(true);
      try {
        const res = await apiRequest<{ success: boolean; data: MyWalletBalanceData | null }>(
          "/wallet/my-balance",
          { method: "GET", suppressToast: true }
        );
        setData(res?.data ?? null);
      } catch {
        // Silent in navbar so we never disrupt navigation
      } finally {
        setLoading(false);
      }
    },
    [canShowBalanceHeader]
  );

  useEffect(() => {
    if (!canShowBalanceHeader) {
      setData(null);
      return;
    }
    fetchBalance(true);
  }, [canShowBalanceHeader, selectedBranchId, fetchBalance]);

  useEffect(() => {
    if (!canShowBalanceHeader) return;

    const handleWalletUpdated = () => {
      fetchBalance(true);
    };

    const handleWindowFocus = () => {
      if (Date.now() - lastFetchedAtRef.current > 15000) {
        fetchBalance(true);
      }
    };

    window.addEventListener("wallet-balance-updated", handleWalletUpdated);
    window.addEventListener("focus", handleWindowFocus);
    return () => {
      window.removeEventListener("wallet-balance-updated", handleWalletUpdated);
      window.removeEventListener("focus", handleWindowFocus);
    };
  }, [canShowBalanceHeader, fetchBalance]);

  const filteredOrgs = useMemo(() => {
    if (!data?.organizations) return [];
    const q = filterText.trim().toLowerCase();
    if (!q) return data.organizations;
    return data.organizations.filter(
      (org) =>
        org.name.toLowerCase().includes(q) ||
        (org.code && org.code.toLowerCase().includes(q)) ||
        (org.subBranches || []).some((sb) => sb.name.toLowerCase().includes(q))
    );
  }, [data, filterText]);

  const filteredSubBranches = useMemo(() => {
    if (!data?.subBranches) return [];
    const q = filterText.trim().toLowerCase();
    if (!q) return data.subBranches;
    return data.subBranches.filter(
      (sb) =>
        sb.name.toLowerCase().includes(q) ||
        (sb.parentName && sb.parentName.toLowerCase().includes(q))
    );
  }, [data, filterText]);

  if (!canShowBalanceHeader) return null;

  const orgAmount =
    data?.scope === "GLOBAL"
      ? data.totalOrganizationBalance
      : data?.organization?.walletBalance ?? 0;

  const branchAmount =
    data?.scope === "GLOBAL"
      ? data.totalSubBranchBalance
      : data?.scope === "ORGANIZATION"
        ? data.totalSubBranchBalance
        : data?.branch?.walletBalance ?? 0;

  const canSeeCompany = Boolean(data?.canManageCompanyWallet && data?.company);
  const companyAmount = canSeeCompany ? (data?.company?.walletBalance ?? 0) : 0;

  return (
    <Popover open={open} onOpenChange={(nextOpen) => {
      setOpen(nextOpen);
      if (nextOpen) fetchBalance(true);
    }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1.5 h-8 px-2.5 rounded-full border border-border/60 bg-background/70 hover:bg-background/95 hover:border-primary/40 transition-all text-[11px] font-medium shadow-sm cursor-pointer shrink-0 whitespace-nowrap"
          title="Organization & Branch Remaining Wallet Balance (Click for breakdown)"
        >
          <Wallet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />

          {!data ? (
            <span className="text-muted-foreground">Wallet...</span>
          ) : data.scope === "GLOBAL" ? (
            <div className="flex items-center gap-2">
              {canSeeCompany && (
                <>
                  <span className="hidden xl:inline-flex items-center gap-1">
                    <span className="text-muted-foreground">Main:</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatNPRCompact(companyAmount)}
                    </span>
                  </span>
                  <span className="hidden xl:inline text-border">|</span>
                </>
              )}
              <span className="inline-flex items-center gap-1">
                <span className="text-muted-foreground">Org:</span>
                <span className="font-semibold text-blue-600 dark:text-blue-400">
                  {formatNPRCompact(orgAmount)}
                </span>
              </span>
              <span className="text-border">|</span>
              <span className="inline-flex items-center gap-1">
                <span className="text-muted-foreground">Branch:</span>
                <span className="font-semibold text-purple-600 dark:text-purple-400">
                  {formatNPRCompact(branchAmount)}
                </span>
              </span>
            </div>
          ) : data.scope === "ORGANIZATION" ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <span className="text-muted-foreground">Org:</span>
                <span className="font-semibold text-blue-600 dark:text-blue-400">
                  {formatNPRCompact(orgAmount)}
                </span>
              </span>
              <span className="hidden sm:inline text-border">|</span>
              <span className="hidden sm:inline-flex items-center gap-1">
                <span className="text-muted-foreground">Branches:</span>
                <span className="font-semibold text-purple-600 dark:text-purple-400">
                  {formatNPRCompact(branchAmount)}
                </span>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {data.organization && (
                <>
                  <span className="hidden sm:inline-flex items-center gap-1">
                    <span className="text-muted-foreground">Org:</span>
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      {formatNPRCompact(orgAmount)}
                    </span>
                  </span>
                  <span className="hidden sm:inline text-border">|</span>
                </>
              )}
              <span className="inline-flex items-center gap-1">
                <span className="text-muted-foreground">Branch:</span>
                <span
                  className={`font-semibold ${
                    branchAmount <= 0
                      ? "text-destructive"
                      : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {formatNPRCompact(branchAmount)}
                </span>
              </span>
            </div>
          )}

          <ChevronDown className="h-3 w-3 text-muted-foreground shrink-0" />
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-[340px] sm:w-[390px] p-0 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="text-sm font-semibold leading-none">Wallet Remaining Balance</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {data?.scope === "GLOBAL"
                  ? canSeeCompany
                    ? "Company, Organizations & Sub-Branches"
                    : "Organizations & Sub-Branches"
                  : data?.scope === "ORGANIZATION"
                    ? `${data.organization?.name || "Organization"} & Sub-Branches`
                    : `${data?.branch?.name || "Branch"} Wallet`}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => fetchBalance(true)}
            disabled={loading}
            title="Refresh balances"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>

        <div className="p-3 space-y-3">
          {/* Summary Grid */}
          <div className="grid grid-cols-2 gap-2">
            {canSeeCompany && (
              <div className="col-span-2 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                <span className="text-xs font-medium text-emerald-800 dark:text-emerald-200">
                  Company Main Account
                </span>
                <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                  {formatNPRFull(companyAmount)}
                </span>
              </div>
            )}

            <div className="p-2.5 rounded-lg bg-blue-500/10 border border-blue-500/20">
              <div className="flex items-center gap-1 text-[11px] text-blue-700 dark:text-blue-300 font-medium">
                <Building2 className="h-3 w-3" />
                {data?.scope === "GLOBAL"
                  ? "Total Org Remaining"
                  : data?.organization?.name || "Organization"}
              </div>
              <div className="text-sm font-bold text-blue-700 dark:text-blue-300 mt-1">
                {formatNPRFull(orgAmount)}
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-purple-500/10 border border-purple-500/20">
              <div className="flex items-center gap-1 text-[11px] text-purple-700 dark:text-purple-300 font-medium">
                <GitBranch className="h-3 w-3" />
                {data?.scope === "BRANCH"
                  ? data?.branch?.name || "Branch Remaining"
                  : "Total Branch Remaining"}
              </div>
              <div className="text-sm font-bold text-purple-700 dark:text-purple-300 mt-1">
                {formatNPRFull(branchAmount)}
              </div>
            </div>
          </div>

          {/* Search box if many organizations/branches */}
          {((data?.organizations?.length || 0) + (data?.subBranches?.length || 0) > 4) && (
            <Input
              className="h-8 text-xs"
              placeholder="Filter organization or branch..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
          )}

          {/* Breakdown list */}
          {data?.scope === "GLOBAL" && filteredOrgs.length > 0 && (
            <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Organizations & Branches
              </p>
              {filteredOrgs.map((org) => (
                <div key={org.id} className="rounded-md border bg-muted/20 p-2 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold truncate pr-2">{org.name}</span>
                    <span className="font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                      {formatNPRFull(org.walletBalance)}
                    </span>
                  </div>
                  {org.subBranches && org.subBranches.length > 0 && (
                    <div className="pl-2 border-l border-border/70 space-y-0.5 pt-0.5">
                      {org.subBranches.map((sb) => (
                        <div key={sb.id} className="flex items-center justify-between text-[11px]">
                          <span className="text-muted-foreground truncate pr-2">{sb.name}</span>
                          <span className="font-medium text-purple-600 dark:text-purple-400 whitespace-nowrap">
                            {formatNPRFull(sb.walletBalance)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {data?.scope === "ORGANIZATION" && filteredSubBranches.length > 0 && (
            <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Sub-Branch Remaining Balances
              </p>
              {filteredSubBranches.map((sb) => (
                <div
                  key={sb.id}
                  className="flex items-center justify-between text-xs px-2 py-1.5 rounded border bg-muted/20"
                >
                  <span className="truncate pr-2">{sb.name}</span>
                  <span className="font-semibold text-purple-600 dark:text-purple-400 whitespace-nowrap">
                    {formatNPRFull(sb.walletBalance)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Footer Quick Links */}
          <div className="flex flex-wrap gap-1.5 pt-2 border-t">
            {canSeeCompany && (
              <Link href="/finance/wallet/company" onClick={() => setOpen(false)} className="flex-1">
                <Button variant="outline" size="sm" className="w-full h-7 text-xs">
                  Company
                </Button>
              </Link>
            )}
            {data?.scope === "GLOBAL" && (
              <Link href="/finance/wallet/organizations" onClick={() => setOpen(false)} className="flex-1">
                <Button variant="outline" size="sm" className="w-full h-7 text-xs">
                  Orgs
                </Button>
              </Link>
            )}
            {(data?.scope === "GLOBAL" || data?.scope === "ORGANIZATION") && (
              <Link href="/finance/wallet/branches" onClick={() => setOpen(false)} className="flex-1">
                <Button variant="outline" size="sm" className="w-full h-7 text-xs">
                  Branches
                </Button>
              </Link>
            )}
            <Link href="/finance/wallet/transactions" onClick={() => setOpen(false)} className="flex-1">
              <Button variant="default" size="sm" className="w-full h-7 text-xs gap-1">
                <ArrowRightLeft className="h-3 w-3" />
                Ledger
              </Button>
            </Link>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
