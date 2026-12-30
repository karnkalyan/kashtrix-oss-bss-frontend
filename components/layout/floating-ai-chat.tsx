"use client"

import { useEffect, useRef, useState } from "react"
import { Bot, ExternalLink, MessageSquare, RotateCcw, Send, Sparkles, X } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AiAgentConversationsAPI } from "@/lib/api/ai-agent"
import { apiRequest } from "@/lib/api"
import { useAuth } from "@/contexts/AuthContext"
import { getWebSocketClient } from "@/lib/websocket-client"
import { toast } from "react-hot-toast"

type MiniMessage = { role: "user" | "assistant"; content: string }
const greeting: MiniMessage = { role: "assistant", content: "Hi - I'm Manager AI. Describe the outcome you need and I'll route it to the right specialist." }

export function FloatingAiChat() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [aiMode, setAiMode] = useState(true)
  const [text, setText] = useState("")
  const [conversationId, setConversationId] = useState<number | null>(null)
  const [sending, setSending] = useState(false)
  const [unread, setUnread] = useState(0)
  const [messages, setMessages] = useState<MiniMessage[]>([greeting])
  const [restored, setRestored] = useState(false)
  const restoredKeyRef = useRef("")
  const conversationIdRef = useRef<number | null>(conversationId)
  conversationIdRef.current = conversationId
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const storageKey = `kashtrix-floating-ai-chat:${user?.id || "guest"}`

  useEffect(() => {
    if (!user?.id) return
    setRestored(false)
    let active = true
    const restore = async () => {
      try {
        const raw = sessionStorage.getItem(storageKey)
        if (!raw) return
        const saved = JSON.parse(raw)
        setOpen(Boolean(saved.open))
        setAiMode(saved.aiMode !== false)
        setText(typeof saved.text === "string" ? saved.text : "")
        const savedMessages = Array.isArray(saved.messages) ? saved.messages.filter((item: any) => item?.role && typeof item.content === "string") : []
        if (savedMessages.length) setMessages(savedMessages)
        const id = Number(saved.conversationId || 0)
        if (id) {
          setConversationId(id)
          try {
            const response = await AiAgentConversationsAPI.messages(id)
            if (active && response.data?.length) setMessages(response.data.map(item => ({ role: item.role, content: item.content })))
          } catch {
            if (active) setConversationId(null)
          }
        }
      } catch {
        sessionStorage.removeItem(storageKey)
      } finally {
        if (active) { restoredKeyRef.current = storageKey; setRestored(true) }
      }
    }
    restore()
    return () => { active = false }
  }, [user?.id, storageKey])

  useEffect(() => {
    if (!user?.id || !restored || restoredKeyRef.current !== storageKey) return
    sessionStorage.setItem(storageKey, JSON.stringify({ open, aiMode, text, conversationId, messages, updatedAt: Date.now() }))
  }, [user?.id, storageKey, restored, open, aiMode, text, conversationId, messages])

  useEffect(() => {
    const refreshUnread = () => apiRequest<any[]>("/messages", { suppressToast: true }).then(items => {
      if (Array.isArray(items)) setUnread(items.filter(item => item.receiverId === user?.id && !item.isRead).length)
    }).catch(() => undefined)
    refreshUnread()
    window.addEventListener("messages-updated", refreshUnread)
    return () => window.removeEventListener("messages-updated", refreshUnread)
  }, [user?.id])

  useEffect(() => {
    const ws = getWebSocketClient()
    if (!ws) return
    if (!ws.isConnected?.()) {
      ws.connect().catch(() => undefined)
    }
    const handleAutoMessage = (payload: any) => {
      if (!payload?.message?.content) return
      const targetConvId = Number(payload.conversationId || 0)
      const activeConvId = conversationIdRef.current
      if (activeConvId && targetConvId && targetConvId !== activeConvId) return
      if (!activeConvId && targetConvId) setConversationId(targetConvId)
      setMessages(prev => {
        const last = prev[prev.length - 1]
        if (last && last.content === payload.message.content) return prev
        return [...prev, { role: "assistant", content: payload.message.content }]
      })
      if (!open) setUnread(v => v + 1)
    }
    ws.on("ai.chat.auto_message", handleAutoMessage)
    return () => {
      ws.off("ai.chat.auto_message", handleAutoMessage)
    }
  }, [open])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, sending, open])

  const toggle = () => {
    setOpen(value => !value)
    setUnread(0)
  }

  const startNewChat = () => {
    setConversationId(null)
    conversationIdRef.current = null
    setMessages([greeting])
    setText("")
    setSending(false)
    try {
      sessionStorage.removeItem(storageKey)
    } catch {}
    toast.success("Started a new Manager AI session")
  }

  const send = async () => {
    const content = text.trim()
    if (!content || sending) return

    setMessages(value => [...value, { role: "user", content }])
    setText("")
    setSending(true)

    try {
      let id = conversationId
      if (!id) {
        const created = await AiAgentConversationsAPI.create(undefined, content.slice(0, 80), content)
        id = created.data.id
        setConversationId(id)
      }
      const result = await AiAgentConversationsAPI.send(id, content)
      setMessages(value => [...value, { role: "assistant", content: result.data.assistant.content }])
      if (!open) setUnread(value => value + 1)
    } catch (error) {
      setMessages(value => [...value, { role: "assistant", content: error instanceof Error ? error.message : "AI is temporarily unavailable." }])
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      {open && (
        <section className="fixed bottom-24 right-4 z-50 flex h-[min(620px,calc(100dvh-8rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-[24px] border bg-card shadow-[0_28px_90px_rgba(29,12,43,.28)] animate-in sm:right-6">
          <header className="flex items-center gap-3 border-b p-4">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Bot className="size-5" /></div>
            <div className="min-w-0 flex-1">
              <h2 className="font-heading text-sm font-semibold">Manager AI</h2>
              <p className="text-xs text-muted-foreground">Routes work to specialist agents</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={startNewChat}
              disabled={sending}
              title="Clear chat & start new session"
              className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3.5" />
              New
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={toggle} title="Close"><X className="size-4" /></Button>
          </header>

          <div className="flex items-center justify-between border-b bg-secondary/40 px-4 py-2.5">
            <span className="flex items-center gap-2 text-xs font-medium text-foreground">
              <Sparkles className="size-3.5 text-primary" />
              AI routing mode
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${aiMode ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground"}`}>
                {aiMode ? "ON" : "OFF"}
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={aiMode}
              aria-label="Toggle AI routing mode"
              onClick={() => setAiMode(!aiMode)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                aiMode
                  ? "border-primary bg-primary"
                  : "border-slate-400 bg-slate-300 dark:border-slate-500 dark:bg-slate-600"
              }`}
            >
              <span
                className={`pointer-events-none block size-4 rounded-full bg-white shadow-md ring-0 transition-transform ${
                  aiMode ? "translate-x-5" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-background/55 p-4">
            {messages.map((message, index) => (
              <div key={index} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[86%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-5 ${message.role === "user" ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border bg-card"}`}>
                  {message.content}
                </div>
              </div>
            ))}
            {sending && <div className="text-xs text-muted-foreground animate-pulse">Manager AI is selecting a specialist...</div>}
            <div ref={messagesEndRef} />
          </div>

          <footer className="border-t bg-card p-3">
            <div className="flex gap-2">
              <Input value={text} onChange={event => setText(event.target.value)} onKeyDown={event => { if (event.key === "Enter") send() }} placeholder="Describe a task or ask a question..." />
              <Button size="icon" onClick={send} disabled={!text.trim() || sending}><Send /></Button>
            </div>
            <Link href="/ai-agents/chat" className="mt-2 flex items-center justify-center gap-1 text-[11px] text-muted-foreground hover:text-primary">Open full AI workspace <ExternalLink className="size-3" /></Link>
          </footer>
        </section>
      )}

      <Button onClick={toggle} size="icon" aria-label="Open AI chat" className={`fixed bottom-6 right-5 z-50 size-14 rounded-full border-4 border-background shadow-[0_16px_42px_rgba(74,27,122,.3)] hover:scale-105 sm:right-6 ${unread > 0 && !open ? "animate-chat-vibrate" : ""}`}>
        {open ? <X className="size-6" /> : <MessageSquare className="size-6" />}
        {unread > 0 && !open && <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full border-2 border-background bg-[#e11d72] px-1 text-[10px] text-white">{unread}</span>}
      </Button>
    </>
  )
}
