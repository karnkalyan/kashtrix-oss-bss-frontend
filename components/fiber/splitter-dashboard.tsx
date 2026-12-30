// components/fiber/splitter-dashboard.tsx
"use client"

import { useState, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageHeader } from "@/components/ui/page-header"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { Plus, RefreshCw, Download, GitBranch, Waypoints, Network, CircleGauge, Layers } from "lucide-react"
import { SplitterList } from "@/components/fiber/splitter-list"
import { SplitterForm } from "@/components/fiber/splitter-form"
import { SplitterDetailsModern } from "@/components/fiber/splitter-details-modern"
import { toast } from "react-hot-toast"
import { splitterApi, oltApi } from "@/lib/olt-splitter.api"
import { useConfirmToast } from "@/hooks/use-confirm-toast"
import type { Splitter } from "@/types"

export function SplitterDashboard() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState("splitters")
  const [splitters, setSplitters] = useState<Splitter[]>([])
  const [olts, setOlts] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [selectedSplitter, setSelectedSplitter] = useState<Splitter | null>(null)
  const [detailsSplitter, setDetailsSplitter] = useState<any | null>(null)
  const { confirm, ConfirmDialog } = useConfirmToast()

  const fetchSplitters = async () => {
    try {
      setLoading(true)
      const [splitterRes, oltRes] = await Promise.allSettled([
        splitterApi.getAll(),
        oltApi.getAll(),
      ])
      setSplitters(splitterRes.status === "fulfilled" && Array.isArray(splitterRes.value) ? splitterRes.value : [])
      if (oltRes.status === "fulfilled") {
        const raw = oltRes.value as any
        setOlts(Array.isArray(raw) ? raw : Array.isArray(raw?.olts) ? raw.olts : Array.isArray(raw?.data) ? raw.data : [])
      }
    } catch (error) {
      console.error("Failed to fetch splitters:", error)
      setSplitters([])
      toast.error("Failed to load splitters")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchSplitters()
  }, [])

  const stats = useMemo(() => {
    const list = Array.isArray(splitters) ? (splitters as any[]) : []
    const total = list.length
    const master = list.filter((s) => Boolean(s.isMaster)).length
    const slave = total - master
    const totalPorts = list.reduce((acc, s) => acc + Number(s.portCount ?? s.totalCapacity ?? 0), 0)
    const usedPorts = list.reduce((acc, s) => acc + Number(s.usedPorts ?? s.usedCapacity ?? 0), 0)
    const utilPct = totalPorts > 0 ? Math.round((usedPorts / totalPorts) * 1000) / 10 : 0
    const byRatio = new Map<string, number>()
    for (const s of list) {
      const r = String(s.splitRatio || s.type || "Unknown")
      byRatio.set(r, (byRatio.get(r) || 0) + 1)
    }
    return {
      total,
      master,
      slave,
      totalPorts,
      usedPorts,
      freePorts: Math.max(0, totalPorts - usedPorts),
      utilPct,
      ratioEntries: Array.from(byRatio.entries()).sort((a, b) => b[1] - a[1]),
    }
  }, [splitters])

  const handleRefresh = () => {
    void fetchSplitters()
    toast.success("Splitter inventory refreshed")
  }

  const handleAddSplitter = () => {
    setSelectedSplitter(null)
    setShowForm(true)
  }

  const handleEditSplitter = (splitter: Splitter) => {
    setDetailsSplitter(null)
    setSelectedSplitter(splitter)
    setShowForm(true)
  }

  const handleDeleteSplitter = async (id: string) => {
    const isConfirmed = await confirm({
      title: "Delete Splitter",
      message: "Are you sure you want to delete this splitter? This action cannot be undone.",
      type: "danger",
      confirmText: "Delete",
      cancelText: "Cancel",
    })

    if (!isConfirmed) return

    try {
      await splitterApi.delete(id)
      toast.success("Splitter deleted successfully")
      void fetchSplitters()
    } catch (error: any) {
      console.error("Delete error:", error)
      toast.error(error.message || "Failed to delete splitter")
    }
  }

  const handleFormSubmit = async (data: any) => {
    try {
      if (selectedSplitter) {
        await splitterApi.update(selectedSplitter.id, data)
        toast.success("Splitter updated successfully")
      } else {
        await splitterApi.create(data)
        toast.success("Splitter created successfully")
      }
      setShowForm(false)
      void fetchSplitters()
    } catch (error: any) {
      console.error("Save error:", error)
      toast.error(error.message || "Failed to save splitter")
    }
  }

  const handleExportCsv = () => {
    const list = Array.isArray(splitters) ? (splitters as any[]) : []
    const headers = ["Splitter ID", "Name", "Tier", "Ratio", "Type", "Used Ports", "Total Ports", "Status", "Site", "Latitude", "Longitude"]
    const rows = list.map((s) => [
      s.splitterId || "",
      s.name || "",
      s.isMaster ? "Master (MDB)" : "Slave (FDB)",
      s.splitRatio || s.type || "",
      s.splitterType || "",
      String(s.usedPorts ?? s.usedCapacity ?? 0),
      String(s.portCount ?? s.totalCapacity ?? 0),
      s.status || "",
      typeof s.location === "object" ? s.location?.site || "" : String(s.location || ""),
      typeof s.location === "object" ? String(s.location?.latitude ?? "") : "",
      typeof s.location === "object" ? String(s.location?.longitude ?? "") : "",
    ])
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `optical-splitters-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog />

      {showForm ? (
        <SplitterForm
          splitter={selectedSplitter}
          onSubmit={handleFormSubmit}
          onCancel={() => setShowForm(false)}
        />
      ) : (
        <>
          <PageHeader
            title="Optical Splitter Management"
            description="Monitor and manage Master (MDB) and Slave (FDB) optical distribution splitters, port capacity, and GIS coordinates"
            icon={GitBranch}
            actions={
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={handleRefresh} disabled={loading}>
                  <RefreshCw size={15} className={`mr-1.5 ${loading ? "animate-spin" : ""}`} />
                  Refresh
                </Button>
                <Button variant="outline" size="sm" onClick={handleExportCsv}>
                  <Download size={15} className="mr-1.5" />
                  Export CSV
                </Button>
                <Button size="sm" onClick={handleAddSplitter}>
                  <Plus size={15} className="mr-1.5" />
                  Add Splitter
                </Button>
              </div>
            }
          />

          {/* KPI Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4 rounded-2xl border-slate-200/80 dark:border-slate-800 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="rounded-xl p-2.5 bg-violet-500/10 text-violet-600 dark:text-violet-400">
                  <GitBranch className="size-5" />
                </div>
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">Total Splitters</div>
                  <div className="text-2xl font-extrabold tracking-tight mt-0.5">{stats.total}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">Active optical enclosures</div>
                </div>
              </div>
            </Card>

            <Card className="p-4 rounded-2xl border-slate-200/80 dark:border-slate-800 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="rounded-xl p-2.5 bg-purple-500/10 text-purple-600 dark:text-purple-400">
                  <Waypoints className="size-5" />
                </div>
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">Master (MDB)</div>
                  <div className="text-2xl font-extrabold tracking-tight mt-0.5">{stats.master}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">Primary distribution boxes</div>
                </div>
              </div>
            </Card>

            <Card className="p-4 rounded-2xl border-slate-200/80 dark:border-slate-800 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="rounded-xl p-2.5 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                  <Layers className="size-5" />
                </div>
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">Slave (FDB)</div>
                  <div className="text-2xl font-extrabold tracking-tight mt-0.5">{stats.slave}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">Secondary drop enclosures</div>
                </div>
              </div>
            </Card>

            <Card className="p-4 rounded-2xl border-slate-200/80 dark:border-slate-800 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="rounded-xl p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <CircleGauge className="size-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">Port Capacity</div>
                  <div className="text-2xl font-extrabold tracking-tight mt-0.5">{stats.utilPct}%</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {stats.usedPorts.toLocaleString()} used · {stats.freePorts.toLocaleString()} free
                  </div>
                </div>
              </div>
            </Card>
          </div>

          <Tabs defaultValue="splitters" value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid grid-cols-2 w-full max-w-md">
              <TabsTrigger value="splitters">Splitters ({stats.total})</TabsTrigger>
              <TabsTrigger value="statistics">Capacity Analytics</TabsTrigger>
            </TabsList>

            <TabsContent value="splitters" className="mt-5">
              <SplitterList
                splitters={splitters}
                loading={loading}
                onView={(s) => setDetailsSplitter(s)}
                onEdit={handleEditSplitter}
                onDelete={handleDeleteSplitter}
                onRefresh={() => void fetchSplitters()}
              />
            </TabsContent>

            <TabsContent value="statistics" className="mt-5">
              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="p-5 rounded-2xl">
                  <div className="flex items-center gap-2 text-sm font-bold mb-4">
                    <Network className="size-4 text-violet-600" />
                    Split Ratio Breakdown
                  </div>
                  <div className="space-y-3">
                    {stats.ratioEntries.map(([ratio, count]) => {
                      const pct = stats.total ? Math.round((count / stats.total) * 100) : 0
                      return (
                        <div key={ratio}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="font-semibold">{ratio}</span>
                            <span className="font-mono text-muted-foreground">{count} splitters ({pct}%)</span>
                          </div>
                          <Progress value={pct} className="h-2" />
                        </div>
                      )
                    })}
                    {stats.ratioEntries.length === 0 && (
                      <div className="text-xs text-muted-foreground py-6 text-center">No splitter statistics available yet.</div>
                    )}
                  </div>
                </Card>

                <Card className="p-5 rounded-2xl">
                  <div className="flex items-center gap-2 text-sm font-bold mb-4">
                    <CircleGauge className="size-4 text-emerald-600" />
                    Highest Port Utilization
                  </div>
                  <div className="space-y-3">
                    {[...(splitters as any[])]
                      .sort((a, b) => {
                        const ua = Number(a.portCount) ? Number(a.usedPorts || 0) / Number(a.portCount) : 0
                        const ub = Number(b.portCount) ? Number(b.usedPorts || 0) / Number(b.portCount) : 0
                        return ub - ua
                      })
                      .slice(0, 8)
                      .map((s) => {
                        const cap = Number(s.portCount ?? s.totalCapacity ?? 0)
                        const used = Number(s.usedPorts ?? s.usedCapacity ?? 0)
                        const pct = cap > 0 ? Math.round((used / cap) * 100) : 0
                        return (
                          <div key={s.id} className="cursor-pointer hover:bg-muted/40 rounded-lg p-1.5 -mx-1.5" onClick={() => setDetailsSplitter(s)}>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="font-semibold truncate">{s.name || s.splitterId}</span>
                              <span className="font-mono text-muted-foreground shrink-0 ml-2">{used}/{cap} ({pct}%)</span>
                            </div>
                            <Progress value={pct} className="h-1.5" />
                          </div>
                        )
                      })}
                  </div>
                </Card>
              </div>
            </TabsContent>
          </Tabs>

          <Dialog open={Boolean(detailsSplitter)} onOpenChange={(open) => !open && setDetailsSplitter(null)}>
            <DialogContent className="max-w-4xl p-0 overflow-hidden max-h-[90vh] overflow-y-auto">
              {detailsSplitter && (
                <SplitterDetailsModern
                  splitter={detailsSplitter}
                  splitters={splitters as any[]}
                  olts={olts}
                  onEdit={() => handleEditSplitter(detailsSplitter)}
                  onMap={() => {
                    setDetailsSplitter(null)
                    router.push("/fiber/map")
                  }}
                  onCopy={() => {
                    if (typeof navigator !== "undefined" && navigator.clipboard) {
                      void navigator.clipboard.writeText(detailsSplitter.splitterId || detailsSplitter.name || "")
                      toast.success("Splitter ID copied")
                    }
                  }}
                  onClose={() => setDetailsSplitter(null)}
                />
              )}
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  )
}
