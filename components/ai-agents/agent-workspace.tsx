"use client"

import {useEffect,useMemo,useState} from "react"
import Link from "next/link"
import {useRouter} from "next/navigation"
import {Activity,AlertCircle,ArrowRight,Bot,CheckCircle2,Clock3,Coins,Edit3,Layers,MessagesSquare,MoreHorizontal,Phone,PhoneCall,PhoneIncoming,Play,Plus,Save,Search,Settings2,ShieldCheck,Terminal,Trash2} from "lucide-react"
import {DashboardLayout} from "@/components/layout/dashboard-layout"
import {PageHeader} from "@/components/ui/page-header"
import {Card,CardContent,CardHeader,CardTitle} from "@/components/ui/card"
import {Button} from "@/components/ui/button"
import {Input} from "@/components/ui/input"
import {Textarea} from "@/components/ui/textarea"
import {Label} from "@/components/ui/label"
import {Badge} from "@/components/ui/badge"
import {Dialog,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle} from "@/components/ui/dialog"
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from "@/components/ui/select"
import {Table,TableBody,TableCell,TableHead,TableHeader,TableRow} from "@/components/ui/table"
import {OrchestrationConsole} from "@/components/ui/orchestration-console"
import {AgentAvatar} from "./agent-avatar"
import {AiAgentApprovalsAPI,AiAgentConversationsAPI,AiAgentsAPI} from "@/lib/api/ai-agent"
import toast from "react-hot-toast"

type Agent=any
const titles:any={dashboard:"AI Agents Dashboard",directory:"Agent Directory",tasks:"Agent Tasks",approvals:"Agent Approvals",activity:"Agent Activity",conversations:"Agent Conversations",tools:"Agent Tools",knowledge:"Agent Knowledge",permissions:"Agent Permissions",analytics:"Agent Analytics",usage:"Usage and Cost","audit-logs":"Agent Audit Logs",versions:"Agent Versions",settings:"Agent Settings"}
const modules=(a:Agent)=>(a.permissions||[]).filter((p:any)=>p.canRead||p.canExecute).map((p:any)=>p.module)
const enabledTools=(a:Agent)=>(a.tools||[]).filter((t:any)=>t.enabled).map((t:any)=>t.toolKey)

export function AgentWorkspace({view="dashboard",agentId}:{view?:string;agentId?:string}){
  const router=useRouter()
  const [agents,setAgents]=useState<Agent[]>([])
  const [data,setData]=useState<any>(null)
  const [query,setQuery]=useState("")
  const [loading,setLoading]=useState(true)
  const load=async()=>{
    setLoading(true)
    try{
      const ar=await AiAgentsAPI.list()
      setAgents(ar.data||[])
      if(view==="dashboard"||view==="analytics")setData((await AiAgentsAPI.analytics()).data)
      else if(view==="tasks")setData((await AiAgentsAPI.tasks()).data)
      else if(view==="approvals")setData((await AiAgentsAPI.approvals()).data)
      else if(view==="activity"||view==="audit-logs")setData((await AiAgentsAPI.activity()).data)
      else if(view==="usage")setData((await AiAgentsAPI.usage()).data)
      else if(view==="conversations")setData((await AiAgentConversationsAPI.list()).data)
    }catch(error:any){toast.error(error.message||"Failed to load AI data")}
    finally{setLoading(false)}
  }
  useEffect(()=>{load()},[view])
  useEffect(()=>{
    if(view!=="tasks")return
    const timer=window.setInterval(()=>AiAgentsAPI.tasks().then(result=>setData(result.data||[])).catch(()=>{}),3000)
    return()=>window.clearInterval(timer)
  },[view])
  const selected=agentId?agents.find(a=>String(a.id)===agentId||a.slug===agentId):undefined
  const filtered=useMemo(()=>agents.filter(a=>(a.name+" "+a.role+" "+a.department).toLowerCase().includes(query.toLowerCase())),[agents,query])

  if(loading)return <DashboardLayout><div className="page-container"><Card><CardContent className="flex min-h-64 items-center justify-center text-sm text-muted-foreground">Loading persisted AI workforce data…</CardContent></Card></div></DashboardLayout>
  if(view==="create"||view==="edit")return <AgentForm agentId={view==="edit"?agentId:undefined} onSaved={id=>router.push("/ai-agents/"+id)} onCancel={()=>router.back()}/>
  if(selected)return <AgentDetail agent={selected} reload={load}/>

  return <DashboardLayout><div className="page-container space-y-6">
    <PageHeader title={titles[view]||"AI Agents"} description="Live tenant-scoped agents, tasks, conversations, permissions, approvals, and usage." icon={Bot} actions={view==="directory"?[{label:"Create agent",href:"/ai-agents/create",icon:<Plus/>}]:[{label:"Open AI Chat",href:"/ai-agents/chat",icon:<MessagesSquare/>}]}/>
    {view==="dashboard"?<RealDashboard agents={agents} analytics={data}/>:view==="directory"?<>
      <div className="relative max-w-md"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input className="pl-10" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search persisted agents"/></div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map(a=><Link href={"/ai-agents/"+a.id} key={a.id}><Card className="h-full transition hover:-translate-y-0.5 hover:border-primary/25"><CardContent className="p-5"><div className="flex gap-3"><AgentAvatar icon={a.avatar} active={a.status==="ACTIVE"}/><div className="min-w-0 flex-1"><div className="flex justify-between"><h3 className="font-semibold">{a.name}</h3><MoreHorizontal className="size-4 text-muted-foreground"/></div><p className="text-sm text-muted-foreground">{a.role}</p></div></div><p className="mt-4 line-clamp-2 text-sm text-muted-foreground">{a.description||"No description"}</p><div className="mt-4 flex justify-between border-t pt-3 text-xs"><span>{enabledTools(a).length} enabled tools</span><span className="flex items-center gap-1 text-primary">View <ArrowRight className="size-3"/></span></div></CardContent></Card></Link>)}</div>
    </>:<RealOperational view={view} data={data||[]} agents={agents} reload={load}/>}
  </div></DashboardLayout>
}

