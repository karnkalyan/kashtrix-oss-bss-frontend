"use client"

import React, { useState, useEffect, useCallback } from "react"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import Link from "next/link"
import {
  AlertCircle, AlertTriangle, RefreshCw, Activity,
  Server, Search, PhoneCall, Bot,
  Play, Square, Plus, Trash2, Edit2, PhoneOff,
  Download, KeyRound, Copy, Phone, CheckCircle2, Wrench
} from "lucide-react"
import { toast } from "react-hot-toast"
import { apiRequest } from "@/lib/api"
import { useWebSocket } from "@/contexts/WebSocketContext"
import { SipSoftphone } from "./SipSoftphone"
import AsteriskCallDashboard from "./AsteriskCallDashboard"
import AsteriskMakeCallModal from "./AsteriskMakeCallModal"

interface AsteriskStatus {
  service: string
  configured: boolean
  isActive: boolean
  connected?: boolean
  amiHost?: string
  amiPort?: number
  ariHost?: string
  ariPort?: number
  apiConnected: boolean
  amiConnected: boolean
  apiError?: string | null
  lastUpdated: string
}

interface CapabilityMatrix {
  ari: { configured: boolean; connected: boolean; host?: string; port?: number; features: string[] }
  ami: { configured: boolean; connected: boolean; host?: string; port?: number; authFailed?: boolean; error?: string | null; features: string[] }
  provisioning: { configured: boolean; mode: string | null; features: string[] }
}

interface SystemInfo {
  asteriskVersion: string
  operatingSystem: string
  startupTime: string
  lastReloadTime: string
  calculatedUptime: string
  ariConnected: boolean
  amiConnected: boolean
  activeChannelCount: number
  endpointCount: number
  registeredEndpointCount: number
  bridgeCount: number
  recordingCapability: boolean
  provisioningMode: string | null
  lastSuccessfulSync: string
  lastError: string | null
}

interface Extension {
  id?: string
  number: string
  name: string
  status: string
  type: string
  deviceState?: string
  contactCount?: number
  activeCalls?: number
  context?: string
  enabled?: boolean
}

interface AIAgent {
  id: number
  extension: string
  name: string
  description?: string
  provider: string
  model: string
  voice: string
  prompt: string
  promptVersion: number
  audioSocketHost: string
  audioSocketPort: number
  serviceName: string
  enabled: boolean
  runtimeStatus: string
}

interface AgentHealth {
  databaseStatus: string
  dialplanStatus: string
  socketStatus: string
  serviceStatus: string
  runtimeStatus: string
  extensionStatus?: string
  lastError?: string | null
}

interface Trunk {
  id: string | number
  trunkId?: string
  trunkname: string
  trunktype: string
  status: string
  host: string | null
  port?: string
  username?: string
}

interface ActiveCall {
  channelId: string
  callerNumber: string
  callerName: string
  destination: string
  state: string
  durationSeconds: number
  bridgeId: string | null
}

interface CallLog {
  id: number
  caller: string
  called: string
  direction?: string
  duration: number
  status: string
  startTime: string
}

interface InboundRoute {
  id: number
  routeName: string
  trunkId?: string
  didPattern?: string
  callerIdPattern?: string
  primaryDestination: string
  destinationType: string
  failoverDestination?: string
  enabled: boolean
}

interface OutboundRoute {
  id: number
  routeName: string
  dialPattern: string
  prefix?: string
  prepend?: string
  trunkOrder: string[]
  callerId?: string
  enabled: boolean
}

interface Queue {
  id: number
  name: string
  number: string
  strategy: string
  members: string[]
  timeout?: number
  retry?: number
  enabled: boolean
}

interface RingGroup {
  id: number
  name: string
  number: string
  ringStrategy?: string
  ringTime?: number
  members: string[]
  enabled: boolean
}

interface IVR {
  id: number
  name: string
  extension: string
  greeting: string
  timeout?: number
  enabled: boolean
}

interface Recording {
  id: number
  fileName: string
  filePath: string
  callId?: string
  duration?: number
  fileSize?: number
  createdAt: string
}

interface ProvisioningConfig {
  mode: string
  host: string
  port: number
  username: string
  credentialReference?: string
  pjsipConfigPath: string
  dialplanConfigPath: string
  managedDialplanContext: string
  enabled: boolean
  localConfigDir: string
}

interface ConnectionSetup {
  pbxHost: string
  sipPort: number
  ariEnabled: boolean
  ariHost: string
  ariPort: number
  ariAppName: string
  ariUsername: string
  ariPassword?: string
  amiEnabled: boolean
  amiHost: string
  amiPort: number
  amiUsername: string
  amiPassword?: string
}

const AI_AGENT_PRESETS = [
  {
    label: "Kisan Tech Support (Nepali)",
    name: "Kisan Net Support AI",
    extension: "5001",
    port: "9031",
    model: "gemini-3.1-flash-live-preview",
    voice: "Kore",
    serviceName: "kisannet-voice-agent",
    prompt: "You are Kisan Net ISP Technical Support AI. Greet callers politely in Nepali, troubleshoot ONT red light/pppoe issues, and escalate fiber cuts to NOC."
  },
  {
    label: "Billing & Renewal Desk",
    name: "Kashtrix Billing AI",
    extension: "802",
    port: "9021",
    model: "gemini-2.5-flash",
    voice: "Aoede",
    serviceName: "kashtrix-billing-agent",
    prompt: "You are the Kashtrix Billing Assistant. Help subscribers check package expiry, renewal fees, and eSewa/NepalPay payment options."
  },
  {
    label: "NOC Fiber & Outage Desk",
    name: "NOC Operations AI",
    extension: "803",
    port: "9022",
    model: "gemini-2.5-flash",
    voice: "Puck",
    serviceName: "kashtrix-noc-agent",
    prompt: "You are the NOC Assistant. Collect outage area details, ONT serial/PON status, and open or update NOC trouble tickets."
  }
]

