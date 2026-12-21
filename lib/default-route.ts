export const ORDERED_LANDING_CANDIDATES: { path: string; permissions: string[] }[] = [
  // Assigned dashboards first
  { path: "/dashboard/overview", permissions: ["dashboard_overview", "dashboard_view"] },
  { path: "/dashboards/main", permissions: ["dashboard_main", "dashboard_view"] },
  { path: "/dashboard/real-time", permissions: ["dashboard_realtime", "dashboard_view"] },
  { path: "/dashboards/today", permissions: ["dashboard_today", "dashboard_view"] },
  { path: "/dashboards/customer", permissions: ["dashboard_customer", "dashboard_view"] },
  { path: "/dashboards/expiring", permissions: ["dashboard_expiring", "dashboard_view"] },
  { path: "/dashboards/finance", permissions: ["dashboard_finance", "dashboard_view"] },
  { path: "/dashboards/nas", permissions: ["dashboard_nas", "dashboard_view"] },
  { path: "/dashboards/system-information", permissions: ["dashboard_system_info", "dashboard_view"] },
  { path: "/dashboards/tickets", permissions: ["dashboard_tickets", "dashboard_view"] },
  { path: "/dashboards/tasks", permissions: ["dashboard_tasks", "dashboard_view"] },
  { path: "/dashboards/billing", permissions: ["dashboard_billing", "dashboard_view"] },
  // Available operational pages when no dashboard is assigned
  { path: "/tickets", permissions: ["tickets_manage", "tickets_read", "tickets_read_self"] },
  { path: "/tasks", permissions: ["tasks_manage", "tasks_read", "tasks_read_self"] },
  { path: "/customers", permissions: ["customers_list", "customer_read"] },
  { path: "/leads", permissions: ["leads_manage", "lead_read"] },
  { path: "/finance/invoices", permissions: ["nav_finance_invoices", "billing_read"] },
  { path: "/finance/recharge", permissions: ["nav_finance_recharge", "billing_read_self", "billing_read"] },
  { path: "/finance/renew", permissions: ["nav_finance_renewal", "billing_read_self", "billing_read"] },
  { path: "/services", permissions: ["nav_services_catalog", "services_read"] },
  { path: "/reports", permissions: ["nav_reports", "reports_read"] },
  { path: "/messages", permissions: ["communication_messaging", "dashboard_view"] },
  { path: "/notifications", permissions: ["communication_notifications", "dashboard_view"] },
  { path: "/notices", permissions: ["communication_notices", "dashboard_view"] },
  { path: "/dashboard/settings", permissions: ["dashboard_settings", "settings_read"] },
];

export function resolveDefaultLandingPath(
  hasPermission: (perm: string) => boolean,
  roleName?: string
): string {
  const cleanRole = String(roleName || "").trim().toLowerCase();
  if (cleanRole === "customer") {
    return "/customer/dashboard";
  }

  for (const candidate of ORDERED_LANDING_CANDIDATES) {
    if (candidate.permissions.some((perm) => hasPermission(perm))) {
      return candidate.path;
    }
  }

  return "/profile";
}
