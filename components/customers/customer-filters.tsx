"use client"

import { useState, useEffect, useRef } from "react"
import { Search, X, SlidersHorizontal, RotateCcw, Filter, ChevronDown } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { Badge } from "@/components/ui/badge"
import { apiRequest } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"

export interface CustomerFilterValues {
  search: string
  exactUsername?: string
  area?: string
  status: string
  onlineStatus: string
  expiryFilter: string
  from?: string
  to?: string
  packageId: string
  planId: string
  duration: string
  organizationId: string
  branchId: string
  connectionType: string
}

export const defaultCustomerFilters: CustomerFilterValues = {
  search: "",
  exactUsername: "",
  area: "",
  status: "all",
  onlineStatus: "all",
  expiryFilter: "all",
  from: "",
  to: "",
  packageId: "all",
  planId: "all",
  duration: "all",
  organizationId: "all",
  branchId: "all",
  connectionType: "all",
}

interface PackageOption {
  id: number
  planId?: number
  packageDuration?: string
  packageName?: string
  packagePlanDetails?: {
    id?: number
    planName?: string
  }
}

interface BranchOption {
  id: number
  name: string
  code?: string
  parentId?: number | null
  parent?: { id: number; name: string } | null
}

export interface CustomerFiltersProps {
  filters?: CustomerFilterValues
  onFilterChange?: (filters: CustomerFilterValues) => void
  onReset?: () => void
}

