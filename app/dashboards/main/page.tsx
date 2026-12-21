"use client"

import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { OperationsDashboardView } from "@/components/dashboards/operations-dashboard-view"

export default function MainDashboardPage() {
  return (
    <DashboardLayout>
      <OperationsDashboardView title="Main Dashboard" defaultRange="today" />
    </DashboardLayout>
  )
}
