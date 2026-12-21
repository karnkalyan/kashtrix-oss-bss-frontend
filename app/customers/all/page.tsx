"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Users, UserCheck, UserX, Ban, Wifi, Activity } from "lucide-react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CustomersList } from "@/components/customers/customers-list"
import {
  CustomerFilters,
  CustomerFilterValues,
  defaultCustomerFilters,
} from "@/components/customers/customer-filters"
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
  const [summary, setSummary] = useState<{
    total: number
    active: number
    inactive: number
    suspended: number
    online: number
    activeConnections?: number
    matchedCustomerOnline?: number
    isBranchScoped?: boolean
  } | null>(null)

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

  const actions = [
    ...(hasPermission("customers_create") && !hasPermission("customer_disable_add")
      ? [{ label: "Add Customer", href: "/customers/new" }]
      : []),
    ...(hasPermission("nav_customers_import")
      ? [{ label: "Import Customers", href: "/import?type=customers" }]
      : []),
  ]

  const statWidgets = [
    { label: "Total Customers", value: summary?.total ?? 0, icon: Users, tone: "text-primary bg-primary/10" },
    { label: "Active", value: summary?.active ?? 0, icon: UserCheck, tone: "text-emerald-600 bg-emerald-500/10" },
    { label: "Inactive / Expired", value: summary?.inactive ?? 0, icon: UserX, tone: "text-amber-600 bg-amber-500/10" },
    { label: "Suspended", value: summary?.suspended ?? 0, icon: Ban, tone: "text-rose-600 bg-rose-500/10" },
    { label: "Online (CMS)", value: summary?.matchedCustomerOnline ?? summary?.online ?? 0, icon: Wifi, tone: "text-sky-600 bg-sky-500/10" },
    ...(!summary?.isBranchScoped && summary?.activeConnections !== undefined
      ? [{ label: "RADIUS Sessions", value: summary.activeConnections, icon: Activity, tone: "text-violet-600 bg-violet-500/10" }]
      : []),
  ]

  return (
    <div className="space-y-4">
      <PageHeader
        title="Customer Management"
        description="View and manage all customer accounts"
        actions={actions}
      />

      {/* Summary KPI Widgets before Search & Filters */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {statWidgets.map((w) => {
          const Icon = w.icon
          return (
            <div key={w.label} className="rounded-xl border bg-card px-3.5 py-3 shadow-sm flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted-foreground truncate">{w.label}</p>
                <p className="text-xl font-bold tracking-tight font-data mt-0.5">{Number(w.value).toLocaleString()}</p>
              </div>
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${w.tone}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
          )
        })}
      </div>

      <CustomerFilters
        filters={filters}
        onFilterChange={handleFiltersChange}
        onReset={handleResetFilters}
      />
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
