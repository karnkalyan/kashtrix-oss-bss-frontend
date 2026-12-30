"use client"

import React, { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { AnimatedNocTopology } from "@/components/network/animated-noc-topology"
import { apiRequest } from "@/lib/api"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"
import {
  CheckCircle2,
  Cpu,
  ExternalLink,
  Network,
  RefreshCw,
  Router,
  Server,
  WifiOff,
} from "lucide-react"

export default function NetworkTopologyPage() {
  const { formatDateTime } = useCalendarSystem()
  const [loading, setLoading] = useState(true)
  const [snapshot, setSnapshot] = useState<any>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest<any>("/network-operations/dashboard", { suppressToast: true })
      setSnapshot(res?.data || res)
    } catch {
      setSnapshot(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const nodes = Array.isArray(snapshot?.nodes) ? snapshot.nodes : []
  const olts = Array.isArray(snapshot?.olts) ? snapshot.olts : []

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Live Network Topology"
          description="Real-time interactive ISP Core, Managed Devices, OLT/PON links, and SNMP port connectivity"
          icon={Network}
          actions={[
            {
              label: "Fiber GIS Map",
              href: "/fiber/map",
              variant: "outline",
            },
            {
              label: "Refresh",
              onClick: () => void loadData(),
              variant: "outline",
              icon: <RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`} />,
            },
          ]}
        />

        {/* Real-Time Summary Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-l-4 border-l-indigo-500">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-muted-foreground">Total Managed Nodes</div>
                <div className="text-2xl font-bold mt-0.5">{snapshot?.summary?.nodes ?? 0}</div>
              </div>
              <Router className="h-5 w-5 text-indigo-500" />
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-emerald-500">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-muted-foreground">Online Devices</div>
                <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {snapshot?.summary?.online ?? 0}
                </div>
              </div>
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-rose-500">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-muted-foreground">Offline / Alert</div>
                <div className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                  {snapshot?.summary?.offline ?? 0}
                </div>
              </div>
              <WifiOff className="h-5 w-5 text-rose-500" />
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-cyan-500">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-muted-foreground">OLTs &amp; Online ONUs</div>
                <div className="text-2xl font-bold mt-0.5">
                  {olts.length} <span className="text-xs font-normal text-muted-foreground">OLTs · {snapshot?.summary?.onts?.online ?? 0} ONUs</span>
                </div>
              </div>
              <Cpu className="h-5 w-5 text-cyan-500" />
            </CardContent>
          </Card>
        </div>

        {/* Interactive Live Animated NOC Topology (Replaces Hardcoded Static Mockup) */}
        <AnimatedNocTopology compact={false} showCharts={true} />

        {/* Real Managed Devices Inventory Table */}
        <Card className="rounded-2xl shadow-sm">
          <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between border-b">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Server className="h-4 w-4 text-primary" /> Connected Infrastructure Nodes ({nodes.length})
            </CardTitle>
            <Button asChild size="sm" variant="outline" className="h-8 text-xs">
              <Link href="/device-management/all">Manage All Devices</Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Device Name</TableHead>
                  <TableHead>Category / Type</TableHead>
                  <TableHead>Management IP</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Seen</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {nodes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-xs text-muted-foreground">
                      {loading ? "Loading live infrastructure topology…" : "No network devices registered yet."}
                    </TableCell>
                  </TableRow>
                ) : (
                  nodes.map((node: any) => (
                    <TableRow key={`${node.source}-${node.id}`} className="text-xs">
                      <TableCell>
                        <div className="font-semibold">{node.name}</div>
                        <div className="text-[10px] text-muted-foreground">{node.vendor} {node.model}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="font-mono text-[10px]">{node.deviceType}</Badge>
                      </TableCell>
                      <TableCell className="font-mono">{node.address}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            node.status === "online"
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600"
                              : "border-rose-500/30 bg-rose-500/10 text-rose-600"
                          }
                        >
                          {node.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {node.lastSeenAt ? formatDateTime(node.lastSeenAt) : "Never"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link
                          href={
                            node.source === "fiber-olt"
                              ? "/fiber/olt"
                              : `/network-admin/devices/${node.id}/overview?deviceType=${encodeURIComponent(node.deviceType)}`
                          }
                          className="inline-flex items-center gap-1 text-primary hover:underline font-medium"
                        >
                          Inspect <ExternalLink className="h-3 w-3" />
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
