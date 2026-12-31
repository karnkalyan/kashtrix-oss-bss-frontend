"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CustomerStyleKpiCard } from "@/components/ui/customer-style-kit"
import { apiRequest } from "@/lib/api"
import { usePlatformCustomization } from "@/contexts/PlatformCustomizationContext"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Loader2, RefreshCw } from "lucide-react"
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from "recharts"

const COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#e11d48", "#7c3aed", "#0891b2", "#64748b", "#ea580c"]

export default function CustomerDashboardPage() {
  const { isPageItemPermitted } = usePlatformCustomization()
  const showCustKpis = isPageItemPermitted("dashboard_widgets", "customer_kpis")
  const showPlanDist = isPageItemPermitted("dashboard_widgets", "customer_plan_distribution")
  const showBranchBreakdown = isPageItemPermitted("dashboard_widgets", "customer_branch_breakdown")
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<any>(null)

  const loadData = async () => {
    setLoading(true)
    try {
      const res = await apiRequest<any>("/dashboard/customers")
      if (res?.data) {
        setData(res.data)
      }
    } catch (err) {
      console.error("Failed to load customer dashboard:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const kpis = data?.kpis || {}
  const plans = data?.planDistribution || []
  const branches = data?.branchBreakdown || []

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Customer Dashboard"
          description="Package distribution and branch-wise customer breakdown"
          breadcrumbs={[
            { label: "Dashboards", href: "/dashboards/main" },
            { label: "Customer Dashboard" },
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

        {showCustKpis && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          <CustomerStyleKpiCard label="Total Customers" value={Number(kpis.total ?? 0).toLocaleString()} tone="violet" variant="users" onClick={() => { window.location.href = "/customers/all" }} />
          <CustomerStyleKpiCard label="Active" value={Number(kpis.active ?? 0).toLocaleString()} percent={kpis.total ? Math.round((Number(kpis.active || 0) / Number(kpis.total)) * 100) : 0} tone="emerald" variant="check" onClick={() => { window.location.href = "/customers/all?status=active" }} />
          <CustomerStyleKpiCard label="Trial" value={Number(kpis.trial ?? 0).toLocaleString()} tone="cyan" variant="shield" onClick={() => { window.location.href = "/customers/all?status=trial" }} />
          <CustomerStyleKpiCard label="Expired" value={Number(kpis.expired ?? 0).toLocaleString()} percent={kpis.total ? Math.round((Number(kpis.expired || 0) / Number(kpis.total)) * 100) : 0} tone="rose" variant="alert" onClick={() => { window.location.href = "/customers/all?expiryFilter=expired" }} />
          <CustomerStyleKpiCard label="Online (CMS)" value={Number(kpis.matchedCustomerOnline ?? kpis.online ?? 0).toLocaleString()} tone="emerald" variant="wifi" onClick={() => { window.location.href = "/customers/all?onlineStatus=online" }} />
          <CustomerStyleKpiCard label="RADIUS Sessions" value={Number(kpis.activeConnections ?? kpis.onlineSessions ?? 0).toLocaleString()} tone="indigo" variant="activity" onClick={() => { window.location.href = "/radius/sessions" }} />
          <CustomerStyleKpiCard label="Offline" value={Number(kpis.offline ?? 0).toLocaleString()} tone="amber" variant="alert" onClick={() => { window.location.href = "/customers/all?onlineStatus=offline" }} />
        </div>
        )}

        {showPlanDist && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle className="text-base">Customer Package Distribution</CardTitle></CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={plans.slice(0, 8)} dataKey="total" nameKey="planName" innerRadius={55} outerRadius={90} paddingAngle={2}>
                    {plans.slice(0, 8).map((_: any, i: number) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Package Summary</CardTitle></CardHeader>
            <CardContent className="max-h-72 overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/50 text-left">
                    <th className="p-2">Package / Plan</th>
                    <th className="p-2 text-right">Active</th>
                    <th className="p-2 text-right">Trial</th>
                    <th className="p-2 text-right">Expired</th>
                    <th className="p-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {plans.map((p: any) => (
                    <tr key={p.planName} className="border-b">
                      <td className="p-2 font-medium">{p.planName}</td>
                      <td className="p-2 text-right text-emerald-600">{p.active}</td>
                      <td className="p-2 text-right text-sky-600">{p.trial}</td>
                      <td className="p-2 text-right text-rose-600">{p.expired}</td>
                      <td className="p-2 text-right font-bold">{p.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
        )}

        {showBranchBreakdown && (
        <div className="max-h-[420px] overflow-y-auto pr-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {branches.map((b: any) => (
            <Card key={b.branchId}>
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-semibold">{b.branchName}</CardTitle>
                <Badge variant="outline">{b.total} total</Badge>
              </CardHeader>
              <CardContent className="text-xs space-y-2">
                <div className="flex justify-between text-muted-foreground">
                  <span>Active: <strong className="text-emerald-600">{b.active}</strong></span>
                  <span>Trial: <strong className="text-sky-600">{b.trial}</strong></span>
                  <span>Expired: <strong className="text-rose-600">{b.expired}</strong></span>
                </div>
                {b.topPlans?.length > 0 && (
                  <div className="border-t pt-2 space-y-1">
                    {b.topPlans.map((tp: any) => (
                      <div key={tp.name} className="flex justify-between">
                        <span className="truncate max-w-[180px]">{tp.name}</span>
                        <span className="font-mono">{tp.count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
        )}
      </div>
    </DashboardLayout>
  )
}
