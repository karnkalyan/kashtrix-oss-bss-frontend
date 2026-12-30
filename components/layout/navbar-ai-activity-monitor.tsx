"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Bot,
  CheckCircle2,
  Clock,
  Headphones,
  Loader2,
  MessageSquareText,
  Mic,
  Phone,
  PhoneOff,
  Radio,
  RefreshCw,
  Trash2,
  User,
  Volume2,
  AlertCircle,
  X,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/api";
import { getWebSocketClient } from "@/lib/websocket-client";
import { toast } from "react-hot-toast";

interface TranscriptLine {
  id: string;
  role: "assistant" | "user" | "system";
  raw: string;
  text: string;
  at: string;
  source: "sip" | "live";
}

interface ActivityEvent {
  id: string;
  timestamp: string;
  type: string;
  fromAgent?: string;
  toAgent?: string;
  summary: string;
  status?: string;
  target?: string;
}

interface ActiveSipCall {
  callId: string;
  direction: string;
  remoteNumber: string;
  remoteName?: string;
  state: string;
  aiHandled?: boolean;
  aiAgentCall?: boolean;
  aiStatus?: string | null;
  aiObjective?: string | null;
  aiOutcome?: any;
  transcript?: Array<{ role: string; text: string; at?: string }>;
  startedAt?: string;
  answeredAt?: string | null;
  rxPkts?: number;
  txPkts?: number;
  rxLevel?: number;
  txLevel?: number;
}

interface RecentSipCall {
  callId: string;
  direction: string;
  remoteNumber: string;
  disposition: string;
  reason?: string;
  answered?: boolean;
  durationSec?: number;
  outcomeSummary?: string;
  aiOutcome?: any;
  transcript?: Array<{ role: string; text: string; at?: string }>;
  startedAt?: string;
  endedAt?: string;
}

