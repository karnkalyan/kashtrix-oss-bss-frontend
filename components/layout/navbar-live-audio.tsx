"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWebSocket } from "@/contexts/WebSocketContext";
import { getWebSocketClient } from "@/lib/websocket-client";
import { toast } from "react-hot-toast";

type TranscriptItem = {
  id: string;
  role: "user" | "assistant" | "system";
  text: string;
};

const LIVE_MODELS = [
  { value: "models/gemini-2.5-flash-native-audio-preview-12-2025", label: "Gemini 2.5 Flash Live Audio (Fast)" },
  { value: "models/gemini-2.0-flash-live-001", label: "Gemini 2.0 Flash Live" },
  { value: "models/gemini-4-hydrogen", label: "Gemini 4 Hydrogen (Auto-Fallback)" },
];

const LIVE_VOICES = [
  { value: "Aoede", label: "Aoede (Female - Warm)" },
  { value: "Kore", label: "Kore (Female - Clear)" },
  { value: "Leda", label: "Leda (Female - Youthful)" },
  { value: "Zephyr", label: "Zephyr (Female - Bright)" },
  { value: "Autonoe", label: "Autonoe (Female - Soft)" },
  { value: "Callirrhoe", label: "Callirrhoe (Female - Calm)" },
  { value: "Despina", label: "Despina (Female - Smooth)" },
  { value: "Puck", label: "Puck (Male - Upbeat)" },
  { value: "Charon", label: "Charon (Male - Deep)" },
  { value: "Fenrir", label: "Fenrir (Male - Energetic)" },
];

const LIVE_LANGUAGES = [
  { value: "English", label: "English" },
  { value: "Hindi", label: "Hindi" },
  { value: "Nepali", label: "Nepali" },
  { value: "Maithili", label: "Maithili" },
  { value: "Bhojpuri", label: "Bhojpuri" },
  { value: "Tharu", label: "Tharu" },
  { value: "Hinglish", label: "Hinglish (Hindi + English)" },
  { value: "auto", label: "Auto-Detect" },
];

