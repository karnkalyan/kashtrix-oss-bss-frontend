"use client"

import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { McpSettings } from "@/components/master-settings/mcp-settings"

export default function McpSettingsPage() {
  return (
    <DashboardLayout>
      <div className="w-full px-4 py-6 space-y-6">
        <PageHeader
          title="MCP Server & AI Tools Gateway"
          description="Manage Model Context Protocol (MCP) endpoints, exposed workspace tools, and client integration settings"
        />
        <McpSettings />
      </div>
    </DashboardLayout>
  )
}
