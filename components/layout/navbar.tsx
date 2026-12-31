"use client";

import type React from "react";
import { useState, useEffect } from "react";
import { Menu, Search, X, Headset, CircleHelp, Settings, WalletCards } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserNav } from "@/components/layout/user-nav";
import { SearchModal } from "@/components/layout/search-modal";
import { MessagesDropdown } from "@/components/layout/messages-dropdown";
import { NotificationsDropdown } from "@/components/layout/notifications-dropdown";
import { TasksDropdown } from "@/components/layout/tasks-dropdown";
import { TicketsDropdown } from "@/components/layout/tickets-dropdown";
import { InquiryDialog } from "@/components/layout/inquery";
import { BranchSwitcher } from "@/components/layout/branch-switcher";
import { SipSoftphone } from "@/components/asterisk/SipSoftphone";
import { NavbarLicenseBadge } from "@/components/layout/navbar-license-badge";
import { NavbarClockBadge } from "@/components/layout/navbar-clock-badge";
import { NavbarWalletBadge } from "@/components/layout/navbar-wallet-badge";
import { NavbarSmsCreditBadge } from "@/components/layout/navbar-sms-credit-badge";
import { NavbarWhatsAppToggle } from "@/components/layout/navbar-whatsapp-toggle";
import { NavbarLiveAudio } from "@/components/layout/navbar-live-audio";
import { NavbarAiActivityMonitor } from "@/components/layout/navbar-ai-activity-monitor";
import { useAuth } from "@/contexts/AuthContext";
import { useBranch } from "@/contexts/BranchContext";
import { apiRequest } from "@/lib/api";
import { useWebSocket } from "@/contexts/WebSocketContext";

interface NavbarProps {
  onMenuClick: () => void;
}

