"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  Activity,
  ArrowRight,
  Bot,
  Briefcase,
  Cpu,
  Flame,
  Globe,
  HardDrive,
  LayoutGrid,
  Maximize2,
  MessageSquare,
  Minimize2,
  Network,
  PauseCircle,
  PlayCircle,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Server,
  Shield,
  Sparkles,
  Terminal,
  Users,
  X
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { NavbarLiveAudio } from "@/components/layout/navbar-live-audio"
import { Button } from "@/components/ui/button"
import { AiAgentsAPI, AiAgentConversationsAPI } from "@/lib/api/ai-agent"
import { getWebSocketClient } from "@/lib/websocket-client"
import { toast } from "react-hot-toast"
import type { WorkforceTraceEvent } from "./workforce-scene-visualizer"

interface AiWorkforceStudioProps {
  initialAgents?: any[]
  initialEvents?: WorkforceTraceEvent[]
  isSendingChat?: boolean
  fullPageMode?: boolean
  onClose?: () => void
  onAskWorkforce?: (prompt: string, targetAgentId?: string) => void
}

interface RoomZone {
  id: string
  title: string
  subtitle: string
  x: number
  y: number
  w: number
  h: number
  accent: string
  softBg: string
  border: string
  badgeBg: string
}

const WORKGROUP_ROOMS: RoomZone[] = [
  {
    id: "Executive, HR & Reporting",
    title: "Executive, HR & Reporting Suite",
    subtitle: "CEO Strategy · Manager Ops · HR Hiring & KPIs",
    x: 1.5,
    y: 2.5,
    w: 31,
    h: 44,
    accent: "#d97706",
    softBg: "bg-amber-500/[0.06] dark:bg-amber-500/[0.08]",
    border: "border-amber-500/35",
    badgeBg: "bg-amber-500/15 text-amber-700 dark:text-amber-300"
  },
  {
    id: "Technical & NOC",
    title: "Technical & NOC Engineering Lab",
    subtitle: "SSH · Telnet · Playwright · Switches · Firewalls · ESXi/VPS · OLTs",
    x: 34,
    y: 2.5,
    w: 64.5,
    h: 46,
    accent: "#0284c7",
    softBg: "bg-sky-500/[0.06] dark:bg-sky-500/[0.08]",
    border: "border-sky-500/35",
    badgeBg: "bg-sky-500/15 text-sky-700 dark:text-sky-300"
  },
  {
    id: "Support & CX",
    title: "Support & Customer Experience Desk",
    subtitle: "Tickets · Live Chat · Voice PBX · Retention",
    x: 1.5,
    y: 49,
    w: 31,
    h: 48.5,
    accent: "#10b981",
    softBg: "bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08]",
    border: "border-emerald-500/35",
    badgeBg: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
  },
  {
    id: "Sales & Marketing",
    title: "Sales, Marketing & Stock Studio",
    subtitle: "CRM Leads · Campaigns · Inventory Dispatch",
    x: 34,
    y: 51,
    w: 32.5,
    h: 46.5,
    accent: "#e11d48",
    softBg: "bg-rose-500/[0.06] dark:bg-rose-500/[0.08]",
    border: "border-rose-500/35",
    badgeBg: "bg-rose-500/15 text-rose-700 dark:text-rose-300"
  },
  {
    id: "Finance & Billing",
    title: "Finance, Billing & Collections Bay",
    subtitle: "Invoices · Settlements · Revenue Audit",
    x: 68,
    y: 51,
    w: 30.5,
    h: 46.5,
    accent: "#059669",
    softBg: "bg-teal-500/[0.06] dark:bg-teal-500/[0.08]",
    border: "border-teal-500/35",
    badgeBg: "bg-teal-500/15 text-teal-700 dark:text-teal-300"
  }
]

const DEPT_COLORS: Record<string, string> = {
  ceo: "#d97706",
  manager: "#7c3aed",
  hr: "#9333ea",
  noc: "#0284c7",
  provisioning: "#0891b2",
  "hardware-automation": "#2563eb",
  "field-operations": "#f97316",
  support: "#10b981",
  voice: "#14b8a6",
  chat: "#06b6d4",
  retention: "#8b5cf6",
  sales: "#e11d48",
  marketing: "#db2777",
  inventory: "#6366f1",
  billing: "#f59e0b",
  collections: "#ea580c",
  finance: "#059669"
}

const INFRA_CAPABILITY_NODES = [
  { key: "ssh", label: "SSH", icon: Terminal, color: "text-sky-600 dark:text-sky-400" },
  { key: "telnet", label: "Telnet", icon: Network, color: "text-cyan-600 dark:text-cyan-400" },
  { key: "playwright", label: "Playwright", icon: Globe, color: "text-indigo-600 dark:text-indigo-400" },
  { key: "firewall", label: "Firewall", icon: Shield, color: "text-amber-600 dark:text-amber-400" },
  { key: "vm", label: "ESXi / VPS", icon: Cpu, color: "text-violet-600 dark:text-violet-400" },
  { key: "servers", label: "Switches / OLTs", icon: Server, color: "text-emerald-600 dark:text-emerald-400" }
]

const QUICK_HIRE_PRESETS = [
  {
    label: "+ Junior NOC (Firewall & SSH)",
    name: "Junior NOC Firewall Agent",
    role: "Junior Virtual NOC Firewall & SSH Engineer",
    department: "Network Operations",
    tier: "JUNIOR",
    reportsToSlug: "noc",
    reason: "Assist Senior NOC with FortiGate firewall checks, SSH diagnostics, switches, and ticket triage."
  },
  {
    label: "+ Junior NOC (Telnet & OLT/VM)",
    name: "Junior NOC Infra Agent",
    role: "Junior Virtual NOC OLT & Virtualization Engineer",
    department: "Network Operations",
    tier: "JUNIOR",
    reportsToSlug: "noc",
    reason: "Handle Telnet BDCOM/CData OLT audits, ESXi/VPS checks, and Playwright web UI checks."
  },
  {
    label: "+ Junior Sales SDR",
    name: "Junior Sales SDR AI",
    role: "Junior Virtual Sales Representative",
    department: "Sales",
    tier: "JUNIOR",
    reportsToSlug: "sales",
    reason: "Qualify inbound ISP leads and follow up coverage requests."
  },
  {
    label: "+ Marketing Growth AI",
    name: "Marketing Campaign Junior AI",
    role: "Junior Virtual Marketing Specialist",
    department: "Marketing",
    tier: "JUNIOR",
    reportsToSlug: "marketing",
    reason: "Assist with renewal SMS campaigns and customer outreach."
  },
  {
    label: "+ Reporting Analyst AI",
    name: "Executive Reporting AI",
    role: "Virtual Business Intelligence & Reporting Analyst",
    department: "Reporting & Analytics",
    tier: "SPECIALIST",
    reportsToSlug: "ceo",
    reason: "Compile daily revenue, SLA, sales, marketing, and NOC reliability reports for CEO."
  }
]

function shortAgentName(name?: string) {
  if (!name) return "AI Staff"
  return name.replace(/\s*AI Agent$/i, "").replace(/\s*Agent$/i, "").trim() || name
}

