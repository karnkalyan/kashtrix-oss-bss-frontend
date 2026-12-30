"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { HorizontalNavBar } from "@/components/layout/horizontal-nav";
import { FooterLicenseTicker } from "@/components/layout/footer-license-ticker";
import { FloatingAiChat } from "@/components/layout/floating-ai-chat";
import { Sidebar } from "@/components/layout/sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { usePlatformCustomization } from "@/contexts/PlatformCustomizationContext";
import { useThemeTemplate } from "@/contexts/ThemeTemplateContext";
import { toast } from "react-hot-toast";
import { resolveDefaultLandingPath } from "@/lib/default-route";

const pathPermissionMap: Record<string, string | string[]> = {
  "/admin/users": "users_read",
  "/admin/roles": "roles_read",
  "/dashboard/overview": ["dashboard_overview", "dashboard_view"],
  "/dashboard/real-time": ["dashboard_realtime", "dashboard_view"],
  "/dashboards/main": ["dashboard_main", "dashboard_view"],
  "/dashboards/today": ["dashboard_today", "dashboard_view"],
  "/dashboards/customer": ["dashboard_customer", "dashboard_view"],
  "/dashboards/expiring": ["dashboard_expiring", "dashboard_view"],
  "/dashboards/finance": ["dashboard_finance", "dashboard_view"],
  "/dashboards/nas": ["dashboard_nas", "dashboard_view"],
  "/dashboards/system-information": ["dashboard_system_info", "dashboard_view"],
  "/dashboards/tickets": ["dashboard_tickets", "dashboard_view"],
  "/dashboards/tasks": ["dashboard_tasks", "dashboard_view"],
  "/dashboards/billing": ["dashboard_billing", "dashboard_view"],
  "/customers/new": "customer_create",
  "/customers": "customer_read",
  "/branch": "branches_read",
  "/department": "departments_read",
  "/membership": "membership_read",
  "/leads": "lead_read",
  "/existing-isp": "existingisp_read",
  "/sms-campaign": "lead_read",
  "/radius/disconnect": "customer_update",
  "/tr069": "olt_read",
  "/nas": "nas_read",
  "/fiber/olt": "olt_read",
  "/fiber/ont": "olt_read",
  "/fiber/map": "olt_read",
  "/fiber/service": "olt_read",
  "/inventory/assigned": "inventory_read",
  "/inventory/requisitions": ["nav_inventory_requisition", "nav_finance_requests", "inventory_read", "billing_read"],
  "/inventory/stock-out": ["nav_inventory_stock_out", "inventory_manage", "inventory_read"],
  "/inventory/stock-receive": ["nav_inventory_stock_receive", "inventory_read"],
  "/inventory/lifecycle": "inventory_read",
  "/settings/radius-pools": "settings_read",
  "/inventory": ["inventory_read", "inventory_manage"],
  "/inventory/bulk": "bulk_inventory_read",
  "/drums": "drums_read",
  "/finance/recharge": "billing_read_self",
  "/finance/renew": "billing_read_self",
  "/finance/invoices": "billing_read_self",
  "/finance/invoice-ranges": "billing_update",
  "/finance/requests": ["nav_inventory_requisition", "nav_finance_requests", "billing_read"],
  "/tasks": ["tasks_read", "tasks_read_self"],
  "/tickets": ["tickets_read", "tickets_read_self"],
  "/support/software-forum": ["nav_support_software_forum", "support_software_forum_create"],
  "/mail/templates": "settings_read",
  "/mail": "dashboard_view",
  "/nettv": "services_read",
  "/accounting": "services_read",
  "/voip": ["asterisk_read", "yeaster_read", "services_read"],
  "/tshul": "services_read",
  "/nepurix": "services_read",
  "/yeaster": ["yeaster_read", "services_read"],
  "/asterisk": ["asterisk_read", "services_read"],
  "/radius": "services_read",
  "/services": "services_read",
  "/dashboard/settings": "settings_read",
  "/master-settings": "settings_read",
  "/reports": "reports_read",
  "/admin/audit-log": "audit_log_read",
};

const DashboardShellContext = createContext(false);

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const isInsideSharedShell = useContext(DashboardShellContext);

  // Existing pages still wrap their content in DashboardLayout. Once the
  // root-level shell is active, those wrappers become transparent so route
  // changes do not remount the navbar/sidebar and their global API effects.
  if (isInsideSharedShell) return <>{children}</>;

  return <DashboardLayoutShell>{children}</DashboardLayoutShell>;
}