export default function AsteriskDashboard({ ispId = 1 }: { ispId?: number }) {
  const { isConnected: wsConnected } = useWebSocket()

  const [status, setStatus] = useState<AsteriskStatus | null>(null)
  const [capabilities, setCapabilities] = useState<CapabilityMatrix | null>(null)
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null)
  const [extensions, setExtensions] = useState<Extension[]>([])
  const [aiAgents, setAiAgents] = useState<AIAgent[]>([])
  const [agentHealths, setAgentHealths] = useState<Record<number, AgentHealth>>({})
  const [trunks, setTrunks] = useState<Trunk[]>([])
  const [activeCalls, setActiveCalls] = useState<ActiveCall[]>([])
  const [callLogs, setCallLogs] = useState<CallLog[]>([])
  const [inboundRoutes, setInboundRoutes] = useState<InboundRoute[]>([])
  const [outboundRoutes, setOutboundRoutes] = useState<OutboundRoute[]>([])
  const [queues, setQueues] = useState<Queue[]>([])
  const [ringGroups, setRingGroups] = useState<RingGroup[]>([])
  const [ivrs, setIvrs] = useState<IVR[]>([])
  const [recordings, setRecordings] = useState<Recording[]>([])

  const [provConfig, setProvConfig] = useState<ProvisioningConfig>({
    mode: "ami_ari",
    host: "10.3.2.16",
    port: 22,
    username: "kashtrix-api",
    credentialReference: "",
    pjsipConfigPath: "/etc/asterisk/pjsip.conf",
    dialplanConfigPath: "/etc/asterisk/extensions_custom.conf",
    managedDialplanContext: "internal",
    enabled: true,
    localConfigDir: "./scratch/asterisk"
  })

  const [connSetup, setConnSetup] = useState<ConnectionSetup>({
    pbxHost: "10.3.2.16",
    sipPort: 5060,
    ariEnabled: true,
    ariHost: "10.3.2.16",
    ariPort: 8088,
    ariAppName: "kisan",
    ariUsername: "kashtrix-api",
    ariPassword: "",
    amiEnabled: true,
    amiHost: "10.3.2.16",
    amiPort: 5038,
    amiUsername: "kashtrix-ami",
    amiPassword: ""
  })

  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [activeTab, setActiveTab] = useState("overview")
  const [searchTerm, setSearchTerm] = useState("")
  const [makeCallOpen, setMakeCallOpen] = useState(false)

  // Outbound simulator state
  const [simNumber, setSimNumber] = useState("")
  const [simSource, setSimSource] = useState("1002")
  const [simResult, setSimResult] = useState<any>(null)

  // Extension Modal
  const [extModalOpen, setExtModalOpen] = useState(false)
  const [editingExt, setEditingExt] = useState<Extension | null>(null)
  const [extForm, setExtForm] = useState({ number: "", name: "", password: "", context: "from-internal", type: "PJSIP" })

  // Trunk Modal
  const [trunkModalOpen, setTrunkModalOpen] = useState(false)
  const [editingTrunk, setEditingTrunk] = useState<Trunk | null>(null)
  const [trunkForm, setTrunkForm] = useState({ trunkname: "", trunktype: "register", host: "", port: "5060", username: "", password: "", domain: "" })

  // AI Agent Create/Edit State
  const [editingAgent, setEditingAgent] = useState<AIAgent | null>(null)
  const [newAgentExt, setNewAgentExt] = useState("")
  const [newAgentName, setNewAgentName] = useState("")
  const [newAgentPrompt, setNewAgentPrompt] = useState("")
  const [newAgentHost, setNewAgentHost] = useState("10.3.2.16")
  const [newAgentPort, setNewAgentPort] = useState("9020")
  const [newAgentModel, setNewAgentModel] = useState("gemini-2.5-flash")
  const [newAgentVoice, setNewAgentVoice] = useState("Kore")
  const [newAgentService, setNewAgentService] = useState("kashtrix-voice-agent")

  // Call Agent State
  const [callingAgentId, setCallingAgentId] = useState<number | null>(null)
  const [callSourceExt, setCallSourceExt] = useState("1002")

  // Softphone configuration display
  const [selectedSoftphoneConfig, setSelectedSoftphoneConfig] = useState<any>(null)

  // Inbound/Outbound Route, Queue, RingGroup, IVR Modals
  const [inboundModalOpen, setInboundModalOpen] = useState(false)
  const [inboundForm, setInboundForm] = useState({ routeName: "", trunkId: "yeastar-s50", didPattern: "", callerIdPattern: "", destinationType: "extension", primaryDestination: "1002", failoverDestination: "" })

  const [outboundModalOpen, setOutboundModalOpen] = useState(false)
  const [outboundForm, setOutboundForm] = useState({ routeName: "", dialPattern: "_9X.", prefix: "9", prepend: "", trunkOrder: "yeastar-s50", callerId: "" })

  const [queueModalOpen, setQueueModalOpen] = useState(false)
  const [queueForm, setQueueForm] = useState({ name: "", number: "", strategy: "ringall", members: "1001,1002", timeout: "15", retry: "5" })

  const [ringModalOpen, setRingModalOpen] = useState(false)
  const [ringForm, setRingForm] = useState({ name: "", number: "", ringStrategy: "ringall", ringTime: "20", members: "1001,1002" })

  const [ivrModalOpen, setIvrModalOpen] = useState(false)
  const [ivrForm, setIvrForm] = useState({ name: "", extension: "", greeting: "Welcome to Kashtrix Support. Press 1 for Technical Support or 2 for Billing.", timeout: "10" })

  const fetchStatus = useCallback(async () => {
    try {
      const response = await apiRequest<any>("/asterisk/status", { suppressToast: true })
      if (response?.success) setStatus(response.data || response)
    } catch (_) {}
  }, [])

  const fetchCapabilities = useCallback(async () => {
    try {
      const response = await apiRequest<any>("/asterisk/capabilities", { suppressToast: true })
      if (response?.success) setCapabilities(response.data || response.capabilities)
    } catch (_) {}
  }, [])

  const fetchSystemInfo = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: SystemInfo }>("/asterisk/system/info", { suppressToast: true })
      if (response?.success) setSystemInfo(response.data)
    } catch (_) {}
  }, [])

  const fetchExtensions = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: Extension[] }>("/asterisk/extensions", { suppressToast: true })
      if (response?.success) setExtensions(response.data || [])
    } catch (_) {}
  }, [])

  const handleTestAgentHealth = useCallback(async (id: number) => {
    try {
      const response = await apiRequest<{ success: boolean; data: AgentHealth }>(`/asterisk/ai-agents/${id}/test`, {
        method: "POST",
        body: JSON.stringify({})
      })
      if (response?.success) {
        setAgentHealths(prev => ({ ...prev, [id]: response.data }))
      }
    } catch (_) {}
  }, [])

  const fetchAiAgents = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: AIAgent[] }>("/asterisk/ai-agents", { suppressToast: true })
      if (response?.success) {
        setAiAgents(response.data || [])
        ;(response.data || []).forEach(agent => handleTestAgentHealth(agent.id))
      }
    } catch (_) {}
  }, [handleTestAgentHealth])

  const fetchTrunks = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: Trunk[] }>("/asterisk/trunks", { suppressToast: true })
      if (response?.success) setTrunks(response.data || [])
    } catch (_) {}
  }, [])

  const fetchActiveCalls = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: any[] }>("/asterisk/calls/active", { suppressToast: true })
      if (response?.success) {
        const mapped = (response.data || []).map(c => ({
          channelId: c.channelId || c.channelid,
          callerNumber: c.callerNumber || c.caller || "Unknown",
          callerName: c.callerName || c.caller || "Unknown",
          destination: c.destination || c.called || "Unknown",
          state: c.state || c.status || "Unknown",
          durationSeconds: c.durationSeconds || c.duration || 0,
          bridgeId: c.bridgeId || null
        }))
        setActiveCalls(mapped)
      }
    } catch (_) {}
  }, [])

  const fetchCallLogs = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: any[] }>("/asterisk/calls/logs", { suppressToast: true })
      if (response?.success) setCallLogs(response.data || [])
    } catch (_) {}
  }, [])

  const fetchInboundRoutes = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: InboundRoute[] }>("/asterisk/routes/inbound", { suppressToast: true })
      if (response?.success) setInboundRoutes(response.data || [])
    } catch (_) {}
  }, [])

  const fetchOutboundRoutes = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: OutboundRoute[] }>("/asterisk/routes/outbound", { suppressToast: true })
      if (response?.success) setOutboundRoutes(response.data || [])
    } catch (_) {}
  }, [])

  const fetchQueues = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: Queue[] }>("/asterisk/queues", { suppressToast: true })
      if (response?.success) setQueues(response.data || [])
    } catch (_) {}
  }, [])

  const fetchRingGroups = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: RingGroup[] }>("/asterisk/ring-groups", { suppressToast: true })
      if (response?.success) setRingGroups(response.data || [])
    } catch (_) {}
  }, [])

  const fetchIvrs = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: IVR[] }>("/asterisk/ivr", { suppressToast: true })
      if (response?.success) setIvrs(response.data || [])
    } catch (_) {}
  }, [])

  const fetchRecordings = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: Recording[] }>("/asterisk/recordings", { suppressToast: true })
      if (response?.success) setRecordings(response.data || [])
    } catch (_) {}
  }, [])

  const fetchProvConfig = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: ProvisioningConfig }>("/asterisk/provisioning", { suppressToast: true })
      if (response?.success && response.data) setProvConfig(response.data)
    } catch (_) {}
  }, [])

  const fetchConnSetup = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: ConnectionSetup }>("/asterisk/connection", { suppressToast: true })
      if (response?.success && response.data) setConnSetup(response.data)
    } catch (_) {}
  }, [])

  const handleRefreshAll = useCallback(async () => {
    setLoading(true)
    try {
      const [statusRes, capRes] = await Promise.all([
        apiRequest<any>("/asterisk/status", { suppressToast: true }).catch(() => null),
        apiRequest<any>("/asterisk/capabilities", { suppressToast: true }).catch(() => null),
        fetchSystemInfo(),
        fetchProvConfig(),
        fetchConnSetup()
      ])
      const resolvedStatus = statusRes?.data || (statusRes?.service ? statusRes : null)
      const resolvedCaps = capRes?.data || capRes?.capabilities || null
      if (statusRes?.success && resolvedStatus) setStatus(resolvedStatus)
      if (capRes?.success && resolvedCaps) setCapabilities(resolvedCaps)

      const isLive = Boolean(resolvedStatus?.connected || resolvedStatus?.apiConnected || resolvedCaps?.ari?.connected)
      if (isLive) {
        await Promise.all([
          fetchExtensions(),
          fetchAiAgents(),
          fetchTrunks(),
          fetchActiveCalls(),
          fetchCallLogs(),
          fetchInboundRoutes(),
          fetchOutboundRoutes(),
          fetchQueues(),
          fetchRingGroups(),
          fetchIvrs(),
          fetchRecordings()
        ])
      }
    } finally {
      setLoading(false)
    }
  }, [
    fetchSystemInfo, fetchProvConfig, fetchConnSetup, fetchExtensions, fetchAiAgents,
    fetchTrunks, fetchActiveCalls, fetchCallLogs, fetchInboundRoutes, fetchOutboundRoutes,
    fetchQueues, fetchRingGroups, fetchIvrs, fetchRecordings
  ])

  useEffect(() => {
    if (activeTab !== "active" || (!status?.connected && !capabilities?.ari?.connected)) return
    fetchActiveCalls()
    const timer = setInterval(fetchActiveCalls, 5000)
    return () => clearInterval(timer)
  }, [activeTab, capabilities?.ari?.connected, fetchActiveCalls, status?.connected])

  useEffect(() => {
    handleRefreshAll()
  }, [handleRefreshAll])

  const handleSyncPbx = async () => {
    setSyncing(true)
    try {
      const res = await apiRequest<any>("/asterisk/system/sync", { method: "POST" })
      if (res?.success) {
        toast.success("Synced extensions, trunks, and system metrics from Asterisk")
        await handleRefreshAll()
      }
    } catch (e: any) {
      toast.error(e?.message || "Sync failed")
    } finally {
      setSyncing(false)
    }
  }

  const handleReloadModule = async (kind: "pjsip" | "dialplan") => {
    try {
      const res = await apiRequest<any>(`/asterisk/${kind}/reload`, { method: "POST" })
      toast.success(res?.data?.message || `${kind.toUpperCase()} reload dispatched`)
    } catch (e: any) {
      toast.error(e?.message || `Requires active AMI for live ${kind.toUpperCase()} reload`)
    }
  }

  // Extensions Handlers
  const openAddExt = () => {
    setEditingExt(null)
    setExtForm({ number: "", name: "", password: "", context: "from-internal", type: "PJSIP" })
    setExtModalOpen(true)
  }

  const openEditExt = (ext: Extension) => {
    setEditingExt(ext)
    setExtForm({ number: ext.number, name: ext.name, password: "", context: ext.context || "from-internal", type: ext.type || "PJSIP" })
    setExtModalOpen(true)
  }

  const handleSaveExtension = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (editingExt) {
        await apiRequest(`/asterisk/extensions/${editingExt.number}`, {
          method: "PUT",
          body: JSON.stringify({ extensionName: extForm.name, name: extForm.name, password: extForm.password || undefined, context: extForm.context })
        })
        toast.success(`Extension ${editingExt.number} updated`)
      } else {
        await apiRequest("/asterisk/extensions", {
          method: "POST",
          body: JSON.stringify({
            extensionNumber: extForm.number,
            number: extForm.number,
            extensionName: extForm.name,
            name: extForm.name,
            password: extForm.password || undefined,
            context: extForm.context
          })
        })
        toast.success(`Extension ${extForm.number} created`)
      }
      setExtModalOpen(false)
      fetchExtensions()
    } catch (err: any) {
      toast.error(err?.message || "Failed to save extension")
    }
  }

  const handleDeleteExtension = async (num: string) => {
    if (!confirm(`Delete extension ${num}?`)) return
    try {
      await apiRequest(`/asterisk/extensions/${num}`, { method: "DELETE" })
      toast.success(`Extension ${num} deleted`)
      fetchExtensions()
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete extension")
    }
  }

  const handleToggleExtStatus = async (ext: Extension) => {
    try {
      await apiRequest(`/asterisk/extensions/${ext.number}/status`, {
        method: "PATCH",
        body: JSON.stringify({ enabled: ext.enabled === false })
      })
      toast.success(`Extension ${ext.number} updated`)
      fetchExtensions()
    } catch (err: any) {
      toast.error(err?.message || "Failed to toggle extension")
    }
  }

  const handleRegenerateSecret = async (num: string) => {
    try {
      const res = await apiRequest<any>(`/asterisk/extensions/${num}/regenerate-secret`, { method: "POST" })
      toast.success(`Secret regenerated for ${num}${res?.data?.secret ? `: ${res.data.secret}` : ""}`)
    } catch (err: any) {
      toast.error(err?.message || "Failed to regenerate secret")
    }
  }

  const handleDownloadSoftphone = async (number: string) => {
    try {
      const response = await apiRequest<{ success: boolean; data: any }>(`/asterisk/extensions/${number}/softphone`)
      if (response.success) setSelectedSoftphoneConfig(response.data)
    } catch (e: any) {
      toast.error(e.message || "Failed to retrieve configuration")
    }
  }

  // Trunk Handlers
  const openAddTrunk = () => {
    setEditingTrunk(null)
    setTrunkForm({ trunkname: "", trunktype: "register", host: "", port: "5060", username: "", password: "", domain: "" })
    setTrunkModalOpen(true)
  }

  const openEditTrunk = (t: Trunk) => {
    setEditingTrunk(t)
    setTrunkForm({
      trunkname: t.trunkname,
      trunktype: t.trunktype || "register",
      host: t.host || "",
      port: t.port || "5060",
      username: t.username || "",
      password: "",
      domain: ""
    })
    setTrunkModalOpen(true)
  }

  const handleSaveTrunk = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const payload: any = {
        trunkname: trunkForm.trunkname.trim(),
        trunktype: trunkForm.trunktype,
        host: trunkForm.host.trim(),
        port: trunkForm.port.trim() || "5060",
        username: trunkForm.username.trim() || undefined,
        domain: trunkForm.domain.trim() || undefined
      }
      if (trunkForm.password) payload.password = trunkForm.password
      if (editingTrunk) {
        await apiRequest(`/asterisk/trunks/${editingTrunk.trunkId || editingTrunk.id}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        })
        toast.success(`Trunk "${trunkForm.trunkname}" updated`)
      } else {
        await apiRequest("/asterisk/trunks", { method: "POST", body: JSON.stringify(payload) })
        toast.success(`Trunk "${trunkForm.trunkname}" created`)
      }
      setTrunkModalOpen(false)
      fetchTrunks()
    } catch (err: any) {
      toast.error(err?.message || "Failed to save trunk")
    }
  }

  const handleDeleteTrunk = async (t: Trunk) => {
    if (!confirm(`Delete SIP trunk "${t.trunkname}"?`)) return
    try {
      await apiRequest(`/asterisk/trunks/${t.trunkId || t.id}`, { method: "DELETE" })
      toast.success(`Trunk "${t.trunkname}" deleted`)
      fetchTrunks()
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete trunk")
    }
  }

  // AI Agent Handlers
  const applyPreset = (presetIndex: string) => {
    const p = AI_AGENT_PRESETS[Number(presetIndex)]
    if (!p) return
    setEditingAgent(null)
    setNewAgentExt(p.extension)
    setNewAgentName(p.name)
    setNewAgentPort(p.port)
    setNewAgentModel(p.model)
    setNewAgentVoice(p.voice)
    setNewAgentService(p.serviceName)
    setNewAgentPrompt(p.prompt)
  }

  const handleSaveAgent = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const payload = {
        extension: newAgentExt.trim(),
        name: newAgentName.trim(),
        prompt: newAgentPrompt.trim(),
        audioSocketHost: newAgentHost.trim() || "10.3.2.16",
        audioSocketPort: Number(newAgentPort) || 9020,
        serviceName: newAgentService.trim(),
        provider: "gemini_live",
        model: newAgentModel,
        voice: newAgentVoice
      }
      if (editingAgent) {
        await apiRequest<any>(`/asterisk/ai-agents/${editingAgent.id}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        })
        toast.success(`AI agent "${payload.name}" updated`)
      } else {
        await apiRequest<any>("/asterisk/ai-agents", {
          method: "POST",
          body: JSON.stringify(payload)
        })
        toast.success(`AI agent "${payload.name}" registered and dialplan provisioned`)
      }
      setEditingAgent(null)
      setNewAgentExt("")
      setNewAgentName("")
      setNewAgentPrompt("")
      fetchAiAgents()
    } catch (err: any) {
      toast.error(err.message || "Failed to save agent")
    }
  }

  const handleEditAgent = (a: AIAgent) => {
    setEditingAgent(a)
    setNewAgentExt(a.extension)
    setNewAgentName(a.name)
    setNewAgentPrompt(a.prompt)
    setNewAgentHost(a.audioSocketHost || "10.3.2.16")
    setNewAgentPort(String(a.audioSocketPort))
    setNewAgentModel(a.model || "gemini-2.5-flash")
    setNewAgentVoice(a.voice || "Kore")
    setNewAgentService(a.serviceName || "kashtrix-voice-agent")
  }

  const handleCloneAgent = async (agent: AIAgent) => {
    const ext = prompt(`Enter new extension for cloned agent "${agent.name}":`, String(Number(agent.extension || 800) + 10))
    if (!ext) return
    try {
      await apiRequest(`/asterisk/ai-agents/${agent.id}/clone`, { method: "POST", body: JSON.stringify({ extension: ext.trim() }) })
      toast.success(`Cloned onto extension ${ext}`)
      fetchAiAgents()
    } catch (e: any) {
      toast.error(e?.message || "Clone failed")
    }
  }

  const handleDeleteAgent = async (agent: AIAgent) => {
    if (!confirm(`Delete AI voice agent "${agent.name}" (Ext ${agent.extension})?`)) return
    try {
      await apiRequest(`/asterisk/ai-agents/${agent.id}`, { method: "DELETE" })
      toast.success(`Deleted ${agent.name}`)
      fetchAiAgents()
    } catch (e: any) {
      toast.error(e?.message || "Delete failed")
    }
  }

  const handleAgentControl = async (id: number, action: "start" | "stop" | "restart") => {
    try {
      const response = await apiRequest<any>(`/asterisk/ai-agents/${id}/${action}`, {
        method: "POST",
        body: JSON.stringify({})
      })
      if (response.success) {
        toast.success(`Agent service command '${action}' dispatched`)
        setTimeout(() => {
          fetchAiAgents()
          handleTestAgentHealth(id)
        }, 1000)
      }
    } catch (err: any) {
      toast.error(err.message || "Service operation failed")
    }
  }

  const handleCallAgentSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!callingAgentId) return
    try {
      const response = await apiRequest<any>(`/asterisk/ai-agents/${callingAgentId}/call`, {
        method: "POST",
        body: JSON.stringify({ sourceExtension: callSourceExt })
      })
      if (response.success) {
        toast.success(`Call originated: ${callSourceExt} -> Agent`)
        setCallingAgentId(null)
        setActiveTab("active")
      }
    } catch (e: any) {
      toast.error(e.message || "Failed to place call")
    }
  }

  // Inbound/Outbound/Queue/RingGroup/IVR CRUD
  const handleCreateInbound = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await apiRequest("/asterisk/routes/inbound", { method: "POST", body: JSON.stringify(inboundForm) })
      toast.success("Inbound route created")
      setInboundModalOpen(false)
      fetchInboundRoutes()
    } catch (err: any) {
      toast.error(err?.message || "Failed to create inbound route")
    }
  }

  const handleCreateOutbound = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await apiRequest("/asterisk/routes/outbound", {
        method: "POST",
        body: JSON.stringify({
          ...outboundForm,
          trunkOrder: outboundForm.trunkOrder.split(",").map(s => s.trim()).filter(Boolean)
        })
      })
      toast.success("Outbound route created")
      setOutboundModalOpen(false)
      fetchOutboundRoutes()
    } catch (err: any) {
      toast.error(err?.message || "Failed to create outbound route")
    }
  }

  const handleCreateQueue = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await apiRequest("/asterisk/queues", {
        method: "POST",
        body: JSON.stringify({
          name: queueForm.name.trim(),
          number: queueForm.number.trim(),
          strategy: queueForm.strategy,
          members: queueForm.members.split(",").map(s => s.trim()).filter(Boolean),
          timeout: Number(queueForm.timeout) || 15,
          retry: Number(queueForm.retry) || 5
        })
      })
      toast.success("Queue created")
      setQueueModalOpen(false)
      fetchQueues()
    } catch (err: any) {
      toast.error(err?.message || "Failed to create queue")
    }
  }

  const handleCreateRingGroup = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await apiRequest("/asterisk/ring-groups", {
        method: "POST",
        body: JSON.stringify({
          name: ringForm.name.trim(),
          number: ringForm.number.trim(),
          ringStrategy: ringForm.ringStrategy,
          ringTime: Number(ringForm.ringTime) || 20,
          members: ringForm.members.split(",").map(s => s.trim()).filter(Boolean)
        })
      })
      toast.success("Ring group created")
      setRingModalOpen(false)
      fetchRingGroups()
    } catch (err: any) {
      toast.error(err?.message || "Failed to create ring group")
    }
  }

  const handleCreateIvr = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await apiRequest("/asterisk/ivr", {
        method: "POST",
        body: JSON.stringify({
          name: ivrForm.name.trim(),
          extension: ivrForm.extension.trim(),
          greeting: ivrForm.greeting.trim(),
          timeout: Number(ivrForm.timeout) || 10,
          menuMappings: { "1": "1001", "2": "1002" }
        })
      })
      toast.success("IVR menu created")
      setIvrModalOpen(false)
      fetchIvrs()
    } catch (err: any) {
      toast.error(err?.message || "Failed to create IVR")
    }
  }

  const deleteByPath = async (path: string, label: string, refresh: () => void) => {
    if (!confirm(`Delete ${label}?`)) return
    try {
      await apiRequest(path, { method: "DELETE" })
      toast.success(`${label} deleted`)
      refresh()
    } catch (err: any) {
      toast.error(err?.message || "Delete failed")
    }
  }

  // Simulator, Hangup & Config Saves
  const handleSimulateRoute = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const result = await apiRequest<any>("/asterisk/routes/outbound/simulate", {
        method: "POST",
        body: JSON.stringify({ number: simNumber, sourceExtension: simSource })
      })
      setSimResult(result)
    } catch (err: any) {
      toast.error(err.message || "Simulation failed")
    }
  }

  const handleHangup = async (channelId: string) => {
    try {
      const response = await apiRequest<any>("/asterisk/calls/hangup", {
        method: "POST",
        body: JSON.stringify({ channelid: channelId })
      })
      if (response.success) {
        toast.success("Hang up command sent")
        fetchActiveCalls()
      }
    } catch (e: any) {
      toast.error(e.message || "Failed to hang up channel")
    }
  }

  const handleSaveConnSetup = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await apiRequest("/asterisk/connection", {
        method: "PUT",
        body: JSON.stringify(connSetup)
      })
      toast.success("PBX / ARI / AMI connection saved and tested")
      setTimeout(handleRefreshAll, 800)
    } catch (e: any) {
      toast.error(e?.message || "Failed to update connection settings")
    }
  }

  const handleSaveProvConfig = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const response = await apiRequest<any>("/asterisk/provisioning", {
        method: "PUT",
        body: JSON.stringify(provConfig)
      })
      if (response.success) {
        toast.success("Provisioning configuration saved")
        fetchCapabilities()
      }
    } catch (e: any) {
      toast.error(e.message || "Failed to save configuration")
    }
  }

  const handleTestProvConfig = async () => {
    try {
      const response = await apiRequest<any>("/asterisk/provisioning/test", { method: "POST", body: JSON.stringify({}) })
      if (response.success) toast.success(response.message || "Provisioning check successful")
    } catch (e: any) {
      toast.error(e.message || "Provisioning test failed")
    }
  }

  const filteredExtensions = extensions.filter(e =>
    e.number.includes(searchTerm) || e.name.toLowerCase().includes(searchTerm.toLowerCase())
  )
  const isAmiConfigured = capabilities?.ami?.configured
  const isProvisioningConfigured = capabilities?.provisioning?.configured

  return (
    <div className="space-y-6">
      {(!capabilities?.ari?.connected && !status?.connected && !loading) && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-800 dark:text-amber-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
              <div>
                <h4 className="font-semibold text-sm">VoIP Service Disconnected / Not Configured</h4>
                <p className="text-xs opacity-90 mt-0.5">
                  Configure ARI/AMI connection parameters below in Setup or Service Integrations to manage extensions, trunks, and AI agents.
                </p>
              </div>
            </div>
            <Button size="sm" variant="outline" onClick={() => setActiveTab("settings")} className="border-amber-500/40 hover:bg-amber-500/20 shrink-0">
              Open Setup
            </Button>
          </div>
        </div>
      )}

      {/* Action Toolbar & Connectivity Matrix */}
      <CardContainer
        title="Call Center & PBX Connectivity Matrix"
        description={`Host ${connSetup.pbxHost} · SIP ${connSetup.sipPort} · ARI ${connSetup.ariPort} · AMI ${connSetup.amiPort} · WebSocket ${wsConnected ? "Live" : "Offline"}`}
        actions={[
          { label: "Make Call", onClick: () => setMakeCallOpen(true), icon: <PhoneCall className="h-4 w-4" /> },
          { label: syncing ? "Syncing..." : "Sync PBX", onClick: handleSyncPbx, icon: <Activity className="h-4 w-4" /> },
          { label: "Refresh All", onClick: handleRefreshAll, icon: <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> }
        ]}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-lg border p-4 bg-card space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">ARI Connectivity</span>
              <Badge variant={capabilities?.ari?.connected ? "success" : "destructive"}>
                {capabilities?.ari?.connected ? "Connected" : "Disconnected"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              REST Engine ({capabilities?.ari?.host || connSetup.ariHost}:{capabilities?.ari?.port || connSetup.ariPort}) — Active calls, endpoints & trunks
            </p>
          </div>

          <div className="rounded-lg border p-4 bg-card space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">AMI Integration</span>
              <Badge variant={isAmiConfigured ? (capabilities?.ami?.connected ? "success" : "destructive") : "secondary"}>
                {isAmiConfigured ? (capabilities?.ami?.connected ? "Connected" : "Disconnected") : "Not Configured"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {capabilities?.ami?.connected
                ? `Manager Interface online (${capabilities.ami.host}:${capabilities.ami.port})`
                : (capabilities?.ami?.error || "Asterisk Manager Interface state")}
            </p>
            {isAmiConfigured && !capabilities?.ami?.connected && (
              <button
                type="button"
                onClick={() => setActiveTab("settings")}
                className="text-[11px] font-medium text-primary hover:underline"
              >
                View manager.conf permit fix →
              </button>
            )}
          </div>

          <div className="rounded-lg border p-4 bg-card space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Provisioning Layer</span>
              <Badge variant={isProvisioningConfigured ? "success" : "secondary"}>
                {isProvisioningConfigured ? `Active (${capabilities?.provisioning?.mode})` : "Not Configured"}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <span className="text-xs text-muted-foreground">Config & module control</span>
              <div className="flex gap-1.5">
                <Button size="sm" variant="outline" className="h-6 px-2 text-[10px]" onClick={() => handleReloadModule("pjsip")}>Reload PJSIP</Button>
                <Button size="sm" variant="outline" className="h-6 px-2 text-[10px]" onClick={() => handleReloadModule("dialplan")}>Reload Dialplan</Button>
              </div>
            </div>
          </div>
        </div>
      </CardContainer>

      {/* Main Call Center & PBX Tabs */}
      <Tabs defaultValue="overview" value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex flex-wrap gap-1 bg-muted/60 p-1 rounded-lg">
          <TabsTrigger value="overview">Overview & Analytics</TabsTrigger>
          <TabsTrigger value="sip-client">SIP Client (Ext 1002)</TabsTrigger>
          <TabsTrigger value="extensions">Extensions ({extensions.length})</TabsTrigger>
          <TabsTrigger value="ai-agents">AI Voice Agents ({aiAgents.length})</TabsTrigger>
          <TabsTrigger value="trunks">Trunks ({trunks.length})</TabsTrigger>
          <TabsTrigger value="active">Active Calls ({activeCalls.length})</TabsTrigger>
          <TabsTrigger value="logs">Call History ({callLogs.length})</TabsTrigger>
          <TabsTrigger value="inbound">Inbound ({inboundRoutes.length})</TabsTrigger>
          <TabsTrigger value="outbound">Outbound ({outboundRoutes.length})</TabsTrigger>
          <TabsTrigger value="queues">Queues ({queues.length})</TabsTrigger>
          <TabsTrigger value="ring-groups">Ring Groups ({ringGroups.length})</TabsTrigger>
          <TabsTrigger value="ivr">IVR ({ivrs.length})</TabsTrigger>
          <TabsTrigger value="recordings">Recordings ({recordings.length})</TabsTrigger>
          <TabsTrigger value="settings">Setup & Settings</TabsTrigger>
        </TabsList>

        <div className="mt-4">
          {/* SIP Softphone Tab */}
          <TabsContent value="sip-client">
            <SipSoftphone mode="panel" />
          </TabsContent>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <AsteriskCallDashboard ispId={ispId} webSocketConnected={wsConnected} />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2">
                <CardContainer title="Asterisk PBX Engine & Server Telemetry">
                  {systemInfo ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                      <div className="rounded-lg border p-3 bg-muted/20">
                        <span className="text-xs text-muted-foreground block">Asterisk Version</span>
                        <span className="font-semibold text-xs break-all">{systemInfo.asteriskVersion}</span>
                      </div>
                      <div className="rounded-lg border p-3 bg-muted/20">
                        <span className="text-xs text-muted-foreground block">Operating System</span>
                        <span className="font-semibold">{systemInfo.operatingSystem}</span>
                      </div>
                      <div className="rounded-lg border p-3 bg-muted/20">
                        <span className="text-xs text-muted-foreground block">System Uptime</span>
                        <span className="font-semibold">{systemInfo.calculatedUptime || "—"}</span>
                      </div>
                      <div className="rounded-lg border p-3 bg-muted/20">
                        <span className="text-xs text-muted-foreground block">Last Reload</span>
                        <span className="font-semibold text-xs">
                          {systemInfo.lastReloadTime && !Number.isNaN(new Date(systemInfo.lastReloadTime).getTime())
                            ? new Date(systemInfo.lastReloadTime).toLocaleString()
                            : "—"}
                        </span>
                      </div>
                      <div className="rounded-lg border p-3 bg-muted/20">
                        <span className="text-xs text-muted-foreground block">Total Endpoints</span>
                        <span className="font-bold text-lg">{systemInfo.endpointCount}</span>
                      </div>
                      <div className="rounded-lg border p-3 bg-muted/20">
                        <span className="text-xs text-muted-foreground block">Online / Registered</span>
                        <span className="font-bold text-lg text-emerald-600">{systemInfo.registeredEndpointCount}</span>
                      </div>
                      <div className="rounded-lg border p-3 bg-muted/20">
                        <span className="text-xs text-muted-foreground block">Live Bridges</span>
                        <span className="font-bold text-lg">{systemInfo.bridgeCount}</span>
                      </div>
                      <div className="rounded-lg border p-3 bg-muted/20">
                        <span className="text-xs text-muted-foreground block">Active Channels</span>
                        <span className="font-bold text-lg">{systemInfo.activeChannelCount}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-muted-foreground text-sm">System details unavailable. Check ARI connection.</div>
                  )}
                </CardContainer>
              </div>

              <CardContainer title="Outbound Route Simulator">
                <form onSubmit={handleSimulateRoute} className="space-y-4">
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Source Extension</label>
                    <Input value={simSource} onChange={e => setSimSource(e.target.value)} placeholder="e.g. 1002" required />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Destination Number</label>
                    <Input value={simNumber} onChange={e => setSimNumber(e.target.value)} placeholder="e.g. 9841234567" required />
                  </div>
                  <Button type="submit" className="w-full">Simulate Call Path</Button>

                  {simResult && (
                    <div className="p-3 rounded-lg border text-xs bg-muted/20 space-y-1">
                      {simResult.success ? (
                        <>
                          <div className="text-emerald-600 font-semibold">Match Found</div>
                          <div><b>Route:</b> {simResult.matchedRoute}</div>
                          <div><b>Prepend:</b> {simResult.prepend || "None"}</div>
                          <div><b>Trunk:</b> {simResult.primaryTrunk}</div>
                        </>
                      ) : (
                        <div className="text-red-500">{simResult.message}</div>
                      )}
                    </div>
                  )}
                </form>
              </CardContainer>
            </div>
          </TabsContent>

          {/* Extensions Tab */}
          <TabsContent value="extensions">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-1 max-w-sm">
                  <Search className="h-4 w-4 text-muted-foreground shrink-0" />
                  <Input placeholder="Search extensions..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                </div>
                <Button onClick={openAddExt}>
                  <Plus className="h-4 w-4 mr-1.5" /> Add Extension
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {filteredExtensions.map(ext => (
                  <div key={ext.number} className="border p-4 rounded-xl bg-card space-y-3">
                    <div className="flex justify-between items-center">
                      <div>
                        <span className="font-bold text-lg">Ext {ext.number}</span>
                        {ext.name && ext.name !== ext.number && (
                          <span className="ml-2 text-xs text-muted-foreground">{ext.name}</span>
                        )}
                      </div>
                      <Badge variant={ext.status === "Registered" ? "success" : "secondary"}>{ext.status}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground space-y-1">
                      <div><b>Technology:</b> {ext.type || "PJSIP"}</div>
                      {ext.deviceState && <div><b>State:</b> {ext.deviceState}</div>}
                      {ext.contactCount !== undefined && <div><b>Contacts Bound:</b> {ext.contactCount}</div>}
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1 border-t">
                      {!String(ext.type || "").includes("TRUNK") && (
                        <Button size="sm" variant="outline" onClick={() => handleDownloadSoftphone(ext.number)}>Softphone Config</Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => openEditExt(ext)} title="Edit Extension">
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleRegenerateSecret(ext.number)} title="Regenerate SIP Secret">
                        <KeyRound className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleToggleExtStatus(ext)} title="Toggle Active">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => handleDeleteExtension(ext.number)} title="Delete Extension">
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {selectedSoftphoneConfig && (
                <div className="fixed inset-0 bg-black/50 flex justify-center items-center p-4 z-50">
                  <div className="bg-card border p-6 rounded-lg max-w-md w-full space-y-4">
                    <h3 className="font-semibold text-lg">Softphone Setup Details</h3>
                    <div className="text-sm space-y-2 font-mono">
                      <div><b>SIP Username:</b> {selectedSoftphoneConfig.username}</div>
                      <div><b>SIP Hostname:</b> {selectedSoftphoneConfig.hostname}</div>
                      <div><b>SIP Port:</b> {selectedSoftphoneConfig.port}</div>
                      <div><b>Display Name:</b> {selectedSoftphoneConfig.displayName}</div>
                    </div>
                    <div className="flex justify-center border p-4 bg-muted/20 rounded-lg">
                      <div className="text-xs text-center">
                        <span className="font-semibold">QR Provisioning Payload:</span>
                        <div className="mt-1 font-mono break-all text-[10px]">{selectedSoftphoneConfig.qrPayload}</div>
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <Button onClick={() => setSelectedSoftphoneConfig(null)}>Close</Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          {/* AI Voice Agents Tab */}
          <TabsContent value="ai-agents">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-4">
                {aiAgents.map(agent => {
                  const health = agentHealths[agent.id]
                  const isHealthy = health?.runtimeStatus === "healthy" || agent.runtimeStatus === "running"
                  return (
                    <div key={agent.id} className="border p-4 rounded-xl bg-card space-y-3">
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                        <div className="space-y-1">
                          <h4 className="font-semibold text-base flex items-center gap-2">
                            <Bot className="h-4 w-4 text-primary" />
                            <span>{agent.name}</span>
                            <Badge variant="outline">Ext {agent.extension}</Badge>
                            <Badge variant={agent.enabled ? "success" : "secondary"}>
                              {agent.enabled ? "Enabled" : "Disabled"}
                            </Badge>
                          </h4>
                          <p className="text-xs text-muted-foreground">{agent.prompt}</p>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => setCallingAgentId(agent.id)}>
                            <PhoneCall className="h-3.5 w-3.5 mr-1" /> Call
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleTestAgentHealth(agent.id)}>
                            <Activity className="h-3.5 w-3.5 mr-1" /> Health
                          </Button>
                          <Button
                            size="sm"
                            variant={isHealthy ? "destructive" : "default"}
                            onClick={() => handleAgentControl(agent.id, isHealthy ? "stop" : "start")}
                          >
                            {isHealthy ? <Square className="h-3.5 w-3.5 mr-1" /> : <Play className="h-3.5 w-3.5 mr-1" />}
                            {isHealthy ? "Stop" : "Start"}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleEditAgent(agent)} title="Edit">
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleCloneAgent(agent)} title="Clone">
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => handleDeleteAgent(agent)} title="Delete">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 text-xs">
                        <Badge variant="secondary">Model: {agent.model}</Badge>
                        <Badge variant="secondary">Voice: {agent.voice}</Badge>
                        <Badge variant="secondary">AudioSocket: {agent.audioSocketHost}:{agent.audioSocketPort}</Badge>
                        <Badge variant="secondary">Service: {agent.serviceName}</Badge>
                      </div>

                      {health && (
                        <div className="border-t pt-2.5 space-y-2">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                            <div><b>Socket:</b> <Badge variant={health.socketStatus === "listening" ? "success" : "destructive"}>{health.socketStatus}</Badge></div>
                            <div><b>Service:</b> <Badge variant={health.serviceStatus === "running" ? "success" : "secondary"}>{health.serviceStatus}</Badge></div>
                            <div><b>Dialplan:</b> <Badge variant={health.dialplanStatus === "verified" ? "success" : "secondary"}>{health.dialplanStatus}</Badge></div>
                            <div><b>Health:</b> <Badge variant={health.runtimeStatus === "healthy" ? "success" : "secondary"}>{health.runtimeStatus}</Badge></div>
                          </div>
                          {health.lastError && (
                            <p className="text-[11px] text-amber-600 dark:text-amber-400">
                              Diagnostic: {health.lastError}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}

                {aiAgents.length === 0 && (
                  <div className="text-muted-foreground text-center py-10 border rounded-xl">No AI voice agents configured. Create one using the form.</div>
                )}
              </div>

              <CardContainer
                title={editingAgent ? `Edit Agent (Ext ${editingAgent.extension})` : "Add AI Voice Agent"}
                description="Provision Gemini Live AudioSocket destination"
              >
                <form onSubmit={handleSaveAgent} className="space-y-3">
                  {!editingAgent && (
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Quick Preset Template</label>
                      <select
                        defaultValue=""
                        onChange={e => applyPreset(e.target.value)}
                        className="w-full border rounded-md p-2 text-xs bg-background"
                      >
                        <option value="" disabled>Choose a template...</option>
                        {AI_AGENT_PRESETS.map((p, idx) => (
                          <option key={p.extension} value={String(idx)}>{p.label} (Ext {p.extension})</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Extension</label>
                      <Input value={newAgentExt} onChange={e => setNewAgentExt(e.target.value)} placeholder="802" required />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Port</label>
                      <Input value={newAgentPort} onChange={e => setNewAgentPort(e.target.value)} placeholder="9020" required />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Agent Name</label>
                    <Input value={newAgentName} onChange={e => setNewAgentName(e.target.value)} placeholder="NOC Assistant" required />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">AudioSocket Host</label>
                      <Input value={newAgentHost} onChange={e => setNewAgentHost(e.target.value)} placeholder="10.3.2.16" />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Voice</label>
                      <select value={newAgentVoice} onChange={e => setNewAgentVoice(e.target.value)} className="w-full border rounded-md p-2 text-xs bg-background">
                        <option value="Kore">Kore</option>
                        <option value="Puck">Puck</option>
                        <option value="Aoede">Aoede</option>
                        <option value="Charon">Charon</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Model</label>
                    <Input value={newAgentModel} onChange={e => setNewAgentModel(e.target.value)} />
                  </div>

                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Systemd Service Name</label>
                    <Input value={newAgentService} onChange={e => setNewAgentService(e.target.value)} required />
                  </div>

                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">System Prompt</label>
                    <textarea
                      value={newAgentPrompt}
                      onChange={e => setNewAgentPrompt(e.target.value)}
                      placeholder="Define voice agent behavior..."
                      className="w-full border rounded-md p-2 text-xs h-24 bg-background"
                      required
                    />
                  </div>

                  <div className="flex gap-2">
                    {editingAgent && (
                      <Button type="button" variant="outline" className="flex-1" onClick={() => setEditingAgent(null)}>Cancel</Button>
                    )}
                    <Button type="submit" className="flex-1" disabled={!isProvisioningConfigured}>
                      {editingAgent ? "Update Agent" : "Create & Bind"}
                    </Button>
                  </div>
                </form>
              </CardContainer>
            </div>

            {callingAgentId && (
              <div className="fixed inset-0 bg-black/50 flex justify-center items-center p-4 z-50">
                <form onSubmit={handleCallAgentSubmit} className="bg-card border p-6 rounded-lg max-w-md w-full space-y-4">
                  <h3 className="font-semibold text-lg">Originate Call to AI Agent</h3>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Source Extension</label>
                    <Input value={callSourceExt} onChange={e => setCallSourceExt(e.target.value)} placeholder="1002" required />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setCallingAgentId(null)}>Cancel</Button>
                    <Button type="submit">Call Agent</Button>
                  </div>
                </form>
              </div>
            )}
          </TabsContent>

          {/* Trunks Tab */}
          <TabsContent value="trunks">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">Manage SIP / PJSIP trunks connecting Asterisk to Yeastar or ITSP carriers.</p>
                <Button onClick={openAddTrunk}>
                  <Plus className="h-4 w-4 mr-1.5" /> Add SIP Trunk
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {trunks.map(trunk => (
                  <div key={trunk.id} className="border p-4 rounded-xl bg-card space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-base">{trunk.trunkname}</span>
                      <Badge variant={trunk.status === "Registered" ? "success" : "secondary"}>{trunk.status}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">Host: {trunk.host || "Direct Peer"} {trunk.port ? `:${trunk.port}` : ""}</p>
                    <p className="text-xs text-muted-foreground">Type: {String(trunk.trunktype || "PJSIP").toUpperCase()}</p>
                    <div className="flex gap-2 pt-2 border-t">
                      <Button size="sm" variant="outline" onClick={() => openEditTrunk(trunk)}>
                        <Edit2 className="h-3.5 w-3.5 mr-1" /> Edit
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => handleDeleteTrunk(trunk)}>
                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* Active Calls Tab */}
          <TabsContent value="active">
            <div className="border rounded-lg bg-card overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 font-medium text-muted-foreground">
                    <th className="p-3">Channel ID</th>
                    <th className="p-3">Caller</th>
                    <th className="p-3">Destination</th>
                    <th className="p-3">State</th>
                    <th className="p-3">Duration</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {activeCalls.map(call => (
                    <tr key={call.channelId} className="border-b hover:bg-accent/20">
                      <td className="p-3 font-mono text-xs">{call.channelId}</td>
                      <td className="p-3">{call.callerName}</td>
                      <td className="p-3">{call.destination}</td>
                      <td className="p-3"><Badge variant="success" className="animate-pulse">{call.state}</Badge></td>
                      <td className="p-3">{call.durationSeconds}s</td>
                      <td className="p-3">
                        <Button variant="destructive" size="sm" onClick={() => handleHangup(call.channelId)}>
                          <PhoneOff className="h-4 w-4 mr-1" /> Hang up
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {activeCalls.length === 0 && (
                    <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No active calls at this time.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </TabsContent>

          {/* Call History Tab */}
          <TabsContent value="logs">
            <div className="border rounded-lg bg-card overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 font-medium text-muted-foreground">
                    <th className="p-3">Date</th>
                    <th className="p-3">Direction</th>
                    <th className="p-3">Caller</th>
                    <th className="p-3">Destination</th>
                    <th className="p-3">Duration</th>
                    <th className="p-3">Disposition</th>
                  </tr>
                </thead>
                <tbody>
                  {callLogs.map(log => (
                    <tr key={log.id} className="border-b hover:bg-accent/20">
                      <td className="p-3">{new Date(log.startTime).toLocaleString()}</td>
                      <td className="p-3 uppercase text-xs">{log.direction || "—"}</td>
                      <td className="p-3 font-mono">{log.caller}</td>
                      <td className="p-3 font-mono">{log.called}</td>
                      <td className="p-3">{log.duration}s</td>
                      <td className="p-3">
                        <Badge variant={log.status === "ANSWERED" ? "success" : "secondary"}>{log.status}</Badge>
                      </td>
                    </tr>
                  ))}
                  {callLogs.length === 0 && (
                    <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No call history logs found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </TabsContent>

          {/* Inbound Routes Tab */}
          <TabsContent value="inbound">
            <CardContainer
              title="Inbound Routes"
              actions={[{ label: "Add Inbound Route", onClick: () => setInboundModalOpen(true), icon: <Plus className="h-4 w-4" /> }]}
            >
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b bg-muted/40 text-muted-foreground">
                    <th className="p-2.5">Route Name</th>
                    <th className="p-2.5">DID Pattern</th>
                    <th className="p-2.5">Trunk</th>
                    <th className="p-2.5">Destination</th>
                    <th className="p-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {inboundRoutes.map(r => (
                    <tr key={r.id} className="border-b">
                      <td className="p-2.5 font-medium">{r.routeName}</td>
                      <td className="p-2.5 font-mono text-xs">{r.didPattern || "Any DID"}</td>
                      <td className="p-2.5">{r.trunkId || "All"}</td>
                      <td className="p-2.5">{r.destinationType}: {r.primaryDestination}</td>
                      <td className="p-2.5 text-right">
                        <Button size="sm" variant="destructive" onClick={() => deleteByPath(`/asterisk/routes/inbound/${r.id}`, r.routeName, fetchInboundRoutes)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {inboundRoutes.length === 0 && (
                    <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No inbound routes configured yet.</td></tr>
                  )}
                </tbody>
              </table>
            </CardContainer>
          </TabsContent>

          {/* Outbound Routes Tab */}
          <TabsContent value="outbound">
            <CardContainer
              title="Outbound Routes"
              actions={[{ label: "Add Outbound Route", onClick: () => setOutboundModalOpen(true), icon: <Plus className="h-4 w-4" /> }]}
            >
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b bg-muted/40 text-muted-foreground">
                    <th className="p-2.5">Route Name</th>
                    <th className="p-2.5">Dial Pattern</th>
                    <th className="p-2.5">Strip / Prepend</th>
                    <th className="p-2.5">Trunk Sequence</th>
                    <th className="p-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {outboundRoutes.map(r => (
                    <tr key={r.id} className="border-b">
                      <td className="p-2.5 font-medium">{r.routeName}</td>
                      <td className="p-2.5 font-mono text-xs">{r.dialPattern}</td>
                      <td className="p-2.5 text-xs">Prefix: {r.prefix || "—"} / Prepend: {r.prepend || "—"}</td>
                      <td className="p-2.5">{Array.isArray(r.trunkOrder) ? r.trunkOrder.join(", ") : String(r.trunkOrder)}</td>
                      <td className="p-2.5 text-right">
                        <Button size="sm" variant="destructive" onClick={() => deleteByPath(`/asterisk/routes/outbound/${r.id}`, r.routeName, fetchOutboundRoutes)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {outboundRoutes.length === 0 && (
                    <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No outbound routes configured yet.</td></tr>
                  )}
                </tbody>
              </table>
            </CardContainer>
          </TabsContent>

          {/* Queues Tab */}
          <TabsContent value="queues">
            <CardContainer
              title="Call Center Queues"
              actions={[{ label: "Add Queue", onClick: () => setQueueModalOpen(true), icon: <Plus className="h-4 w-4" /> }]}
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {queues.map(q => (
                  <div key={q.id} className="border rounded-xl p-4 bg-card space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-semibold">{q.name} ({q.number})</span>
                      <Badge variant={q.enabled ? "success" : "secondary"}>{q.strategy}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">Members: {Array.isArray(q.members) ? q.members.join(", ") : "None"}</p>
                    <div className="flex justify-end pt-2 border-t">
                      <Button size="sm" variant="destructive" onClick={() => deleteByPath(`/asterisk/queues/${q.id}`, q.name, fetchQueues)}>
                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                      </Button>
                    </div>
                  </div>
                ))}
                {queues.length === 0 && (
                  <div className="col-span-full text-center py-8 text-sm text-muted-foreground">No call queues configured yet.</div>
                )}
              </div>
            </CardContainer>
          </TabsContent>

          {/* Ring Groups Tab */}
          <TabsContent value="ring-groups">
            <CardContainer
              title="Ring Groups"
              actions={[{ label: "Add Ring Group", onClick: () => setRingModalOpen(true), icon: <Plus className="h-4 w-4" /> }]}
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {ringGroups.map(rg => (
                  <div key={rg.id} className="border rounded-xl p-4 bg-card space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-semibold">{rg.name} ({rg.number})</span>
                      <Badge variant={rg.enabled ? "success" : "secondary"}>{rg.ringStrategy || "ringall"}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">Members: {Array.isArray(rg.members) ? rg.members.join(", ") : "None"}</p>
                    <div className="flex justify-end pt-2 border-t">
                      <Button size="sm" variant="destructive" onClick={() => deleteByPath(`/asterisk/ring-groups/${rg.id}`, rg.name, fetchRingGroups)}>
                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                      </Button>
                    </div>
                  </div>
                ))}
                {ringGroups.length === 0 && (
                  <div className="col-span-full text-center py-8 text-sm text-muted-foreground">No ring groups configured yet.</div>
                )}
              </div>
            </CardContainer>
          </TabsContent>

          {/* IVR Tab */}
          <TabsContent value="ivr">
            <CardContainer
              title="Interactive Voice Response (IVR)"
              actions={[{ label: "Add IVR Menu", onClick: () => setIvrModalOpen(true), icon: <Plus className="h-4 w-4" /> }]}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {ivrs.map(ivr => (
                  <div key={ivr.id} className="border rounded-xl p-4 bg-card space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-semibold">{ivr.name} (Ext {ivr.extension})</span>
                      <Badge variant={ivr.enabled ? "success" : "secondary"}>{ivr.enabled ? "Active" : "Disabled"}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{ivr.greeting}</p>
                    <div className="flex justify-end pt-2 border-t">
                      <Button size="sm" variant="destructive" onClick={() => deleteByPath(`/asterisk/ivr/${ivr.id}`, ivr.name, fetchIvrs)}>
                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                      </Button>
                    </div>
                  </div>
                ))}
                {ivrs.length === 0 && (
                  <div className="col-span-full text-center py-8 text-sm text-muted-foreground">No IVR menus configured yet.</div>
                )}
              </div>
            </CardContainer>
          </TabsContent>

          {/* Recordings Tab */}
          <TabsContent value="recordings">
            <CardContainer title="Call Recordings">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b bg-muted/40 text-muted-foreground">
                    <th className="p-2.5">File Name</th>
                    <th className="p-2.5">Call ID</th>
                    <th className="p-2.5">Duration</th>
                    <th className="p-2.5">Created</th>
                    <th className="p-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {recordings.map(rec => (
                    <tr key={rec.id} className="border-b">
                      <td className="p-2.5 font-mono text-xs">{rec.fileName}</td>
                      <td className="p-2.5 font-mono text-xs">{rec.callId || "—"}</td>
                      <td className="p-2.5">{rec.duration ? `${rec.duration}s` : "—"}</td>
                      <td className="p-2.5 text-xs">{new Date(rec.createdAt).toLocaleString()}</td>
                      <td className="p-2.5 text-right space-x-2">
                        <Button size="sm" variant="outline" asChild>
                          <a href={`/api/asterisk/recordings/${rec.id}/download`} target="_blank" rel="noreferrer">
                            <Download className="h-3.5 w-3.5" />
                          </a>
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => deleteByPath(`/asterisk/recordings/${rec.id}`, rec.fileName, fetchRecordings)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {recordings.length === 0 && (
                    <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No call recordings stored yet.</td></tr>
                  )}
                </tbody>
              </table>
            </CardContainer>
          </TabsContent>

          {/* Setup & Settings Tab */}
          <TabsContent value="settings">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <CardContainer title="Asterisk PBX, ARI, AMI & SIP Connection Setup" description="Configure live server endpoints and test AMI/ARI immediately">
                <form onSubmit={handleSaveConnSetup} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">PBX / SIP Host</label>
                      <Input value={connSetup.pbxHost} onChange={e => setConnSetup({ ...connSetup, pbxHost: e.target.value, ariHost: e.target.value, amiHost: e.target.value })} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">SIP UDP Port</label>
                      <Input type="number" value={connSetup.sipPort} onChange={e => setConnSetup({ ...connSetup, sipPort: Number(e.target.value) })} />
                    </div>
                  </div>

                  <div className="border-t pt-3 space-y-2">
                    <p className="text-xs font-semibold">ARI (Asterisk REST API)</p>
                    <div className="grid grid-cols-3 gap-2">
                      <Input value={connSetup.ariHost} onChange={e => setConnSetup({ ...connSetup, ariHost: e.target.value })} placeholder="ARI Host" />
                      <Input type="number" value={connSetup.ariPort} onChange={e => setConnSetup({ ...connSetup, ariPort: Number(e.target.value) })} placeholder="8088" />
                      <Input value={connSetup.ariAppName} onChange={e => setConnSetup({ ...connSetup, ariAppName: e.target.value })} placeholder="App" />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Input value={connSetup.ariUsername} onChange={e => setConnSetup({ ...connSetup, ariUsername: e.target.value })} placeholder="ARI Username" />
                      <Input type="password" value={connSetup.ariPassword || ""} onChange={e => setConnSetup({ ...connSetup, ariPassword: e.target.value })} placeholder="New ARI Secret (leave blank to keep)" />
                    </div>
                  </div>

                  <div className="border-t pt-3 space-y-2">
                    <p className="text-xs font-semibold">AMI (Asterisk Manager Interface)</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Input value={connSetup.amiHost} onChange={e => setConnSetup({ ...connSetup, amiHost: e.target.value })} placeholder="AMI Host" />
                      <Input type="number" value={connSetup.amiPort} onChange={e => setConnSetup({ ...connSetup, amiPort: Number(e.target.value) })} placeholder="5038" />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Input value={connSetup.amiUsername} onChange={e => setConnSetup({ ...connSetup, amiUsername: e.target.value })} placeholder="AMI Username" />
                      <Input type="password" value={connSetup.amiPassword || ""} onChange={e => setConnSetup({ ...connSetup, amiPassword: e.target.value })} placeholder="New AMI Secret (leave blank to keep)" />
                    </div>
                  </div>

                  <Button type="submit" className="w-full">
                    <Wrench className="h-4 w-4 mr-1.5" /> Save Connection & Reconnect AMI/ARI
                  </Button>
                </form>
              </CardContainer>

              <div className="space-y-6">
                <CardContainer title="Asterisk Provisioning Setup">
                  <form onSubmit={handleSaveProvConfig} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-muted-foreground block mb-1">Provisioning Mode</label>
                        <select value={provConfig.mode} onChange={e => setProvConfig({ ...provConfig, mode: e.target.value })} className="w-full border rounded-md p-2 text-sm bg-background">
                          <option value="ami_ari">AMI + ARI Live</option>
                          <option value="local_file">Local Config Files</option>
                          <option value="ssh_file">Remote SSH Files</option>
                          <option value="external_provisioning_api">External Provisioning API</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground block mb-1">Enabled</label>
                        <select value={provConfig.enabled ? "true" : "false"} onChange={e => setProvConfig({ ...provConfig, enabled: e.target.value === "true" })} className="w-full border rounded-md p-2 text-sm bg-background">
                          <option value="true">Yes</option>
                          <option value="false">No</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <Input value={provConfig.host || ""} onChange={e => setProvConfig({ ...provConfig, host: e.target.value })} placeholder="PBX Host" />
                      <Input type="number" value={provConfig.port || 22} onChange={e => setProvConfig({ ...provConfig, port: parseInt(e.target.value, 10) || 22 })} placeholder="Port" />
                      <Input value={provConfig.username || ""} onChange={e => setProvConfig({ ...provConfig, username: e.target.value })} placeholder="SSH User" />
                    </div>

                    <div className="flex gap-2 justify-end">
                      <Button type="button" variant="outline" onClick={handleTestProvConfig}>Test Provisioning</Button>
                      <Button type="submit">Save Provisioning</Button>
                    </div>
                  </form>
                </CardContainer>

                <CardContainer title="Why AMI Shows Disconnected & How to Enable It">
                  <div className="text-xs text-muted-foreground space-y-2.5">
                    <p>
                      ARI (port <code>8088</code>) and SIP (port <code>5060</code>) are connected, whereas Asterisk AMI (port <code>5038</code>) on <b>{connSetup.amiHost}</b> restricts logins by source IP subnet inside <code>/etc/asterisk/manager.conf</code>.
                    </p>
                    <div className="p-3 bg-muted rounded-lg font-mono whitespace-pre text-[10px] overflow-auto">
{`# /etc/asterisk/manager.conf on ${connSetup.amiHost}
[${connSetup.amiUsername}]
secret = <ami-secret>
deny = 0.0.0.0/0.0.0.0
permit = 127.0.0.1/255.255.255.255
permit = 10.3.2.0/255.255.255.0
permit = 10.64.0.0/255.255.0.0   ; <-- Add backend subnet
read = system,call,log,verbose,command,agent,user,config,dtmf,reporting,cdr,dialplan
write = system,call,command,agent,user,config,originate,message`}
                    </div>
                  </div>
                </CardContainer>
              </div>
            </div>
          </TabsContent>
        </div>
      </Tabs>

      {/* Make Call Modal */}
      <AsteriskMakeCallModal
        open={makeCallOpen}
        onOpenChange={setMakeCallOpen}
        ispId={ispId}
        onSuccess={fetchActiveCalls}
        capabilities={capabilities}
      />

      {/* Add/Edit Extension Modal */}
      <Dialog open={extModalOpen} onOpenChange={setExtModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingExt ? `Edit Extension ${editingExt.number}` : "Add SIP Extension"}</DialogTitle>
            <DialogDescription>Create or update a PJSIP/SIP user extension.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveExtension} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Extension Number</label>
                <Input value={extForm.number} disabled={Boolean(editingExt)} onChange={e => setExtForm({ ...extForm, number: e.target.value })} placeholder="1003" required />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Display Name</label>
                <Input value={extForm.name} onChange={e => setExtForm({ ...extForm, name: e.target.value })} placeholder="Support Desk" required />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground block mb-1">SIP Secret {editingExt && "(optional)"}</label>
                <Input value={extForm.password} onChange={e => setExtForm({ ...extForm, password: e.target.value })} placeholder="Auto-generate if empty" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Dialplan Context</label>
                <Input value={extForm.context} onChange={e => setExtForm({ ...extForm, context: e.target.value })} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setExtModalOpen(false)}>Cancel</Button>
              <Button type="submit">{editingExt ? "Save Changes" : "Create Extension"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add/Edit Trunk Modal */}
      <Dialog open={trunkModalOpen} onOpenChange={setTrunkModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTrunk ? `Edit Trunk ${editingTrunk.trunkname}` : "Add SIP Trunk"}</DialogTitle>
            <DialogDescription>Connect an upstream SIP trunk or peer PBX (e.g., Yeastar S50).</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveTrunk} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Trunk Name</label>
                <Input value={trunkForm.trunkname} onChange={e => setTrunkForm({ ...trunkForm, trunkname: e.target.value })} placeholder="yeastar-s50" required />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Trunk Type</label>
                <select value={trunkForm.trunktype} onChange={e => setTrunkForm({ ...trunkForm, trunktype: e.target.value })} className="w-full border rounded-md p-2 text-sm bg-background">
                  <option value="register">Register Trunk</option>
                  <option value="peer">Peer / Static IP</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Remote Host / IP</label>
                <Input value={trunkForm.host} onChange={e => setTrunkForm({ ...trunkForm, host: e.target.value })} placeholder="10.3.2.50" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">SIP Port</label>
                <Input value={trunkForm.port} onChange={e => setTrunkForm({ ...trunkForm, port: e.target.value })} placeholder="5060" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Username / Auth ID</label>
                <Input value={trunkForm.username} onChange={e => setTrunkForm({ ...trunkForm, username: e.target.value })} placeholder="6100" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Password</label>
                <Input type="password" value={trunkForm.password} onChange={e => setTrunkForm({ ...trunkForm, password: e.target.value })} placeholder="Leave blank to keep" />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTrunkModalOpen(false)}>Cancel</Button>
              <Button type="submit">{editingTrunk ? "Save Changes" : "Create Trunk"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Inbound Route Modal */}
      <Dialog open={inboundModalOpen} onOpenChange={setInboundModalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Inbound Route</DialogTitle></DialogHeader>
          <form onSubmit={handleCreateInbound} className="space-y-3">
            <Input value={inboundForm.routeName} onChange={e => setInboundForm({ ...inboundForm, routeName: e.target.value })} placeholder="Route Name (e.g. Main Hotline)" required />
            <div className="grid grid-cols-2 gap-2">
              <Input value={inboundForm.didPattern} onChange={e => setInboundForm({ ...inboundForm, didPattern: e.target.value })} placeholder="DID Pattern (e.g. _01597XXXX)" />
              <Input value={inboundForm.trunkId} onChange={e => setInboundForm({ ...inboundForm, trunkId: e.target.value })} placeholder="Trunk ID (yeastar-s50)" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={inboundForm.destinationType} onChange={e => setInboundForm({ ...inboundForm, destinationType: e.target.value })} className="w-full border rounded-md p-2 text-sm bg-background">
                <option value="extension">Extension</option>
                <option value="queue">Queue</option>
                <option value="ring_group">Ring Group</option>
                <option value="ivr">IVR Menu</option>
                <option value="ai_agent">AI Voice Agent</option>
              </select>
              <Input value={inboundForm.primaryDestination} onChange={e => setInboundForm({ ...inboundForm, primaryDestination: e.target.value })} placeholder="Destination (e.g. 1002)" required />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInboundModalOpen(false)}>Cancel</Button>
              <Button type="submit">Create Route</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Outbound Route Modal */}
      <Dialog open={outboundModalOpen} onOpenChange={setOutboundModalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Outbound Route</DialogTitle></DialogHeader>
          <form onSubmit={handleCreateOutbound} className="space-y-3">
            <Input value={outboundForm.routeName} onChange={e => setOutboundForm({ ...outboundForm, routeName: e.target.value })} placeholder="Route Name (e.g. Nepal Mobile)" required />
            <div className="grid grid-cols-3 gap-2">
              <Input value={outboundForm.dialPattern} onChange={e => setOutboundForm({ ...outboundForm, dialPattern: e.target.value })} placeholder="_9X." required />
              <Input value={outboundForm.prefix} onChange={e => setOutboundForm({ ...outboundForm, prefix: e.target.value })} placeholder="Strip Prefix" />
              <Input value={outboundForm.prepend} onChange={e => setOutboundForm({ ...outboundForm, prepend: e.target.value })} placeholder="Prepend" />
            </div>
            <Input value={outboundForm.trunkOrder} onChange={e => setOutboundForm({ ...outboundForm, trunkOrder: e.target.value })} placeholder="Trunk order (comma-separated: yeastar-s50)" required />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOutboundModalOpen(false)}>Cancel</Button>
              <Button type="submit">Create Route</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Queue Modal */}
      <Dialog open={queueModalOpen} onOpenChange={setQueueModalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Call Queue</DialogTitle></DialogHeader>
          <form onSubmit={handleCreateQueue} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Input value={queueForm.name} onChange={e => setQueueForm({ ...queueForm, name: e.target.value })} placeholder="Support Queue" required />
              <Input value={queueForm.number} onChange={e => setQueueForm({ ...queueForm, number: e.target.value })} placeholder="Queue Number (e.g. 700)" required />
            </div>
            <select value={queueForm.strategy} onChange={e => setQueueForm({ ...queueForm, strategy: e.target.value })} className="w-full border rounded-md p-2 text-sm bg-background">
              <option value="ringall">Ring All</option>
              <option value="leastrecent">Least Recent</option>
              <option value="fewestcalls">Fewest Calls</option>
              <option value="rrmemory">Round Robin</option>
            </select>
            <Input value={queueForm.members} onChange={e => setQueueForm({ ...queueForm, members: e.target.value })} placeholder="Extensions (comma-separated: 1001,1002)" required />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setQueueModalOpen(false)}>Cancel</Button>
              <Button type="submit">Create Queue</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Ring Group Modal */}
      <Dialog open={ringModalOpen} onOpenChange={setRingModalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Ring Group</DialogTitle></DialogHeader>
          <form onSubmit={handleCreateRingGroup} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Input value={ringForm.name} onChange={e => setRingForm({ ...ringForm, name: e.target.value })} placeholder="NOC Team" required />
              <Input value={ringForm.number} onChange={e => setRingForm({ ...ringForm, number: e.target.value })} placeholder="Group Number (e.g. 600)" required />
            </div>
            <Input value={ringForm.members} onChange={e => setRingForm({ ...ringForm, members: e.target.value })} placeholder="Members (comma-separated: 1001,1002)" required />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRingModalOpen(false)}>Cancel</Button>
              <Button type="submit">Create Ring Group</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* IVR Modal */}
      <Dialog open={ivrModalOpen} onOpenChange={setIvrModalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add IVR Menu</DialogTitle></DialogHeader>
          <form onSubmit={handleCreateIvr} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Input value={ivrForm.name} onChange={e => setIvrForm({ ...ivrForm, name: e.target.value })} placeholder="Main Welcome IVR" required />
              <Input value={ivrForm.extension} onChange={e => setIvrForm({ ...ivrForm, extension: e.target.value })} placeholder="IVR Extension (e.g. 4000)" required />
            </div>
            <textarea value={ivrForm.greeting} onChange={e => setIvrForm({ ...ivrForm, greeting: e.target.value })} className="w-full border rounded-md p-2 text-xs h-20 bg-background" required />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIvrModalOpen(false)}>Cancel</Button>
              <Button type="submit">Create IVR</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