export function Navbar({ onMenuClick }: NavbarProps) {
  const [showSearch, setShowSearch] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [inquiryDialogOpen, setInquiryDialogOpen] = useState(false);
  const [activeCallsCount, setActiveCallsCount] = useState(0);
  const [yeastarConfigured, setYeastarConfigured] = useState(false);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const { user } = useAuth();
  const { branches } = useBranch();
  const { on } = useWebSocket();
  const roleName = typeof user?.role === "string" ? user.role : user?.role?.name;
  const normalizedRole = String(roleName || "").toLowerCase();
  const isCustomer = normalizedRole === "customer";
  const isGlobalRole = [
    "administrator",
    "admin",
    "super admin",
    "superadmin",
    "isp_admin",
    "isp admin",
    "global manager",
    "global admin",
  ].includes(normalizedRole) || normalizedRole.startsWith("global ");
  const showMobileBranchSwitcher = Boolean(!isCustomer && !isGlobalRole && branches.length > 1);
  const assignedExtension = String(user?.yeastarExt || user?.extId || "").trim();
  const resellerId = user?.resellerId ? Number(user.resellerId) : null;

  useEffect(() => {
    if (!resellerId) return;
    let active = true;
    const loadBalance = async () => {
      try {
        const response = await apiRequest<{ success: boolean; data?: { balance?: number | string; availableBalance?: number | string } }>("/wallets", { suppressToast: true });
        if (active && response?.success) setWalletBalance(Number(response.data?.availableBalance ?? response.data?.balance ?? 0));
      } catch {
        if (active) setWalletBalance(null);
      }
    };
    void loadBalance();
    const timer = window.setInterval(() => void loadBalance(), 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [resellerId]);

  // Keyboard shortcut for search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchModalOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Check active calls and open inquiry on realtime call events
  useEffect(() => {
    // Wait for auth hydration so a customer is never briefly treated as staff.
    if (!user) return;
    // Customer accounts never use the PBX controls. Avoid probing Yeastar from
    // every customer portal page (including the dashboard and chat).
    if (isCustomer) {
      setYeastarConfigured(false);
      setActiveCallsCount(0);
      return;
    }
    let alive = true;
    const checkYeastarStatus = async () => {
      try {
        const status = await apiRequest<any>("/yeaster/status", { method: "GET", suppressToast: true });
        const configured = Boolean(status?.configured || status?.isActive || status?.enabled);
        if (alive) setYeastarConfigured(configured);
        return configured;
      } catch {
        if (alive) setYeastarConfigured(false);
        return false;
      }
    };

    const checkActiveCalls = async (configured = yeastarConfigured) => {
      if (!configured || !assignedExtension) {
        setActiveCallsCount(0);
        return;
      }
      try {
        const response = await apiRequest<any>(`/yeaster/calls/my-extension`, { method: "GET", suppressToast: true });
        const count = (response?.data?.calllist || []).reduce(
          (total: number, item: any) => total + (item.numbercalls?.length || 0),
          0
        );
        setActiveCallsCount(count);
      } catch (error) {
        console.error("Failed to fetch active calls:", error);
        setActiveCallsCount(0);
      }
    };

    checkYeastarStatus().then((configured) => checkActiveCalls(configured));

    const handleCallEvent = (event: any) => {
      const eventType = String(event?.eventType || event?.data?.event || "").toLowerCase();
      if (!["callstatus", "newcdr", "forward", "tranfer", "transfer", "callfailed"].includes(eventType)) return;

      const members = event?.data?.members || [];
      const isForMe = assignedExtension && members.some((member: any) =>
        String(member.ext?.number || "") === assignedExtension ||
        String(member.inbound?.to || "") === assignedExtension ||
        String(member.inbound?.callpath || "") === assignedExtension ||
        String(member.outbound?.from || "") === assignedExtension ||
        String(member.outbound?.to || "") === assignedExtension
      );
      if (!yeastarConfigured || !isForMe) return;

      const statuses = members.flatMap((member: any) => [
        member.ext?.memberstatus,
        member.inbound?.memberstatus,
        member.outbound?.memberstatus,
      ].filter(Boolean));
      const ended = eventType === "newcdr" || statuses.some((status: string) => String(status).toUpperCase() === "BYE");
      setActiveCallsCount(prev => ended ? Math.max(0, prev - 1) : Math.max(1, prev));
      setInquiryDialogOpen(true);
      checkActiveCalls();
    };

    const unsubscribeStatus = on("yeastar.call.status", handleCallEvent);
    const unsubscribeEvent = on("yeastar.event", handleCallEvent);

    return () => {
      alive = false;
      unsubscribeStatus();
      unsubscribeEvent();
    };
  }, [on, assignedExtension, yeastarConfigured, isCustomer, user]);

  const handleOpenChange = (open: boolean) => {
    setSearchModalOpen(open);
    if (!open) setSearchQuery("");
  };

  // Derive styles from resolvedTheme — no MutationObserver needed.
  // During SSR / before mount, default to light so server & client match.
  return (
    <>
      <header className="glass-navbar sticky top-0 z-40 w-full border-b border-violet-200/70 bg-white/95 shadow-[0_6px_20px_-14px_rgba(79,46,229,0.16)] backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/95">
        <div className="flex h-[62px] items-center gap-2 px-3 lg:px-4 overflow-hidden">
          {/* ZONE 1: Left Menu + Compact Global Search */}
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              variant="outline"
              size="icon"
              onClick={onMenuClick}
              aria-label="Toggle navigation"
              className={`h-9 w-9 shrink-0 rounded-xl border-violet-200/70 bg-violet-50/40 text-violet-700 shadow-sm hover:bg-violet-100 dark:border-slate-700 dark:bg-slate-800 dark:text-violet-300 ${isCustomer ? "hidden md:inline-flex" : ""}`}
            >
              <Menu className="h-4 w-4" />
            </Button>

            <div className={`${showSearch ? "flex" : "hidden md:flex"} w-[160px] lg:w-[190px] xl:w-[220px] shrink-0 items-center`}>
              <div className="relative w-full group">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-violet-500/80 group-hover:text-violet-600 transition-colors duration-200" />
                <Input
                  type="search"
                  placeholder="Search anything..."
                  className="h-9 w-full rounded-xl border border-violet-200/70 bg-violet-50/35 pl-8 pr-7 text-xs shadow-sm transition-all placeholder:text-muted-foreground/75 hover:border-violet-300 focus-visible:border-violet-500 focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-violet-500/15 dark:border-slate-700 dark:bg-slate-800/70 2xl:pr-13"
                  onClick={() => setSearchModalOpen(true)}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && setSearchModalOpen(true)}
                />
                {searchQuery && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6 opacity-70 hover:opacity-100"
                    onClick={() => setSearchQuery("")}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                )}
                <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 hidden 2xl:inline-flex h-4 select-none items-center gap-0.5 rounded border bg-muted px-1 font-mono text-[9px] font-medium text-muted-foreground">
                  Ctrl K
                </kbd>
              </div>
            </div>
          </div>

          {/* ZONE 2: Center Scrollable Status Strip (never overflows or overlaps Zone 1/3) */}
          <div className="flex flex-1 min-w-0 items-center gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <NavbarClockBadge />
            {!isCustomer && <NavbarWalletBadge />}
            {!isCustomer && !isGlobalRole && (
              <BranchSwitcher className="hidden lg:flex shrink-0" />
            )}
            {!isCustomer && <NavbarLicenseBadge />}
            {!isCustomer && <NavbarSmsCreditBadge />}
            {resellerId && (
              <Link
                href="/finance/wallet"
                className="hidden h-8 shrink-0 items-center gap-1.5 rounded-full border border-border/70 bg-card px-2.5 text-[11px] font-semibold text-primary shadow-sm md:inline-flex whitespace-nowrap"
                title="Available reseller wallet balance"
              >
                <WalletCards className="size-3.5 shrink-0" />
                NPR {Number(walletBalance || 0).toLocaleString()}
              </Link>
            )}
          </div>

          {/* ZONE 3: Right Operations & Account Cluster (strictly shrink-0, zero cropping) */}
          <div className="flex shrink-0 items-center gap-1 pl-1.5 border-l border-border/50">
            {/* Mobile search toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 rounded-xl md:hidden"
              onClick={() => setShowSearch(!showSearch)}
              aria-label={showSearch ? "Close search" : "Open search"}
            >
              {showSearch ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </Button>

            {/* Live Comms / AI Operations */}
            {!isCustomer && (
              <div className="flex shrink-0 items-center gap-1">
                <NavbarWhatsAppToggle />
                <NavbarAiActivityMonitor />
                <NavbarLiveAudio />
                <SipSoftphone mode="navbar" />
              </div>
            )}

            {/* Inquiry Button */}
            {yeastarConfigured && (
              <Button
                variant="ghost"
                size="icon"
                className="relative hidden h-8 w-8 shrink-0 rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground md:inline-flex"
                onClick={() => setInquiryDialogOpen(true)}
                aria-label="Call inquiry"
                title="Call inquiry"
              >
                <Headset className="h-4 w-4" />
                {activeCallsCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-80" />
                    <span className="relative inline-flex rounded-full h-4 w-4 bg-red-600 text-[9px] text-white items-center justify-center">
                      {activeCallsCount > 9 ? "9+" : activeCallsCount}
                    </span>
                  </span>
                )}
              </Button>
            )}

            <div className="hidden md:block h-4 w-px bg-border/60 mx-0.5 shrink-0" />

            {/* Utility Dropdowns + Settings + Theme + Profile */}
            <div className="flex shrink-0 items-center gap-0.5">
              <Button
                asChild
                variant="ghost"
                size="icon"
                className="hidden h-8 w-8 shrink-0 rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground xl:inline-flex"
                title="System settings"
              >
                <Link href="/master-settings" aria-label="System settings">
                  <Settings className="size-4" />
                </Link>
              </Button>
              {!isCustomer && <TasksDropdown className="hidden md:flex shrink-0" />}
              {!isCustomer && <TicketsDropdown className="hidden md:flex shrink-0" />}
              {!isCustomer && <MessagesDropdown className="hidden lg:flex shrink-0" />}
              {!isCustomer && <NotificationsDropdown className="hidden sm:flex shrink-0" />}
              <ThemeToggle />
              <UserNav />
            </div>
          </div>
        </div>
        {showMobileBranchSwitcher && (
          <div className="flex lg:hidden items-center justify-between gap-2 px-3 py-1.5 border-t border-border/40 bg-background/50">
            <span className="text-[11px] font-medium text-muted-foreground shrink-0">Branch:</span>
            <BranchSwitcher className="flex-1 min-w-0" triggerClassName="w-full h-8 text-xs" />
          </div>
        )}
      </header>

      <SearchModal open={searchModalOpen} onOpenChange={handleOpenChange} initialQuery={searchQuery} />

      {yeastarConfigured && (
        <InquiryDialog
          open={inquiryDialogOpen}
          onOpenChange={setInquiryDialogOpen}
          onCallsCountChange={setActiveCallsCount}
        />
      )}
    </>
  );
}
