"use client"

import React, { useEffect, useState } from "react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CustomerStyleKpiCard } from "@/components/ui/customer-style-kit"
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
        <PageHeader
          title="NAS Dashboard"
          description="BNG / NAS routers and live active RADIUS session distribution"
          icon={Server}
          breadcrumbs={[
            { label: "Dashboards", href: "/dashboards/main" },
            { label: "NAS Dashboard" },
          ]}
          actions={[
            {
              label: "Refresh",
              onClick: loadData,
              variant: "outline",
              icon: loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />,
            },
          ]}
        />

        {showNasSessions && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <CustomerStyleKpiCard label="Total NAS Devices" value={data?.totalNas ?? 0} sublabel="Configured BNG / NAS" tone="violet" variant="server" />
          <CustomerStyleKpiCard label="Active NAS" value={data?.activeNas ?? 0} percent={data?.totalNas ? Math.round(((data.activeNas || 0) / data.totalNas) * 100) : 0} sublabel="Online in RADIUS" tone="emerald" variant="check" />
          <CustomerStyleKpiCard label="Active RADIUS Sessions" value={data?.totalActiveSessions ?? 0} sublabel="Live PPPoE / Hotspot" tone="cyan" variant="wifi" />
        </div>
        )}

        {showNasSessions && (
        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Server className="h-4 w-4" /> NAS Devices & Sessions</CardTitle></CardHeader>
          <CardContent className="max-h-96 overflow-auto">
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
