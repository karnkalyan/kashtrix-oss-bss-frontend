"use client"

import { useState, useEffect, useMemo } from "react"
import { Plus, Pencil, Trash2, Save, X, RefreshCw, Layers, CheckSquare, Square, Percent, Info } from "lucide-react"
import { toast } from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { SearchableSelect, type Option } from "@/components/ui/searchable-select"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Pagination } from "@/components/ui/table"
import { apiRequest } from "@/lib/api"

// Duration Options as requested
const DURATION_OPTIONS: Option[] = [
  { value: "1 Month", label: "1 Month" },
  { value: "3 Months", label: "3 Months" },
  { value: "6 Months", label: "6 Months" },
  { value: "12 Months", label: "12 Months" },
]

const packageBaseName = (value?: string | null) => String(value || "").replace(/\s+-\s+(1|3|6|12)\s+Months?$/i, "").trim()

const isRecurringItem = (name: string, code: string): boolean => {
  const n = (name || "").toLowerCase()
  const c = (code || "").toLowerCase()
  const oneTimeKeywords = ["one-time", "otc", "onetime", "deposit", "installation", "setup", "fiber", "router", "cable", "device", "charge", "activation", "onu", "ont", "cat6", "patch"]
  
  return !oneTimeKeywords.some(keyword => n.includes(keyword) || c.includes(keyword))
}

const backCalculatePrice = (renewTotal: number, recurringAddons: AddonCharge[], customAddons: Record<number, number>, tscPercentage: number) => {
  if (recurringAddons.length === 0) return 0;
  
  const rawSum = recurringAddons.reduce((sum, item) => {
    const customVal = customAddons[item.id]
    return sum + (customVal !== undefined ? customVal : (item.amount || 0))
  }, 0)
  
  if (rawSum === 0) return 0;
  
  const taxableSum = recurringAddons.reduce((sum, item) => {
    const amt = customAddons[item.id] !== undefined ? customAddons[item.id] : (item.amount || 0)
    const tsc = item.isTscApplicable ? (amt * tscPercentage) / 100 : 0
    return sum + (item.isTaxable ? (amt + tsc) : 0)
  }, 0)
  
  const nonTaxableSum = recurringAddons.reduce((sum, item) => {
    const amt = customAddons[item.id] !== undefined ? customAddons[item.id] : (item.amount || 0)
    const tsc = item.isTscApplicable ? (amt * tscPercentage) / 100 : 0
    return sum + (!item.isTaxable ? (amt + tsc) : 0)
  }, 0)
  
  const calculatedTotal = taxableSum * 1.13 + nonTaxableSum
  const ratio = calculatedTotal / rawSum
  
  return ratio > 0 ? Math.round((renewTotal / ratio) * 100) / 100 : renewTotal;
}

export type AddonCharge = {
  id: number
  name: string
  code: string
  referenceId?: string | null
  amount: number
  isTaxable: boolean
  isTscApplicable: boolean
  isRenewal: boolean
  forPackageCreation: boolean
  description: string | null
}

export type PackagePrice = {
  id: number
  planId: number
  packageDuration: string | null
  price: number
  packageName: string
  referenceId: string
  isActive: boolean
  isOnline: boolean
  isTrial: boolean
  packagePlanDetails: {
    planName: string
    downSpeed: number
    upSpeed: number
  }
  oneTimeCharges: AddonCharge[]
}

