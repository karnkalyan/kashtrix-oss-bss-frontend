"use client"

import React, { useState } from "react"
import {
  Check,
  Columns,
  Eye,
  ExternalLink,
  Layout,
  Loader2,
  Maximize2,
  Palette,
  PanelLeft,
  PanelTop,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Type,
} from "lucide-react"
import toast from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { CardContainer } from "@/components/ui/card-container"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useThemeTemplate } from "@/contexts/ThemeTemplateContext"
import {
  DEFAULT_UI_LAYOUT_CONFIG,
  DEFAULT_UI_THEME_TEMPLATE_ID,
  UI_THEME_TEMPLATES,
  type UiCardStyleOverride,
  type UiContentWidth,
  type UiDensity,
  type UiFontSize,
  type UiLayoutMode,
  type UiRadiusScale,
  type UiSidebarToneOverride,
  type UiThemeTemplateConfig,
  type UiThemeTemplateId,
} from "@/lib/ui-theme-templates"

const FONT_OPTIONS = [
  { value: "template", label: "Template Default" },
  { value: "Inter", label: "Inter" },
  { value: "Poppins", label: "Poppins" },
  { value: "Public Sans", label: "Public Sans" },
  { value: "Roboto", label: "Roboto" },
  { value: "Plus Jakarta Sans", label: "Plus Jakarta Sans" },
  { value: "DM Sans", label: "DM Sans" },
  { value: "Lexend Deca", label: "Lexend Deca" },
]

