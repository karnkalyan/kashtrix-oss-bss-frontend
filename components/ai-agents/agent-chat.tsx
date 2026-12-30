"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Activity, Bot, CheckCircle2, ClipboardList, Clock3, Layers, Maximize2, Network, PanelRightClose, Plus, RotateCcw, Send, ShieldCheck, Sparkles, StopCircle, Terminal, Ticket, Users, Wrench } from "lucide-react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "react-hot-toast"
import { AgentAvatar } from "./agent-avatar"
import { VisiAgentStage } from "./visi-agent-stage"
import { WorkforceSceneVisualizer, type WorkforceTraceEvent } from "./workforce-scene-visualizer"
import { AiWorkforceStudio } from "./ai-workforce-studio"
import { getWebSocketClient } from "@/lib/websocket-client"
import { AiAgentApprovalsAPI, AiAgentConversationsAPI, AiAgentsAPI, type AgentMessage } from "@/lib/api/ai-agent"

type Agent = any

export function AgentChat({ initialAgentId }: { initialAgentId?: string }) {
  const [agents, setAgents] = useState<Agent[]>([])
  const [conversations, setConversations] = useState<any[]>([])
  const [agentId, setAgentId] = useState(initialAgentId || "auto")
  const [conversationId, setConversationId] = useState<number | null>(null)
  const [messages, setMessages] = useState<AgentMessage[]>([])
  const [conversationContext, setConversationContext] = useState<any>(null)
  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [contextOpen, setContextOpen] = useState(true)
  const [sceneOpen, setSceneOpen] = useState(true)
  const [studioOpen, setStudioOpen] = useState(false)
  const [liveWorkforceEvents, setLiveWorkforceEvents] = useState<WorkforceTraceEvent[]>([])
  const [workingAgent, setWorkingAgent] = useState<Agent | null>(null)
  const [workOpen, setWorkOpen] = useState(false)
  const [workMode, setWorkMode] = useState<"task" | "ticket">("task")
  const [workAgentId, setWorkAgentId] = useState("")
  const [workTitle, setWorkTitle] = useState("")
  const [workDescription, setWorkDescription] = useState("")
  const [workPriority, setWorkPriority] = useState("MEDIUM")
  const [savingWork, setSavingWork] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const requestControllerRef = useRef<AbortController | null>(null)
  const conversationIdRef = useRef<number | null>(conversationId)
  conversationIdRef.current = conversationId
  const agent = agents.find(a => String(a.id) === agentId) || agents.find(a => a.slug === "manager") || agents[0]
  const latestAssistant = [...messages].reverse().find(message => message.role === "assistant")
  const memoryState = (latestAssistant?.structuredData as any)?.memory
  const canViewDebug = /admin/i.test(String((latestAssistant?.structuredData as any)?.userRole || ""))

  const load = async () => {
    try {
      const [agentResponse, conversationResponse, liveSnap] = await Promise.all([
        AiAgentsAPI.list(),
        AiAgentConversationsAPI.list(),
        AiAgentsAPI.workforceLive().catch(() => null)
      ])
      setAgents(agentResponse.data || [])
      setConversations(conversationResponse.data || [])
      if (Array.isArray(liveSnap?.data?.events) && liveSnap.data.events.length) {
        setLiveWorkforceEvents(liveSnap.data.events.slice(-40))
      }
      if (initialAgentId) {
        const found = (agentResponse.data || []).find((item: any) => String(item.id) === initialAgentId || item.slug === initialAgentId)
        if (found) setAgentId(String(found.id))
      }
      const queuedRaw = window.sessionStorage.getItem("kashtrix-workforce-queued-prompt")
      if (queuedRaw) {
        window.sessionStorage.removeItem("kashtrix-workforce-queued-prompt")
        try {
          const parsed = JSON.parse(queuedRaw)
          if (parsed?.prompt) {
            if (parsed.targetAgentId) setAgentId(String(parsed.targetAgentId))
            setTimeout(() => send(String(parsed.prompt)), 150)
            return
          }
        } catch {}
      }
      const rememberedId = Number(window.localStorage.getItem("kashtrix-ai-conversation-id") || 0)
      const remembered = (conversationResponse.data || []).find((item: any) => item.id === rememberedId)
      if (remembered) await openConversation(remembered)
    } catch (error: any) {
      toast.error(error?.message || "Could not load AI Agents. Please ensure the backend is running.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setStudioOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  useEffect(() => {
    const ws = getWebSocketClient()
    if (!ws) return
    if (!ws.isConnected?.()) {
      ws.connect().catch(() => undefined)
    }
    const handleWorkforceEvent = (evt: WorkforceTraceEvent) => {
      if (!evt || typeof evt !== "object") return
      setLiveWorkforceEvents(prev => {
        if (evt.id && prev.some(item => item.id === evt.id)) return prev
        return [...prev.slice(-39), evt]
      })
    }
    ws.on("ai.workforce.event", handleWorkforceEvent)
    const handleAutoChatMessage = (payload: any) => {
      if (!payload?.message) return
      const targetConvId = Number(payload.conversationId || 0)
      const activeConvId = conversationIdRef.current
      if (activeConvId && targetConvId && targetConvId !== activeConvId) return
      setMessages(current => {
        if (current.some(item => item.id === payload.message.id)) return current
        return [...current, payload.message]
      })
      toast.success(payload.toastTitle || "Live ticket update from NOC AI Agent")
    }
    ws.on("ai.chat.auto_message", handleAutoChatMessage)
    return () => {
      ws.off("ai.workforce.event", handleWorkforceEvent)
      ws.off("ai.chat.auto_message", handleAutoChatMessage)
    }
  }, [])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }) }, [messages, sending])
  useEffect(() => {
    if (!conversationId || !["AWAITING_APPROVAL", "APPROVED", "EXECUTING"].includes(conversationContext?.pendingAction?.status)) return
    const timer = window.setInterval(() => { AiAgentConversationsAPI.context(conversationId).then(result => setConversationContext(result.data)).catch(() => undefined) }, 3000)
    return () => window.clearInterval(timer)
  }, [conversationId, conversationContext?.pendingAction?.status])

  const openConversation = async (conversation: any) => {
    setConversationId(conversation.id)
    setAgentId(String(conversation.agentId))
    const [messageResult, contextResult] = await Promise.all([AiAgentConversationsAPI.messages(conversation.id), AiAgentConversationsAPI.context(conversation.id)])
    setMessages(messageResult.data)
    setConversationContext(contextResult.data)
    window.localStorage.setItem("kashtrix-ai-conversation-id", String(conversation.id))
  }

  const newConversation = () => {
    setConversationId(null)
    setMessages([])
    setConversationContext(null)
    setAgentId("auto")
    window.localStorage.removeItem("kashtrix-ai-conversation-id")
  }

  const send = async (override?: string) => {
    const content = (typeof override === "string" ? override : text).trim()
    if (!content || sending) return
    const optimistic: any = { id: -Date.now(), role: "user", senderType: "USER", content, createdAt: new Date().toISOString() }
    setMessages(current => [...current, optimistic])
    setText("")
    setSending(true)
    setLiveWorkforceEvents([{
      id: `local_start_${Date.now()}`,
      type: "session_started",
      action: "ANALYZING",
      fromAgent: { name: (agentId === "auto" ? "Manager AI" : agent?.name) || "AI Agent", slug: agent?.slug || "manager", role: agent?.role || "Coordinator" },
      summary: `Analyzing request: "${content.slice(0, 120)}"`,
      status: "WORKING",
      timestamp: new Date().toISOString()
    }])
    const controller = new AbortController()
    requestControllerRef.current = controller

    try {
      if (conversationId) {
        setWorkingAgent(agent || null)
      } else {
        const routedPreview = await AiAgentConversationsAPI.routeIntent(content, agentId === "auto" ? undefined : Number(agentId)).catch(() => null)
        if (routedPreview?.data?.agent) setWorkingAgent(routedPreview.data.agent)
      }
      let id = conversationId
      const isAutoRouting = agentId === "auto"
      if (!id) {
        const created = await AiAgentConversationsAPI.create(isAutoRouting ? undefined : Number(agentId), content.slice(0, 100), content)
        id = created.data.id
        setConversationId(id)
        window.localStorage.setItem("kashtrix-ai-conversation-id", String(id))
      }

      const result = await AiAgentConversationsAPI.send(id, content, [], {
        chatId: String(id), conversationId: id, selectedAgentId: isAutoRouting ? undefined : Number(agentId),
        autoRoute: isAutoRouting,
        parentMessageId: messages.length ? messages[messages.length - 1].id : undefined,
        currentRoute: window.location.pathname,
        selectedContext: { customerId: conversationContext?.selectedCustomerId, deviceId: conversationContext?.selectedDeviceId, ticketId: conversationContext?.selectedTicketId, nasId: conversationContext?.selectedNasId, pendingActionId: conversationContext?.pendingAction?.id }
      }, controller.signal)
      // Do NOT overwrite agentId ("auto") with a specialist ID so subsequent questions dynamically route by role!
      if ((result.data as any).agent) setWorkingAgent((result.data as any).agent)
      const returnedTrace = (result.data.assistant?.structuredData as any)?.workforceTrace
      if (Array.isArray(returnedTrace) && returnedTrace.length) {
        setLiveWorkforceEvents(returnedTrace)
      }
      setMessages(current => [...current.filter(item => item.id !== optimistic.id), result.data.userMessage, result.data.assistant])
      if ((result.data as any).conversationState) setConversationContext((result.data as any).conversationState)
      else setConversationContext((await AiAgentConversationsAPI.context(id)).data)
      setConversations((await AiAgentConversationsAPI.list()).data)
    } catch (error: any) {
      if (error?.name === "AbortError") setMessages(current => current.filter(item => item.id !== optimistic.id))
      else setMessages(current => [...current, { ...optimistic, id: -Date.now() - 1, role: "assistant", senderType: "AGENT", content: `I'm sorry, I couldn't complete that just yet. ${error.message || "Please try again in a moment."}` }])
    } finally {
      setSending(false)
      setWorkingAgent(null)
      requestControllerRef.current = null
    }
  }

  const decideApproval = async (decision: "approve" | "reject") => {
    const approvalId = Number(conversationContext?.pendingAction?.approvalId || 0)
    if (!approvalId) return
    try {
      await AiAgentApprovalsAPI.decide(approvalId, decision)
      toast.success(decision === "approve" ? "Approval granted; execution is queued." : "Approval rejected.")
      if (conversationId) setConversationContext((await AiAgentConversationsAPI.context(conversationId)).data)
    } catch (error: any) { toast.error(error.message || "The approval could not be updated.") }
  }

  const openWork = (mode: "task" | "ticket") => {
    setWorkMode(mode)
    setWorkAgentId(String(agent?.id || agents.find(item => item.slug === "noc")?.id || ""))
    setWorkTitle(text.trim().slice(0, 120))
    setWorkDescription(text.trim())
    setWorkOpen(true)
  }

  const createWork = async () => {
    if (!workAgentId || !workTitle.trim()) return
    setSavingWork(true)
    try {
      const result = await AiAgentsAPI.createTask(workAgentId, {
        title: workTitle.trim(),
        description: workDescription.trim(),
        priority: workPriority,
        createTicket: workMode === "ticket",
        autoApprove: true,
      })
      toast.success(result.message || "Work assigned successfully")
      setWorkOpen(false)
      setWorkTitle("")
      setWorkDescription("")
    } catch (error: any) {
      toast.error(error.message ? `I couldn't assign that yet: ${error.message}` : "I couldn't assign that yet. Please try again.")
    } finally {
      setSavingWork(false)
    }
  }

  if (loading) {
    return <DashboardLayout><div className="flex h-full items-center justify-center">Loading conversations...</div></DashboardLayout>
  }

  return (
    <DashboardLayout>
      <div className="flex h-[calc(100dvh-56px)] overflow-hidden bg-background">
        <aside className="hidden w-72 shrink-0 flex-col border-r bg-card lg:flex">
          <div className="border-b p-4"><Button className="w-full justify-start" onClick={newConversation}><Plus />New conversation</Button></div>
          <ScrollArea className="flex-1">
            <div className="space-y-1 p-2">
              {conversations.length ? conversations.map(conversation => (
                <button key={conversation.id} onClick={() => openConversation(conversation)} className={`w-full rounded-xl p-3 text-left ${conversationId === conversation.id ? "bg-secondary" : "hover:bg-secondary/50"}`}>
                  <p className="truncate text-sm font-medium">{conversation.title}</p>
                  <div className="mt-1 flex justify-between text-xs text-muted-foreground"><span className="truncate">{conversation.agent?.name || "AI Agent"}</span><span>{conversation.messageCount || 0} msgs</span></div>
                </button>
              )) : <p className="p-5 text-center text-sm text-muted-foreground">No conversations yet.</p>}
            </div>
          </ScrollArea>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-3 border-b bg-card px-4 py-3">
            <AgentAvatar icon={agent?.avatar} active={agent?.status === "ACTIVE"} />
            <div>
              <h1 className="text-sm font-semibold">{agentId === "auto" ? "Manager AI" : agent?.name || "AI Chat"}</h1>
              <p className="text-xs text-muted-foreground">{agentId === "auto" ? "Automatically selects the right specialist" : `${agent?.role} - ${agent?.department}`}</p>
            </div>
            {(!conversationId || agentId === "auto" || agents.length > 0) && (
              <Select value={agentId} onValueChange={setAgentId}>
                <SelectTrigger className="ml-auto w-[220px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Manager AI - Role Auto-Route</SelectItem>
                  {agents.filter(a => a.slug !== "manager" && a.status === "ACTIVE").map(a => <SelectItem key={a.id} value={String(a.id)}>{a.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <Badge variant="secondary">Live data</Badge>
            <Button
              variant={sceneOpen ? "secondary" : "outline"}
              size="sm"
              className="h-7 gap-1.5 px-2.5 text-xs"
              onClick={() => setSceneOpen(v => !v)}
            >
              <Network className={`size-3.5 ${sending ? "animate-pulse text-emerald-500" : ""}`} />
              <span className="hidden sm:inline">Workforce Scene</span>
            </Button>
            <Button
              variant="default"
              size="sm"
              className="h-7 gap-1.5 px-2.5 text-xs"
              onClick={() => setStudioOpen(true)}
            >
              <Maximize2 className="size-3.5" />
              <span className="hidden md:inline">Full Screen Team</span>
            </Button>
            <Badge variant="outline" className="hidden gap-1.5 sm:flex"><Clock3 className="size-3" />Memory: 10 min</Badge>
            <Button variant="ghost" size="icon" onClick={() => setContextOpen(!contextOpen)}><PanelRightClose /></Button>
          </header>

          {sceneOpen && (
            <WorkforceSceneVisualizer
              mode="stage"
              events={liveWorkforceEvents}
              agents={agents}
              isLive={sending}
              workingAgent={workingAgent || agent}
              onClose={() => setSceneOpen(false)}
              onOpenFullscreen={() => setStudioOpen(true)}
              onQuickPrompt={prompt => send(prompt)}
            />
          )}

          <ScrollArea className="flex-1">
            <div className="mx-auto max-w-4xl space-y-5 p-5 py-8">
              {!messages.length && (
                <div className="mx-auto max-w-lg py-20 text-center">
                  <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-secondary text-primary"><Bot /></div>
                  <h2 className="mt-4 text-xl font-semibold">What needs to get done?</h2>
                  <p className="mt-2 text-sm text-muted-foreground">Ask about customers, invoices, tickets, OLTs, splitters, Radius sessions, inventory, revenue, or operational work.</p>
                </div>
              )}
              {messages.map((message, messageIndex) => {
                const sd = (message.structuredData as any) || {}
                const legacyParsed = message.role !== "user" && !sd.widgets ? parseLegacyJsonReply(message.content) : null
                const displayContent = legacyParsed ? legacyParsed.content : message.content
                const displayWidgets: any[] = Array.isArray(sd.widgets) && sd.widgets.length ? sd.widgets : (legacyParsed?.widgets || [])
                const wideBubble = message.role !== "user" && (displayWidgets.length > 0 || Boolean(sd.taskExecution))
                return (
                  <div key={message.id} className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                    {message.role !== "user" && <AgentAvatar icon={sd.agent?.avatar || agent?.avatar} className="size-8" />}
                    <div className={`${wideBubble ? "w-full max-w-[92%]" : "max-w-[85%]"} rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "whitespace-pre-wrap rounded-tr-sm bg-primary text-primary-foreground" : "rounded-tl-sm border bg-card shadow-sm"}`}>
                      {message.role !== "user" && sd.agent?.name && (
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b pb-2 text-[11px] font-semibold text-primary">
                          <span className="flex items-center gap-1.5"><Sparkles className="size-3" />{sd.agent.name} handled this</span>
                          {sd.provider?.name && (
                            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${sd.provider.degraded ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"}`}>
                              {sd.provider.degraded ? "Local fallback" : `${sd.provider.name} · ${sd.provider.model || "live"}`}
                            </span>
                          )}
                        </div>
                      )}
                      {message.role !== "user" && sd.provider?.error && (
                        <div className="mb-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                          <strong>AI Provider Notice:</strong> {sd.provider.error}
                        </div>
                      )}
                      {message.role !== "user" && sd.memory?.reset && (
                        <div className="mb-2 text-[10px] text-muted-foreground">Previous context expired after 10 minutes of inactivity, so I started a fresh check.</div>
                      )}
                      {message.role === "user" ? displayContent : <ChatMessageContent content={displayContent} />}
                      {message.role !== "user" && Array.isArray(sd.agentDialogue) && sd.agentDialogue.length > 0 && (
                        <AgentDialoguePanel dialogue={sd.agentDialogue} />
                      )}
                      {message.role !== "user" && Array.isArray(sd.workforceTrace) && sd.workforceTrace.length > 0 && (
                        <WorkforceSceneVisualizer mode="inline" events={sd.workforceTrace} agents={agents} />
                      )}
                      {message.role !== "user" && displayWidgets.length > 0 && (
                        <ChatWidgets widgets={displayWidgets} />
                      )}
                      {message.role !== "user" && sd.taskExecution && (
                        <TaskExecutionOutputPanel execution={sd.taskExecution} />
                      )}
                      {message.role !== "user" && Array.isArray(sd.performed) && sd.performed.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5 border-t pt-3">
                          {sd.performed.map((item: string) => <Badge key={item} variant="secondary"><CheckCircle2 className="mr-1 size-3" />{humanToolName(item)}</Badge>)}
                        </div>
                      )}
                      {message.role !== "user" && messageIndex === messages.length - 1 && !sending && (
                        <Button variant="ghost" size="sm" className="mt-2 h-7 px-2 text-[11px] text-muted-foreground" onClick={() => { const previousUser = messages.slice(0, messageIndex).reverse().find(item => item.role === "user"); if (previousUser) send(previousUser.content) }}><RotateCcw className="size-3" />Retry safely</Button>
                      )}
                    </div>
                  </div>
                )
              })}
              {conversationContext?.pendingAction && !["COMPLETED", "CANCELLED", "REJECTED", "EXPIRED"].includes(conversationContext.pendingAction.status) && (
                <PendingActionCard action={conversationContext.pendingAction} disabled={sending} onConfirm={() => send("yes")} onEdit={() => setText(`Create NAS ${conversationContext.pendingAction.displayArguments?.ipAddress || ""}`.trim())} onCancel={() => send("cancel")} onApprove={() => decideApproval("approve")} onReject={() => decideApproval("reject")} />
              )}
              {Array.isArray(conversationContext?.toolExecutions) && conversationContext.toolExecutions.slice(0, 3).map((execution: any) => <ToolProgress key={execution.id} execution={execution} />)}
              {sending && (
                <div className="flex gap-3">
                  <AgentAvatar icon={workingAgent?.avatar || agent?.avatar} className="size-8" />
                  <div className="rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <Clock3 className="size-4 animate-pulse text-primary" />
                      <span className="font-medium text-foreground">
                        {liveWorkforceEvents[liveWorkforceEvents.length - 1]?.fromAgent?.name || workingAgent?.name || agent?.name || "The right specialist"}
                        {liveWorkforceEvents[liveWorkforceEvents.length - 1]?.toAgent?.name ? ` → ${liveWorkforceEvents[liveWorkforceEvents.length - 1]?.toAgent?.name}` : ""}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {liveWorkforceEvents[liveWorkforceEvents.length - 1]?.summary || "Coordinating specialists and checking live operational data..."}
                    </p>
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>
          </ScrollArea>

          <div className="border-t bg-card p-4">
            <div className="mx-auto mb-2 flex max-w-3xl items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => openWork("task")}><ClipboardList className="size-3.5" />Assign AI task</Button>
              <Button variant="outline" size="sm" onClick={() => openWork("ticket")}><Ticket className="size-3.5" />Create AI ticket</Button>
              <span className="ml-auto hidden text-[10px] text-muted-foreground sm:block">Context clears after 10 minutes idle{memoryState?.expiresAt ? "" : "."}</span>
            </div>
            <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border bg-background p-2">
              <textarea value={text} onChange={event => setText(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send() } }} className="min-h-11 max-h-32 flex-1 resize-none bg-transparent px-2 py-3 text-sm outline-none" placeholder="Ask about live operational data or request a task..." />
              {sending ? <Button size="icon" variant="destructive" onClick={() => requestControllerRef.current?.abort()} aria-label="Stop generation"><StopCircle /></Button> : <Button size="icon" onClick={() => send()} disabled={!text.trim()}><Send /></Button>}
            </div>
          </div>
        </main>

        {contextOpen && agent && (
          <aside className="hidden w-80 shrink-0 border-l bg-card xl:block">
            <ScrollArea className="h-full">
              <div className="space-y-6 p-4">
                <VisiAgentStage
                  agentName={(workingAgent || agent)?.name}
                  department={(workingAgent || agent)?.department}
                  isSending={sending}
                  isTyping={text.trim().length > 0}
                  latestEventType={liveWorkforceEvents[liveWorkforceEvents.length - 1]?.type}
                  hasError={Boolean((latestAssistant?.structuredData as any)?.error)}
                />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Current agent</p>
                  <div className="mt-3 flex gap-3"><AgentAvatar icon={agent.avatar} active /><div><p className="text-sm font-semibold">{agent.name}</p><p className="text-xs text-muted-foreground">{agent.department}</p></div></div>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Conversation context</p>
                  <div className="mt-3 space-y-2 text-xs">
                    <ContextValue label="Active customer" value={conversationContext?.selectedCustomerId} />
                    <ContextValue label="Active device" value={conversationContext?.selectedDeviceId} />
                    <ContextValue label="Current intent" value={conversationContext?.currentIntent?.replace(/_/g, " ")} />
                    <ContextValue label="Current action" value={conversationContext?.currentAction?.replace(/_/g, " ")} />
                    <ContextValue label="Current NAS" value={conversationContext?.selectedNasId} />
                    <ContextValue label="Approval" value={conversationContext?.pendingAction?.approvalId ? `#${conversationContext.pendingAction.approvalId} · ${conversationContext.pendingAction.status}` : conversationContext?.pendingAction?.status} />
                    <ContextValue label="Routed specialist" value={conversationContext?.lastRoute?.resolvedIntent ? agent.name : agent.name} />
                    <ContextValue label="Last successful tool" value={conversationContext?.lastSuccessfulTool?.toolName} />
                  </div>
                </div>
                {Array.isArray(conversationContext?.toolExecutions) && <Context title="Recent tool activity" items={conversationContext.toolExecutions.slice(0, 5).map((item: any) => `${humanToolName(item.toolName)} · ${String(item.status).replace(/_/g, " ")}`)} tool />}
                <Context title="Database permissions" items={(agent.permissions || []).filter((item: any) => item.canRead || item.canExecute).map((item: any) => item.module)} />
                <Context title="Enabled tools" items={(agent.tools || []).filter((item: any) => item.enabled).map((item: any) => item.toolName)} tool />
                <div className="rounded-xl border p-3 text-xs text-muted-foreground"><ShieldCheck className="mb-2 size-4 text-primary" />Write operations remain approval-gated and are recorded in the audit log.</div>
                {canViewDebug && conversationContext?.debugTrace && (
                  <details className="rounded-xl border p-3 text-xs">
                    <summary className="cursor-pointer font-semibold">Resolution debug</summary>
                    <dl className="mt-3 space-y-2 text-muted-foreground">
                      <ContextValue label="Resolution" value={conversationContext.debugTrace.resolution} />
                      <ContextValue label="Selected tool" value={conversationContext.debugTrace.selectedTool} />
                      <ContextValue label="Intent source" value={conversationContext.debugTrace.intentSource} />
                      <ContextValue label="Authorization" value={conversationContext.debugTrace.authorizedTools?.length ? `${conversationContext.debugTrace.authorizedTools.length} tool(s) allowed` : "No executable tool allowed"} />
                      <ContextValue label="Tool status" value={conversationContext.debugTrace.toolStatus} />
                      <ContextValue label="Response type" value={conversationContext.debugTrace.finalResponseType} />
                      <ContextValue label="Fallback reason" value={conversationContext.debugTrace.fallbackReason} />
                    </dl>
                  </details>
                )}
              </div>
            </ScrollArea>
          </aside>
        )}

        <Dialog open={workOpen} onOpenChange={setWorkOpen}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>{workMode === "ticket" ? "Create ticket for an AI agent" : "Assign work to an AI agent"}</DialogTitle>
              <DialogDescription>Describe the result you need in normal language. The specialist detects the work type, targets, completion email, and approval requirement automatically.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-2">
              <div className="grid gap-2"><Label>Assigned specialist</Label><Select value={workAgentId} onValueChange={setWorkAgentId}><SelectTrigger><SelectValue placeholder="Select an agent" /></SelectTrigger><SelectContent>{agents.filter(item => item.status === "ACTIVE" && item.slug !== "manager").map(item => <SelectItem key={item.id} value={String(item.id)}>{item.name} · {item.department}</SelectItem>)}</SelectContent></Select></div>
              <div className="grid gap-2"><Label>Title</Label><Input value={workTitle} onChange={event => setWorkTitle(event.target.value)} placeholder="What needs to be completed?" /></div>
              <div className="grid gap-2"><Label>Description</Label><Textarea value={workDescription} onChange={event => setWorkDescription(event.target.value)} placeholder="Explain the issue and the expected result in normal language." /></div>
              <div className="grid gap-2"><Label>Priority</Label><Select value={workPriority} onValueChange={setWorkPriority}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="LOW">Low</SelectItem><SelectItem value="MEDIUM">Medium</SelectItem><SelectItem value="HIGH">High</SelectItem><SelectItem value="CRITICAL">Critical</SelectItem></SelectContent></Select></div>
              <p className="rounded-xl bg-muted p-3 text-[11px] text-muted-foreground"><ShieldCheck className="mr-1 inline size-3" />Device credentials provided in NOC tasks are encrypted automatically into secure vault storage before execution and stripped from plain-text logs.</p>
            </div>
            <DialogFooter><Button variant="outline" onClick={() => setWorkOpen(false)}>Cancel</Button><Button loading={savingWork} disabled={!workAgentId || !workTitle.trim()} onClick={createWork}>{workMode === "ticket" ? "Create and assign ticket" : "Assign task"}</Button></DialogFooter>
          </DialogContent>
        </Dialog>

        {studioOpen && (
          <AiWorkforceStudio
            initialAgents={agents}
            initialEvents={liveWorkforceEvents}
            isSendingChat={sending}
            onClose={() => setStudioOpen(false)}
          />
        )}
      </div>
    </DashboardLayout>
  )
}

function humanToolName(value: string) {
  const known: Record<string, string> = { getCustomer: "Customer verified", getCustomerServices: "Services checked", getCustomerSummary: "Customer summary checked", getTR069DeviceDetails: "Router details checked", getTR069WifiDetails: "Wi-Fi checked", getOLTStatus: "OLT checked", getSplitterDetails: "Splitter checked", createTicket: "Ticket created", getDeviceHealth: "Device health checked", getInvoiceSummary: "Billing checked", DEVICE_ONBOARD: "Device onboarded & verified", VLAN_CONNECTIVITY: "VLAN & BNG connectivity checked", MARKETING_CAMPAIGN: "Marketing campaign prepared", TICKET_CREATE: "Support ticket created", createAutomationTask: "Tasks queued" }
  return known[value] || value.replace(/^get/, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, letter => letter.toUpperCase())
}

function tonePillClass(tone?: string) {
  const t = String(tone || "").toLowerCase()
  if (t === "success" || ["paid", "online", "active", "up", "resolved", "completed"].includes(t)) return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
  if (t === "warning" || ["pending", "open", "unknown", "in_progress", "warning"].includes(t)) return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
  if (t === "danger" || ["overdue", "unpaid", "offline", "down", "failed", "inactive", "critical"].includes(t)) return "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
  if (t === "info") return "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
  return "border-border bg-muted/60 text-foreground"
}

function toneCardAccent(tone?: string) {
  if (tone === "success") return "text-emerald-700 dark:text-emerald-300"
  if (tone === "warning") return "text-amber-700 dark:text-amber-300"
  if (tone === "danger") return "text-red-700 dark:text-red-300"
  if (tone === "info") return "text-primary"
  return "text-foreground"
}

function parseLegacyJsonReply(content: string): { content: string; widgets: any[] } | null {
  const raw = String(content || "")
  const match = raw.match(/^(.*?)\bResult:\s*(\{[\s\S]*\})\s*$/)
  if (!match) return null
  try {
    const parsed = JSON.parse(match[2])
    if (!parsed || typeof parsed !== "object") return null
    const widgets: any[] = []
    if (Array.isArray(parsed.invoices)) {
      const amount = Number(parsed.amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      widgets.push({
        type: "kpis",
        title: "Billing Overview",
        items: [
          { label: "Total Billed", value: `NPR ${amount}`, tone: "info" },
          { label: "Total Invoices", value: String(parsed.total ?? parsed.invoices.length), tone: "default" },
          { label: "Paid", value: String(parsed.paid ?? 0), tone: "success" },
          { label: "Pending", value: String(parsed.pending ?? 0), tone: parsed.pending > 0 ? "warning" : "default" },
          { label: "Overdue", value: String(parsed.overdue ?? 0), tone: parsed.overdue > 0 ? "danger" : "default" }
        ]
      })
      if (parsed.invoices.length) {
        widgets.push({
          type: "table",
          title: `Invoices (${parsed.invoices.length} shown)`,
          columns: [
            { key: "invoiceNo", label: "Invoice" },
            { key: "customer", label: "Customer" },
            { key: "plan", label: "Package" },
            { key: "date", label: "Date" },
            { key: "amount", label: "Amount", align: "right" },
            { key: "status", label: "Status", type: "badge" }
          ],
          rows: parsed.invoices.map((inv: any) => {
            const name = inv.customer?.lead ? [inv.customer.lead.firstName, inv.customer.lead.lastName].filter(Boolean).join(" ").trim() : (inv.customer?.customerUniqueId || `#${inv.customer?.id || "—"}`)
            const status = inv.isPaid ? "Paid" : "Pending"
            return {
              invoiceNo: inv.invoiceId || `INV-${String(inv.id).padStart(4, "0")}`,
              customer: name || "Unknown",
              plan: inv.packagePrice?.packageName || "—",
              date: inv.orderDate ? new Date(inv.orderDate).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "—",
              amount: `NPR ${Number(inv.totalAmount || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
              status,
              _statusTone: inv.isPaid ? "success" : "warning"
            }
          })
        })
      }
      return {
        content: `Billing summary: **NPR ${amount}** across **${parsed.total ?? parsed.invoices.length} invoices** (${parsed.paid ?? 0} paid, ${parsed.pending ?? 0} pending, ${parsed.overdue ?? 0} overdue).`,
        widgets
      }
    }
    const kpis = Object.entries(parsed).filter(([, v]) => v !== null && v !== undefined && typeof v !== "object").slice(0, 6).map(([k, v]) => ({
      label: k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, c => c.toUpperCase()),
      value: typeof v === "number" ? v.toLocaleString() : String(v)
    }))
    if (kpis.length) widgets.push({ type: "kpis", title: "Summary", items: kpis })
    return { content: "Here are the verified results:", widgets }
  } catch {
    return null
  }
}

function ChatWidgets({ widgets }: { widgets: any[] }) {
  if (!Array.isArray(widgets) || !widgets.length) return null
  return (
    <div className="mt-3 space-y-3">
      {widgets.map((widget, wIdx) => {
        if (widget.type === "kpis" && Array.isArray(widget.items)) {
          return (
            <div key={wIdx} className="space-y-2">
              {widget.title && <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{widget.title}</p>}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {widget.items.map((item: any, iIdx: number) => (
                  <div key={iIdx} className="rounded-xl border border-border bg-muted/30 px-3 py-2.5">
                    <p className="truncate text-[11px] text-muted-foreground">{item.label}</p>
                    <p className={`mt-1 truncate text-sm font-bold ${toneCardAccent(item.tone)}`}>{item.value}</p>
                    {item.sublabel && <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{item.sublabel}</p>}
                  </div>
                ))}
              </div>
            </div>
          )
        }
        if (widget.type === "detail" && Array.isArray(widget.fields)) {
          return (
            <div key={wIdx} className="rounded-xl border border-border bg-muted/20 p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/70 pb-2.5">
                <div>
                  <p className="text-sm font-semibold text-foreground">{widget.title}</p>
                  {widget.subtitle && <p className="text-xs text-muted-foreground">{widget.subtitle}</p>}
                </div>
                {widget.badge?.label && (
                  <Badge variant="outline" className={`text-[11px] font-semibold ${tonePillClass(widget.badge.tone || widget.badge.label)}`}>{widget.badge.label}</Badge>
                )}
              </div>
              <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
                {widget.fields.map((field: any, fIdx: number) => (
                  <div key={fIdx} className="flex flex-col rounded-lg bg-background/70 px-2.5 py-1.5 border border-border/50">
                    <dt className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{field.label}</dt>
                    <dd className="mt-0.5 font-medium text-foreground break-words">{field.value ?? "—"}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )
        }
        if (widget.type === "table" && Array.isArray(widget.columns) && Array.isArray(widget.rows)) {
          return (
            <div key={wIdx} className="overflow-hidden rounded-xl border border-border bg-background">
              {widget.title && (
                <div className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-2">
                  <p className="text-xs font-semibold text-foreground">{widget.title}</p>
                  <span className="text-[11px] text-muted-foreground">{widget.rows.length} row{widget.rows.length === 1 ? "" : "s"}</span>
                </div>
              )}
              <div className="max-h-80 overflow-auto">
                <table className="w-full border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-muted/70 text-[11px] text-muted-foreground backdrop-blur">
                    <tr className="border-b border-border">
                      {widget.columns.map((col: any) => (
                        <th key={col.key} className={`whitespace-nowrap px-3 py-2 font-semibold ${col.align === "right" ? "text-right" : "text-left"}`}>{col.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {widget.rows.map((row: any, rIdx: number) => (
                      <tr key={rIdx} className="hover:bg-muted/30">
                        {widget.columns.map((col: any) => {
                          const val = row[col.key]
                          const isBadge = col.type === "badge"
                          const isCliPre = !isBadge && (col.key === "stdout" || col.key === "stderr" || col.key === "command" || col.key === "output" || (typeof val === "string" && val.includes("\n")))
                          return (
                            <td key={col.key} className={`px-3 py-2 align-top ${col.align === "right" ? "text-right font-mono font-medium whitespace-nowrap" : "text-left"} ${col.key === "invoiceNo" || col.key === "host" || col.key === "ip" || col.key === "serial" || col.key === "ticketNo" ? "font-mono whitespace-nowrap" : ""}`}>
                              {isBadge ? (
                                <Badge variant="outline" className={`text-[10px] font-semibold ${tonePillClass(row._statusTone || String(val || ""))}`}>{val ?? "—"}</Badge>
                              ) : isCliPre ? (
                                <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/50 px-2.5 py-2 font-mono text-[11px] leading-relaxed text-foreground">{val ?? "—"}</pre>
                              ) : (
                                <span className="text-foreground/90">{val ?? "—"}</span>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        }
        if (widget.type === "list" && Array.isArray(widget.items)) {
          return (
            <div key={wIdx} className="space-y-1.5">
              {widget.title && <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{widget.title}</p>}
              {widget.items.map((item: any, iIdx: number) => (
                <div key={iIdx} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/25 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">{item.title}</p>
                    {item.subtitle && <p className="text-[11px] text-muted-foreground">{item.subtitle}</p>}
                  </div>
                  {item.badge && <Badge variant="outline" className={`text-[10px] ${tonePillClass(item.tone || item.badge)}`}>{item.badge}</Badge>}
                </div>
              ))}
            </div>
          )
        }
        return null
      })}
    </div>
  )
}

function TaskExecutionOutputPanel({ execution }: { execution: any }) {
  const steps: any[] = Array.isArray(execution?.steps) ? execution.steps : []
  const queued: any[] = Array.isArray(execution?.queuedTasks) ? execution.queuedTasks : []
  const rawOutput = typeof execution?.rawOutput === "string" ? execution.rawOutput : ""
  if (!steps.length && !rawOutput && !queued.length) return null
  return (
    <div className="mt-3 space-y-3 border-t pt-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-foreground">
          {queued.length ? <Layers className="size-3.5 text-primary" /> : <Terminal className="size-3.5 text-primary" />}
          <span>{queued.length ? `Multi-Agent Queue (${queued.length} tasks)` : `${execution.role || "Specialist"} Task Output`}</span>
          {execution.taskId && <Badge variant="outline" className="text-[10px]">Task #{execution.taskId}</Badge>}
        </div>
        <Link href="/ai-agents/tasks" className="text-[11px] font-medium text-primary hover:underline">Open Task Queue →</Link>
      </div>
      {queued.length > 0 && (
        <div className="space-y-1.5">
          {queued.map((q: any) => (
            <div key={q.taskId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-2.5 py-2">
              <span className="font-medium text-foreground">#{q.position} · Task #{q.taskId} — {q.title}</span>
              <Badge variant="secondary" className="text-[10px]">{q.agentName} · {q.status}</Badge>
            </div>
          ))}
        </div>
      )}
      {steps.length > 0 && (
        <div className="space-y-2">
          {steps.map((step: any, idx: number) => (
            <div key={idx} className="rounded-lg border bg-muted/30 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">{step.step || idx + 1}. {step.title || step.action}</span>
                <Badge variant="outline" className="text-[10px]">{String(step.status || "DONE")}</Badge>
              </div>
              {step.command && <p className="mt-1 rounded bg-background px-2 py-1 font-mono text-[11px] break-all">$ {step.command}</p>}
              {step.response && <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{step.response}</p>}
            </div>
          ))}
        </div>
      )}
      {rawOutput && (
        <details className="rounded-xl border border-slate-800 bg-slate-950 text-slate-100" open>
          <summary className="cursor-pointer px-3 py-2 font-mono text-[11px] font-semibold text-slate-300">Raw Output & Command Response</summary>
          <pre className="max-h-60 overflow-auto border-t border-slate-800 px-3 py-2.5 font-mono text-[11px] leading-5 whitespace-pre-wrap">{rawOutput}</pre>
        </details>
      )}
    </div>
  )
}

function PendingActionCard({ action, disabled, onConfirm, onEdit, onCancel, onApprove, onReject }: { action: any; disabled: boolean; onConfirm: () => void; onEdit: () => void; onCancel: () => void; onApprove: () => void; onReject: () => void }) {
  const args = action.displayArguments || action.input || {}
  const waiting = action.status === "AWAITING_CONFIRMATION"
  return (
    <div className="ml-11 max-w-xl rounded-2xl border border-primary/20 bg-card p-4 shadow-depth">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Wrench className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">Create NAS</p><Badge variant="outline">{String(action.status || "AWAITING_CONFIRMATION").replace(/_/g, " ")}</Badge></div>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-xs"><div><dt className="text-muted-foreground">IP address</dt><dd className="font-data font-medium">{args.ipAddress || args.nasIp || "Not provided"}</dd></div><div><dt className="text-muted-foreground">Secret</dt><dd className="font-medium">••••••••</dd></div>{(args.radiusServerIp || args.radiusServerAddress) && <div><dt className="text-muted-foreground">Radius server</dt><dd className="font-data font-medium">{args.radiusServerIp || args.radiusServerAddress}</dd></div>}<div><dt className="text-muted-foreground">Approval</dt><dd>{action.approvalId ? `#${action.approvalId}` : action.requiresApproval ? "Required" : "Not required"}</dd></div></dl>
          {action.error && <p className="mt-3 rounded-lg bg-destructive/10 p-2 text-xs text-destructive">{action.error}</p>}
          {waiting && <div className="mt-4 flex gap-2"><Button size="sm" disabled={disabled} onClick={onConfirm}><CheckCircle2 className="size-3.5" />Confirm</Button><Button size="sm" variant="outline" disabled={disabled} onClick={onEdit}>Edit</Button><Button size="sm" variant="outline" disabled={disabled} onClick={onCancel}>Cancel</Button></div>}
          {action.status === "AWAITING_APPROVAL" && action.approvalId && <div className="mt-4 flex gap-2"><Button size="sm" disabled={disabled} onClick={onApprove}><ShieldCheck className="size-3.5" />Approve</Button><Button size="sm" variant="destructive" disabled={disabled} onClick={onReject}>Reject</Button></div>}
        </div>
      </div>
    </div>
  )
}

function ToolProgress({ execution }: { execution: any }) {
  const active = execution.status === "EXECUTING"
  return <div className="ml-11 flex max-w-xl items-center gap-3 rounded-xl border bg-card px-4 py-3 text-xs shadow-sm"><Activity className={`size-4 text-primary ${active ? "animate-pulse" : ""}`} /><div className="min-w-0 flex-1"><p className="font-medium">{humanToolName(execution.toolName)}</p><p className="text-muted-foreground">{String(execution.status || "PENDING").replace(/_/g, " ")}{execution.durationMs ? ` · ${execution.durationMs} ms` : ""}</p></div>{execution.status === "COMPLETED" && <CheckCircle2 className="size-4 text-success" />}</div>
}

function ContextValue({ label, value }: { label: string; value?: string | null }) {
  return <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"><span className="text-muted-foreground">{label}</span><span className="truncate text-right font-medium">{value || "Not selected"}</span></div>
}

function AgentDialoguePanel({ dialogue }: { dialogue: any[] }) {
  if (!Array.isArray(dialogue) || !dialogue.length) return null
  return (
    <div className="mt-3 space-y-2 rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs">
      <div className="flex items-center gap-1.5 font-semibold text-primary">
        <ShieldCheck className="size-3.5" />
        <span>Internal Agent-to-Agent Collaboration & Executive Approval</span>
      </div>
      <div className="space-y-2">
        {dialogue.map((turn: any, idx: number) => {
          const isApproved = String(turn.decision || turn.type || "").toUpperCase() === "APPROVED"
          return (
            <div key={idx} className="flex items-start gap-2.5 rounded-lg border border-border bg-card p-2.5">
              <AgentAvatar icon={turn.fromAvatar} active={isApproved} className="size-7" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-foreground">{turn.fromAgent}</span>
                  <span className="text-muted-foreground">→</span>
                  <span className="font-medium text-foreground/90">{turn.toAgent}</span>
                  <Badge variant="outline" className={`ml-auto text-[10px] font-semibold ${tonePillClass(isApproved ? "success" : "info")}`}>
                    {turn.decision || turn.type}{turn.approvalId ? ` · #${turn.approvalId}` : ""}
                  </Badge>
                </div>
                <div className="mt-1.5 text-xs leading-5 text-foreground/90">
                  <ChatMessageContent content={String(turn.message || "")} />
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function InlineFormattedText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean)
  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={index} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return <code key={index} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[12px] text-foreground">{part.slice(1, -1)}</code>
        }
        return <span key={index}>{part}</span>
      })}
    </>
  )
}

function parseTableRow(line: string): string[] {
  return line.replace(/^\||\|$/g, "").split("|").map(cell => cell.trim())
}

function isMarkdownDivider(line: string): boolean {
  return /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(line.trim())
}

function ChatMessageContent({ content }: { content: string }) {
  const lines = String(content || "").replace(/\r\n/g, "\n").split("\n")
  const blocks: any[] = []
  let i = 0
  while (i < lines.length) {
    const trimmed = lines[i].trim()
    // Detect Markdown table (header + divider + body rows)
    if (trimmed.includes("|")) {
      let nextIdx = i + 1
      while (nextIdx < lines.length && !lines[nextIdx].trim()) nextIdx++
      if (nextIdx < lines.length && isMarkdownDivider(lines[nextIdx])) {
        const headers = parseTableRow(trimmed)
        const rows: string[][] = []
        let r = nextIdx + 1
        while (r < lines.length) {
          const rowLine = lines[r].trim()
          if (!rowLine) {
            if (r + 1 < lines.length && lines[r + 1].trim().startsWith("|")) { r++; continue }
            break
          }
          if (!rowLine.includes("|")) break
          rows.push(parseTableRow(rowLine))
          r++
        }
        blocks.push({ type: "table", headers, rows })
        i = r
        continue
      }
    }
    blocks.push({ type: "line", raw: lines[i] })
    i++
  }

  return (
    <div className="space-y-2.5 text-foreground">
      {blocks.map((block, index) => {
        if (block.type === "table") {
          return (
            <div key={index} className="my-2 overflow-auto rounded-xl border border-border bg-background">
              <table className="w-full border-collapse text-xs">
                <thead className="bg-muted/70 text-[11px] text-muted-foreground">
                  <tr className="border-b border-border">
                    {block.headers.map((h: string, hIdx: number) => (
                      <th key={hIdx} className="whitespace-nowrap px-3 py-2 text-left font-semibold"><InlineFormattedText text={h} /></th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {block.rows.map((row: string[], rIdx: number) => (
                    <tr key={rIdx} className="hover:bg-muted/30">
                      {row.map((cell: string, cIdx: number) => (
                        <td key={cIdx} className="px-3 py-2 text-foreground/90"><InlineFormattedText text={cell} /></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        const line = block.raw.trim()
        if (!line) return <div key={index} className="h-1" aria-hidden="true" />
        const numbered = line.match(/^(\d+)[.)]\s+(.*)$/)
        if (numbered) return (
          <div key={index} className="mt-3 flex items-start gap-2.5 first:mt-0">
            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">{numbered[1]}</span>
            <p className="min-w-0 flex-1"><InlineFormattedText text={numbered[2]} /></p>
          </div>
        )
        const bullet = line.match(/^[*-]\s+(.*)$/)
        if (bullet) return (
          <div key={index} className="flex items-start gap-2 pl-7">
            <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-primary/60" />
            <p className="min-w-0 flex-1 text-foreground/90"><InlineFormattedText text={bullet[1]} /></p>
          </div>
        )
        return <p key={index} className="whitespace-pre-wrap break-words text-foreground/90"><InlineFormattedText text={line} /></p>
      })}
    </div>
  )
}

function Context({ title, items, tool = false }: { title: string; items: string[]; tool?: boolean }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      <div className="mt-2 space-y-2">
        {items.length ? items.map((item, idx) => (
          <div key={`${item}-${idx}`} className="flex items-center gap-2 rounded-lg border p-2.5 text-xs">
            {tool ? <Wrench className="size-3.5 text-primary" /> : <CheckCircle2 className="size-3.5 text-primary" />}
            {item}
          </div>
        )) : <p className="text-xs text-muted-foreground">None configured.</p>}
      </div>
    </div>
  )
}
