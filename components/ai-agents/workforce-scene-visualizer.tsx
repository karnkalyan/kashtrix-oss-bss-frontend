"use client"

import { useMemo, useState } from "react"
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Gauge,
  Maximize2,
  MessageSquare,
  Network,
  Radio,
  Server,
  ShieldCheck,
  Sparkles,
  Wrench,
  XCircle
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export interface WorkforceAgentRef {
  id?: number
  name: string
  slug?: string
  role?: string
  department?: string
  avatar?: string
}

export interface WorkforceTraceEvent {
  id?: string
  conversationId?: number
  type:
    | "session_started"
    | "agent_communicating"
    | "agent_responded"
    | "device_testing"
    | "tool_running"
    | "tool_completed"
    | "session_completed"
    | string
  action?: string
  toolName?: string
  fromAgent?: WorkforceAgentRef | null
  toAgent?: WorkforceAgentRef | null
  target?: string | null
  summary?: string
  durationMs?: number
  status?: string
  timestamp?: string
}

interface WorkforceSceneVisualizerProps {
  events: WorkforceTraceEvent[]
  agents?: any[]
  isLive?: boolean
  workingAgent?: any
  mode?: "stage" | "inline"
  onClose?: () => void
  onOpenFullscreen?: () => void
  onQuickPrompt?: (prompt: string) => void
}

function shortName(name?: string) {
  if (!name) return "AI Agent"
  return name.replace(/\s*AI Agent$/i, "").replace(/\s*Agent$/i, "").trim() || name
}

function statusPillClasses(status?: string) {
  const s = String(status || "").toUpperCase()
  if (["COMPLETED", "APPROVED", "OK", "RESOLVED"].includes(s)) {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
  }
  if (["WORKING", "PENDING", "AWAITING_APPROVAL", "TESTING"].includes(s)) {
    return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
  }
  if (["FAILED", "ERROR", "REJECTED"].includes(s)) {
    return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
  }
  return "border-border bg-muted/60 text-muted-foreground"
}

function eventIcon(evt: WorkforceTraceEvent) {
  if (evt.type === "device_testing" || evt.action === "DEVICE_TEST") return <Server className="size-3.5 text-sky-600 dark:text-sky-400" />
  if (evt.action === "APPROVAL_REQUEST" || evt.action === "APPROVED") return <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
  if (evt.type === "agent_communicating" || evt.type === "agent_responded" || evt.action === "COLLABORATION") {
    return <MessageSquare className="size-3.5 text-violet-600 dark:text-violet-400" />
  }
  if (evt.status === "FAILED") return <XCircle className="size-3.5 text-rose-600 dark:text-rose-400" />
  if (evt.type === "session_completed" || evt.status === "COMPLETED") return <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
  return <Activity className="size-3.5 text-primary" />
}

/**
 * Animated SVG Multi-Agent Communication & Device Probe Canvas.
 * Renders Lead Agent <-> Specialist Agent(s) <-> Live Network/Device Target
 * with animated dashed signal lines and glowing packets moving via <animateMotion>.
 */
