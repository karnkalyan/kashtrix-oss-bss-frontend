"use client"

import { useState, useEffect, useRef } from "react"
import { Search, X, SlidersHorizontal, RotateCcw } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { Badge } from "@/components/ui/badge"
import { CardContainer } from "@/components/ui/card-container"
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
    <CardContainer title="" gradientColor="#3B82F6" forceDarkMode={false}>
      <div className="relative z-10 rounded-lg border p-4 shadow-sm theme-critical bg-gradient-to-b from-white to-gray-50 border-gray-200 dark:from-slate-800 dark:to-slate-900 dark:border-slate-700">
        <div className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between relative z-10">
          {/* Search Input */}
          <div className="relative w-full xl:min-w-[260px] xl:flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search name, ID, phone, address, username, MAC..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9 pr-8 bg-white border-gray-200 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleSearchClear}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {/* Exact Username Search */}
          <div className="relative w-full sm:w-[200px]">
            <Input
              placeholder="Exact username..."
              value={exactUsernameInput}
              onChange={(e) => setExactUsernameInput(e.target.value)}
              className="pr-8 bg-white border-gray-200 dark:bg-slate-800 dark:border-slate-700 dark:text-white font-mono text-sm"
              title="Search strictly by exact RADIUS username"
            />
            {exactUsernameInput && (
              <button
                type="button"
                onClick={handleExactUsernameClear}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear exact username"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="w-full sm:w-[190px]">
            <Input
              placeholder="Filter by address / area..."
              value={currentFilters.area || ""}
              onChange={(e) => handleFieldChange("area" as any, e.target.value)}
              className="bg-white border-gray-200 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
            />
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Status Dropdown */}
            <Select
              value={currentFilters.status}
              onValueChange={(val) => handleFieldChange("status", val)}
            >
              <SelectTrigger className="w-[140px] bg-white border-gray-200 dark:bg-slate-800 dark:border-slate-700 dark:text-white">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent className="bg-white border-gray-200 dark:bg-slate-800 dark:border-slate-700 dark:text-white">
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

            {/* Online/Offline Dropdown */}
            <Select
              value={currentFilters.onlineStatus}
              onValueChange={(val) => handleFieldChange("onlineStatus", val)}
            >
              <SelectTrigger className="w-[155px] bg-white border-gray-200 dark:bg-slate-800 dark:border-slate-700 dark:text-white">
                <SelectValue placeholder="Online / Offline" />
              </SelectTrigger>
              <SelectContent className="bg-white border-gray-200 dark:bg-slate-800 dark:border-slate-700 dark:text-white">
                <SelectItem value="all">All (Online/Offline)</SelectItem>
                <SelectItem value="online">Online Only</SelectItem>
                <SelectItem value="offline">Offline Only</SelectItem>
              </SelectContent>
            </Select>

            {/* Expiry / Cohort Filter Dropdown */}
            <Select
              value={currentFilters.expiryFilter || "all"}
              onValueChange={(val) => handleFieldChange("expiryFilter", val)}
            >
              <SelectTrigger className="w-[185px] bg-white border-gray-200 dark:bg-slate-800 dark:border-slate-700 dark:text-white">
                <SelectValue placeholder="All Expiry" />
              </SelectTrigger>
              <SelectContent className="bg-white border-gray-200 dark:bg-slate-800 dark:border-slate-700 dark:text-white">
                <SelectItem value="all">All Expiry</SelectItem>
                <SelectItem value="expiring_today">Expiring Today</SelectItem>
                <SelectItem value="expiring_tomorrow">Expiring Tomorrow</SelectItem>
                <SelectItem value="expiring_soon">Expiring Soon (Next 3 Days)</SelectItem>
                <SelectItem value="expiring_7_days">Expiring in 7 Days</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
                <SelectItem value="free">Free Customers</SelectItem>
                <SelectItem value="new_range">New Customers</SelectItem>
                <SelectItem value="renewed_range">Renewed Customers</SelectItem>
              </SelectContent>
            </Select>

            {/* Unique Plan Searchable Dropdown */}
            <div className="w-[180px]">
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

            {/* Available Package Duration Dropdown */}
            <Select
              value={currentFilters.duration || "all"}
              onValueChange={(val) => handleFieldChange("duration", val)}
            >
              <SelectTrigger className="w-[155px] bg-white border-gray-200 dark:bg-slate-800 dark:border-slate-700 dark:text-white">
                <SelectValue placeholder="All Durations" />
              </SelectTrigger>
              <SelectContent className="bg-white border-gray-200 dark:bg-slate-800 dark:border-slate-700 dark:text-white">
                {durationOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Advanced Filters Toggle */}
            <Button
              variant={showAdvanced || advancedFilterCount > 0 ? "default" : "outline"}
              onClick={() => setShowAdvanced((prev) => !prev)}
              className="gap-2 border-gray-200 dark:border-slate-700"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Filters</span>
              {advancedFilterCount > 0 && (
                <Badge
                  variant="secondary"
                  className="ml-1 h-5 px-1.5 min-w-[18px] text-[10px] rounded-full"
                >
                  {advancedFilterCount}
                </Badge>
              )}
            </Button>

            {/* Reset / Clear All Button */}
            {hasAnyActiveFilter && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetAll}
                className="text-xs text-muted-foreground hover:text-foreground gap-1.5"
                title="Reset all filters"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </Button>
            )}
          </div>
        </div>

        {/* Collapsible Advanced Filters Section */}
        {showAdvanced && (
          <div className="mt-3 pt-3 border-t border-gray-200 dark:border-slate-700 flex flex-wrap items-center gap-4 px-4 pb-2">
            {/* Organization Searchable Filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">Organization:</span>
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

            {/* Branch Searchable Filter (filtered by selected Organization) */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">Branch:</span>
              <div className="w-[200px]">
                <SearchableSelect
                  options={branchOptions}
                  value={currentFilters.branchId}
                  onValueChange={(val) => handleFieldChange("branchId", String(val || "all"))}
                  placeholder="All Branches"
                />
              </div>
            </div>

            {/* Connection Type Filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">Connection:</span>
              <Select
                value={currentFilters.connectionType}
                onValueChange={(val) => handleFieldChange("connectionType", val)}
              >
                <SelectTrigger className="w-[150px] h-8 text-xs bg-white border-gray-200 dark:bg-slate-800 dark:border-slate-700 dark:text-white">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent className="bg-white border-gray-200 dark:bg-slate-800 dark:border-slate-700 dark:text-white">
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="fiber">Fiber</SelectItem>
                  <SelectItem value="pppoe">PPPoE</SelectItem>
                  <SelectItem value="hotspot">Hotspot</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Reset Filters button inside expanded drawer */}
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
                  })
                }}
              >
                Clear Advanced
              </Button>
            )}
          </div>
        )}
      </div>
    </CardContainer>
  )
}
