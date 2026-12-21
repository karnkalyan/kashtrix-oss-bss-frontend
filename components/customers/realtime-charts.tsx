"use client"

import React, { useState, useEffect, useCallback, useRef } from "react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, Play, Pause, RefreshCw } from "lucide-react"
import { Line } from "react-chartjs-2"
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    Filler,
} from "chart.js"
import { apiRequest } from "@/lib/api"
import { toast } from "@/hooks/use-toast"

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler)

interface RadiusSession {
    radacctid: number
    acctsessionid: string
    acctuniqueid: string
    username: string
    realm: string
    nasipaddress: string
    nasportid: string
    nasporttype: string
    acctstarttime: string | null
    acctupdatetime: string | null
    acctstoptime: string | null
    acctinterval: number | null
    acctsessiontime: number | null
    acctauthentic: string
    connectinfo_start: string
    connectinfo_stop: string
    acctinputoctets: number
    acctoutputoctets: number
    calledstationid: string
    callingstationid: string
    acctterminatecause: string
    servicetype: string
    framedprotocol: string
    framedipaddress: string
    framedipv6address: string
    framedipv6prefix: string
    framedinterfaceid: string
    delegatedipv6prefix: string
    class: any
}

interface LiveSample {
    ts: number
    label: string
    downloadMB: number
    uploadMB: number
    dlMbps: number
    ulMbps: number
}

interface RealtimeUsageChartProps {
    usernames: string[]
}