function AnimatedWorkforceCanvas({
  leadName,
  specialists,
  targetLabel,
  hasComms,
  hasDeviceTest,
  hasReply,
  isLive,
  activeCaption
}: {
  leadName: string
  specialists: Array<{ key: string; name: string; role: string; state: string }>
  targetLabel: string
  hasComms: boolean
  hasDeviceTest: boolean
  hasReply: boolean
  isLive: boolean
  activeCaption: string
}) {
  const spec = specialists[0] || { key: "noc", name: "NOC AI Agent", role: "Specialist", state: "idle" }
  const spec2 = specialists[1] || null
  const animateBeams = isLive || hasComms || hasDeviceTest

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-gradient-to-br from-slate-50 via-background to-violet-50/40 p-2.5 dark:from-slate-950/80 dark:via-background dark:to-violet-950/20">
      <svg viewBox="0 0 680 175" className="h-[155px] w-full select-none" role="img" aria-label="Animated AI Workforce Communication Graph">
        <defs>
          <linearGradient id="wf-beam-ask" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#7c3aed" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
          <linearGradient id="wf-beam-device" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
          <linearGradient id="wf-beam-reply" x1="100%" y1="0%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
          <filter id="wf-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle grid dots */}
        <pattern id="wf-dots" x="0" y="0" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="currentColor" opacity="0.09" />
        </pattern>
        <rect x="0" y="0" width="680" height="175" fill="url(#wf-dots)" />

        {/* PATH 1: Lead Agent -> Specialist Agent (Ask / Delegate) */}
        <path
          id="path-lead-spec"
          d="M 155 72 Q 245 36 330 72"
          fill="none"
          stroke={hasComms || isLive ? "url(#wf-beam-ask)" : "currentColor"}
          strokeOpacity={hasComms || isLive ? 0.85 : 0.2}
          strokeWidth={hasComms || isLive ? 2.5 : 1.5}
          strokeDasharray="6 5"
        >
          {animateBeams && <animate attributeName="stroke-dashoffset" from="22" to="0" dur="1.1s" repeatCount="indefinite" />}
        </path>
        {(hasComms || isLive) && (
          <circle r="4.5" fill="#7c3aed" filter="url(#wf-glow)">
            <animateMotion dur="1.35s" repeatCount="indefinite" path="M 155 72 Q 245 36 330 72" />
          </circle>
        )}

        {/* PATH 2: Specialist Agent -> Lead Agent (Report Back) */}
        <path
          id="path-spec-lead"
          d="M 330 98 Q 245 134 155 98"
          fill="none"
          stroke={hasReply ? "url(#wf-beam-reply)" : "currentColor"}
          strokeOpacity={hasReply ? 0.85 : 0.16}
          strokeWidth={hasReply ? 2.5 : 1.25}
          strokeDasharray="5 5"
        >
          {hasReply && <animate attributeName="stroke-dashoffset" from="20" to="0" dur="1.2s" repeatCount="indefinite" />}
        </path>
        {hasReply && (
          <circle r="4.5" fill="#10b981" filter="url(#wf-glow)">
            <animateMotion dur="1.5s" repeatCount="indefinite" path="M 330 98 Q 245 134 155 98" />
          </circle>
        )}

        {/* PATH 3: Specialist Agent -> Live Network / Device Probe */}
        <path
          id="path-spec-dev"
          d="M 420 72 Q 500 38 565 72"
          fill="none"
          stroke={hasDeviceTest ? "url(#wf-beam-device)" : "currentColor"}
          strokeOpacity={hasDeviceTest ? 0.9 : 0.18}
          strokeWidth={hasDeviceTest ? 2.5 : 1.5}
          strokeDasharray="6 4"
        >
          {hasDeviceTest && <animate attributeName="stroke-dashoffset" from="20" to="0" dur="0.9s" repeatCount="indefinite" />}
        </path>
        {hasDeviceTest && (
          <>
            <circle r="4.5" fill="#06b6d4" filter="url(#wf-glow)">
              <animateMotion dur="1.15s" repeatCount="indefinite" path="M 420 72 Q 500 38 565 72" />
            </circle>
            <path
              d="M 565 98 Q 500 132 420 98"
              fill="none"
              stroke="url(#wf-beam-reply)"
              strokeOpacity="0.7"
              strokeWidth="2"
              strokeDasharray="4 5"
            >
              <animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.1s" repeatCount="indefinite" />
            </path>
            <circle r="4" fill="#10b981" filter="url(#wf-glow)">
              <animateMotion dur="1.3s" repeatCount="indefinite" path="M 565 98 Q 500 132 420 98" />
            </circle>
          </>
        )}

        {/* Edge Labels */}
        <text x="242" y="34" textAnchor="middle" className="fill-violet-700 text-[10px] font-semibold dark:fill-violet-300">
          {hasComms ? "ASKING SPECIALIST" : "COORDINATING"}
        </text>
        <text x="242" y="142" textAnchor="middle" className="fill-emerald-700 text-[10px] font-semibold dark:fill-emerald-300">
          {hasReply ? "VERIFIED REPORT" : "RESPONSE"}
        </text>
        <text x="492" y="34" textAnchor="middle" className="fill-sky-700 text-[10px] font-semibold dark:fill-sky-300">
          {hasDeviceTest ? "TESTING LIVE DEVICE" : "DEVICE / OLT PROBE"}
        </text>

        {/* NODE 1: Lead Agent */}
        <g transform="translate(30, 48)">
          {isLive && (
            <rect x="-4" y="-4" width="134" height="78" rx="16" fill="none" stroke="#7c3aed" strokeWidth="2" opacity="0.45">
              <animate attributeName="opacity" values="0.65;0.15;0.65" dur="1.6s" repeatCount="indefinite" />
            </rect>
          )}
          <rect width="126" height="70" rx="13" className="fill-card stroke-primary" strokeWidth="1.75" />
          <circle cx="22" cy="24" r="10" className="fill-primary/15" />
          <circle cx="22" cy="24" r="4" className="fill-primary" />
          <text x="38" y="27" className="fill-foreground text-[12px] font-bold">
            {shortName(leadName).slice(0, 12)}
          </text>
          <text x="14" y="47" className="fill-muted-foreground text-[9.5px] font-medium">
            Lead Orchestrator
          </text>
          <text x="14" y="61" className="fill-emerald-600 text-[9px] font-semibold dark:fill-emerald-400">
            ● {isLive ? "COORDINATING" : "ACTIVE"}
          </text>
        </g>

        {/* NODE 2: Specialist Agent */}
        <g transform="translate(322, 48)">
          {(hasComms || isLive) && (
            <rect x="-4" y="-4" width="110" height="78" rx="16" fill="none" stroke="#6366f1" strokeWidth="2" opacity="0.45">
              <animate attributeName="opacity" values="0.7;0.15;0.7" dur="1.4s" repeatCount="indefinite" />
            </rect>
          )}
          <rect
            width="102"
            height="70"
            rx="13"
            className={hasComms ? "fill-violet-50 stroke-violet-500 dark:fill-violet-950/50" : "fill-card stroke-border"}
            strokeWidth="1.75"
          />
          <circle cx="20" cy="24" r="9" className="fill-violet-500/20" />
          <circle cx="20" cy="24" r="4" className="fill-violet-600 dark:fill-violet-400" />
          <text x="34" y="27" className="fill-foreground text-[11.5px] font-bold">
            {shortName(spec.name).slice(0, 10)}
          </text>
          <text x="12" y="47" className="fill-muted-foreground text-[9px] font-medium">
            {String(spec.role || "Specialist").slice(0, 14)}
          </text>
          <text x="12" y="61" className="fill-violet-700 text-[9px] font-semibold dark:fill-violet-300">
            ● {hasDeviceTest ? "PROBING" : hasComms ? "RESPONDING" : "STANDBY"}
          </text>
        </g>

        {/* Optional Second Specialist Pill */}
        {spec2 && (
          <g transform="translate(322, 130)">
            <rect width="102" height="28" rx="8" className="fill-card stroke-violet-400/60" strokeWidth="1.25" />
            <text x="51" y="17" textAnchor="middle" className="fill-foreground text-[9.5px] font-semibold">
              + {shortName(spec2.name).slice(0, 13)}
            </text>
          </g>
        )}

        {/* NODE 3: Live Device / Network Target */}
        <g transform="translate(556, 48)">
          {hasDeviceTest && (
            <rect x="-4" y="-4" width="114" height="78" rx="16" fill="none" stroke="#06b6d4" strokeWidth="2" opacity="0.55">
              <animate attributeName="opacity" values="0.8;0.15;0.8" dur="1.2s" repeatCount="indefinite" />
            </rect>
          )}
          <rect
            width="106"
            height="70"
            rx="13"
            className={hasDeviceTest ? "fill-sky-50 stroke-sky-500 dark:fill-sky-950/50" : "fill-card stroke-border"}
            strokeWidth="1.75"
          />
          <circle cx="20" cy="24" r="9" className="fill-sky-500/20" />
          <circle cx="20" cy="24" r="4" className="fill-sky-600 dark:fill-sky-400" />
          <text x="34" y="27" className="fill-foreground text-[11px] font-bold">
            Device
          </text>
          <text x="12" y="47" className="fill-sky-800 font-mono text-[9.5px] font-semibold dark:fill-sky-300">
            {String(targetLabel || "OLT · TR-069").slice(0, 14)}
          </text>
          <text x="12" y="61" className="fill-sky-700 text-[9px] font-semibold dark:fill-sky-300">
            ● {hasDeviceTest ? "LIVE PROBE" : "READY"}
          </text>
        </g>
      </svg>

      {/* Live Speech / Action Caption Bar */}
      <div className="mt-1 flex items-center gap-2 rounded-lg border border-primary/20 bg-card/90 px-2.5 py-1.5 text-[11px]">
        <Sparkles className={`size-3.5 shrink-0 text-primary ${isLive ? "animate-spin" : ""}`} />
        <span className="truncate font-medium text-foreground">{activeCaption}</span>
      </div>
    </div>
  )
}

