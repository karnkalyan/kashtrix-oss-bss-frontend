"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Delete,
  Grid3X3,
  Mic,
  MicOff,
  Pause,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOff,
  PhoneOutgoing,
  PhoneForwarded,
  Play,
  Radio,
  RefreshCw,
  Signal,
  Smartphone,
  Volume2,
  VolumeX,
  Wifi,
  X
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiRequest } from "@/lib/api"
import { getWebSocketClient } from "@/lib/websocket-client"
import { toast } from "react-hot-toast"

interface SipActiveCall {
  callId: string
  direction: "inbound" | "outbound"
  remoteNumber: string
  remoteName: string
  state: "RINGING" | "CALLING" | "ANSWERING" | "ESTABLISHED"
  muted: boolean
  held: boolean
  aiHandled?: boolean
  aiStatus?: string | null
  startedAt: string
  answeredAt?: string | null
  rxPkts?: number
  txPkts?: number
}

interface SipState {
  ispId?: number
  extension: string | null
  displayName?: string
  pbxHost: string | null
  pbxPort: number
  registered: boolean
  registerState: "UNREGISTERED" | "REGISTERING" | "REGISTERED" | "ERROR"
  lastError?: string | null
  lastRegisteredAt?: string | null
  localEndpoint?: string | null
  activeCall: SipActiveCall | null
  recentCalls: Array<{
    callId: string
    direction: string
    remoteNumber: string
    disposition: string
    reason: string
    durationSec: number
    endedAt: string
  }>
}

function downsampleTo8kInt16(float32: Float32Array, inputRate: number): Int16Array {
  if (inputRate <= 8000) {
    const out = new Int16Array(float32.length)
    for (let i = 0; i < float32.length; i += 1) {
      const s = Math.max(-1, Math.min(1, float32[i]))
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff
    }
    return out
  }
  const ratio = inputRate / 8000
  const outLen = Math.floor(float32.length / ratio)
  const out = new Int16Array(outLen)
  for (let i = 0; i < outLen; i += 1) {
    const idx = Math.floor(i * ratio)
    const s = Math.max(-1, Math.min(1, float32[idx]))
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff
  }
  return out
}

function int16ToBase64(int16: Int16Array): string {
  const bytes = new Uint8Array(int16.buffer, int16.byteOffset, int16.byteLength)
  let bin = ""
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function base64ToFloat32(b64: string): Float32Array {
  const bin = atob(b64)
  const len = bin.length
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i += 1) bytes[i] = bin.charCodeAt(i)
  const view = new DataView(bytes.buffer)
  const samples = Math.floor(len / 2)
  const out = new Float32Array(samples)
  for (let i = 0; i < samples; i += 1) {
    out[i] = view.getInt16(i * 2, true) / 32768
  }
  return out
}

const KEYPAD_META: Array<{ digit: string; letters: string }> = [
  { digit: "1", letters: "" },
  { digit: "2", letters: "ABC" },
  { digit: "3", letters: "DEF" },
  { digit: "4", letters: "GHI" },
  { digit: "5", letters: "JKL" },
  { digit: "6", letters: "MNO" },
  { digit: "7", letters: "PQRS" },
  { digit: "8", letters: "TUV" },
  { digit: "9", letters: "WXYZ" },
  { digit: "*", letters: "" },
  { digit: "0", letters: "+" },
  { digit: "#", letters: "" },
]
const KEYPAD = KEYPAD_META.map(k => k.digit)

// Singleton Web Audio scheduler + jitter queue so navigation/StrictMode/Chrome autoplay never drops incoming audio
const mountedInstances = new Set<symbol>()
let activeAudioOwnerSymbol: symbol | null = null

const pendingPcmQueue: Float32Array[] = []
let nextPlayTime = 0
const audioStateListeners = new Set<(state: AudioContextState) => void>()

let sharedAudioCtx: AudioContext | null = null
let sharedRxGain: GainNode | null = null
let sharedMediaDest: MediaStreamAudioDestinationNode | null = null
let sharedAudioEl: HTMLAudioElement | null = null
let sharedMicStream: MediaStream | null = null
let sharedMicProc: ScriptProcessorNode | null = null
let sharedMicZeroGain: GainNode | null = null
let sharedSpeakerId = ""
let sharedMicId = ""
let sharedSpeakerMuted = false
let sharedCallMuted = false
let sharedCallHeld = false
let sharedSpeakerVolume = 1.4
let sharedRxFrameCount = 0
let sharedRxLevelPct = 0

function notifyAudioStateListeners() {
  const st: AudioContextState = sharedAudioCtx?.state || "suspended"
  audioStateListeners.forEach(fn => {
    try { fn(st) } catch (_) {}
  })
}

function resetRxBuffer() {
  pendingPcmQueue.length = 0
  nextPlayTime = 0
  sharedRxFrameCount = 0
  sharedRxLevelPct = 0
}

function connectDirectDestinationFallback() {
  if (!sharedAudioCtx || !sharedRxGain) return
  try { sharedRxGain.disconnect() } catch (_) {}
  try { sharedRxGain.connect(sharedAudioCtx.destination) } catch (_) {}
}

function applyAudioOutputRouting() {
  if (!sharedAudioCtx || !sharedRxGain) return
  sharedRxGain.gain.value = sharedSpeakerMuted ? 0 : sharedSpeakerVolume
  try { sharedRxGain.disconnect() } catch (_) {}

  // If a specific audiooutput speaker is selected and setSinkId is supported, route via <audio>.setSinkId()
  if (sharedSpeakerId && sharedSpeakerId !== "default" && typeof document !== "undefined") {
    try {
      if (!sharedMediaDest) {
        sharedMediaDest = sharedAudioCtx.createMediaStreamDestination()
      }
      if (!sharedAudioEl) {
        sharedAudioEl = document.createElement("audio")
        sharedAudioEl.autoplay = true
        ;(sharedAudioEl as HTMLAudioElement & { playsInline?: boolean }).playsInline = true
        sharedAudioEl.style.display = "none"
        document.body.appendChild(sharedAudioEl)
      }
      sharedAudioEl.srcObject = sharedMediaDest.stream
      sharedAudioEl.volume = 1
      sharedAudioEl.muted = false
      const anyEl = sharedAudioEl as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }
      if (typeof anyEl.setSinkId === "function") {
        sharedRxGain.connect(sharedMediaDest)
        anyEl
          .setSinkId(sharedSpeakerId)
          .then(() => {
            sharedAudioEl?.play().catch(() => {
              // Autoplay blocked until next user gesture — keep direct destination audible in the meantime
              connectDirectDestinationFallback()
            })
          })
          .catch(() => connectDirectDestinationFallback())
        return
      }
    } catch (_) {}
  }

  // Default: direct low-latency WebAudio speaker destination
  connectDirectDestinationFallback()
}

function flushPendingPcm() {
  if (!sharedAudioCtx || sharedAudioCtx.state !== "running" || !sharedRxGain || pendingPcmQueue.length === 0) return
  let totalSamples = 0
  for (let i = 0; i < pendingPcmQueue.length; i += 1) {
    totalSamples += pendingPcmQueue[i].length
  }
  if (totalSamples <= 0) {
    pendingPcmQueue.length = 0
    return
  }
  const merged = new Float32Array(totalSamples)
  let offset = 0
  for (let i = 0; i < pendingPcmQueue.length; i += 1) {
    merged.set(pendingPcmQueue[i], offset)
    offset += pendingPcmQueue[i].length
  }
  pendingPcmQueue.length = 0

  try {
    const buffer = sharedAudioCtx.createBuffer(1, merged.length, 8000)
    buffer.copyToChannel(merged, 0)
    const src = sharedAudioCtx.createBufferSource()
    src.buffer = buffer
    src.connect(sharedRxGain)
    const now = sharedAudioCtx.currentTime
    // Schedule tightly after prior chunk (~30-60ms jitter cushion) to prevent underrun clicks or lag buildup
    if (nextPlayTime < now - 0.02 || nextPlayTime > now + 0.35) {
      nextPlayTime = now + 0.04
    }
    src.start(nextPlayTime)
    nextPlayTime += buffer.duration
  } catch (_) {}
}

function getOrCreateAudioContext(fromUserGesture = false): AudioContext | null {
  if (typeof window === "undefined") return null
  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    sharedAudioCtx = new AC({ latencyHint: "interactive" })
    sharedRxGain = null
    sharedMediaDest = null
    nextPlayTime = 0
    sharedAudioCtx.onstatechange = () => {
      notifyAudioStateListeners()
      if (sharedAudioCtx?.state === "running") {
        flushPendingPcm()
      }
    }
  }
  if (!sharedRxGain && sharedAudioCtx) {
    const gain = sharedAudioCtx.createGain()
    gain.gain.value = sharedSpeakerMuted ? 0 : sharedSpeakerVolume
    sharedRxGain = gain
    applyAudioOutputRouting()
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx
      .resume()
      .then(() => {
        notifyAudioStateListeners()
        if (fromUserGesture) applyAudioOutputRouting()
        flushPendingPcm()
      })
      .catch(() => {})
  } else {
    if (fromUserGesture && sharedAudioEl && sharedAudioEl.paused && sharedSpeakerId && sharedSpeakerId !== "default") {
      applyAudioOutputRouting()
    }
    notifyAudioStateListeners()
    flushPendingPcm()
  }
  return sharedAudioCtx
}

function playTestSpeakerChime() {
  getOrCreateAudioContext(true)
  // Push a 300ms 587Hz sine wave (2400 samples @ 8kHz = 15 frames) DIRECTLY into RX playback pipeline!
  const chunk = new Int16Array(160)
  for (let frame = 0; frame < 15; frame += 1) {
    for (let i = 0; i < 160; i += 1) {
      const t = (frame * 160 + i) / 8000
      const env = Math.min(1, frame / 2) * Math.min(1, (15 - frame) / 3)
      chunk[i] = Math.round(Math.sin(2 * Math.PI * 587.33 * t) * 9000 * env)
    }
    enqueueIncomingPcm(int16ToBase64(chunk))
  }
}

