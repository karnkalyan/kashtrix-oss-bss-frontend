"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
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
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Customer Dashboard</h1>
            <p className="text-sm text-muted-foreground">Package distribution and branch-wise customer breakdown</p>
          </div>
          <Button onClick={loadData} disabled={loading} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh
          </Button>
        </div>

        {showCustKpis && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
          <Link href="/customers/all" className="block"><Card className="bg-blue-600 text-white border-0 h-full hover:brightness-105 transition cursor-pointer"><CardContent className="p-4"><div className="text-2xl font-bold">{Number(kpis.total ?? 0).toLocaleString()}</div><div className="text-xs opacity-90">Total Customers</div></CardContent></Card></Link>
          <Link href="/customers/all?status=active" className="block"><Card className="bg-emerald-600 text-white border-0 h-full hover:brightness-105 transition cursor-pointer"><CardContent className="p-4"><div className="text-2xl font-bold">{Number(kpis.active ?? 0).toLocaleString()}</div><div className="text-xs opacity-90">Active</div></CardContent></Card></Link>
          <Link href="/customers/all?status=trial" className="block"><Card className="bg-sky-600 text-white border-0 h-full hover:brightness-105 transition cursor-pointer"><CardContent className="p-4"><div className="text-2xl font-bold">{Number(kpis.trial ?? 0).toLocaleString()}</div><div className="text-xs opacity-90">Trial</div></CardContent></Card></Link>
          <Link href="/customers/all?expiryFilter=expired" className="block"><Card className="bg-rose-600 text-white border-0 h-full hover:brightness-105 transition cursor-pointer"><CardContent className="p-4"><div className="text-2xl font-bold">{Number(kpis.expired ?? 0).toLocaleString()}</div><div className="text-xs opacity-90">Expired</div></CardContent></Card></Link>
          <Link href="/customers/all?onlineStatus=online" className="block"><Card className="bg-teal-600 text-white border-0 h-full hover:brightness-105 transition cursor-pointer"><CardContent className="p-4"><div className="text-2xl font-bold">{Number(kpis.matchedCustomerOnline ?? kpis.online ?? 0).toLocaleString()}</div><div className="text-xs opacity-90">Online (Active CMS Customers)</div></CardContent></Card></Link>
          <Card className="bg-cyan-600 text-white border-0"><CardContent className="p-4"><div className="text-2xl font-bold">{Number(kpis.activeConnections ?? kpis.onlineSessions ?? 0).toLocaleString()}</div><div className="text-xs opacity-90">Online (RADIUS Sessions)</div></CardContent></Card>
          <Link href="/customers/all?onlineStatus=offline" className="block"><Card className="bg-slate-600 text-white border-0 h-full hover:brightness-105 transition cursor-pointer"><CardContent className="p-4"><div className="text-2xl font-bold">{Number(kpis.offline ?? 0).toLocaleString()}</div><div className="text-xs opacity-90">Offline</div></CardContent></Card></Link>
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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
