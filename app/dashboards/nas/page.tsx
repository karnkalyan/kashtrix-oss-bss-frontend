"use client"

import React, { useEffect, useState } from "react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { apiRequest } from "@/lib/api"
import { usePlatformCustomization } from "@/contexts/PlatformCustomizationContext"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Loader2, RefreshCw, Server } from "lucide-react"

export default function NasDashboardPage() {
  const { isPageItemPermitted } = usePlatformCustomization()
  const showNasSessions = isPageItemPermitted("dashboard_widgets", "nas_sessions")
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<any>(null)

  const loadData = async () => {
    setLoading(true)
    try {
      const res = await apiRequest<any>("/dashboard/nas")
      setData(res?.data || null)
    } catch (err) {
      console.error("Failed to load NAS dashboard:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const nasList = data?.nasList || []

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">NAS Dashboard</h1>
            <p className="text-sm text-muted-foreground">BNG / NAS routers and live active RADIUS session distribution</p>
          </div>
          <Button onClick={loadData} disabled={loading} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh
          </Button>
        </div>

        {showNasSessions && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="bg-blue-600 text-white border-0"><CardContent className="p-4"><div className="text-2xl font-bold">{data?.totalNas ?? 0}</div><div className="text-xs opacity-90">Total NAS Devices</div></CardContent></Card>
          <Card className="bg-emerald-600 text-white border-0"><CardContent className="p-4"><div className="text-2xl font-bold">{data?.activeNas ?? 0}</div><div className="text-xs opacity-90">Active NAS</div></CardContent></Card>
          <Card className="bg-indigo-600 text-white border-0"><CardContent className="p-4"><div className="text-2xl font-bold">{data?.totalActiveSessions ?? 0}</div><div className="text-xs opacity-90">Total Active RADIUS Sessions</div></CardContent></Card>
        </div>
        )}

        {showNasSessions && (
        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Server className="h-4 w-4" /> NAS Devices & Sessions</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left">
                  <th className="p-3">NAS IP / Name</th>
                  <th className="p-3">Shortname</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Active Sessions</th>
                </tr>
              </thead>
              <tbody>
                {nasList.length === 0 ? (
                  <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No NAS devices configured.</td></tr>
                ) : nasList.map((n: any) => (
                  <tr key={n.id} className="border-b">
                    <td className="p-3 font-mono font-medium">
                      {n.nasname} {n.isDefault && <Badge className="ml-2" variant="secondary">Default</Badge>}
                    </td>
                    <td className="p-3">{n.shortname || "—"}</td>
                    <td className="p-3 uppercase">{n.type || "other"}</td>
                    <td className="p-3">
                      <Badge variant={n.isActive ? "default" : "secondary"}>
                        {n.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="p-3 text-right font-bold">{n.activeSessions ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
        )}
      </div>
    </DashboardLayout>
  )
}