export function CustomerFilters({
  filters,
  onFilterChange,
  onReset,
}: CustomerFiltersProps) {
  const { user, hasPermission } = useAuth()
  const roleLower = String(typeof user?.role === "string" ? user.role : user?.role?.name || "").toLowerCase()
  const isAdminUser = ["administrator", "admin", "isp_admin", "super_admin", "global admin", "global_admin"].includes(roleLower)
  const [internalFilters, setInternalFilters] = useState<CustomerFilterValues>(defaultCustomerFilters)
  const currentFilters = filters ?? internalFilters

  const [searchInput, setSearchInput] = useState(currentFilters.search)
  const [exactUsernameInput, setExactUsernameInput] = useState(currentFilters.exactUsername || "")
  const [packages, setPackages] = useState<PackageOption[]>([])
  const [branches, setBranches] = useState<BranchOption[]>([])
  const [showAdvanced, setShowAdvanced] = useState(false)
  const isDebounceInitial = useRef(true)

  // Fetch package list and branch list for filter options
  useEffect(() => {
    let isMounted = true

    const loadFilterOptions = async () => {
      try {
        const [packagesRes, branchesRes] = await Promise.allSettled([
          apiRequest<any>("/package-price"),
          apiRequest<any>("/branch"),
        ])

        if (isMounted) {
          if (packagesRes.status === "fulfilled" && Array.isArray(packagesRes.value)) {
            setPackages(packagesRes.value)
          } else if (
            packagesRes.status === "fulfilled" &&
            Array.isArray((packagesRes.value as any)?.data)
          ) {
            setPackages((packagesRes.value as any).data)
          }

          if (branchesRes.status === "fulfilled" && Array.isArray(branchesRes.value)) {
            setBranches(branchesRes.value)
          } else if (
            branchesRes.status === "fulfilled" &&
            Array.isArray((branchesRes.value as any)?.data)
          ) {
            setBranches((branchesRes.value as any).data)
          }
        }
      } catch (err) {
        console.error("Failed to load customer filter options:", err)
      }
    }

    loadFilterOptions()

    return () => {
      isMounted = false
    }
  }, [])

  // Sync internal search input with external filters prop when reset/changed
  useEffect(() => {
    setSearchInput(currentFilters.search)
  }, [currentFilters.search])

  useEffect(() => {
    setExactUsernameInput(currentFilters.exactUsername || "")
  }, [currentFilters.exactUsername])

  const notifyChange = (updated: CustomerFilterValues) => {
    if (onFilterChange) {
      onFilterChange(updated)
    } else {
      setInternalFilters(updated)
    }
  }

  // Debounced search trigger
  useEffect(() => {
    if (isDebounceInitial.current) {
      isDebounceInitial.current = false
      return
    }

    const timer = setTimeout(() => {
      if (searchInput !== currentFilters.search || exactUsernameInput !== (currentFilters.exactUsername || "")) {
        notifyChange({
          ...currentFilters,
          search: searchInput,
          exactUsername: exactUsernameInput,
        })
      }
    }, 350)

    return () => clearTimeout(timer)
  }, [searchInput, exactUsernameInput])

  const handleSearchClear = () => {
    setSearchInput("")
    notifyChange({
      ...currentFilters,
      search: "",
    })
  }

  const handleExactUsernameClear = () => {
    setExactUsernameInput("")
    notifyChange({
      ...currentFilters,
      exactUsername: "",
    })
  }

  const handleFieldChange = (field: keyof CustomerFilterValues, value: string) => {
    notifyChange({
      ...currentFilters,
      [field]: value,
    })
  }

  const handleResetAll = () => {
    setSearchInput("")
    setExactUsernameInput("")
    if (onReset) {
      onReset()
    } else {
      notifyChange(defaultCustomerFilters)
    }
  }

  const advancedFilterCount =
    (currentFilters.organizationId !== "all" ? 1 : 0) +
    (currentFilters.branchId !== "all" ? 1 : 0) +
    (currentFilters.connectionType !== "all" ? 1 : 0)

  const hasAnyActiveFilter =
    Boolean(currentFilters.search) ||
    Boolean(currentFilters.exactUsername) ||
    currentFilters.status !== "all" ||
    currentFilters.onlineStatus !== "all" ||
    currentFilters.expiryFilter !== "all" ||
    currentFilters.packageId !== "all" ||
    (currentFilters.planId || "all") !== "all" ||
    (currentFilters.duration || "all") !== "all" ||
    currentFilters.organizationId !== "all" ||
    currentFilters.branchId !== "all" ||
    currentFilters.connectionType !== "all"

  const uniqueBranches = Array.from(
    new Map(branches.map((b) => [String(b.id), b])).values()
  )

  const toDisambiguatedOptions = (items: BranchOption[]) => {
    const nameCounts = new Map<string, number>()
    for (const b of items) {
      const key = b.name.trim().toLowerCase()
      nameCounts.set(key, (nameCounts.get(key) || 0) + 1)
    }

    return [...items]
      .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id)
      .map((b) => {
        const isDuplicateName = (nameCounts.get(b.name.trim().toLowerCase()) || 0) > 1
        const details: string[] = []
        if (isDuplicateName) {
          if (b.parent?.name && currentFilters.organizationId === "all") {
            details.push(`Org: ${b.parent.name}`)
          }
          if (b.code) {
            details.push(`Code: ${b.code}`)
          } else {
            details.push(`ID: ${b.id}`)
          }
        }
        return {
          value: String(b.id),
          label: b.name,
          ...(details.length > 0 ? { description: details.join(" • ") } : {}),
        }
      })
  }

  const organizationOptions = [
    { value: "all", label: "All Organizations" },
    ...toDisambiguatedOptions(uniqueBranches.filter((b) => !b.parentId)),
  ]

  const filteredBranchList = (() => {
    if (currentFilters.organizationId === "all") return uniqueBranches
    const children = uniqueBranches.filter((b) => String(b.parentId) === currentFilters.organizationId)
    if (children.length > 0) return children
    return uniqueBranches.filter((b) => String(b.id) === currentFilters.organizationId)
  })()

  const branchOptions = [
    { value: "all", label: "All Branches" },
    ...toDisambiguatedOptions(filteredBranchList),
  ]

  const uniquePlanMap = new Map<string, { value: string; label: string }>()
  for (const pkg of packages) {
    const pId = pkg.planId || pkg.packagePlanDetails?.id
    if (!pId) continue
    const key = String(pId)
    if (!uniquePlanMap.has(key)) {
      const rawName = pkg.packagePlanDetails?.planName || pkg.packageName || `Plan #${key}`
      const cleanName = String(rawName).replace(/\s+-\s+(1|3|6|12)\s+Months?$/i, "")
      uniquePlanMap.set(key, { value: key, label: cleanName })
    }
  }
  const uniquePlanOptions = [
    { value: "all", label: "All Plans" },
    ...Array.from(uniquePlanMap.values()).sort((a, b) => a.label.localeCompare(b.label)),
  ]

  const durationSource = (currentFilters.planId && currentFilters.planId !== "all")
    ? packages.filter((pkg) => String(pkg.planId || pkg.packagePlanDetails?.id || "") === currentFilters.planId)
    : packages
  const uniqueDurationSet = new Set<string>()
  for (const pkg of durationSource) {
    if (pkg.packageDuration && String(pkg.packageDuration).trim()) {
      uniqueDurationSet.add(String(pkg.packageDuration).trim())
    }
  }
  const durationOptions = [
    { value: "all", label: "All Durations" },
    ...Array.from(uniqueDurationSet)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .map((dur) => ({ value: dur, label: dur })),
  ]

  return (
    <div className="rounded-2xl border border-violet-200/70 bg-white/95 p-4 shadow-[0_8px_28px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Search &amp; Filter</h2>
        </div>
        {hasAnyActiveFilter && (
          <span className="rounded-full bg-violet-500/10 px-2.5 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-300">
            Active Filters Applied
          </span>
        )}
      </div>

      {/* Primary Inputs & Selects Row */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-12">
        {/* Search Input */}
        <div className="relative xl:col-span-3">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search name, ID, phone, address..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="h-9 rounded-xl border-violet-200/80 bg-white pl-9 pr-8 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          {searchInput && (
            <button
              type="button"
              onClick={handleSearchClear}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Exact Username */}
        <div className="relative xl:col-span-2">
          <Input
            placeholder="Exact Username..."
            value={exactUsernameInput}
            onChange={(e) => setExactUsernameInput(e.target.value)}
            className="h-9 rounded-xl border-violet-200/80 bg-white pr-8 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            title="Search strictly by exact RADIUS username"
          />
          {exactUsernameInput && (
            <button
              type="button"
              onClick={handleExactUsernameClear}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear exact username"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Address / Area */}
        <div className="xl:col-span-2">
          <Input
            placeholder="Filter by address / area..."
            value={currentFilters.area || ""}
            onChange={(e) => handleFieldChange("area" as any, e.target.value)}
            className="h-9 rounded-xl border-violet-200/80 bg-white text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        {/* Status Dropdown */}
        <div className="xl:col-span-1">
          <Select value={currentFilters.status} onValueChange={(val) => handleFieldChange("status", val)}>
            <SelectTrigger className="h-9 rounded-xl border-violet-200/80 bg-white text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="trial">Trial</SelectItem>
              <SelectItem value="suspended">Suspended</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              {(isAdminUser || hasPermission("customer_restore")) && (
                <SelectItem value="deleted">Deleted</SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>

        {/* Online / Offline Dropdown */}
        <div className="xl:col-span-1">
          <Select value={currentFilters.onlineStatus} onValueChange={(val) => handleFieldChange("onlineStatus", val)}>
            <SelectTrigger className="h-9 rounded-xl border-violet-200/80 bg-white text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              <SelectValue placeholder="All (Online/Offline)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All (Online/Offline)</SelectItem>
              <SelectItem value="online">Online Only</SelectItem>
              <SelectItem value="offline">Offline Only</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Expiry Filter Dropdown */}
        <div className="xl:col-span-1">
          <Select value={currentFilters.expiryFilter || "all"} onValueChange={(val) => handleFieldChange("expiryFilter", val)}>
            <SelectTrigger className="h-9 rounded-xl border-violet-200/80 bg-white text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              <SelectValue placeholder="All Expiry" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Expiry</SelectItem>
              <SelectItem value="expiring_today">Expiring Today</SelectItem>
              <SelectItem value="expiring_tomorrow">Expiring Tomorrow</SelectItem>
              <SelectItem value="expiring_soon">Expiring Soon (3d)</SelectItem>
              <SelectItem value="expiring_7_days">Expiring in 7 Days</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
              <SelectItem value="free">Free Customers</SelectItem>
              <SelectItem value="new_range">New Customers</SelectItem>
              <SelectItem value="renewed_range">Renewed Customers</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Plan Searchable Dropdown */}
        <div className="xl:col-span-1">
          <SearchableSelect
            options={uniquePlanOptions}
            value={currentFilters.planId || "all"}
            onValueChange={(val) => {
              const nextPlanId = String(val || "all")
              notifyChange({
                ...currentFilters,
                planId: nextPlanId,
                packageId: "all",
                duration: "all",
              })
            }}
            placeholder="All Plans"
          />
        </div>

        {/* More Filters Toggle */}
        <div className="xl:col-span-1">
          <Button
            type="button"
            variant={showAdvanced || advancedFilterCount > 0 ? "default" : "outline"}
            onClick={() => setShowAdvanced((prev) => !prev)}
            className={`h-9 w-full rounded-xl text-xs font-semibold gap-1 ${
              showAdvanced || advancedFilterCount > 0
                ? "bg-violet-600 text-white hover:bg-violet-700"
                : "border-violet-200/80 bg-violet-50/50 text-violet-700 hover:bg-violet-100/70 dark:border-slate-700 dark:bg-slate-800 dark:text-violet-300"
            }`}
          >
            <span className="truncate">More Filters</span>
            {advancedFilterCount > 0 ? (
              <Badge variant="secondary" className="h-4 min-w-[16px] rounded-full px-1 text-[10px]">
                {advancedFilterCount}
              </Badge>
            ) : (
              <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${showAdvanced ? "rotate-180" : ""}`} />
            )}
          </Button>
        </div>
      </div>

      {/* Quick Pills + Search / Reset Action Bar */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-violet-100/70 pt-3 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: "all", label: "All Plans", active: currentFilters.connectionType === "all" && currentFilters.expiryFilter === "all", onClick: () => notifyChange({ ...currentFilters, connectionType: "all", expiryFilter: "all" }) },
            { key: "fiber", label: "Fiber", active: currentFilters.connectionType === "fiber", onClick: () => handleFieldChange("connectionType", currentFilters.connectionType === "fiber" ? "all" : "fiber") },
            { key: "pppoe", label: "PPPoE", active: currentFilters.connectionType === "pppoe", onClick: () => handleFieldChange("connectionType", currentFilters.connectionType === "pppoe" ? "all" : "pppoe") },
            { key: "hotspot", label: "Hotspot", active: currentFilters.connectionType === "hotspot", onClick: () => handleFieldChange("connectionType", currentFilters.connectionType === "hotspot" ? "all" : "hotspot") },
            { key: "expiring_soon", label: "Expiring Soon", active: currentFilters.expiryFilter === "expiring_soon", onClick: () => handleFieldChange("expiryFilter", currentFilters.expiryFilter === "expiring_soon" ? "all" : "expiring_soon") },
          ].map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={pill.onClick}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all ${
                pill.active
                  ? "bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] text-white shadow-xs"
                  : "border border-violet-200/70 bg-violet-50/50 text-slate-700 hover:bg-violet-100/70 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() =>
              notifyChange({
                ...currentFilters,
                search: searchInput,
                exactUsername: exactUsernameInput,
              })
            }
            className="h-8 rounded-xl bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] px-4 text-xs font-bold text-white shadow-sm hover:opacity-95"
          >
            <Search className="mr-1.5 h-3.5 w-3.5" /> Search
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleResetAll}
            className="h-8 rounded-xl border-violet-200/80 px-3.5 text-xs font-semibold text-slate-700 hover:bg-violet-50 dark:border-slate-700 dark:text-slate-200"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset
          </Button>
        </div>
      </div>

      {/* Collapsible Advanced Filters Section */}
      {showAdvanced && (
        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-violet-100/80 pt-3 dark:border-slate-800">
          {/* Organization Searchable Filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Organization:</span>
            <div className="w-[200px]">
              <SearchableSelect
                options={organizationOptions}
                value={currentFilters.organizationId}
                onValueChange={(val) => {
                  const nextOrg = String(val || "all")
                  notifyChange({
                    ...currentFilters,
                    organizationId: nextOrg,
                    branchId: "all",
                  })
                }}
                placeholder="All Organizations"
              />
            </div>
          </div>

          {/* Branch Searchable Filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Branch:</span>
            <div className="w-[200px]">
              <SearchableSelect
                options={branchOptions}
                value={currentFilters.branchId}
                onValueChange={(val) => handleFieldChange("branchId", String(val || "all"))}
                placeholder="All Branches"
              />
            </div>
          </div>

          {/* Package Duration Filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Duration:</span>
            <Select value={currentFilters.duration || "all"} onValueChange={(val) => handleFieldChange("duration", val)}>
              <SelectTrigger className="h-8 w-[150px] rounded-lg border-violet-200/80 bg-white text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                <SelectValue placeholder="All Durations" />
              </SelectTrigger>
              <SelectContent>
                {durationOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Connection Type Filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Connection:</span>
            <Select value={currentFilters.connectionType} onValueChange={(val) => handleFieldChange("connectionType", val)}>
              <SelectTrigger className="h-8 w-[140px] rounded-lg border-violet-200/80 bg-white text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="fiber">Fiber</SelectItem>
                <SelectItem value="pppoe">PPPoE</SelectItem>
                <SelectItem value="hotspot">Hotspot</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {advancedFilterCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => {
                notifyChange({
                  ...currentFilters,
                  organizationId: "all",
                  branchId: "all",
                  connectionType: "all",
                  duration: "all",
                })
              }}
            >
              Clear Advanced
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