export function RealtimeUsageChart({ usernames }: RealtimeUsageChartProps) {
    const { resolvedTheme } = useTheme()
    const [selectedUser, setSelectedUser] = useState<string>("")
    const [sessions, setSessions] = useState<RadiusSession[]>([])
    const [loading, setLoading] = useState(false)
    const [liveUpdate, setLiveUpdate] = useState(false)
    const [intervalSec, setIntervalSec] = useState<number>(60)
    const [timeRange, setTimeRange] = useState<"1h" | "24h" | "7d">("1h")
    const [liveSamples, setLiveSamples] = useState<LiveSample[]>([])
    const intervalRef = useRef<NodeJS.Timeout | null>(null)
    const prevSnapshotRef = useRef<{ ts: number; dlBytes: number; ulBytes: number; user: string } | null>(null)
    const chartRef = useRef<any>(null)

    useEffect(() => {
        if (usernames.length > 0 && !selectedUser) {
            setSelectedUser(usernames[0])
        }
    }, [usernames, selectedUser])

    useEffect(() => {
        prevSnapshotRef.current = null
        setLiveSamples([])
    }, [selectedUser])

    const fetchSessions = useCallback(async (username: string, silent = false) => {
        if (!username) return
        if (!silent) setLoading(true)
        try {
            const response = await apiRequest<{ success: boolean; data: RadiusSession[] }>(
                `/services/radius/act/${encodeURIComponent(username)}`
            )
            if (response.success && Array.isArray(response.data)) {
                const list = response.data
                setSessions(list)

                // Track real-time delta octets across polls for active session
                const active = list.find(s => !s.acctstoptime || s.acctstoptime === "0000-00-00 00:00:00")
                if (active) {
                    const nowTs = Date.now()
                    const dlBytes = Number(active.acctoutputoctets || 0)
                    const ulBytes = Number(active.acctinputoctets || 0)
                    const prev = prevSnapshotRef.current
                    if (prev && prev.user === username && nowTs > prev.ts) {
                        const elapsedSec = Math.max(1, (nowTs - prev.ts) / 1000)
                        const deltaDl = Math.max(0, dlBytes - prev.dlBytes)
                        const deltaUl = Math.max(0, ulBytes - prev.ulBytes)
                        const sample: LiveSample = {
                            ts: nowTs,
                            label: new Date(nowTs).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
                            downloadMB: deltaDl / (1024 * 1024),
                            uploadMB: deltaUl / (1024 * 1024),
                            dlMbps: (deltaDl * 8) / (elapsedSec * 1_000_000),
                            ulMbps: (deltaUl * 8) / (elapsedSec * 1_000_000),
                        }
                        setLiveSamples(old => [...old.slice(-59), sample])
                    }
                    prevSnapshotRef.current = { ts: nowTs, dlBytes, ulBytes, user: username }
                }
            } else if (!silent) {
                toast({
                    title: "Error",
                    description: "Failed to fetch usage data",
                    variant: "destructive",
                })
            }
        } catch (error) {
            console.error("Error fetching RADIUS sessions:", error)
            if (!silent) {
                toast({
                    title: "Error",
                    description: "Failed to fetch usage data",
                    variant: "destructive",
                })
            }
        } finally {
            if (!silent) setLoading(false)
        }
    }, [])

    useEffect(() => {
        if (selectedUser) {
            fetchSessions(selectedUser, false)
        }
    }, [selectedUser, fetchSessions])

    useEffect(() => {
        if (liveUpdate && selectedUser) {
            intervalRef.current = setInterval(() => {
                fetchSessions(selectedUser, true)
            }, intervalSec * 1000)
        } else {
            if (intervalRef.current) {
                clearInterval(intervalRef.current)
                intervalRef.current = null
            }
        }
        return () => {
            if (intervalRef.current) {
                clearInterval(intervalRef.current)
            }
        }
    }, [liveUpdate, intervalSec, selectedUser, fetchSessions])

    const toggleLiveUpdate = () => setLiveUpdate(prev => !prev)

    const activeSession = React.useMemo(
        () => sessions.find(s => !s.acctstoptime || s.acctstoptime === "0000-00-00 00:00:00") || null,
        [sessions]
    )

    // Process data for chart (supports long-running active PPPoE sessions started before window start!)
    const getChartData = useCallback(() => {
        if (liveUpdate && liveSamples.length > 0) {
            return {
                labels: liveSamples.map(s => s.label),
                downloadData: liveSamples.map(s => Number(s.downloadMB.toFixed(3))),
                uploadData: liveSamples.map(s => Number(s.uploadMB.toFixed(3))),
                unitLabel: "Delta MB / Poll",
            }
        }

        const now = Date.now()
        let windowMs: number
        let intervalMinutes: number
        let points: number

        switch (timeRange) {
            case "1h":
                windowMs = 60 * 60 * 1000
                intervalMinutes = 5 // 12 x 5-min buckets
                points = 12
                break
            case "24h":
                windowMs = 24 * 60 * 60 * 1000
                intervalMinutes = 60 // 24 x 1-hour buckets
                points = 24
                break
            case "7d":
                windowMs = 7 * 24 * 60 * 60 * 1000
                intervalMinutes = 24 * 60 // 7 x 1-day buckets
                points = 7
                break
        }

        const startTime = now - windowMs
        const stepMs = intervalMinutes * 60 * 1000
        const bucketStarts: number[] = []
        const labels: string[] = []
        const downloadData = new Array(points).fill(0)
        const uploadData = new Array(points).fill(0)

        for (let i = 0; i < points; i++) {
            const bStart = startTime + i * stepMs
            bucketStarts.push(bStart)
            const time = new Date(bStart)
            if (timeRange === "7d") {
                labels.push(time.toLocaleDateString([], { month: "short", day: "numeric" }))
            } else {
                labels.push(time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }))
            }
        }

        sessions.forEach(session => {
            if (!session.acctstarttime) return
            const sessStart = new Date(session.acctstarttime).getTime()
            if (isNaN(sessStart)) return

            const isOpen = !session.acctstoptime || session.acctstoptime === "0000-00-00 00:00:00"
            const sessEnd = isOpen
                ? now
                : (session.acctstoptime ? new Date(session.acctstoptime).getTime() : sessStart)

            // Skip only sessions that completely finished before the selected window
            if (sessEnd < startTime) return

            const totalDlMB = Number(session.acctoutputoctets || 0) / (1024 * 1024)
            const totalUlMB = Number(session.acctinputoctets || 0) / (1024 * 1024)
            const totalDurationMs = Math.max(stepMs, sessEnd - sessStart)

            // Distribute usage proportionally across buckets overlapped by [sessStart, sessEnd]
            const overlapStart = Math.max(startTime, sessStart)
            const overlapEnd = Math.min(now, sessEnd)
            if (overlapEnd <= overlapStart) {
                const idx = Math.min(points - 1, Math.max(0, Math.floor((sessStart - startTime) / stepMs)))
                downloadData[idx] += totalDlMB
                uploadData[idx] += totalUlMB
                return
            }

            for (let i = 0; i < points; i++) {
                const bStart = bucketStarts[i]
                const bEnd = i === points - 1 ? now + 1 : bStart + stepMs
                const segStart = Math.max(overlapStart, bStart)
                const segEnd = Math.min(overlapEnd, bEnd)
                if (segEnd > segStart) {
                    const fraction = Math.min(1, (segEnd - segStart) / totalDurationMs)
                    downloadData[i] += totalDlMB * fraction
                    uploadData[i] += totalUlMB * fraction
                }
            }
        })

        return {
            labels,
            downloadData: downloadData.map(v => Number(v.toFixed(2))),
            uploadData: uploadData.map(v => Number(v.toFixed(2))),
            unitLabel: "MB",
        }
    }, [sessions, timeRange, liveUpdate, liveSamples])

    const isDarkMode = resolvedTheme === "dark"
    const { labels, downloadData, uploadData, unitLabel } = getChartData()
    const latestLiveSample = liveSamples.length > 0 ? liveSamples[liveSamples.length - 1] : null

    const chartData = {
        labels,
        datasets: [
            {
                label: `Download (${unitLabel})`,
                data: downloadData,
                borderColor: "rgb(59, 130, 246)",
                backgroundColor: "rgba(59, 130, 246, 0.12)",
                fill: true,
                tension: 0.35,
            },
            {
                label: `Upload (${unitLabel})`,
                data: uploadData,
                borderColor: "rgb(16, 185, 129)",
                backgroundColor: "rgba(16, 185, 129, 0.12)",
                fill: true,
                tension: 0.35,
            },
        ],
    }

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: "top" as const,
                labels: { color: isDarkMode ? "#e2e8f0" : "#334155" },
            },
            tooltip: {
                mode: "index" as const,
                intersect: false,
                callbacks: {
                    label: (context: any) => {
                        let label = context.dataset.label || ""
                        if (label) label += ": "
                        if (context.parsed.y !== null) label += context.parsed.y.toFixed(2) + " MB"
                        return label
                    },
                },
                backgroundColor: isDarkMode ? "rgba(15, 23, 42, 0.85)" : "rgba(255, 255, 255, 0.9)",
                titleColor: isDarkMode ? "#e2e8f0" : "#334155",
                bodyColor: isDarkMode ? "#e2e8f0" : "#334155",
                borderColor: isDarkMode ? "rgba(71, 85, 105, 0.5)" : "rgba(203, 213, 225, 0.5)",
                borderWidth: 1,
            },
        },
        scales: {
            x: {
                grid: { display: false, color: isDarkMode ? "rgba(71, 85, 105, 0.3)" : "rgba(203, 213, 225, 0.5)" },
                ticks: { color: isDarkMode ? "#94a3b8" : "#64748b" },
            },
            y: {
                beginAtZero: true,
                title: { display: true, text: unitLabel, color: isDarkMode ? "#94a3b8" : "#64748b" },
                grid: { color: isDarkMode ? "rgba(71, 85, 105, 0.3)" : "rgba(203, 213, 225, 0.5)" },
                ticks: { color: isDarkMode ? "#94a3b8" : "#64748b" },
            },
        },
        interaction: { mode: "nearest" as const, axis: "x" as const, intersect: false },
    }

    if (usernames.length === 0) {
        return <div className="text-center py-4 text-muted-foreground">No connection users available</div>
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-4 flex-wrap">
                <div className="w-48">
                    <Select value={selectedUser} onValueChange={setSelectedUser}>
                        <SelectTrigger>
                            <SelectValue placeholder="Select user" />
                        </SelectTrigger>
                        <SelectContent>
                            {usernames.map((user) => (
                                <SelectItem key={user} value={user}>
                                    {user}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <Button size="sm" variant={liveUpdate ? "default" : "outline"} onClick={toggleLiveUpdate} className="gap-2">
                        {liveUpdate ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                        {liveUpdate ? "Stop" : "Start"} Live Update
                    </Button>

                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => selectedUser && fetchSessions(selectedUser, false)}
                        disabled={loading}
                        className="gap-1.5"
                    >
                        <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                        Refresh
                    </Button>

                    <Select value={intervalSec.toString()} onValueChange={(val) => setIntervalSec(parseInt(val))} disabled={!liveUpdate}>
                        <SelectTrigger className="w-28">
                            <SelectValue placeholder="Interval" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="10">10 sec</SelectItem>
                            <SelectItem value="60">1 min</SelectItem>
                            <SelectItem value="300">5 min</SelectItem>
                        </SelectContent>
                    </Select>

                    <Select value={timeRange} onValueChange={(val: "1h" | "24h" | "7d") => setTimeRange(val)}>
                        <SelectTrigger className="w-28">
                            <SelectValue placeholder="Time range" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="1h">Last Hour</SelectItem>
                            <SelectItem value="24h">Last 24h</SelectItem>
                            <SelectItem value="7d">Last 7d</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>

            {!loading && activeSession && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-lg border bg-background/80 p-3">
                        <div className="text-xs text-muted-foreground">Live Session Status</div>
                        <div className="mt-0.5 flex items-center gap-2">
                            <Badge className="bg-emerald-600 text-white">Online</Badge>
                            <span className="font-mono text-xs">{activeSession.framedipaddress || "N/A"}</span>
                        </div>
                    </div>
                    <div className="rounded-lg border bg-background/80 p-3">
                        <div className="text-xs text-muted-foreground">Active Session DL / UL</div>
                        <div className="text-sm font-bold mt-0.5">
                            <span className="text-blue-600 dark:text-blue-400">
                                {(Number(activeSession.acctoutputoctets || 0) / (1024 * 1024 * 1024)).toFixed(2)} GB
                            </span>
                            {" / "}
                            <span className="text-emerald-600 dark:text-emerald-400">
                                {(Number(activeSession.acctinputoctets || 0) / (1024 * 1024 * 1024)).toFixed(2)} GB
                            </span>
                        </div>
                    </div>
                    <div className="rounded-lg border bg-background/80 p-3">
                        <div className="text-xs text-muted-foreground">Connected Since</div>
                        <div className="text-xs font-medium mt-0.5">
                            {activeSession.acctstarttime ? new Date(activeSession.acctstarttime).toLocaleString() : "N/A"}
                        </div>
                    </div>
                    <div className="rounded-lg border bg-background/80 p-3">
                        <div className="text-xs text-muted-foreground">Live Throughput</div>
                        <div className="text-xs font-semibold mt-0.5">
                            {latestLiveSample
                                ? `↓ ${latestLiveSample.dlMbps.toFixed(2)} Mbps / ↑ ${latestLiveSample.ulMbps.toFixed(2)} Mbps`
                                : (liveUpdate ? "Sampling next interval..." : "Click Start Live Update")}
                        </div>
                    </div>
                </div>
            )}

            {loading && (
                <div className="flex justify-center py-4">
                    <Loader2 className="h-6 w-6 animate-spin" />
                </div>
            )}

            {!loading && sessions.length === 0 && (
                <div className="text-center py-4 text-muted-foreground">No sessions found</div>
            )}

            {!loading && sessions.length > 0 && (
                <div className="h-80 w-full">
                    <Line ref={chartRef} data={chartData} options={options} />
                </div>
            )}
        </div>
    )
}
