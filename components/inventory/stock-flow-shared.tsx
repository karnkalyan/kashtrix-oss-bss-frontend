"use client"

import React, { useMemo, useState } from "react"
import { NepaliFunctions } from "@/lib/nepaliFunctions"
import { NepaliDatePicker } from "@/components/ui/nepali-date-picker"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tag, Calendar as CalendarIcon, X } from "lucide-react"

export interface FinTagSelection {
  entityType: "GLOBAL_ADMIN" | "HEAD_OFFICE" | "ORGANIZATION" | "BRANCH"
  orgId: number | null
  branchId: number | null
}

export interface BranchItem {
  id: number
  name: string
  code?: string | null
  parentId?: number | null
  isReseller?: boolean
}

export function adToBsString(adDate: string): string {
  if (!adDate || !/^\d{4}-\d{2}-\d{2}$/.test(adDate)) return ""
  try {
    const [y, m, d] = adDate.split("-").map(Number)
    const bs = NepaliFunctions.AD2BS({ year: y, month: m, day: d })
    if (!bs?.year) return ""
    return `${bs.year}-${String(bs.month).padStart(2, "0")}-${String(bs.day).padStart(2, "0")}`
  } catch {
    return ""
  }
}

export function bsToAdString(bsDate: string): string {
  if (!bsDate || !/^\d{4}-\d{2}-\d{2}$/.test(bsDate)) return ""
  try {
    const [y, m, d] = bsDate.split("-").map(Number)
    const ad = NepaliFunctions.BS2AD({ year: y, month: m, day: d })
    if (!ad?.year) return ""
    return `${ad.year}-${String(ad.month).padStart(2, "0")}-${String(ad.day).padStart(2, "0")}`
  } catch {
    return ""
  }
}

export function resolveFinTagBadges(
  sel: FinTagSelection | null | undefined,
  branches: BranchItem[],
  companyName?: string
): string[] {
  if (!sel) return []
  if (sel.entityType === "GLOBAL_ADMIN" || sel.entityType === "HEAD_OFFICE" || (!sel.orgId && !sel.branchId)) {
    const shortCo = companyName ? companyName.split(" ")[0] : "Head Office"
    return sel.entityType === "HEAD_OFFICE"
      ? [shortCo, companyName || "Head Office"]
      : [shortCo, "Global Admin"]
  }
  const byId = new Map(branches.map((b) => [Number(b.id), b]))
  const org = sel.orgId ? byId.get(Number(sel.orgId)) : null
  const br = sel.branchId ? byId.get(Number(sel.branchId)) : null
  const out: string[] = []
  if (org) out.push(org.code || org.name)
  if (br && (!org || br.id !== org.id)) out.push(br.code || br.name)
  else if (org) out.push(org.name)
  return out
}

interface FinTagSelectorProps {
  label?: string
  value: FinTagSelection | null
  onChange: (next: FinTagSelection) => void
  branches: BranchItem[]
  companyName?: string
  disabled?: boolean
  allowGlobalAdmin?: boolean
  globalAdminLabel?: string
  required?: boolean
}