function resolveWorkgroupId(agent: any): string {
  if (agent?.workgroup && WORKGROUP_ROOMS.some(r => r.id === agent.workgroup)) {
    return agent.workgroup
  }
  const slug = String(agent?.slug || "").toLowerCase()
  const txt = `${slug} ${agent?.role || ""} ${agent?.department || ""} ${agent?.name || ""}`.toLowerCase()
  if (["ceo", "manager", "hr"].includes(slug) || /\b(executive|orchestrator|human\s*resources|\bhr\b|reporting|analytic)\b/i.test(txt)) {
    return "Executive, HR & Reporting"
  }
  if (["noc", "hardware-automation", "provisioning", "field-operations"].includes(slug) || /\b(noc|firewall|ssh|telnet|olt|ont|network|infra|server|vps|virtualization|technical)\b/i.test(txt)) {
    return "Technical & NOC"
  }
  if (["support", "chat", "voice", "retention"].includes(slug) || /\b(support|cx|chat|voice|retention)\b/i.test(txt)) {
    return "Support & CX"
  }
  if (["sales", "marketing", "inventory"].includes(slug) || /\b(sales|marketing|growth|inventory|stock)\b/i.test(txt)) {
    return "Sales & Marketing"
  }
  if (["billing", "finance", "collections"].includes(slug) || /\b(billing|finance|collection|invoice)\b/i.test(txt)) {
    return "Finance & Billing"
  }
  return "Technical & NOC"
}

function resolveSeniority(agent: any): string {
  if (agent?.tier) return String(agent.tier).toUpperCase()
  const slug = String(agent?.slug || "").toLowerCase()
  const txt = `${slug} ${agent?.role || ""} ${agent?.name || ""}`.toLowerCase()
  if (slug === "ceo") return "EXECUTIVE"
  if (slug === "manager" || slug === "hr") return "DIRECTOR"
  if (/\bjunior|jr\.?|trainee|assistant|associate\b/i.test(txt)) return "JUNIOR"
  if (/\bsenior|sr\.?|lead|head\b/i.test(txt) || ["noc", "support", "sales", "marketing", "billing", "finance"].includes(slug)) return "SENIOR"
  return "SPECIALIST"
}

function AgentAvatarSvg({
  color,
  mood,
  isWalking,
  isTalking,
  isTesting
}: {
  color: string
  mood: string
  isWalking: boolean
  isTalking: boolean
  isTesting: boolean
}) {
  const isResting = mood === "rest" || mood === "idle"
  const working = !isResting
  return (
    <svg viewBox="0 0 92 78" className={`h-14 w-16 select-none drop-shadow-sm transition-opacity ${isResting ? "opacity-70" : ""}`} aria-hidden="true">
      <ellipse cx="46" cy="72" rx="28" ry="4.5" fill={isResting ? "#64748b" : color} opacity="0.2" />

      {/* Rest Position floating Zzz */}
      {isResting && !isWalking && (
        <text x="63" y="17" fontSize="9" fontWeight="700" fill="#94a3b8">
          Zzz
          <animate attributeName="opacity" values="0.35;0.9;0.35" dur="2.6s" repeatCount="indefinite" />
        </text>
      )}

      {/* Speaking waves */}
      {isTalking && !isResting && (
        <g stroke={color} fill="none" strokeWidth="2" strokeLinecap="round">
          <path d="M 67 22 Q 74 27 67 32">
            <animate attributeName="opacity" values="0.25;1;0.25" dur="0.75s" repeatCount="indefinite" />
          </path>
          <path d="M 73 18 Q 82 27 73 36">
            <animate attributeName="opacity" values="0.1;0.85;0.1" dur="0.75s" begin="0.2s" repeatCount="indefinite" />
          </path>
        </g>
      )}

      {/* Testing signal arcs */}
      {isTesting && !isResting && (
        <g stroke="#06b6d4" fill="none" strokeWidth="2" strokeLinecap="round">
          <path d="M 22 20 Q 14 27 22 34">
            <animate attributeName="opacity" values="0.2;1;0.2" dur="0.75s" repeatCount="indefinite" />
          </path>
          <path d="M 16 15 Q 7 27 16 39">
            <animate attributeName="opacity" values="0.1;0.8;0.1" dur="0.75s" begin="0.2s" repeatCount="indefinite" />
          </path>
        </g>
      )}

      <g>
        {isWalking ? (
          <animateTransform attributeName="transform" type="translate" values="0,0; 0,-4; 0,0; 0,-3; 0,0" dur="0.65s" repeatCount="indefinite" />
        ) : working ? (
          <animateTransform attributeName="transform" type="translate" values="0,0; 0,-1.5; 0,0" dur="2.4s" repeatCount="indefinite" />
        ) : null}

        {/* Body / Suit */}
        <path d="M 28 63 C 28 48, 64 48, 64 63 Z" fill={isResting ? "#64748b" : color} opacity="0.92" />
        <rect x="41" y="42" width="10" height="7" rx="3" fill="#f7cfb0" />

        {/* Walking legs vs desk */}
        {isWalking ? (
          <g stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round">
            <line x1="39" y1="62" x2="35" y2="71">
              <animate attributeName="x2" values="34;42;34" dur="0.65s" repeatCount="indefinite" />
            </line>
            <line x1="53" y1="62" x2="57" y2="71">
              <animate attributeName="x2" values="58;50;58" dur="0.65s" repeatCount="indefinite" />
            </line>
          </g>
        ) : (
          <>
            <rect x="20" y="57" width="52" height="6" rx="2.5" className="fill-slate-700 dark:fill-slate-500" />
            <rect x="33" y="48" width="26" height="12" rx="2.5" fill={isResting ? "#1e293b" : "#0f172a"} stroke={isResting ? "#64748b" : color} strokeWidth="1.4" />
            <circle cx="46" cy="54" r="2" fill={isResting ? "#f59e0b" : color}>
              {working && <animate attributeName="opacity" values="0.3;1;0.3" dur="1.1s" repeatCount="indefinite" />}
            </circle>
          </>
        )}

        {/* Headset & Head */}
        <circle cx="46" cy="28" r="14" fill="#fde2c8" stroke="#e2b490" strokeWidth="1.2" />
        <path d="M 32 26 C 33 14, 59 14, 60 26 C 55 20, 37 20, 32 26 Z" fill="#1e293b" />
        <circle cx="31.5" cy="29" r="3" fill={isResting ? "#64748b" : color} />
        <circle cx="60.5" cy="29" r="3" fill={isResting ? "#64748b" : color} />

        {/* Resting Closed Eyes vs Blinking Active Eyes */}
        {isResting ? (
          <g stroke="#0f172a" strokeWidth="1.6" fill="none" strokeLinecap="round">
            <path d="M 38.5 28 Q 41 30.2 43.5 28" />
            <path d="M 48.5 28 Q 51 30.2 53.5 28" />
          </g>
        ) : (
          <>
            <ellipse cx="41" cy="28" rx="1.8" ry="2.2" fill="#0f172a">
              <animate attributeName="ry" values="2.2;2.2;0.3;2.2;2.2" dur="4s" repeatCount="indefinite" />
            </ellipse>
            <ellipse cx="51" cy="28" rx="1.8" ry="2.2" fill="#0f172a">
              <animate attributeName="ry" values="2.2;2.2;0.3;2.2;2.2" dur="4s" repeatCount="indefinite" />
            </ellipse>
          </>
        )}

        {/* Mouth */}
        {isTalking && !isResting ? (
          <ellipse cx="46" cy="35" rx="3" ry="1.8" fill="#9f1239">
            <animate attributeName="ry" values="0.9;2.8;1.1;2.4;0.9" dur="0.45s" repeatCount="indefinite" />
          </ellipse>
        ) : (
          <path d="M 42 35 Q 46 37.5 50 35" fill="none" stroke="#9a3412" strokeWidth="1.4" strokeLinecap="round" />
        )}
      </g>
    </svg>
  )
}

