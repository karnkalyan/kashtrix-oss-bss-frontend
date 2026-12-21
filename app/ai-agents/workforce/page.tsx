"use client"

import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { AiWorkforceStudio } from "@/components/ai-agents/ai-workforce-studio"

export default function AiWorkforceStudioPage() {
  return (
    <DashboardLayout>
      <AiWorkforceStudio fullPageMode />
    </DashboardLayout>
  )
}
