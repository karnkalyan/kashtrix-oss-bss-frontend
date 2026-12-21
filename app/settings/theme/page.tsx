"use client"

import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { ThemeEditor } from "@/components/master-settings/theme-editor"

export default function ThemeSettingsPage() {
  return (
    <DashboardLayout>
      <div className="w-full px-4 py-6 space-y-6">
        <PageHeader
          title="Theme & UI Appearance"
          description="Customize workspace color tokens, sidebar layout mode, presets, and light/dark appearance"
        />
        <ThemeEditor />
      </div>
    </DashboardLayout>
  )
}