function formatDuration(startedAt?: string | null) {
  if (!startedAt) return "00:00";
  const secs = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function NavbarAiActivityMonitor() {
  const [open, setOpen] = useState(false);
  const [rightTab, setRightTab] = useState<"live_work" | "all_events" | "recent_calls">("live_work");
  const [activeCall, setActiveCall] = useState<ActiveSipCall | null>(null);
  const [recentCalls, setRecentCalls] = useState<RecentSipCall[]>([]);
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [liveAiModel, setLiveAiModel] = useState<string>("");
  const [liveAiStatus, setLiveAiStatus] = useState<string>("idle");
  const [recordedOutcome, setRecordedOutcome] = useState<any>(null);
  const [, setTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  const appendTranscript = useCallback((roleRaw: string, rawInput: string, source: "sip" | "live") => {
    const rawStr = typeof rawInput === "string" ? rawInput : "";
    const trimmed = rawStr.trim();
    if (!trimmed || trimmed === "<noise>") return;
    const role: "assistant" | "user" | "system" =
      roleRaw === "system" ? "system" : /user|caller|customer/i.test(roleRaw) ? "user" : "assistant";

    setTranscript((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role && last.source === source && role !== "system") {
        const gap = Date.now() - new Date(last.at).getTime();
        if (gap < 8000) {
          const updated = [...prev];
          const nextRaw = `${last.raw}${rawStr}`;
          updated[updated.length - 1] = {
            ...last,
            raw: nextRaw,
            text: nextRaw.replace(/\s+/g, " ").trim(),
            at: new Date().toISOString(),
          };
          return updated;
        }
      }
      return [
        ...prev.slice(-119),
        { id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, role, raw: rawStr, text: trimmed, at: new Date().toISOString(), source },
      ];
    });
  }, []);

  const pushActivity = useCallback((evt: ActivityEvent) => {
    setEvents((prev) => {
      if (evt.id && prev.some((e) => e.id === evt.id)) return prev;
      return [evt, ...prev].slice(0, 100);
    });
  }, []);

  const syncSnapshot = useCallback(async () => {
    setRefreshing(true);
    try {
      const [sipRes, wfRes] = await Promise.all([
        apiRequest<any>("/asterisk/sip-client/status", { suppressToast: true }).catch(() => null),
        apiRequest<any>("/ai-agents/workforce/live", { suppressToast: true }).catch(() => null),
      ]);
      const sip = sipRes?.data || sipRes;
      if (sip && typeof sip === "object") {
        setActiveCall(sip.activeCall || null);
        if (Array.isArray(sip.recentCalls)) setRecentCalls(sip.recentCalls);
        if (sip.activeCall?.aiStatus) setLiveAiStatus(sip.activeCall.aiStatus);
        if (sip.activeCall?.aiOutcome) setRecordedOutcome(sip.activeCall.aiOutcome);
        if (Array.isArray(sip.activeCall?.transcript) && sip.activeCall.transcript.length > 0) {
          setTranscript(
            sip.activeCall.transcript.map((t: any, idx: number) => ({
              id: `init_${idx}_${t.at || idx}`,
              role: t.role === "system" ? "system" : /user|caller|customer/i.test(t.role || "") ? "user" : "assistant",
              raw: String(t.raw || t.text || ""),
              text: String(t.text || ""),
              at: t.at || new Date().toISOString(),
              source: "sip" as const,
            }))
          );
        }
      }
      const wfEvents = wfRes?.data?.events || wfRes?.events;
      if (Array.isArray(wfEvents)) {
        setEvents(
          wfEvents
            .slice(-80)
            .reverse()
            .map((e: any) => ({
              id: e.id || `wf_${e.timestamp}_${Math.random()}`,
              timestamp: e.timestamp || new Date().toISOString(),
              type: e.type || e.action || "activity",
              fromAgent: e.fromAgent?.name || e.fromAgent?.slug || "AI Agent",
              toAgent: e.toAgent?.name || e.toAgent?.slug || undefined,
              summary: e.summary || e.message || e.action || "Working...",
              status: e.status || "ACTIVE",
              target: e.target || undefined,
            }))
        );
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void syncSnapshot();
  }, [syncSnapshot]);

  useEffect(() => {
    if (!activeCall) return;
    const timer = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(timer);
  }, [activeCall]);

  useEffect(() => {
    const ws = getWebSocketClient();
    if (!ws) return;
    if (!ws.isConnected?.()) ws.connect().catch(() => undefined);

    const onSipState = (state: any) => {
      if (!state) return;
      setActiveCall((prev) => {
        if (state.activeCall && prev?.callId !== state.activeCall.callId) {
          setTranscript([]);
          setRecordedOutcome(null);
        }
        return state.activeCall || null;
      });
      if (Array.isArray(state.recentCalls)) setRecentCalls(state.recentCalls);
      if (state.activeCall?.aiStatus) setLiveAiStatus(state.activeCall.aiStatus);
      if (!state.activeCall) setLiveAiStatus("idle");
    };

    const onSipAiStatus = (st: any) => {
      if (st?.status) setLiveAiStatus(st.status);
      if (st?.model) setLiveAiModel(String(st.model).replace(/^models\//, ""));
      pushActivity({
        id: `sip_st_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        timestamp: new Date().toISOString(),
        type: "voice_status",
        fromAgent: "Voice AI Agent",
        summary: `Voice engine ${st?.status || "update"}${st?.message ? ` — ${st.message}` : ""}${st?.model ? ` (${String(st.model).replace(/^models\//, "")})` : ""}`,
        status: st?.status === "error" ? "FAILED" : "ACTIVE",
      });
    };

    const onSipAiTranscript = (tr: any) => {
      if (tr?.text) appendTranscript(tr.role || "assistant", tr.text, "sip");
    };

    const onSipAiOutcome = (outcome: any) => {
      setRecordedOutcome(outcome);
      pushActivity({
        id: `sip_out_${Date.now()}`,
        timestamp: new Date().toISOString(),
        type: "call_outcome",
        fromAgent: "Voice AI Agent",
        summary: `Outcome recorded: ${outcome?.summary || outcome?.customerFeedback || "Captured"}`,
        status: "COMPLETED",
        target: outcome?.remoteNumber,
      });
    };

    const onSipEnded = (summary: any) => {
      setActiveCall(null);
      setLiveAiStatus("idle");
      if (summary) {
        setRecentCalls((prev) => [summary, ...prev.filter((c) => c.callId !== summary.callId)].slice(0, 20));
        pushActivity({
          id: `sip_end_${summary.callId || Date.now()}`,
          timestamp: new Date().toISOString(),
          type: "call_ended",
          fromAgent: "Voice AI Agent",
          summary: summary.outcomeSummary || `Call ended (${summary.disposition})`,
          status: summary.answered ? "COMPLETED" : "ATTENTION",
          target: summary.remoteNumber,
        });
      }
    };

    const onGeminiStatus = (st: any) => {
      if (st?.status) setLiveAiStatus(st.status);
      if (st?.model) setLiveAiModel(String(st.model).replace(/^models\//, ""));
    };

    const onGeminiTranscript = (tr: any) => {
      if (tr?.text) appendTranscript(tr.role || "assistant", tr.text, "live");
    };

    const onWorkforceEvent = (e: any) => {
      if (!e || typeof e !== "object") return;
      pushActivity({
        id: e.id || `wf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        timestamp: e.timestamp || new Date().toISOString(),
        type: e.type || e.action || "workforce",
        fromAgent: e.fromAgent?.name || e.fromAgent?.slug || "AI Agent",
        toAgent: e.toAgent?.name || e.toAgent?.slug || undefined,
        summary: e.summary || e.action || "Processing...",
        status: e.status || "ACTIVE",
        target: e.target || undefined,
      });
    };

    const onAutoChat = (payload: any) => {
      if (!payload?.message?.content) return;
      pushActivity({
        id: `chat_${payload.message.id || Date.now()}`,
        timestamp: new Date().toISOString(),
        type: "chat_update",
        fromAgent: "AI Workforce",
        summary: payload.toastTitle || String(payload.message.content).slice(0, 140),
        status: "COMPLETED",
      });
    };

    ws.on("sip.state", onSipState);
    ws.on("sip.ai.status", onSipAiStatus);
    ws.on("sip.ai.transcript", onSipAiTranscript);
    ws.on("sip.ai.outcome", onSipAiOutcome);
    ws.on("sip.call.ended", onSipEnded);
    ws.on("gemini.live.status", onGeminiStatus);
    ws.on("gemini.live.transcript", onGeminiTranscript);
    ws.on("ai.workforce.event", onWorkforceEvent);
    ws.on("ai.chat.auto_message", onAutoChat);

    return () => {
      ws.off("sip.state", onSipState);
      ws.off("sip.ai.status", onSipAiStatus);
      ws.off("sip.ai.transcript", onSipAiTranscript);
      ws.off("sip.ai.outcome", onSipAiOutcome);
      ws.off("sip.call.ended", onSipEnded);
      ws.off("gemini.live.status", onGeminiStatus);
      ws.off("gemini.live.transcript", onGeminiTranscript);
      ws.off("ai.workforce.event", onWorkforceEvent);
      ws.off("ai.chat.auto_message", onAutoChat);
    };
  }, [appendTranscript, pushActivity]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript, open]);

  const handleTakeOver = async () => {
    try {
      await apiRequest("/asterisk/sip-client/ai-takeover", { method: "POST", body: "{}" });
      toast.success("Taken over call from AI");
    } catch (err: any) {
      toast.error(err?.message || "Failed to take over call");
    }
  };

  const handleHangup = async () => {
    try {
      await apiRequest("/asterisk/sip-client/hangup", { method: "POST", body: "{}" });
      toast.success("Call ended");
    } catch (err: any) {
      toast.error(err?.message || "Failed to hang up");
    }
  };

  const liveWorkEvents = useMemo(
    () =>
      events.filter(
        (e) =>
          String(e.status || "").toUpperCase() !== "RESTING" &&
          !/on standby|rest position/i.test(e.summary || "")
      ),
    [events]
  );

  const visibleEvents = rightTab === "live_work" ? liveWorkEvents : events;
  const isLiveActive = Boolean(activeCall) || liveAiStatus === "ready" || liveAiStatus === "processing";
  const rxLevel = Math.max(0, Math.min(100, Number(activeCall?.rxLevel || 0)));
  const txLevel = Math.max(0, Math.min(100, Number(activeCall?.txLevel || 0)));

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setOpen(true);
          void syncSnapshot();
        }}
        title="Live AI Command Center & Call Monitor"
        className={`relative h-8 shrink-0 gap-1.5 rounded-xl px-2.5 text-xs font-semibold shadow-sm transition-all ${
          activeCall
            ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
            : "border-border/70 bg-card text-foreground hover:bg-accent"
        }`}
      >
        <Activity className={`h-3.5 w-3.5 ${isLiveActive ? "text-emerald-500 animate-pulse" : "text-primary"}`} />
        <span className="hidden xl:inline">AI Live</span>
        {activeCall && (
          <span className="flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[1220px] w-[96vw] h-[88vh] max-h-[860px] flex flex-col p-0 gap-0 overflow-hidden [&>button]:hidden">
          {/* Clean Padded Modal Header with Explicit Close Button */}
          <div className="flex items-center justify-between gap-4 border-b bg-card px-6 py-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                  activeCall
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "border-primary/20 bg-primary/10 text-primary"
                }`}
              >
                <Radio className={`h-5 w-5 ${activeCall ? "animate-pulse" : ""}`} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <DialogTitle className="text-base font-bold tracking-tight">
                    Live AI Command Center & Call Monitor
                  </DialogTitle>
                  {activeCall ? (
                    <Badge className="bg-emerald-600 text-white text-[10px] px-2 py-0.5">LIVE CALL</Badge>
                  ) : (
                    <Badge variant="outline" className="text-[10px] px-2 py-0.5">MONITORING</Badge>
                  )}
                </div>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5 truncate">
                  Real-time streaming voice transcript, live caller/AI audio meters, and autonomous AI agent operations.
                </DialogDescription>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button variant="outline" size="sm" className="h-9 gap-1.5 px-3 text-xs" onClick={syncSnapshot} disabled={refreshing}>
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                Refresh
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9 rounded-lg"
                onClick={() => setOpen(false)}
                aria-label="Close Live AI Monitor"
                title="Close"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Spacious 2-Column Split Live Workspace */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x overflow-hidden bg-background">
            {/* LEFT PANEL (7 cols): Live Voice Call Telemetry + Audio Meters + Live Streaming Transcript */}
            <div className="lg:col-span-7 flex flex-col min-h-0 overflow-hidden">
              {/* Call Telemetry Header */}
              <div className="border-b bg-muted/25 px-6 py-4 space-y-3 shrink-0">
                {activeCall ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          <Phone className="h-4 w-4" />
                        </span>
                        <span className="font-bold text-sm font-mono">
                          {activeCall.remoteName && activeCall.remoteName !== activeCall.remoteNumber
                            ? `${activeCall.remoteName} (${activeCall.remoteNumber})`
                            : activeCall.remoteNumber}
                        </span>
                        <Badge variant="secondary" className="text-[10px] uppercase">{activeCall.state}</Badge>
                        <Badge variant="outline" className="text-[11px] font-mono">
                          <Clock className="h-3 w-3 mr-1" />
                          {formatDuration(activeCall.answeredAt || activeCall.startedAt)}
                        </Badge>
                        {activeCall.aiHandled && (
                          <Badge className="bg-indigo-600 text-white text-[10px]">AI: {liveAiStatus}</Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {activeCall.aiHandled && (
                          <Button size="sm" variant="outline" className="h-8 gap-1.5 px-3 text-xs" onClick={handleTakeOver}>
                            <Headphones className="h-3.5 w-3.5" />
                            Take Over
                          </Button>
                        )}
                        <Button size="sm" variant="destructive" className="h-8 gap-1.5 px-3 text-xs" onClick={handleHangup}>
                          <PhoneOff className="h-3.5 w-3.5" />
                          Hang Up
                        </Button>
                      </div>
                    </div>

                    {/* Live Audio Level Meters (Customer RX vs AI TX) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="rounded-lg border bg-card px-3 py-2 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="flex items-center gap-1.5 font-semibold text-foreground">
                            <Mic className="h-3.5 w-3.5 text-emerald-500" />
                            Customer Audio (RX)
                          </span>
                          <span className="font-mono text-muted-foreground">
                            {rxLevel}% · {activeCall.rxPkts ?? 0} pkts
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-150"
                            style={{ width: `${Math.max(rxLevel, rxLevel > 0 ? 6 : 0)}%` }}
                          />
                        </div>
                      </div>

                      <div className="rounded-lg border bg-card px-3 py-2 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="flex items-center gap-1.5 font-semibold text-foreground">
                            <Volume2 className="h-3.5 w-3.5 text-indigo-500" />
                            AI Voice Output (TX)
                          </span>
                          <span className="font-mono text-muted-foreground">
                            {txLevel}% · {activeCall.txPkts ?? 0} pkts
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-indigo-500 transition-all duration-150"
                            style={{ width: `${Math.max(txLevel, txLevel > 0 ? 6 : 0)}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      {activeCall.aiObjective ? (
                        <p className="truncate max-w-full">
                          <span className="font-semibold text-foreground">Objective:</span> {activeCall.aiObjective}
                        </p>
                      ) : <span />}
                      {liveAiModel && <span className="font-mono shrink-0">{liveAiModel}</span>}
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-sm">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <Phone className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="font-semibold text-foreground">No Active Phone Call</div>
                        <p className="text-xs text-muted-foreground">
                          Start an AI voice call from Manager AI chat or Softphone to monitor audio & live transcription here.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Transcript Subheader */}
              <div className="flex items-center justify-between border-b bg-card px-6 py-2.5 shrink-0">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span>Live Conversation Transcript</span>
                  <Badge variant="secondary" className="text-[10px]">{transcript.length}</Badge>
                </div>
                {transcript.length > 0 && (
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] gap-1 text-muted-foreground" onClick={() => setTranscript([])}>
                    <Trash2 className="h-3 w-3" /> Clear
                  </Button>
                )}
              </div>

              {/* Streaming Transcript Area */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3.5">
                {recordedOutcome && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs space-y-1.5">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      Recorded Call Outcome
                    </div>
                    {recordedOutcome.summary && <p><span className="font-semibold">Summary:</span> {recordedOutcome.summary}</p>}
                    {recordedOutcome.customerFeedback && <p><span className="font-semibold">Customer Said:</span> &ldquo;{recordedOutcome.customerFeedback}&rdquo;</p>}
                    {recordedOutcome.internetWorking && recordedOutcome.internetWorking !== "unknown" && (
                      <p><span className="font-semibold">Internet Status:</span> {recordedOutcome.internetWorking}</p>
                    )}
                  </div>
                )}

                {transcript.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full min-h-[240px] text-center text-muted-foreground space-y-2.5 px-6">
                    <Volume2 className="h-11 w-11 opacity-25" />
                    <p className="text-sm font-semibold text-foreground/80">Waiting for live voice conversation...</p>
                    <p className="text-xs max-w-md leading-relaxed">
                      Every word spoken by the AI Voice Agent and the Customer appears here in real time, along with live audio RX/TX meters above.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {transcript.map((line) => (
                      <div key={line.id} className={`flex ${line.role === "user" ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
                            line.role === "user"
                              ? "rounded-br-sm bg-primary text-primary-foreground"
                              : line.role === "system"
                              ? "rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs"
                              : "rounded-bl-sm border bg-card text-foreground"
                          }`}
                        >
                          <div className="flex items-center gap-2 text-[10px] opacity-80 mb-1.5 font-bold uppercase tracking-wide">
                            {line.role === "user" ? <User className="h-3 w-3" /> : <Bot className="h-3 w-3" />}
                            <span>{line.role === "user" ? "Customer" : line.role === "system" ? "System" : "AI Voice Agent"}</span>
                            <span className="ml-auto font-mono">
                              {new Date(line.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                            </span>
                          </div>
                          <div className="whitespace-pre-wrap leading-relaxed">{line.text}</div>
                        </div>
                      </div>
                    ))}
                    <div ref={transcriptEndRef} />
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT PANEL (5 cols): Live AI Agent Activity Stream & Recent Calls */}
            <div className="lg:col-span-5 flex flex-col min-h-0 overflow-hidden bg-muted/10">
              {/* Right Panel Tabs */}
              <div className="flex items-center gap-1.5 border-b bg-card px-4 py-3 shrink-0">
                <Button
                  size="sm"
                  variant={rightTab === "live_work" ? "default" : "ghost"}
                  className="h-8 px-3 text-xs gap-1.5"
                  onClick={() => setRightTab("live_work")}
                >
                  <Bot className="h-3.5 w-3.5" />
                  Live Work ({liveWorkEvents.length})
                </Button>
                <Button
                  size="sm"
                  variant={rightTab === "all_events" ? "default" : "ghost"}
                  className="h-8 px-3 text-xs"
                  onClick={() => setRightTab("all_events")}
                >
                  All ({events.length})
                </Button>
                <Button
                  size="sm"
                  variant={rightTab === "recent_calls" ? "default" : "ghost"}
                  className="h-8 px-3 text-xs gap-1.5"
                  onClick={() => setRightTab("recent_calls")}
                >
                  <MessageSquareText className="h-3.5 w-3.5" />
                  Calls ({recentCalls.length})
                </Button>
              </div>

              {/* Right Panel Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {rightTab !== "recent_calls" ? (
                  visibleEvents.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground space-y-2 px-4">
                      <Bot className="h-9 w-9 opacity-25" />
                      <p className="text-xs font-medium">No active AI agent tasks right now.</p>
                      <p className="text-[11px]">Tool calls, diagnostics, and Manager/CEO decisions stream here live.</p>
                    </div>
                  ) : (
                    visibleEvents.map((evt) => (
                      <div key={evt.id} className="rounded-xl border bg-card p-3.5 shadow-xs space-y-1.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 font-semibold leading-snug">
                            <span className="text-primary">{evt.fromAgent || "AI Agent"}</span>
                            {evt.toAgent && (
                              <>
                                <span className="text-muted-foreground">→</span>
                                <span className="text-indigo-600 dark:text-indigo-400">{evt.toAgent}</span>
                              </>
                            )}
                            {evt.target && (
                              <Badge variant="outline" className="text-[10px] font-mono px-1.5 py-0">
                                {evt.target}
                              </Badge>
                            )}
                          </div>
                          <Badge
                            variant={evt.status === "FAILED" ? "destructive" : evt.status === "COMPLETED" ? "default" : "secondary"}
                            className="text-[10px] shrink-0"
                          >
                            {evt.status === "WORKING" && <Loader2 className="h-2.5 w-2.5 animate-spin mr-1" />}
                            {evt.status === "FAILED" && <AlertCircle className="h-2.5 w-2.5 mr-1" />}
                            {evt.status || "LIVE"}
                          </Badge>
                        </div>
                        <p className="text-foreground/85 leading-relaxed">{evt.summary}</p>
                        <div className="text-[10px] font-mono text-muted-foreground">
                          {new Date(evt.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                        </div>
                      </div>
                    ))
                  )
                ) : recentCalls.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground space-y-2">
                    <Phone className="h-9 w-9 opacity-25" />
                    <p className="text-xs font-medium">No recent SIP/AI calls in this session yet.</p>
                  </div>
                ) : (
                  recentCalls.map((c) => (
                    <div key={c.callId} className="rounded-xl border bg-card p-3.5 text-xs space-y-2 shadow-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-semibold">
                          <Phone className="h-3.5 w-3.5 text-primary" />
                          <span className="font-mono">{c.remoteNumber}</span>
                          <Badge variant={c.answered ? "default" : "destructive"} className="text-[10px]">
                            {c.disposition || (c.answered ? "ANSWERED" : "NO_ANSWER")}
                          </Badge>
                          <span className="text-muted-foreground font-mono">{c.durationSec || 0}s</span>
                        </div>
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {c.endedAt ? new Date(c.endedAt).toLocaleTimeString() : ""}
                        </span>
                      </div>
                      {c.outcomeSummary && <p className="text-muted-foreground leading-relaxed">{c.outcomeSummary}</p>}
                      {Array.isArray(c.transcript) && c.transcript.length > 0 && (
                        <div className="rounded-lg bg-muted/40 p-2.5 space-y-1.5 border">
                          {c.transcript.slice(-6).map((t, idx) => (
                            <div key={idx} className="text-[11px] leading-relaxed">
                              <span className="font-semibold">{/user|caller|customer/i.test(t.role) ? "Customer" : "AI"}:</span>{" "}
                              <span>{t.text}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
