"use client"

import type React from "react"
import { useState, useEffect } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import {
  Users,
  Clock,
  CalendarClock,
  Headphones,
  Receipt,
  UserX,
  TrendingUp,
  ArrowUpRight,
} from "lucide-react"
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
      <div className="grid min-h-[128px] gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-[128px] animate-pulse rounded-xl border border-border bg-card" />
        ))}
      </div>
    )
  }

  const activeCustomers = Number(statsData?.activeCustomers || 0)
  const totalCustomers = Number(statsData?.totalCustomers || 0)
  const activePct = totalCustomers > 0 ? Math.min(100, Math.round((activeCustomers / totalCustomers) * 100)) : 0
  const expiredUsers = Number(statsData?.expiredUsers || 0)
  const expiredPct = totalCustomers > 0 ? Math.min(100, Math.round((expiredUsers / totalCustomers) * 100)) : 0

  const stats: StatCardProps[] = [
    {
      title: "Active Customers",
      value: activeCustomers.toLocaleString(),
      change: totalCustomers > 0 ? `${activePct}% of ${totalCustomers.toLocaleString()} total` : "No customer records",
      icon: Users,
      href: "/customers/all",
      accentColor: "#10b981",
      progress: activePct,
      badge: `${activePct}%`,
      showTrend: true,
    },
    {
      title: "Expiring This Week",
      value: Number(statsData?.expiringThisWeek || 0).toLocaleString(),
      change: "Renewals due within 7 days",
      icon: Clock,
      href: "/dashboards/expiring",
      accentColor: "#f59e0b",
      progress: totalCustomers > 0 ? Math.min(100, Math.round((Number(statsData?.expiringThisWeek || 0) / totalCustomers) * 100)) : 0,
    },
    {
      title: "Expiring This Month",
      value: Number(statsData?.expiringThisMonth || 0).toLocaleString(),
      change: "Upcoming 30-day renewals",
      icon: CalendarClock,
      href: "/dashboards/expiring",
      accentColor: "#0ea5e9",
      progress: totalCustomers > 0 ? Math.min(100, Math.round((Number(statsData?.expiringThisMonth || 0) / totalCustomers) * 100)) : 0,
    },
    {
      title: "Open Tickets",
      value: Number(statsData?.openTickets || 0).toLocaleString(),
      change: "Support items needing action",
      icon: Headphones,
      href: "/tickets",
      accentColor: "#8b5cf6",
      progress: Math.min(100, Number(statsData?.openTickets || 0) * 10),
    },
    {
      title: "Pending Invoices",
      value: Number(statsData?.pendingInvoices || 0).toLocaleString(),
      change: "Awaiting customer payment",
      icon: Receipt,
      href: "/finance/invoices",
      accentColor: "#6366f1",
      progress: Math.min(100, Number(statsData?.pendingInvoices || 0) * 8),
    },
    {
      title: "Expired Users",
      value: expiredUsers.toLocaleString(),
      change: `${expiredUsers} inactive / expired`,
      icon: UserX,
      href: "/customers/all",
      accentColor: "#f43f5e",
      progress: expiredPct,
    },
  ]

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {stats.map((stat, idx) => (
        <StatCard key={stat.title} {...stat} index={idx} />
      ))}
    </div>
  )
}

interface StatCardProps {
  title: string
  value: string
  change: string
  icon: React.ElementType
  href: string
  accentColor: string
  progress?: number
  badge?: string
  showTrend?: boolean
  index?: number
}

function StatCard({
  title,
  value,
  change,
  icon: Icon,
  href,
  accentColor,
  progress = 0,
  badge,
  showTrend,
  index = 0,
}: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: index * 0.04 }}
    >
      <Link
        href={href}
        className="group relative flex flex-col justify-between min-w-0 rounded-xl border border-border bg-card p-3.5 text-card-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md overflow-hidden"
        style={{ borderTop: `3px solid ${accentColor}` }}
      >
        <div className="flex items-start justify-between gap-2">
          <div
            className="flex size-9 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105"
            style={{ backgroundColor: `${accentColor}1a`, color: accentColor }}
          >
            <Icon className="size-[18px]" strokeWidth={2} />
          </div>
          <div className="flex items-center gap-1">
            {badge && (
              <span
                className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                style={{ backgroundColor: `${accentColor}18`, color: accentColor }}
              >
                {badge}
              </span>
            )}
            <ArrowUpRight className="size-3.5 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
          </div>
        </div>

        <div className="mt-3">
          <p className="truncate text-[11px] font-semibold text-muted-foreground">{title}</p>
          <div className="mt-1 font-data text-2xl font-bold tabular-nums leading-none text-foreground">
            {value}
          </div>
        </div>

        <div className="mt-3 space-y-1.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(4, Math.min(100, progress))}%` }}
              transition={{ duration: 0.65, delay: 0.1 + index * 0.04, ease: "easeOut" }}
              className="h-full rounded-full"
              style={{ backgroundColor: accentColor }}
            />
          </div>
          <p className="flex items-center gap-1 truncate text-[10px] font-medium text-muted-foreground">
            {showTrend && <TrendingUp className="size-3 shrink-0" style={{ color: accentColor }} />}
            <span className="truncate">{change}</span>
          </p>
        </div>
      </Link>
    </motion.div>
  )
}
