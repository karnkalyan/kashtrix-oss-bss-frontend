"use client"

import React, { useEffect, useState, useCallback, useMemo } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { apiRequest } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Loader2, RefreshCw, ListChecks, Clock, CheckCircle2, PlayCircle, ArrowRight } from "lucide-react"
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts"

const COLORS = ["#f59e0b", "#3b82f6", "#10b981", "#ef4444", "#8b5cf6"]

function formatTaskCustomer(task: any): string {
  if (task?.customer && typeof task.customer === "object") {
    if (typeof task.customer.name === "string" && task.customer.name.trim()) return task.customer.name
    const fullName = [task.customer.firstName, task.customer.lastName].filter(Boolean).join(" ").trim()
    if (fullName) return fullName
    if (task.customer.customerUniqueId) return String(task.customer.customerUniqueId)
  }
  return ""
}

export default function TaskDashboardPage() {
  const [loading, setLoading] = useState(true)
  const [tasks, setTasks] = useState<any[]>([])

  const fetchTasks = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest<any>("/tasks", { suppressToast: true })
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : []
      setTasks(list)
    } catch (err) {
      console.error("Failed to load task dashboard:", err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchTasks()
  }, [fetchTasks])

  const pendingCount = tasks.filter((t) => String(t.status || "").toUpperCase() === "PENDING").length
  const activeCount = tasks.filter((t) => ["ACCEPTED", "IN_PROGRESS"].includes(String(t.status || "").toUpperCase())).length
  const completedCount = tasks.filter((t) => String(t.status || "").toUpperCase() === "COMPLETED").length

  const statusChartData = useMemo(() => {
    const counts: Record<string, number> = {}
    tasks.forEach((t) => {
      const st = String(t.status || "PENDING").toUpperCase()
      counts[st] = (counts[st] || 0) + 1
    })
    return Object.entries(counts).map(([name, value]) => ({ name: name.replace(/_/g, " "), value }))
  }, [tasks])

  const typeChartData = useMemo(() => {
    const counts: Record<string, number> = {}
    tasks.forEach((t) => {
      const type = String(t.type || "GENERAL").toUpperCase()
      counts[type] = (counts[type] || 0) + 1
    })
    return Object.entries(counts).map(([name, count]) => ({ name, count }))
  }, [tasks])

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Task Dashboard</h1>
            <p className="text-sm text-muted-foreground">Track field and technical tasks by status and assignment</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchTasks} disabled={loading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button size="sm" asChild>
              <Link href="/tasks">
                Open Tasks <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Tasks</CardTitle>
              <ListChecks className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold">{tasks.length}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Pending</CardTitle>
              <Clock className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold text-amber-600">{pendingCount}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">In Progress</CardTitle>
              <PlayCircle className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold text-blue-600">{activeCount}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold text-emerald-600">{completedCount}</div></CardContent>
          </Card>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tasks by Status</CardTitle>
              <CardDescription>Distribution across pending, active, and completed</CardDescription>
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
              <CardTitle className="text-base">Tasks by Type</CardTitle>
              <CardDescription>Breakdown by task category</CardDescription>
            </CardHeader>
            <CardContent className="h-[260px]">
              {typeChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={typeChartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis allowDecimals={false} fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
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
            <CardTitle className="text-base">Recent Tasks</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center gap-2 py-8 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" /> Loading tasks...
              </div>
            ) : tasks.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">No tasks found.</div>
            ) : (
              <div className="space-y-3">
                {tasks.slice(0, 12).map((task) => {
                  const custLabel = formatTaskCustomer(task)
                  return (
                    <div key={task.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{typeof task.title === "string" ? task.title : (typeof task.type === "string" ? task.type : `Task #${task.id}`)}</div>
                        <div className="text-xs text-muted-foreground">
                          {task.assignedTo?.name || "Unassigned"} {custLabel ? `• ${custLabel}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {typeof task.priority === "string" && <Badge variant="outline">{task.priority}</Badge>}
                        <Badge variant="secondary">{typeof task.status === "string" ? task.status : "PENDING"}</Badge>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