function enqueueIncomingPcm(pcmBase64: string) {
  const ctx = getOrCreateAudioContext(false)
  sharedRxFrameCount += 1
  const samples = base64ToFloat32(pcmBase64)
  if (!samples.length) return
  let peak = 0
  for (let i = 0; i < samples.length; i += 1) {
    const abs = Math.abs(samples[i])
    if (abs > peak) peak = abs
  }
  sharedRxLevelPct = Math.min(100, Math.round(peak * 240))
  pendingPcmQueue.push(samples)
  // Cap buffered queue to ~400ms (20 x 20ms frames) so audio never falls behind
  if (pendingPcmQueue.length > 20) {
    pendingPcmQueue.splice(0, pendingPcmQueue.length - 12)
  }
  if (ctx && ctx.state === "running") {
    flushPendingPcm()
  }
}

async function startMicCaptureSingleton(restart = false) {
  if (restart) {
    if (sharedMicProc) { try { sharedMicProc.disconnect() } catch (_) {} sharedMicProc = null }
    if (sharedMicZeroGain) { try { sharedMicZeroGain.disconnect() } catch (_) {} sharedMicZeroGain = null }
    if (sharedMicStream) { sharedMicStream.getTracks().forEach(t => t.stop()); sharedMicStream = null }
  }
  if (sharedMicStream) return
  try {
    const audioConstraint: MediaTrackConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      channelCount: 1,
      ...(sharedMicId && sharedMicId !== "default" ? { deviceId: { ideal: sharedMicId } } : {}),
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint })
    sharedMicStream = stream
    const ctx = getOrCreateAudioContext()
    if (!ctx) return
    const src = ctx.createMediaStreamSource(stream)
    const proc = ctx.createScriptProcessor(1024, 1, 1)
    // Route mic capture through a 0-gain node so laptop speakers NEVER get mic loopback / AEC ducking
    const zeroGain = ctx.createGain()
    zeroGain.gain.value = 0
    sharedMicProc = proc
    sharedMicZeroGain = zeroGain
    const ws = getWebSocketClient()
    proc.onaudioprocess = (e) => {
      if (sharedCallMuted || sharedCallHeld) return
      const floatData = e.inputBuffer.getChannelData(0)
      const int16 = downsampleTo8kInt16(floatData, ctx.sampleRate)
      if (ws && int16.length) {
        ws.send({ type: "sip:audio:tx", data: { pcmBase64: int16ToBase64(int16) } })
      }
    }
    src.connect(proc)
    proc.connect(zeroGain)
    zeroGain.connect(ctx.destination)
  } catch (_) {
    // Microphone permission may be blocked in headless/non-HTTPS environments; SIP signaling still works!
  }
}

function stopAudioEngineSingleton() {
  if (sharedMicProc) {
    try { sharedMicProc.disconnect() } catch (_) {}
    sharedMicProc = null
  }
  if (sharedMicZeroGain) {
    try { sharedMicZeroGain.disconnect() } catch (_) {}
    sharedMicZeroGain = null
  }
  if (sharedMicStream) {
    sharedMicStream.getTracks().forEach(t => t.stop())
    sharedMicStream = null
  }
  resetRxBuffer()
}

