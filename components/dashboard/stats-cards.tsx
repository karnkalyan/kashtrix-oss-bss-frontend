"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { CustomerStyleKpiCard } from "@/components/ui/customer-style-kit"
import { apiRequest } from "@/lib/api"

export function StatsCards() {
  const [statsData, setStatsData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchStats() {
      try {
        const response = await apiRequest("/dashboard/summary", { suppressToast: true })
        setStatsData(response?.data || response)
      } catch (error) {
        console.error("Failed to fetch overall stats:", error)
      } finally {
        setLoading(false)
      }
    }
    fetchStats()
  }, [])

  if (loading) {
    return (
      <div className="grid min-h-[108px] gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-[108px] animate-pulse rounded-2xl border border-slate-200/70 bg-white/80 dark:border-slate-800 dark:bg-slate-900/70" />
        ))}
      </div>
    )
  }

  const activeCustomers = Number(statsData?.activeCustomers || 0)
  const totalCustomers = Number(statsData?.totalCustomers || 0)
  const activePct = totalCustomers > 0 ? Math.min(100, Math.round((activeCustomers / totalCustomers) * 100)) : 0
  const expiredUsers = Number(statsData?.expiredUsers || 0)
  const expiredPct = totalCustomers > 0 ? Math.min(100, Math.round((expiredUsers / totalCustomers) * 100)) : 0
  const expiringWeek = Number(statsData?.expiringThisWeek || 0)
  const expiringMonth = Number(statsData?.expiringThisMonth || 0)
  const openTickets = Number(statsData?.openTickets || 0)
  const pendingInvoices = Number(statsData?.pendingInvoices || 0)

  const go = (href: string) => {
    if (typeof window !== "undefined") window.location.href = href
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <CustomerStyleKpiCard
        label="Active Customers"
        value={activeCustomers.toLocaleString()}
        percent={activePct}
        sublabel={`of ${totalCustomers.toLocaleString()} total`}
        tone="emerald"
        variant="check"
        onClick={() => go("/customers/all?status=active")}
      />
      <CustomerStyleKpiCard
        label="Expiring This Week"
        value={expiringWeek.toLocaleString()}
        percent={totalCustomers > 0 ? Math.min(100, Math.round((expiringWeek / totalCustomers) * 100)) : 0}
        sublabel="Due within 7 days"
        tone="amber"
        variant="alert"
        onClick={() => go("/dashboards/expiring?preset=7days")}
      />
      <CustomerStyleKpiCard
        label="Expiring This Month"
        value={expiringMonth.toLocaleString()}
        percent={totalCustomers > 0 ? Math.min(100, Math.round((expiringMonth / totalCustomers) * 100)) : 0}
        sublabel="30-day renewal window"
        tone="cyan"
        variant="users"
        onClick={() => go("/dashboards/expiring")}
      />
      <CustomerStyleKpiCard
        label="Open Tickets"
        value={openTickets.toLocaleString()}
        sublabel="Awaiting support action"
        tone="violet"
        variant="ticket"
        sparkline={[Math.max(1, openTickets - 2), openTickets + 1, openTickets]}
        onClick={() => go("/tickets")}
      />
      <CustomerStyleKpiCard
        label="Pending Invoices"
        value={pendingInvoices.toLocaleString()}
        sublabel="Awaiting payment"
        tone="indigo"
        variant="wallet"
        sparkline={[Math.max(1, pendingInvoices - 3), Math.max(1, pendingInvoices - 1), pendingInvoices]}
        onClick={() => go("/finance/invoices")}
      />
      <CustomerStyleKpiCard
        label="Expired Users"
        value={expiredUsers.toLocaleString()}
        percent={expiredPct}
        sublabel="Inactive / expired"
        tone="rose"
        variant="alert"
        onClick={() => go("/dashboards/expiring?preset=expired")}
      />
    </div>
  )
}
