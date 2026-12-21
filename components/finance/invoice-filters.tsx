"use client"

import { useState } from "react"
import { FilterContainer } from "@/components/ui/filter-container"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Search, Filter, Download, Plus, Calendar, X, Loader2 } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"

export interface InvoiceFilterState {
  search: string
  status: string
  startDate: string
  endDate: string
  datePreset: string
}

interface InvoiceFiltersProps {
  filters?: InvoiceFilterState
  onChange?: (next: InvoiceFilterState) => void
  onDownload?: () => void
  downloading?: boolean
  onNewInvoice?: () => void
}

function toIsoDate(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function InvoiceFilters({
  filters,
  onChange,
  onDownload,
  downloading = false,
  onNewInvoice,
}: InvoiceFiltersProps) {
  const [localFilters, setLocalFilters] = useState<InvoiceFilterState>({
    search: "",
    status: "all",
    startDate: "",
    endDate: "",
    datePreset: "all",
  })
  const [showDatePanel, setShowDatePanel] = useState(false)

  const current = filters || localFilters
  const update = (patch: Partial<InvoiceFilterState>) => {
    const next = { ...current, ...patch }
    if (!filters) setLocalFilters(next)
    onChange?.(next)
  }

  const applyPreset = (preset: string) => {
    const now = new Date()
    const today = toIsoDate(now)
    if (preset === "all") {
      update({ datePreset: "all", startDate: "", endDate: "" })
      return
    }
    if (preset === "today") {
      update({ datePreset: "today", startDate: today, endDate: today })
      return
    }
    if (preset === "7d") {
      const start = new Date(now)
      start.setDate(start.getDate() - 6)
      update({ datePreset: "7d", startDate: toIsoDate(start), endDate: today })
      return
    }
    if (preset === "30d") {
      const start = new Date(now)
      start.setDate(start.getDate() - 29)
      update({ datePreset: "30d", startDate: toIsoDate(start), endDate: today })
      return
    }
    if (preset === "month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1)
      update({ datePreset: "month", startDate: toIsoDate(start), endDate: today })
      return
    }
    update({ datePreset: "custom" })
  }

  const clearAll = () => {
    update({ search: "", status: "all", startDate: "", endDate: "", datePreset: "all" })
  }

  const activeBadges: Array<{ key: string; label: string; onClear: () => void }> = []
  if (current.search.trim()) {
    activeBadges.push({
      key: "search",
      label: `Search: ${current.search.trim()}`,
      onClear: () => update({ search: "" }),
    })
  }
  if (current.status !== "all") {
    activeBadges.push({
      key: "status",
      label: `Status: ${current.status.toUpperCase()}`,
      onClear: () => update({ status: "all" }),
    })
  }
  if (current.startDate || current.endDate) {
    activeBadges.push({
      key: "date",
      label: `Date: ${current.startDate || "..."} to ${current.endDate || "..."}`,
      onClear: () => update({ startDate: "", endDate: "", datePreset: "all" }),
    })
  }

  return (
    <div className="space-y-4">
      <FilterContainer>
        <div className="flex-1 flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              value={current.search}
              onChange={(e) => update({ search: e.target.value })}
              placeholder="Search invoices, customer name, username, phone..."
              className="pl-8 bg-background border-input text-foreground placeholder:text-muted-foreground focus-visible:ring-ring"
            />
          </div>
          <Select value={current.status} onValueChange={(val) => update({ status: val })}>
            <SelectTrigger className="w-[155px] bg-background border-input text-foreground focus:ring-ring">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="bg-popover border-border text-popover-foreground">
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="credit">Credit</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="overdue">Overdue</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          <Select value={current.datePreset} onValueChange={applyPreset}>
            <SelectTrigger className="w-[165px] bg-background border-input text-foreground focus:ring-ring">
              <Calendar className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
              <SelectValue placeholder="Date Range" />
            </SelectTrigger>
            <SelectContent className="bg-popover border-border text-popover-foreground">
              <SelectItem value="all">All Dates</SelectItem>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="7d">Last 7 Days</SelectItem>
              <SelectItem value="30d">Last 30 Days</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="custom">Custom Range</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant={showDatePanel || current.datePreset === "custom" ? "default" : "outline"}
            size="icon"
            className="h-9 w-9 border-input"
            title="Toggle Custom Date Filter"
            onClick={() => setShowDatePanel((prev) => !prev)}
          >
            <Filter className="h-4 w-4" />
            <span className="sr-only">Filter</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9 border-input bg-background hover:bg-muted text-foreground"
            title="Download Filtered Invoices CSV"
            onClick={onDownload}
            disabled={downloading}
          >
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span className="sr-only">Download</span>
          </Button>
          {onNewInvoice && (
            <Button type="button" onClick={onNewInvoice} className="bg-primary hover:bg-primary/90 text-primary-foreground">
              <Plus className="mr-2 h-4 w-4" />
              New Invoice
            </Button>
          )}
        </div>
      </FilterContainer>

      {(showDatePanel || current.datePreset === "custom") && (
        <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">From Date</label>
            <Input
              type="date"
              value={current.startDate}
              onChange={(e) => update({ startDate: e.target.value, datePreset: "custom" })}
              className="w-[165px] h-9"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">To Date</label>
            <Input
              type="date"
              value={current.endDate}
              onChange={(e) => update({ endDate: e.target.value, datePreset: "custom" })}
              className="w-[165px] h-9"
            />
          </div>
          {(current.startDate || current.endDate) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => update({ startDate: "", endDate: "", datePreset: "all" })}
            >
              Reset Dates
            </Button>
          )}
        </div>
      )}

      {activeBadges.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {activeBadges.map((badge) => (
            <Badge
              key={badge.key}
              variant="outline"
              className="flex items-center gap-1 border-border text-foreground bg-muted/50 px-3 py-1"
            >
              {badge.label}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-4 w-4 p-0 ml-1 hover:bg-transparent hover:text-foreground"
                onClick={badge.onClear}
              >
                <X className="h-3 w-3" />
                <span className="sr-only">Remove {badge.label} filter</span>
              </Button>
            </Badge>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-xs h-7 text-muted-foreground hover:text-foreground hover:bg-transparent"
            onClick={clearAll}
          >
            Clear all
          </Button>
        </div>
      )}
    </div>
  )
}