export function FinTagSelector({
  value,
  onChange,
  branches,
  companyName,
  disabled = false,
  allowGlobalAdmin = true,
  globalAdminLabel = "Global Admin / Head Office",
}: FinTagSelectorProps) {
  const [open, setOpen] = useState(false)
  const [draftOrg, setDraftOrg] = useState<string>("")
  const [draftBranch, setDraftBranch] = useState<string>("")

  const orgs = useMemo(() => branches.filter((b) => !b.parentId), [branches])
  const orgOptions = useMemo(() => {
    const base = allowGlobalAdmin
      ? [{ value: "GLOBAL_ADMIN", label: `${globalAdminLabel} (HQ)`, description: companyName || "Company Central" }]
      : []
    return [
      ...base,
      ...orgs.map((o) => ({
        value: String(o.id),
        label: `${o.name}${o.code ? ` (${o.code})` : ""}`,
        description: "Organization",
      })),
    ]
  }, [orgs, allowGlobalAdmin, globalAdminLabel, companyName])

  const branchOptions = useMemo(() => {
    if (!draftOrg || draftOrg === "GLOBAL_ADMIN") return []
    const orgIdNum = Number(draftOrg)
    const orgObj = orgs.find((o) => Number(o.id) === orgIdNum)
    const children = branches.filter((b) => Number(b.parentId) === orgIdNum)
    const opts = orgObj
      ? [{ value: String(orgObj.id), label: `${orgObj.name}${orgObj.code ? ` (${orgObj.code})` : ""}`, description: "Organization Level" }]
      : []
    for (const c of children) {
      opts.push({
        value: String(c.id),
        label: `${c.name}${c.code ? ` (${c.code})` : ""}`,
        description: "Branch",
      })
    }
    return opts
  }, [branches, orgs, draftOrg])

  const openModal = () => {
    if (disabled) return
    if (!value || value.entityType === "GLOBAL_ADMIN" || value.entityType === "HEAD_OFFICE") {
      setDraftOrg(allowGlobalAdmin ? "GLOBAL_ADMIN" : "")
      setDraftBranch("")
    } else {
      setDraftOrg(value.orgId ? String(value.orgId) : "")
      setDraftBranch(value.branchId ? String(value.branchId) : (value.orgId ? String(value.orgId) : ""))
    }
    setOpen(true)
  }

  const handleConfirm = () => {
    if (draftOrg === "GLOBAL_ADMIN" || !draftOrg) {
      onChange({
        entityType: globalAdminLabel.toLowerCase().includes("head office") ? "HEAD_OFFICE" : "GLOBAL_ADMIN",
        orgId: null,
        branchId: null,
      })
      setOpen(false)
      return
    }
    const orgId = Number(draftOrg)
    const brId = draftBranch ? Number(draftBranch) : orgId
    const isSame = brId === orgId
    onChange({
      entityType: isSame ? "ORGANIZATION" : "BRANCH",
      orgId,
      branchId: brId,
    })
    setOpen(false)
  }

  const badges = resolveFinTagBadges(value, branches, companyName)
  const hasSelection = badges.length > 0

  return (
    <>
      <div
        onClick={openModal}
        className={`min-h-[38px] w-full rounded-md border px-2.5 py-1.5 flex items-center gap-2 flex-wrap transition-colors ${
          disabled ? "bg-muted/60 cursor-not-allowed opacity-90" : "bg-background hover:border-primary/60 cursor-pointer"
        }`}
      >
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            hasSelection
              ? "bg-emerald-600 text-white"
              : "bg-rose-600 text-white"
          }`}
        >
          <Tag className="h-3 w-3" />
          FinTag
        </span>
        {badges.length > 0 ? (
          badges.map((tag, idx) => (
            <span
              key={`${tag}-${idx}`}
              className="inline-flex items-center rounded-full border border-sky-300 bg-sky-50 dark:bg-sky-950/50 dark:border-sky-800 px-2.5 py-0.5 text-xs font-medium text-sky-700 dark:text-sky-300"
            >
              {tag}
            </span>
          ))
        ) : (
          <span className="text-xs text-muted-foreground">Select organization / branch...</span>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Tag className="h-4 w-4 text-primary" />
              FinTag Details
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Organization <span className="text-rose-500">*</span>
              </Label>
              <SearchableSelect
                options={orgOptions}
                value={draftOrg}
                onValueChange={(val) => {
                  const str = String(val || "")
                  setDraftOrg(str)
                  if (str && str !== "GLOBAL_ADMIN") {
                    setDraftBranch(str)
                  } else {
                    setDraftBranch("")
                  }
                }}
                placeholder="Select Organization..."
                searchPlaceholder="Search organization by name or code..."
              />
            </div>
            {draftOrg && draftOrg !== "GLOBAL_ADMIN" && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">
                  Branch <span className="text-rose-500">*</span>
                </Label>
                <SearchableSelect
                  options={branchOptions}
                  value={draftBranch}
                  onValueChange={(val) => setDraftBranch(String(val || ""))}
                  placeholder="Select Branch (or Organization level)..."
                  searchPlaceholder="Search branch by name or code..."
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleConfirm} disabled={!draftOrg}>
              Apply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

interface DualDateInputProps {
  dateAd: string
  dateBs: string
  onChange: (next: { dateAd: string; dateBs: string }) => void
  compact?: boolean
  clearable?: boolean
}

export function DualDateInput({ dateAd, dateBs, onChange, compact = false, clearable = false }: DualDateInputProps) {
  const [mode, setMode] = useState<"BS" | "AD">("BS")

  const displayBs = dateBs || (dateAd ? adToBsString(dateAd) : "")
  const displayAd = dateAd || (dateBs ? bsToAdString(dateBs) : "")
  const secondaryLabel = mode === "BS" ? (displayAd ? `${displayAd} AD` : "") : (displayBs ? `${displayBs} BS` : "")

  return (
    <div className="w-full">
      <div className="flex items-center gap-1.5 w-full">
        <div className="relative flex-1 min-w-0">
          {mode === "BS" ? (
            <NepaliDatePicker
              value={displayBs}
              onChange={(bs) => onChange({ dateBs: bs, dateAd: bsToAdString(bs) })}
              placeholder="YYYY-MM-DD (BS)"
              className="h-10 w-full text-sm pr-24"
            />
          ) : (
            <div className="relative flex items-center w-full">
              <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 pointer-events-none" />
              <Input
                type="date"
                value={displayAd}
                onChange={(e) => {
                  const ad = e.target.value
                  onChange({ dateAd: ad, dateBs: adToBsString(ad) })
                }}
                className="h-10 w-full pl-8 pr-2 text-sm"
              />
            </div>
          )}
          {mode === "BS" && secondaryLabel && !compact && (
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground font-mono">
              {secondaryLabel}
            </span>
          )}
        </div>

        <div className="inline-flex shrink-0 h-10 items-center rounded-md border bg-muted p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setMode("BS")}
            className={`h-8 px-2.5 rounded-sm transition-colors ${
              mode === "BS" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            BS
          </button>
          <button
            type="button"
            onClick={() => setMode("AD")}
            className={`h-8 px-2.5 rounded-sm transition-colors ${
              mode === "AD" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            AD
          </button>
        </div>

        {clearable && (displayAd || displayBs) && (
          <button
            type="button"
            onClick={() => onChange({ dateAd: "", dateBs: "" })}
            className="shrink-0 p-1 text-muted-foreground hover:text-destructive"
            title="Clear date"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {secondaryLabel && (compact || mode === "AD") && (
        <div className="text-[10px] text-muted-foreground mt-1 font-mono leading-none">
          {secondaryLabel}
        </div>
      )}
    </div>
  )
}
