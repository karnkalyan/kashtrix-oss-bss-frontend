"use client"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { AccountingDashboard } from "@/components/accounting/accounting-dashboard"

export default function NepurixPage() {
  const router = useRouter()
  useEffect(() => {
    router.replace("/accounting")
  }, [router])
  return <DashboardLayout><div className="p-6"><AccountingDashboard /></div></DashboardLayout>
}