function AgentDetail({agent,reload}:{agent:Agent;reload:()=>void}){
  const [calls,setCalls]=useState<any[]>([])
  const [loadingCalls,setLoadingCalls]=useState(false)
  const [targetExt,setTargetExt]=useState("")
  const [callTopic,setCallTopic]=useState("")
  const [callingPeer,setCallingPeer]=useState(false)
  const [lastPeerCall,setLastPeerCall]=useState<any>(null)

  const loadCalls=async()=>{
    setLoadingCalls(true)
    try{
      const res=await AiAgentsAPI.calls(agent.id)
      setCalls(Array.isArray(res?.data?.calls)?res.data.calls:[])
    }catch{}finally{setLoadingCalls(false)}
  }
  useEffect(()=>{void loadCalls()},[agent.id])

  const triggerPeerCall=async()=>{
    if(!targetExt.trim()||!callTopic.trim())return toast.error("Enter target extension/agent and topic")
    setCallingPeer(true)
    try{
      const res=await AiAgentsAPI.callAgent(agent.id,{targetExtension:targetExt.trim(),topic:callTopic.trim()})
      setLastPeerCall(res?.data)
      toast.success(`Called ${res?.data?.targetAgent?.name||targetExt}`)
      setCallTopic("")
      void loadCalls()
    }catch(e:any){toast.error(e?.message||"Call failed")}finally{setCallingPeer(false)}
  }

  return <DashboardLayout><div className="page-container space-y-6">
    <PageHeader title={agent.name} description={`${agent.role}${agent.voipExtension?` · VoIP Ext ${agent.voipExtension}`:""}`} icon={Bot} badge={{text:agent.status}} actions={[
      {label:"Edit agent",href:"/ai-agents/"+agent.id+"/edit",icon:<Edit3/>,variant:"outline"},
      {label:"Chat with agent",href:"/ai-agents/chat/"+agent.id},
      {label:agent.status==="ACTIVE"?"Pause":"Activate",onClick:async()=>{await AiAgentsAPI.setState(agent.id,agent.status==="ACTIVE"?"pause":"activate");reload()},variant:"outline"}
    ]}/>
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <Card><CardHeader><CardTitle>Instructions and access</CardTitle></CardHeader><CardContent className="space-y-5"><p className="text-sm leading-6 text-muted-foreground">{agent.description||"No description configured."}</p><div><p className="mb-2 text-sm font-semibold">System instructions</p><pre className="whitespace-pre-wrap rounded-xl border bg-secondary/30 p-4 text-xs">{agent.systemPrompt||agent.instructions||"No instructions configured."}</pre></div><div><p className="mb-2 text-sm font-semibold">Database permissions</p><div className="flex flex-wrap gap-2">{modules(agent).length?modules(agent).map((x:string)=><Badge key={x} variant="secondary">{x}</Badge>):<span className="text-sm text-muted-foreground">No permissions assigned</span>}</div></div></CardContent></Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base"><PhoneIncoming className="size-4 text-primary"/>Virtual Agent VoIP Calls &amp; Caller Log</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Extension: <span className="font-mono font-semibold">{agent.voipExtension||"Unassigned"}</span> · Inbound/Transfer/Trunk: {agent.allowInboundCalls!==false?"Enabled":"Disabled"} · Agent-to-Agent: {agent.allowAgentCalls!==false?"Enabled":"Disabled"}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={loadCalls} disabled={loadingCalls}>{loadingCalls?"Loading…":"Refresh"}</Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2 rounded-xl border bg-muted/30 p-3 sm:grid-cols-[180px_1fr_auto]">
              <Input value={targetExt} onChange={e=>setTargetExt(e.target.value)} placeholder="Target Ext / Agent (e.g. 8003 or noc)" className="h-9 text-xs"/>
              <Input value={callTopic} onChange={e=>setCallTopic(e.target.value)} placeholder="Work topic for agent-to-agent call…" className="h-9 text-xs"/>
              <Button size="sm" className="h-9 gap-1.5" onClick={triggerPeerCall} disabled={callingPeer}><PhoneCall className="size-3.5"/>{callingPeer?"Calling…":"Call Virtual Agent"}</Button>
            </div>
            {lastPeerCall&&(
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs space-y-1">
                <div className="font-semibold text-emerald-700 dark:text-emerald-300">Call Completed → {lastPeerCall.targetAgent?.name} (Ext {lastPeerCall.targetAgent?.voipExtension||"N/A"})</div>
                <pre className="whitespace-pre-wrap font-sans text-muted-foreground">{lastPeerCall.transcript}</pre>
              </div>
            )}
            {calls.length===0?(
              <p className="text-xs text-muted-foreground py-2">No incoming, transferred, trunk, or inter-agent calls recorded for this agent yet.</p>
            ):(
              <div className="divide-y rounded-xl border">
                {calls.map((c:any)=>(
                  <div key={c.id} className="p-3 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="font-mono text-[10px]">{c.callerType} · {c.direction}</Badge>
                        <span className="font-semibold">{c.callerName||c.callerNumber}</span>
                        <span className="font-mono text-muted-foreground">({c.callerNumber})</span>
                      </div>
                      <span className="text-[11px] text-muted-foreground">{c.createdAt?new Date(c.createdAt).toLocaleString():""} · {c.durationSec||0}s</span>
                    </div>
                    {c.topic&&<div className="text-muted-foreground">Topic: {c.topic}</div>}
                    {c.transcript&&<pre className="whitespace-pre-wrap rounded bg-muted/40 p-2 font-sans text-[11px]">{c.transcript}</pre>}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      <Card><CardHeader><CardTitle>Agent functions</CardTitle></CardHeader><CardContent className="space-y-2">{(agent.tools||[]).length?(agent.tools||[]).map((x:any)=><div key={x.id} className="rounded-xl border p-3"><div className="flex items-center gap-2"><p className="text-sm font-semibold">{x.toolName}</p><Button className="ml-auto h-7 text-[11px]" size="sm" variant={x.enabled?"secondary":"outline"} onClick={async()=>{await AiAgentsAPI.updateTools(agent.id,[{toolKey:x.toolKey,enabled:!x.enabled,custom:String(x.toolKey).startsWith("custom_"),toolName:x.toolName,description:x.description,riskLevel:x.riskLevel,requiresApproval:x.requiresApproval}]);await reload()}}>{x.enabled?"Enabled":"Disabled"}</Button></div><p className="mt-1 text-xs text-muted-foreground">{x.description||x.toolKey}</p>{x.requiresApproval&&<p className="mt-2 text-xs text-amber-600">Approval required · {x.riskLevel} risk</p>}</div>):<p className="text-sm text-muted-foreground">No functions assigned.</p>}</CardContent></Card>
    </div>
  </div></DashboardLayout>
}

function RealDashboard({agents,analytics}:{agents:Agent[];analytics:any}){
  const metrics=[["Total agents",analytics?.total??agents.length,Bot],["Active agents",analytics?.active??agents.filter(a=>a.status==="ACTIVE").length,CheckCircle2],["Conversations",analytics?.conversations??0,MessagesSquare],["Pending approvals",analytics?.approvals??0,ShieldCheck],["Total tokens",analytics?.totalTokens??0,Clock3],["Estimated cost","$"+Number(analytics?.estimatedCost||0).toFixed(4),Coins]]
  return <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">{metrics.map(([label,value,Icon]:any)=><Card key={label}><CardContent className="p-4"><Icon className="size-4 text-primary"/><p className="mt-4 text-2xl font-semibold">{value}</p><p className="text-xs text-muted-foreground">{label}</p></CardContent></Card>)}</div><Card><CardHeader><CardTitle>AI workforce</CardTitle></CardHeader><CardContent className="divide-y">{agents.map(a=><Link href={"/ai-agents/"+a.id} key={a.id} className="flex items-center gap-3 py-3"><AgentAvatar icon={a.avatar} active={a.status==="ACTIVE"}/><div className="flex-1"><p className="text-sm font-semibold">{a.name}</p><p className="text-xs text-muted-foreground">{a.department} · {enabledTools(a).length} tools · {a._count?.conversations||0} conversations</p></div><Badge variant="outline">{a.status}</Badge></Link>)}</CardContent></Card></>
}

const taskSteps=["Detect","Analyze","Correlate","Recommend","Approve","Execute","Verify","Report"]
function progressFor(task:any){
  const stage=String(task.output?.stage||task.logs?.at?.(-1)?.metadata?.stage||"").toUpperCase()
  const stageProgress:any={DETECT:1,ANALYZE:2,CORRELATE:3,RECOMMEND:4,APPROVE:5,EXECUTE:6,VERIFY:7,REPORT:8}
  if(stageProgress[stage])return stageProgress[stage]
  if(task.status==="COMPLETED")return 8
  if(task.status==="FAILED"||task.status==="CANCELLED")return 7
  if(task.status==="BLOCKED")return task.approval?.status==="APPROVED"?5:4
  if(task.status==="WAITING_APPROVAL")return 4
  if(task.status==="IN_PROGRESS")return 6
  return 2
}
function statusBadgeClass(status:string){
  const s=String(status||"").toUpperCase()
  if(s==="COMPLETED"||s==="VERIFIED")return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
  if(s==="IN_PROGRESS")return "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
  if(s==="PENDING"||s==="WAITING_APPROVAL")return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
  if(s==="WARNING"||s==="PARTIAL")return "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300"
  if(s==="FAILED"||s==="BLOCKED"||s==="CANCELLED")return "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
  return ""
}

type QueueDraft={agentId:string;title:string;description:string;priority:string;createTicket:boolean}
const emptyQueueDraft=():QueueDraft=>({agentId:"auto",title:"",description:"",priority:"HIGH",createTicket:false})

function TaskList({tasks,agents,reload}:{tasks:any[];agents:Agent[];reload:()=>void}){
  const [expanded,setExpanded]=useState<number|null>(tasks[0]?.id??null)
  const [statusFilter,setStatusFilter]=useState<string>("ALL")
  const [agentFilter,setAgentFilter]=useState<string>("ALL")
  const [queueOpen,setQueueOpen]=useState(false)
  const [drafts,setDrafts]=useState<QueueDraft[]>([emptyQueueDraft()])
  const [autoApprove,setAutoApprove]=useState(true)
  const [submitting,setSubmitting]=useState(false)
  const [busyTaskId,setBusyTaskId]=useState<number|null>(null)

  const activeAgents=useMemo(()=>agents.filter(a=>a.status==="ACTIVE"&&a.slug!=="manager"),[agents])
  const counts=useMemo(()=>{
    const c={total:tasks.length,pending:0,running:0,waiting:0,completed:0,failed:0}
    for(const t of tasks){
      if(t.status==="PENDING")c.pending++
      else if(t.status==="IN_PROGRESS")c.running++
      else if(t.status==="WAITING_APPROVAL")c.waiting++
      else if(t.status==="COMPLETED")c.completed++
      else if(t.status==="FAILED"||t.status==="BLOCKED")c.failed++
    }
    return c
  },[tasks])

  const visibleTasks=useMemo(()=>tasks.filter(t=>{
    if(statusFilter!=="ALL"&&t.status!==statusFilter)return false
    if(agentFilter!=="ALL"&&String(t.agentId)!==agentFilter)return false
    return true
  }),[tasks,statusFilter,agentFilter])

  const addPreset=(preset:QueueDraft)=>{
    setDrafts(current=>{
      const hasOnlyEmpty=current.length===1&&!current[0].title.trim()&&!current[0].description.trim()
      return hasOnlyEmpty?[preset]:[...current,preset]
    })
  }

  const findAgentId=(slug:string)=>String(activeAgents.find(a=>a.slug===slug)?.id||"auto")

  const submitQueue=async()=>{
    const valid=drafts.filter(d=>d.title.trim()||d.description.trim())
    if(!valid.length)return toast.error("Add at least one task with a title or instruction")
    setSubmitting(true)
    try{
      const payload=valid.map(d=>({
        agentId:d.agentId==="auto"?undefined:Number(d.agentId),
        title:(d.title.trim()||d.description.trim()).slice(0,180),
        description:d.description.trim()||d.title.trim(),
        priority:d.priority||"HIGH",
        createTicket:d.createTicket
      }))
      const res=await AiAgentsAPI.createBatchTasks(payload,{autoApprove})
      toast.success(res.message||`Queued ${payload.length} task(s) for AI execution`)
      setQueueOpen(false)
      setDrafts([emptyQueueDraft()])
      await reload()
      if(res.data?.tasks?.[0]?.id)setExpanded(res.data.tasks[0].id)
    }catch(error:any){
      toast.error(error.message||"Unable to queue tasks")
    }finally{
      setSubmitting(false)
    }
  }

  const approveAndRun=async(task:any)=>{
    if(!task.approval?.id)return
    setBusyTaskId(task.id)
    try{
      await AiAgentApprovalsAPI.decide(task.approval.id,"approve","Approved from AI Agent Tasks queue")
      toast.success(`Task #${task.id} approved and queued for immediate execution`)
      await reload()
    }catch(error:any){
      toast.error(error.message||"Failed to approve task")
    }finally{
      setBusyTaskId(null)
    }
  }

  const rejectTask=async(task:any)=>{
    if(!task.approval?.id)return
    setBusyTaskId(task.id)
    try{
      await AiAgentApprovalsAPI.decide(task.approval.id,"reject","Rejected from AI Agent Tasks queue")
      toast.success(`Task #${task.id} rejected`)
      await reload()
    }catch(error:any){
      toast.error(error.message||"Failed to reject task")
    }finally{
      setBusyTaskId(null)
    }
  }

  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
      {[
        ["Total Tasks",counts.total,"ALL"],
        ["Queued",counts.pending,"PENDING"],
        ["Running",counts.running,"IN_PROGRESS"],
        ["Waiting Approval",counts.waiting,"WAITING_APPROVAL"],
        ["Completed",counts.completed,"COMPLETED"],
        ["Failed / Blocked",counts.failed,"FAILED"]
      ].map(([label,val,code]:any)=><button key={label} type="button" onClick={()=>setStatusFilter(statusFilter===code?"ALL":code)} className={"rounded-xl border bg-card p-3.5 text-left transition hover:border-primary/40 "+(statusFilter===code?"border-primary ring-1 ring-primary/30":"")}>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold">{val}</p>
      </button>)}
    </div>

    <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={agentFilter} onValueChange={setAgentFilter}>
          <SelectTrigger className="h-9 w-[220px]"><SelectValue placeholder="All AI Agents"/></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All AI Agents</SelectItem>
            {agents.map(a=><SelectItem key={a.id} value={String(a.id)}>{a.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {statusFilter!=="ALL"&&<Button size="sm" variant="ghost" onClick={()=>setStatusFilter("ALL")}>Clear filter ({statusFilter.replace(/_/g," ")})</Button>}
      </div>
      <div className="ml-auto flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={()=>reload()}><Activity className="size-3.5"/>Refresh queue</Button>
        <Button size="sm" onClick={()=>setQueueOpen(true)}><Layers className="size-3.5"/>Queue / Assign Tasks</Button>
      </div>
    </div>

    {!visibleTasks.length?<Card><CardContent className="flex min-h-48 flex-col items-center justify-center gap-3 text-center text-sm text-muted-foreground">
      <p>No agent tasks match this filter yet.</p>
      <Button size="sm" onClick={()=>setQueueOpen(true)}><Plus className="size-3.5"/>Queue your first AI task</Button>
    </CardContent></Card>:<div className="space-y-4">{visibleTasks.map(task=>{
      const progress=progressFor(task)
      const missingStoredSecret=/shared secret was not available|secure ai task storage/i.test(String(task.error||task.output?.summary||""))
      const steps:any[]=Array.isArray(task.output?.steps)?task.output.steps:[]
      const rawOutput=typeof task.output?.rawOutput==="string"?task.output.rawOutput:""
      const roleLabel=task.output?.role||task.agent?.role||"AI Specialist"
      const queuePos=task.input?.queuePosition&&task.input?.queueTotal?`Queue #${task.input.queuePosition}/${task.input.queueTotal}`:null
      return <Card key={task.id} className="overflow-hidden"><CardContent className="p-5">
        <div className="flex flex-wrap items-start gap-3">
          <AgentAvatar icon={task.agent?.avatar} active={task.status==="IN_PROGRESS"} className="size-10"/>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">#{task.id}</span>
              <h3 className="font-semibold">{task.title}</h3>
              <Badge variant="outline" className={statusBadgeClass(task.status)}>{task.status.replace(/_/g," ")}</Badge>
              <Badge variant="secondary">{task.priority}</Badge>
              {queuePos&&<Badge variant="outline" className="border-primary/30 bg-primary/5 text-primary"><Layers className="mr-1 size-3"/>{queuePos}</Badge>}
              {task.output?.verified===true&&<Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="mr-1 size-3"/>Verified</Badge>}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{task.agent?.name||"Assigned AI agent"} · {roleLabel} · {task.taskType.replace(/_/g," ")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {task.status==="WAITING_APPROVAL"&&task.approval?.id&&<>
              <Button size="sm" disabled={busyTaskId===task.id} onClick={()=>approveAndRun(task)}><Play className="size-3.5"/>Approve & Run</Button>
              <Button size="sm" variant="outline" disabled={busyTaskId===task.id} onClick={()=>rejectTask(task)}>Reject</Button>
            </>}
            <Button variant="outline" size="sm" onClick={()=>setExpanded(expanded===task.id?null:task.id)}>{expanded===task.id?"Hide output":"View output"}</Button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2 lg:grid-cols-8">{taskSteps.map((step,index)=><div key={step} className={"rounded-lg border px-2 py-1.5 text-center text-[10px] font-medium "+(index<progress?"border-primary/25 bg-primary/10 text-primary":"bg-muted/35 text-muted-foreground")}><span className="mx-auto mb-1 flex size-4 items-center justify-center rounded-full border">{index<progress?<CheckCircle2 className="size-3"/>:index+1}</span>{step}</div>)}</div>

        {expanded!==task.id&&(task.output?.summary||task.error)&&<div className="mt-3 rounded-lg border bg-muted/30 px-3.5 py-2.5 text-xs text-muted-foreground line-clamp-2">
          <span className="font-semibold text-foreground">{roleLabel} Response: </span>{task.error||task.output?.summary}
        </div>}

        {expanded===task.id&&<div className="mt-4 space-y-4 rounded-xl border bg-muted/20 p-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Requested task</p>
                <p className="mt-1.5 whitespace-pre-wrap text-sm">{task.description||"No description provided."}</p>
              </div>
              <dl className="grid grid-cols-2 gap-2 rounded-lg border bg-card p-3 text-xs">
                <div><dt className="text-muted-foreground">Created</dt><dd className="font-medium">{new Date(task.createdAt).toLocaleString()}</dd></div>
                <div><dt className="text-muted-foreground">Started</dt><dd className="font-medium">{task.startedAt?new Date(task.startedAt).toLocaleString():task.status==="WAITING_APPROVAL"?"Waiting for approval":"Queued — worker runs every 5s"}</dd></div>
                <div><dt className="text-muted-foreground">Approval</dt><dd className="font-medium">{task.approval?.status||"Auto-approved"}</dd></div>
                <div><dt className="text-muted-foreground">Executor</dt><dd className="font-medium">{task.action?.actionType||task.output?.provider||"Agent runtime"}</dd></div>
              </dl>
              {task.logs?.length>0&&<div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Process log</p>
                <div className="mt-2 max-h-56 space-y-2 overflow-y-auto pr-1">{task.logs.map((log:any)=><div key={log.id} className="flex gap-2 rounded-lg border bg-card p-2.5 text-xs"><span className="mt-1 size-2 shrink-0 rounded-full bg-primary"/><div className="min-w-0 flex-1"><p className="font-medium">{String(log.metadata?.stage||log.eventType).replace(/^TASK_STAGE_/,"").replace(/_/g," ")}</p><p className="mt-0.5 text-muted-foreground">{log.description}</p><p className="mt-1 text-[10px] text-muted-foreground">{new Date(log.createdAt).toLocaleString()}</p></div></div>)}</div>
              </div>}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{roleLabel} Report & Outcome</p>
                {task.output?.artifacts?.ticketNumber&&<Badge variant="secondary">Ticket {task.output.artifacts.ticketNumber}</Badge>}
                {task.output?.artifacts?.deviceId&&<Badge variant="secondary">Device #{task.output.artifacts.deviceId}</Badge>}
                {task.output?.artifacts?.campaignId&&<Badge variant="secondary">Campaign #{task.output.artifacts.campaignId}</Badge>}
              </div>
              <div className="rounded-lg border bg-card p-3.5 text-sm leading-6 whitespace-pre-wrap">
                {task.error||task.output?.summary||(task.status==="PENDING"?"Queued for execution — the background AI task worker will pick this up within 5 seconds.":task.status==="WAITING_APPROVAL"?"Waiting for staff approval. Click 'Approve & Run' to execute immediately.":"The assigned specialist is currently executing this task...")}
              </div>
              {task.status==="BLOCKED"&&<p className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300"><AlertCircle className="mr-1.5 inline size-3.5"/>{missingStoredSecret?"This task cannot be retried because the original secret was never stored. Start a new request and provide the credential again; it will now be encrypted.":"The task stopped safely. Review the reason above, then choose Retry / start."}</p>}
              <div className="flex flex-wrap gap-2">
                {missingStoredSecret&&<Button asChild size="sm"><Link href="/ai-agents/chat">Start a new request</Link></Button>}
                {!missingStoredSecret&&["BLOCKED","FAILED","PENDING"].includes(task.status)&&<Button size="sm" variant="outline" onClick={async()=>{try{await AiAgentsAPI.updateTask(task.id,{status:"IN_PROGRESS"});toast.success(`Task #${task.id} queued to run now.`);reload()}catch(error:any){toast.error(error.message||"Unable to restart task.")}}}><Play className="size-3.5"/>{task.status==="PENDING"?"Run now":"Retry / start"}</Button>}
              </div>
            </div>
          </div>

          {steps.length>0&&<div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Execution Steps & Exact Responses ({steps.length})</p>
            <div className="grid gap-2.5 md:grid-cols-2">
              {steps.map((s:any,idx:number)=><div key={idx} className="rounded-lg border bg-card p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-foreground">{s.step||idx+1}. {s.title||s.action||"Step"}</p>
                  <Badge variant="outline" className={"text-[10px] "+statusBadgeClass(s.status)}>{String(s.status||"DONE")}</Badge>
                </div>
                {s.command&&<p className="mt-1.5 rounded bg-muted px-2 py-1 font-mono text-[11px] text-foreground break-all">$ {s.command}</p>}
                {s.response&&<p className="mt-1.5 whitespace-pre-wrap text-muted-foreground">{s.response}</p>}
              </div>)}
            </div>
          </div>}

          {rawOutput&&<div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><Terminal className="size-3.5"/>Raw Task Output / Command Transcript</p>
            <pre className="max-h-72 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3.5 font-mono text-[11px] leading-5 text-slate-100 whitespace-pre-wrap">{rawOutput}</pre>
          </div>}
        </div>}
      </CardContent></Card>
    })}</div>}

    <Dialog open={queueOpen} onOpenChange={setQueueOpen}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Queue Multi-Agent Tasks</DialogTitle>
          <DialogDescription>Assign one or multiple tasks across different AI agents (NOC, Marketing, Support, Sales, Billing, Inventory). Each agent executes according to its role and logs full step-by-step command responses.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">Quick presets:</span>
            <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={()=>addPreset({agentId:findAgentId("noc"),title:"Add MikroTik 10.10.100.6 and verify connectivity",description:"Add new mikrotik device 10.10.100.6 username admin password @@kisan@@ and verify RouterOS API / SSH connectivity.",priority:"HIGH",createTicket:false})}>+ NOC: Add MikroTik</Button>
            <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={()=>addPreset({agentId:findAgentId("noc"),title:"Create VLAN 528 and check BNG to MikroTik connectivity",description:"Create VLAN 528 on mikrotik 10.10.100.6 and check connectivity with Nokia BNG 10.1.6.2 (ping & ARP).",priority:"HIGH",createTicket:false})}>+ NOC: VLAN & BNG Check</Button>
            <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={()=>addPreset({agentId:findAgentId("marketing"),title:"Launch renewal & upgrade SMS campaign",description:"Create a targeted marketing campaign for expiring and inactive fiber customers with 200 Mbps monsoon upgrade offer.",priority:"MEDIUM",createTicket:false})}>+ Marketing Campaign</Button>
            <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={()=>addPreset({agentId:findAgentId("support"),title:"Open customer connectivity support ticket",description:"Create a high-priority support ticket for fiber LOS / slow speed investigation and assign for NOC follow-up.",priority:"HIGH",createTicket:true})}>+ Support Ticket</Button>
          </div>

          <div className="space-y-3">
            {drafts.map((draft,idx)=><div key={idx} className="space-y-3 rounded-xl border bg-muted/25 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-primary">Queue Item #{idx+1}</span>
                {drafts.length>1&&<Button type="button" size="icon" variant="ghost" className="size-7 text-muted-foreground hover:text-destructive" onClick={()=>setDrafts(rows=>rows.filter((_,i)=>i!==idx))}><Trash2 className="size-3.5"/></Button>}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs">Assigned AI Agent</Label>
                  <Select value={draft.agentId} onValueChange={val=>setDrafts(rows=>rows.map((r,i)=>i===idx?{...r,agentId:val}:r))}>
                    <SelectTrigger className="h-9"><SelectValue/></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto-route by task role (Manager AI)</SelectItem>
                      {activeAgents.map(a=><SelectItem key={a.id} value={String(a.id)}>{a.name} · {a.department}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Priority</Label>
                  <Select value={draft.priority} onValueChange={val=>setDrafts(rows=>rows.map((r,i)=>i===idx?{...r,priority:val}:r))}>
                    <SelectTrigger className="h-9"><SelectValue/></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="LOW">Low</SelectItem>
                      <SelectItem value="MEDIUM">Medium</SelectItem>
                      <SelectItem value="HIGH">High</SelectItem>
                      <SelectItem value="CRITICAL">Critical</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Task title</Label>
                <Input value={draft.title} onChange={e=>setDrafts(rows=>rows.map((r,i)=>i===idx?{...r,title:e.target.value}:r))} placeholder="e.g., Add MikroTik 10.10.100.6 and verify live connectivity"/>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Detailed instructions (IP, VLAN ID, credentials, campaign brief, etc.)</Label>
                <Textarea className="min-h-20" value={draft.description} onChange={e=>setDrafts(rows=>rows.map((r,i)=>i===idx?{...r,description:e.target.value}:r))} placeholder="e.g., Add new mikrotik 10.10.100.6 username admin password @@kisan@@ and verify connectivity..."/>
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={draft.createTicket} onChange={e=>setDrafts(rows=>rows.map((r,i)=>i===idx?{...r,createTicket:e.target.checked}:r))}/>
                Also create a linked Support Ticket for this task
              </label>
            </div>)}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="button" variant="outline" size="sm" onClick={()=>setDrafts(rows=>[...rows,emptyQueueDraft()])}><Plus className="size-3.5"/>Add another task to queue</Button>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input type="checkbox" checked={autoApprove} onChange={e=>setAutoApprove(e.target.checked)}/>
              Auto-approve & execute queued tasks immediately
            </label>
          </div>
          <p className="rounded-lg bg-muted p-2.5 text-[11px] text-muted-foreground"><ShieldCheck className="mr-1 inline size-3.5 text-primary"/>Device credentials supplied in tasks are encrypted into secure vault storage before execution and stripped from plain-text logs.</p>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={()=>setQueueOpen(false)}>Cancel</Button>
          <Button type="button" loading={submitting} onClick={submitQueue}><Play className="size-3.5"/>Queue & Run ({drafts.filter(d=>d.title.trim()||d.description.trim()).length}) Task(s)</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
}

function AgentAnalytics({analytics,agents}:{analytics:any;agents:Agent[]}){
  const taskGroups=Array.isArray(analytics?.tasks)?analytics.tasks:[]
  const taskCount=(row:any)=>Number(typeof row?._count==="number"?row._count:row?._count?._all||0)
  const totalTasks=taskGroups.reduce((sum:number,row:any)=>sum+taskCount(row),0)
  const metrics=[
    ["Total agents",analytics?.total??agents.length,Bot],
    ["Active agents",analytics?.active??0,CheckCircle2],
    ["Conversations",analytics?.conversations??0,MessagesSquare],
    ["Pending approvals",analytics?.approvals??0,ShieldCheck],
    ["Total tokens",Number(analytics?.totalTokens||0).toLocaleString(),Clock3],
    ["Average response",`${Number(analytics?.averageResponseMs||0).toLocaleString()} ms`,Activity],
  ]
  return <div className="space-y-6"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{metrics.map(([label,value,Icon]:any)=><Card key={label}><CardContent className="p-5"><Icon className="size-4 text-primary"/><p className="mt-4 text-2xl font-semibold">{value}</p><p className="text-xs text-muted-foreground">{label}</p></CardContent></Card>)}</div><div className="grid gap-6 lg:grid-cols-2"><Card><CardHeader><CardTitle>Task status</CardTitle></CardHeader><CardContent className="space-y-4">{taskGroups.length?taskGroups.map((row:any)=>{const count=taskCount(row);const width=totalTasks?Math.max(4,Math.round(count/totalTasks*100)):0;return <div key={row.status}><div className="mb-1.5 flex justify-between text-sm"><span>{String(row.status).replace(/_/g," ")}</span><span className="font-semibold">{count}</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{width:`${width}%`}}/></div></div>}):<p className="text-sm text-muted-foreground">No agent tasks have been recorded yet.</p>}</CardContent></Card><Card><CardHeader><CardTitle>Usage and cost</CardTitle></CardHeader><CardContent className="space-y-4"><div className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">Estimated model cost</p><p className="mt-2 text-2xl font-semibold">${Number(analytics?.estimatedCost||0).toFixed(4)}</p></div><div className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">Paused agents</p><p className="mt-2 text-2xl font-semibold">{analytics?.paused??0}</p></div><Button asChild variant="outline"><Link href="/ai-agents/usage">View detailed usage</Link></Button></CardContent></Card></div></div>
}

function AgentSettings({agents}:{agents:Agent[]}){
  const enabled=agents.flatMap(a=>a.tools||[]).filter((tool:any)=>tool.enabled)
  const approvalTools=enabled.filter((tool:any)=>tool.requiresApproval)
  return <div className="space-y-6"><div className="grid gap-4 md:grid-cols-3"><Card><CardContent className="p-5"><Settings2 className="size-4 text-primary"/><p className="mt-4 text-2xl font-semibold">{agents.filter(a=>a.status==="ACTIVE").length}/{agents.length}</p><p className="text-xs text-muted-foreground">Active agents</p></CardContent></Card><Card><CardContent className="p-5"><Activity className="size-4 text-primary"/><p className="mt-4 text-2xl font-semibold">{enabled.length}</p><p className="text-xs text-muted-foreground">Enabled functions</p></CardContent></Card><Card><CardContent className="p-5"><ShieldCheck className="size-4 text-primary"/><p className="mt-4 text-2xl font-semibold">{approvalTools.length}</p><p className="text-xs text-muted-foreground">Approval-gated functions</p></CardContent></Card></div><Card><CardHeader><CardTitle>Agent runtime settings</CardTitle></CardHeader><CardContent className="divide-y">{agents.map(agent=><div key={agent.id} className="flex flex-wrap items-center gap-3 py-4"><AgentAvatar icon={agent.avatar} active={agent.status==="ACTIVE"}/><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{agent.name}</p><p className="text-xs text-muted-foreground">Provider: {agent.modelProvider||"Tenant default"} · Model: {agent.modelName||"Default"} · Max tokens: {agent.maxTokens||4096}</p></div><Badge variant="outline">{agent.status}</Badge><Button asChild size="sm" variant="outline"><Link href={`/ai-agents/${agent.id}/edit`}>Configure</Link></Button></div>)}</CardContent></Card><Card><CardHeader><CardTitle>Safety and access</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-3"><Button asChild variant="outline"><Link href="/ai-agents/tools">Manage functions</Link></Button><Button asChild variant="outline"><Link href="/ai-agents/permissions">Review permissions</Link></Button><Button asChild variant="outline"><Link href="/ai-agents/approvals">Open approvals</Link></Button></CardContent></Card></div>
}

function RealOperational({view,data,agents,reload}:{view:string;data:any;agents:Agent[];reload:()=>void}){
  if(view==="analytics")return <AgentAnalytics analytics={data||{}} agents={agents}/>
  if(view==="settings")return <AgentSettings agents={agents}/>
  if(view==="tasks")return <TaskList tasks={Array.isArray(data)?data:[]} agents={agents} reload={reload}/>
  if(view==="tools"||view==="permissions"){const rows=agents.flatMap(a=>(view==="tools"?a.tools:a.permissions||[]).map((x:any)=>({agent:a,...x})));return <Table><TableHeader><TableRow><TableHead>Agent</TableHead><TableHead>{view==="tools"?"Tool":"Module"}</TableHead><TableHead>Access</TableHead><TableHead>Approval</TableHead></TableRow></TableHeader><TableBody>{rows.map((x:any)=><TableRow key={x.agent.id+"-"+x.id}><TableCell>{x.agent.name}</TableCell><TableCell>{x.toolName||x.module}</TableCell><TableCell><Badge variant="secondary">{view==="tools"?(x.enabled?"Enabled":"Disabled"):[x.canRead&&"Read",x.canCreate&&"Create",x.canUpdate&&"Update",x.canExecute&&"Execute"].filter(Boolean).join(" · ")||"None"}</Badge></TableCell><TableCell>{x.requiresApproval?"Required":"No"}</TableCell></TableRow>)}</TableBody></Table>}
  if(!data.length)return <Card><CardContent className="flex min-h-48 items-center justify-center text-sm text-muted-foreground">No persisted {view.replace("-"," ")} records.</CardContent></Card>
  if(view==="activity"||view==="audit-logs")return <OrchestrationConsole title="AI Agent Orchestration Output Console" logs={data.map((x:any)=>({...x,action:x.eventType,details:x.metadata,timestamp:x.createdAt}))}/>
  return <Card><CardContent className="divide-y pt-2">{data.map((x:any)=><div key={x.id} className="flex items-center gap-4 py-4"><div className="flex size-9 items-center justify-center rounded-lg bg-secondary text-primary">{view==="approvals"?<ShieldCheck className="size-4"/>:<Activity className="size-4"/>}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{x.title||x.description||x.eventType||"Record #"+x.id}</p><p className="text-xs text-muted-foreground">{x.status||x.modelName||"Recorded"} · {x.createdAt?new Date(x.createdAt).toLocaleString():""}</p></div>{view==="approvals"&&x.status==="PENDING"&&<div className="flex gap-2"><Button size="sm" onClick={async()=>{await AiAgentApprovalsAPI.decide(x.id,"approve");reload()}}>Approve</Button><Button size="sm" variant="outline" onClick={async()=>{await AiAgentApprovalsAPI.decide(x.id,"reject");reload()}}>Reject</Button></div>}</div>)}</CardContent></Card>
}

function AgentForm({agentId,onSaved,onCancel}:{agentId?:string;onSaved:(id:number)=>void;onCancel:()=>void}){
  const empty={name:"",role:"",department:"",description:"",instructions:"",systemPrompt:"",voipExtension:"",voiceName:"Aoede",allowInboundCalls:true,allowAgentCalls:true}
  const [form,setForm]=useState(empty)
  const [saving,setSaving]=useState(false)
  const [loading,setLoading]=useState(Boolean(agentId))
  const [catalog,setCatalog]=useState<any[]>([])
  const [selectedTools,setSelectedTools]=useState<string[]>([])
  const [selectedModules,setSelectedModules]=useState<string[]>([])
  const [customFunctions,setCustomFunctions]=useState<any[]>([])
  const availableModules=["customer","tickets","tasks","nas","radius","olt","splitter","services","inventory","billing","reports","users","settings"]
  useEffect(()=>{
    Promise.all([AiAgentsAPI.toolCatalog(),agentId?AiAgentsAPI.get(agentId):Promise.resolve(null)]).then(([catalogResult,agentResult]:any)=>{
      setCatalog(catalogResult.data||[])
      if(agentResult?.data){const agent=agentResult.data;setForm({name:agent.name||"",role:agent.role||"",department:agent.department||"",description:agent.description||"",instructions:agent.instructions||"",systemPrompt:agent.systemPrompt||"",voipExtension:agent.voipExtension||"",voiceName:agent.voiceName||"Aoede",allowInboundCalls:agent.allowInboundCalls!==false,allowAgentCalls:agent.allowAgentCalls!==false});setSelectedTools((agent.tools||[]).filter((x:any)=>x.enabled&&!String(x.toolKey).startsWith("custom_")).map((x:any)=>x.toolKey));setSelectedModules((agent.permissions||[]).filter((x:any)=>x.canRead||x.canExecute).map((x:any)=>x.module));setCustomFunctions((agent.tools||[]).filter((x:any)=>String(x.toolKey).startsWith("custom_")).map((x:any)=>({name:x.toolName,description:x.description,riskLevel:x.riskLevel,toolKey:x.toolKey})))}
    }).catch((error:any)=>toast.error(error.message||"Unable to load agent configuration")).finally(()=>setLoading(false))
  },[agentId])
  const enhancePrompt=()=>setForm(current=>({...current,systemPrompt:["You are "+(current.name||"a virtual staff member")+", working as "+(current.role||"the assigned specialist")+" in "+(current.department||"operations")+".","Understand requests written in natural language and keep the active ticket context.",current.instructions||"Complete assigned work accurately and report a concise result.","Use only enabled functions and granted modules: "+(selectedModules.join(", ")||"none selected")+".","Never invent records or expose credentials. Require approval before live, destructive, financial, network, or credential-backed changes.","Update the linked task and support ticket as work progresses. Send completion notification only when the ticket explicitly requests it."].join("\n")}))
  const save=async(stay=false)=>{
    if(!form.name.trim()||!form.role.trim()||!form.department.trim())return toast.error("Name, system role, and department are required")
    setSaving(true)
    try{
      const custom=customFunctions.filter(item=>item.name.trim()).map(item=>({custom:true,toolKey:item.toolKey||"custom_"+item.name.toLowerCase().replace(/[^a-z0-9]+/g,"_"),toolName:item.name,description:item.description,purpose:item.description,riskLevel:item.riskLevel||"HIGH",requiresApproval:true,enabled:true}))
      if(agentId){
        await AiAgentsAPI.update(agentId,form as any)
        await Promise.all([AiAgentsAPI.updatePermissions(agentId,selectedModules),AiAgentsAPI.updateTools(agentId,[...catalog.map(item=>({toolKey:item.toolKey,enabled:selectedTools.includes(item.toolKey)})),...custom])])
        toast.success(form.name+" updated")
        onSaved(Number(agentId))
      }else{
        const result=await AiAgentsAPI.create({...form,tools:[...selectedTools,...custom],permissions:selectedModules} as any)
        toast.success(form.name+" created")
        if(stay){setForm(empty);setSelectedTools([]);setSelectedModules([]);setCustomFunctions([])}else onSaved(result.data.id)
      }
    }catch(error:any){toast.error(error.message||"Unable to save agent")}
    finally{setSaving(false)}
  }
  if(loading)return <DashboardLayout><div className="page-container"><Card><CardContent className="flex min-h-64 items-center justify-center text-sm text-muted-foreground">Loading agent configuration…</CardContent></Card></div></DashboardLayout>
  return <DashboardLayout><div className="page-container max-w-5xl space-y-6"><PageHeader title={agentId?"Edit AI Agent":"Create AI Agent"} description="Define the virtual staff role, behavior, permissions, and callable functions in one place." icon={Bot}/>
    <Card><CardHeader><CardTitle>Identity, VoIP extension &amp; system role</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
      {["name","role","department"].map(key=><div key={key} className="space-y-2"><Label htmlFor={"agent-"+key}>{key==="role"?"System role":key[0].toUpperCase()+key.slice(1)}</Label><Input id={"agent-"+key} className="h-10" value={(form as any)[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></div>)}
      <div className="space-y-2"><Label htmlFor="agent-voipExtension">VoIP Extension Number (Callable / Transfer / Trunk)</Label><Input id="agent-voipExtension" className="h-10 font-mono" placeholder="e.g. 8005" value={form.voipExtension} onChange={e=>setForm({...form,voipExtension:e.target.value})}/></div>
      <div className="space-y-2"><Label htmlFor="agent-voiceName">Voice Persona</Label><select id="agent-voiceName" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.voiceName} onChange={e=>setForm({...form,voiceName:e.target.value})}><option value="Aoede">Aoede (Warm &amp; Clear)</option><option value="Puck">Puck (Energetic)</option><option value="Charon">Charon (Deep Technical)</option><option value="Kore">Kore (Calm Support)</option><option value="Fenrir">Fenrir (Executive)</option></select></div>
      <div className="flex flex-wrap items-center gap-6 sm:col-span-2 pt-1">
        <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={form.allowInboundCalls} onChange={e=>setForm({...form,allowInboundCalls:e.target.checked})}/>Accept inbound, transferred &amp; SIP trunk calls on this extension</label>
        <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={form.allowAgentCalls} onChange={e=>setForm({...form,allowAgentCalls:e.target.checked})}/>Allow other Virtual AI Agents to call this agent</label>
      </div>
      <div className="space-y-2 sm:col-span-2"><Label htmlFor="agent-description">Description</Label><Textarea id="agent-description" className="min-h-24" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></div>
      <div className="space-y-2 sm:col-span-2"><Label htmlFor="agent-instructions">Operating instructions</Label><Textarea id="agent-instructions" className="min-h-28" value={form.instructions} onChange={e=>setForm({...form,instructions:e.target.value})}/></div>
      <div className="space-y-2 sm:col-span-2"><span className="flex items-center justify-between"><Label htmlFor="agent-prompt">Enhanced system prompt</Label><Button type="button" size="sm" variant="outline" onClick={enhancePrompt}>Generate prompt</Button></span><Textarea id="agent-prompt" className="min-h-40 font-mono text-xs" value={form.systemPrompt} onChange={e=>setForm({...form,systemPrompt:e.target.value})} placeholder="Define behavior, boundaries, workflow, and response style."/></div>
    </CardContent></Card>
    <div className="grid gap-6 lg:grid-cols-2"><Card><CardHeader><CardTitle>Module permissions</CardTitle></CardHeader><CardContent className="grid grid-cols-2 gap-2">{availableModules.map(module=><label key={module} className="flex items-center gap-2 rounded-xl border p-3 text-sm"><input type="checkbox" checked={selectedModules.includes(module)} onChange={()=>setSelectedModules(current=>current.includes(module)?current.filter(item=>item!==module):[...current,module])}/><span className="capitalize">{module}</span></label>)}</CardContent></Card>
    <Card><CardHeader><CardTitle>Predefined functions</CardTitle></CardHeader><CardContent className="max-h-96 space-y-2 overflow-y-auto">{catalog.map(item=><label key={item.toolKey} className="flex gap-3 rounded-xl border p-3"><input type="checkbox" checked={selectedTools.includes(item.toolKey)} onChange={()=>setSelectedTools(current=>current.includes(item.toolKey)?current.filter(key=>key!==item.toolKey):[...current,item.toolKey])}/><span className="min-w-0"><span className="block text-sm font-semibold">{item.name}</span><span className="block text-xs text-muted-foreground">{item.description}</span>{item.requiresApproval&&<span className="text-[10px] text-amber-600">Approval required · {item.riskLevel}</span>}</span></label>)}</CardContent></Card></div>
    <Card><CardHeader><CardTitle>Custom declarative functions</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-xs text-muted-foreground">Custom functions require approval and an allowlisted backend executor before they can change external systems.</p>{customFunctions.map((item,index)=><div key={index} className="grid gap-3 rounded-xl bg-muted/60 p-3 md:grid-cols-[220px_1fr_120px]"><Input value={item.name} onChange={e=>setCustomFunctions(rows=>rows.map((row,i)=>i===index?{...row,name:e.target.value}:row))} placeholder="Function name"/><Input value={item.description} onChange={e=>setCustomFunctions(rows=>rows.map((row,i)=>i===index?{...row,description:e.target.value}:row))} placeholder="What the function performs"/><select className="h-9 rounded-md border bg-background px-3 text-sm" value={item.riskLevel||"HIGH"} onChange={e=>setCustomFunctions(rows=>rows.map((row,i)=>i===index?{...row,riskLevel:e.target.value}:row))}><option>LOW</option><option>MEDIUM</option><option>HIGH</option></select></div>)}<Button type="button" variant="outline" onClick={()=>setCustomFunctions(rows=>[...rows,{name:"",description:"",riskLevel:"HIGH"}])}><Plus/>Add function</Button></CardContent></Card>
    <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={onCancel}>Cancel</Button>{!agentId&&<Button variant="outline" loading={saving} onClick={()=>save(true)}><Plus/>Create and add another</Button>}<Button loading={saving} onClick={()=>save(false)}><Save/>{agentId?"Save changes":"Create agent"}</Button></div>
  </div></DashboardLayout>
}
