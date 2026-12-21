"use client"

import { useEffect, useMemo, useState } from "react"
import { Loader2, Plus, Trash2, Wifi, Info } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { apiRequest } from "@/lib/api"
import { toast } from "react-hot-toast"

type LineItem = {
  itemName: string
  quantity: string
  unitPrice: string
  referenceId: string
  isTaxable: boolean
}

export function CreateCustomInvoiceModal({
  open,
  onOpenChange,
  fixedCustomerId,
  fixedCustomerName,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  fixedCustomerId?: number
  fixedCustomerName?: string
  onCreated?: () => void | Promise<void>
}) {
  const [customerId, setCustomerId] = useState(fixedCustomerId ? String(fixedCustomerId) : "")
  const [selectedCustomerObj, setSelectedCustomerObj] = useState<any>(null)
  const [customerSearch, setCustomerSearch] = useState("")
  const [customers, setCustomers] = useState<any[]>([])
  const [catalogItems, setCatalogItems] = useState<any[]>([])
  const [packages, setPackages] = useState<any[]>([])
  const [includeInternetPlan, setIncludeInternetPlan] = useState(false)
  const [selectedPlanId, setSelectedPlanId] = useState("")
  const [selectedPackageId, setSelectedPackageId] = useState("")
  const [fiscalYears, setFiscalYears] = useState<any[]>([])
  const [paymentMethods, setPaymentMethods] = useState<any[]>([])
  const [fiscalYearId, setFiscalYearId] = useState("")
  const [paymentMethodId, setPaymentMethodId] = useState("")
  const [invoiceType, setInvoiceType] = useState<"cash" | "credit">("cash")
  const [invoiceId, setInvoiceId] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [items, setItems] = useState<LineItem[]>([
    { itemName: "", quantity: "1", unitPrice: "", referenceId: "", isTaxable: true }
  ])

  useEffect(() => {
    if (!open) return
    if (fixedCustomerId) setCustomerId(String(fixedCustomerId))
    Promise.all([
      apiRequest<any[]>("/extra-charges").catch(() => []),
      apiRequest<any>("/package-prices").catch(() => []),
      apiRequest<any[]>("/billing/fiscal-years").catch(() => []),
      apiRequest<any[]>("/billing/payment-methods?enabled=true").catch(() => []),
      fixedCustomerId
        ? apiRequest<any>(`/customer/${fixedCustomerId}`, { suppressToast: true }).catch(() => null)
        : apiRequest<any>("/customer?limit=50").catch(() => [])
    ]).then(([charges, pkgRes, years, methods, custRes]) => {
      setCatalogItems(Array.isArray(charges) ? charges : [])
      const pkgList = Array.isArray(pkgRes) ? pkgRes : (pkgRes?.data || [])
      setPackages(pkgList.filter((p: any) => !p.isTrial && p.isActive !== false && !p.isDeleted))
      setFiscalYears(Array.isArray(years) ? years : [])
      setFiscalYearId(String((years || []).find((y: any) => y.isActive)?.id || ""))
      setPaymentMethods(Array.isArray(methods) ? methods : [])
      setPaymentMethodId(String((methods || []).find((m: any) => m.isDefault)?.id || methods?.[0]?.id || ""))
      if (fixedCustomerId && custRes) {
        setSelectedCustomerObj(custRes?.data || custRes)
      } else if (!fixedCustomerId && custRes) {
        const list = Array.isArray(custRes) ? custRes : (custRes?.data || [])
        setCustomers(list)
      }
    })
  }, [open, fixedCustomerId])

  useEffect(() => {
    if (!open || fixedCustomerId) return
    const q = customerSearch.trim()
    const timer = setTimeout(() => {
      const endpoint = q ? `/customer?search=${encodeURIComponent(q)}&limit=50` : "/customer?limit=50"
      apiRequest<any>(endpoint, { suppressToast: true })
        .then((custRes) => {
          const list = Array.isArray(custRes) ? custRes : (custRes?.data || [])
          setCustomers(list)
        })
        .catch(() => {})
    }, 250)
    return () => clearTimeout(timer)
  }, [open, fixedCustomerId, customerSearch])

  // Track active selected customer object for pre-selecting their internet plan & pricing
  useEffect(() => {
    if (fixedCustomerId) return
    const found = customers.find((c) => String(c.id) === customerId)
    if (found) setSelectedCustomerObj(found)
  }, [customerId, customers, fixedCustomerId])

  // Auto-preselect customer's current internet plan/package when toggled on
  useEffect(() => {
    if (!includeInternetPlan || packages.length === 0) return
    const subPkgId = selectedCustomerObj?.subscribedPkgId || selectedCustomerObj?.assignedPkg
    if (subPkgId && !selectedPackageId) {
      const matched = packages.find((p) => Number(p.id) === Number(subPkgId))
      if (matched) {
        setSelectedPlanId(String(matched.planId))
        setSelectedPackageId(String(matched.id))
      }
    }
  }, [includeInternetPlan, selectedCustomerObj, packages, selectedPackageId])

  const uniquePlans = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>()
    for (const p of packages) {
      const pid = String(p.planId || "")
      if (!pid) continue
      if (!map.has(pid)) {
        map.set(pid, { id: pid, name: p.packagePlanDetails?.planName || p.packageName || `Plan #${pid}` })
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [packages])

  const packagesForSelectedPlan = useMemo(() => {
    if (!selectedPlanId) return packages
    return packages.filter((p) => String(p.planId) === selectedPlanId)
  }, [packages, selectedPlanId])

  const selectedPkgObj = useMemo(
    () => packages.find((p) => String(p.id) === selectedPackageId) || null,
    [packages, selectedPackageId]
  )

  const getPackagePrice = (pkg: any) => {
    if (!pkg) return 0
    if (selectedCustomerObj?.isFree) return 0
    if (selectedCustomerObj?.isRechargeable) {
      return Number(pkg.renewAmountWithTax ?? pkg.price ?? 0)
    }
    return Number(pkg.initialTotalWithTax ?? pkg.price ?? 0)
  }

  const internetPlanTotal = includeInternetPlan && selectedPkgObj ? getPackagePrice(selectedPkgObj) : 0

  const addItem = () => {
    setItems((prev) => [...prev, { itemName: "", quantity: "1", unitPrice: "", referenceId: "", isTaxable: true }])
  }

  const removeItem = (idx: number) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : [{ itemName: "", quantity: "1", unitPrice: "", referenceId: "", isTaxable: true }]))
  }

  const updateItem = (idx: number, patch: Partial<LineItem>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)))
  }

  const handleCatalogPick = (idx: number, chargeId: string) => {
    const found = catalogItems.find((c) => String(c.id) === chargeId)
    if (!found) return
    updateItem(idx, {
      itemName: found.name || "",
      unitPrice: String(found.amount ?? 0),
      referenceId: found.referenceId || "",
      isTaxable: found.isTaxable !== false
    })
  }

  const customItemsTotal = items.reduce((sum, it) => {
    if (!it.itemName.trim()) return sum
    const qty = Math.max(1, Number(it.quantity || 1))
    const price = Math.max(0, Number(it.unitPrice || 0))
    const line = qty * price
    return sum + (it.isTaxable ? line * 1.13 : line)
  }, 0)

  const totalAmount = Math.round((internetPlanTotal + customItemsTotal) * 100) / 100

  const handleSubmit = async () => {
    const targetCustId = fixedCustomerId || Number(customerId)
    if (!targetCustId) return toast.error("Select a customer")

    const validItems = items.filter((it) => it.itemName.trim() && Number(it.unitPrice) >= 0)
    if (includeInternetPlan && !selectedPackageId) {
      return toast.error("Select an internet package duration or turn off Internet Plan Recharge")
    }
    if (!includeInternetPlan && validItems.length === 0) {
      return toast.error("Select an Internet Plan Recharge or add at least one custom item")
    }
    if (invoiceType === "cash" && totalAmount > 0 && !paymentMethodId) {
      return toast.error("Select a payment mode")
    }
    const custBranchNodes = [
      selectedCustomerObj?.subBranch,
      selectedCustomerObj?.subBranch?.parent,
      selectedCustomerObj?.subBranch?.parent?.parent,
      selectedCustomerObj?.branch,
      selectedCustomerObj?.branch?.parent,
      selectedCustomerObj?.branch?.parent?.parent,
    ].filter(Boolean)
    const custRequiresInvoiceNo = custBranchNodes.some(
      (n: any) => n.invoiceNumberRequired !== false || n.receiptRequired === true
    )
    if (invoiceType === "cash" && totalAmount > 0 && custRequiresInvoiceNo && !invoiceId.trim()) {
      return toast.error("Invoice number is required for this branch")
    }

    setSubmitting(true)
    try {
      await apiRequest("/billing/create-custom-invoice", {
        method: "POST",
        body: JSON.stringify({
          customerId: targetCustId,
          packageId: includeInternetPlan && selectedPackageId ? Number(selectedPackageId) : undefined,
          items: validItems.map((it) => ({
            itemName: it.itemName.trim(),
            quantity: Number(it.quantity || 1),
            unitPrice: Number(it.unitPrice || 0),
            referenceId: it.referenceId || undefined,
            isTaxable: it.isTaxable
          })),
          invoiceType,
          paymentMethodId: invoiceType === "cash" && totalAmount > 0 ? Number(paymentMethodId) : undefined,
          invoiceId: invoiceType === "cash" && totalAmount > 0 ? invoiceId.trim() || undefined : undefined,
          fiscalYearId: fiscalYearId ? Number(fiscalYearId) : undefined
        })
      })
      toast.success(
        invoiceType === "credit"
          ? "Credit invoice created (will appear first for payment on Payment Gateways)"
          : "Customer invoice created and paid successfully"
      )
      setItems([{ itemName: "", quantity: "1", unitPrice: "", referenceId: "", isTaxable: true }])
      setIncludeInternetPlan(false)
      setSelectedPlanId("")
      setSelectedPackageId("")
      setInvoiceId("")
      onOpenChange(false)
      if (onCreated) await onCreated()
    } catch (err: any) {
      toast.error(err?.message || "Failed to create invoice")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Customer Invoice (Recharge + Custom Items)</DialogTitle>
          <DialogDescription>
            {fixedCustomerName
              ? `Create an invoice with an optional Internet Plan recharge and/or custom items (Drop Wire, ONT, Router, IPTV, etc.) for ${fixedCustomerName}.`
              : "Select a customer, optionally attach an Internet Plan recharge, and add billable items as Cash or Credit."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {!fixedCustomerId && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Search Customer</Label>
                <Input
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Filter by name or ID..."
                />
              </div>
              <div className="space-y-1.5">
                <Label>Customer</Label>
                <Select value={customerId} onValueChange={setCustomerId}>
                  <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                  <SelectContent>
                    {customers
                      .filter((c) => {
                        const q = customerSearch.trim().toLowerCase()
                        if (!q) return true
                        const first = c.firstName || c.lead?.firstName || ""
                        const last = c.lastName || c.lead?.lastName || ""
                        const phone = c.phoneNumber || c.lead?.phoneNumber || ""
                        const name = `${first} ${last} ${c.customerUniqueId || ""} ${phone}`.toLowerCase()
                        return name.includes(q)
                      })
                      .slice(0, 50)
                      .map((c) => {
                        const fullName = [c.firstName || c.lead?.firstName, c.middleName || c.lead?.middleName, c.lastName || c.lead?.lastName]
                          .filter(Boolean)
                          .join(" ")
                          .trim()
                        const phone = c.phoneNumber || c.lead?.phoneNumber
                        return (
                          <SelectItem key={c.id} value={String(c.id)}>
                            {c.customerUniqueId || `CUST-${c.id}`}{fullName ? ` — ${fullName}` : ""}{phone ? ` (${phone})` : ""}
                          </SelectItem>
                        )
                      })}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Internet Plan Recharge Section */}
          <div className="rounded-lg border p-3.5 bg-muted/20 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Wifi className="h-4 w-4 text-primary" />
                <div>
                  <Label className="text-sm font-semibold">Include Internet Plan Recharge</Label>
                  <p className="text-xs text-muted-foreground">
                    Attach an internet plan renewal/recharge alongside other items on the same invoice.
                  </p>
                </div>
              </div>
              <Switch
                checked={includeInternetPlan}
                onCheckedChange={(checked) => {
                  setIncludeInternetPlan(checked)
                  if (!checked) {
                    setSelectedPlanId("")
                    setSelectedPackageId("")
                  }
                }}
              />
            </div>

            {includeInternetPlan && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <Label className="text-xs">Internet Plan</Label>
                  <Select
                    value={selectedPlanId}
                    onValueChange={(val) => {
                      setSelectedPlanId(val)
                      const first = packages.find((p) => String(p.planId) === val)
                      setSelectedPackageId(first ? String(first.id) : "")
                    }}
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder="Select Internet Plan..." />
                    </SelectTrigger>
                    <SelectContent>
                      {uniquePlans.map((pl) => (
                        <SelectItem key={pl.id} value={pl.id}>
                          {pl.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Package / Duration</Label>
                  <Select value={selectedPackageId} onValueChange={setSelectedPackageId}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder="Select Package Duration..." />
                    </SelectTrigger>
                    <SelectContent>
                      {packagesForSelectedPlan.map((pkg) => (
                        <SelectItem key={pkg.id} value={String(pkg.id)}>
                          {pkg.packageName} ({pkg.packageDuration || "Period"}) — NPR {getPackagePrice(pkg)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>

          {/* Custom / Other Items Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-semibold">
                {includeInternetPlan ? "Additional Items (Optional — Drop Wire, Router, Support, etc.)" : "Invoice Items"}
              </Label>
              <Button type="button" size="sm" variant="outline" onClick={addItem} className="h-7 text-xs gap-1">
                <Plus className="h-3.5 w-3.5" /> Add Item
              </Button>
            </div>
            <div className="space-y-2.5">
              {items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end rounded-lg border p-2.5 bg-muted/20">
                  <div className="md:col-span-3 space-y-1">
                    <Label className="text-[11px]">Quick Pick Product</Label>
                    <select
                      onChange={(e) => handleCatalogPick(idx, e.target.value)}
                      defaultValue=""
                      className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="">— Custom / Pick —</option>
                      {catalogItems.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name} (Rs. {c.amount || 0})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-4 space-y-1">
                    <Label className="text-[11px]">Item Name {includeInternetPlan ? "(Optional)" : "*"}</Label>
                    <Input
                      value={it.itemName}
                      onChange={(e) => updateItem(idx, { itemName: e.target.value })}
                      placeholder="e.g. Drop Wire, ONT, Router"
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="md:col-span-2 space-y-1">
                    <Label className="text-[11px]">Qty / Meter</Label>
                    <Input
                      type="number"
                      min={1}
                      value={it.quantity}
                      onChange={(e) => updateItem(idx, { quantity: e.target.value })}
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="md:col-span-2 space-y-1">
                    <Label className="text-[11px]">Unit Price (NPR)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={it.unitPrice}
                      onChange={(e) => updateItem(idx, { unitPrice: e.target.value })}
                      placeholder="0"
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="md:col-span-1 flex items-center justify-end gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeItem(idx)}
                      className="h-9 w-9 text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Invoice Type</Label>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant={invoiceType === "cash" ? "default" : "outline"} onClick={() => setInvoiceType("cash")}>
                  Cash (Paid)
                </Button>
                <Button type="button" size="sm" variant={invoiceType === "credit" ? "default" : "outline"} onClick={() => setInvoiceType("credit")}>
                  Credit (Unpaid)
                </Button>
              </div>
            </div>
            {invoiceType === "cash" && totalAmount > 0 && (
              <>
                <div className="space-y-1.5">
                  <Label>Payment Mode</Label>
                  <Select value={paymentMethodId} onValueChange={setPaymentMethodId}>
                    <SelectTrigger><SelectValue placeholder="Select mode" /></SelectTrigger>
                    <SelectContent>
                      {paymentMethods.map((m) => <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Invoice / Receipt Number</Label>
                  <Input value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} placeholder="e.g. 1024" />
                </div>
              </>
            )}
          </div>

          {invoiceType === "credit" && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                This <strong>Credit (Unpaid)</strong> invoice will be saved as unpaid and automatically shown <strong>first</strong> when the customer checks payment on any Payment Gateway until settled.
              </span>
            </div>
          )}

          <div className="rounded-lg border bg-muted/40 p-3 space-y-1">
            {includeInternetPlan && selectedPkgObj && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Internet Plan ({selectedPkgObj.packageName} - {selectedPkgObj.packageDuration})</span>
                <span>NPR {Math.round(internetPlanTotal * 100) / 100}</span>
              </div>
            )}
            {customItemsTotal > 0 && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Additional Items (incl. 13% VAT)</span>
                <span>NPR {Math.round(customItemsTotal * 100) / 100}</span>
              </div>
            )}
            <div className="flex items-center justify-between pt-1 border-t">
              <span className="text-sm font-medium">Grand Total</span>
              <span className="text-lg font-bold text-primary">NPR {totalAmount}</span>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" onClick={handleSubmit} disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            {invoiceType === "credit" ? "Create Credit Invoice" : "Create & Pay Invoice"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
