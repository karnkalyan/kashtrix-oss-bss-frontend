"use client"

import React, { useEffect, useState } from "react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { apiRequest } from "@/lib/api"
import { usePlatformCustomization } from "@/contexts/PlatformCustomizationContext"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Loader2, RefreshCw, Cpu, Database, Activity } from "lucide-react"

export default function SystemInformationPage() {
  const { isPageItemPermitted } = usePlatformCustomization()
  const showSystemHealth = isPageItemPermitted("dashboard_widgets", "system_health")
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<any>(null)

  const loadData = async () => {
    setLoading(true)
    try {
      const res = await apiRequest<any>("/dashboard/system-info")
      setData(res?.data || null)
    } catch (err) {
      console.error("Failed to load system information:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const runtime = data?.runtime || {}
  const services = data?.services || {}
  const counts = data?.counts || {}

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">System Information</h1>
            <p className="text-sm text-muted-foreground">Backend runtime, service health, and entity counts</p>
          </div>
          <Button onClick={loadData} disabled={loading} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh
          </Button>
        </div>

        {showSystemHealth && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Cpu className="h-4 w-4" /> Runtime & Hardware</CardTitle></CardHeader>
            <CardContent className="text-sm space-y-2">
              <div className="flex justify-between"><span className="text-muted-foreground">Node.js</span><span className="font-mono">{runtime.nodeVersion || "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Platform</span><span className="font-mono text-xs">{runtime.platform || "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">CPUs</span><span>{runtime.cpuCount ?? "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Process Memory (RSS)</span><span>{runtime.processRssMb ?? 0} MB</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">OS Memory Free / Total</span><span>{runtime.freeMemoryMb ?? 0} / {runtime.totalMemoryMb ?? 0} MB</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">API Uptime</span><span>{Math.floor((runtime.uptimeSeconds || 0) / 60)} min</span></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Activity className="h-4 w-4" /> Service Health</CardTitle></CardHeader>
            <CardContent className="text-sm space-y-3">
              <div className="flex items-center justify-between">
                <span>PostgreSQL Database</span>
                <Badge className="bg-emerald-600">{services.database?.status || "unknown"} ({services.database?.latencyMs ?? 0}ms)</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>FreeRADIUS API</span>
                <Badge variant="outline">{services.radius?.status || "unknown"} ({services.radius?.activeSessions ?? 0} sessions)</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>WebSocket Connections</span>
                <Badge variant="secondary">{services.websocket?.activeConnections ?? 0} active</Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Database className="h-4 w-4" /> System Counts</CardTitle></CardHeader>
            <CardContent className="text-sm space-y-2">
              <div className="flex justify-between"><span className="text-muted-foreground">Customers</span><span className="font-bold">{counts.customerCount ?? 0}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Branches</span><span className="font-bold">{counts.branchCount ?? 0}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Staff Users</span><span className="font-bold">{counts.userCount ?? 0}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">OLTs</span><span className="font-bold">{counts.oltCount ?? 0}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">NAS Devices</span><span className="font-bold">{counts.nasCount ?? 0}</span></div>
            </CardContent>
          </Card>
        </div>
        )}
      </div>
    </DashboardLayout>
  )
}
