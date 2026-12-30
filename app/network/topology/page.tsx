"use client"

import React from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { AnimatedNocTopology } from "@/components/network/animated-noc-topology"
import { Network, Activity, Radio, HardDrive } from "lucide-react"

export default function NocTopologyPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="NOC Live Topology & Connectivity"
          description="Interactive animated data-flow topology across Core, NAS/Routers, OLTs, Splitters, and ONTs"
          icon={Network}
          actions={[
            { label: "Live Sessions", href: "/radius/sessions", variant: "outline", icon: <Radio className="mr-1.5 h-4 w-4" /> },
            { label: "ONT Analytics", href: "/network/ont-analytics", variant: "outline", icon: <Activity className="mr-1.5 h-4 w-4" /> },
            { label: "Config Backups", href: "/network/config-backups", variant: "outline", icon: <HardDrive className="mr-1.5 h-4 w-4" /> },
          ]}
        />
        <AnimatedNocTopology showCharts={true} />
      </div>
    </DashboardLayout>
  )
}
