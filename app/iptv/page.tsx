"use client"

import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { IptvDashboard } from "@/components/iptv/iptv-dashboard"
import { Tv } from "lucide-react"

export default function IptvPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="IPTV Dashboard"
          description="Unified IPTV management hub — monitor enabled IPTV providers, default provisioning service, subscriber STBs, and TV packages"
          icon={Tv}
          actions={[
            {
              label: "Service Settings",
              href: "/services/settings",
              variant: "outline",
            },
          ]}
        />
        <IptvDashboard />
      </div>
    </DashboardLayout>
  )
}