function TemplateWireframePreview({ tpl }: { tpl: UiThemeTemplateConfig }) {
  const { sidebar, navbar, canvas, card, primary, accent } = tpl.preview
  const isDarkSidebar = tpl.sidebarTone !== "light"

  return (
    <div
      className="relative h-32 w-full overflow-hidden rounded-lg border border-border/70 select-none"
      style={{ backgroundColor: canvas }}
    >
      <div className="flex h-full w-full">
        {/* Mini Sidebar */}
        <div
          className="w-[26%] h-full p-2 flex flex-col gap-1.5 border-r"
          style={{
            backgroundColor: sidebar,
            borderColor: isDarkSidebar ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)",
          }}
        >
          <div
            className="h-2.5 w-10 rounded-sm"
            style={{ backgroundColor: isDarkSidebar ? "#ffffff" : primary, opacity: 0.9 }}
          />
          <div className="mt-1 space-y-1">
            <div
              className="h-2.5 w-full"
              style={{
                borderRadius: tpl.id === "materialize" ? "0 99px 99px 0" : "3px",
                borderLeft: tpl.id === "oneui" ? `3px solid ${primary}` : undefined,
                backgroundColor:
                  tpl.id === "vuexy" || tpl.id === "materialize"
                    ? primary
                    : isDarkSidebar
                      ? "rgba(255,255,255,0.18)"
                      : "rgba(0,0,0,0.08)",
              }}
            />
            <div
              className="h-2 w-4/5 rounded-sm"
              style={{ backgroundColor: isDarkSidebar ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)" }}
            />
            <div
              className="h-2 w-3/4 rounded-sm"
              style={{ backgroundColor: isDarkSidebar ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)" }}
            />
            <div
              className="h-2 w-4/5 rounded-sm"
              style={{ backgroundColor: isDarkSidebar ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)" }}
            />
          </div>
        </div>

        {/* Mini Main Area */}
        <div className="flex-1 flex flex-col">
          <div
            className={`h-6 px-2.5 flex items-center justify-between border-b ${
              tpl.navbarStyle === "floating" ? "mx-2 mt-1.5 rounded border" : ""
            }`}
            style={{
              backgroundColor: navbar,
              borderColor: "rgba(0,0,0,0.06)",
            }}
          >
            <div className="h-2 w-16 rounded-full bg-slate-300/70" />
            <div className="flex items-center gap-1">
              <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: accent }} />
              <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: primary }} />
            </div>
          </div>

          <div className="flex-1 p-2.5 space-y-2">
            <div className="grid grid-cols-3 gap-1.5">
              {tpl.chartColors.slice(0, 3).map((col, idx) => (
                <div
                  key={idx}
                  className="h-8 rounded p-1.5 border"
                  style={{
                    backgroundColor: card,
                    borderColor: "rgba(0,0,0,0.08)",
                    borderTop: tpl.id === "velzon" ? `2px solid ${primary}` : undefined,
                  }}
                >
                  <div className="h-1.5 w-7 rounded bg-slate-300/70" />
                  <div className="h-2 w-10 rounded mt-1" style={{ backgroundColor: col, opacity: 0.85 }} />
                </div>
              ))}
            </div>
            <div
              className="h-9 rounded p-1.5 border flex items-center justify-between gap-2"
              style={{
                backgroundColor: card,
                borderColor: "rgba(0,0,0,0.08)",
              }}
            >
              <div className="space-y-1 flex-1">
                <div className="h-1.5 w-20 rounded bg-slate-300/70" />
                <div className="h-1.5 w-28 rounded bg-slate-200/80" />
              </div>
              <div className="h-4 w-11 rounded-sm shrink-0" style={{ backgroundColor: primary }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function LiveComponentShowcase() {
  const { template, layoutConfig } = useThemeTemplate()
  const [sampleSwitch, setSampleSwitch] = useState(true)
  const [sampleCheck, setSampleCheck] = useState(true)

  const bars = [
    { label: "Mon", a: 72, b: 48 },
    { label: "Tue", a: 88, b: 62 },
    { label: "Wed", a: 64, b: 54 },
    { label: "Thu", a: 95, b: 70 },
    { label: "Fri", a: 81, b: 58 },
    { label: "Sat", a: 90, b: 74 },
  ]

  const primaryCol = layoutConfig.primaryColor || template.chartColors[0]
  const accentCol = layoutConfig.accentColor || template.chartColors[1]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="text-base font-semibold">Live UI Kit Preview ({template.name})</h3>
          <p className="text-xs text-muted-foreground">
            Real cards, charts, inputs, selects, buttons, tabs, badges, and tables rendered live with your selected theme &amp; layout settings.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge>{template.name}</Badge>
          <Badge variant="secondary" className="capitalize">{layoutConfig.layoutMode}</Badge>
          <Badge variant="outline" className="capitalize">{layoutConfig.density}</Badge>
        </div>
      </div>

      {/* KPI Row + Mini Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Active Subscribers</CardTitle>
            <CardDescription>Real-time PPPoE &amp; FTTH</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">14,892</div>
            <div className="mt-2 flex items-center gap-2">
              <Badge variant="success">+12.4%</Badge>
              <span className="text-xs text-muted-foreground">vs last month</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Monthly Collection</CardTitle>
            <CardDescription>Invoices settled this cycle</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">NPR 4,820,500</div>
            <div className="mt-2 flex items-center gap-2">
              <Badge variant="default">98.2% Paid</Badge>
              <span className="text-xs text-muted-foreground">Auto-reconciled</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Weekly Traffic &amp; Revenue Chart</CardTitle>
            <CardDescription>Theme chart palette preview</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-end justify-between gap-2 h-24 pt-2">
              {bars.map((b) => (
                <div key={b.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  <div className="w-full flex items-end justify-center gap-0.5 h-16">
                    <div
                      className="w-2.5 rounded-t transition-all"
                      style={{ height: `${b.a}%`, backgroundColor: primaryCol }}
                    />
                    <div
                      className="w-2.5 rounded-t transition-all"
                      style={{ height: `${b.b}%`, backgroundColor: accentCol }}
                    />
                  </div>
                  <span className="text-[10px] text-muted-foreground">{b.label}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Form Inputs & Buttons + Styled Data Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle className="text-sm">Inputs, Controls &amp; Buttons</CardTitle>
            <CardDescription>Inspect input borders, fills, focus rings &amp; buttons</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Subscriber Username</Label>
                <Input placeholder="e.g. anet-26185" defaultValue="anet-26185" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Package Plan</Label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option>100 Mbps Fiber Pro</option>
                  <option>200 Mbps Enterprise</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <Checkbox id="preview-chk" checked={sampleCheck} onCheckedChange={(v) => setSampleCheck(v === true)} />
                <Label htmlFor="preview-chk" className="text-xs cursor-pointer">Auto-sync invoice</Label>
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-xs">Auto-renew</Label>
                <Switch checked={sampleSwitch} onCheckedChange={setSampleSwitch} />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="button" size="sm">Primary Action</Button>
              <Button type="button" size="sm" variant="secondary">Secondary</Button>
              <Button type="button" size="sm" variant="outline">Outline</Button>
              <Button type="button" size="sm" variant="destructive">Delete</Button>
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-7">
          <CardHeader>
            <CardTitle className="text-sm">Styled Data Table &amp; Tabs</CardTitle>
            <CardDescription>Inspect header bar, row borders, striping &amp; hover highlight</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Tabs defaultValue="all">
              <TabsList>
                <TabsTrigger value="all">All Invoices</TabsTrigger>
                <TabsTrigger value="paid">Paid</TabsTrigger>
                <TabsTrigger value="pending">Pending</TabsTrigger>
              </TabsList>
              <TabsContent value="all" className="mt-3">
                <div className="rounded-md border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Invoice</TableHead>
                        <TableHead>Subscriber</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[
                        { id: "INV-33410", name: "Prakash Kharel", amount: "NPR 3,850", status: "Paid", variant: "success" as const },
                        { id: "INV-33411", name: "Surya Adhikari", amount: "NPR 1,075", status: "Pending", variant: "warning" as const },
                        { id: "INV-33412", name: "Aarav Shrestha", amount: "NPR 6,400", status: "Paid", variant: "success" as const },
                      ].map((row) => (
                        <TableRow key={row.id}>
                          <TableCell className="font-mono text-xs font-medium">{row.id}</TableCell>
                          <TableCell className="text-xs">{row.name}</TableCell>
                          <TableCell className="text-xs font-medium">{row.amount}</TableCell>
                          <TableCell>
                            <Badge variant={row.variant}>{row.status}</Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
              <TabsContent value="paid" className="mt-3 text-xs text-muted-foreground">
                Showing settled invoices in active theme styling.
              </TabsContent>
              <TabsContent value="pending" className="mt-3 text-xs text-muted-foreground">
                Showing pending invoices in active theme styling.
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export function ThemeLayoutSelector() {
  const {
    templateId,
    savedTemplateId,
    layoutConfig,
    isPreviewing,
    saving,
    previewTemplate,
    previewLayoutConfig,
    resetLayoutOverrides,
    cancelPreview,
    saveTemplate,
  } = useThemeTemplate()

  const [savingId, setSavingId] = useState<UiThemeTemplateId | null>(null)

  const handleSave = async (id?: UiThemeTemplateId, resetLayout = false) => {
    const targetId = id ?? templateId
    setSavingId(targetId)
    try {
      await saveTemplate(targetId, resetLayout ? DEFAULT_UI_LAYOUT_CONFIG : layoutConfig)
      const label = UI_THEME_TEMPLATES.find((t) => t.id === targetId)?.name || targetId
      toast.success(`Saved default theme & layout: ${label}. Applied across login and all pages.`)
    } catch (err: any) {
      toast.error(err?.message || "Failed to save theme layout")
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Theme Template Gallery */}
      <CardContainer
        title="Default UI Theme Templates"
        description="Choose a complete admin design system (cards, inputs, tables, charts, sidebar icons, dark-sidebar light logo, and login layout). Saved to database per ISP."
        action={
          savedTemplateId !== DEFAULT_UI_THEME_TEMPLATE_ID || isPreviewing ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => handleSave(DEFAULT_UI_THEME_TEMPLATE_ID, true)}
              className="gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset to Kashtrix Default
            </Button>
          ) : undefined
        }
      >
        <div className="space-y-5">
          {/* Active / Preview Sticky Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3.5">
            <div className="flex items-center gap-2.5 text-sm flex-wrap">
              <Palette className="h-4 w-4 text-primary shrink-0" />
              <div>
                <span className="text-muted-foreground">Saved Default: </span>
                <span className="font-semibold">
                  {UI_THEME_TEMPLATES.find((t) => t.id === savedTemplateId)?.name || savedTemplateId}
                </span>
                {isPreviewing && (
                  <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                    <Sparkles className="h-3 w-3" />
                    Unsaved Preview: {UI_THEME_TEMPLATES.find((t) => t.id === templateId)?.name} ({layoutConfig.layoutMode})
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isPreviewing && (
                <Button type="button" variant="outline" size="sm" onClick={cancelPreview} disabled={saving}>
                  Cancel Preview
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                disabled={saving || !isPreviewing}
                onClick={() => handleSave(templateId)}
                className="gap-1.5"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save Theme &amp; Layout to Database
              </Button>
            </div>
          </div>

          {/* 8 Complete Theme Template Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {UI_THEME_TEMPLATES.map((tpl) => {
              const isSaved = savedTemplateId === tpl.id
              const isSelected = templateId === tpl.id
              const isSavingThis = savingId === tpl.id

              return (
                <div
                  key={tpl.id}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 transition-all ${
                    isSelected
                      ? "border-primary ring-2 ring-primary/25 bg-card"
                      : "border-border bg-card hover:border-primary/40"
                  }`}
                >
                  <div className="space-y-2.5">
                    <TemplateWireframePreview tpl={tpl} />

                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="font-semibold text-sm">{tpl.name}</h3>
                          <Badge variant={isSaved ? "default" : "secondary"} className="text-[10px]">
                            {isSaved ? "Saved" : tpl.badge}
                          </Badge>
                        </div>
                        <p className="text-[11px] font-medium text-muted-foreground mt-0.5 line-clamp-1">
                          {tpl.tagline}
                        </p>
                      </div>
                      {tpl.referenceUrl && (
                        <a
                          href={tpl.referenceUrl}
                          target="_blank"
                          rel="noreferrer"
                          title={`Open ${tpl.name} Reference`}
                          className="text-muted-foreground hover:text-primary p-1 rounded shrink-0"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>

                    <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-3">
                      {tpl.description}
                    </p>

                    <div className="flex items-center gap-1 flex-wrap">
                      {tpl.chartColors.map((c, idx) => (
                        <span
                          key={idx}
                          title={`Chart palette #${idx + 1}: ${c}`}
                          className="h-3 w-3 rounded-full border border-black/15"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                      <span className="text-[10px] text-muted-foreground ml-1">
                        {tpl.sidebarTone === "light" ? "Light Sidebar" : "Dark Sidebar (Light Logo)"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant={isSelected && !isSaved ? "secondary" : "outline"}
                      size="sm"
                      className="flex-1 gap-1 text-xs h-8 px-2"
                      onClick={() => previewTemplate(tpl.id)}
                      disabled={saving}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {isSelected ? "Active" : "Preview"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="flex-1 gap-1 text-xs h-8 px-2"
                      variant={isSaved && !isPreviewing ? "secondary" : "default"}
                      disabled={saving || (isSaved && !isPreviewing)}
                      onClick={() => handleSave(tpl.id)}
                    >
                      {isSavingThis ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isSaved && !isPreviewing ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      {isSaved && !isPreviewing ? "Saved" : "Save"}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </CardContainer>

      {/* 2. Layout & Typography Customizer Editor */}
      <CardContainer
        title="Layout, Typography & Color Schema Editor"
        description="Customize navigation orientation (Vertical, Horizontal Topbar, Compact Rail, Detached Floating), layout width, font family & size, UI density, border radius, sidebar tone, card surface, and custom brand colors."
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={resetLayoutOverrides}
            disabled={saving}
            className="gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Layout Overrides
          </Button>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {/* Navigation Mode */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold flex items-center gap-1.5">
              <Layout className="h-3.5 w-3.5 text-primary" /> Navigation Layout
            </Label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "vertical", label: "Vertical", icon: PanelLeft },
                  { id: "horizontal", label: "Horizontal", icon: PanelTop },
                  { id: "compact", label: "Icon Rail", icon: Columns },
                  { id: "detached", label: "Detached", icon: Maximize2 },
                ] as { id: UiLayoutMode; label: string; icon: React.ElementType }[]
              ).map((opt) => (
                <Button
                  key={opt.id}
                  type="button"
                  size="sm"
                  variant={layoutConfig.layoutMode === opt.id ? "default" : "outline"}
                  onClick={() => previewLayoutConfig({ layoutMode: opt.id })}
                  className="justify-start gap-1.5 text-xs h-8"
                >
                  <opt.icon className="h-3.5 w-3.5 shrink-0" />
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Content Width */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold flex items-center gap-1.5">
              <Maximize2 className="h-3.5 w-3.5 text-primary" /> Layout Width
            </Label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "fluid", label: "Fluid" },
                  { id: "boxed", label: "Boxed" },
                  { id: "compact", label: "Compact" },
                ] as { id: UiContentWidth; label: string }[]
              ).map((opt) => (
                <Button
                  key={opt.id}
                  type="button"
                  size="sm"
                  variant={layoutConfig.contentWidth === opt.id ? "default" : "outline"}
                  onClick={() => previewLayoutConfig({ contentWidth: opt.id })}
                  className="text-xs h-8"
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Font Size */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold flex items-center gap-1.5">
              <Type className="h-3.5 w-3.5 text-primary" /> Base Font Size
            </Label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "sm", label: "Small" },
                  { id: "md", label: "Standard" },
                  { id: "lg", label: "Large" },
                ] as { id: UiFontSize; label: string }[]
              ).map((opt) => (
                <Button
                  key={opt.id}
                  type="button"
                  size="sm"
                  variant={layoutConfig.fontSize === opt.id ? "default" : "outline"}
                  onClick={() => previewLayoutConfig({ fontSize: opt.id })}
                  className="text-xs h-8"
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Font Family */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold flex items-center gap-1.5">
              <Type className="h-3.5 w-3.5 text-primary" /> Font Family
            </Label>
            <select
              value={layoutConfig.fontFamily}
              onChange={(e) => previewLayoutConfig({ fontFamily: e.target.value })}
              className="flex h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          {/* UI Density */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold flex items-center gap-1.5">
              <Sliders className="h-3.5 w-3.5 text-primary" /> Component Density
            </Label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "compact", label: "Compact" },
                  { id: "comfortable", label: "Normal" },
                  { id: "spacious", label: "Spacious" },
                ] as { id: UiDensity; label: string }[]
              ).map((opt) => (
                <Button
                  key={opt.id}
                  type="button"
                  size="sm"
                  variant={layoutConfig.density === opt.id ? "default" : "outline"}
                  onClick={() => previewLayoutConfig({ density: opt.id })}
                  className="text-xs h-8"
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Corner Radius */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold">Corner Radius</Label>
            <select
              value={layoutConfig.radiusScale}
              onChange={(e) => previewLayoutConfig({ radiusScale: e.target.value as UiRadiusScale })}
              className="flex h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="template">Template Default</option>
              <option value="sharp">Sharp (2px)</option>
              <option value="classic">Classic (6px)</option>
              <option value="rounded">Rounded (14px)</option>
              <option value="pill">Pill / Plush</option>
            </select>
          </div>

          {/* Sidebar Tone */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold">Sidebar Surface Tone</Label>
            <select
              value={layoutConfig.sidebarTone}
              onChange={(e) => previewLayoutConfig({ sidebarTone: e.target.value as UiSidebarToneOverride })}
              className="flex h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="template">Template Default</option>
              <option value="light">Light Sidebar</option>
              <option value="dark">Dark Sidebar (Auto Light Logo)</option>
              <option value="brand">Brand Primary Sidebar</option>
            </select>
          </div>

          {/* Card Surface Style */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold">Card Surface Style</Label>
            <select
              value={layoutConfig.cardStyle}
              onChange={(e) => previewLayoutConfig({ cardStyle: e.target.value as UiCardStyleOverride })}
              className="flex h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="template">Template Default</option>
              <option value="bordered">Clean Bordered (0 Shadow)</option>
              <option value="elevated">Soft Elevated Shadow</option>
              <option value="flat">Flat Tinted Surface</option>
              <option value="glass">Frosted Glassmorphic</option>
            </select>
          </div>

          {/* Custom Color Schema Overrides */}
          <div className="md:col-span-2 xl:col-span-4 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border/60">
            <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <div className="min-w-0">
                <Label className="text-xs font-semibold">Custom Primary Color Override</Label>
                <p className="text-[11px] text-muted-foreground">Leave blank to use template&apos;s authentic primary color.</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="color"
                  value={layoutConfig.primaryColor || "#556ee6"}
                  onChange={(e) => previewLayoutConfig({ primaryColor: e.target.value })}
                  className="h-8 w-9 cursor-pointer rounded border border-border bg-transparent"
                />
                {layoutConfig.primaryColor && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => previewLayoutConfig({ primaryColor: "" })}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <div className="min-w-0">
                <Label className="text-xs font-semibold">Custom Accent / Secondary Color</Label>
                <p className="text-[11px] text-muted-foreground">Leave blank to use template&apos;s authentic secondary color.</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="color"
                  value={layoutConfig.accentColor || "#0ab39c"}
                  onChange={(e) => previewLayoutConfig({ accentColor: e.target.value })}
                  className="h-8 w-9 cursor-pointer rounded border border-border bg-transparent"
                />
                {layoutConfig.accentColor && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => previewLayoutConfig({ accentColor: "" })}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </CardContainer>

      {/* 3. Live Component Preview Playground */}
      <CardContainer
        title="Live Interactive Component Preview"
        description="Verify cards, charts, inputs, selects, tabs, badges, and tables live before saving to the database."
      >
        <LiveComponentShowcase />
      </CardContainer>
    </div>
  )
}
