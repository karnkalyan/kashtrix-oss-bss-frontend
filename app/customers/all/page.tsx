"use client"

import { Suspense, useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams, useRouter } from "next/navigation"
import {
  Users,
  Plus,
  Upload,
  ChevronDown,
  RefreshCw,
  Wifi,
  ChevronRight,
  Home,
} from "lucide-react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  CustomerKpiCardsRow,
  CustomerAnalyticsChartsRow,
  type CustomerAnalyticsPayload,
  type CustomerSummaryCounts,
} from "@/components/customers/customer-management-analytics"
import { CustomersList } from "@/components/customers/customers-list"
import {
  CustomerFilters,
  CustomerFilterValues,
  defaultCustomerFilters,
} from "@/components/customers/customer-filters"
import { apiRequest } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"

function CustomersPageContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { hasPermission } = useAuth()
  const searchParamsKey = searchParams.toString()
  const lastWrittenQueryRef = useRef<string | null>(null)

  const buildFiltersFromQuery = (): CustomerFilterValues => ({
    ...defaultCustomerFilters,
    search: searchParams.get("search") || "",
    exactUsername: searchParams.get("exactUsername") || "",
    area: searchParams.get("area") || "",
    status: searchParams.get("status") || "all",
    onlineStatus: searchParams.get("onlineStatus") || "all",
    expiryFilter: searchParams.get("expiryFilter") || "all",
    from: searchParams.get("from") || "",
    to: searchParams.get("to") || "",
    packageId: searchParams.get("packageId") || "all",
    planId: searchParams.get("planId") || "all",
    duration: searchParams.get("duration") || "all",
    organizationId: searchParams.get("organizationId") || "all",
    branchId: searchParams.get("branchId") || "all",
    connectionType: searchParams.get("connectionType") || "all",
  })

  const [filters, setFilters] = useState<CustomerFilterValues>(buildFiltersFromQuery)
  const [summary, setSummary] = useState<CustomerSummaryCounts | null>(null)
  const [analytics, setAnalytics] = useState<CustomerAnalyticsPayload | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(true)

  const fetchAnalytics = useCallback(async () => {
    setAnalyticsLoading(true)
    try {
      const res = await apiRequest<CustomerAnalyticsPayload>("/customer/analytics", {
        suppressToast: true,
      })
      if (res) setAnalytics(res)
    } catch {
      // keep fallback from summary counts
    } finally {
      setAnalyticsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAnalytics()
  }, [fetchAnalytics])

  useEffect(() => {
    if (lastWrittenQueryRef.current === searchParamsKey) {
      lastWrittenQueryRef.current = null
      return
    }
    setFilters(buildFiltersFromQuery())
  }, [searchParamsKey])

  const handleFiltersChange = (next: CustomerFilterValues) => {
    setFilters(next)
    const params = new URLSearchParams()
    if (next.search) params.set("search", next.search)
    if (next.exactUsername) params.set("exactUsername", next.exactUsername)
    if (next.area) params.set("area", next.area)
    if (next.status && next.status !== "all") params.set("status", next.status)
    if (next.onlineStatus && next.onlineStatus !== "all") params.set("onlineStatus", next.onlineStatus)
    if (next.expiryFilter && next.expiryFilter !== "all") params.set("expiryFilter", next.expiryFilter)
    if (next.from) params.set("from", next.from)
    if (next.to) params.set("to", next.to)
    if (next.packageId && next.packageId !== "all") params.set("packageId", next.packageId)
    if (next.planId && next.planId !== "all") params.set("planId", next.planId)
    if (next.duration && next.duration !== "all") params.set("duration", next.duration)
    if (next.organizationId && next.organizationId !== "all") params.set("organizationId", next.organizationId)
    if (next.branchId && next.branchId !== "all") params.set("branchId", next.branchId)
    if (next.connectionType && next.connectionType !== "all") params.set("connectionType", next.connectionType)
    const qs = params.toString()
    const targetUrl = qs ? `/customers/all?${qs}` : "/customers/all"
    if (typeof window !== "undefined") {
      sessionStorage.setItem("customers_return_url", targetUrl)
    }
    if (qs !== searchParamsKey) {
      lastWrittenQueryRef.current = qs
      router.replace(targetUrl, { scroll: false })
    }
  }

  const handleResetFilters = () => {
    setFilters(defaultCustomerFilters)
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("customers_return_url")
    }
    router.replace("/customers/all")
  }

  const canCreateCustomer = hasPermission("customers_create") && !hasPermission("customer_disable_add")
  const canImportCustomers = hasPermission("nav_customers_import")

  return (
    <div className="space-y-4">
      {/* Clean White Header Card matching Widget Outlines (no background/tower illustration) */}
      <div className="rounded-2xl border border-violet-200/70 bg-white/95 px-5 py-4 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Home className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
              <span>Subscribers</span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
              <span className="font-semibold text-violet-700 dark:text-violet-300">Customer Management</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5b3ff2] to-[#7c3aed] text-white shadow-md shadow-violet-500/25">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                  Customer Management
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  View and manage all customer accounts, live sessions, subscriptions, and revenue analytics
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canCreateCustomer && (
              <Button
                asChild
                size="sm"
                className="h-9 rounded-xl bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] px-4 text-xs font-bold text-white shadow-md shadow-violet-500/25 hover:opacity-95"
              >
                <Link href="/customers/new">
                  <Plus className="mr-1.5 h-4 w-4" /> Add Customer
                </Link>
              </Button>
            )}
            {canImportCustomers && (
              <Button
                asChild
                size="sm"
                variant="outline"
                className="h-9 rounded-xl border-violet-200/90 bg-white/95 px-3.5 text-xs font-semibold text-slate-800 shadow-xs hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <Link href="/import?type=customers">
                  <Upload className="mr-1.5 h-3.5 w-3.5 text-violet-600 dark:text-violet-400" /> Import Customers
                </Link>
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 rounded-xl border-violet-200/90 bg-white/95 px-3 text-xs font-semibold text-slate-800 shadow-xs hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  More <ChevronDown className="ml-1 h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={fetchAnalytics}>
                  <RefreshCw className="mr-2 h-4 w-4 text-violet-600" /> Refresh Analytics
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/radius/sessions">
                    <Wifi className="mr-2 h-4 w-4 text-emerald-600" /> Live Active Sessions
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleResetFilters}>
                  <RefreshCw className="mr-2 h-4 w-4 text-slate-500" /> Reset All Filters
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {/* 6 Animated KPI Stat Cards Row */}
      <CustomerKpiCardsRow
        summary={summary}
        analytics={analytics}
        activeStatusFilter={filters.status}
        activeOnlineFilter={filters.onlineStatus}
        onQuickFilter={(patch) =>
          handleFiltersChange({
            ...filters,
            ...patch,
          })
        }
      />

      {/* Search & Filter Card */}
      <CustomerFilters
        filters={filters}
        onFilterChange={handleFiltersChange}
        onReset={handleResetFilters}
      />

      {/* 3-Column Real-Data Animated Charts Row */}
      <CustomerAnalyticsChartsRow
        analytics={analytics}
        loading={analyticsLoading}
        totalFallback={summary?.total ?? 0}
      />

      {/* Customers Data Table Card */}
      <CustomersList
        filters={filters}
        onResetFilters={handleResetFilters}
        onSummaryChange={setSummary}
      />
    </div>
  )
}

export default function CustomersPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading customers...</div>}>
        <CustomersPageContent />
      </Suspense>
    </DashboardLayout>
  )
}
