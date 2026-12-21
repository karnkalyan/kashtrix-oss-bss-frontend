"use client"

import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { AccountingDashboard } from "@/components/accounting/accounting-dashboard"

export default function AccountingPage() {
  return (
    <DashboardLayout>
      <div className="p-6">
        <AccountingDashboard />
      </div>
    </DashboardLayout>
  )
}
