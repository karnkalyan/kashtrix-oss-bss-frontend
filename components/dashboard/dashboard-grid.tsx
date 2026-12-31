"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { LayoutGrid, Settings, Plus, RotateCcw, Activity, Users, CreditCard, Server, MessageSquare, Gauge, CalendarDays, Radio, Cable, Clock, Network } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { useAuth } from "@/contexts/AuthContext"
import { usePlatformCustomization } from "@/contexts/PlatformCustomizationContext"
import { useCalendarSystem } from "@/contexts/CalendarSystemContext"
import { DashboardWidget } from "./dashboard-widget"
import { cn } from "@/lib/utils"

// Import all widgets
import { BandwidthMonitor } from "./bandwidth-monitor"
import { ActiveSessions } from "./active-sessions"
import { RevenueChart } from "./revenue-chart"
import { AlertsPanel } from "./alerts-panel"
import { CalendarSystemWidget } from "./calendar-system-widget"
import { QuickActions } from "./quick-actions"
import { RealTimeStats } from "./real-time-stats"
import { UpcomingFollowUps } from "./upcoming-follow-ups"
import { LeadSearchHero } from "./lead-search-hero"
import { SmsCampaign } from "./sms-campaign"
import { StatsCards } from "./stats-cards"
import { ActivityFeed } from "./activity-feed"

type WidgetDefinition = {
  id: string
  title: string
  subtitle?: string
  icon: any
  component: React.ComponentType<any>
  defaultRoles: string[]
  span?: "full" | "wide" | "normal"
}

const WIDGETS_REGISTRY: WidgetDefinition[] = [
  { id: "summary", title: "Subscriber & Billing KPIs", subtitle: "Live operational totals from the OSS/BSS database", icon: Gauge, component: StatsCards, defaultRoles: ["administrator", "admin", "super admin", "global manager"], span: "full" },
  { id: "revenue", title: "Revenue Chart", subtitle: "Billing and collections overview", icon: CreditCard, component: RevenueChart, defaultRoles: ["administrator", "global manager"], span: "wide" },
  { id: "calendar", title: "Calendar System", subtitle: "Nepali BS / Gregorian AD dual calendar", icon: LayoutGrid, component: CalendarSystemWidget, defaultRoles: ["administrator", "global manager", "support", "marketing", "technical", "field staff"] },
  { id: "bandwidth", title: "Bandwidth Monitor", subtitle: "Real-time traffic throughput", icon: Activity, component: BandwidthMonitor, defaultRoles: ["administrator", "global manager", "technical", "network engineer"] },
  { id: "sessions", title: "Active Sessions", subtitle: "Live subscriber connections", icon: Users, component: ActiveSessions, defaultRoles: ["administrator", "global manager", "technical", "support", "network engineer"] },
  { id: "alerts", title: "Network Alerts", subtitle: "Active system and NOC warnings", icon: Server, component: AlertsPanel, defaultRoles: ["administrator", "global manager", "technical", "support", "network engineer"] },
  { id: "stats", title: "System Resources", subtitle: "Core hardware and memory usage", icon: Server, component: RealTimeStats, defaultRoles: ["administrator", "global manager", "technical"] },
  { id: "actions", title: "Quick Actions", subtitle: "Common administrative shortcuts", icon: Settings, component: QuickActions, defaultRoles: ["administrator", "global manager", "technical", "support"] },
  { id: "activity", title: "Operational Activity", subtitle: "Live lead and ticket activity", icon: Activity, component: ActivityFeed, defaultRoles: ["administrator", "global manager"] },
  { id: "followups", title: "CRM Follow-ups", subtitle: "Recent lead tracking updates", icon: Users, component: UpcomingFollowUps, defaultRoles: ["marketing", "sales"], span: "wide" },
  { id: "leads", title: "CRM Search", subtitle: "Sales funnel and lead search", icon: Users, component: LeadSearchHero, defaultRoles: ["marketing", "sales"] },
  { id: "campaigns", title: "Campaign Managers", subtitle: "SMS & WhatsApp operations", icon: MessageSquare, component: SmsCampaign, defaultRoles: ["marketing"], span: "full" },
]