function DashboardLayoutShell({ children }: { children: React.ReactNode }) {
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  
  const { user, loading, hasPermission, isPlatformSuperAdmin } = useAuth();
  const { customization, isPageHidden } = usePlatformCustomization();
  const { layoutConfig } = useThemeTemplate();
  const isHorizontalLayout = layoutConfig.layoutMode === "horizontal";
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthorized, setIsAuthorized] = useState(true);
  const [ispDisplayName, setIspDisplayName] = useState<string>("");
  const roleName = typeof user?.role === "string" ? user.role : user?.role?.name;
  const normalizedRole = String(roleName || "").toLowerCase();
  const isCustomer = normalizedRole === "customer";
  const isFieldStaff = normalizedRole.includes("field staff") || normalizedRole.includes("field_staff");
  const useMobilePortalLayout = isMobile && (isCustomer || isFieldStaff);

  useEffect(() => {
    const dark = document.documentElement.classList.contains("dark");
    setIsDarkMode(dark);
    setMounted(true);

    const obs = new MutationObserver(() => {
      setIsDarkMode(document.documentElement.classList.contains("dark"));
    });
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    const fromUser =
      user?.isp?.companyName ||
      user?.isp?.name ||
      user?.ispName ||
      user?.companyName ||
      "";
    if (fromUser) {
      setIspDisplayName(String(fromUser));
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/isp/public", { credentials: "include" });
        if (!res.ok) return;
        const json = await res.json();
        const data = json?.data || json;
        const resolved = data?.companyName || data?.name || data?.displayName || "";
        if (!cancelled && resolved) setIspDisplayName(String(resolved));
      } catch {
        // ignore fallback
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => {
    const effectiveBrand = customization.serviceNameOverride || ispDisplayName;
    if (typeof document === "undefined" || !effectiveBrand) return;
    const rawTitle = document.title || "";
    const cleanedBase = rawTitle
      .replace(/\s*\|\s*(KisanNET Dashboard|Simul ISP Dashboard|ISP Dashboard)$/i, "")
      .replace(/\s*-\s*(ISP Dashboard|ISP Management Dashboard)$/i, "")
      .trim();
    if (!cleanedBase || /^(ISP Management Dashboard|Radius Manager)$/i.test(cleanedBase)) {
      document.title = `${effectiveBrand} - ISP Dashboard`;
    } else if (!cleanedBase.toLowerCase().includes(effectiveBrand.toLowerCase())) {
      document.title = `${cleanedBase} | ${effectiveBrand}`;
    }
  }, [pathname, ispDisplayName, customization.serviceNameOverride]);

  useEffect(() => {
    const resize = () => {
      setIsMobile(window.innerWidth < 768);
      setSidebarOpen(window.innerWidth >= 1024);
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (layoutConfig.layoutMode === "compact") {
      setSidebarOpen(false);
    } else if (layoutConfig.layoutMode === "vertical" || layoutConfig.layoutMode === "detached") {
      const saved = localStorage.getItem("sidebar-state");
      setSidebarOpen(saved ? saved === "open" : window.innerWidth >= 1024);
    }
  }, [mounted, layoutConfig.layoutMode]);

  useEffect(() => {
    if (!mounted) return;
    localStorage.setItem("sidebar-state", sidebarOpen ? "open" : "closed");
  }, [sidebarOpen, mounted]);

  useEffect(() => {
    if (loading || !mounted) return;

    if ((pathname?.startsWith("/super-admin") || pathname?.startsWith("/reports/custom") || pathname?.startsWith("/secure-settings")) && !isPlatformSuperAdmin) {
      const fallbackPath = resolveDefaultLandingPath(hasPermission, normalizedRole);
      setIsAuthorized(false);
      toast.error("Access Denied: This section is strictly restricted to Software Team Super Admin.");
      if (fallbackPath && fallbackPath !== pathname) {
        router.replace(fallbackPath);
      }
      return;
    }

    if (!isPlatformSuperAdmin && isPageHidden(pathname || "")) {
      const fallbackPath = resolveDefaultLandingPath(hasPermission, normalizedRole);
      setIsAuthorized(false);
      toast.error("This page has been disabled in Platform Setup.");
      if (fallbackPath && fallbackPath !== pathname) {
        router.replace(fallbackPath);
      }
      return;
    }

    // Guard matching paths
    const keys = Object.keys(pathPermissionMap).sort((a, b) => b.length - a.length);
    const matchedKey = keys.find(key => pathname === key || pathname.startsWith(key + "/"));

    if (matchedKey) {
      const permission = /^\/customers\/\d+(?:\/|$)/.test(pathname)
        ? "customer_read"
        : pathPermissionMap[matchedKey];
      const isAllowed = Array.isArray(permission)
        ? permission.length === 0 || permission.some(item => hasPermission(item))
        : hasPermission(permission);
      if (!isAllowed) {
        const fallbackPath = resolveDefaultLandingPath(hasPermission, normalizedRole);
        if (fallbackPath && fallbackPath !== pathname) {
          setIsAuthorized(false);
          router.replace(fallbackPath);
          return;
        }
        setIsAuthorized(false);
        toast.error("Access Denied: You do not have permission to view this page.");
        return;
      }
    }
    setIsAuthorized(true);
  }, [pathname, user, loading, router, hasPermission, mounted, isPlatformSuperAdmin, isPageHidden, normalizedRole]);

  useEffect(() => {
    if (!mounted || loading || !user) return;
    
    const checkLoginNotifications = async () => {
      const toasted = sessionStorage.getItem("login-items-toasted");
      if (toasted === "true") return;

      try {
        const { apiRequest } = await import("@/lib/api");
        
        // Fetch tasks
        const tasks = await apiRequest<any[]>("/tasks").catch(() => []);
        const activeTasks = Array.isArray(tasks) ? tasks.filter((t: any) => 
          (t.assignedToId === user.id || t.assignedTo?.id === user.id) &&
          ["PENDING", "ACCEPTED", "IN_PROGRESS"].includes(t.status)
        ) : [];

        // Fetch tickets
        const ticketsRes = await apiRequest<any>("/tickets?limit=100").catch(() => null);
        const ticketsList = ticketsRes?.data || [];
        const activeTickets = Array.isArray(ticketsList) ? ticketsList.filter((t: any) => 
          (t.assignedToId === user.id || t.assignedTo?.id === user.id) &&
          ["OPEN", "IN_PROGRESS"].includes(t.status)
        ) : [];

        if (activeTasks.length > 0 || activeTickets.length > 0) {
          toast.success(
            `Welcome back, ${user.name || user.email || "User"}! You have ${activeTasks.length} active task(s) and ${activeTickets.length} open ticket(s) assigned to you.`,
            { duration: 8000 }
          );
        }
      } catch (err) {
        console.error("Error fetching login notification counts:", err);
      } finally {
        sessionStorage.setItem("login-items-toasted", "true");
      }
    };

    checkLoginNotifications();
  }, [user, loading, mounted]);

  const roleLower = String(typeof user?.role === "string" ? user.role : (user?.role as any)?.name || "").toLowerCase();
  const isSuperAdmin = ["administrator", "admin", "isp_admin", "super_admin", "super admin", "global admin", "global_admin"].includes(roleLower);
  const isCustomerProfilePage = Boolean(pathname && /^\/customers\/\d+/.test(pathname));
  const canCopyData =
    isSuperAdmin ||
    hasPermission("allow_data_copy") ||
    (isCustomerProfilePage && hasPermission("allow_customer_profile_copy"));

  return (
    <DashboardShellContext.Provider value={true}>
      <div
        className="flex h-[100dvh] w-full overflow-hidden"
        style={{ backgroundColor: "var(--theme-bg)", color: "var(--theme-text)" }}
        data-theme={mounted ? (isDarkMode ? "dark" : "light") : undefined}
        data-dashboard-shell="shared"
        suppressHydrationWarning
      >
        {!useMobilePortalLayout && (!isHorizontalLayout || isMobile) && (
          <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {!useMobilePortalLayout && <Navbar onMenuClick={() => setSidebarOpen((o) => !o)} />}
          {!useMobilePortalLayout && isHorizontalLayout && <HorizontalNavBar />}
          <main
            className={`min-h-0 flex-1 overflow-auto overscroll-contain p-3 pb-24 sm:p-4 md:p-6 md:pb-6 ${!canCopyData ? "select-none" : ""}`}
            onCopy={(e) => {
              if (canCopyData) return;
              const tag = (e.target as HTMLElement | null)?.tagName;
              if (tag !== "INPUT" && tag !== "TEXTAREA") {
                e.preventDefault();
              }
            }}
            onCut={(e) => {
              if (canCopyData) return;
              const tag = (e.target as HTMLElement | null)?.tagName;
              if (tag !== "INPUT" && tag !== "TEXTAREA") {
                e.preventDefault();
              }
            }}
          >
            <div className="app-main-inner w-full">
              {isAuthorized ? children : <div className="flex items-center justify-center h-full">Redirecting...</div>}
            </div>
          </main>
          <FooterLicenseTicker />
          {!isCustomer && <FloatingAiChat />}
          {isMobile && <BottomNav />}
        </div>
      </div>
    </DashboardShellContext.Provider>
  );
}
