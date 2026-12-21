"use client"

import React, { useEffect, useState, useCallback, useMemo } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { apiRequest } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, RefreshCw, Ticket, AlertCircle, Clock, CheckCircle2, ArrowRight } from "lucide-react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts"

const COLORS = ["#3b82f6", "#f59e0b", "#10b981", "#ef4444", "#8b5cf6", "#06b6d4"]

function formatTicketTitle(t: any): string {
  if (typeof t?.title === "string" && t.title.trim()) return t.title
  if (typeof t?.subject === "string" && t.subject.trim()) return t.subject
  return "Support Ticket"
}

function formatTicketCustomer(t: any): string {
  if (t?.subject && typeof t.subject === "object") {
    const fullName = [t.subject.firstName, t.subject.lastName].filter(Boolean).join(" ").trim()
    if (fullName) return fullName
    if (t.subject.uniqueId) return String(t.subject.uniqueId)
  }
  if (t?.customer && typeof t.customer === "object") {
    const fullName = [t.customer.firstName, t.customer.lastName].filter(Boolean).join(" ").trim()
    if (typeof t.customer.name === "string" && t.customer.name.trim()) return t.customer.name
    if (fullName) return fullName
    if (t.customer.customerUniqueId) return String(t.customer.customerUniqueId)
  }
  if (typeof t?.customerName === "string" && t.customerName.trim()) return t.customerName
  return "General Ticket"
}

export default function TicketDashboardPage() {
  const [loading, setLoading] = useState(true)
  const [tickets, setTickets] = useState<any[]>([])
  const [statusFilter, setStatusFilter] = useState<string>("ALL")

  const fetchTickets = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest<any>("/tickets?limit=150", { suppressToast: true })
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []
      setTickets(list)
    } catch (err) {
      console.error("Failed to load ticket dashboard:", err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchTickets()
  }, [fetchTickets])

  const openCount = tickets.filter((t) => String(t.status || "").toUpperCase() === "OPEN").length
  const inProgressCount = tickets.filter((t) => String(t.status || "").toUpperCase() === "IN_PROGRESS").length
  const resolvedCount = tickets.filter((t) => ["RESOLVED", "CLOSED"].includes(String(t.status || "").toUpperCase())).length
  const urgentCount = tickets.filter(
    (t) =>
      ["URGENT", "HIGH"].includes(String(t.priority || "").toUpperCase()) &&
      !["RESOLVED", "CLOSED"].includes(String(t.status || "").toUpperCase())
  ).length

  const statusChartData = useMemo(() => {
    const counts: Record<string, number> = {}
    tickets.forEach((t) => {
      const st = String(t.status || "OPEN").toUpperCase()
      counts[st] = (counts[st] || 0) + 1
    })
    return Object.entries(counts).map(([name, value]) => ({ name: name.replace(/_/g, " "), value }))
  }, [tickets])

  const priorityChartData = useMemo(() => {
    const counts: Record<string, number> = {}
    tickets.forEach((t) => {
      const pr = String(t.priority || "MEDIUM").toUpperCase()
      counts[pr] = (counts[pr] || 0) + 1
    })
    return Object.entries(counts).map(([name, count]) => ({ name, count }))
  }, [tickets])

  const filteredTickets = useMemo(() => {
    if (statusFilter === "ALL") return tickets
    return tickets.filter((t) => String(t.status || "OPEN").toUpperCase() === statusFilter)
  }, [tickets, statusFilter])

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Ticket Dashboard</h1>
            <p className="text-sm text-muted-foreground">Live overview of support tickets, priorities, and resolution status</p>
          </div>
          <div className="flex items-center gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px] h-9">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="OPEN">Open</SelectItem>
                <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                <SelectItem value="RESOLVED">Resolved</SelectItem>
                <SelectItem value="CLOSED">Closed</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={fetchTickets} disabled={loading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button size="sm" asChild>
              <Link href="/tickets">
                Open Tickets <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Tickets</CardTitle>
              <Ticket className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold">{tickets.length}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Open</CardTitle>
              <AlertCircle className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold text-amber-600">{openCount}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">In Progress</CardTitle>
              <Clock className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold text-blue-600">{inProgressCount}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Resolved / Closed</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600">{resolvedCount}</div>
              <p className="text-xs text-muted-foreground mt-1">{urgentCount} urgent/high active</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tickets by Status</CardTitle>
              <CardDescription>Distribution across ticket lifecycle states</CardDescription>
            </CardHeader>
            <CardContent className="h-[260px]">
              {statusChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={3}>
                      {statusChartData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No chart data</div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tickets by Priority</CardTitle>
              <CardDescription>Volume breakdown by urgency level</CardDescription>
            </CardHeader>
            <CardContent className="h-[260px]">
              {priorityChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={priorityChartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis allowDecimals={false} fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No chart data</div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Support Tickets</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center gap-2 py-8 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" /> Loading tickets...
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">No tickets found.</div>
            ) : (
              <div className="space-y-3">
                {filteredTickets.slice(0, 15).map((t) => (
                  <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        #{String(t.ticketNumber || t.id)} — {formatTicketTitle(t)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatTicketCustomer(t)}
                        {t.branch?.name ? ` • ${t.branch.name}` : ""}
                        {t.assignedTo?.name ? ` • Assigned: ${t.assignedTo.name}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {typeof t.priority === "string" && <Badge variant="outline">{t.priority}</Badge>}
                      <Badge variant="secondary">{typeof t.status === "string" ? t.status : "OPEN"}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
