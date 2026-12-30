"use client"

import { useState, useEffect, useMemo } from "react"
import { Plus, Pencil, Trash2, Save, X, Loader, RefreshCw, Eye, Search } from "lucide-react"
import { toast } from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Pagination } from "@/components/ui/table"
import { Label } from "@/components/ui/label"
import { SearchableSelect, type Option } from "@/components/ui/searchable-select"
import { apiRequest } from "@/lib/api"

// Type for an extra charge object from the API
type ExtraCharge = {
  id: number
  name: string
  code: string
  isTaxable: boolean
  isTscApplicable: boolean
  amount: number | null
  forPackageCreation: boolean
  isRenewal: boolean
  isDropWireDynamic?: boolean
  itemType?: string | null
  allowDiscount?: boolean
  inventoryItemGroup?: string | null
  description: string | null
  // FIX #1: The API sends 'id', not 'packageId'.
  applicablePackages: { id: number }[]
}

// Type for the form's data structure
type FormItem = {
  name: string
  code: string
  isTaxable: boolean
  isTscApplicable: boolean
  amount: number
  forPackageCreation: boolean
  isRenewal: boolean
  isDropWireDynamic?: boolean
  itemType: string
  allowDiscount: boolean
  inventoryItemGroup: string
  description: string
  applicablePackageIds: number[]
}