export function PackageCreationSettings() {
  const [packages, setPackages] = useState<PackagePrice[]>([])
  const [planOptions, setPlanOptions] = useState<Option[]>([])
  const [addonCharges, setAddonCharges] = useState<AddonCharge[]>([])
  
  const [isAdding, setIsAdding] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSyncing, setIsSyncing] = useState(false)

  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10

  // Form State
  const [packageName, setPackageName] = useState("")
  const [planId, setPlanId] = useState("")
  const [description, setDescription] = useState("")
  const [isActive, setIsActive] = useState(true)

  // Side-by-side 4 column states
  const [durationPrices, setDurationPrices] = useState<Record<string, number>>({
    "1 Month": 0,
    "3 Months": 0,
    "6 Months": 0,
    "12 Months": 0
  })

  const [initialTotalWithTax, setInitialTotalWithTax] = useState<Record<string, number>>({
    "1 Month": 0,
    "3 Months": 0,
    "6 Months": 0,
    "12 Months": 0
  })

  const [renewAmountWithTax, setRenewAmountWithTax] = useState<Record<string, number>>({
    "1 Month": 0,
    "3 Months": 0,
    "6 Months": 0,
    "12 Months": 0
  })

  const [customAddonPrices, setCustomAddonPrices] = useState<Record<string, Record<number, number>>>({
    "1 Month": {},
    "3 Months": {},
    "6 Months": {},
    "12 Months": {}
  })

  const [durationAddons, setDurationAddons] = useState<Record<string, number[]>>({
    "1 Month": [],
    "3 Months": [],
    "6 Months": [],
    "12 Months": []
  })

  const [durationTsc, setDurationTsc] = useState<Record<string, boolean>>({
    "1 Month": false,
    "3 Months": false,
    "6 Months": false,
    "12 Months": false
  })
  const [durationActive, setDurationActive] = useState<Record<string, boolean>>({
    "1 Month": true, "3 Months": true, "6 Months": true, "12 Months": true
  })
  const [durationOnline, setDurationOnline] = useState<Record<string, boolean>>({
    "1 Month": false, "3 Months": false, "6 Months": false, "12 Months": false
  })

  const [tscPercentage, setTscPercentage] = useState(10)

  // Recalculate totals helper
  const recalculateTotalsForDuration = (
    dur: string,
    selectedAddonIds: number[],
    customAddons: Record<number, number>
  ) => {
    const activeAddons = addonCharges.filter(charge => selectedAddonIds.includes(charge.id))
    
    const getAmount = (item: AddonCharge) => {
      const customVal = customAddons[item.id]
      return customVal !== undefined ? customVal : (item.amount || 0)
    }

    const recurringAddons = activeAddons.filter(a => a.isRenewal)
    const basePrice = recurringAddons.reduce((sum, item) => sum + getAmount(item), 0)

    const initialTaxableSum = activeAddons.reduce((sum, item) => {
      const amt = getAmount(item)
      const tsc = item.isTscApplicable ? (amt * tscPercentage) / 100 : 0
      const itemTaxable = item.isTaxable ? (amt + tsc) : 0
      return sum + itemTaxable
    }, 0)

    const initialNonTaxableSum = activeAddons.reduce((sum, item) => {
      const amt = getAmount(item)
      const tsc = item.isTscApplicable ? (amt * tscPercentage) / 100 : 0
      const itemNonTaxable = !item.isTaxable ? (amt + tsc) : 0
      return sum + itemNonTaxable
    }, 0)

    const initialTotal = Math.round((initialTaxableSum * 1.13 + initialNonTaxableSum) * 100) / 100

    const renewTaxableSum = recurringAddons.reduce((sum, item) => {
      const amt = getAmount(item)
      const tsc = item.isTscApplicable ? (amt * tscPercentage) / 100 : 0
      const itemTaxable = item.isTaxable ? (amt + tsc) : 0
      return sum + itemTaxable
    }, 0)

    const renewNonTaxableSum = recurringAddons.reduce((sum, item) => {
      const amt = getAmount(item)
      const tsc = item.isTscApplicable ? (amt * tscPercentage) / 100 : 0
      const itemNonTaxable = !item.isTaxable ? (amt + tsc) : 0
      return sum + itemNonTaxable
    }, 0)

    const renewTotal = Math.round((renewTaxableSum * 1.13 + renewNonTaxableSum) * 100) / 100

    setDurationPrices(prev => ({ ...prev, [dur]: basePrice }))
    setInitialTotalWithTax(prev => ({ ...prev, [dur]: initialTotal }))
    setRenewAmountWithTax(prev => ({ ...prev, [dur]: renewTotal }))
  }

  const handleRenewAmountChange = (dur: string, val: number) => {
    setRenewAmountWithTax(prev => ({ ...prev, [dur]: val }))
    
    const activeAddons = addonCharges.filter(charge => (durationAddons[dur] || []).includes(charge.id))
    const recurringAddons = activeAddons.filter(a => a.isRenewal)
    const calculatedPrice = backCalculatePrice(val, recurringAddons, customAddonPrices[dur] || {}, tscPercentage)
    setDurationPrices(prev => ({ ...prev, [dur]: calculatedPrice }))
  }

  // Master addon lookup helper using exact ID, prefix code matching, or name substring matching
  const findMasterAddon = (customCharge: any, masterAddons: AddonCharge[]) => {
    if (customCharge.forPackageCreation) {
      return customCharge;
    }
    
    const templates = masterAddons.filter(m => m.forPackageCreation);

    let match = templates.find(m => m.id === customCharge.id)
    if (match) return match

    if (customCharge.code) {
      const sortedTemplates = [...templates].sort((a, b) => b.code.length - a.code.length)
      match = sortedTemplates.find(m => customCharge.code.startsWith(m.code))
      if (match) return match
    }

    if (customCharge.referenceId) {
      const sortedTemplates = [...templates].sort((a, b) => (b.referenceId || '').length - (a.referenceId || '').length)
      match = sortedTemplates.find(m => m.referenceId && customCharge.referenceId.startsWith(m.referenceId))
      if (match) return match
    }

    if (customCharge.name) {
      match = templates.find(m => customCharge.name.toLowerCase().includes(m.name.toLowerCase()) || m.name.toLowerCase().includes(customCharge.name.toLowerCase()))
      if (match) return match
    }

    return null
  }

  const handleSyncWithAccount = async () => {
    try {
      setIsSyncing(true)
      const res = await apiRequest<{ success: boolean; message: string }>("/package-price/resync", {
        method: "POST"
      })
      toast.success(res.message || "Synced successfully with Account")
      await fetchPackages()
    } catch (err: any) {
      console.error("Sync failed:", err)
      toast.error(err.message || "Failed to sync with Account")
    } finally {
      setIsSyncing(false)
    }
  }

  // Load packages
  const fetchPackages = async () => {
    try {
      const data = await apiRequest<PackagePrice[]>("/package-price")
      setPackages(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error("Failed to load packages:", err)
    } finally {
      setIsLoading(false)
    }
  }

  // Load plan options and addon charges
  useEffect(() => {
    fetchPackages()

    apiRequest<{ id: number; planName: string }[]>("/pkgplan")
      .then((raw) => {
        setPlanOptions(
          Array.isArray(raw)
            ? raw.map((p) => ({ value: String(p.id), label: p.planName }))
            : []
        )
      })
      .catch((err) => console.error("Load plans failed:", err))

    apiRequest<AddonCharge[]>("/extra-charges")
      .then((raw) => {
        setAddonCharges(Array.isArray(raw) ? raw : [])
      })
      .catch((err) => console.error("Load addon charges failed:", err))

    apiRequest<Record<string, string>>("/settings")
      .then((data) => {
        if (data && data.tscPercentage) {
          setTscPercentage(parseInt(data.tscPercentage, 10))
        }
      })
      .catch(err => console.error("Load settings failed:", err))
  }, [])

  const toggleDurationAddon = (dur: string, addonId: number) => {
    const current = durationAddons[dur] || []
    const updated = current.includes(addonId)
      ? current.filter(id => id !== addonId)
      : [...current, addonId]
    setDurationAddons(prev => ({ ...prev, [dur]: updated }))
    recalculateTotalsForDuration(dur, updated, customAddonPrices[dur] || {})
  }

  const getDurationTotal = (dur: string) => {
    const selected = durationAddons[dur] || []
    const activeAddons = addonCharges.filter(charge => selected.includes(charge.id))
    
    const getAmount = (item: AddonCharge) => {
      const customVal = customAddonPrices[dur]?.[item.id]
      return customVal !== undefined ? customVal : (item.amount || 0)
    }

    const tscAmount = activeAddons.filter(a => a.isTscApplicable).reduce((sum, item) => {
      return sum + (getAmount(item) * tscPercentage) / 100
    }, 0)

    const taxableSum = activeAddons.reduce((sum, item) => {
      const amt = getAmount(item)
      const tsc = item.isTscApplicable ? (amt * tscPercentage) / 100 : 0
      return sum + (item.isTaxable ? (amt + tsc) : 0)
    }, 0)

    const textNonTaxableSum = activeAddons.reduce((sum, item) => {
      const amt = getAmount(item)
      const tsc = item.isTscApplicable ? (amt * tscPercentage) / 100 : 0
      return sum + (!item.isTaxable ? (amt + tsc) : 0)
    }, 0)

    const grandTotal = taxableSum * 1.13 + textNonTaxableSum
    return Math.round(grandTotal * 100) / 100
  }

  const resetForm = () => {
    setPackageName("")
    setPlanId("")
    setDurationPrices({
      "1 Month": 0,
      "3 Months": 0,
      "6 Months": 0,
      "12 Months": 0
    })
    setInitialTotalWithTax({
      "1 Month": 0,
      "3 Months": 0,
      "6 Months": 0,
      "12 Months": 0
    })
    setRenewAmountWithTax({
      "1 Month": 0,
      "3 Months": 0,
      "6 Months": 0,
      "12 Months": 0
    })
    setCustomAddonPrices({
      "1 Month": {},
      "3 Months": {},
      "6 Months": {},
      "12 Months": {}
    })
    setDurationAddons({
      "1 Month": [],
      "3 Months": [],
      "6 Months": [],
      "12 Months": []
    })
    setDurationTsc({
      "1 Month": false,
      "3 Months": false,
      "6 Months": false,
      "12 Months": false
    })
    setDurationActive({ "1 Month": true, "3 Months": true, "6 Months": true, "12 Months": true })
    setDurationOnline({ "1 Month": false, "3 Months": false, "6 Months": false, "12 Months": false })
    setDescription("")
    setIsActive(true)
    setEditingId(null)
  }

  const handleEditClick = (pkg: PackagePrice) => {
    setEditingId(pkg.id)
    setPackageName(packageBaseName(pkg.packageName) || pkg.packagePlanDetails?.planName || "")
    setPlanId(String(pkg.planId))

    // Find all sibling prices with the same planId
    const siblingPrices = packages.filter(p => p.planId === pkg.planId)
    
    const pricesMap: Record<string, number> = {
      "1 Month": 0,
      "3 Months": 0,
      "6 Months": 0,
      "12 Months": 0
    }
    const initialTaxMap: Record<string, number> = {
      "1 Month": 0,
      "3 Months": 0,
      "6 Months": 0,
      "12 Months": 0
    }
    const renewTaxMap: Record<string, number> = {
      "1 Month": 0,
      "3 Months": 0,
      "6 Months": 0,
      "12 Months": 0
    }
    const customAddonsMap: Record<string, Record<number, number>> = {
      "1 Month": {},
      "3 Months": {},
      "6 Months": {},
      "12 Months": {}
    }
    const addonsMap: Record<string, number[]> = {
      "1 Month": [],
      "3 Months": [],
      "6 Months": [],
      "12 Months": []
    }
    const tscMap: Record<string, boolean> = {
      "1 Month": false,
      "3 Months": false,
      "6 Months": false,
      "12 Months": false
    }
    const activeMap: Record<string, boolean> = { "1 Month": false, "3 Months": false, "6 Months": false, "12 Months": false }
    const onlineMap: Record<string, boolean> = { "1 Month": false, "3 Months": false, "6 Months": false, "12 Months": false }

    siblingPrices.forEach(sp => {
      const dur = sp.packageDuration || "1 Month"
      let standardDur = dur
      if (dur === "1 Month" || dur === "3 Months" || dur === "6 Months" || dur === "12 Months") {
        standardDur = dur
      } else if (dur === "3 Month") {
        standardDur = "3 Months"
      } else if (dur === "6 Month") {
        standardDur = "6 Months"
      } else if (dur === "12 Month") {
        standardDur = "12 Months"
      }

      pricesMap[standardDur] = sp.price
      initialTaxMap[standardDur] = (sp as any).initialTotalWithTax || 0
      renewTaxMap[standardDur] = (sp as any).renewAmountWithTax || 0
      tscMap[standardDur] = (sp as any).isTscApplicable || false
      activeMap[standardDur] = sp.isActive !== false
      onlineMap[standardDur] = sp.isOnline === true

      const mappedAddonIds: number[] = []
      if (sp.oneTimeCharges) {
        sp.oneTimeCharges.forEach(c => {
          const master = findMasterAddon(c, addonCharges)
          if (master) {
            mappedAddonIds.push(master.id)
            customAddonsMap[standardDur][master.id] = c.amount || 0
          }
        })
      }
      addonsMap[standardDur] = mappedAddonIds
    })

    setDurationPrices(pricesMap)
    setInitialTotalWithTax(initialTaxMap)
    setRenewAmountWithTax(renewTaxMap)
    setDurationAddons(addonsMap)
    setCustomAddonPrices(customAddonsMap)
    setDurationTsc(tscMap)
    setDurationActive(activeMap)
    setDurationOnline(onlineMap)
    setIsAdding(false)
  }

  const handleSubmit = async () => {
    if (!packageName || !planId) {
      toast.error("Package Name and Speed Plan are required.")
      return
    }

    // Build prices payload
    const pricesPayload: any[] = []
    Object.entries(durationPrices).forEach(([dur, configuredPrice]) => {
      const enteredTotal = renewAmountWithTax[dur] || initialTotalWithTax[dur] || 0
      const price = configuredPrice > 0 ? configuredPrice : Math.round((enteredTotal / 1.13) * 100) / 100
      if (price > 0) {
        const selectedAddonIds = durationAddons[dur] || []
        const mappedOneTimeCharges = selectedAddonIds.map(addonId => {
          const customVal = customAddonPrices[dur]?.[addonId]
          const charge = addonCharges.find(c => c.id === addonId)
          return {
            id: addonId,
            amount: customVal !== undefined ? customVal : (charge?.amount || 0)
          }
        })

        pricesPayload.push({
          duration: dur,
          price: price,
          initialTotalWithTax: initialTotalWithTax[dur] || null,
          renewAmountWithTax: renewAmountWithTax[dur] || null,
          isTscApplicable: durationTsc[dur] || false,
          isActive: durationActive[dur] !== false,
          isOnline: durationOnline[dur] === true,
          oneTimeCharges: mappedOneTimeCharges
        })
      }
    })

    if (pricesPayload.length === 0) {
      toast.error("Please enter a base price for at least one duration.")
      return
    }

    const payload = {
      planId: Number(planId),
      packageName: packageName.trim(),
      prices: pricesPayload
    }

    try {
      await apiRequest("/package-price/bulk", {
        method: "POST",
        body: JSON.stringify(payload)
      })
      toast.success("Package saved successfully")
      resetForm()
      setIsAdding(false)
      fetchPackages()
    } catch (err: any) {
      console.error("Save package failed:", err)
      toast.error(err.message || "Failed to save package")
    }
  }

  const handleDelete = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this package price?")) return
    try {
      await apiRequest(`/package-price/${id}`, { method: "DELETE" })
      toast.success("Package deleted successfully")
      fetchPackages()
    } catch (err) {
      console.error("Delete package failed:", err)
    }
  }

  const startIdx = (currentPage - 1) * itemsPerPage
  const paginatedPackages = packages.slice(startIdx, startIdx + itemsPerPage)

  return (
    <div className="space-y-6">
      {(isAdding || editingId !== null) && (
        <div className="bg-card border rounded-xl p-6 shadow-sm space-y-6">
          <div className="flex justify-between items-center border-b pb-3">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">
              {isAdding ? "Create Pricing Packages" : `Edit Pricing for Plan: ${packageName}`}
            </h3>
            <Button variant="ghost" size="icon" onClick={resetForm}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Package Reference Name</label>
              <Input
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                placeholder="e.g. Premium Fiber Pack"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Internet Speed Plan</label>
              <SearchableSelect
                options={planOptions}
                value={planId}
                onValueChange={(v) => setPlanId(v as string)}
                placeholder="Select Speed Plan"
              />
            </div>
          </div>

          {/* 4 Columns for Durations */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {["1 Month", "3 Months", "6 Months", "12 Months"].map((dur) => {
              const packageCreationAddons = addonCharges.filter(c => c.forPackageCreation)
              return (
                <div key={dur} className="bg-slate-50 dark:bg-slate-900 border rounded-xl p-4 space-y-4 shadow-sm flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="text-center font-bold text-sm text-slate-700 dark:text-slate-300 border-b pb-2 mb-3 uppercase tracking-wider">
                      {dur}
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-md border bg-white p-2 dark:bg-black/20">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor={`active-${dur}`} className="text-xs">Enabled</Label>
                        <Switch id={`active-${dur}`} checked={durationActive[dur] !== false} onCheckedChange={(checked) => setDurationActive(prev => ({ ...prev, [dur]: checked }))} />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor={`online-${dur}`} className="text-xs">Online</Label>
                        <Switch id={`online-${dur}`} checked={durationOnline[dur] === true} onCheckedChange={(checked) => setDurationOnline(prev => ({ ...prev, [dur]: checked }))} />
                      </div>
                    </div>

                    <div className="hidden flex items-center justify-between py-1 bg-white dark:bg-black/20 px-2 rounded border border-slate-100 dark:border-slate-800">
                      <Label htmlFor={`tsc-${dur}`} className="text-xs cursor-pointer font-medium text-slate-600 dark:text-slate-400">TSC Applicable</Label>
                      <Switch
                        id={`tsc-${dur}`}
                        checked={durationTsc[dur] || false}
                        onCheckedChange={(checked) => {
                          setDurationTsc(prev => {
                            const next = { ...prev, [dur]: checked }
                            return next
                          })
                        }}
                      />
                    </div>

                    <div className="hidden space-y-1.5">
                      <label className="text-xs font-medium">Base Price (Rs.)</label>
                      <Input
                        type="number"
                        min={0}
                        value={durationPrices[dur] || ""}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0
                          setDurationPrices(prev => ({ ...prev, [dur]: val }))
                        }}
                        placeholder="e.g. 1000"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Initial Total with Tax (Rs.)</label>
                      <Input
                        type="number"
                        min={0}
                        value={initialTotalWithTax[dur] || ""}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0
                          setInitialTotalWithTax(prev => ({ ...prev, [dur]: val }))
                        }}
                        placeholder="e.g. 1130"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Renew Amount with Tax (Rs.)</label>
                      <Input
                        type="number"
                        min={0}
                        value={renewAmountWithTax[dur] || ""}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0
                          handleRenewAmountChange(dur, val)
                        }}
                        placeholder="e.g. 1130"
                      />
                    </div>

                    <div className="mt-4 space-y-2">
                      <label className="text-xs font-medium block text-slate-500">Package Items</label>
                      <div className="max-h-48 overflow-y-auto space-y-1 border rounded-md p-1.5 bg-white dark:bg-black/20">
                        {packageCreationAddons.length === 0 ? (
                          <p className="text-[10px] text-muted-foreground p-1">No package-creation addons configured</p>
                        ) : (
                          packageCreationAddons.map(charge => {
                            const isSelected = (durationAddons[dur] || []).includes(charge.id)
                            const customPrice = customAddonPrices[dur]?.[charge.id] !== undefined ? customAddonPrices[dur][charge.id] : "";
                            return (
                              <div
                                key={charge.id}
                                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded text-[10px] transition space-y-1 border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                              >
                                <div 
                                  onClick={() => toggleDurationAddon(dur, charge.id)}
                                  className="flex items-center gap-1.5 cursor-pointer"
                                >
                                  {isSelected ? (
                                    <CheckSquare className="h-3.5 w-3.5 text-primary" />
                                  ) : (
                                    <Square className="h-3.5 w-3.5 text-muted-foreground" />
                                  )}
                                  <span className="font-medium truncate max-w-[120px]">{charge.name}</span>
                                </div>
                                {isSelected && (
                                  <div className="pl-5 pt-0.5">
                                    <Input
                                      type="number"
                                      placeholder="Custom Amount"
                                      className="h-7 text-[10px] px-2 py-1 w-full"
                                      value={customPrice}
                                      onChange={(e) => {
                                        const val = parseFloat(e.target.value) || 0
                                        const updatedCustom = {
                                          ...(customAddonPrices[dur] || {}),
                                          [charge.id]: val
                                        }
                                        setCustomAddonPrices(prev => ({
                                          ...prev,
                                          [dur]: updatedCustom
                                        }))
                                        recalculateTotalsForDuration(dur, durationAddons[dur] || [], updatedCustom)
                                      }}
                                    />
                                  </div>
                                )}
                              </div>
                            )
                          })
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="bg-white dark:bg-slate-950 border rounded-lg p-2.5 text-xs space-y-1 mt-4 shadow-sm">
                    <div className="flex justify-between font-semibold border-b pb-1 mb-1">
                      <span>Summary</span>
                      <span className="text-primary font-bold">{dur}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Base Price (Recurring):</span>
                      <span>Rs. {durationPrices[dur] || 0}</span>
                    </div>
                    {addonCharges.filter(c => (durationAddons[dur] || []).includes(c.id) && c.isTscApplicable).length > 0 && (
                      <div className="flex justify-between text-blue-600 dark:text-blue-400">
                        <span>Items TSC ({tscPercentage}%):</span>
                        <span>Rs. {Math.round(addonCharges.filter(c => (durationAddons[dur] || []).includes(c.id) && c.isTscApplicable).reduce((sum, item) => {
                          const customVal = customAddonPrices[dur]?.[item.id]
                          const val = customVal !== undefined ? customVal : (item.amount || 0)
                          return sum + (val * tscPercentage) / 100
                        }, 0) * 100) / 100}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Items Sum:</span>
                      <span>Rs. {addonCharges.filter(c => (durationAddons[dur] || []).includes(c.id)).reduce((s, a) => {
                        const customVal = customAddonPrices[dur]?.[a.id]
                        return s + (customVal !== undefined ? customVal : (a.amount || 0))
                      }, 0)}</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t font-bold text-slate-800 dark:text-slate-200">
                      <span>Est. Total (Tax 13%):</span>
                      <span>Rs. {getDurationTotal(dur)}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex justify-end gap-3 border-t pt-4">
            <Button variant="outline" onClick={resetForm}>
              <X className="mr-2 h-4 w-4" /> Cancel
            </Button>
            <Button 
              onClick={handleSubmit}
              className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-medium"
            >
              <Save className="mr-2 h-4 w-4" /> Save Package Prices
            </Button>
          </div>
        </div>
      )}

      {!isAdding && editingId === null && (
        <div className="flex justify-between items-center mb-6">
          <Button onClick={() => setIsAdding(true)} className="bg-primary hover:bg-primary/95 text-white">
            <Plus className="mr-2 h-4 w-4" /> Config Package Prices
          </Button>
          <Button
            onClick={handleSyncWithAccount}
            disabled={isSyncing}
            variant="outline"
            className="border-slate-200 dark:border-slate-800"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? "Syncing..." : "Sync with Account"}
          </Button>
        </div>
      )}

      <div className="rounded-xl border overflow-hidden bg-card shadow-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Package Name</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Base Price</TableHead>
                <TableHead>Addons</TableHead>
                <TableHead>Initial Total</TableHead>
                <TableHead>Renewal Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-6">
                    <span className="text-sm text-muted-foreground animate-pulse">Loading Packages...</span>
                  </TableCell>
                </TableRow>
              ) : packages.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-6 text-muted-foreground">
                    No packages created yet.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedPackages.map((pkg) => {
                  const addons = pkg.oneTimeCharges || []
                  const addonSum = addons.reduce((s, a) => s + a.amount, 0)
                  const recurringSum = addons.filter(a => a.isRenewal).reduce((s, a) => s + a.amount, 0)
                  const computedInitial = Math.round((pkg.price + (addons.length > 0 ? addonSum : 0)) * 1.13 * 100) / 100
                  const computedRenewal = Math.round((recurringSum > 0 ? recurringSum : pkg.price) * 1.13 * 100) / 100
                  const initialTotal = (pkg as any).initialTotalWithTax !== null && (pkg as any).initialTotalWithTax !== undefined
                    ? (pkg as any).initialTotalWithTax
                    : computedInitial
                  const renewalTotal = (pkg as any).renewAmountWithTax !== null && (pkg as any).renewAmountWithTax !== undefined
                    ? (pkg as any).renewAmountWithTax
                    : computedRenewal
                  return (
                    <TableRow key={pkg.id}>
                      <TableCell className="font-semibold text-slate-800 dark:text-slate-200">
                        {pkg.packageName || `${pkg.packagePlanDetails?.planName} - ${pkg.packageDuration}`}
                      </TableCell>
                      <TableCell>{pkg.packageDuration || "—"}</TableCell>
                      <TableCell>
                        <div className="flex flex-col text-xs">
                          <span className="font-semibold">Rs. {pkg.price}</span>
                          {(pkg as any).initialTotalWithTax !== null && (pkg as any).initialTotalWithTax !== undefined && (
                            <span className="text-[10px] text-muted-foreground">Initial W/ Tax: Rs. {(pkg as any).initialTotalWithTax}</span>
                          )}
                          {(pkg as any).renewAmountWithTax !== null && (pkg as any).renewAmountWithTax !== undefined && (
                            <span className="text-[10px] text-muted-foreground">Renew W/ Tax: Rs. {(pkg as any).renewAmountWithTax}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {pkg.oneTimeCharges && pkg.oneTimeCharges.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {pkg.oneTimeCharges.map(addon => (
                              <span key={addon.id} className="inline-block text-[10px] bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300">
                                {addon.name} (Rs. {addon.amount})
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="font-bold text-slate-900 dark:text-slate-100">
                        Rs. {initialTotal}
                      </TableCell>
                      <TableCell className="font-bold text-emerald-700 dark:text-emerald-400">
                        Rs. {renewalTotal}
                      </TableCell>
                      <TableCell>
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${pkg.isActive ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"}`}>
                          {pkg.isActive ? "Active" : "Inactive"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => handleEditClick(pkg)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="text-red-500" onClick={() => handleDelete(pkg.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <Pagination
        currentPage={currentPage}
        totalItems={packages.length}
        itemsPerPage={itemsPerPage}
        onPageChange={setCurrentPage}
      />
    </div>
  )
}