export function WorkforceSceneVisualizer({
  events,
  agents = [],
  isLive = false,
  workingAgent = null,
  mode = "stage",
  onClose,
  onOpenFullscreen,
  onQuickPrompt
}: WorkforceSceneVisualizerProps) {
  const [expanded, setExpanded] = useState(mode === "stage")

  const metrics = useMemo(() => {
    const comms = events.filter(
      e =>
        e.type === "agent_communicating" ||
        e.type === "agent_responded" ||
        e.action === "COLLABORATION" ||
        e.action === "CONSULT" ||
        e.action === "CONSULT_REPLY" ||
        e.action === "APPROVAL_REQUEST" ||
        e.action === "DELEGATE"
    )
    const replies = events.filter(e => e.type === "agent_responded" || e.action === "CONSULT_REPLY" || e.action === "APPROVED")
    const deviceTests = events.filter(e => e.type === "device_testing" || e.action === "DEVICE_TEST")
    const completed = events.filter(e => e.type === "tool_completed" || e.type === "agent_responded")
    const succeeded = completed.filter(e => !["FAILED", "ERROR", "REJECTED"].includes(String(e.status || "").toUpperCase()))
    const durations = events.map(e => Number(e.durationMs || 0)).filter(d => d > 0)
    const avgMs = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0
    const successRate = completed.length ? Math.round((succeeded.length / completed.length) * 100) : 100

    const nodeMap = new Map<
      string,
      { key: string; name: string; role: string; state: "working" | "communicating" | "testing" | "done" | "idle"; hits: number }
    >()

    const upsert = (ref: WorkforceAgentRef | null | undefined, state: "working" | "communicating" | "testing" | "done" | "idle") => {
      if (!ref?.name) return
      const key = String(ref.slug || ref.name).toLowerCase()
      const existing = nodeMap.get(key)
      nodeMap.set(key, {
        key,
        name: ref.name,
        role: ref.role || ref.department || "Specialist",
        state,
        hits: (existing?.hits || 0) + (state === "idle" ? 0 : 1)
      })
    }

    if (workingAgent?.name && isLive) {
      upsert({ name: workingAgent.name, slug: workingAgent.slug, role: workingAgent.role }, "working")
    }

    for (const evt of events) {
      if (evt.fromAgent?.name) {
        const st =
          evt.type === "device_testing" || evt.action === "DEVICE_TEST"
            ? "testing"
            : evt.type === "agent_communicating" || evt.type === "agent_responded"
              ? "communicating"
              : evt.type === "session_completed" || evt.status === "COMPLETED"
                ? "done"
                : "working"
        upsert(evt.fromAgent, st)
      }
      if (evt.toAgent?.name) {
        upsert(evt.toAgent, evt.type === "agent_responded" ? "done" : "communicating")
      }
    }

    if (mode === "stage" && nodeMap.size < 5 && agents.length) {
      const prioritySlugs = ["ceo", "noc", "support", "billing", "manager", "marketing"]
      const sorted = [...agents]
        .filter(a => a.status === "ACTIVE")
        .sort((a, b) => {
          const ia = prioritySlugs.indexOf(String(a.slug || "").toLowerCase())
          const ib = prioritySlugs.indexOf(String(b.slug || "").toLowerCase())
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
        })
      for (const a of sorted.slice(0, 6)) {
        const key = String(a.slug || a.name).toLowerCase()
        if (!nodeMap.has(key)) {
          nodeMap.set(key, { key, name: a.name, role: a.department || a.role || "Workspace", state: "idle", hits: 0 })
        }
      }
    }

    const allNodes = [...nodeMap.values()]
    const leadNode = events.find(e => e.type === "session_started")?.fromAgent?.name || workingAgent?.name || allNodes[0]?.name || "CEO AI Agent"
    const leadKey = String(leadNode).toLowerCase()
    const specialists = allNodes.filter(n => n.name.toLowerCase() !== leadKey && n.key !== shortName(leadNode).toLowerCase())

    const latestEvent = events[events.length - 1] || null
    const latestDevice = [...deviceTests].reverse()[0] || events.find(e => e.target) || null
    const activeCaption = latestEvent
      ? `${shortName(latestEvent.fromAgent?.name)}${latestEvent.toAgent?.name ? ` → ${shortName(latestEvent.toAgent.name)}` : latestEvent.target ? ` → ${latestEvent.target}` : ""}: ${latestEvent.summary || "Working..."}`
      : "Ready — ask any customer, billing, or device issue to watch agents collaborate live."

    return {
      nodes: allNodes.slice(0, 8),
      leadNode,
      specialists,
      commsCount: comms.length,
      hasReply: replies.length > 0,
      deviceTestCount: deviceTests.length,
      successRate,
      avgMs,
      latestEvent,
      latestDevice,
      activeCaption
    }
  }, [events, agents, isLive, workingAgent, mode])

  // Inline Replay Card inside Chat Bubble
  if (mode === "inline") {
    if (!events.length) return null
    return (
      <div className="mt-3 overflow-hidden rounded-xl border border-border bg-muted/30 text-card-foreground">
        <button
          type="button"
          onClick={() => setExpanded(v => !v)}
          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-medium hover:bg-muted/60"
        >
          <span className="flex flex-wrap items-center gap-2">
            <Network className="size-3.5 text-primary" />
            <span>AI Workforce Execution Scene</span>
            <Badge variant="outline" className="text-[10px]">
              {metrics.nodes.length} agents
            </Badge>
            {metrics.commsCount > 0 && (
              <Badge variant="outline" className="border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-700 dark:text-violet-300">
                {metrics.commsCount} handshakes
              </Badge>
            )}
            {metrics.deviceTestCount > 0 && (
              <Badge variant="outline" className="border-sky-500/30 bg-sky-500/10 text-[10px] text-sky-700 dark:text-sky-300">
                {metrics.deviceTestCount} device probes
              </Badge>
            )}
            {metrics.avgMs > 0 && <span className="text-[10px] text-muted-foreground">{metrics.avgMs}ms avg</span>}
          </span>
          {expanded ? <ChevronUp className="size-3.5 text-muted-foreground" /> : <ChevronDown className="size-3.5 text-muted-foreground" />}
        </button>

        {expanded && (
          <div className="space-y-3 border-t border-border bg-card/70 p-3">
            <AnimatedWorkforceCanvas
              leadName={metrics.leadNode}
              specialists={metrics.specialists}
              targetLabel={metrics.latestDevice?.target || "Live Network / Device"}
              hasComms={metrics.commsCount > 0}
              hasDeviceTest={metrics.deviceTestCount > 0}
              hasReply={metrics.hasReply}
              isLive={false}
              activeCaption={metrics.activeCaption}
            />

            <div className="space-y-1.5">
              {events.map((evt, idx) => (
                <div key={evt.id || idx} className="flex items-start justify-between gap-2 rounded-lg border border-border/70 bg-background/80 px-2.5 py-1.5 text-[11px]">
                  <div className="flex min-w-0 items-start gap-2">
                    <span className="mt-0.5 shrink-0">{eventIcon(evt)}</span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1 font-medium text-foreground">
                        <span>{shortName(evt.fromAgent?.name)}</span>
                        {evt.toAgent?.name && (
                          <>
                            <ArrowRight className="size-3 text-muted-foreground" />
                            <span className="text-violet-700 dark:text-violet-300">{shortName(evt.toAgent.name)}</span>
                          </>
                        )}
                        {evt.target && !evt.toAgent?.name && (
                          <>
                            <ArrowRight className="size-3 text-sky-500" />
                            <span className="font-mono text-[10px] text-sky-700 dark:text-sky-300">{evt.target}</span>
                          </>
                        )}
                      </div>
                      {evt.summary && <p className="mt-0.5 text-muted-foreground">{evt.summary}</p>}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {evt.durationMs ? <span className="font-mono text-[10px] text-muted-foreground">{evt.durationMs}ms</span> : null}
                    <span className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${statusPillClasses(evt.status)}`}>
                      {evt.status || "OK"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  // Full Live Workforce Scene Stage (Dockable in AI Chat)
  return (
    <section className="border-b border-border bg-card/95 px-4 py-3 text-card-foreground shadow-sm">
      <div className="mx-auto max-w-5xl space-y-3">
        {/* Top Live Header + Performance KPIs */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className={`flex size-8 items-center justify-center rounded-xl border ${isLive ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : "border-primary/25 bg-primary/10 text-primary"}`}>
              <Network className={`size-4 ${isLive ? "animate-pulse" : ""}`} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-semibold tracking-tight">AI Workforce Live Scene</h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    isLive
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-border bg-muted text-muted-foreground"
                  }`}
                >
                  <span className={`size-1.5 rounded-full ${isLive ? "animate-ping bg-emerald-500" : "bg-emerald-500/70"}`} />
                  {isLive ? "AGENTS COMMUNICATING LIVE" : "WORKFORCE ONLINE · LIVE TELEMETRY"}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Live animated view of executive & specialist agents consulting each other, testing devices, and resolving issues.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px]">
              <Cpu className="size-3.5 text-primary" />
              <span className="text-muted-foreground">Active:</span>
              <span className="font-semibold">{agents.filter(a => a.status === "ACTIVE").length || metrics.nodes.length}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px]">
              <MessageSquare className="size-3.5 text-violet-600 dark:text-violet-400" />
              <span className="text-muted-foreground">Comms:</span>
              <span className="font-semibold">{metrics.commsCount}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px]">
              <Server className="size-3.5 text-sky-600 dark:text-sky-400" />
              <span className="text-muted-foreground">Device Probes:</span>
              <span className="font-semibold">{metrics.deviceTestCount}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px]">
              <Gauge className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-muted-foreground">Success:</span>
              <span className="font-semibold">{metrics.successRate}%</span>
              {metrics.avgMs > 0 && <span className="text-[10px] text-muted-foreground">· {metrics.avgMs}ms</span>}
            </div>
            {onOpenFullscreen && (
              <Button variant="default" size="sm" className="h-7 gap-1.5 px-2.5 text-xs" onClick={onOpenFullscreen}>
                <Maximize2 className="size-3" />
                Full Screen Studio
              </Button>
            )}
            {onClose && (
              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={onClose}>
                Hide
              </Button>
            )}
          </div>
        </div>

        {/* Animated SVG Graph + Live Event Log */}
        <div className="grid gap-3 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <AnimatedWorkforceCanvas
              leadName={metrics.leadNode}
              specialists={metrics.specialists}
              targetLabel={metrics.latestDevice?.target || "OLT · BNG · TR-069"}
              hasComms={metrics.commsCount > 0}
              hasDeviceTest={metrics.deviceTestCount > 0}
              hasReply={metrics.hasReply}
              isLive={isLive}
              activeCaption={metrics.activeCaption}
            />
          </div>

          <div className="flex flex-col rounded-xl border border-border bg-background p-3 lg:col-span-5">
            <div className="mb-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Radio className={`size-3 ${isLive ? "animate-pulse text-emerald-500" : "text-primary"}`} />
                Live Agent Comms & Device Log
              </span>
              <span>{events.length} events</span>
            </div>

            <div className="max-h-[155px] flex-1 space-y-1.5 overflow-y-auto pr-1">
              {events.length ? (
                [...events].reverse().map((evt, idx) => (
                  <div key={evt.id || idx} className="rounded-lg border border-border/70 bg-card px-2.5 py-1.5 text-[11px]">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="flex min-w-0 items-center gap-1.5 font-medium">
                        {eventIcon(evt)}
                        <span className="truncate">{shortName(evt.fromAgent?.name)}</span>
                        {evt.toAgent?.name && (
                          <>
                            <ArrowRight className="size-3 shrink-0 text-muted-foreground" />
                            <span className="truncate text-violet-700 dark:text-violet-300">{shortName(evt.toAgent.name)}</span>
                          </>
                        )}
                      </span>
                      <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${statusPillClasses(evt.status)}`}>
                        {evt.durationMs ? `${evt.durationMs}ms` : evt.status || "LIVE"}
                      </span>
                    </div>
                    {evt.summary && <p className="mt-0.5 line-clamp-2 text-[10px] text-muted-foreground">{evt.summary}</p>}
                  </div>
                ))
              ) : (
                <div className="flex h-32 flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
                  <p>Ask CEO or Support to check a device or customer issue to watch agents talk live.</p>
                  {onQuickPrompt && (
                    <div className="flex flex-wrap justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onQuickPrompt("ALCLB2C80672 check this device status")}
                        className="rounded-full border border-border bg-card px-2.5 py-1 text-[10px] font-medium text-foreground hover:bg-muted"
                      >
                        CEO → NOC: Test ALCLB2C80672
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickPrompt("check all agents performance and report me")}
                        className="rounded-full border border-border bg-card px-2.5 py-1 text-[10px] font-medium text-foreground hover:bg-muted"
                      >
                        All agents performance
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