export function AiWorkforceStudio({
  initialAgents = [],
  initialEvents = [],
  isSendingChat = false,
  fullPageMode = false,
  onClose,
  onAskWorkforce
}: AiWorkforceStudioProps) {
  const [agents, setAgents] = useState<any[]>(initialAgents)
  const [hrOrg, setHrOrg] = useState<any>(null)
  const [agentStates, setAgentStates] = useState<Record<string, any>>({})
  const [events, setEvents] = useState<WorkforceTraceEvent[]>(initialEvents)
  const [cycleCount, setCycleCount] = useState(0)
  const [lastCycleAt, setLastCycleAt] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<"office" | "grid">("office")
  const [rightTab, setRightTab] = useState<"stream" | "hr" | "inspector">("stream")
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)
  const [triggering, setTriggering] = useState(false)
  const [promptInput, setPromptInput] = useState("")
  const [studioCommandBusy, setStudioCommandBusy] = useState(false)
  const [studioActivePrompt, setStudioActivePrompt] = useState("")
  const [studioReply, setStudioReply] = useState<{
    prompt: string
    agentName: string
    content: string
    widgets?: any[]
  } | null>(null)
  const studioConversationIdRef = useRef<number | null>(null)
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false)
  const [nowTick, setNowTick] = useState(() => Date.now())
  const [activeMovements, setActiveMovements] = useState<
    Array<{
      id: string
      fromSlug: string
      toSlug: string
      summary: string
      target?: string | null
      action?: string
      startedAt: number
      expiresAt: number
    }>
  >([])

  const containerRef = useRef<HTMLDivElement>(null)
  const seenMovementIdsRef = useRef<Set<string>>(new Set())

  const enqueueMovementFromEvent = (evt: WorkforceTraceEvent) => {
    const fromSlug = String(evt.fromAgent?.slug || evt.fromAgent?.name || "").toLowerCase()
    const toSlug = String(evt.toAgent?.slug || evt.toAgent?.name || "").toLowerCase()
    if (!fromSlug || !toSlug || fromSlug === toSlug) return
    const key = evt.id || `${fromSlug}-${toSlug}-${evt.timestamp || ""}`
    if (seenMovementIdsRef.current.has(key)) return
    seenMovementIdsRef.current.add(key)
    if (seenMovementIdsRef.current.size > 160) {
      const first = seenMovementIdsRef.current.values().next().value
      if (first) seenMovementIdsRef.current.delete(first)
    }
    const now = Date.now()
    setActiveMovements(prev => [
      ...prev.filter(m => m.fromSlug !== fromSlug && m.expiresAt > now).slice(-5),
      {
        id: key,
        fromSlug,
        toSlug,
        summary: evt.summary || `${shortAgentName(evt.fromAgent?.name)} consulting ${shortAgentName(evt.toAgent?.name)}`,
        target: evt.target || null,
        action: evt.action || evt.type,
        startedAt: now,
        expiresAt: now + 5600
      }
    ])
  }

  const syncWorkforceSnapshot = async () => {
    try {
      const [liveRes, hrRes] = await Promise.all([
        AiAgentsAPI.workforceLive(),
        AiAgentsAPI.hrOrg().catch(() => null)
      ])
      const data = liveRes?.data
      if (data) {
        if (Array.isArray(data.agents) && data.agents.length) setAgents(data.agents)
        if (data.agentStates) setAgentStates(data.agentStates)
        if (Array.isArray(data.events) && data.events.length) {
          setEvents(data.events)
          // Animate the 2 newest inter-agent events when first loading or cycling
          data.events
            .filter((e: WorkforceTraceEvent) => e.fromAgent?.slug && e.toAgent?.slug)
            .slice(-2)
            .forEach(enqueueMovementFromEvent)
        }
        setCycleCount(Number(data.cycleCount || 0))
        setLastCycleAt(data.lastCycleAt || null)
      }
      if (hrRes?.data) {
        setHrOrg(hrRes.data)
      }
    } catch (_) {
      // Keep current state on transient failure
    }
  }

  useEffect(() => {
    syncWorkforceSnapshot()
    const poll = window.setInterval(syncWorkforceSnapshot, 12000)
    const ticker = window.setInterval(() => {
      const now = Date.now()
      setNowTick(now)
      setActiveMovements(prev => prev.filter(m => m.expiresAt > now))
    }, 450)

    const ws = getWebSocketClient()
    const handleEvent = (evt: WorkforceTraceEvent) => {
      if (!evt || typeof evt !== "object") return
      setEvents(prev => {
        if (evt.id && prev.some(x => x.id === evt.id)) return prev
        return [...prev.slice(-89), evt]
      })
      enqueueMovementFromEvent(evt)
      if (evt.type === "agent_hired") {
        syncWorkforceSnapshot()
      }
      const fromSlug = String(evt.fromAgent?.slug || evt.fromAgent?.name || "").toLowerCase()
      if (fromSlug) {
        setAgentStates(prev => {
          const cur = prev[fromSlug] || { opsCount: 0, commsCount: 0, deviceChecks: 0 }
          const mood =
            evt.type === "device_testing" || evt.action === "DEVICE_TEST"
              ? "testing"
              : evt.type === "agent_communicating" || evt.type === "agent_responded" || evt.action === "TEAM_SYNC" || evt.type === "agent_hired"
                ? "communicating"
                : "working"
          return {
            ...prev,
            [fromSlug]: {
              ...cur,
              slug: evt.fromAgent?.slug || fromSlug,
              name: evt.fromAgent?.name || cur.name,
              mood,
              currentAction: evt.summary || cur.currentAction,
              currentTarget: evt.target || evt.toAgent?.name || cur.currentTarget,
              speakingTo: evt.toAgent?.name || null,
              speechBubble: evt.summary || cur.speechBubble,
              lastDurationMs: evt.durationMs || cur.lastDurationMs,
              lastActiveAt: evt.timestamp || new Date().toISOString(),
              opsCount: Number(cur.opsCount || 0) + 1,
              commsCount: Number(cur.commsCount || 0) + (evt.toAgent ? 1 : 0),
              deviceChecks: Number(cur.deviceChecks || 0) + (mood === "testing" ? 1 : 0)
            }
          }
        })
      }
    }
    ws?.on("ai.workforce.event", handleEvent)
    return () => {
      window.clearInterval(poll)
      window.clearInterval(ticker)
      ws?.off("ai.workforce.event", handleEvent)
    }
  }, [])

  useEffect(() => {
    const onFsChange = () => setIsBrowserFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener("fullscreenchange", onFsChange)
    return () => document.removeEventListener("fullscreenchange", onFsChange)
  }, [])

  const toggleBrowserFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen()
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen()
      }
    } catch (_) {}
  }

  const runStandupNow = async () => {
    setTriggering(true)
    try {
      const res = await AiAgentsAPI.triggerWorkforceCycle()
      if (res?.data) {
        setAgentStates(res.data.agentStates || {})
        setEvents(res.data.events || [])
        setCycleCount(Number(res.data.cycleCount || cycleCount + 1))
        setLastCycleAt(res.data.lastCycleAt || new Date().toISOString())
        ;(res.data.events || [])
          .filter((e: WorkforceTraceEvent) => e.fromAgent?.slug && e.toAgent?.slug)
          .slice(-4)
          .forEach(enqueueMovementFromEvent)
      }
      toast.success("Team collaboration & device patrol running live!")
    } catch (err: any) {
      toast.error(err?.message || "Could not trigger team cycle")
    } finally {
      setTriggering(false)
    }
  }

  const toggleAgentActive = async (agent: any) => {
    try {
      const action = agent.status === "ACTIVE" ? "pause" : "activate"
      await AiAgentsAPI.setState(agent.id, action)
      toast.success(`${agent.name} ${action === "pause" ? "paused" : "activated"}`)
      await syncWorkforceSnapshot()
    } catch (err: any) {
      toast.error(err?.message || "Could not update agent state")
    }
  }

  const hrBySlug = useMemo(() => {
    const map = new Map<string, any>()
    for (const a of hrOrg?.agents || []) {
      map.set(String(a.slug || "").toLowerCase(), a)
    }
    return map
  }, [hrOrg])

  const allEnrichedAgents = useMemo(() => {
    const raw = agents.length ? agents : initialAgents
    return raw.map(a => {
      const key = String(a.slug || a.name || "").toLowerCase()
      const hrMeta = hrBySlug.get(key)
      const live = agentStates[key] || {}
      const workgroup = resolveWorkgroupId(hrMeta || a)
      const tier = resolveSeniority(hrMeta || a)
      const color = DEPT_COLORS[key] || (workgroup.includes("Technical") ? "#0284c7" : workgroup.includes("Sales") ? "#e11d48" : workgroup.includes("Finance") ? "#059669" : "#7c3aed")
      const isPaused = a.status !== "ACTIVE"
      const activeTasks = Number(hrMeta?.tasks?.active || 0)
      const liveMood = live.mood || hrMeta?.liveMood
      const lastActiveMs = live.lastActiveAt ? new Date(live.lastActiveAt).getTime() : 0
      const isFresh = lastActiveMs > 0 && Date.now() - lastActiveMs < 5 * 60 * 1000
      const mood = isPaused
        ? "rest"
        : liveMood === "rest" || liveMood === "idle"
          ? "rest"
          : liveMood && (isFresh || activeTasks > 0)
            ? liveMood
            : activeTasks > 0
              ? "working"
              : "rest"
      const defaultBubble = isPaused
        ? "Paused / Off-duty (Rest Position)"
        : mood === "rest"
          ? "Resting · Standby (0 active tasks)"
          : `Working inside ${workgroup}...`
      return {
        ...a,
        key,
        color,
        workgroup,
        tier,
        reportsToSlug: hrMeta?.reportsToSlug || (tier === "JUNIOR" && workgroup === "Technical & NOC" ? "noc" : "ceo"),
        tools: hrMeta?.tools || [],
        tasks: hrMeta?.tasks || { total: 0, active: 0, completed: 0 },
        mood,
        isResting: mood === "rest" || mood === "idle",
        speechBubble: live.speechBubble || defaultBubble,
        speakingTo: mood === "rest" ? null : (live.speakingTo || null),
        currentTarget: live.currentTarget || a.department,
        opsCount: Number(live.opsCount || 0),
        commsCount: Number(live.commsCount || 0),
        deviceChecks: Number(live.deviceChecks || 0),
        lastDurationMs: Number(live.lastDurationMs || 0),
        lastActiveAt: live.lastActiveAt || null
      }
    })
  }, [agents, initialAgents, hrBySlug, agentStates])

  // Render all agents (active + resting/paused) on the office floor so Rest Position is clearly visible
  const activeAgents = useMemo(() => allEnrichedAgents, [allEnrichedAgents])

  // Compute home workstation (x%, y%) inside each agent's Department Workgroup Room
  const floorPositions = useMemo(() => {
    const byRoom = new Map<string, any[]>()
    for (const room of WORKGROUP_ROOMS) byRoom.set(room.id, [])
    for (const a of activeAgents) {
      const bucket = byRoom.get(a.workgroup) || byRoom.get("Technical & NOC")!
      bucket.push(a)
    }

    const homeCoords = new Map<string, { x: number; y: number }>()
    for (const room of WORKGROUP_ROOMS) {
      const list = byRoom.get(room.id) || []
      const cols = room.id === "Technical & NOC" ? 4 : 2
      const rows = Math.max(1, Math.ceil(list.length / cols))
      const topOffset = room.id === "Technical & NOC" ? 12 : 9.5
      const innerH = Math.max(16, room.h - topOffset - 4)
      list.forEach((a, idx) => {
        const col = idx % cols
        const row = Math.floor(idx / cols)
        const x = room.x + ((col + 0.5) / cols) * room.w
        const y = room.y + topOffset + ((row + 0.5) / rows) * innerH
        homeCoords.set(a.key, { x, y })
      })
    }

    // Apply live walking displacement when an agent is communicating with another agent!
    const liveCoords = new Map<string, { x: number; y: number; homeX: number; homeY: number; isWalking: boolean; isInMeeting: boolean; activeMove: any }>()
    for (const a of activeAgents) {
      const home = homeCoords.get(a.key) || { x: 50, y: 50 }
      const move = activeMovements.find(m => m.fromSlug === a.key && m.expiresAt > nowTick)
      if (move) {
        const targetPos = homeCoords.get(move.toSlug)
        if (targetPos) {
          const elapsed = nowTick - move.startedAt
          const isWalking = elapsed < 1500
          const isReturning = elapsed > 4300
          const offsetX = targetPos.x > home.x ? -4.2 : 4.2
          const offsetY = targetPos.y > home.y ? -3 : 3
          liveCoords.set(a.key, {
            x: isReturning ? home.x : targetPos.x + offsetX,
            y: isReturning ? home.y : targetPos.y + offsetY,
            homeX: home.x,
            homeY: home.y,
            isWalking: isWalking || isReturning,
            isInMeeting: !isWalking && !isReturning,
            activeMove: move
          })
          continue
        }
      }
      liveCoords.set(a.key, {
        x: home.x,
        y: home.y,
        homeX: home.x,
        homeY: home.y,
        isWalking: false,
        isInMeeting: false,
        activeMove: null
      })
    }
    return { homeCoords, liveCoords }
  }, [activeAgents, activeMovements, nowTick])

  const stats = useMemo(() => {
    const totalOps = activeAgents.reduce((s, a) => s + a.opsCount, 0)
    const totalComms = activeAgents.reduce((s, a) => s + a.commsCount, 0)
    const totalDeviceChecks = activeAgents.reduce((s, a) => s + a.deviceChecks, 0)
    const juniorsCount = allEnrichedAgents.filter(a => a.tier === "JUNIOR").length
    const workingCount = allEnrichedAgents.filter(a => a.status === "ACTIVE" && !a.isResting).length
    const restingCount = allEnrichedAgents.filter(a => a.status !== "ACTIVE" || a.isResting).length
    return { totalAgents: activeAgents.length, totalOps, totalComms, totalDeviceChecks, juniorsCount, workingCount, restingCount }
  }, [activeAgents, allEnrichedAgents])

  const selectedAgentObj = allEnrichedAgents.find(a => a.key === selectedSlug) || null
  const nocTestingNow = activeAgents.some(a => a.workgroup === "Technical & NOC" && a.mood === "testing")

  const submitCommand = async () => {
    const q = promptInput.trim()
    if (!q || studioCommandBusy) return
    setPromptInput("")
    if (onAskWorkforce) {
      onAskWorkforce(q, selectedAgentObj ? String(selectedAgentObj.id) : undefined)
      toast.success(`Dispatched inside Studio to ${selectedAgentObj ? selectedAgentObj.name : "AI Workforce"}!`)
      return
    }

    // Run directly inside Workforce Studio WITHOUT opening the Chat window!
    setStudioActivePrompt(q)
    setStudioReply(null)
    setStudioCommandBusy(true)
    try {
      let convId = studioConversationIdRef.current
      if (!convId) {
        const created = await AiAgentConversationsAPI.create(
          selectedAgentObj ? Number(selectedAgentObj.id) : undefined,
          `Workforce Studio: ${q.slice(0, 60)}`,
          q
        )
        convId = created?.data?.id || null
        if (convId) studioConversationIdRef.current = convId
      }
      if (!convId) throw new Error("Could not start Studio task session.")

      const res = await AiAgentConversationsAPI.send(
        convId,
        q,
        [],
        selectedAgentObj
          ? { selectedAgentId: Number(selectedAgentObj.id), autoRoute: false }
          : { autoRoute: true }
      )
      const assistant = res?.data?.assistant
      const sd = (assistant?.structuredData || {}) as Record<string, any>
      const traceList = Array.isArray(sd.workforceTrace) ? sd.workforceTrace : []
      traceList.filter((e: any) => e.fromAgent && e.toAgent).forEach(enqueueMovementFromEvent)
      setStudioReply({
        prompt: q,
        agentName: sd.agent?.name || selectedAgentObj?.name || "AI Workforce",
        content: assistant?.content || "Task completed.",
        widgets: Array.isArray(sd.widgets) ? sd.widgets : []
      })
      await syncWorkforceSnapshot()
    } catch (err: any) {
      toast.error(err?.message || "Could not execute command inside Studio")
    } finally {
      setStudioCommandBusy(false)
      setStudioActivePrompt("")
    }
  }

  return (
    <div
      ref={containerRef}
      className={`${fullPageMode ? "min-h-[calc(100dvh-56px)]" : "fixed inset-0 z-50 h-dvh w-screen"} flex flex-col overflow-hidden bg-background text-foreground`}
    >
      {/* Top Studio Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
            <Users className="size-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-sm font-bold tracking-tight sm:text-base">
                Kashtrix AI Virtual Workgroup Office
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                <span className="size-2 animate-ping rounded-full bg-emerald-500" />
                {stats.workingCount} WORKING
              </span>
              {stats.restingCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                  💤 {stats.restingCount} RESTING
                </span>
              )}
              {activeMovements.length > 0 && (
                <Badge className="animate-pulse bg-violet-600 text-[10px] text-white">
                  {activeMovements.length} Live Collab Moving
                </Badge>
              )}
              {isSendingChat && (
                <Badge className="animate-pulse bg-sky-600 text-[10px] text-white">User Task Running</Badge>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Interactive team workgroups with live agent-to-agent walking & comms, full NOC infra access (SSH, Telnet, Playwright, Firewalls, ESXi/VPS), & CEO HR Hiring
              {lastCycleAt ? ` · Shift #${cycleCount || 1}` : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden items-center gap-2.5 rounded-xl border border-border bg-background px-3 py-1 text-[11px] xl:flex">
            <span className="flex items-center gap-1">
              <Activity className="size-3.5 text-emerald-500" />
              <strong>{stats.totalOps}</strong> ops
            </span>
            <span className="text-border">|</span>
            <span className="flex items-center gap-1">
              <MessageSquare className="size-3.5 text-violet-500" />
              <strong>{stats.totalComms}</strong> comms
            </span>
            <span className="text-border">|</span>
            <span className="flex items-center gap-1">
              <Server className="size-3.5 text-sky-500" />
              <strong>{stats.totalDeviceChecks}</strong> infra probes
            </span>
          </div>

          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setViewMode("office")}
              className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${viewMode === "office" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              Workgroup Office
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition-colors ${viewMode === "grid" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              <LayoutGrid className="size-3" />
              Org List
            </button>
          </div>

          <Button size="sm" variant="outline" onClick={() => setRightTab("hr")} className="h-8 gap-1.5 text-xs">
            <Briefcase className="size-3.5 text-amber-600 dark:text-amber-400" />
            Autonomous HR & Org
          </Button>

          <Button size="sm" variant="outline" onClick={runStandupNow} disabled={triggering} className="h-8 gap-1.5 text-xs">
            <RefreshCw className={`size-3.5 ${triggering ? "animate-spin" : ""}`} />
            {triggering ? "Syncing..." : "Run Team Collab"}
          </Button>

          <Button size="sm" variant="outline" onClick={toggleBrowserFullscreen} className="h-8 gap-1.5 text-xs">
            {isBrowserFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          </Button>

          {onClose ? (
            <Button size="sm" onClick={onClose} className="h-8 gap-1.5 text-xs">
              <X className="size-3.5" />
              Back
            </Button>
          ) : (
            <Button size="sm" asChild className="h-8 gap-1.5 text-xs">
              <Link href="/ai-agents/chat">
                <MessageSquare className="size-3.5" />
                Open AI Chat
              </Link>
            </Button>
          )}
        </div>
      </header>

      {/* Main Split Area: Animated Virtual Office Stage + Right HR/Comms/Inspector Panel */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex-1 overflow-auto p-3 sm:p-4">
          {viewMode === "office" ? (
            <div className="relative mx-auto min-h-[690px] w-full min-w-[820px] max-w-[1440px] rounded-2xl border border-border bg-gradient-to-br from-slate-50 via-background to-slate-100/70 shadow-inner dark:from-slate-950 dark:via-background dark:to-slate-900/60">
              {/* Subtle Floor Grid */}
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.35] dark:opacity-[0.18]"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 1px 1px, rgba(100,116,139,0.35) 1px, transparent 0)",
                  backgroundSize: "24px 24px"
                }}
              />

              {/* Department Workgroup Rooms */}
              {WORKGROUP_ROOMS.map(room => {
                const members = activeAgents.filter(a => a.workgroup === room.id)
                return (
                  <div
                    key={room.id}
                    style={{ left: `${room.x}%`, top: `${room.y}%`, width: `${room.w}%`, height: `${room.h}%` }}
                    className={`absolute rounded-2xl border-2 border-dashed ${room.border} ${room.softBg} p-2.5 backdrop-blur-[1px] transition-colors`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="size-2 rounded-full" style={{ backgroundColor: room.accent }} />
                          <h2 className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                            {room.title}
                          </h2>
                        </div>
                        <p className="text-[10px] text-muted-foreground">{room.subtitle}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${room.badgeBg}`}>
                        {members.length} team
                      </span>
                    </div>

                    {/* Live NOC Server/Tool Rack inside Technical & NOC Room */}
                    {room.id === "Technical & NOC" && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-lg border border-sky-500/25 bg-card/85 px-2 py-1">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                          NOC Live Stack:
                        </span>
                        {INFRA_CAPABILITY_NODES.map(node => {
                          const Icon = node.icon
                          return (
                            <span
                              key={node.key}
                              className={`inline-flex items-center gap-1 rounded-md border border-border bg-background/90 px-1.5 py-0.5 text-[9px] font-semibold ${nocTestingNow ? "ring-1 ring-sky-400/50" : ""}`}
                            >
                              <Icon className={`size-2.5 ${node.color}`} />
                              {node.label}
                            </span>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}

              {/* SVG Communication Beams & Moving Signal Pulses Between Moving Agents */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 z-10 h-full w-full"
              >
                {activeMovements.map(move => {
                  const from = floorPositions.liveCoords.get(move.fromSlug)
                  const to = floorPositions.homeCoords.get(move.toSlug)
                  if (!from || !to) return null
                  const midX = (from.x + to.x) / 2
                  const midY = Math.min(from.y, to.y) - 6
                  const pathD = `M ${from.x} ${from.y} Q ${midX} ${Math.max(2, midY)} ${to.x} ${to.y}`
                  return (
                    <g key={move.id}>
                      <path
                        d={pathD}
                        fill="none"
                        stroke="#7c3aed"
                        strokeWidth="0.35"
                        strokeDasharray="1.2 1"
                        opacity="0.75"
                      />
                      <circle r="0.85" fill="#06b6d4">
                        <animateMotion dur="1.1s" repeatCount="indefinite" path={pathD} />
                      </circle>
                    </g>
                  )
                })}
              </svg>

              {/* Empty Desk Shadow Markers while an Agent Walks to Another Room */}
              {activeAgents.map(agent => {
                const pos = floorPositions.liveCoords.get(agent.key)
                if (!pos || (!pos.isWalking && !pos.isInMeeting)) return null
                return (
                  <div
                    key={`desk-${agent.key}`}
                    style={{ left: `${pos.homeX}%`, top: `${pos.homeY}%`, transform: "translate(-50%, -50%)" }}
                    className="pointer-events-none absolute z-0 flex flex-col items-center opacity-50"
                  >
                    <div className="rounded-lg border border-dashed border-muted-foreground/50 bg-background/70 px-2 py-0.5 text-[9px] text-muted-foreground">
                      {shortAgentName(agent.name)}&apos;s desk (away)
                    </div>
                  </div>
                )
              })}

              {/* Moving Animated AI Staff Avatars */}
              {activeAgents.map(agent => {
                const pos = floorPositions.liveCoords.get(agent.key)
                if (!pos) return null
                const isSelected = selectedSlug === agent.key
                const isWalkingOrMeeting = pos.isWalking || pos.isInMeeting
                const isResting = Boolean(agent.isResting) && !isWalkingOrMeeting
                const isTalking = !isResting && (isWalkingOrMeeting || agent.mood === "communicating")
                const isTesting = !isResting && agent.mood === "testing"
                const bubbleText = pos.activeMove?.summary || agent.speechBubble

                return (
                  <button
                    key={agent.key}
                    type="button"
                    onClick={() => {
                      setSelectedSlug(agent.key)
                      setRightTab("inspector")
                    }}
                    style={{
                      left: `${pos.x}%`,
                      top: `${pos.y}%`,
                      transform: "translate(-50%, -50%)",
                      transition: "left 950ms cubic-bezier(0.22, 1, 0.36, 1), top 950ms cubic-bezier(0.22, 1, 0.36, 1)"
                    }}
                    className={`group absolute flex w-[138px] flex-col items-center rounded-xl p-1 text-center focus:outline-none ${
                      isWalkingOrMeeting ? "z-30" : isSelected ? "z-25" : "z-20"
                    }`}
                  >
                    {/* Live Floating Speech / Action Bubble */}
                    <div
                      className={`mb-0.5 max-w-[165px] rounded-lg border px-2 py-1 text-[9.5px] leading-tight shadow-sm transition-all ${
                        isWalkingOrMeeting
                          ? "border-violet-500/60 bg-violet-600 text-white shadow-md"
                          : isSelected
                            ? "border-primary bg-card text-foreground shadow-md"
                            : "border-border/80 bg-card/95 text-foreground/90 opacity-95 group-hover:opacity-100"
                      }`}
                    >
                      {pos.isWalking && (
                        <span className="mr-1 inline-block font-bold uppercase tracking-wider text-[8px] text-amber-200">
                          Walking →
                        </span>
                      )}
                      {pos.isInMeeting && (
                        <span className="mr-1 inline-block font-bold uppercase tracking-wider text-[8px] text-emerald-200">
                          Asking →
                        </span>
                      )}
                      {isResting && (
                        <span className="mr-1 inline-block font-bold uppercase tracking-wider text-[8px] text-amber-600 dark:text-amber-300">
                          REST ·
                        </span>
                      )}
                      <span className="line-clamp-2">{bubbleText}</span>
                    </div>

                    {/* Animated Character */}
                    <div
                      className={`rounded-2xl border px-1.5 py-0.5 transition-all ${
                        isSelected
                          ? "border-primary bg-card/95 ring-2 ring-primary/35 shadow-lg"
                          : isWalkingOrMeeting
                            ? "border-violet-500/60 bg-card/95 ring-2 ring-violet-500/30 shadow-lg"
                            : "border-transparent bg-transparent group-hover:border-border group-hover:bg-card/85"
                      }`}
                    >
                      <AgentAvatarSvg
                        color={agent.color}
                        mood={agent.mood}
                        isWalking={pos.isWalking}
                        isTalking={isTalking}
                        isTesting={isTesting}
                      />
                    </div>

                    {/* Nameplate & Seniority Tier */}
                    <div className="mt-0.5 flex flex-col items-center">
                      <div className="flex items-center gap-1 rounded-full border border-border bg-card/95 px-2 py-0.5 shadow-sm">
                        <span className="size-1.5 rounded-full" style={{ backgroundColor: agent.color }} />
                        <span className="max-w-[92px] truncate text-[10px] font-bold text-foreground">
                          {shortAgentName(agent.name)}
                        </span>
                        <span
                          className={`rounded px-1 text-[8px] font-bold ${
                            agent.tier === "EXECUTIVE"
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              : agent.tier === "JUNIOR"
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {agent.tier === "EXECUTIVE" ? "CEO" : agent.tier === "JUNIOR" ? "JR" : agent.tier === "SENIOR" ? "SR" : "AI"}
                        </span>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            /* Structured Workgroup Org List View */
            <div className="space-y-4">
              {WORKGROUP_ROOMS.map(room => {
                const members = allEnrichedAgents.filter(a => a.workgroup === room.id)
                if (!members.length) return null
                return (
                  <div key={room.id} className={`rounded-2xl border ${room.border} bg-card p-4 shadow-sm`}>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold">{room.title}</h3>
                        <p className="text-xs text-muted-foreground">{room.subtitle}</p>
                      </div>
                      <Badge variant="outline">{members.length} Agents</Badge>
                    </div>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                      {members.map(agent => (
                        <div
                          key={agent.key}
                          onClick={() => {
                            setSelectedSlug(agent.key)
                            setRightTab("inspector")
                          }}
                          className="cursor-pointer rounded-xl border border-border bg-background/80 p-3 transition hover:border-primary/50"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold">{agent.name}</span>
                                <Badge variant="secondary" className="text-[9px]">{agent.tier}</Badge>
                              </div>
                              <p className="text-[11px] text-muted-foreground">{agent.role} · Reports to: {agent.reportsToSlug || "Board"}</p>
                            </div>
                            <Badge variant={agent.status === "ACTIVE" ? "default" : "outline"} className="text-[9px]">
                              {agent.status}
                            </Badge>
                          </div>
                          <p className="mt-2 line-clamp-2 text-[11px] text-foreground/85">{agent.speechBubble}</p>
                          <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
                            <span>{agent.tools?.length || 0} tools enabled</span>
                            <span>{agent.opsCount} ops · {agent.commsCount} chats</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Right Panel: Live Comms Stream / Complete HR Management & Hiring / Agent Tool Inspector */}
        <aside className="hidden w-[400px] shrink-0 flex-col border-l border-border bg-card lg:flex">
          <div className="flex border-b border-border px-2 pt-2">
            {[
              { id: "stream", label: "Live Comms", badge: events.length },
              { id: "hr", label: "HR & Hiring", badge: stats.totalAgents },
              { id: "inspector", label: selectedAgentObj ? shortAgentName(selectedAgentObj.name) : "Agent Tools" }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRightTab(tab.id as any)}
                className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 px-2 py-2 text-xs font-semibold transition-colors ${
                  rightTab === tab.id
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
                {tab.badge !== undefined && (
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[9px]">{tab.badge}</span>
                )}
              </button>
            ))}
          </div>

          {rightTab === "stream" && (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex items-center justify-between border-b border-border bg-muted/25 px-3 py-2 text-[11px]">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Radio className="size-3.5 animate-pulse text-emerald-500" />
                  Live Office Movement & Comms
                </span>
                <button
                  type="button"
                  onClick={() => setRightTab("hr")}
                  className="font-semibold text-primary hover:underline"
                >
                  Org & Auto-HR
                </button>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto p-3">
                {[...events].reverse().map((evt, idx) => (
                  <div
                    key={evt.id || idx}
                    className={`rounded-xl border p-2.5 text-xs shadow-sm ${
                      evt.type === "agent_hired"
                        ? "border-emerald-500/40 bg-emerald-500/[0.07]"
                        : "border-border bg-background/80"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex min-w-0 items-center gap-1.5 font-semibold">
                        <Bot className="size-3.5 shrink-0 text-primary" />
                        <span className="truncate">{shortAgentName(evt.fromAgent?.name)}</span>
                        {evt.toAgent?.name && (
                          <>
                            <ArrowRight className="size-3 shrink-0 text-violet-500" />
                            <span className="truncate text-violet-700 dark:text-violet-300">
                              {shortAgentName(evt.toAgent.name)}
                            </span>
                          </>
                        )}
                      </div>
                      <span className="shrink-0 rounded-full border border-border bg-muted px-1.5 py-0.5 text-[9px] font-semibold">
                        {evt.action === "AGENT_ONBOARDED" ? "HIRED" : evt.durationMs ? `${evt.durationMs}ms` : evt.status || "LIVE"}
                      </span>
                    </div>
                    {evt.target && (
                      <p className="mt-0.5 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                        Target: {evt.target}
                      </p>
                    )}
                    {evt.summary && <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{evt.summary}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {rightTab === "hr" && (
            <div className="flex-1 space-y-4 overflow-y-auto p-3 text-xs">
              {/* Department Reporting Scorecard */}
              <div className="rounded-xl border border-border bg-background/80 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[10px] text-muted-foreground">
                    <Briefcase className="size-3.5 text-amber-500" />
                    Virtual Org & HR Scorecard
                  </span>
                  <Badge variant="outline" className="text-[10px]">
                    {allEnrichedAgents.length} Staff
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {WORKGROUP_ROOMS.map(r => {
                    const members = allEnrichedAgents.filter(a => a.workgroup === r.id)
                    const juniors = members.filter(m => m.tier === "JUNIOR").length
                    return (
                      <div key={r.id} className="rounded-lg border border-border/70 bg-card px-2 py-1.5">
                        <div className="truncate font-semibold">{r.id}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {members.filter(m => m.status === "ACTIVE").length}/{members.length} active · {juniors} jr
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Autonomous CEO AI Staffing Policy Monitor */}
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.05] p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-bold text-foreground">
                    <Sparkles className="size-4 text-amber-600 dark:text-amber-400" />
                    Autonomous CEO Staffing Engine
                  </span>
                  <Badge className="bg-emerald-600 text-[9px] text-white">SELF-MANAGED</Badge>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  CEO AI &amp; HR continuously monitor workload across NOC/Technical, Sales, Marketing, Support &amp; Reporting. When workload spikes or a new specialty tier is needed, CEO AI autonomously approves and creates Junior/Specialist agents—no manual user action needed.
                </p>
                {Array.isArray(hrOrg?.recentApprovals) && hrOrg.recentApprovals.filter((a: any) => a.approvalType === "AGENT_HIRE").length > 0 && (
                  <div className="mt-2.5 space-y-1.5 border-t border-amber-500/20 pt-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      Recent CEO Hiring Decisions
                    </p>
                    {hrOrg.recentApprovals
                      .filter((a: any) => a.approvalType === "AGENT_HIRE")
                      .slice(0, 4)
                      .map((ap: any) => (
                        <div key={ap.id} className="rounded-lg border border-border/70 bg-card px-2 py-1.5 text-[10px]">
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">#{ap.id} APPROVED:</span>{" "}
                          <span className="text-muted-foreground">{ap.reason}</span>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* Staff Directory with Pause / Activate */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Complete AI Roster & Reporting Lines
                </p>
                {allEnrichedAgents.map(a => (
                  <div
                    key={a.id || a.key}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/80 px-2.5 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-semibold">{a.name}</span>
                        <Badge variant="secondary" className="text-[8px]">{a.tier}</Badge>
                      </div>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {a.department} · Reports → {a.reportsToSlug || "Board"} · {a.tools?.length || 0} tools
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleAgentActive(a)}
                      title={a.status === "ACTIVE" ? "Pause Agent" : "Activate Agent"}
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                    >
                      {a.status === "ACTIVE" ? (
                        <PauseCircle className="size-4 text-emerald-500" />
                      ) : (
                        <PlayCircle className="size-4 text-amber-500" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {rightTab === "inspector" && (
            <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
              {selectedAgentObj ? (
                <>
                  <div className="rounded-xl border border-border bg-background p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold">{selectedAgentObj.name}</h3>
                        <p className="text-[11px] text-muted-foreground">
                          {selectedAgentObj.role} · {selectedAgentObj.department}
                        </p>
                      </div>
                      <Badge>{selectedAgentObj.tier}</Badge>
                    </div>
                    <p className="mt-2 rounded-lg bg-muted/40 p-2 text-[11px] text-foreground/90">
                      {selectedAgentObj.speechBubble}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2 text-[10px] text-muted-foreground">
                      <span>Reports to: <strong>{selectedAgentObj.reportsToSlug || "Executive"}</strong></span>
                      <span>·</span>
                      <span>{selectedAgentObj.opsCount} ops</span>
                      <span>·</span>
                      <span>{selectedAgentObj.deviceChecks} probes</span>
                    </div>
                  </div>

                  {/* NOC Infra Capability Highlight */}
                  {selectedAgentObj.workgroup === "Technical & NOC" && (
                    <div className="rounded-xl border border-sky-500/30 bg-sky-500/[0.05] p-3">
                      <p className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
                        Full NOC Access &amp; Autonomous Staffing
                      </p>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        Senior NOC holds full SSH, Telnet, Playwright, Switch, Firewall &amp; ESXi/VPS access, and automatically coordinates with CEO AI if additional Junior NOC specialists are required.
                      </p>
                    </div>
                  )}

                  {/* Enabled Tools Matrix */}
                  <div className="rounded-xl border border-border bg-background p-3">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Enabled Agent Tools ({selectedAgentObj.tools?.length || 0})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(selectedAgentObj.tools || []).map((t: string) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[10px]"
                        >
                          <HardDrive className="size-2.5 text-primary" />
                          {t}
                        </span>
                      ))}
                      {(!selectedAgentObj.tools || selectedAgentObj.tools.length === 0) && (
                        <span className="text-[11px] text-muted-foreground">Workspace collaboration tools active.</span>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-muted-foreground">
                  Click any animated agent character in the Virtual Office to inspect their live tools (SSH, Telnet, Playwright, Firewalls, Virtualization), reporting line, and tasks.
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Inline Studio Command Result Dock (stays inside Workforce Studio without opening /ai-agents/chat) */}
      {(studioReply || studioCommandBusy) && (
        <div className="border-t border-border bg-card/95 px-3 py-3 shadow-lg sm:px-4">
          <div className="mx-auto w-full max-w-5xl min-w-0 overflow-hidden rounded-xl border border-primary/30 bg-background p-3">
            <div className="flex min-w-0 items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2 text-xs font-bold">
                <Bot className="size-4 shrink-0 text-primary" />
                <span className="shrink-0">{studioCommandBusy ? "AI Workforce executing inline..." : `${studioReply?.agentName} Response`}</span>
                {(studioCommandBusy ? studioActivePrompt : studioReply?.prompt) && (
                  <span className="min-w-0 flex-1 truncate font-normal text-muted-foreground">
                    · &ldquo;{studioCommandBusy ? studioActivePrompt : studioReply?.prompt}&rdquo;
                  </span>
                )}
              </div>
              {!studioCommandBusy && (
                <button
                  type="button"
                  onClick={() => setStudioReply(null)}
                  className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            {studioReply && !studioCommandBusy && (
              <div className="mt-2 max-h-60 space-y-2 overflow-y-auto text-xs">
                <p className="whitespace-pre-wrap break-words leading-relaxed text-foreground/90">{studioReply.content}</p>
                {Array.isArray(studioReply.widgets) &&
                  studioReply.widgets.map((w: any, i: number) =>
                    w.type === "table" && Array.isArray(w.rows) ? (
                      <div key={i} className="overflow-x-auto rounded-lg border border-border">
                        <div className="border-b border-border bg-muted/40 px-2.5 py-1 text-[10px] font-bold uppercase">
                          {w.title}
                        </div>
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-muted/20 text-[10px] text-muted-foreground">
                            <tr>
                              {(w.columns || []).map((c: any) => (
                                <th key={c.key} className="px-2 py-1 font-semibold">{c.label}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {w.rows.slice(0, 25).map((row: any, rIdx: number) => (
                              <tr key={rIdx} className="border-t border-border/60">
                                {(w.columns || []).map((c: any) => (
                                  <td key={c.key} className="px-2 py-1 align-top font-mono text-[10px] whitespace-pre-wrap break-words">{row[c.key] ?? "—"}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : null
                  )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Command Bar (runs inline inside Studio without opening Chat) */}
      <footer className="border-t border-border bg-card px-4 py-2.5">
        <div className="mx-auto flex max-w-5xl items-center gap-2">
          <Sparkles className="size-4 shrink-0 text-primary" />
          {selectedAgentObj ? (
            <button
              type="button"
              onClick={() => setSelectedSlug(null)}
              title="Click to switch back to Role-Based Auto-Routing"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/20"
            >
              <span>{shortAgentName(selectedAgentObj.name)}</span>
              <X className="size-3" />
            </button>
          ) : (
            <span className="hidden shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 sm:inline-flex">
              Role Auto-Route
            </span>
          )}
          <input
            type="text"
            value={promptInput}
            onChange={e => setPromptInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter") submitCommand()
            }}
            placeholder={
              selectedAgentObj
                ? `Command ${selectedAgentObj.name} right here inside Workforce Studio (click badge to Auto-Route)...`
                : "Command the AI workforce by role right inside Studio (e.g. 'daily report mail', '103 ko ping', 'who is resting?')..."
            }
            className="h-9 flex-1 rounded-xl border border-border bg-background px-3 text-xs outline-none focus:border-primary"
          />
          <Button size="sm" onClick={submitCommand} disabled={!promptInput.trim() || studioCommandBusy} className="gap-1.5">
            <Send className="size-3.5" />
            {studioCommandBusy ? "Running..." : "Dispatch"}
          </Button>
          <NavbarLiveAudio
            label="Live Voice"
            selectedAgentName={selectedAgentObj?.name}
            selectedAgentSlug={selectedAgentObj?.slug}
            scope="workforce_office"
          />
        </div>
      </footer>
    </div>
  )
}
