"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Router, Wifi, CheckCircle2, XCircle, RefreshCw, Search, ExternalLink } from "lucide-react"
import { apiRequest } from "@/lib/api"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export function ActiveSessions() {
  const [sessions, setSessions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState("all")
  const [query, setQuery] = useState("")

  const fetchSessions = async () => {
    try {
      setLoading(true)
      const response = await apiRequest<{ success: boolean; data: any[] }>("/olt/active-sessions", { suppressToast: true })
      if (response && response.success && Array.isArray(response.data)) {
        setSessions(response.data)
      }
    } catch (error) {
      console.error("Failed to fetch active sessions:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchSessions()
    const interval = setInterval(() => void fetchSessions(), 60000)
    return () => clearInterval(interval)
  }, [])

  const onlineCount = useMemo(
    () => sessions.filter((s) => s.duration && s.duration !== "0h 0m").length,
    [sessions]
  )

  const filteredSessions = useMemo(() => {
    const q = query.trim().toLowerCase()
    return sessions.filter((s) => {
      const isOnline = Boolean(s.duration && s.duration !== "0h 0m")
      if (activeTab === "active" && !isOnline) return false
      if (activeTab === "offline" && isOnline) return false
      if (!q) return true
      return (
        String(s.username || "").toLowerCase().includes(q) ||
        String(s.ipAddress || "").toLowerCase().includes(q) ||
        String(s.location || "").toLowerCase().includes(q)
      )
    })
  }, [sessions, activeTab, query])

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[11px] gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            {onlineCount} Online
          </Badge>
          <Badge variant="outline" className="text-[11px]">
            {sessions.length} Total
          </Badge>
        </div>
        <div className="flex items-center gap-1.5">
          <Link href="/radius/sessions">
            <Button size="sm" variant="outline" className="h-7 px-2 text-[11px] gap-1">
              Live Sessions <ExternalLink className="h-3 w-3" />
            </Button>
          </Link>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={fetchSessions} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="shrink-0">
          <TabsList className="h-8 p-0.5">
            <TabsTrigger value="all" className="h-7 text-[11px] px-2.5">All</TabsTrigger>
            <TabsTrigger value="active" className="h-7 text-[11px] px-2.5">Online</TabsTrigger>
            <TabsTrigger value="offline" className="h-7 text-[11px] px-2.5">Offline</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative flex-1 min-w-[140px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter username, IP…"
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      <ScrollArea className="h-[260px] pr-2">
        {loading && sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <RefreshCw className="h-6 w-6 animate-spin mb-2 text-primary" />
            <p className="text-xs">Loading active network sessions…</p>
          </div>
        ) : filteredSessions.length > 0 ? (
          <div className="space-y-2">
            {filteredSessions.map((session) => {
              const isOnline = Boolean(session.duration && session.duration !== "0h 0m")
              return (
                <div
                  key={session.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/20 px-3 py-2.5 transition-colors hover:bg-muted/45"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${isOnline ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/15 text-rose-600 dark:text-rose-400"}`}>
                      <Router className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-foreground">{session.username}</span>
                        {session.deviceType && (
                          <Badge variant="outline" className="text-[9px] h-4 px-1 font-normal shrink-0">
                            {session.deviceType}
                          </Badge>
                        )}
                      </div>
                      <div className="truncate text-[10px] font-mono text-muted-foreground">
                        {session.ipAddress || "—"} {session.location ? `· ${session.location}` : ""}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                      {session.duration || "—"}
                    </span>
                    {isOnline ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-500" />
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-14 text-center text-muted-foreground">
            <Wifi className="h-9 w-9 mb-2 opacity-35" />
            <p className="text-xs font-medium">No matching sessions</p>
            <p className="text-[11px] opacity-75">Filter: {activeTab}</p>
          </div>
        )}
      </ScrollArea>
    </div>
  )
}
