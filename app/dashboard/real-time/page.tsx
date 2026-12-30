"use client"

import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { RealTimeStats } from "@/components/dashboard/real-time-stats"
import { BandwidthMonitor } from "@/components/dashboard/bandwidth-monitor"
import { ActiveSessions } from "@/components/dashboard/active-sessions"
import { AlertsPanel } from "@/components/dashboard/alerts-panel"
import { AnimatedNocTopology } from "@/components/network/animated-noc-topology"
import { Network, Radio } from "lucide-react"

export default function RealTimeDashboardPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Real-Time NOC Monitoring"
          description="Live animated device topology, throughput telemetry, active subscriber sessions, and operational alerts"
          actions={[
            { label: "Live Sessions", href: "/radius/sessions", variant: "outline", icon: <Radio className="mr-1.5 h-4 w-4" /> },
            { label: "Full Topology", href: "/network/topology", variant: "outline", icon: <Network className="mr-1.5 h-4 w-4" /> },
          ]}
        />

        <RealTimeStats />

        <AnimatedNocTopology compact={true} showCharts={true} />

        <div className="grid gap-6 md:grid-cols-2">
          <BandwidthMonitor />
          <ActiveSessions />
        </div>

        <AlertsPanel />
      </div>
    </DashboardLayout>
  )
}
