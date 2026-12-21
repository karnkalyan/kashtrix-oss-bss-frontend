"use client"

import React, { useState, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Building, Plus, Trash2, ShieldAlert, Loader2, Power } from "lucide-react"
import { apiRequest } from "@/lib/api"
import { toast } from "react-hot-toast"

export default function InvoiceRangesPage() {
  const router = useRouter()
  const { user, loading } = useAuth()

  // Restrict to global admins
  const isGlobal = useMemo(() => {
    if (!user) return false
    const roleStr = typeof user.role === "string" ? user.role : (user.role?.name || "")
    const roleName = roleStr.toLowerCase()
    return (
      roleName === "administrator" ||
      roleName === "admin" ||
      roleName === "isp_admin" ||
      roleName === "super admin" ||
      roleName.startsWith("global")
    )
  }, [user])

  const [branches, setBranches] = useState<any[]>([])
  const [ranges, setRanges] = useState<any[]>([])
  const [fiscalYears, setFiscalYears] = useState<any[]>([])
  const [loadingData, setLoadingData] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  // Allocation Form states (Organization + Optional Sub-Branch)
  const [selectedOrgId, setSelectedOrgId] = useState("")
  const [selectedSubBranchId, setSelectedSubBranchId] = useState("org_only")
  const [rangeStart, setRangeStart] = useState("")
  const [rangeEnd, setRangeEnd] = useState("")
  const [fiscalYearId, setFiscalYearId] = useState("")

  // Table filter states (Organization + Sub-Branch)
  const [filterOrgId, setFilterOrgId] = useState("all")
  const [filterBranchId, setFilterBranchId] = useState("all")

  const loadData = async () => {
    setLoadingData(true)
    try {
      const [branchesRes, rangesRes, fiscalRes] = await Promise.all([
        apiRequest("/branch"),
        apiRequest("/billing/invoice-ranges"),
        apiRequest("/billing/fiscal-years"),
      ])

      setBranches(Array.isArray(branchesRes) ? branchesRes : (branchesRes?.data || []))
      setRanges(rangesRes?.ranges || [])
      const years = Array.isArray(fiscalRes) ? fiscalRes : []
      setFiscalYears(years)
      if (!fiscalYearId) {
        setFiscalYearId(String((years.find((y: any) => y.isActive) || years[0])?.id || ""))
      }
    } catch (err) {
      console.error("Failed to load invoice ranges data:", err)
      toast.error("Failed to load allocations data")
    } finally {
      setLoadingData(false)
    }
  }

  useEffect(() => {
    if (!loading && !isGlobal) {
      router.replace("/")
      return
    }
    if (isGlobal) {
      loadData()
    }
  }, [isGlobal, loading, router])

  const branchById = useMemo(() => {
    const m = new Map<number, any>()
    branches.forEach((b) => m.set(Number(b.id), b))
    return m
  }, [branches])

  const organizations = useMemo(
    () =>
      branches
        .filter((b) => !b.parentId)
        .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""))),
    [branches]
  )

  const formSubBranches = useMemo(() => {
    if (!selectedOrgId) return []
    return branches
      .filter((b) => String(b.parentId) === selectedOrgId)
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")))
  }, [branches, selectedOrgId])

  const filterSubBranches = useMemo(() => {
    if (filterOrgId === "all") {
      return branches
        .filter((b) => Boolean(b.parentId))
        .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")))
    }
    return branches
      .filter((b) => String(b.parentId) === filterOrgId)
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")))
  }, [branches, filterOrgId])

  const orgSelectOptions = useMemo(
    () =>
      organizations.map((o) => ({
        value: String(o.id),
        label: o.name,
        description: o.code ? `Code: ${o.code}` : `ID: ${o.id}`,
      })),
    [organizations]
  )

  const formSubBranchOptions = useMemo(
    () => [
      {
        value: "org_only",
        label: "Entire Organization (applies to parent & all sub-branches)",
      },
      ...formSubBranches.map((b) => ({
        value: String(b.id),
        label: b.name,
        description: b.code ? `Sub-branch · ${b.code}` : "Sub-branch",
      })),
    ],
    [formSubBranches]
  )

  const filterOrgOptions = useMemo(
    () => [
      { value: "all", label: "All Organizations" },
      ...orgSelectOptions,
    ],
    [orgSelectOptions]
  )

  const filterBranchOptions = useMemo(
    () => [
      { value: "all", label: "All Branches" },
      ...filterSubBranches.map((b) => {
        const parent = b.parentId ? branchById.get(Number(b.parentId)) : null
        return {
          value: String(b.id),
          label: b.name,
          description: parent ? `Org: ${parent.name}` : undefined,
        }
      }),
    ],
    [filterSubBranches, branchById]
  )

  const filteredRanges = useMemo(() => {
    return ranges.filter((r) => {
      const br = branchById.get(Number(r.branchId))
      const orgId = br?.parentId ? Number(br.parentId) : Number(r.branchId)

      if (filterOrgId !== "all" && String(orgId) !== filterOrgId) return false
      if (filterBranchId !== "all" && String(r.branchId) !== filterBranchId) return false
      return true
    })
  }, [ranges, branchById, filterOrgId, filterBranchId])

  if (loading || !isGlobal) {
    return null
  }

  const targetBranchId =
    selectedSubBranchId && selectedSubBranchId !== "org_only"
      ? selectedSubBranchId
      : selectedOrgId

  const handleAllocate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedOrgId) return toast.error("Please select an organization")
    if (!targetBranchId) return toast.error("Please select an organization or sub-branch")
    if (!fiscalYearId) return toast.error("Please select a fiscal year")
    if (!rangeStart || !rangeEnd) return toast.error("Range bounds are required")

    setSubmitting(true)
    try {
      await apiRequest("/billing/invoice-ranges", {
        method: "POST",
        body: JSON.stringify({
          branchId: Number(targetBranchId),
          fiscalYearId: Number(fiscalYearId),
          rangeStart: Number(rangeStart),
          rangeEnd: Number(rangeEnd),
        }),
      })
      toast.success("Invoice range allocated successfully!")
      setRangeStart("")
      setRangeEnd("")
      loadData()
    } catch (err: any) {
      toast.error(err.message || "Failed to allocate range")
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleActive = async (rangeId: number, currentStatus: boolean) => {
    try {
      await apiRequest(`/billing/invoice-ranges/${rangeId}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !currentStatus }),
      })
      toast.success("Range status updated")
      loadData()
    } catch (err: any) {
      toast.error(err.message || "Failed to update range status")
    }
  }

  const handleDeleteRange = async (rangeId: number) => {
    if (!confirm("Are you sure you want to delete this range allocation?")) return
    try {
      await apiRequest(`/billing/invoice-ranges/${rangeId}`, {
        method: "DELETE",
      })
      toast.success("Range allocation removed successfully")
      loadData()
    } catch (err: any) {
      toast.error(err.message || "Failed to delete range")
    }
  }

  const resolveOrgAndBranch = (branchId: number) => {
    const br = branchById.get(Number(branchId))
    if (!br) return { orgName: `Org #${branchId}`, subName: null, invoiceReq: true }
    if (br.parentId) {
      const parent = branchById.get(Number(br.parentId))
      return {
        orgName: parent?.name || `Org #${br.parentId}`,
        subName: br.name,
        invoiceReq: parent?.invoiceNumberRequired !== false || br.invoiceNumberRequired !== false,
      }
    }
    return {
      orgName: br.name,
      subName: null,
      invoiceReq: br.invoiceNumberRequired !== false,
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Invoice Range Allocation"
          description="Allocate active invoice number ranges to Organizations and Sub-Branches. Sub-branches automatically validate against their Parent Organization's active range as well."
          icon={Building}
        />

        <div className="grid gap-6 md:grid-cols-3">
          {/* Step 1: Allocate Range Form */}
          <div className="md:col-span-1">
            <CardContainer title="Allocate Range" description="Search and select Organization & optional Sub-Branch">
              <form onSubmit={handleAllocate} className="space-y-4">
                <div className="space-y-2">
                  <Label>Fiscal Year</Label>
                  <Select value={fiscalYearId} onValueChange={setFiscalYearId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose fiscal year" />
                    </SelectTrigger>
                    <SelectContent>
                      {fiscalYears.map((y) => (
                        <SelectItem key={y.id} value={String(y.id)}>
                          {y.name}
                          {y.isActive ? " (Current)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-foreground">Organization (Parent)</Label>
                  <SearchableSelect
                    options={orgSelectOptions}
                    value={selectedOrgId}
                    onValueChange={(val) => {
                      setSelectedOrgId(String(val || ""))
                      setSelectedSubBranchId("org_only")
                    }}
                    placeholder="Search & select organization..."
                    searchPlaceholder="Type organization name..."
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-foreground">Sub-Branch (Optional)</Label>
                  <SearchableSelect
                    options={formSubBranchOptions}
                    value={selectedSubBranchId}
                    onValueChange={(val) => setSelectedSubBranchId(String(val || "org_only"))}
                    placeholder="Entire Organization or choose sub-branch..."
                    searchPlaceholder="Search sub-branch..."
                    disabled={!selectedOrgId}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Leave as &ldquo;Entire Organization&rdquo; to share the active invoice range across the Organization and all of its sub-branches.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="start" className="text-foreground">Range Start ID</Label>
                  <Input
                    id="start"
                    type="number"
                    placeholder="e.g. 100"
                    value={rangeStart}
                    onChange={(e) => setRangeStart(e.target.value)}
                    className="bg-background border-input text-foreground"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="end" className="text-foreground">Range End ID</Label>
                  <Input
                    id="end"
                    type="number"
                    placeholder="e.g. 150"
                    value={rangeEnd}
                    onChange={(e) => setRangeEnd(e.target.value)}
                    className="bg-background border-input text-foreground"
                    required
                  />
                </div>

                <Button type="submit" disabled={submitting} className="w-full bg-primary text-primary-foreground font-bold rounded-lg gap-2">
                  <Plus className="h-4 w-4" />
                  {submitting ? "Allocating..." : "Allocate Range"}
                </Button>
              </form>
            </CardContainer>
          </div>

          {/* Table: List of Allocations */}
          <div className="md:col-span-2">
            <CardContainer title="Active Allocations" description="Filter by Organization or Sub-Branch to manage active invoice ranges">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Filter Organization</Label>
                  <SearchableSelect
                    options={filterOrgOptions}
                    value={filterOrgId}
                    onValueChange={(val) => {
                      setFilterOrgId(String(val || "all"))
                      setFilterBranchId("all")
                    }}
                    placeholder="All Organizations"
                    searchPlaceholder="Search organization..."
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Filter Sub-Branch</Label>
                  <SearchableSelect
                    options={filterBranchOptions}
                    value={filterBranchId}
                    onValueChange={(val) => setFilterBranchId(String(val || "all"))}
                    placeholder="All Branches"
                    searchPlaceholder="Search sub-branch..."
                  />
                </div>
              </div>

              {loadingData ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : filteredRanges.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground text-center">
                  <ShieldAlert className="h-10 w-10 text-muted-foreground/60 mb-3" />
                  <p>No range allocations found for the selected filter.</p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-border rounded-lg">
                  <Table>
                    <TableHeader className="bg-muted/50">
                      <TableRow className="border-b border-border hover:bg-transparent">
                        <TableHead className="text-muted-foreground font-semibold">Organization / Sub-Branch</TableHead>
                        <TableHead className="text-muted-foreground font-semibold">Fiscal Year</TableHead>
                        <TableHead className="text-muted-foreground font-semibold text-center">Start</TableHead>
                        <TableHead className="text-muted-foreground font-semibold text-center">End</TableHead>
                        <TableHead className="text-muted-foreground font-semibold text-center">Current</TableHead>
                        <TableHead className="text-muted-foreground font-semibold text-center">Status</TableHead>
                        <TableHead className="text-muted-foreground font-semibold text-right"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRanges.map((r) => {
                        const info = resolveOrgAndBranch(r.branchId)
                        return (
                          <TableRow key={r.id} className="border-b border-border/60 hover:bg-muted/50">
                            <TableCell className="font-medium text-foreground">
                              <div>{info.orgName}</div>
                              <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
                                <span>{info.subName ? `Sub-branch: ${info.subName}` : "Parent Organization (shared with sub-branches)"}</span>
                              </div>
                            </TableCell>
                            <TableCell>{fiscalYears.find((y) => y.id === r.fiscalYearId)?.name || "Legacy"}</TableCell>
                            <TableCell className="text-center font-mono text-foreground/80">{r.rangeStart}</TableCell>
                            <TableCell className="text-center font-mono text-foreground/80">{r.rangeEnd}</TableCell>
                            <TableCell className="text-center font-mono text-foreground/80">{r.current}</TableCell>
                            <TableCell className="text-center">
                              <Badge variant={r.isActive ? "success" : "secondary"}>
                                {r.isActive ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right p-2">
                              <div className="flex justify-end gap-1.5">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleToggleActive(r.id, r.isActive)}
                                  className={r.isActive ? "text-amber-500 hover:text-amber-600" : "text-emerald-500 hover:text-emerald-600"}
                                  title={r.isActive ? "Deactivate Range" : "Activate Range"}
                                >
                                  <Power className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleDeleteRange(r.id)}
                                  className="text-rose-500 hover:text-rose-600"
                                  title="Delete Range"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContainer>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
