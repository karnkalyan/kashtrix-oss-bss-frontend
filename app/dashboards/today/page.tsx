"use client"

import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { OperationsDashboardView } from "@/components/dashboards/operations-dashboard-view"

export default function TodaysDashboardPage() {
  return (
    <DashboardLayout>
      <OperationsDashboardView title="Today's Dashboard" defaultRange="today" />
    </DashboardLayout>
  )
}
