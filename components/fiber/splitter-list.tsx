// components/fiber/splitter-list.tsx
"use client"

import { useState, useMemo } from "react"
import { Search, MapPin, Link2, GitBranch, ChevronLeft, ChevronRight, Eye, Pencil, Trash2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Splitter } from "@/types"

interface SplitterListProps {
  splitters: Splitter[]
  loading: boolean
  onView?: (splitter: any) => void
  onEdit: (splitter: Splitter) => void
  onDelete: (id: string) => void
  onRefresh: () => void
}

function formatLocation(loc: any): string {
  if (!loc) return "—"
  if (typeof loc === "string") return loc
  if (typeof loc === "object") {
    const site = loc.site || loc.description || ""
    const coords =
      loc.latitude != null && loc.longitude != null
        ? `${Number(loc.latitude).toFixed(4)}, ${Number(loc.longitude).toFixed(4)}`
        : ""
    return site || coords || "—"
  }
  return "—"
}

export function SplitterList({ splitters, loading, onView, onEdit, onDelete }: SplitterListProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [tierFilter, setTierFilter] = useState<"all" | "master" | "slave">("all")
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 15

  const safeSplitters = Array.isArray(splitters) ? (splitters as any[]) : []
  const filteredSplitters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return safeSplitters.filter((splitter: any) => {
      if (tierFilter === "master" && !splitter.isMaster) return false
      if (tierFilter === "slave" && splitter.isMaster) return false
      if (!q) return true
      const locText = formatLocation(splitter.location).toLowerCase()
      return (
        String(splitter.name || "").toLowerCase().includes(q) ||
        String(splitter.splitterId || "").toLowerCase().includes(q) ||
        locText.includes(q) ||
        String(splitter.splitRatio || splitter.type || "").toLowerCase().includes(q) ||
        String(splitter.connectedOltName || splitter.olt?.name || splitter.connectedServiceBoard?.oltName || "").toLowerCase().includes(q) ||
        String(splitter.masterSplitterId || "").toLowerCase().includes(q)
      )
    })
  }, [safeSplitters, searchQuery, tierFilter])

  const totalPages = Math.max(1, Math.ceil(filteredSplitters.length / itemsPerPage))
  const safePage = Math.min(currentPage, totalPages)
  const startIndex = (safePage - 1) * itemsPerPage
  const paginatedSplitters = filteredSplitters.slice(startIndex, startIndex + itemsPerPage)

  const getStatusBadge = (rawStatus?: string) => {
    const s = String(rawStatus || "active").toLowerCase()
    if (s === "active") return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
    if (s === "damaged" || s === "faulty") return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400"
    return "border-slate-400/30 bg-slate-500/10 text-slate-600 dark:text-slate-300"
  }

  return (
    <div className="space-y-4">
      <Card className="rounded-2xl border-slate-200/80 dark:border-slate-800 shadow-sm">
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
            <Input
              placeholder="Search splitters by ID, name, site, ratio, master ID, or OLT..."
              className="pl-9 h-9 text-sm"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setCurrentPage(1)
              }}
              disabled={loading}
            />
          </div>
          <div className="flex items-center gap-1.5">
            {(["all", "master", "slave"] as const).map((tier) => (
              <Button
                key={tier}
                size="sm"
                variant={tierFilter === tier ? "default" : "outline"}
                className="h-9 text-xs capitalize"
                onClick={() => {
                  setTierFilter(tier)
                  setCurrentPage(1)
                }}
              >
                {tier === "all" ? "All Tiers" : tier === "master" ? "Master (MDB)" : "Slave (FDB)"}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {loading && safeSplitters.length === 0 ? (
        <Card className="p-8 rounded-2xl text-center text-xs text-muted-foreground">
          Loading optical splitters...
        </Card>
      ) : (
        <Card className="rounded-2xl border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Splitter</TableHead>
                  <TableHead>Tier &amp; Ratio</TableHead>
                  <TableHead>Location / Site</TableHead>
                  <TableHead>Upstream / OLT</TableHead>
                  <TableHead>Port Capacity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedSplitters.map((splitter: any) => {
                  const used = Number(splitter.usedPorts ?? splitter.usedCapacity ?? 0)
                  const total = Number(splitter.portCount ?? splitter.totalCapacity ?? 0)
                  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0
                  const ratio = splitter.splitRatio || splitter.type || "—"
                  const upstreamLabel =
                    splitter.connectedOltName ||
                    splitter.olt?.name ||
                    splitter.connectedServiceBoard?.oltName ||
                    (splitter.masterSplitterId ? `Master: ${splitter.masterSplitterId}` : "—")
                  const coreColor = splitter.upstreamFiber?.coreColor

                  return (
                    <TableRow
                      key={splitter.id}
                      className="cursor-pointer hover:bg-muted/40"
                      onClick={() => onView?.(splitter)}
                    >
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2.5">
                          <div className={`rounded-lg p-1.5 ${splitter.isMaster ? "bg-purple-500/10 text-purple-600" : "bg-cyan-500/10 text-cyan-600"}`}>
                            <GitBranch className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="font-semibold text-sm">{splitter.name || splitter.splitterId}</div>
                            {splitter.splitterId && (
                              <div className="font-mono text-[11px] text-muted-foreground">{splitter.splitterId}</div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className={splitter.isMaster ? "border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-300 text-[10px]" : "border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 text-[10px]"}>
                            {splitter.isMaster ? "MDB" : "FDB"}
                          </Badge>
                          <Badge variant="secondary" className="font-mono text-[10px]">
                            {ratio}
                          </Badge>
                          {splitter.splitterType && (
                            <span className="text-[10px] text-muted-foreground">{splitter.splitterType}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-xs">
                          <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          <span className="truncate max-w-[200px]">{formatLocation(splitter.location)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-xs">
                          <Link2 className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                          <span className="truncate max-w-[180px]">{upstreamLabel}</span>
                        </div>
                        {coreColor && (
                          <div className="text-[10px] text-muted-foreground mt-0.5">Core: {coreColor}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1 min-w-[110px]">
                          <div className="flex justify-between text-xs font-mono">
                            <span>{used}/{total}</span>
                            <span className="text-muted-foreground">{pct}%</span>
                          </div>
                          <div className="w-full bg-muted rounded-full h-1.5">
                            <div
                              className={`h-1.5 rounded-full ${
                                pct > 85 ? "bg-rose-500" : pct > 60 ? "bg-amber-500" : "bg-emerald-500"
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`capitalize text-[11px] ${getStatusBadge(splitter.status)}`}>
                          {splitter.status || "active"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          {onView && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => onView(splitter)}
                              className="h-8 w-8"
                              title="Inspect Details"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onEdit(splitter)}
                            className="h-8 w-8"
                            title="Edit Splitter"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onDelete(splitter.id)}
                            className="h-8 w-8 text-destructive hover:text-destructive/90"
                            title="Delete Splitter"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
                {filteredSplitters.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-10 text-xs text-muted-foreground">
                      {searchQuery ? "No splitters found matching your search." : "No splitters found. Add your first splitter."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t px-5 py-3">
              <div className="text-xs text-muted-foreground">
                Showing {startIndex + 1} to {Math.min(startIndex + itemsPerPage, filteredSplitters.length)} of {filteredSplitters.length} splitters
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  disabled={safePage === 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-xs font-medium">
                  Page {safePage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                  disabled={safePage === totalPages}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
