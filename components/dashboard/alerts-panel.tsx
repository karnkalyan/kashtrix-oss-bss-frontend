"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { StatusBadge } from "@/components/ui/status-badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AlertTriangle, AlertCircle, Clock, Bell, ExternalLink, RefreshCw } from "lucide-react"
import { apiRequest } from "@/lib/api"

const PAGE_SIZE = 4

export function AlertsPanel() {
  const [activeTab, setActiveTab] = useState("active")
  const [alerts, setAlerts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)

  const fetchAlerts = async () => {
    try {
      setLoading(true)
      const response = await apiRequest("/dashboard/alerts", { suppressToast: true })
      const rows = response?.data || response
      setAlerts(Array.isArray(rows) ? rows : [])
    } catch (error) {
      console.error("Failed to fetch system alerts:", error)
      setAlerts([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAlerts()
    const interval = setInterval(fetchAlerts, 60000)
    return () => clearInterval(interval)
  }, [])

  const filteredAlerts = alerts.filter((alert) => {
    if (activeTab === "all") return true
    return alert.status === activeTab
  })

  const totalPages = Math.max(1, Math.ceil(filteredAlerts.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageAlerts = filteredAlerts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "critical":
        return <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
      case "warning":
        return <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
      default:
        return <Bell className="h-4 w-4 text-violet-500 shrink-0" />
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 text-[10.5px] font-semibold text-rose-600 dark:text-rose-400">
          {filteredAlerts.length} {activeTab === "all" ? "Total" : activeTab}
        </span>
        <div className="flex items-center gap-1.5">
          <Link
            href="/noc/dashboard"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-600 hover:underline dark:text-violet-400"
          >
            NOC View <ExternalLink className="h-3 w-3" />
          </Link>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={fetchAlerts} disabled={loading} title="Refresh alerts">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v)
          setPage(1)
        }}
      >
        <TabsList className="h-8 w-full grid grid-cols-4 p-0.5 mb-2.5">
          <TabsTrigger value="active" className="h-7 text-[11px] px-1">Active</TabsTrigger>
          <TabsTrigger value="acknowledged" className="h-7 text-[11px] px-1">Ack</TabsTrigger>
          <TabsTrigger value="resolved" className="h-7 text-[11px] px-1">Resolved</TabsTrigger>
          <TabsTrigger value="all" className="h-7 text-[11px] px-1">All</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-0">
          <div className="h-[228px] overflow-y-auto space-y-2 pr-1">
            {pageAlerts.map((alert) => (
              <div
                key={alert.id}
                className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-muted/20 px-3 py-2 transition-colors hover:bg-muted/45 dark:border-slate-800"
              >
                <div className="mt-0.5">{getSeverityIcon(alert.severity)}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="truncate text-xs font-semibold text-foreground">{alert.title}</h4>
                    <StatusBadge
                      status={alert.status as any}
                      className="shrink-0 text-[9.5px] px-1.5 py-0"
                    />
                  </div>
                  <p className="truncate text-[11px] text-muted-foreground mt-0.5">{alert.description}</p>
                  <div className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Clock className="h-2.5 w-2.5" />
                    {alert.timestamp ? new Date(alert.timestamp).toLocaleString() : "—"}
                  </div>
                </div>
              </div>
            ))}
            {!loading && filteredAlerts.length === 0 && (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                No {activeTab === "all" ? "" : activeTab} alerts.
              </div>
            )}
          </div>

          {filteredAlerts.length > PAGE_SIZE && (
            <div className="mt-2.5 flex items-center justify-between border-t pt-2 text-[11px] text-muted-foreground">
              <span>
                {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredAlerts.length)} of {filteredAlerts.length}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 px-2 text-[10.5px]"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <span className="px-1 font-mono text-[10px]">{safePage}/{totalPages}</span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 px-2 text-[10.5px]"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