export function DashboardGrid() {
  const { user } = useAuth()
  const { isPageItemPermitted } = usePlatformCustomization()
  const { system: calendarSystem, setViewSystem, formatDate, formatTime } = useCalendarSystem()
  const [liveNow, setLiveNow] = useState<Date>(() => new Date())
  const roleName = user?.role?.name?.toLowerCase() || "administrator"

  useEffect(() => {
    const t = setInterval(() => setLiveNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  
  const [widgets, setWidgets] = useState<WidgetDefinition[]>([])
  const [visibleIds, setVisibleIds] = useState<string[]>([])
  const [draggedId, setDraggedId] = useState<string | null>(null)

  // Load from localStorage or defaults
  useEffect(() => {
    const storageKey = `kashtrix-dashboard-v3:${roleName}`
    const saved = localStorage.getItem(storageKey)
    
    if (saved) {
      try {
        const { order, visible } = JSON.parse(saved)
        const reordered = order
          .map((id: string) => WIDGETS_REGISTRY.find(w => w.id === id))
          .filter(Boolean) as WidgetDefinition[]
        
        // Append any new widgets that might have been added to the registry since last save
        const missing = WIDGETS_REGISTRY.filter(w => !order.includes(w.id))
        
        setWidgets([...reordered, ...missing])
        setVisibleIds(visible)
        return
      } catch (e) {
        console.error("Failed to parse saved dashboard layout:", e)
      }
    }
    
    // Default fallback based on role — treat admin / super admin / platform super admin as executive overview (info-only, no forms)
    const isAdminLike =
      Boolean((user as any)?.isPlatformSuperAdmin) ||
      ["administrator", "admin", "super admin", "superadmin", "isp_admin", "isp admin", "global manager", "global admin"].includes(roleName)
    const matchRole = isAdminLike ? "administrator" : roleName
    const defaults = WIDGETS_REGISTRY.filter(
      (w) => w.defaultRoles.includes(matchRole) || w.defaultRoles.includes(matchRole.replace(/\s+/g, ""))
    )
    const defaultIds = defaults.map(w => w.id)
    
    // Put default widgets at the top
    const sorted = [...defaults, ...WIDGETS_REGISTRY.filter(w => !defaultIds.includes(w.id))]
    setWidgets(sorted)
    setVisibleIds(defaultIds.length > 0 ? defaultIds : ["summary", "revenue", "calendar", "alerts", "actions"])
  }, [roleName, user])

  // Save changes
  const saveLayout = (newWidgets: WidgetDefinition[], newVisible: string[]) => {
    const storageKey = `kashtrix-dashboard-v3:${roleName}`
    localStorage.setItem(storageKey, JSON.stringify({
      order: newWidgets.map(w => w.id),
      visible: newVisible
    }))
  }

  const handleToggleWidget = (id: string) => {
    const nextVisible = visibleIds.includes(id)
      ? visibleIds.filter(item => item !== id)
      : [...visibleIds, id]
    setVisibleIds(nextVisible)
    saveLayout(widgets, nextVisible)
  }

  const handleRemoveWidget = (id: string) => {
    const nextVisible = visibleIds.filter(item => item !== id)
    setVisibleIds(nextVisible)
    saveLayout(widgets, nextVisible)
  }

  const handleReset = () => {
    localStorage.removeItem(`kashtrix-dashboard-v3:${roleName}`)
    // Trigger state refresh
    window.location.reload()
  }

  // HTML5 Drag & Drop handlers
  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedId(id)
    e.dataTransfer.effectAllowed = "move"
  }

  const handleDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault()
    if (draggedId === null || draggedId === id) return

    const draggedIndex = widgets.findIndex(w => w.id === draggedId)
    const targetIndex = widgets.findIndex(w => w.id === id)

    const updated = [...widgets]
    const [removed] = updated.splice(draggedIndex, 1)
    updated.splice(targetIndex, 0, removed)

    setWidgets(updated)
  }

  const handleDragEnd = () => {
    setDraggedId(null)
    saveLayout(widgets, visibleIds)
  }

  const isWidgetPermitted = (widgetId: string) => {
    if (widgetId === "summary") return isPageItemPermitted("dashboard_widgets", "overview_kpis")
    if (widgetId === "revenue") return isPageItemPermitted("dashboard_widgets", "overview_revenue_chart")
    if (widgetId === "bandwidth" || widgetId === "sessions") return isPageItemPermitted("dashboard_widgets", "overview_traffic_chart")
    if (widgetId === "alerts" || widgetId === "activity") return isPageItemPermitted("dashboard_widgets", "overview_alerts")
    return true
  }

  const activeWidgets = widgets.filter(w => visibleIds.includes(w.id) && isWidgetPermitted(w.id))

  return (
    <Sheet>
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-[0_8px_20px_-6px_rgba(124,58,237,0.55)]">
                <LayoutGrid className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Operations Live
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200/70 bg-violet-50/50 px-2.5 py-0.5 text-[11px] font-mono font-medium text-violet-700 dark:border-slate-700 dark:bg-slate-800 dark:text-violet-300">
                    <Clock className="h-3 w-3" />
                    {formatDate(liveNow, { pretty: true })} · {formatTime(liveNow)} ({calendarSystem})
                  </span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground capitalize lg:text-[26px]">
                  Welcome back, {user?.name || roleName}
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Real-time subscribers, revenue analytics, optical PON health, and live RADIUS telemetry.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-lg border bg-background p-1 shadow-2xs" title="Select default calendar system (AD / BS)">
                <div className="flex items-center gap-1.5 px-2 text-xs font-semibold text-muted-foreground">
                  <CalendarDays className="size-3.5 text-primary" />
                  <span className="hidden sm:inline">Calendar:</span>
                </div>
                <div className="inline-flex rounded-md bg-muted p-0.5">
                  {(["AD", "BS"] as const).map(item => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setViewSystem(item)}
                      className={cn(
                        "rounded px-2.5 py-1 text-xs font-bold transition-all",
                        calendarSystem === item
                          ? "bg-background text-primary shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <Button variant="outline" size="sm" onClick={handleReset} className="gap-1.5 h-8 text-xs">
                <RotateCcw className="size-3.5" />
                Reset
              </Button>

              <SheetTrigger asChild>
                <Button size="sm" className="gap-1.5 h-8 text-xs bg-primary text-primary-foreground hover:opacity-95">
                  <Plus className="size-3.5" />
                  Customize Widgets
                </Button>
              </SheetTrigger>
            </div>
          </div>

          {/* Quick Operations Jump Bar */}
          <div className="mt-4 pt-3 border-t border-border/60 flex flex-wrap items-center gap-2">
            {[
              { label: "Customer Directory", href: "/customers/all", icon: Users, color: "text-indigo-600 dark:text-indigo-400 bg-indigo-500/10" },
              { label: "Live Active Sessions", href: "/radius/sessions", icon: Activity, color: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10" },
              { label: "ONU / ONT Inventory", href: "/network/onts", icon: Radio, color: "text-sky-600 dark:text-sky-400 bg-sky-500/10" },
              { label: "Fiber GIS Map", href: "/fiber/map", icon: Cable, color: "text-violet-600 dark:text-violet-400 bg-violet-500/10" },
              { label: "NOC Live Topology", href: "/network/topology", icon: Network, color: "text-amber-600 dark:text-amber-400 bg-amber-500/10" },
              { label: "TR-069 ACS", href: "/tr069", icon: Server, color: "text-rose-600 dark:text-rose-400 bg-rose-500/10" },
            ].map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-muted/25 px-2.5 py-1.5 text-xs font-medium text-foreground transition-all hover:border-primary/40 hover:bg-muted/60"
                >
                  <span className={`inline-flex h-5 w-5 items-center justify-center rounded-md ${item.color}`}>
                    <Icon className="h-3 w-3" />
                  </span>
                  {item.label}
                </Link>
              )
            })}
          </div>
        </div>

        {activeWidgets.length === 0 ? (
          <div className="flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-12 text-center bg-muted/10">
            <LayoutGrid className="size-12 text-muted-foreground/40 mb-4" />
            <h3 className="text-lg font-bold text-foreground">Your dashboard is empty</h3>
            <p className="text-sm text-muted-foreground max-w-sm mt-1 mb-6">
              Customize your layout to add widgets relevant to your day-to-day operations.
            </p>
            <SheetTrigger asChild>
              <Button size="sm" className="bg-primary text-primary-foreground">
                Add First Widget
              </Button>
            </SheetTrigger>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {activeWidgets.map(w => {
              const WidgetComponent = w.component
              return (
                <div
                  key={w.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, w.id)}
                  onDragOver={(e) => handleDragOver(e, w.id)}
                  onDragEnd={handleDragEnd}
                  className={cn(
                    "min-w-0 transition-opacity duration-150",
                    w.span === "full" && "md:col-span-2 xl:col-span-3",
                    w.span === "wide" && "md:col-span-2 xl:col-span-2",
                    draggedId === w.id ? "opacity-30" : "opacity-100"
                  )}
                >
                  <DashboardWidget
                    title={w.title}
                    subtitle={w.subtitle}
                    icon={w.icon}
                    onRemove={() => handleRemoveWidget(w.id)}
                    dragHandleProps={{}}
                  >
                    <WidgetComponent />
                  </DashboardWidget>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <SheetContent className="w-[360px] sm:w-[440px] overflow-y-auto">
        <SheetHeader className="border-b pb-4 mb-4">
          <SheetTitle className="flex items-center gap-2">
            <LayoutGrid className="size-5 text-primary" />
            Customize Dashboard
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Toggle the switches below to add or remove widgets from your active dashboard view.
          </p>

          <div className="divide-y">
            {widgets.map(w => {
              const isVisible = visibleIds.includes(w.id)
              const Icon = w.icon
              return (
                <div key={w.id} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3 min-w-0 pr-4">
                    <div className="bg-muted p-2 rounded-md shrink-0">
                      <Icon className="size-4 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold truncate text-foreground">{w.title}</h4>
                      {w.subtitle && <p className="text-[11px] text-muted-foreground truncate">{w.subtitle}</p>}
                    </div>
                  </div>
                  <Switch
                    checked={isVisible}
                    onCheckedChange={() => handleToggleWidget(w.id)}
                  />
                </div>
              )
            })}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