function downsampleTo16kInt16(float32: Float32Array, inputRate: number): Int16Array {
  if (inputRate <= 16000) {
    const out = new Int16Array(float32.length);
    for (let i = 0; i < float32.length; i += 1) {
      const s = Math.max(-1, Math.min(1, float32[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }
  const ratio = inputRate / 16000;
  const outLen = Math.floor(float32.length / ratio);
  const out = new Int16Array(outLen);
  for (let i = 0; i < outLen; i += 1) {
    const idx = Math.floor(i * ratio);
    const s = Math.max(-1, Math.min(1, float32[idx]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

function int16ToBase64(int16: Int16Array): string {
  const bytes = new Uint8Array(int16.buffer, int16.byteOffset, int16.byteLength);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToInt16(base64: string): Int16Array {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

export function NavbarLiveAudio({
  label = "Live AI",
  selectedAgentName,
  selectedAgentSlug,
  scope,
}: {
  label?: string;
  selectedAgentName?: string;
  selectedAgentSlug?: string;
  scope?: string;
} = {}) {
  const { on, isConnected } = useWebSocket();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "connecting" | "ready" | "processing" | "error">("idle");
  const [activeModel, setActiveModel] = useState("models/gemini-2.5-flash-native-audio-preview-12-2025");
  const [selectedModel, setSelectedModel] = useState("models/gemini-2.5-flash-native-audio-preview-12-2025");
  const [voice, setVoice] = useState("Aoede");
  const [language, setLanguage] = useState("English");
  const [micMuted, setMicMuted] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [textInput, setTextInput] = useState("");
  const [transcripts, setTranscripts] = useState<TranscriptItem[]>([]);

  const micMutedRef = useRef(false);
  const speakerMutedRef = useRef(false);
  const statusRef = useRef(status);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const captureCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const zeroGainRef = useRef<GainNode | null>(null);
  const playCtxRef = useRef<AudioContext | null>(null);
  const nextPlayTimeRef = useRef(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const clearPlaybackQueue = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {}
    });
    activeSourcesRef.current.clear();
    if (playCtxRef.current) {
      nextPlayTimeRef.current = playCtxRef.current.currentTime;
    } else {
      nextPlayTimeRef.current = 0;
    }
    setAiSpeaking(false);
  }, []);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  useEffect(() => {
    speakerMutedRef.current = speakerMuted;
    if (speakerMuted) {
      clearPlaybackQueue();
    }
  }, [speakerMuted, clearPlaybackQueue]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcripts]);

  const ensurePlaybackContextUnlocked = useCallback(() => {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!playCtxRef.current || playCtxRef.current.state === "closed") {
      playCtxRef.current = new AudioCtx({ sampleRate: 24000 });
      nextPlayTimeRef.current = playCtxRef.current.currentTime;
    }
    if (playCtxRef.current.state === "suspended") {
      playCtxRef.current.resume().catch(() => {});
    }
    return playCtxRef.current;
  }, []);

  const stopAudioCapture = useCallback(() => {
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {}
      processorRef.current = null;
    }
    if (zeroGainRef.current) {
      try {
        zeroGainRef.current.disconnect();
      } catch {}
      zeroGainRef.current = null;
    }
    if (captureCtxRef.current) {
      try {
        captureCtxRef.current.close();
      } catch {}
      captureCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const stopLiveSession = useCallback(() => {
    stopAudioCapture();
    clearPlaybackQueue();
    try {
      const ws = getWebSocketClient();
      ws?.send({ type: "gemini:live:stop", data: {} });
    } catch {}
    setStatus("idle");
  }, [clearPlaybackQueue, stopAudioCapture]);

  const playPcm24k = useCallback(
    (pcmBase64: string, sampleRate = 24000) => {
      if (speakerMutedRef.current) return;
      try {
        const ctx = ensurePlaybackContextUnlocked();
        const int16 = base64ToInt16(pcmBase64);
        if (!int16.length) return;

        const float32 = new Float32Array(int16.length);
        for (let i = 0; i < int16.length; i += 1) {
          float32[i] = int16[i] / 32768;
        }

        const buffer = ctx.createBuffer(1, float32.length, sampleRate);
        buffer.copyToChannel(float32, 0);

        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);

        const now = ctx.currentTime;
        if (nextPlayTimeRef.current < now) {
          nextPlayTimeRef.current = now + 0.02;
        }
        const startAt = nextPlayTimeRef.current;
        nextPlayTimeRef.current = startAt + buffer.duration;

        activeSourcesRef.current.add(source);
        setAiSpeaking(true);

        source.onended = () => {
          activeSourcesRef.current.delete(source);
          if (activeSourcesRef.current.size === 0) {
            setAiSpeaking(false);
          }
        };

        source.start(startAt);
      } catch (err) {
        console.error("[GeminiLive] Playback error:", err);
      }
    },
    [ensurePlaybackContextUnlocked]
  );

  const startAudioCapture = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    mediaStreamRef.current = stream;

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtx();
    captureCtxRef.current = ctx;
    if (ctx.state === "suspended") {
      await ctx.resume().catch(() => {});
    }

    const source = ctx.createMediaStreamSource(stream);
    const processor = ctx.createScriptProcessor(2048, 1, 1);
    const zeroGain = ctx.createGain();
    zeroGain.gain.value = 0;
    processorRef.current = processor;
    zeroGainRef.current = zeroGain;

    processor.onaudioprocess = (ev) => {
      if (micMutedRef.current || statusRef.current !== "ready") {
        setMicLevel(0);
        return;
      }
      const input = ev.inputBuffer.getChannelData(0);
      let sum = 0;
      for (let i = 0; i < input.length; i += 1) {
        sum += input[i] * input[i];
      }
      const rms = Math.sqrt(sum / input.length);
      setMicLevel(Math.min(100, Math.round(rms * 400)));

      const pcm16 = downsampleTo16kInt16(input, ctx.sampleRate);
      const pcmBase64 = int16ToBase64(pcm16);
      try {
        const ws = getWebSocketClient();
        ws?.send({
          type: "gemini:live:audio",
          data: { pcmBase64, sampleRate: 16000 },
        });
      } catch {}
    };

    source.connect(processor);
    processor.connect(zeroGain);
    zeroGain.connect(ctx.destination);
  }, []);

  const startLiveSession = useCallback(async () => {
    if (!isConnected) {
      toast.error("WebSocket is still connecting. Please wait a moment.");
      return;
    }
    try {
      // Unlock playback AudioContext directly inside the user click gesture!
      ensurePlaybackContextUnlocked();
      setStatus("connecting");
      setTranscripts([
        {
          id: `sys-${Date.now()}`,
          role: "system",
          text: "Connecting to Kashtrix Live AI Audio...",
        },
      ]);

      await startAudioCapture();

      const ws = getWebSocketClient();
      ws?.send({
        type: "gemini:live:start",
        data: { model: selectedModel, voice, language, preferredAgentSlug: selectedAgentSlug, scope },
      });
    } catch (err: any) {
      stopAudioCapture();
      setStatus("error");
      const msg = err?.message || "Microphone access is required for Live Audio.";
      toast.error(msg);
      setTranscripts((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, role: "system", text: msg },
      ]);
    }
  }, [ensurePlaybackContextUnlocked, isConnected, language, scope, selectedAgentSlug, selectedModel, startAudioCapture, stopAudioCapture, voice]);

  useEffect(() => {
    const unsubStatus = on("gemini.live.status", (data: any) => {
      const next = String(data?.status || "");
      if (data?.model) setActiveModel(data.model);
      if (next === "connecting") {
        setStatus("connecting");
      } else if (next === "processing") {
        setStatus("processing");
        setMicLevel(0);
      } else if (next === "ready") {
        setStatus("ready");
        setTranscripts((prev) => {
          const hasReady = prev.some((t) => t.id.startsWith("ready-"));
          if (hasReady) return prev;
          return [
            ...prev.filter((t) => t.role !== "system"),
            {
              id: `ready-${Date.now()}`,
              role: "system",
              text: `Live audio connected (${String(data?.model || "").replace(/^models\//, "")}). Start speaking!`,
            },
          ];
        });
      } else if (next === "closed") {
        stopAudioCapture();
        clearPlaybackQueue();
        setStatus("idle");
      }
    });

    const unsubAudio = on("gemini.live.audio", (data: any) => {
      if (data?.pcmBase64) {
        playPcm24k(data.pcmBase64, Number(data.sampleRate || 24000));
      }
    });

    const unsubInterrupted = on("gemini.live.interrupted", () => {
      clearPlaybackQueue();
    });

    const unsubTranscript = on("gemini.live.transcript", (data: any) => {
      const role = data?.role === "system" ? "system" : data?.role === "user" ? "user" : "assistant";
      const text = String(data?.text || "");
      if (!text.trim()) return;

      setTranscripts((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.role === role && role !== "system") {
          return [
            ...prev.slice(0, -1),
            { ...last, text: `${last.text}${last.text.endsWith(" ") || text.startsWith(" ") ? "" : " "}${text}` },
          ];
        }
        return [...prev, { id: `${role}-${Date.now()}`, role, text }];
      });
    });

    const unsubError = on("gemini.live.error", (data: any) => {
      const msg = String(data?.message || "Gemini Live error");
      setStatus("error");
      stopAudioCapture();
      clearPlaybackQueue();
      toast.error(msg);
      setTranscripts((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, role: "system", text: msg },
      ]);
    });

    return () => {
      unsubStatus();
      unsubAudio();
      unsubInterrupted();
      unsubTranscript();
      unsubError();
    };
  }, [clearPlaybackQueue, on, playPcm24k, stopAudioCapture]);

  useEffect(() => {
    return () => {
      stopLiveSession();
      if (playCtxRef.current) {
        try {
          playCtxRef.current.close();
        } catch {}
      }
    };
  }, [stopLiveSession]);

  const sendTextTurn = () => {
    const clean = textInput.trim();
    if (!clean || status !== "ready") return;
    ensurePlaybackContextUnlocked();
    setTranscripts((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, role: "user", text: clean },
    ]);
    try {
      getWebSocketClient()?.send({
        type: "gemini:live:text",
        data: { text: clean },
      });
      setTextInput("");
    } catch {}
  };

  const isLive = status === "ready" || status === "connecting" || status === "processing";

  return (
    <>
      <Button
        variant={isLive ? "default" : "outline"}
        size="sm"
        onClick={() => setOpen(true)}
        className={`relative h-8 gap-1.5 rounded-full px-2.5 text-xs font-medium transition-all ${
          isLive
            ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-500/25 border-0"
            : "border-primary/25 bg-primary/5 hover:bg-primary/10 text-foreground"
        }`}
        title="Live AI Audio Support & Conversation"
        aria-label="Live AI Audio Support"
      >
        <AudioLines className={`h-3.5 w-3.5 ${isLive ? "animate-pulse" : "text-violet-500"}`} />
        <span className="hidden sm:inline">{isLive ? "Live On" : label}</span>
        {isLive && (
          <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[520px] p-6 gap-4">
          <DialogHeader className="pb-3 pr-8 border-b">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="min-w-0 text-left">
                  <DialogTitle className="text-base font-semibold leading-tight truncate">
                    {scope === "workforce_office" ? "Workgroup Office Live Voice" : "Kashtrix Live Audio Support"}
                  </DialogTitle>
                  <DialogDescription className="text-xs truncate mt-0.5">
                    {selectedAgentName
                      ? `Live voice with ${selectedAgentName} & AI Workforce`
                      : scope === "workforce_office"
                        ? "Voice command center for Kashtrix AI Virtual Workgroup Office"
                        : "Real-time voice conversation powered by Gemini"}
                  </DialogDescription>
                </div>
              </div>
              <Badge
                variant={status === "ready" || status === "processing" ? "default" : status === "error" ? "destructive" : "secondary"}
                className="shrink-0 text-[10px] uppercase tracking-wide"
              >
                {status === "ready" ? "Live" : status === "processing" ? "Processing" : status}
              </Badge>
            </div>
          </DialogHeader>

          <div className="space-y-4">
            {/* Model, Voice & Language Selectors */}
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">Model</label>
                <Select value={selectedModel} onValueChange={setSelectedModel} disabled={isLive}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LIVE_MODELS.map((m) => (
                      <SelectItem key={m.value} value={m.value} className="text-xs">
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">AI Voice</label>
                <Select value={voice} onValueChange={setVoice} disabled={isLive}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LIVE_VOICES.map((v) => (
                      <SelectItem key={v.value} value={v.value} className="text-xs">
                        {v.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">Language</label>
                <Select value={language} onValueChange={setLanguage} disabled={isLive}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LIVE_LANGUAGES.map((l) => (
                      <SelectItem key={l.value} value={l.value} className="text-xs">
                        {l.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Voice Orb & Controls */}
            <div className="flex flex-col items-center justify-center rounded-xl border bg-muted/30 py-4 px-4 gap-2.5">
              <div className="relative flex items-center justify-center">
                {status === "ready" && (
                  <span
                    className={`absolute h-18 w-18 rounded-full transition-transform duration-150 ${
                      aiSpeaking
                        ? "bg-indigo-500/20 scale-125 animate-pulse"
                        : "bg-violet-500/15"
                    }`}
                    style={{
                      transform: aiSpeaking
                        ? undefined
                        : `scale(${1 + Math.min(0.45, micLevel / 180)})`,
                    }}
                  />
                )}
                <div
                  className={`relative z-10 flex h-14 w-14 items-center justify-center rounded-full shadow-lg transition-colors ${
                    status === "ready"
                      ? aiSpeaking
                        ? "bg-indigo-600 text-white"
                        : "bg-violet-600 text-white"
                      : status === "connecting"
                        ? "bg-amber-500 text-white"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {status === "connecting" || status === "processing" ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : (
                    <AudioLines className={`h-6 w-6 ${aiSpeaking ? "animate-pulse" : ""}`} />
                  )}
                </div>
              </div>

              <div className="text-center">
                <p className="text-xs font-medium">
                  {status === "processing"
                    ? "Agents executing task (Mic auto-muted)..."
                    : status === "ready"
                      ? aiSpeaking
                        ? "Kashtrix AI is speaking..."
                        : micMuted
                          ? "Microphone muted"
                          : `Listening (${language})... speak naturally`
                      : status === "connecting"
                        ? "Connecting live audio..."
                        : "Start a live voice support conversation"}
                </p>
                {(status === "ready" || status === "processing") && (
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Active: {activeModel.replace(/^models\//, "")} · {voice}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-0.5">
                {!isLive ? (
                  <Button
                    onClick={startLiveSession}
                    className="gap-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white rounded-full px-5"
                    size="sm"
                  >
                    <Mic className="h-4 w-4" />
                    Start Live Conversation
                  </Button>
                ) : (
                  <>
                    <Button
                      variant={micMuted ? "destructive" : "outline"}
                      size="icon"
                      className="h-9 w-9 rounded-full"
                      onClick={() => setMicMuted((m) => !m)}
                      title={micMuted ? "Unmute Mic" : "Mute Mic"}
                    >
                      {micMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      className="gap-1.5 rounded-full px-4"
                      onClick={stopLiveSession}
                    >
                      <PhoneOff className="h-4 w-4" />
                      End Call
                    </Button>
                    <Button
                      variant={speakerMuted ? "destructive" : "outline"}
                      size="icon"
                      className="h-9 w-9 rounded-full"
                      onClick={() => setSpeakerMuted((s) => !s)}
                      title={speakerMuted ? "Unmute Speaker" : "Mute Speaker"}
                    >
                      {speakerMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Live Transcript */}
            <div className="h-40 overflow-y-auto rounded-lg border bg-background/60 p-3 space-y-2 text-xs">
              {transcripts.length === 0 ? (
                <p className="text-center text-muted-foreground py-10">
                  Live conversation transcript will appear here.
                </p>
              ) : (
                transcripts.map((item) => (
                  <div
                    key={item.id}
                    className={`flex ${
                      item.role === "user"
                        ? "justify-end"
                        : item.role === "system"
                          ? "justify-center"
                          : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-lg px-2.5 py-1.5 ${
                        item.role === "user"
                          ? "bg-violet-600 text-white"
                          : item.role === "system"
                            ? "bg-muted text-muted-foreground text-[11px]"
                            : "bg-muted text-foreground"
                      }`}
                    >
                      {item.text}
                    </div>
                  </div>
                ))
              )}
              <div ref={transcriptEndRef} />
            </div>

            {/* Optional Text Input during Live Call */}
            <div className="flex items-center gap-2">
              <Input
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") sendTextTurn();
                }}
                placeholder={status === "ready" ? "Or type a message during live call..." : "Start live conversation first..."}
                disabled={status !== "ready"}
                className="h-8 text-xs"
              />
              <Button
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={sendTextTurn}
                disabled={status !== "ready" || !textInput.trim()}
              >
                <Send className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
