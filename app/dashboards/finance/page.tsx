"use client"

import React, { useEffect, useState, useCallback } from "react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { apiRequest } from "@/lib/api"
import { usePlatformCustomization } from "@/contexts/PlatformCustomizationContext"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Loader2, RefreshCw } from "lucide-react"

export default function FinanceDashboardPage() {
  const { isPageItemPermitted } = usePlatformCustomization()
  const showKpis = isPageItemPermitted("dashboard_widgets", "finance_kpis")
  const showOrgCollection = isPageItemPermitted("dashboard_widgets", "finance_org_collection")
  const showPaymentMethods = isPageItemPermitted("dashboard_widgets", "finance_payment_methods")
  const todayStr = new Date().toISOString().slice(0, 10)
  const [fromDate, setFromDate] = useState(todayStr)
  const [toDate, setToDate] = useState(todayStr)
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<any>(null)

  const fetchData = useCallback(async (from = fromDate, to = toDate) => {
    setLoading(true)
    try {
      const res = await apiRequest<any>(`/dashboard/finance?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
      setData(res?.data || null)
    } catch (err) {
      console.error("Failed to load finance dashboard:", err)
    } finally {
      setLoading(false)
    }
  }, [fromDate, toDate])

  useEffect(() => {
    fetchData()
  }, [])

  const kpis = data?.kpis || {}
  const orgCollection = data?.orgCollection || []
  const byMethod = data?.byPaymentMethod || []
  const dailyCollection = data?.dailyCollection || []

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Finance Dashboard</h1>
            <p className="text-sm text-muted-foreground">Organization collection, payment methods, and outstanding balance</p>
          </div>
          <div className="flex items-center gap-2">
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-40" />
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-40" />
            <Button onClick={() => fetchData(fromDate, toDate)} disabled={loading} className="gap-2">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Go
            </Button>
          </div>
        </div>

        {showKpis && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <Card className="bg-emerald-600 text-white border-0"><CardContent className="p-4"><div className="text-xl font-bold">NPR {Number(kpis.totalAmount || 0).toLocaleString()}</div><div className="text-xs opacity-90">Total Collected</div></CardContent></Card>
          <Card className="bg-rose-600 text-white border-0"><CardContent className="p-4"><div className="text-xl font-bold">NPR {Number(kpis.remainingBalance || 0).toLocaleString()}</div><div className="text-xs opacity-90">Remaining Unpaid Balance</div></CardContent></Card>
          <Card className="bg-blue-600 text-white border-0"><CardContent className="p-4"><div className="text-xl font-bold">NPR {Number(kpis.cashAmount || 0).toLocaleString()}</div><div className="text-xs opacity-90">Cash</div></CardContent></Card>
          <Card className="bg-amber-500 text-white border-0"><CardContent className="p-4"><div className="text-xl font-bold">NPR {Number(kpis.onlineAmount || 0).toLocaleString()}</div><div className="text-xs opacity-90">Online</div></CardContent></Card>
          <Card className="bg-cyan-600 text-white border-0"><CardContent className="p-4"><div className="text-xl font-bold">NPR {Number(kpis.otherAmount || 0).toLocaleString()}</div><div className="text-xs opacity-90">Other / Bank</div></CardContent></Card>
        </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {showOrgCollection && (
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle className="text-base">Org / Branch Collection</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/50 text-left">
                    <th className="p-2.5">Organization</th>
                    <th className="p-2.5 text-right">Branches</th>
                    <th className="p-2.5 text-right">Cash</th>
                    <th className="p-2.5 text-right">Online</th>
                    <th className="p-2.5 text-right">Remaining Balance</th>
                    <th className="p-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {orgCollection.map((row: any) => (
                    <tr key={row.organizationId} className="border-b hover:bg-muted/30">
                      <td className="p-2.5 font-medium">{row.organizationName}</td>
                      <td className="p-2.5 text-right">{row.branchCount}</td>
                      <td className="p-2.5 text-right">NPR {Number(row.cash || 0).toLocaleString()}</td>
                      <td className="p-2.5 text-right">NPR {Number(row.online || 0).toLocaleString()}</td>
                      <td className="p-2.5 text-right text-rose-600">NPR {Number(row.remainingBalance || 0).toLocaleString()}</td>
                      <td className="p-2.5 text-right font-bold">NPR {Number(row.total || 0).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
          )}

          <div className="space-y-6">
            {showPaymentMethods && (
            <Card>
              <CardHeader><CardTitle className="text-base">Income by Payment Method</CardTitle></CardHeader>
              <CardContent>
                {byMethod.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No payment records found.</p>
                ) : (
                  <div className="space-y-2">
                    {byMethod.map((m: any) => (
                      <div key={m.method} className="flex items-center justify-between p-2.5 rounded border text-sm">
                        <span>{m.method} ({m.count})</span>
                        <span className="font-bold">NPR {Number(m.amount || 0).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
            )}

            <Card>
              <CardHeader><CardTitle className="text-base">Daily Collection</CardTitle></CardHeader>
              <CardContent>
                {dailyCollection.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No daily collection found.</p>
                ) : (
                  <div className="space-y-2 text-sm">
                    {dailyCollection.map((d: any) => (
                      <div key={d.date} className="flex justify-between border-b pb-1">
                        <span>{d.date}</span>
                        <span className="font-semibold">NPR {Number(d.amount || 0).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