export function ExtraChargesSettings() {
  const [extraCharges, setExtraCharges] = useState<ExtraCharge[]>([])
  const [isAdding, setIsAdding] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [packagesModalCharge, setPackagesModalCharge] = useState<ExtraCharge | null>(null)
  const [packagesModalEditable, setPackagesModalEditable] = useState(false)
  const [packageModalSearch, setPackageModalSearch] = useState("")
  const [packageOptions, setPackageOptions] = useState<Option[]>([])
  const [isApiCalling, setIsApiCalling] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [inventoryGroupOptions, setInventoryGroupOptions] = useState<Option[]>([])
  const [allowLocalChargeCreation, setAllowLocalChargeCreation] = useState<boolean>(false)

  useEffect(() => {
    apiRequest<any>("/settings")
      .then((cfg) => {
        setAllowLocalChargeCreation(String(cfg?.allowLocalOneTimeChargeCreation || "false").toLowerCase() === "true")
      })
      .catch(() => setAllowLocalChargeCreation(false))
  }, [])

  const ITEM_TYPES: Option[] = [
    { value: "INTERNET", label: "Internet" },
    { value: "SUPPORT", label: "Support & Maintenance" },
    { value: "DROP_WIRE", label: "Drop Wire" },
    { value: "ONT", label: "ONT" },
    { value: "ROUTER", label: "Router" },
    { value: "SET_TOP_BOX", label: "Set Top Box" },
    { value: "OTHER", label: "Other / Service Charge" },
  ]

  const initialItems: FormItem = {
    name: "",
    code: "",
    isTaxable: false,
    isTscApplicable: false,
    amount: 0,
    forPackageCreation: false,
    isRenewal: false,
    isDropWireDynamic: false,
    itemType: "OTHER",
    allowDiscount: false,
    inventoryItemGroup: "",
    description: "",
    applicablePackageIds: [],
  }

  const [items, setItems] = useState<FormItem>(initialItems)

  const IS_TAXABLE: Option[] = [
    { value: "false", label: "False" },
    { value: "true", label: "True" },
  ]

  const IS_TSC_APPLICABLE: Option[] = [
    { value: "false", label: "False" },
    { value: "true", label: "True" },
  ]

  // Memoize a map for quick package name lookups
  const packageMap = useMemo(() => {
    return new Map(packageOptions.map(opt => [Number(opt.value), opt.label]));
  }, [packageOptions]);

  const filteredCharges = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return extraCharges
    return extraCharges.filter(c =>
      (c.name || "").toLowerCase().includes(q) ||
      (c.code || "").toLowerCase().includes(q) ||
      (c.description || "").toLowerCase().includes(q)
    )
  }, [extraCharges, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredCharges.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const paginatedCharges = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize
    return filteredCharges.slice(start, start + pageSize)
  }, [filteredCharges, safeCurrentPage, pageSize])

  // Fetches all extra charges from the API
  const fetchExtraCharges = async () => {
    try {
      const data = await apiRequest<ExtraCharge[]>("/extra-charges")
      setExtraCharges(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error("Failed to load extra charges:", err)
      toast.error("Could not load extra charges")
    } finally {
      setIsLoading(false)
    }
  }

  const handleSyncWithTshul = async () => {
    try {
      setIsSyncing(true)
      const res = await apiRequest<{ success: boolean; message: string }>("/extra-charges/sync", {
        method: "POST"
      })
      toast.success(res.message || "Synced successfully with Account")
      await fetchExtraCharges()
    } catch (err: any) {
      console.error("Sync failed:", err)
      toast.error(err.message || "Failed to sync with Account")
    } finally {
      setIsSyncing(false)
    }
  }

  // Fetch initial data on component mount
  useEffect(() => {
    setIsLoading(true)
    apiRequest<{ id: number; packageName: string }[]>("/package-price")
      .then((raw) => {
        setPackageOptions(
          Array.isArray(raw)
            ? raw.map((p) => ({ value: String(p.id), label: p.packageName }))
            : []
        )
      })
      .catch((err) => {
        console.error("Load Package Price failed:", err)
        toast.error("Could not load Package Prices")
      })

    fetchExtraCharges()
    apiRequest<{ itemGroups?: string[] }>("/inventory/item-groups")
      .then((res) => {
        const groups = Array.isArray(res?.itemGroups) ? res.itemGroups : []
        const merged = Array.from(new Set(["Drop Wire", "ONT", "Router", "Set Top Box", ...groups]))
        setInventoryGroupOptions([
          { value: "", label: "None" },
          ...merged.map((g) => ({ value: g, label: g }))
        ])
      })
      .catch(() => {})
  }, [])

  const resetForm = () => {
    setItems(initialItems)
    setIsAdding(false)
    setEditingId(null)
  }

  // Handle creating a new item
  const handleAdd = async () => {
    if (!items.name || !items.code || (!items.forPackageCreation && items.amount <= 0)) {
      toast.error("Name, code, and a positive amount are required (unless for package creation)")
      return
    }
    try {
      setIsApiCalling(true)
      await apiRequest("/extra-charges", {
        method: "POST",
        body: JSON.stringify(items),
      })
      toast.success("New item added successfully")
      resetForm()
      await fetchExtraCharges() // Refetch data
    } catch (err) {
      console.error("Add failed:", err)
      toast.error("Failed to add new item")
    } finally {
      setIsApiCalling(false)
    }
  }

  // Set up the form for editing an existing item
  const handleEdit = (charge: ExtraCharge) => {
    setEditingId(charge.id)
    setItems({
      name: charge.name,
      code: charge.code,
      amount: charge.amount || 0,
      isTaxable: charge.isTaxable,
      isTscApplicable: charge.isTscApplicable || false,
      forPackageCreation: charge.forPackageCreation || false,
      isRenewal: charge.isRenewal || false,
      isDropWireDynamic: charge.isDropWireDynamic || false,
      itemType: charge.itemType || "OTHER",
      allowDiscount: Boolean(charge.allowDiscount),
      inventoryItemGroup: charge.inventoryItemGroup || "",
      description: charge.description || "",
      applicablePackageIds: charge.applicablePackages.map(p => p.id),
    })
    setIsAdding(false) // Ensure "add" mode is off
  }

  // Handle updating an existing item
  const handleUpdate = async () => {
    if (!editingId) return
    if (!items.name || !items.code || (!items.forPackageCreation && items.amount <= 0)) {
      toast.error("Name, code, and a positive amount are required (unless for package creation)")
      return
    }

    try {
      setIsApiCalling(true)
      await apiRequest(`/extra-charges/${editingId}`, {
        method: "PUT",
        body: JSON.stringify(items),
      })
      toast.success("Item updated successfully")
      resetForm()
      await fetchExtraCharges() // Refetch data
    } catch (err) {
      console.error("Update failed:", err)
      toast.error("Failed to update item")
    } finally {
      setIsApiCalling(false)
    }
  }

  // Handle deleting an item
  const handleDelete = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this item?")) {
      return
    }
    try {
      await apiRequest(`/extra-charges/${id}`, {
        method: "DELETE",
      })
      toast.success("Item deleted successfully")
      await fetchExtraCharges() // Refetch data
    } catch (err) {
      console.error("Delete failed:", err)
      toast.error("Failed to delete item")
    }
  }

  const handleCancel = () => {
    resetForm()
  }

  return (
    <div className="space-y-6">
      {(isAdding || editingId) && (
        <div className="bg-card border rounded-md p-4 mb-6">
          <h3 className="text-lg font-medium mb-4">
            {isAdding ? "Add New Item" : "Edit Item"}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
            <div className="space-y-2">
              <Label htmlFor="name">Product Name</Label>
              <Input
                id="name"
                value={items.name}
                onChange={(e) => setItems({ ...items, name: e.target.value })}
                placeholder="e.g., Drop Wire"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="code">Product Code</Label>
              <Input
                id="code"
                value={items.code}
                onChange={(e) => setItems({ ...items, code: e.target.value.toUpperCase() })}
                placeholder="e.g., DW-001"
                disabled={!!editingId} // Disable code input when editing
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                value={items.description}
                onChange={(e) => setItems({ ...items, description: e.target.value })}
                placeholder="e.g., Extra fiber optic cable"
              />
            </div>
          </div>

          <div className="mb-4 rounded-lg border bg-muted/20 p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-sm font-semibold">Item Type (Tap to apply default rules)</Label>
              <span className="text-[11px] text-muted-foreground">
                Active rules: {items.isTaxable ? "VAT 13%" : "No VAT"} • {items.isTscApplicable ? "TSC 10%" : "No TSC"} • {items.allowDiscount ? "Discount Allowed" : "No Discount"}{items.isDropWireDynamic ? " • Drop Wire/m" : ""}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {ITEM_TYPES.map((opt) => {
                const active = (items.itemType || "OTHER") === opt.value
                return (
                  <Button
                    key={opt.value}
                    type="button"
                    size="sm"
                    variant={active ? "default" : "outline"}
                    onClick={() => {
                      const t = opt.value
                      setItems((prev) => ({
                        ...prev,
                        itemType: t,
                        isTaxable: true,
                        isTscApplicable: t === "INTERNET" ? true : (t === "SUPPORT" || t === "DROP_WIRE" || t === "ONT" || t === "ROUTER" || t === "SET_TOP_BOX" ? false : prev.isTscApplicable),
                        allowDiscount: t === "INTERNET" || t === "SUPPORT" ? true : false,
                        isDropWireDynamic: t === "DROP_WIRE" ? true : (t === "INTERNET" || t === "SUPPORT" ? false : prev.isDropWireDynamic),
                        inventoryItemGroup:
                          t === "DROP_WIRE" && !prev.inventoryItemGroup ? "Drop Wire"
                          : t === "ONT" && !prev.inventoryItemGroup ? "ONT"
                          : t === "ROUTER" && !prev.inventoryItemGroup ? "Router"
                          : t === "SET_TOP_BOX" && !prev.inventoryItemGroup ? "Set Top Box"
                          : prev.inventoryItemGroup,
                      }))
                    }}
                  >
                    {opt.label}
                  </Button>
                )
              })}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Tapping a type sets recommended defaults (e.g. Internet = VAT + TSC + Discount; Support = VAT + Discount; Drop Wire = VAT + Dynamic/m + Drop Wire Inventory). You can override any rule below.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-6 gap-4 mb-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount</Label>
              <Input
                id="amount"
                type="number"
                min={0}
                value={items.amount}
                onChange={(e) => setItems({ ...items, amount: Number(e.target.value) || 0 })}
                disabled={items.forPackageCreation}
              />
            </div>

            <div>
              <Label htmlFor="isTaxable">Is Taxable</Label>
              <SearchableSelect
                options={IS_TAXABLE}
                value={String(items.isTaxable)}
                onValueChange={(v) =>
                  setItems((prev) => ({ ...prev, isTaxable: v === "true" }))
                }
                placeholder="Select taxable status"
              />
            </div>
            {items.itemType === "DROP_WIRE" && (
              <div>
                <Label htmlFor="isDropWireDynamic">Drop Wire Primary (Dynamic/m)</Label>
                <SearchableSelect
                  options={[
                    { value: "false", label: "False (Fixed)" },
                    { value: "true", label: "True (Rate × Meters)" },
                  ]}
                  value={String(Boolean(items.isDropWireDynamic))}
                  onValueChange={(v) =>
                    setItems((prev) => ({ ...prev, isDropWireDynamic: v === "true" }))
                  }
                  placeholder="Select dynamic drop wire"
                />
              </div>
            )}
            <div>
              <Label htmlFor="isTscApplicable">Is TSC Applicable</Label>
              <SearchableSelect
                options={IS_TSC_APPLICABLE}
                value={String(items.isTscApplicable)}
                onValueChange={(v) =>
                  setItems((prev) => ({ ...prev, isTscApplicable: v === "true" }))
                }
                placeholder="Select TSC status"
              />
            </div>
            <div>
              <Label htmlFor="applicablePackages">Applicable Packages</Label>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setPackageModalSearch("")
                  setPackagesModalEditable(true)
                  setPackagesModalCharge({
                    id: editingId || 0,
                    name: items.name || "Selected Item",
                    code: items.code || "",
                    isTaxable: items.isTaxable,
                    isTscApplicable: items.isTscApplicable,
                    amount: items.amount,
                    forPackageCreation: items.forPackageCreation,
                    isRenewal: items.isRenewal,
                    description: items.description,
                    applicablePackages: items.applicablePackageIds.map((id) => ({ id })),
                  })
                }}
                className="w-full justify-between font-normal h-10 mt-1"
              >
                <span className="truncate text-sm">
                  {items.applicablePackageIds.length > 0
                    ? `${items.applicablePackageIds.length} Package(s) Selected`
                    : `All Packages (${packageOptions.length})`}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-primary font-medium shrink-0 ml-2">
                  <Eye className="h-4 w-4" /> Select
                </span>
              </Button>
            </div>
            <div className="flex items-center space-x-2 pt-8">
              <input
                id="forPackageCreation"
                type="checkbox"
                className="h-4 w-4 rounded border-gray-350 text-indigo-600 focus:ring-indigo-500 bg-slate-900 border-slate-700"
                checked={items.forPackageCreation}
                onChange={(e) => setItems({ ...items, forPackageCreation: e.target.checked, amount: e.target.checked ? 0 : items.amount })}
              />
              <Label htmlFor="forPackageCreation" className="text-sm font-medium">For Package Creation</Label>
            </div>
            {["DROP_WIRE", "ONT", "ROUTER", "SET_TOP_BOX", "OTHER"].includes(items.itemType || "OTHER") && (
              <div>
                <Label htmlFor="inventoryItemGroup">Inventory Item Group</Label>
                <SearchableSelect
                  options={inventoryGroupOptions}
                  value={items.inventoryItemGroup || ""}
                  onValueChange={(v) =>
                    setItems((prev) => ({ ...prev, inventoryItemGroup: Array.isArray(v) ? (v[0] || "") : (v || "") }))
                  }
                  placeholder="Link inventory group (optional)"
                />
              </div>
            )}
            <div>
              <Label htmlFor="allowDiscount">Allow Discount (Tax-Aware)</Label>
              <SearchableSelect
                options={[
                  { value: "false", label: "No (Excluded from discount)" },
                  { value: "true", label: "Yes (Proportional discount)" },
                ]}
                value={String(Boolean(items.allowDiscount))}
                onValueChange={(v) =>
                  setItems((prev) => ({ ...prev, allowDiscount: v === "true" }))
                }
                placeholder="Allow discount?"
              />
            </div>
            <div className="flex items-center space-x-2 pt-8">
              <input
                id="isRenewal"
                type="checkbox"
                className="h-4 w-4 rounded border-gray-350 text-indigo-600 focus:ring-indigo-500 bg-slate-900 border-slate-700"
                checked={items.isRenewal}
                onChange={(e) => setItems({ ...items, isRenewal: e.target.checked })}
              />
              <Label htmlFor="isRenewal" className="text-sm font-medium">Include on Renewal</Label>
            </div>
          </div>

          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={handleCancel}>
              <X className="mr-2 h-4 w-4" /> Cancel
            </Button>
            <Button
              onClick={isAdding ? handleAdd : handleUpdate}
              disabled={isApiCalling}
              className="bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white"
            >
              {isApiCalling ? (
                <>
                  <Loader className="mr-2 h-4 w-4 animate-spin" />
                  Please wait...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  {editingId ? "Update Item" : "Add Item"}
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {!isAdding && !editingId && (
        <div className="flex flex-wrap justify-between items-center gap-2 mb-6">
          <div className="flex flex-wrap items-center gap-2">
            {allowLocalChargeCreation ? (
              <Button
                onClick={() => setIsAdding(true)}
                className="bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white"
              >
                <Plus className="mr-2 h-4 w-4" /> Add New Item
              </Button>
            ) : (
                <span className="inline-flex items-center rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                  Accounting Sync Only — Local item creation disabled
                </span>
            )}

            <Button
              onClick={handleSyncWithTshul}
              disabled={isSyncing}
              variant="outline"
              className="border-slate-200 dark:border-slate-800"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} /> Sync with Account
            </Button>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setCurrentPage(1)
              }}
              placeholder="Search addon items by name or code..."
              className="pl-9 h-9"
            />
          </div>
        </div>
      )}

      <div className="rounded-md border overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name / Code</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Taxable</TableHead>
                <TableHead>TSC Applicable</TableHead>
                <TableHead>Discount</TableHead>
                <TableHead>Renewal</TableHead>
                <TableHead>Applicable Packages</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-6">
                    <Loader className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : paginatedCharges.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-6 text-muted-foreground">
                    No extra charges found.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedCharges.map((charge) => (
                  <TableRow key={charge.id}>
                    <TableCell>
                      <div className="flex flex-col">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium">{charge.name}</span>
                          {charge.forPackageCreation && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                              Package Creation Only
                            </span>
                          )}
                          {charge.isDropWireDynamic && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-600 border border-amber-500/20">
                              Drop Wire Dynamic/m
                            </span>
                          )}
                          {(charge as any).accountingBatchId && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-sky-500/10 text-sky-600 border border-sky-500/20">
                              Batch #{(charge as any).accountingBatchId}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">{charge.code}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-muted">
                        {charge.itemType || "OTHER"}
                      </span>
                    </TableCell>
                    <TableCell>
                      {new Intl.NumberFormat('en-NP', { style: 'currency', currency: 'NPR' }).format(charge.amount || 0)}
                    </TableCell>
                    <TableCell>
                      {charge.isTaxable ? "Yes" : "No"}
                    </TableCell>
                    <TableCell>
                      {charge.isTscApplicable ? "Yes" : "No"}
                    </TableCell>
                    <TableCell>
                      <span className={charge.allowDiscount ? "text-emerald-600 font-semibold" : "text-muted-foreground"}>
                        {charge.allowDiscount ? "Yes" : "No"}
                      </span>
                    </TableCell>
                    <TableCell>{charge.isRenewal ? "Yes" : "No"}</TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setPackageModalSearch("")
                          setPackagesModalEditable(false)
                          setPackagesModalCharge(charge)
                        }}
                        className="h-7 px-2 text-xs gap-1.5"
                        title="View applicable packages"
                      >
                        <Eye className="h-3.5 w-3.5 text-primary" />
                        <span>
                          {charge.applicablePackages.length > 0
                            ? `${charge.applicablePackages.length} ${charge.applicablePackages.length === 1 ? "Package" : "Packages"}`
                            : "All / View"}
                        </span>
                      </Button>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end space-x-1">
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(charge)}>
                          <Pencil className="h-4 w-4" />
                          <span className="sr-only">Edit</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(charge.id)}
                          className="text-destructive hover:text-destructive/90"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Delete</span>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
      <Pagination
        currentPage={safeCurrentPage}
        totalItems={filteredCharges.length}
        itemsPerPage={pageSize}
        onPageChange={setCurrentPage}
        onItemsPerPageChange={(size) => {
          setPageSize(size)
          setCurrentPage(1)
        }}
        showPageSizeSelector={true}
        pageSizeOptions={[10, 25, 50, 100]}
      />
      {/* Applicable Packages Modal */}
      {packagesModalCharge && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl rounded-xl bg-background shadow-2xl border overflow-hidden">
            <div className="flex items-center justify-between border-b px-5 py-3">
              <div>
                <h3 className="text-sm font-semibold">Applicable Packages — {packagesModalCharge.name}</h3>
                <p className="text-xs text-muted-foreground">
                  {packagesModalEditable
                    ? (items.applicablePackageIds.length > 0
                        ? `${items.applicablePackageIds.length} of ${packageOptions.length} package(s) selected`
                        : `All ${packageOptions.length} package(s) apply (none restricted)`)
                    : (packagesModalCharge.applicablePackages.length > 0
                        ? `${packagesModalCharge.applicablePackages.length} package(s) linked`
                        : `Applies to all ${packageOptions.length} active package(s)`)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPackagesModalCharge(null)
                  setPackagesModalEditable(false)
                }}
                className="rounded p-1 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-5 pt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={packageModalSearch}
                  onChange={(e) => setPackageModalSearch(e.target.value)}
                  placeholder="Search packages..."
                  className="pl-9 h-9 text-xs"
                />
              </div>
              {packagesModalEditable && (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setItems((prev) => ({
                        ...prev,
                        applicablePackageIds: packageOptions.map((o) => Number(o.value)),
                      }))
                    }
                    className="h-8 text-xs"
                  >
                    Select All ({packageOptions.length})
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setItems((prev) => ({
                        ...prev,
                        applicablePackageIds: [],
                      }))
                    }
                    className="h-8 text-xs"
                  >
                    Deselect All
                  </Button>
                </div>
              )}
            </div>
            <div className="p-5 max-h-[55vh] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {(packagesModalEditable
                ? packageOptions.map((o) => ({ id: Number(o.value), label: o.label }))
                : (packagesModalCharge.applicablePackages.length > 0
                    ? packagesModalCharge.applicablePackages.map((p) => ({
                        id: p.id,
                        label: packageMap.get(p.id) || `Package #${p.id}`,
                      }))
                    : packageOptions.map((o) => ({ id: Number(o.value), label: o.label })))
              )
                .filter((pkg) => !packageModalSearch.trim() || (pkg.label || "").toLowerCase().includes(packageModalSearch.trim().toLowerCase()))
                .map((pkg) => {
                  const checked = items.applicablePackageIds.includes(pkg.id)
                  if (packagesModalEditable) {
                    return (
                      <label
                        key={pkg.id}
                        className={`flex items-center gap-2 rounded border px-3 py-2 cursor-pointer transition-colors ${
                          checked ? "bg-primary/10 border-primary/40 font-medium" : "bg-muted/20 hover:bg-muted/40"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const isChecked = e.target.checked
                            setItems((prev) => ({
                              ...prev,
                              applicablePackageIds: isChecked
                                ? Array.from(new Set([...prev.applicablePackageIds, pkg.id]))
                                : prev.applicablePackageIds.filter((id) => id !== pkg.id),
                            }))
                          }}
                          className="h-4 w-4 rounded border-slate-400"
                        />
                        <span className="truncate">{pkg.label}</span>
                      </label>
                    )
                  }
                  return (
                    <div key={pkg.id} className="rounded border px-3 py-2 bg-muted/20 font-medium truncate">
                      {pkg.label}
                    </div>
                  )
                })}
            </div>
            <div className="flex justify-end border-t px-5 py-3">
              <Button
                type="button"
                size="sm"
                variant={packagesModalEditable ? "default" : "outline"}
                onClick={() => {
                  setPackagesModalCharge(null)
                  setPackagesModalEditable(false)
                }}
              >
                {packagesModalEditable ? "Done" : "Close"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
