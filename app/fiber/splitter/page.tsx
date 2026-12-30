"use client"

import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { SplitterDashboard } from "@/components/fiber/splitter-dashboard"

export default function SplitterPage() {
  return (
    <DashboardLayout>
      <SplitterDashboard />
    </DashboardLayout>
  )
}