export function SipSoftphone({ mode = "panel" }: { mode?: "panel" | "floating" | "navbar" }) {
  const instanceSymbolRef = useRef<symbol | null>(null)
  if (!instanceSymbolRef.current) {
    instanceSymbolRef.current = Symbol(`sip-softphone-${mode}`)
  }
  const [sipState, setSipState] = useState<SipState | null>(null)
  const [dialInput, setDialInput] = useState("")
  const [openDrawer, setOpenDrawer] = useState(false)
  const [mobileTab, setMobileTab] = useState<"dialer" | "recents" | "line">("dialer")
  const [showInCallDtmf, setShowInCallDtmf] = useState(false)
  const [showInCallAudio, setShowInCallAudio] = useState(false)
  const [showInCallTransfer, setShowInCallTransfer] = useState(false)
  const [transferTarget, setTransferTarget] = useState("")
  const [handoffAlert, setHandoffAlert] = useState<{
    callId: string
    remoteNumber?: string
    remoteName?: string
    reason: string
    intentSummary: string
    customer?: {
      id?: number
      customerUniqueId?: string | null
      name?: string | null
      phone?: string | null
      email?: string | null
      address?: string | null
      username?: string | null
      planName?: string | null
      planEnd?: string | null
      isActive?: boolean | null
    } | null
  } | null>(null)
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)
  const [speakers, setSpeakers] = useState<Array<{ deviceId: string; label: string }>>([])
  const [mics, setMics] = useState<Array<{ deviceId: string; label: string }>>([])
  const [audioPermNote, setAudioPermNote] = useState("")
  const [speakerId, setSpeakerId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("sip_speaker_id") || ""
      sharedSpeakerId = saved
      return saved
    }
    return ""
  })
  const [micId, setMicId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("sip_mic_id") || ""
      sharedMicId = saved
      return saved
    }
    return ""
  })
  const [speakerMuted, setSpeakerMuted] = useState(false)
  const [speakerVol, setSpeakerVol] = useState(1.4)
  const [phonePos, setPhonePos] = useState<{ x: number; y: number } | null>(null)
  const [isDraggingPhone, setIsDraggingPhone] = useState(false)
  const [audioCtxState, setAudioCtxState] = useState<AudioContextState>(() => sharedAudioCtx?.state || "suspended")
  const [missedSeenAt, setMissedSeenAt] = useState<number>(() => {
    if (typeof window === "undefined") return 0
    const raw = window.localStorage.getItem("sip_missed_seen_at")
    return raw ? Number(raw) || 0 : 0
  })

  const ringTimerRef = useRef<number | null>(null)
  const lastInquiryCallIdRef = useRef<string>("")
  const dragOriginRef = useRef<{ pointerX: number; pointerY: number; startX: number; startY: number } | null>(null)

  const clampPhonePos = (x: number, y: number) => {
    if (typeof window === "undefined") return { x, y }
    const maxX = Math.max(8, window.innerWidth - 338)
    const maxY = Math.max(8, window.innerHeight - 120)
    return {
      x: Math.min(maxX, Math.max(8, x)),
      y: Math.min(maxY, Math.max(8, y)),
    }
  }

  useEffect(() => {
    if (mode !== "navbar" || typeof window === "undefined") return
    try {
      const saved = window.localStorage.getItem("sip_phone_pos")
      if (saved) {
        const parsed = JSON.parse(saved)
        if (typeof parsed?.x === "number" && typeof parsed?.y === "number") {
          setPhonePos(clampPhonePos(parsed.x, parsed.y))
          return
        }
      }
    } catch (_) {}
    setPhonePos(clampPhonePos(window.innerWidth - 354, 64))
  }, [mode])

  useEffect(() => {
    if (mode !== "navbar" || typeof window === "undefined") return
    const onResize = () => {
      setPhonePos(prev => (prev ? clampPhonePos(prev.x, prev.y) : prev))
    }
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [mode])

  useEffect(() => {
    if (!isDraggingPhone) return
    const onMove = (e: PointerEvent) => {
      const origin = dragOriginRef.current
      if (!origin) return
      const dx = e.clientX - origin.pointerX
      const dy = e.clientY - origin.pointerY
      setPhonePos(clampPhonePos(origin.startX + dx, origin.startY + dy))
    }
    const onUp = () => {
      setIsDraggingPhone(false)
      dragOriginRef.current = null
      setPhonePos(prev => {
        if (prev && typeof window !== "undefined") {
          window.localStorage.setItem("sip_phone_pos", JSON.stringify(prev))
        }
        return prev
      })
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onUp)
    return () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
    }
  }, [isDraggingPhone])

  const handlePhoneDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return
    const current = phonePos || clampPhonePos((typeof window !== "undefined" ? window.innerWidth - 354 : 800), 64)
    dragOriginRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startX: current.x,
      startY: current.y,
    }
    setPhonePos(current)
    setIsDraggingPhone(true)
  }

  const refreshAudioDevices = async (requestPermission = false) => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return
    try {
      if (requestPermission && navigator.mediaDevices.getUserMedia) {
        try {
          const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true })
          tempStream.getTracks().forEach(t => t.stop())
          setAudioPermNote("")
        } catch (_) {
          setAudioPermNote("Allow microphone permission in browser to see full hardware device names.")
        }
      }
      const devs = await navigator.mediaDevices.enumerateDevices()
      const outs = devs
        .filter(d => d.kind === "audiooutput" && d.deviceId)
        .map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || (d.deviceId === "default" ? "System Default Output" : `Speaker ${i + 1}`)
        }))
      const ins = devs
        .filter(d => d.kind === "audioinput" && d.deviceId)
        .map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || (d.deviceId === "default" ? "System Default Microphone" : `Microphone ${i + 1}`)
        }))
      setSpeakers(outs)
      setMics(ins)
      if (!outs.some(d => d.label && !/^Speaker \d+$/.test(d.label)) && !requestPermission) {
        setAudioPermNote("Click Detect Devices to unlock hardware names.")
      } else if (outs.some(d => d.label)) {
        setAudioPermNote("")
      }
    } catch (_) {}
  }

  const handleSpeakerChange = (nextId: string) => {
    sharedSpeakerId = nextId
    setSpeakerId(nextId)
    if (typeof window !== "undefined") window.localStorage.setItem("sip_speaker_id", nextId)
    getOrCreateAudioContext(true)
    applyAudioOutputRouting()
    playTestSpeakerChime()
  }

  const markMissedCallsSeen = () => {
    const now = Date.now()
    setMissedSeenAt(now)
    if (typeof window !== "undefined") {
      window.localStorage.setItem("sip_missed_seen_at", String(now))
    }
  }

  const handleMicChange = (nextId: string) => {
    sharedMicId = nextId
    setMicId(nextId)
    if (typeof window !== "undefined") window.localStorage.setItem("sip_mic_id", nextId)
    if (sipState?.activeCall?.state === "ESTABLISHED" || sipState?.activeCall?.state === "ANSWERING") {
      startMicCaptureSingleton(true)
    }
  }

  const handleToggleSpeakerMute = () => {
    const next = !speakerMuted
    sharedSpeakerMuted = next
    setSpeakerMuted(next)
    applyAudioOutputRouting()
  }

  const handleSpeakerVolChange = (val: number) => {
    sharedSpeakerVolume = val
    setSpeakerVol(val)
    applyAudioOutputRouting()
  }

  const fetchStatus = async () => {
    try {
      const res = await apiRequest<{ success: boolean; data: SipState }>("/asterisk/sip-client/status", { suppressToast: true } as any)
      if (res?.data) setSipState(res.data)
    } catch (_) {}
  }

  useEffect(() => {
    const onAudioStateChange = (nextState: AudioContextState) => setAudioCtxState(nextState)
    audioStateListeners.add(onAudioStateChange)

    const unlockFromGesture = () => {
      if (sharedAudioCtx?.state === "suspended") {
        getOrCreateAudioContext(true)
      } else if (sharedAudioEl && sharedAudioEl.paused && sharedSpeakerId && sharedSpeakerId !== "default") {
        sharedAudioEl.play().catch(() => {})
      }
    }
    if (typeof document !== "undefined") {
      document.addEventListener("pointerdown", unlockFromGesture, { passive: true })
      document.addEventListener("keydown", unlockFromGesture, { passive: true })
    }

    const sym = instanceSymbolRef.current!
    mountedInstances.add(sym)
    if (!activeAudioOwnerSymbol || mode === "navbar") {
      activeAudioOwnerSymbol = sym
    }
    fetchStatus()
    refreshAudioDevices()
    const onDeviceChange = () => refreshAudioDevices()
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener("devicechange", onDeviceChange)
    }
    const ws = getWebSocketClient()
    const isAudioOwner = () => activeAudioOwnerSymbol === sym
    const onState = (data: SipState) => {
      if (data) {
        setSipState(data)
        if (data.activeCall && mode === "navbar") {
          setOpenDrawer(true)
        }
      }
    }
    const onIncoming = (call: SipActiveCall) => {
      if (call) {
        setOpenDrawer(true)
        if (isAudioOwner()) {
          toast.success(`Incoming SIP call from ${call.remoteName || call.remoteNumber}`, { duration: 6000 })
        }
      }
    }
    const onEnded = (summary: any) => {
      stopAudioEngineSingleton()
      setShowInCallDtmf(false)
      setShowInCallAudio(false)
      if (summary?.reason && isAudioOwner()) {
        toast(`Call ended (${summary.disposition}${summary.durationSec ? ` · ${summary.durationSec}s` : ""})`)
      }
    }
    const onAudioRx = (pkt: { callId: string; pcmBase64: string }) => {
      if (!pkt?.pcmBase64 || !isAudioOwner()) return
      enqueueIncomingPcm(pkt.pcmBase64)
    }

    ws?.on("sip.state", onState)
    ws?.on("sip.call.incoming", onIncoming)
    ws?.on("sip.call.ended", onEnded)
    ws?.on("sip.audio.rx", onAudioRx)
    const poll = window.setInterval(fetchStatus, 15000)
    return () => {
      mountedInstances.delete(sym)
      if (activeAudioOwnerSymbol === sym) {
        const nextOwner = mountedInstances.values().next().value || null
        activeAudioOwnerSymbol = nextOwner
        if (!nextOwner) stopAudioEngineSingleton()
      }
      ws?.off("sip.state", onState)
      ws?.off("sip.call.incoming", onIncoming)
      ws?.off("sip.call.ended", onEnded)
      ws?.off("sip.audio.rx", onAudioRx)
      audioStateListeners.delete(onAudioStateChange)
      if (typeof document !== "undefined") {
        document.removeEventListener("pointerdown", unlockFromGesture)
        document.removeEventListener("keydown", unlockFromGesture)
      }
      if (typeof navigator !== "undefined" && navigator.mediaDevices?.removeEventListener) {
        navigator.mediaDevices.removeEventListener("devicechange", onDeviceChange)
      }
      window.clearInterval(poll)
    }
  }, [mode])

  const activeCall = sipState?.activeCall || null
  const isRingingInbound = activeCall?.direction === "inbound" && activeCall?.state === "RINGING"
  const isEstablished = activeCall?.state === "ESTABLISHED" || activeCall?.state === "ANSWERING"

  const unreadMissedCalls = useMemo(() => {
    const list = sipState?.recentCalls || []
    return list.filter(
      (c) => String(c.disposition || "").toUpperCase() === "MISSED" && new Date(c.endedAt).getTime() > missedSeenAt
    )
  }, [sipState?.recentCalls, missedSeenAt])
  const missedCount = unreadMissedCalls.length

  // Ensure speaker output is unmuted when a brand-new incoming or outgoing call begins & auto-trigger Call Inquiry
  useEffect(() => {
    if (typeof window === "undefined") return
    const cid = activeCall?.callId || ""
    if (cid && lastInquiryCallIdRef.current !== cid) {
      lastInquiryCallIdRef.current = cid
      if (sharedSpeakerMuted) {
        sharedSpeakerMuted = false
        setSpeakerMuted(false)
        applyAudioOutputRouting()
      }
      window.dispatchEvent(
        new CustomEvent("voip:call-inquiry-trigger", {
          detail: { action: "start", call: activeCall, extension: sipState?.extension || "" },
        })
      )
    } else if (!cid && lastInquiryCallIdRef.current) {
      const endedId = lastInquiryCallIdRef.current
      lastInquiryCallIdRef.current = ""
      window.dispatchEvent(
        new CustomEvent("voip:call-inquiry-trigger", {
          detail: { action: "end", callId: endedId },
        })
      )
    }
  }, [activeCall?.callId, sipState?.extension])

  // Live call duration timer + RX meter tick
  useEffect(() => {
    if (!activeCall) return
    refreshAudioDevices()
    const timer = window.setInterval(() => setTick(t => t + 1), 400)
    return () => window.clearInterval(timer)
  }, [activeCall?.callId])

  // Start / stop microphone + speaker when call enters ESTABLISHED (single owner only)
  useEffect(() => {
    if (isEstablished && activeAudioOwnerSymbol === instanceSymbolRef.current) {
      getOrCreateAudioContext(true)
      applyAudioOutputRouting()
      startMicCaptureSingleton()
    } else if (!activeCall && mountedInstances.size <= 1) {
      stopAudioEngineSingleton()
    }
  }, [isEstablished, activeCall?.callId])

  // Web Audio ringtone routed through sharedRxGain (so selected output speaker plays the ring!)
  useEffect(() => {
    if (!isRingingInbound || activeAudioOwnerSymbol !== instanceSymbolRef.current) {
      if (ringTimerRef.current) {
        window.clearInterval(ringTimerRef.current)
        ringTimerRef.current = null
      }
      return
    }
    const ringOnce = () => {
      try {
        const ctx = getOrCreateAudioContext()
        if (!ctx) return
        const gainTarget = sharedRxGain || ctx.destination
        const playTone = (freq: number, startOffset: number, dur: number) => {
          const osc = ctx.createOscillator()
          const g = ctx.createGain()
          osc.type = "sine"
          osc.frequency.value = freq
          g.gain.setValueAtTime(0.001, ctx.currentTime + startOffset)
          g.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + startOffset + 0.03)
          g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + dur)
          osc.connect(g)
          g.connect(gainTarget)
          osc.start(ctx.currentTime + startOffset)
          osc.stop(ctx.currentTime + startOffset + dur + 0.02)
        }
        playTone(587.33, 0, 0.24)
        playTone(783.99, 0.22, 0.34)
      } catch (_) {}
    }
    ringOnce()
    ringTimerRef.current = window.setInterval(ringOnce, 2000)
    return () => {
      if (ringTimerRef.current) {
        window.clearInterval(ringTimerRef.current)
        ringTimerRef.current = null
      }
    }
  }, [isRingingInbound])

  const formattedDuration = useMemo(() => {
    if (!activeCall?.answeredAt) return "00:00"
    const secs = Math.max(0, Math.floor((Date.now() - new Date(activeCall.answeredAt).getTime()) / 1000))
    const mm = String(Math.floor(secs / 60)).padStart(2, "0")
    const ss = String(secs % 60).padStart(2, "0")
    return `${mm}:${ss}`
  }, [activeCall?.answeredAt, tick])

  const handleRegister = async (ext?: string) => {
    setBusy(true)
    try {
      const res = await apiRequest<{ success: boolean; data: SipState }>("/asterisk/sip-client/register", {
        method: "POST",
        body: JSON.stringify(ext ? { extension: ext } : {})
      })
      if (res?.data) setSipState(res.data)
      toast.success(`SIP client registering extension ${ext || sipState?.extension || "1002"}`)
      setTimeout(fetchStatus, 1000)
    } catch (e: any) {
      toast.error(e?.message || "SIP registration failed")
    } finally {
      setBusy(false)
    }
  }

  const handleCall = async (num?: string) => {
    const target = (num || dialInput).trim()
    if (!target) return
    // Synchronously unlock Web Audio on user gesture before awaiting HTTP request
    if (sharedSpeakerMuted) {
      sharedSpeakerMuted = false
      setSpeakerMuted(false)
    }
    getOrCreateAudioContext(true)
    setBusy(true)
    try {
      const res = await apiRequest<{ success: boolean; data: SipState }>("/asterisk/sip-client/call", {
        method: "POST",
        body: JSON.stringify({ destination: target })
      })
      if (res?.data) setSipState(res.data)
      toast.success(`Calling ${target} from Ext ${sipState?.extension || ""}...`)
    } catch (e: any) {
      toast.error(e?.message || "Could not place call")
    } finally {
      setBusy(false)
    }
  }

  const handleAnswer = async () => {
    // Synchronously unlock Web Audio & speaker output on user gesture before awaiting HTTP request
    if (sharedSpeakerMuted) {
      sharedSpeakerMuted = false
      setSpeakerMuted(false)
    }
    getOrCreateAudioContext(true)
    applyAudioOutputRouting()
    try {
      const res = await apiRequest<{ success: boolean; data: SipState }>("/asterisk/sip-client/answer", { method: "POST" })
      if (res?.data) setSipState(res.data)
      startMicCaptureSingleton()
    } catch (e: any) {
      toast.error(e?.message || "Could not answer call")
    }
  }

  const handleHangup = async () => {
    try {
      const res = await apiRequest<{ success: boolean; data: SipState }>("/asterisk/sip-client/hangup", { method: "POST" })
      if (res?.data) setSipState(res.data)
      stopAudioEngineSingleton()
    } catch (e: any) {
      toast.error(e?.message || "Could not hang up")
    }
  }

  const handleKeyPress = async (digit: string) => {
    getOrCreateAudioContext()
    if (isEstablished) {
      await apiRequest("/asterisk/sip-client/dtmf", { method: "POST", body: JSON.stringify({ digit }) }).catch(() => {})
      toast.success(`DTMF ${digit}`)
    } else {
      setDialInput(prev => `${prev}${digit}`)
    }
  }

  useEffect(() => {
    sharedCallMuted = Boolean(sipState?.activeCall?.muted)
    sharedCallHeld = Boolean(sipState?.activeCall?.held)
  }, [sipState?.activeCall?.muted, sipState?.activeCall?.held])

  useEffect(() => {
    if (mode !== "navbar") return
    const ws = getWebSocketClient()
    if (!ws) return
    const unsubHandoff = ws.on("sip.ai.handoff", (payload: any) => {
      if (!payload?.callId) return
      setHandoffAlert({
        callId: String(payload.callId),
        remoteNumber: payload.remoteNumber,
        remoteName: payload.remoteName,
        reason: String(payload.reason || "Human assistance required"),
        intentSummary: String(payload.intentSummary || ""),
        customer: payload.customer || null,
      })
    })
    const unsubResolved = ws.on("sip.ai.handoff.resolved", () => {
      setHandoffAlert(null)
    })
    const unsubEnded = ws.on("sip.call.ended", () => {
      setHandoffAlert(null)
    })
    return () => {
      unsubHandoff()
      unsubResolved()
      unsubEnded()
    }
  }, [mode])

  const handleAcceptHandoff = () => {
    if (!handoffAlert) return
    getOrCreateAudioContext(true)
    applyAudioOutputRouting()
    startMicCaptureSingleton()
    try {
      getWebSocketClient()?.send({ type: "sip:ai:takeover", data: {} })
    } catch {}
    setHandoffAlert(null)
    setOpenDrawer(true)
    toast.success("Call accepted — you can speak with the customer now!")
  }

  const handleToggleMute = async () => {
    if (!activeCall) return
    try {
      const nextMuted = !activeCall.muted
      sharedCallMuted = nextMuted
      const res = await apiRequest<{ success: boolean; data: SipState }>("/asterisk/sip-client/mute", {
        method: "POST",
        body: JSON.stringify({ muted: nextMuted })
      })
      if (res?.data) setSipState(res.data)
      toast.success(nextMuted ? "Microphone muted" : "Microphone unmuted")
    } catch (e: any) {
      sharedCallMuted = Boolean(activeCall.muted)
      toast.error(e?.message || "Failed to toggle mute")
    }
  }

  const handleToggleHold = async () => {
    if (!activeCall) return
    try {
      const nextHeld = !activeCall.held
      sharedCallHeld = nextHeld
      const res = await apiRequest<{ success: boolean; data: SipState }>("/asterisk/sip-client/hold", {
        method: "POST",
        body: JSON.stringify({ held: nextHeld })
      })
      if (res?.data) setSipState(res.data)
      toast.success(nextHeld ? "Call placed on Hold (Music On Hold)" : "Call resumed")
    } catch (e: any) {
      sharedCallHeld = Boolean(activeCall.held)
      toast.error(e?.message || "Failed to toggle hold")
    }
  }

  const handleTransferCall = async () => {
    const target = transferTarget.trim()
    if (!activeCall || !target) return
    try {
      await apiRequest("/asterisk/sip-client/transfer", {
        method: "POST",
        body: JSON.stringify({ target })
      })
      toast.success(`Transferring call to ${target}`)
      setShowInCallTransfer(false)
      setTransferTarget("")
    } catch (e: any) {
      toast.error(e?.message || "Failed to transfer call")
    }
  }

  // NAVBAR MOBILE SIMULATOR MODE (Trigger in top Navbar opening realistic smartphone SIP softphone)
  if (mode === "navbar") {
    const recentList = sipState?.recentCalls || []
    const isRegistered = Boolean(sipState?.registered)
    const navButtonStyle = activeCall
      ? "bg-emerald-600 text-white hover:bg-emerald-700 border-emerald-500 shadow-sm"
      : missedCount > 0
        ? "border-rose-500/50 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
        : isRegistered
          ? "border-emerald-500/45 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
          : "border-orange-500/50 bg-orange-500/10 text-orange-600 hover:bg-orange-500/20 dark:text-orange-400"
    const navTitle = activeCall
      ? `${isRingingInbound ? "Incoming" : "On Call"}: ${activeCall.remoteNumber}`
      : missedCount > 0
        ? `${missedCount} Missed Call(s) · ${isRegistered ? "Phone Ready" : sipState?.registerState || "Offline"}`
        : isRegistered
          ? `Phone Online${sipState?.extension ? ` (Ext ${sipState.extension})` : ""}`
          : `Phone ${sipState?.registerState || "Offline"}`
    return (
      <>
        <Button
          type="button"
          variant={activeCall ? "default" : "outline"}
          size="sm"
          onClick={() => {
            getOrCreateAudioContext(true)
            setOpenDrawer(v => {
              const next = !v
              if (next && missedCount > 0 && !activeCall) {
                setMobileTab("recents")
                markMissedCallsSeen()
              }
              return next
            })
          }}
          title={navTitle}
          aria-label={navTitle}
          className={`relative h-8 gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-all ${navButtonStyle}`}
        >
          <span
            className={`size-2 rounded-full ${
              activeCall
                ? "animate-ping bg-white"
                : missedCount > 0
                  ? "bg-rose-500 animate-pulse"
                  : isRegistered
                    ? "bg-emerald-500"
                    : "bg-orange-500"
            }`}
          />
          {missedCount > 0 && !activeCall ? (
            <PhoneMissed className="size-3.5 text-rose-500" />
          ) : isRingingInbound ? (
            <PhoneIncoming className="size-3.5 animate-bounce" />
          ) : (
            <Phone className="size-3.5" />
          )}
          {activeCall ? (
            <span className="hidden sm:inline">
              {isRingingInbound
                ? `Incoming: ${activeCall.remoteNumber}`
                : `${activeCall.remoteNumber} · ${formattedDuration}`}
            </span>
          ) : missedCount > 0 ? (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
              {missedCount > 9 ? "9+" : missedCount}
            </span>
          ) : null}
        </Button>

        {handoffAlert && (
          <div className="fixed bottom-5 right-5 z-[120] w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl border border-amber-400/60 bg-slate-950/95 p-4 text-white shadow-2xl backdrop-blur-xl animate-in slide-in-from-bottom-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-2.5 w-2.5 rounded-full bg-amber-400 animate-ping" />
                <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-300 border border-amber-400/40">
                  Required Human
                </span>
              </div>
              <button
                type="button"
                onClick={() => setHandoffAlert(null)}
                className="text-slate-400 hover:text-white"
                aria-label="Dismiss handoff alert"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-2.5 space-y-2">
              <div>
                <div className="text-sm font-semibold text-white">
                  {handoffAlert.customer?.name || handoffAlert.remoteName || handoffAlert.remoteNumber || "Incoming Caller"}
                </div>
                <div className="text-xs text-slate-300 font-mono">
                  Caller: {handoffAlert.remoteNumber || "Unknown"}
                  {handoffAlert.customer?.username ? ` · User: ${handoffAlert.customer.username}` : ""}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-xs space-y-1">
                <div className="font-medium text-amber-200">{handoffAlert.reason}</div>
                {handoffAlert.intentSummary && (
                  <p className="text-slate-300 leading-relaxed">{handoffAlert.intentSummary}</p>
                )}
              </div>

              {handoffAlert.customer && (
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-2.5 text-[11px] text-emerald-100 space-y-0.5">
                  <div className="font-semibold text-emerald-300">Customer Details</div>
                  {handoffAlert.customer.phone && <div>Phone: {handoffAlert.customer.phone}</div>}
                  {handoffAlert.customer.planName && (
                    <div>
                      Plan: {handoffAlert.customer.planName} ({handoffAlert.customer.isActive ? "Active" : "Inactive"})
                    </div>
                  )}
                  {handoffAlert.customer.address && <div>Address: {handoffAlert.customer.address}</div>}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAcceptHandoff}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl"
                >
                  <PhoneCall className="size-3.5 mr-1.5" />
                  Accept &amp; Talk
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setHandoffAlert(null)}
                  className="border-white/20 bg-transparent text-slate-200 hover:bg-white/10 text-xs rounded-xl"
                >
                  Dismiss
                </Button>
              </div>
            </div>
          </div>
        )}

        {(openDrawer || isRingingInbound) && (
          <div
            className="fixed z-50"
            style={
              phonePos
                ? { left: `${phonePos.x}px`, top: `${phonePos.y}px` }
                : { right: "1rem", top: "4rem" }
            }
          >
            {/* Smartphone Chassis */}
            <div className={`w-[330px] overflow-hidden rounded-[2.4rem] border-[6px] border-slate-900 bg-slate-950 p-2 shadow-[0_24px_70px_-12px_rgba(0,0,0,0.65)] ring-1 ring-white/15 ${isDraggingPhone ? "ring-emerald-400/60" : ""}`}>
              {/* Inner Screen */}
              <div className="flex h-[560px] flex-col overflow-hidden rounded-[1.85rem] bg-background text-foreground">
                {/* Smartphone Top Status Bar + Dynamic Island (Drag Handle) */}
                <div
                  onPointerDown={handlePhoneDragStart}
                  onDoubleClick={() => {
                    if (typeof window !== "undefined") {
                      const reset = clampPhonePos(window.innerWidth - 354, 64)
                      setPhonePos(reset)
                      window.localStorage.setItem("sip_phone_pos", JSON.stringify(reset))
                    }
                  }}
                  title="Drag to move softphone · Double-click to reset position"
                  className="flex items-center justify-between bg-slate-900 px-4 pb-2 pt-2.5 text-[11px] font-medium text-white select-none touch-none cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-center gap-1.5 pointer-events-none">
                    <span className={`size-2 rounded-full ${sipState?.registered ? "bg-emerald-400 animate-pulse" : "bg-orange-400"}`} />
                    <span className="font-mono font-semibold text-white">
                      {sipState?.registered ? "SIP Ready" : sipState?.registerState || "Offline"}
                    </span>
                    {missedCount > 0 && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500/90 px-1.5 py-0.2 text-[9px] font-bold text-white">
                        <PhoneMissed className="size-2.5" />
                        {missedCount}
                      </span>
                    )}
                  </div>

                  {/* Dynamic Island Notch (KASHTRIX HD Animated) */}
                  <div
                    className={`flex items-center gap-1.5 rounded-full bg-black px-3 py-0.5 text-[10px] font-semibold tracking-wide text-white ring-1 transition-all duration-300 pointer-events-none ${
                      isRingingInbound
                        ? "scale-105 ring-emerald-400/60 shadow-[0_0_16px_rgba(52,199,89,0.5)]"
                        : isEstablished
                          ? "ring-sky-400/50 shadow-[0_0_12px_rgba(56,189,248,0.35)]"
                          : "ring-white/15"
                    }`}
                  >
                    {isRingingInbound || isEstablished ? (
                      <span className="flex items-end gap-[2px] h-2.5">
                        <span className="w-[2px] h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span className="w-[2px] h-2.5 rounded-full bg-emerald-300 animate-bounce" />
                        <span className="w-[2px] h-1.5 rounded-full bg-sky-400 animate-pulse" />
                      </span>
                    ) : (
                      <Radio className={`size-2.5 ${sipState?.registered ? "text-emerald-400" : "text-amber-400"}`} />
                    )}
                    <span className="bg-gradient-to-r from-white via-emerald-200 to-sky-200 bg-clip-text text-transparent">
                      {sipState?.registered || activeCall ? "KASHTRIX HD" : sipState?.registerState || "OFFLINE"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Signal className="size-3 text-emerald-400 pointer-events-none" />
                    <Wifi className="size-3 text-slate-300 pointer-events-none" />
                    {!activeCall && (
                      <button
                        type="button"
                        onPointerDown={e => e.stopPropagation()}
                        onClick={() => setOpenDrawer(false)}
                        className="ml-1 rounded-full bg-white/10 p-0.5 text-slate-200 hover:bg-white/20"
                        title="Close Phone Simulator"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Screen Body */}
                {activeCall ? (
                  /* iPHONE iOS INCOMING OR ACTIVE CALL SCREEN */
                  <div className="relative flex flex-1 flex-col justify-between overflow-hidden bg-gradient-to-b from-[#0b1324] via-[#111b33] to-[#050811] p-5 text-white">
                    {/* Ambient iOS glow backdrop */}
                    <div className={`pointer-events-none absolute -top-16 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full blur-3xl transition-opacity duration-500 ${isRingingInbound ? "bg-emerald-500/25 animate-pulse" : "bg-sky-500/20"}`} />

                    <div className="relative z-10 mt-1 text-center space-y-2">
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-0.5 text-[10px] font-semibold uppercase tracking-widest backdrop-blur-md">
                        <span className={`size-1.5 rounded-full ${isRingingInbound ? "bg-emerald-400 animate-ping" : "bg-sky-400 animate-pulse"}`} />
                        <span>
                          {isRingingInbound ? "KASHTRIX HD · INCOMING" : activeCall.held ? "KASHTRIX HD · ON HOLD" : `KASHTRIX HD · ${activeCall.state}`}
                        </span>
                      </div>

                      {/* Concentric Animated iPhone Caller Avatar */}
                      <div className="relative mx-auto mt-3 flex size-24 items-center justify-center">
                        {isRingingInbound && (
                          <>
                            <span className="absolute inset-0 rounded-full bg-emerald-400/25 animate-ping" />
                            <span className="absolute -inset-2 rounded-full border border-emerald-400/30 animate-pulse" />
                          </>
                        )}
                        {isEstablished && !activeCall.held && (
                          <span className="absolute -inset-1.5 rounded-full border border-sky-400/35 animate-pulse" />
                        )}
                        <div
                          style={{
                            backgroundColor: isRingingInbound ? "rgba(16, 185, 129, 0.22)" : "rgba(14, 165, 233, 0.2)",
                          }}
                          className={`relative flex size-20 items-center justify-center rounded-full shadow-2xl ring-2 ${
                            isRingingInbound ? "ring-emerald-400/60" : "ring-sky-400/50"
                          }`}
                        >
                          {isRingingInbound ? (
                            <PhoneIncoming className="size-8 animate-bounce text-emerald-300" />
                          ) : (
                            <PhoneCall className="size-8 text-sky-200" />
                          )}
                        </div>
                      </div>

                      <div className="pt-1">
                        <div
                          style={{ color: "#ffffff" }}
                          className="truncate text-[26px] font-bold tracking-tight leading-tight text-white"
                        >
                          {activeCall.remoteName || activeCall.remoteNumber}
                        </div>
                        <div style={{ color: "#bae6fd" }} className="mt-0.5 font-mono text-xs text-sky-200">
                          {activeCall.remoteName && activeCall.remoteName !== activeCall.remoteNumber
                            ? activeCall.remoteNumber
                            : activeCall.direction === "inbound"
                              ? "Incoming Voice Call"
                              : "Outgoing Voice Call"}
                        </div>
                        <div
                          style={{ color: isRingingInbound ? "#6ee7b7" : "#f8fafc" }}
                          className={`mt-1 font-mono text-base font-medium ${isRingingInbound ? "animate-pulse" : ""}`}
                        >
                          {isRingingInbound ? "iPhone Audio · Ringing..." : formattedDuration}
                        </div>
                        {activeCall.aiHandled && (
                          <div className="mt-2 flex flex-col items-center gap-1.5">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/50 bg-violet-500/25 px-3 py-0.5 text-[11px] font-semibold text-violet-100">
                              AI Live Handling Call ({activeCall.aiStatus || "ready"})
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                try {
                                  getWebSocketClient()?.send({ type: "sip:ai:takeover", data: {} })
                                  toast.success("Took over call from AI")
                                } catch {}
                              }}
                              className="rounded-full border border-amber-400/50 bg-amber-500/20 px-3 py-0.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/35"
                            >
                              Take Over Call
                            </button>
                          </div>
                        )}
                        {audioCtxState !== "running" && (
                          <button
                            type="button"
                            onClick={() => {
                              if (sharedSpeakerMuted) {
                                sharedSpeakerMuted = false
                                setSpeakerMuted(false)
                              }
                              getOrCreateAudioContext(true)
                              applyAudioOutputRouting()
                            }}
                            className="mx-auto mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-3 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/35"
                          >
                            <Volume2 className="size-3.5 animate-pulse" />
                            Tap to Enable Call Audio
                          </button>
                        )}
                      </div>

                      {/* Live Audio Level Bar */}
                      {!isRingingInbound && (
                        <div className="space-y-1 pt-0.5">
                          <div className="mx-auto h-1 w-36 overflow-hidden rounded-full bg-white/15">
                            <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400 transition-all duration-150" style={{ width: `${sharedRxLevelPct}%` }} />
                          </div>
                          <p className="text-[10px] text-slate-300/75">
                            {activeCall.held
                              ? "Call paused on Hold"
                              : activeCall.muted
                                ? "Microphone muted"
                                : `RX ${activeCall.rxPkts ?? sharedRxFrameCount} · TX ${activeCall.txPkts ?? 0} · ${sharedRxLevelPct}%`}
                          </p>
                        </div>
                      )}
                    </div>

                    {isRingingInbound ? (
                      <div className="relative z-10 space-y-4 pb-2">
                        {/* Quick Speaker Selector (Responsive, never overflows) */}
                        <div className="flex min-w-0 items-center gap-1.5 rounded-2xl border border-white/10 bg-white/10 px-2.5 py-1.5 backdrop-blur-md">
                          <Volume2 className="size-3.5 shrink-0 text-emerald-300" />
                          <select
                            value={speakerId}
                            onChange={e => handleSpeakerChange(e.target.value)}
                            className="min-w-0 w-full flex-1 truncate bg-transparent text-[11px] text-white outline-none [&>option]:bg-slate-900 [&>option]:text-white"
                            title="Select Output Speaker"
                          >
                            <option value="">Default Speaker (Kashtrix HD)</option>
                            {speakers.map(s => (
                              <option key={s.deviceId} value={s.deviceId}>{s.label}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => refreshAudioDevices(true)}
                            className="shrink-0 rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
                            title="Refresh Hardware Audio Devices"
                          >
                            <RefreshCw className="size-3" />
                          </button>
                        </div>

                        <div className="flex items-center justify-around px-2">
                          <div className="flex flex-col items-center gap-2">
                            <button
                              type="button"
                              onClick={handleHangup}
                              className="flex size-16 items-center justify-center rounded-full bg-[#FF3B30] text-white shadow-[0_8px_24px_rgba(255,59,48,0.5)] transition hover:bg-[#e53429] active:scale-90"
                            >
                              <PhoneOff className="size-7" />
                            </button>
                            <span className="text-xs font-medium text-slate-200">Decline</span>
                          </div>
                          <div className="flex flex-col items-center gap-2">
                            <div className="relative flex items-center justify-center">
                              <span className="absolute inset-0 rounded-full bg-[#34C759]/50 animate-ping" />
                              <button
                                type="button"
                                onClick={handleAnswer}
                                className="relative flex size-16 items-center justify-center rounded-full bg-[#34C759] text-white shadow-[0_8px_28px_rgba(52,199,89,0.6)] transition hover:bg-[#2db84e] active:scale-90"
                              >
                                <PhoneIncoming className="size-7 animate-bounce" />
                              </button>
                            </div>
                            <span className="text-xs font-medium text-white">Accept</span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="relative z-10 space-y-3 pb-1">
                        {showInCallDtmf ? (
                          <div className="grid grid-cols-3 justify-items-center gap-2 rounded-2xl border border-white/10 bg-white/10 p-3 backdrop-blur-md">
                            {KEYPAD_META.map(k => (
                              <button
                                key={k.digit}
                                type="button"
                                onClick={() => handleKeyPress(k.digit)}
                                className="flex size-11 flex-col items-center justify-center rounded-full bg-white/15 text-sm font-medium hover:bg-white/25 active:scale-95"
                              >
                                <span className="leading-none">{k.digit}</span>
                                {k.letters && <span className="text-[7px] tracking-widest text-white/60">{k.letters}</span>}
                              </button>
                            ))}
                          </div>
                        ) : showInCallAudio ? (
                          <div className="space-y-2 rounded-2xl border border-white/15 bg-black/50 p-3 text-left backdrop-blur-md">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-semibold text-white">Hardware Audio Devices</span>
                              <button
                                type="button"
                                onClick={() => refreshAudioDevices(true)}
                                className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-emerald-300 hover:bg-white/20"
                              >
                                <RefreshCw className="size-2.5" /> Detect
                              </button>
                            </div>
                            <div className="space-y-1 min-w-0">
                              <label className="text-[10px] text-slate-300">Output Speaker</label>
                              <select
                                value={speakerId}
                                onChange={e => handleSpeakerChange(e.target.value)}
                                className="w-full min-w-0 max-w-full truncate rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-[11px] text-white"
                              >
                                <option value="">System Default Speaker</option>
                                {speakers.map(s => (
                                  <option key={s.deviceId} value={s.deviceId}>{s.label}</option>
                                ))}
                              </select>
                            </div>
                            <div className="space-y-1 min-w-0">
                              <label className="text-[10px] text-slate-300">Input Microphone</label>
                              <select
                                value={micId}
                                onChange={e => handleMicChange(e.target.value)}
                                className="w-full min-w-0 max-w-full truncate rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-[11px] text-white"
                              >
                                <option value="">System Default Microphone</option>
                                {mics.map(m => (
                                  <option key={m.deviceId} value={m.deviceId}>{m.label}</option>
                                ))}
                              </select>
                            </div>
                            {audioPermNote && <p className="text-[9px] text-amber-300">{audioPermNote}</p>}
                          </div>
                        ) : showInCallTransfer ? (
                          <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/10 p-3 backdrop-blur-md">
                            <div className="flex items-center justify-between text-[11px] font-medium text-white">
                              <span>Transfer Call (Blind)</span>
                              <button type="button" onClick={() => setShowInCallTransfer(false)} className="text-slate-300 hover:text-white">
                                Back
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Input
                                value={transferTarget}
                                onChange={e => setTransferTarget(e.target.value)}
                                onKeyDown={e => { if (e.key === "Enter") handleTransferCall() }}
                                placeholder="Extension (e.g. 1001)"
                                className="h-8 border-white/20 bg-slate-900/90 text-xs text-white placeholder:text-slate-400"
                              />
                              <Button
                                type="button"
                                size="sm"
                                onClick={handleTransferCall}
                                disabled={!transferTarget.trim()}
                                className="h-8 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                              >
                                Send
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-3 justify-items-center gap-y-3 text-center">
                            <button
                              type="button"
                              onClick={handleToggleMute}
                              className={`flex size-[58px] flex-col items-center justify-center gap-0.5 rounded-full text-[10px] backdrop-blur-md transition active:scale-95 ${
                                activeCall.muted ? "bg-white text-slate-950 font-semibold" : "bg-white/15 text-white hover:bg-white/25"
                              }`}
                            >
                              {activeCall.muted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                              <span>{activeCall.muted ? "Unmute" : "Mute"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => { setShowInCallAudio(false); setShowInCallDtmf(v => !v) }}
                              className="flex size-[58px] flex-col items-center justify-center gap-0.5 rounded-full bg-white/15 text-[10px] text-white backdrop-blur-md transition hover:bg-white/25 active:scale-95"
                            >
                              <Grid3X3 className="size-4" />
                              <span>Keypad</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => { setShowInCallDtmf(false); setShowInCallAudio(v => !v); refreshAudioDevices() }}
                              className={`flex size-[58px] flex-col items-center justify-center gap-0.5 rounded-full text-[10px] backdrop-blur-md transition active:scale-95 ${
                                speakerMuted ? "bg-rose-500/80 text-white" : "bg-white/15 text-white hover:bg-white/25"
                              }`}
                            >
                              {speakerMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                              <span>Audio</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleToggleHold}
                              className={`flex size-[58px] flex-col items-center justify-center gap-0.5 rounded-full text-[10px] backdrop-blur-md transition active:scale-95 ${
                                activeCall.held ? "bg-amber-400 text-slate-950 font-semibold" : "bg-white/15 text-white hover:bg-white/25"
                              }`}
                            >
                              {activeCall.held ? <Play className="size-4" /> : <Pause className="size-4" />}
                              <span>{activeCall.held ? "Resume" : "Hold"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleToggleSpeakerMute}
                              className={`flex size-[58px] flex-col items-center justify-center gap-0.5 rounded-full text-[10px] backdrop-blur-md transition active:scale-95 ${
                                speakerMuted ? "bg-white text-slate-950 font-semibold" : "bg-white/15 text-white hover:bg-white/25"
                              }`}
                            >
                              {speakerMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                              <span>{speakerMuted ? "Spk Off" : "Spk On"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => { setShowInCallDtmf(false); setShowInCallAudio(false); setShowInCallTransfer(v => !v) }}
                              className="flex size-[58px] flex-col items-center justify-center gap-0.5 rounded-full bg-white/15 text-[10px] text-white backdrop-blur-md transition hover:bg-white/25 active:scale-95"
                            >
                              <PhoneForwarded className="size-4 text-sky-300" />
                              <span>Transfer</span>
                            </button>
                          </div>
                        )}

                        <div className="flex flex-col items-center gap-1.5 pt-1">
                          {(showInCallDtmf || showInCallAudio) && (
                            <button
                              type="button"
                              onClick={() => { setShowInCallDtmf(false); setShowInCallAudio(false) }}
                              className="text-[11px] text-slate-300 underline"
                            >
                              Back to Controls
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={handleHangup}
                            className="flex size-14 items-center justify-center rounded-full bg-[#FF3B30] text-white shadow-[0_6px_22px_rgba(255,59,48,0.45)] transition hover:bg-[#e53429] active:scale-90"
                            title="End Call"
                          >
                            <PhoneOff className="size-6" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* IDLE iPHONE iOS PHONE APP SCREENS */
                  <div className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden px-4 pb-3 pt-2">
                    {mobileTab === "dialer" && (
                      <>
                        {/* iOS Number Display */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                            <span className="font-mono">{sipState?.pbxHost || "10.3.2.16"}:{sipState?.pbxPort || 5060}</span>
                            <button
                              type="button"
                              onClick={() => handleRegister(sipState?.extension || "1002")}
                              className="inline-flex items-center gap-1 text-[#007AFF] hover:underline"
                            >
                              <RefreshCw className={`size-2.5 ${busy ? "animate-spin" : ""}`} /> Sync
                            </button>
                          </div>
                          <div className="relative flex items-center justify-center px-6">
                            <input
                              value={dialInput}
                              onChange={e => setDialInput(e.target.value)}
                              onKeyDown={e => { if (e.key === "Enter") handleCall() }}
                              placeholder="Enter number"
                              className="w-full bg-transparent py-1 text-center text-[26px] font-light tracking-tight text-foreground outline-none placeholder:text-base placeholder:font-normal placeholder:text-muted-foreground/70"
                            />
                            {dialInput && (
                              <button
                                type="button"
                                onClick={() => setDialInput(v => v.slice(0, -1))}
                                className="absolute right-0 rounded-full p-1.5 text-muted-foreground hover:bg-muted"
                                title="Backspace"
                              >
                                <Delete className="size-4" />
                              </button>
                            )}
                          </div>
                          <div className="flex justify-center gap-1.5 text-[10px]">
                            <button
                              type="button"
                              onClick={() => setDialInput("1001")}
                              className="rounded-full bg-muted/70 px-2.5 py-0.5 font-medium text-foreground/80 transition hover:bg-muted"
                            >
                              Ext 1001
                            </button>
                            <button
                              type="button"
                              onClick={() => setDialInput("6100")}
                              className="rounded-full bg-muted/70 px-2.5 py-0.5 font-medium text-foreground/80 transition hover:bg-muted"
                            >
                              Trunk 6100
                            </button>
                          </div>
                        </div>

                        {/* Authentic iPhone Circular Dialer Grid */}
                        <div className="mx-auto grid w-full max-w-[228px] grid-cols-3 justify-items-center gap-x-4 gap-y-2.5 py-1">
                          {KEYPAD_META.map(k => (
                            <button
                              key={k.digit}
                              type="button"
                              onClick={() => handleKeyPress(k.digit)}
                              className="flex size-[60px] flex-col items-center justify-center rounded-full bg-slate-200/75 text-foreground transition hover:bg-slate-300/80 active:scale-90 dark:bg-zinc-800/85 dark:hover:bg-zinc-700/85"
                            >
                              <span className="text-[24px] font-normal leading-none tracking-tight">{k.digit}</span>
                              {k.letters && (
                                <span className="mt-0.5 text-[8.5px] font-semibold tracking-[0.2em] text-muted-foreground">
                                  {k.letters}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>

                        {/* Authentic iPhone Vibrant Green Circular Call Button */}
                        <div className="flex justify-center pb-0.5">
                          <button
                            type="button"
                            onClick={() => handleCall()}
                            disabled={busy || !dialInput.trim() || !sipState?.registered}
                            className="flex size-[60px] items-center justify-center rounded-full bg-[#34C759] text-white shadow-[0_8px_22px_rgba(52,199,89,0.45)] transition hover:bg-[#2db84e] active:scale-90 disabled:opacity-40"
                            title="Place Call"
                          >
                            <Phone className="size-6 fill-current" />
                          </button>
                        </div>
                      </>
                    )}

                    {mobileTab === "recents" && (
                      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
                        <p className="text-xs font-semibold text-muted-foreground">Recent SIP Calls</p>
                        {recentList.length === 0 ? (
                          <div className="py-16 text-center text-xs text-muted-foreground">
                            No recent SIP calls yet. Dial any extension or receive a call on Ext {sipState?.extension || "1002"}.
                          </div>
                        ) : (
                          recentList.map(c => (
                            <div
                              key={c.callId}
                              className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/20 p-2.5 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                {String(c.disposition || "").toUpperCase() === "MISSED" ? (
                                  <PhoneMissed className="size-4 text-rose-500" />
                                ) : c.direction === "inbound" ? (
                                  <ArrowDownLeft className="size-4 text-sky-500" />
                                ) : (
                                  <ArrowUpRight className="size-4 text-emerald-500" />
                                )}
                                <div>
                                  <p className="font-semibold text-foreground">{c.remoteNumber}</p>
                                  <p className={`text-[10px] ${String(c.disposition || "").toUpperCase() === "MISSED" ? "font-semibold text-rose-500" : "text-muted-foreground"}`}>
                                    {c.disposition} · {c.durationSec}s
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setDialInput(c.remoteNumber)
                                  setMobileTab("dialer")
                                  handleCall(c.remoteNumber)
                                }}
                                className="rounded-full bg-emerald-600/15 p-2 text-emerald-600 hover:bg-emerald-600 hover:text-white"
                                title={`Call ${c.remoteNumber}`}
                              >
                                <Phone className="size-3.5" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {mobileTab === "line" && (
                      <div className="min-w-0 flex-1 space-y-2.5 overflow-y-auto overflow-x-hidden pr-0.5 text-xs">
                        <div className="rounded-2xl border border-border bg-muted/20 p-3 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold">KASHTRIX HD Line</span>
                            <Badge variant={sipState?.registered ? "success" : "secondary"}>
                              {sipState?.registerState || "UNREGISTERED"}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground">Extension: <b className="text-foreground">{sipState?.extension || "1002"}</b></p>
                          <p className="truncate text-muted-foreground">SIP Server: <b className="text-foreground">{sipState?.pbxHost || "10.3.2.16"}:{sipState?.pbxPort || 5060}</b></p>
                          <p className="truncate text-muted-foreground">Local UDP: <span className="font-mono text-foreground">{sipState?.localEndpoint || "—"}</span></p>
                          {sipState?.lastError && (
                            <p className="break-words text-red-500">Error: {sipState.lastError}</p>
                          )}
                        </div>
                        <div className="min-w-0 space-y-2 rounded-2xl border border-border bg-muted/15 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-foreground">Hardware Audio Devices</span>
                            <button
                              type="button"
                              onClick={() => refreshAudioDevices(true)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-[#007AFF] hover:bg-muted"
                              title="Detect Speakers & Microphones"
                            >
                              <RefreshCw className="size-2.5" /> Detect Devices
                            </button>
                          </div>

                          <div className="min-w-0 space-y-1">
                            <label className="block text-[10px] font-medium text-muted-foreground">Output Speaker ({speakers.length})</label>
                            <div className="flex min-w-0 items-center gap-1.5">
                              <select
                                value={speakerId}
                                onChange={e => handleSpeakerChange(e.target.value)}
                                className="min-w-0 w-full flex-1 truncate rounded-lg border border-border bg-background px-2 py-1.5 text-[11px]"
                              >
                                <option value="">System Default (Kashtrix HD)</option>
                                {speakers.map(s => (
                                  <option key={s.deviceId} value={s.deviceId}>{s.label}</option>
                                ))}
                              </select>
                              <Button size="sm" variant="outline" className="shrink-0 px-2" onClick={() => { refreshAudioDevices(true); playTestSpeakerChime() }} title="Test Speaker Output">
                                <Volume2 className="size-3.5" />
                              </Button>
                            </div>
                          </div>

                          <div className="min-w-0 space-y-1">
                            <label className="block text-[10px] font-medium text-muted-foreground">Input Microphone ({mics.length})</label>
                            <select
                              value={micId}
                              onChange={e => handleMicChange(e.target.value)}
                              className="min-w-0 w-full truncate rounded-lg border border-border bg-background px-2 py-1.5 text-[11px]"
                            >
                              <option value="">System Default Microphone</option>
                              {mics.map(m => (
                                <option key={m.deviceId} value={m.deviceId}>{m.label}</option>
                              ))}
                            </select>
                          </div>

                          {audioPermNote && <p className="text-[10px] text-amber-600 dark:text-amber-400">{audioPermNote}</p>}

                          <div className="flex items-center gap-2 pt-0.5">
                            <span className="w-12 shrink-0 text-[10px] text-muted-foreground">Vol {Math.round(speakerVol * 100)}%</span>
                            <input
                              type="range"
                              min="0.2"
                              max="2"
                              step="0.1"
                              value={speakerVol}
                              onChange={e => handleSpeakerVolChange(parseFloat(e.target.value))}
                              className="min-w-0 flex-1 accent-[#34C759]"
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <p className="font-semibold text-muted-foreground">Re-register / Switch SIP Line</p>
                          <div className="flex gap-2">
                            <Button size="sm" variant="outline" className="flex-1" disabled={busy} onClick={() => handleRegister("1002")}>
                              Ext 1002
                            </Button>
                            <Button size="sm" variant="outline" className="flex-1" disabled={busy} onClick={() => handleRegister("1001")}>
                              Ext 1001
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Bottom Mobile App Tabs + iPhone Home Indicator */}
                    <div className="border-t border-border pt-2">
                      <div className="grid grid-cols-3 text-[11px] font-medium">
                        <button
                          type="button"
                          onClick={() => setMobileTab("dialer")}
                          className={`flex flex-col items-center gap-0.5 py-1 ${mobileTab === "dialer" ? "text-primary" : "text-muted-foreground"}`}
                        >
                          <Grid3X3 className="size-4" />
                          <span>Keypad</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMobileTab("recents")
                            markMissedCallsSeen()
                          }}
                          className={`relative flex flex-col items-center gap-0.5 py-1 ${mobileTab === "recents" ? "text-primary" : "text-muted-foreground"}`}
                        >
                          {missedCount > 0 ? <PhoneMissed className="size-4 text-rose-500" /> : <Clock className="size-4" />}
                          <span>Recents</span>
                          {missedCount > 0 && (
                            <span className="absolute right-4 top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                              {missedCount}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setMobileTab("line")}
                          className={`flex flex-col items-center gap-0.5 py-1 ${mobileTab === "line" ? "text-primary" : "text-muted-foreground"}`}
                        >
                          <Volume2 className="size-4" />
                          <span>SIP Line</span>
                        </button>
                      </div>
                      <div className="mx-auto mt-1.5 h-1 w-24 rounded-full bg-foreground/20" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </>
    )
  }

  // FLOATING MODE (Legacy global incoming call alert + mini dialer button across the app)
  if (mode === "floating") {
    if (!sipState && !openDrawer) return null
    return (
      <div className="fixed bottom-5 left-5 z-50 flex flex-col items-start gap-2">
        {(openDrawer || activeCall) && (
          <div className="w-80 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`size-2.5 rounded-full ${sipState?.registered ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`} />
                <span className="text-xs font-bold">
                  SIP Ext {sipState?.extension || "1002"}
                </span>
                <Badge variant="outline" className="text-[10px]">
                  {sipState?.registered ? "Registered" : sipState?.registerState || "Offline"}
                </Badge>
              </div>
              {!activeCall && (
                <button type="button" onClick={() => setOpenDrawer(false)} className="text-muted-foreground hover:text-foreground">
                  <X className="size-4" />
                </button>
              )}
            </div>

            {activeCall ? (
              <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-primary">
                      {isRingingInbound ? "Incoming Call..." : activeCall.state}
                    </p>
                    <p className="text-base font-bold text-foreground">{activeCall.remoteName || activeCall.remoteNumber}</p>
                  </div>
                  <span className="font-mono text-sm font-semibold">{formattedDuration}</span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {isRingingInbound ? (
                    <>
                      <Button size="sm" onClick={handleAnswer} className="flex-1 bg-emerald-600 text-white hover:bg-emerald-700">
                        <PhoneIncoming className="mr-1 size-3.5" /> Answer
                      </Button>
                      <Button size="sm" variant="destructive" onClick={handleHangup} className="flex-1">
                        <PhoneOff className="mr-1 size-3.5" /> Reject
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button size="sm" variant={activeCall.muted ? "secondary" : "outline"} onClick={handleToggleMute}>
                        {activeCall.muted ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
                      </Button>
                      <Button size="sm" variant={activeCall.held ? "secondary" : "outline"} onClick={handleToggleHold}>
                        {activeCall.held ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
                      </Button>
                      <Button size="sm" variant="destructive" onClick={handleHangup} className="ml-auto flex-1">
                        <PhoneOff className="mr-1 size-3.5" /> Hang Up
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex gap-1.5">
                  <Input
                    value={dialInput}
                    onChange={e => setDialInput(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") handleCall() }}
                    placeholder="Dial ext (1001) or phone..."
                    className="h-8 text-xs"
                  />
                  <Button size="sm" onClick={() => handleCall()} disabled={busy || !dialInput.trim()} className="h-8 bg-emerald-600 text-white hover:bg-emerald-700">
                    <PhoneCall className="size-3.5" />
                  </Button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {KEYPAD.map(k => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handleKeyPress(k)}
                      className="rounded-lg border border-border bg-background py-1.5 text-xs font-semibold hover:bg-muted"
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <Button
          size="sm"
          variant={sipState?.registered ? "outline" : "secondary"}
          onClick={() => {
            getOrCreateAudioContext()
            setOpenDrawer(v => !v)
          }}
          className="gap-2 rounded-full border-border bg-card shadow-md"
        >
          <span className={`size-2 rounded-full ${activeCall ? "animate-ping bg-emerald-500" : sipState?.registered ? "bg-emerald-500" : "bg-amber-500"}`} />
          <Phone className="size-3.5 text-primary" />
          <span className="text-xs font-semibold">
            {activeCall ? `On Call (${activeCall.remoteNumber})` : `SIP ${sipState?.extension || "1002"}`}
          </span>
        </Button>
      </div>
    )
  }

  // FULL PANEL MODE (Inside Asterisk Dashboard)
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Registration + Dialpad + Active Call Control */}
      <div className="space-y-4 rounded-xl border border-border bg-card p-5 lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div className={`flex size-9 items-center justify-center rounded-xl border ${sipState?.registered ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" : "border-amber-500/40 bg-amber-500/10 text-amber-600"}`}>
              <Phone className="size-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">
                SIP Softphone · Ext {sipState?.extension || "1002"}
              </h3>
              <p className="text-[11px] text-muted-foreground">
                KASHTRIX HD · {sipState?.pbxHost || "10.3.2.16"}:{sipState?.pbxPort || 5060} (Bidirectional Voice)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={sipState?.registered ? "success" : "secondary"}>
              {sipState?.registered ? "Registered & Ready" : sipState?.registerState || "Connecting..."}
            </Badge>
            <Button size="sm" variant="outline" onClick={() => handleRegister(sipState?.extension || "1002")} disabled={busy}>
              <RefreshCw className={`size-3.5 ${busy ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>

        {/* Active Call Banner OR Dialer */}
        {activeCall ? (
          <div className="space-y-4 rounded-xl border border-primary/30 bg-primary/5 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Radio className="size-4 animate-pulse text-emerald-500" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-primary">
                    {activeCall.direction === "inbound" ? "Inbound Call" : "Outbound Call"} · {activeCall.state}
                  </p>
                  <p className="text-lg font-bold text-foreground">{activeCall.remoteName || activeCall.remoteNumber}</p>
                </div>
              </div>
              <div className="text-right">
                <span className="font-mono text-lg font-bold text-foreground">{formattedDuration}</span>
                <p className="text-[10px] text-muted-foreground">RTP PCMU 8kHz</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {isRingingInbound ? (
                <>
                  <Button onClick={handleAnswer} className="flex-1 bg-emerald-600 text-white hover:bg-emerald-700">
                    <PhoneIncoming className="mr-1.5 size-4" /> Answer Call
                  </Button>
                  <Button variant="destructive" onClick={handleHangup} className="flex-1">
                    <PhoneOff className="mr-1.5 size-4" /> Reject
                  </Button>
                </>
              ) : (
                <>
                  <Button variant={activeCall.muted ? "secondary" : "outline"} onClick={handleToggleMute} className="flex-1">
                    {activeCall.muted ? <MicOff className="mr-1.5 size-4" /> : <Mic className="mr-1.5 size-4" />}
                    {activeCall.muted ? "Unmute" : "Mute"}
                  </Button>
                  <Button variant={activeCall.held ? "secondary" : "outline"} onClick={handleToggleHold} className="flex-1">
                    {activeCall.held ? <Play className="mr-1.5 size-4" /> : <Pause className="mr-1.5 size-4" />}
                    {activeCall.held ? "Resume" : "Hold"}
                  </Button>
                  <Button variant="destructive" onClick={handleHangup} className="flex-1">
                    <PhoneOff className="mr-1.5 size-4" /> Hang Up
                  </Button>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input
                value={dialInput}
                onChange={e => setDialInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") handleCall() }}
                placeholder="Enter extension (e.g. 1001) or phone number..."
                className="font-mono text-sm"
              />
              {dialInput && (
                <Button variant="outline" size="icon" onClick={() => setDialInput(v => v.slice(0, -1))} title="Backspace">
                  <Delete className="size-4" />
                </Button>
              )}
              <Button onClick={() => handleCall()} disabled={busy || !dialInput.trim() || !sipState?.registered} className="bg-emerald-600 text-white hover:bg-emerald-700">
                <PhoneCall className="mr-1.5 size-4" /> Call
              </Button>
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px]">
              <span className="text-muted-foreground">Quick dial:</span>
              <button type="button" onClick={() => handleCall("1001")} className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 font-medium hover:bg-muted">
                Ext 1001
              </button>
              <button type="button" onClick={() => handleCall("6100")} className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 font-medium hover:bg-muted">
                Yeastar Trunk (6100)
              </button>
            </div>
          </div>
        )}

        {/* Keypad (Works as Dialer when idle & DTMF when on call) */}
        <div className="grid grid-cols-3 gap-2">
          {KEYPAD.map(digit => (
            <button
              key={digit}
              type="button"
              onClick={() => handleKeyPress(digit)}
              className="flex h-11 items-center justify-center rounded-xl border border-border bg-background text-sm font-bold text-foreground transition-colors hover:bg-muted active:scale-95"
            >
              {digit}
            </button>
          ))}
        </div>
      </div>

      {/* Right: Connection Details + Bidirectional Audio + Recent SIP Calls */}
      <div className="space-y-4 lg:col-span-7">
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground">Assigned Extension & SIP Registration</h3>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => handleRegister("1002")} disabled={busy}>
                Register 1002 (Admin)
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleRegister("1001")} disabled={busy}>
                Register 1001
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-background p-3">
              <p className="text-muted-foreground">Assigned Ext</p>
              <p className="mt-1 font-mono text-sm font-bold text-foreground">{sipState?.extension || "1002"}</p>
            </div>
            <div className="rounded-lg border border-border bg-background p-3">
              <p className="text-muted-foreground">SIP Server</p>
              <p className="mt-1 font-mono text-sm font-bold text-foreground">{sipState?.pbxHost || "10.3.2.16"}:{sipState?.pbxPort || 5060}</p>
            </div>
            <div className="rounded-lg border border-border bg-background p-3">
              <p className="text-muted-foreground">State</p>
              <p className="mt-1 flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-3.5" /> {sipState?.registerState || "UNREGISTERED"}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-background p-3">
              <p className="text-muted-foreground">Audio Codec</p>
              <p className="mt-1 flex items-center gap-1 font-mono font-semibold text-foreground">
                <Volume2 className="size-3.5 text-sky-500" /> PCMU/PCMA 8kHz
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 rounded-lg border border-border bg-background p-3 text-xs sm:grid-cols-2">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold"><Volume2 className="size-3.5 text-emerald-600 shrink-0" /> Output Speaker ({speakers.length})</span>
                <button type="button" onClick={() => refreshAudioDevices(true)} className="text-[11px] text-[#007AFF] hover:underline shrink-0">Detect Devices</button>
              </div>
              <select
                value={speakerId}
                onChange={e => handleSpeakerChange(e.target.value)}
                className="min-w-0 w-full truncate rounded-md border border-border bg-background px-2 py-1.5 text-xs"
              >
                <option value="">System Default (Kashtrix HD)</option>
                {speakers.map(s => (
                  <option key={s.deviceId} value={s.deviceId}>{s.label}</option>
                ))}
              </select>
            </div>
            <div className="min-w-0 space-y-1">
              <span className="flex items-center gap-1.5 font-semibold"><Mic className="size-3.5 text-sky-600 shrink-0" /> Input Microphone ({mics.length})</span>
              <select
                value={micId}
                onChange={e => handleMicChange(e.target.value)}
                className="min-w-0 w-full truncate rounded-md border border-border bg-background px-2 py-1.5 text-xs"
              >
                <option value="">System Default Microphone</option>
                {mics.map(m => (
                  <option key={m.deviceId} value={m.deviceId}>{m.label}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2 pt-0.5">
              <span className="text-[11px] text-muted-foreground">Volume {Math.round(speakerVol * 100)}%</span>
              <input
                type="range"
                min="0.2"
                max="2"
                step="0.1"
                value={speakerVol}
                onChange={e => handleSpeakerVolChange(parseFloat(e.target.value))}
                className="flex-1 min-w-[120px] accent-emerald-600"
                title={`Speaker Volume ${Math.round(speakerVol * 100)}%`}
              />
              <Button size="sm" variant="outline" onClick={() => { refreshAudioDevices(true); playTestSpeakerChime() }}>
                Test Speaker
              </Button>
            </div>
            {audioPermNote && <p className="text-[11px] text-amber-600 dark:text-amber-400 sm:col-span-2">{audioPermNote}</p>}
          </div>
          {sipState?.lastError && (
            <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {sipState.lastError}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="mb-3 text-sm font-bold text-foreground">Recent SIP Client Calls (Make & Receive)</h3>
          {sipState?.recentCalls?.length ? (
            <div className="space-y-2">
              {sipState.recentCalls.map((c, idx) => (
                <div key={c.callId || idx} className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    {c.direction === "inbound" ? (
                      <PhoneIncoming className="size-4 text-sky-500" />
                    ) : (
                      <PhoneOutgoing className="size-4 text-emerald-500" />
                    )}
                    <div>
                      <p className="font-semibold text-foreground">{c.remoteNumber}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {c.direction.toUpperCase()} · {c.reason}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge variant={c.disposition === "ANSWERED" ? "success" : "secondary"}>{c.disposition}</Badge>
                    <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{c.durationSec}s</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No SIP calls placed or received yet in this session. Dial any extension or trunk number on the left!
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
