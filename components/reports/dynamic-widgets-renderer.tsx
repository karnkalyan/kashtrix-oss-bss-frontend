"use client"

import React from "react"
import { CardContainer } from "@/components/ui/card-container"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

function fmtNum(val: any): string {
  const n = Number(val ?? 0)
  return Number.isFinite(n) ? n.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : "0"
}

function KpiRow({ title, entries }: { title: string; entries: { label: string; value: any; accent?: string }[] }) {
  return (
    <CardContainer title={title} className="p-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {entries.map((item) => (
          <div key={item.label} className="rounded-lg border bg-muted/20 p-3">
            <div className="text-[11px] font-medium text-muted-foreground">{item.label}</div>
            <div className={`mt-1 text-lg font-bold ${item.accent || ""}`}>{item.value}</div>
          </div>
        ))}
      </div>
    </CardContainer>
  )
}

export function DynamicWidgetsRenderer({ widgetsData }: { widgetsData?: Record<string, any> | null }) {
  if (!widgetsData || Object.keys(widgetsData).length === 0) return null

  return (
    <div className="space-y-4">
      {widgetsData.overview_kpis && (
        <KpiRow
          title="Overview Dashboard KPIs"
          entries={[
            { label: "Total Customers", value: fmtNum(widgetsData.overview_kpis.totalCustomers) },
            { label: "Active Customers", value: fmtNum(widgetsData.overview_kpis.activeCustomers), accent: "text-emerald-600" },
            { label: "Inactive Customers", value: fmtNum(widgetsData.overview_kpis.inactiveCustomers), accent: "text-amber-600" },
            { label: "Total Leads", value: fmtNum(widgetsData.overview_kpis.totalLeads) },
            { label: "Open Tickets", value: fmtNum(widgetsData.overview_kpis.openTickets), accent: "text-rose-600" },
            { label: "Pending Invoices", value: fmtNum(widgetsData.overview_kpis.pendingInvoices) },
            { label: "Total Paid Revenue", value: `NPR ${fmtNum(widgetsData.overview_kpis.totalRevenue)}`, accent: "text-blue-600" },
            { label: "Expiring (7 Days)", value: fmtNum(widgetsData.overview_kpis.expiringThisWeek) },
            { label: "Expiring (30 Days)", value: fmtNum(widgetsData.overview_kpis.expiringThisMonth) },
            { label: "Expired Users", value: fmtNum(widgetsData.overview_kpis.expiredUsers), accent: "text-destructive" },
          ]}
        />
      )}

      {widgetsData.main_kpis && (
        <KpiRow
          title="Main & Today's Dashboard KPIs"
          entries={[
            { label: "Total Customers", value: fmtNum(widgetsData.main_kpis.totalCustomers) },
            { label: "Active", value: fmtNum(widgetsData.main_kpis.activeCustomers), accent: "text-emerald-600" },
            { label: "Trial", value: fmtNum(widgetsData.main_kpis.trialCustomers) },
            { label: "Free", value: fmtNum(widgetsData.main_kpis.freeCustomers) },
            { label: "Online (RADIUS)", value: fmtNum(widgetsData.main_kpis.onlineSessions), accent: "text-emerald-600" },
            { label: "Offline", value: fmtNum(widgetsData.main_kpis.offlineCustomers), accent: "text-muted-foreground" },
            { label: "Expired", value: fmtNum(widgetsData.main_kpis.expiredCustomers), accent: "text-rose-600" },
            { label: "Expiring Today", value: fmtNum(widgetsData.main_kpis.expiringToday), accent: "text-amber-600" },
            { label: "Expiring Soon (3d)", value: fmtNum(widgetsData.main_kpis.expiringSoon) },
            { label: "New in Range", value: fmtNum(widgetsData.main_kpis.newCustomersInRange) },
            { label: "Renewed in Range", value: fmtNum(widgetsData.main_kpis.renewedInRange) },
            { label: "Range Revenue", value: `NPR ${fmtNum(widgetsData.main_kpis.revenueInRange)}`, accent: "text-blue-600" },
          ]}
        />
      )}

      {widgetsData.expiring_kpis && (
        <KpiRow
          title="Expiring Dashboard KPIs"
          entries={[
            { label: "Expiring Today", value: fmtNum(widgetsData.expiring_kpis.expiringToday), accent: "text-amber-600" },
            { label: "Expiring Tomorrow", value: fmtNum(widgetsData.expiring_kpis.expiringTomorrow) },
            { label: "Next 3 Days", value: fmtNum(widgetsData.expiring_kpis.expiring3Days) },
            { label: "Next 7 Days", value: fmtNum(widgetsData.expiring_kpis.expiring7Days) },
            { label: "Already Expired", value: fmtNum(widgetsData.expiring_kpis.expired), accent: "text-destructive" },
          ]}
        />
      )}

      {widgetsData.customer_kpis && (
        <KpiRow
          title="Customer Dashboard KPIs"
          entries={[
            { label: "Total", value: fmtNum(widgetsData.customer_kpis.total) },
            { label: "Active", value: fmtNum(widgetsData.customer_kpis.active), accent: "text-emerald-600" },
            { label: "Trial", value: fmtNum(widgetsData.customer_kpis.trial) },
            { label: "Expired", value: fmtNum(widgetsData.customer_kpis.expired), accent: "text-rose-600" },
            { label: "Online Sessions", value: fmtNum(widgetsData.customer_kpis.onlineSessions), accent: "text-emerald-600" },
            { label: "Offline", value: fmtNum(widgetsData.customer_kpis.offline) },
          ]}
        />
      )}

      {widgetsData.finance_kpis && (
        <KpiRow
          title="Finance & Billing Dashboard KPIs"
          entries={[
            { label: "Total Collected", value: `NPR ${fmtNum(widgetsData.finance_kpis.totalAmount)}`, accent: "text-blue-600" },
            { label: "Cash Collected", value: `NPR ${fmtNum(widgetsData.finance_kpis.cashAmount)}`, accent: "text-emerald-600" },
            { label: "Online Collected", value: `NPR ${fmtNum(widgetsData.finance_kpis.onlineAmount)}`, accent: "text-indigo-600" },
            { label: "Other Collected", value: `NPR ${fmtNum(widgetsData.finance_kpis.otherAmount)}` },
            { label: "Remaining Credit/Due", value: `NPR ${fmtNum(widgetsData.finance_kpis.remainingBalance)}`, accent: "text-amber-600" },
          ]}
        />
      )}

      {widgetsData.tickets_tasks_summary && (
        <KpiRow
          title="Tickets & Tasks Dashboard Summary"
          entries={[
            { label: "Open Tickets", value: fmtNum(widgetsData.tickets_tasks_summary.openTickets), accent: "text-rose-600" },
            { label: "In-Progress Tickets", value: fmtNum(widgetsData.tickets_tasks_summary.inProgressTickets), accent: "text-amber-600" },
            { label: "Resolved Tickets", value: fmtNum(widgetsData.tickets_tasks_summary.resolvedTickets), accent: "text-emerald-600" },
            { label: "Pending Tasks", value: fmtNum(widgetsData.tickets_tasks_summary.pendingTasks) },
            { label: "Completed Tasks", value: fmtNum(widgetsData.tickets_tasks_summary.completedTasks), accent: "text-emerald-600" },
          ]}
        />
      )}

      {widgetsData.system_health && (
        <KpiRow
          title="System Information Snapshot"
          entries={[
            { label: "DB Status", value: widgetsData.system_health?.services?.database?.status || "unknown" },
            { label: "DB Latency", value: `${widgetsData.system_health?.services?.database?.latencyMs ?? 0} ms` },
            { label: "RADIUS", value: widgetsData.system_health?.services?.radius?.status || "unknown" },
            { label: "Active Sessions", value: fmtNum(widgetsData.system_health?.services?.radius?.activeSessions) },
            { label: "OLTs", value: fmtNum(widgetsData.system_health?.counts?.oltCount) },
            { label: "NAS Servers", value: fmtNum(widgetsData.system_health?.counts?.nasCount) },
          ]}
        />
      )}

      {Array.isArray(widgetsData.overview_monthly_revenue) && widgetsData.overview_monthly_revenue.length > 0 && (
        <CardContainer title="Overview: 6-Month Revenue Series" className="p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
            {widgetsData.overview_monthly_revenue.map((m: any) => (
              <div key={m.month} className="rounded-lg border p-3 text-center">
                <div className="text-xs text-muted-foreground">{m.month}</div>
                <div className="mt-1 font-semibold">NPR {fmtNum(m.revenue)}</div>
              </div>
            ))}
          </div>
        </CardContainer>
      )}

      {Array.isArray(widgetsData.main_org_report) && widgetsData.main_org_report.length > 0 && (
        <CardContainer title="Main Dashboard: Organization & Branch Matrix" className="p-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Organization</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Active</TableHead>
                  <TableHead className="text-right">Expired</TableHead>
                  <TableHead className="text-right">Exp. Today</TableHead>
                  <TableHead className="text-right">New</TableHead>
                  <TableHead className="text-right">Renew</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {widgetsData.main_org_report.map((row: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{row.organizationName}</TableCell>
                    <TableCell className="text-right">{fmtNum(row.total)}</TableCell>
                    <TableCell className="text-right text-emerald-600">{fmtNum(row.active)}</TableCell>
                    <TableCell className="text-right text-rose-600">{fmtNum(row.expired)}</TableCell>
                    <TableCell className="text-right text-amber-600">{fmtNum(row.expiringToday)}</TableCell>
                    <TableCell className="text-right">{fmtNum(row.newCount)}</TableCell>
                    <TableCell className="text-right">{fmtNum(row.todayRenew)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContainer>
      )}

      {Array.isArray(widgetsData.finance_org_collection) && widgetsData.finance_org_collection.length > 0 && (
        <CardContainer title="Finance Dashboard: Organization Collection Breakdown" className="p-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Organization</TableHead>
                  <TableHead className="text-right">Cash</TableHead>
                  <TableHead className="text-right">Online</TableHead>
                  <TableHead className="text-right">Other</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Remaining</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {widgetsData.finance_org_collection.map((row: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{row.organizationName}</TableCell>
                    <TableCell className="text-right">NPR {fmtNum(row.cash)}</TableCell>
                    <TableCell className="text-right">NPR {fmtNum(row.online)}</TableCell>
                    <TableCell className="text-right">NPR {fmtNum(row.other)}</TableCell>
                    <TableCell className="text-right font-semibold">NPR {fmtNum(row.total)}</TableCell>
                    <TableCell className="text-right text-amber-600">NPR {fmtNum(row.remainingBalance)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContainer>
      )}

      {Array.isArray(widgetsData.finance_payment_methods) && widgetsData.finance_payment_methods.length > 0 && (
        <CardContainer title="Finance Dashboard: Payment Method Breakdown" className="p-4">
          <div className="flex flex-wrap gap-3">
            {widgetsData.finance_payment_methods.map((pm: any) => (
              <div key={pm.method} className="rounded-lg border px-4 py-2.5">
                <div className="text-xs font-medium text-muted-foreground">{pm.method} ({pm.count})</div>
                <div className="font-semibold">NPR {fmtNum(pm.amount)}</div>
              </div>
            ))}
          </div>
        </CardContainer>
      )}

      {Array.isArray(widgetsData.customer_plan_distribution) && widgetsData.customer_plan_distribution.length > 0 && (
        <CardContainer title="Customer Dashboard: Plan Distribution" className="p-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Plan</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Active</TableHead>
                  <TableHead className="text-right">Trial</TableHead>
                  <TableHead className="text-right">Expired</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {widgetsData.customer_plan_distribution.slice(0, 20).map((row: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{row.planName}</TableCell>
                    <TableCell className="text-right">{fmtNum(row.total)}</TableCell>
                    <TableCell className="text-right text-emerald-600">{fmtNum(row.active)}</TableCell>
                    <TableCell className="text-right">{fmtNum(row.trial)}</TableCell>
                    <TableCell className="text-right text-rose-600">{fmtNum(row.expired)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContainer>
      )}

      {Array.isArray(widgetsData.customer_branch_breakdown) && widgetsData.customer_branch_breakdown.length > 0 && (
        <CardContainer title="Customer Dashboard: Branch Breakdown" className="p-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Branch</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Active</TableHead>
                  <TableHead className="text-right">Trial</TableHead>
                  <TableHead className="text-right">Expired</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {widgetsData.customer_branch_breakdown.slice(0, 25).map((row: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{row.branchName}</TableCell>
                    <TableCell className="text-right">{fmtNum(row.total)}</TableCell>
                    <TableCell className="text-right text-emerald-600">{fmtNum(row.active)}</TableCell>
                    <TableCell className="text-right">{fmtNum(row.trial)}</TableCell>
                    <TableCell className="text-right text-rose-600">{fmtNum(row.expired)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContainer>
      )}

      {widgetsData.main_online_payments && Object.keys(widgetsData.main_online_payments).length > 0 && (
        <CardContainer title="Main Dashboard: Online Payment Channels" className="p-4">
          <div className="flex flex-wrap gap-3">
            {Object.entries(widgetsData.main_online_payments).map(([channel, amt]) => (
              <Badge key={channel} variant="secondary" className="px-3 py-1.5 text-xs">
                {channel}: NPR {fmtNum(amt)}
              </Badge>
            ))}
          </div>
        </CardContainer>
      )}

      {Array.isArray(widgetsData.main_7day_trend) && widgetsData.main_7day_trend.length > 0 && (
        <CardContainer title="Main Dashboard: Last 7 Days Trend" className="p-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
            {widgetsData.main_7day_trend.map((d: any, i: number) => (
              <div key={i} className="rounded-lg border p-2.5 text-xs">
                <div className="font-semibold">{d.label || d.date}</div>
                <div className="mt-1 text-emerald-600">New: {d.newCount ?? 0}</div>
                <div className="text-blue-600">Renew: {d.renewCount ?? 0}</div>
                <div className="text-rose-600">Exp: {d.expiredCount ?? 0}</div>
              </div>
            ))}
          </div>
        </CardContainer>
      )}

      {widgetsData.nas_status_summary && (
        <CardContainer title="NAS Dashboard: Servers & Active Sessions" className="p-4">
          <div className="text-xs text-muted-foreground mb-2">
            Total Active Sessions: {fmtNum(widgetsData.nas_status_summary?.totalSessions ?? widgetsData.nas_status_summary?.activeSessions)}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
            {(widgetsData.nas_status_summary?.nasList || widgetsData.nas_status_summary?.servers || []).slice(0, 12).map((n: any, i: number) => (
              <div key={i} className="rounded-lg border p-2.5 text-xs flex items-center justify-between">
                <div>
                  <div className="font-semibold">{n.shortname || n.nasname}</div>
                  <div className="text-muted-foreground">{n.nasname}</div>
                </div>
                <Badge variant="outline">{fmtNum(n.activeSessions)} sessions</Badge>
              </div>
            ))}
          </div>
        </CardContainer>
      )}

      {Array.isArray(widgetsData.overview_alerts) && widgetsData.overview_alerts.length > 0 && (
        <CardContainer title="Overview: System Alerts" className="p-4">
          <div className="space-y-1.5">
            {widgetsData.overview_alerts.slice(0, 8).map((a: any) => (
              <div key={a.id} className="flex items-center justify-between rounded border px-3 py-2 text-xs">
                <div>
                  <span className="font-semibold">{a.title}</span> — <span className="text-muted-foreground">{a.description}</span>
                </div>
                <Badge variant={a.severity === "critical" ? "destructive" : "secondary"}>{a.severity}</Badge>
              </div>
            ))}
          </div>
        </CardContainer>
      )}
    </div>
  )
}
