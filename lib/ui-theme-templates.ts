export type UiThemeTemplateId =
  | "kashtrix-default"
  | "simul-oss-bss"
  | "skote"
  | "oneui"
  | "isomorphic"
  | "materialize"
  | "velzon"
  | "vuexy"
  | "metronic"

export type LoginLayoutVariant =
  | "kashtrix-default"
  | "simul-default"
  | "skote-banner"
  | "oneui-split"
  | "isomorphic-split"
  | "materialize-split"
  | "velzon-hero"
  | "vuexy-split"
  | "metronic-centered"

export type UiLayoutMode = "vertical" | "horizontal" | "compact" | "detached"
export type UiContentWidth = "fluid" | "boxed" | "compact"
export type UiFontSize = "sm" | "md" | "lg"
export type UiDensity = "compact" | "comfortable" | "spacious"
export type UiRadiusScale = "template" | "sharp" | "classic" | "rounded" | "pill"
export type UiSidebarToneOverride = "template" | "light" | "dark" | "brand"
export type UiCardStyleOverride = "template" | "bordered" | "elevated" | "flat" | "glass"

export interface UiLayoutConfig {
  layoutMode: UiLayoutMode
  contentWidth: UiContentWidth
  fontSize: UiFontSize
  fontFamily: string
  density: UiDensity
  radiusScale: UiRadiusScale
  sidebarTone: UiSidebarToneOverride
  cardStyle: UiCardStyleOverride
  primaryColor: string
  accentColor: string
}

export const DEFAULT_UI_LAYOUT_CONFIG: UiLayoutConfig = {
  layoutMode: "vertical",
  contentWidth: "fluid",
  fontSize: "md",
  fontFamily: "template",
  density: "comfortable",
  radiusScale: "template",
  sidebarTone: "template",
  cardStyle: "template",
  primaryColor: "",
  accentColor: "",
}

export interface UiThemeTemplateConfig {
  id: UiThemeTemplateId
  name: string
  badge: string
  tagline: string
  description: string
  referenceUrl: string
  sidebarTone: "light" | "dark" | "brand"
  navbarStyle: "flush" | "floating" | "bordered"
  loginVariant: LoginLayoutVariant
  loginTitle: string
  loginSubtitle: string
  loginSubmitLabel: string
  loginEmailLabel: string
  loginPasswordLabel: string
  searchPlaceholder: string
  footerBrandLabel: string
  chartColors: [string, string, string, string]
  preview: {
    sidebar: string
    navbar: string
    canvas: string
    card: string
    primary: string
    accent: string
    text: string
  }
  categoryOrder: string[]
  categoryLabels: Record<string, string>
  menuCategoryOverrides: Record<string, string>
  menuLabels: Record<string, string>
  submenuLabels: Record<string, string>
}

export const DEFAULT_UI_THEME_TEMPLATE_ID: UiThemeTemplateId = "kashtrix-default"

export const UI_THEME_TEMPLATES: UiThemeTemplateConfig[] = [
  {
    id: "kashtrix-default",
    name: "Kashtrix Theme Studio",
    badge: "Kashtrix Default",
    tagline: "Uses Active Kashtrix Theme Studio Preset & Tokens",
    description:
      "Preserves Kashtrix's built-in Theme Studio (/settings/theme) color tokens and presets while applying any Layout Editor overrides (Horizontal nav, font size, density, width).",
    referenceUrl: "",
    sidebarTone: "light",
    navbarStyle: "flush",
    loginVariant: "kashtrix-default",
    loginTitle: "Sign In",
    loginSubtitle: "Sign in to your Kashtrix workspace",
    loginSubmitLabel: "Sign in",
    loginEmailLabel: "Email, username, or phone",
    loginPasswordLabel: "Password",
    searchPlaceholder: "Search customers, invoices, devices...",
    footerBrandLabel: "Kashtrix OSS BSS",
    chartColors: ["#4f46e5", "#7c3aed", "#10b981", "#f59e0b"],
    preview: {
      sidebar: "#ffffff",
      navbar: "#f8fafc",
      canvas: "#f8fafc",
      card: "#ffffff",
      primary: "#4f46e5",
      accent: "#e11d72",
      text: "#0f172a",
    },
    categoryOrder: [],
    categoryLabels: {},
    menuCategoryOverrides: {},
    menuLabels: {},
    submenuLabels: {},
  },
  {
    id: "simul-oss-bss",
    name: "Simul OSS BSS",
    badge: "Classic Emerald",
    tagline: "Original Simul OSS BSS Glassmorphic Emerald Workspace",
    description:
      "Complete Simul OSS BSS design system: emerald #10b981 primary, glassmorphic cards & sidebar, colored gradient module icons, Inter typography, and classic card layout.",
    referenceUrl: "",
    sidebarTone: "light",
    navbarStyle: "flush",
    loginVariant: "simul-default",
    loginTitle: "Sign In",
    loginSubtitle: "Sign in to manage your ISP operations",
    loginSubmitLabel: "Sign in",
    loginEmailLabel: "Email, username, or phone",
    loginPasswordLabel: "Password",
    searchPlaceholder: "Search customers, invoices, devices...",
    footerBrandLabel: "Simul OSS BSS",
    chartColors: ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6"],
    preview: {
      sidebar: "#ffffff",
      navbar: "#f8fafc",
      canvas: "#f9fafb",
      card: "#ffffff",
      primary: "#10b981",
      accent: "#0d9488",
      text: "#111827",
    },
    categoryOrder: [],
    categoryLabels: {},
    menuCategoryOverrides: {},
    menuLabels: {},
    submenuLabels: {},
  },
  {
    id: "skote",
    name: "Skote",
    badge: "Classic Navy",
    tagline: "Dark #2a3042 Sidebar • Soft Boxed Cards • Bootstrap 5 UI",
    description:
      "Authentic Skote Admin: deep #2a3042 sidebar with light logo & flat icons, #f8f8fb canvas, borderless soft-shadow 4px cards, cobalt #556ee6 primary, and split profile.",
    referenceUrl: "https://skote-v-light.react.themesbrand.com/dashboard",
    sidebarTone: "dark",
    navbarStyle: "flush",
    loginVariant: "skote-banner",
    loginTitle: "Welcome Back !",
    loginSubtitle: "Sign in to continue to your workspace.",
    loginSubmitLabel: "Log In",
    loginEmailLabel: "Username / Email",
    loginPasswordLabel: "Password",
    searchPlaceholder: "Search...",
    footerBrandLabel: "Skote Workspace",
    chartColors: ["#556ee6", "#34c38f", "#f1b44c", "#50a5f1"],
    preview: {
      sidebar: "#2a3042",
      navbar: "#ffffff",
      canvas: "#f8f8fb",
      card: "#ffffff",
      primary: "#556ee6",
      accent: "#34c38f",
      text: "#495057",
    },
    categoryOrder: ["Main", "Finance", "Management", "Sales & Marketing", "Access Networks", "Network Infrastructure", "Support", "Operations", "Services", "System", "Customer Portal"],
    categoryLabels: { Main: "MENU", Finance: "INVOICES & FINANCE", Management: "SUBSCRIBERS & USERS", "Sales & Marketing": "CRM & GROWTH", "Access Networks": "FIBER & STOCK", "Network Infrastructure": "CORE NETWORK", Support: "HELPDESK", Operations: "OPERATIONS", Services: "INTEGRATIONS", System: "UTILITY & SETTINGS", "Customer Portal": "PORTAL" },
    menuCategoryOverrides: { "SMS Campaign": "System" },
    menuLabels: { Dashboards: "Dashboards", "Administrative Management": "Authentication & Roles", "Customer Management": "Subscribers", "Branch Management": "Branches", "Lead Management (CRM)": "CRM Leads", Billing: "Invoices & Billing", "Wallet & Transfers": "Wallets & Ledger", "Inventory Management": "Stock & Assets", "Support Tickets": "Tickets Desk", Settings: "System Config" },
    submenuLabels: { "/customers/all": "Subscriber Directory", "/finance/invoices": "Invoice List", "/inventory": "Stock Inventory" },
  },
  {
    id: "oneui",
    name: "OneUI",
    badge: "Structured Pro",
    tagline: "Slate #1f2937 Sidebar • Tinted Block Headers • Striped Tables",
    description:
      "Authentic Pixelcave OneUI: disciplined slate sidebar with blue left-accent bar, #ebeef2 canvas, tinted block-header cards, utility-filled inputs, and zebra-striped tables.",
    referenceUrl: "https://demo.pixelcave.com/oneui/be_pages_dashboard.html",
    sidebarTone: "dark",
    navbarStyle: "bordered",
    loginVariant: "oneui-split",
    loginTitle: "Sign In",
    loginSubtitle: "Welcome, please login to access the control panel.",
    loginSubmitLabel: "Sign In",
    loginEmailLabel: "Account Identifier",
    loginPasswordLabel: "Secret Password",
    searchPlaceholder: "Search or hit ESC...",
    footerBrandLabel: "OneUI Operations",
    chartColors: ["#0665d0", "#6c757d", "#10b981", "#e04f1a"],
    preview: {
      sidebar: "#1f2937",
      navbar: "#ffffff",
      canvas: "#ebeef2",
      card: "#ffffff",
      primary: "#0665d0",
      accent: "#3b82f6",
      text: "#1f2937",
    },
    categoryOrder: ["Main", "Network Infrastructure", "Access Networks", "Management", "Finance", "Support", "Operations", "Sales & Marketing", "Services", "System", "Customer Portal"],
    categoryLabels: { Main: "OVERVIEW", "Network Infrastructure": "CORE INFRASTRUCTURE", "Access Networks": "ACCESS & INVENTORY", Management: "CLIENT DIRECTORY", Finance: "ACCOUNTS & REVENUE", Support: "SERVICE DESK", Operations: "WORKFLOWS", "Sales & Marketing": "ACQUISITION", Services: "CONNECTORS", System: "ADMINISTRATION", "Customer Portal": "SELF SERVICE" },
    menuCategoryOverrides: { "Task Management": "Support" },
    menuLabels: { Dashboards: "Control Center", "Administrative Management": "Access Control", "Customer Management": "Client Directory", "Fiber Management": "Optical Fiber", "Inventory Management": "Asset Control", "Support Tickets": "Helpdesk Tickets", "Task Management": "Work Orders", Settings: "Configuration" },
    submenuLabels: { "/customers/all": "All Clients", "/tickets": "All Tickets" },
  },
  {
    id: "isomorphic",
    name: "Isomorphic",
    badge: "Minimalist",
    tagline: "Pure White Editorial • Monochrome #111 • Zero-Shadow Hairlines",
    description:
      "Authentic Isomorphic Furyroad: pure white sidebar & canvas, flat monochrome outline icons, 0-shadow hairline 12px cards, Lexend Deca headings, and jet-black CTAs.",
    referenceUrl: "https://isomorphic-furyroad.vercel.app/",
    sidebarTone: "light",
    navbarStyle: "bordered",
    loginVariant: "isomorphic-split",
    loginTitle: "Welcome back!",
    loginSubtitle: "Sign in to continue to your modern workspace.",
    loginSubmitLabel: "Sign in →",
    loginEmailLabel: "Email or Username",
    loginPasswordLabel: "Password",
    searchPlaceholder: "Search your page...",
    footerBrandLabel: "Isomorphic Suite",
    chartColors: ["#111111", "#3872fa", "#10b981", "#f59e0b"],
    preview: {
      sidebar: "#ffffff",
      navbar: "#ffffff",
      canvas: "#ffffff",
      card: "#ffffff",
      primary: "#111111",
      accent: "#3872fa",
      text: "#111111",
    },
    categoryOrder: ["Main", "Management", "Finance", "Sales & Marketing", "Access Networks", "Network Infrastructure", "Support", "Operations", "Services", "System", "Customer Portal"],
    categoryLabels: { Main: "WORKSPACE", Management: "CUSTOMERS & TEAM", Finance: "COMMERCE & BILLING", "Sales & Marketing": "CRM & CAMPAIGNS", "Access Networks": "CATALOG & FIBER", "Network Infrastructure": "NETWORK CORE", Support: "SUPPORT CENTER", Operations: "OPERATIONS", Services: "CONNECTED APPS", System: "PREFERENCES", "Customer Portal": "ACCOUNT" },
    menuCategoryOverrides: { Reports: "Main" },
    menuLabels: { Dashboards: "Analytics", "Customer Management": "Accounts", "Administrative Management": "Team & Access", "Wallet & Transfers": "Treasury", "Inventory Management": "Catalog & Stock", "Lead Management (CRM)": "Sales Pipeline", Reports: "Insights & Reports" },
    submenuLabels: { "/customers/all": "All Accounts", "/finance/invoices": "Invoices & Orders" },
  },
  {
    id: "materialize",
    name: "Materialize",
    badge: "Material M3",
    tagline: "Material Bottom-Bar Inputs • Uppercase Elevation Buttons • Pill Nav",
    description:
      "Authentic Pixinvent Materialize CRM: Material Design 3 indigo #666cff palette, elevated paper cards, pill-right gradient active nav, bottom-bar filled inputs, and split CRM view.",
    referenceUrl: "https://demos.pixinvent.com/materialize-html-admin-template/html/vertical-menu-template/dashboards-crm.html",
    sidebarTone: "light",
    navbarStyle: "floating",
    loginVariant: "materialize-split",
    loginTitle: "Welcome! 👋",
    loginSubtitle: "Please sign-in to your account and start the adventure.",
    loginSubmitLabel: "LOGIN",
    loginEmailLabel: "Email or Username",
    loginPasswordLabel: "Password",
    searchPlaceholder: "Search (Ctrl+K)",
    footerBrandLabel: "Materialize CRM",
    chartColors: ["#666cff", "#26c6f9", "#72e128", "#fdb528"],
    preview: {
      sidebar: "#ffffff",
      navbar: "#f7f7f9",
      canvas: "#f7f7f9",
      card: "#ffffff",
      primary: "#666cff",
      accent: "#26c6f9",
      text: "#3b3a4a",
    },
    categoryOrder: ["Main", "Sales & Marketing", "Management", "Finance", "Support", "Operations", "Access Networks", "Network Infrastructure", "Services", "System", "Customer Portal"],
    categoryLabels: { Main: "DASHBOARDS", "Sales & Marketing": "CRM & PIPELINE", Management: "SUBSCRIBER HUB", Finance: "REVENUE & BILLING", Support: "CUSTOMER CARE", Operations: "FIELD OPS", "Access Networks": "FIBER & STOCK", "Network Infrastructure": "NETWORK INFRA", Services: "APP SERVICES", System: "SETTINGS & LOGS", "Customer Portal": "MY PORTAL" },
    menuCategoryOverrides: { Communications: "Support" },
    menuLabels: { Dashboards: "CRM Dashboards", "Lead Management (CRM)": "CRM Pipeline", "Customer Management": "Customer CRM", Billing: "Revenue & Billing", "Support Tickets": "Support Desk" },
    submenuLabels: { "/leads": "Pipeline Board", "/finance/invoices": "Sales & Invoices" },
  },
  {
    id: "velzon",
    name: "Velzon",
    badge: "Enterprise",
    tagline: "Royal Navy #405189 Sidebar • Teal #0ab39c Accents • Corporate Grid",
    description:
      "Authentic Themesbrand Velzon Master: royal navy #405189 sidebar with light logo & flat icons, #f3f3f9 backdrop, sharp 4px top-accented cards, teal focus rings, and corporate tables.",
    referenceUrl: "https://themesbrand.com/velzon/html/master/index.html",
    sidebarTone: "brand",
    navbarStyle: "flush",
    loginVariant: "velzon-hero",
    loginTitle: "Welcome Back !",
    loginSubtitle: "Sign in to continue to your enterprise dashboard.",
    loginSubmitLabel: "Sign In",
    loginEmailLabel: "Username or Email",
    loginPasswordLabel: "Password",
    searchPlaceholder: "Search...",
    footerBrandLabel: "Velzon Enterprise",
    chartColors: ["#405189", "#0ab39c", "#f7b84b", "#f06548"],
    preview: {
      sidebar: "#405189",
      navbar: "#ffffff",
      canvas: "#f3f3f9",
      card: "#ffffff",
      primary: "#405189",
      accent: "#0ab39c",
      text: "#212529",
    },
    categoryOrder: ["Main", "Management", "Finance", "Access Networks", "Network Infrastructure", "Sales & Marketing", "Operations", "Support", "Services", "System", "Customer Portal"],
    categoryLabels: { Main: "MENU", Management: "SUBSCRIBER OPS", Finance: "FINANCE & LEDGER", "Access Networks": "FTTH & WAREHOUSE", "Network Infrastructure": "CORE NETWORK", "Sales & Marketing": "CRM & MARKETING", Operations: "WORK ORDERS", Support: "HELPDESK", Services: "GATEWAYS & APIS", System: "PAGES & SYSTEM", "Customer Portal": "CLIENT AREA" },
    menuCategoryOverrides: {},
    menuLabels: { Dashboards: "Executive Dashboards", "Customer Management": "Subscribers", "Wallet & Transfers": "Ledger & Wallets", "Fiber Management": "FTTH & OLT", "Inventory Management": "Warehouse Stock", "Task Management": "Field Tasks" },
    submenuLabels: { "/finance/wallet/company": "Master Ledger", "/inventory/requisitions": "Material Requisitions" },
  },
  {
    id: "vuexy",
    name: "Vuexy",
    badge: "SaaS Glow",
    tagline: "Floating Detached Navbar • Purple Gradient Nav Glow • Plush Cards",
    description:
      "Authentic Pixinvent Vuexy: detached floating topbar, vibrant #7367f0 gradient glowing nav pills, #f8f7fa lavender canvas, ambient-shadow 6px SaaS cards, and sticky split profile.",
    referenceUrl: "https://demos.pixinvent.com/vuexy-html-admin-template/html/vertical-menu-template/",
    sidebarTone: "light",
    navbarStyle: "floating",
    loginVariant: "vuexy-split",
    loginTitle: "Welcome Back! 👋",
    loginSubtitle: "Please sign-in to your account to manage your workspace.",
    loginSubmitLabel: "Sign in",
    loginEmailLabel: "Email or Username",
    loginPasswordLabel: "Password",
    searchPlaceholder: "Search ⌘K",
    footerBrandLabel: "Vuexy SaaS",
    chartColors: ["#7367f0", "#28c76f", "#ff9f43", "#00cfe8"],
    preview: {
      sidebar: "#ffffff",
      navbar: "#ffffff",
      canvas: "#f8f7fa",
      card: "#ffffff",
      primary: "#7367f0",
      accent: "#28c76f",
      text: "#444050",
    },
    categoryOrder: ["Main", "Support", "Operations", "Management", "Finance", "Sales & Marketing", "Access Networks", "Network Infrastructure", "Services", "System", "Customer Portal"],
    categoryLabels: { Main: "DASHBOARDS", Support: "HELP CENTER", Operations: "TASK BOARD", Management: "APPS & USERS", Finance: "INVOICE & WALLET", "Sales & Marketing": "CRM & LEADS", "Access Networks": "FIBER & INVENTORY", "Network Infrastructure": "INFRASTRUCTURE", Services: "INTEGRATIONS", System: "MISC & SETTINGS", "Customer Portal": "PORTAL" },
    menuCategoryOverrides: { Communications: "Operations" },
    menuLabels: { Dashboards: "Dashboards", "Customer Management": "Subscribers", "Support Tickets": "Help Center", "Task Management": "Task Board", Billing: "Invoice App", Communications: "Chat & Mail", "Inventory Management": "Stock Manager" },
    submenuLabels: { "/customers/all": "Subscriber List", "/tickets": "Ticket Queue", "/tasks": "Kanban & Tasks" },
  },
  {
    id: "metronic",
    name: "Metronic Tailwind",
    badge: "Tailwind Pro",
    tagline: "KT-Card Divided Headers • Soft-Fill #f5f8fa Inputs • #1b84ff Blue",
    description:
      "Authentic Keenthemes Metronic Tailwind Demo 1: ultra-clean #f9f9f9 canvas, crisp 12px bordered kt-cards with divided headers, solid soft-filled inputs, electric #1b84ff accents, and dashed tables.",
    referenceUrl: "https://keenthemes.com/metronic/tailwind/react/demo1/",
    sidebarTone: "light",
    navbarStyle: "bordered",
    loginVariant: "metronic-centered",
    loginTitle: "Sign in",
    loginSubtitle: "Enter your credentials to access your Metronic workspace.",
    loginSubmitLabel: "Sign In",
    loginEmailLabel: "Email / Username",
    loginPasswordLabel: "Password",
    searchPlaceholder: "Quick search...",
    footerBrandLabel: "Metronic Tailwind",
    chartColors: ["#1b84ff", "#17c653", "#f6c000", "#f8285a"],
    preview: {
      sidebar: "#ffffff",
      navbar: "#fefefe",
      canvas: "#f9f9f9",
      card: "#ffffff",
      primary: "#1b84ff",
      accent: "#17c653",
      text: "#071437",
    },
    categoryOrder: ["Main", "Management", "Finance", "Network Infrastructure", "Access Networks", "Sales & Marketing", "Support", "Operations", "Services", "System", "Customer Portal"],
    categoryLabels: { Main: "DASHBOARDS", Management: "USER & ACCOUNT", Finance: "FINANCE & BILLING", "Network Infrastructure": "NETWORK CORE", "Access Networks": "FIBER & ASSETS", "Sales & Marketing": "CRM & GROWTH", Support: "SUPPORT DESK", Operations: "OPERATIONS", Services: "APPS & APIS", System: "SYSTEM", "Customer Portal": "ACCOUNT" },
    menuCategoryOverrides: { "Audit Logs": "Management" },
    menuLabels: { Dashboards: "Dashboards", "Administrative Management": "Identity & Access", "Customer Management": "Subscriber Accounts", Billing: "Billing & Invoices", "Wallet & Transfers": "Wallets & Settlement", "Inventory Management": "Assets & Stock", Settings: "Workspace Settings" },
    submenuLabels: { "/admin/users": "User Directory", "/admin/roles": "Roles & Permissions", "/customers/all": "Subscribers Overview" },
  },
]

export const UI_THEME_TEMPLATE_MAP: Record<UiThemeTemplateId, UiThemeTemplateConfig> =
  UI_THEME_TEMPLATES.reduce((acc, item) => {
    acc[item.id] = item
    return acc
  }, {} as Record<UiThemeTemplateId, UiThemeTemplateConfig>)

export function normalizeUiThemeTemplateId(raw?: string | null): UiThemeTemplateId {
  const val = String(raw || "").trim().toLowerCase() as UiThemeTemplateId
  if (val && UI_THEME_TEMPLATE_MAP[val]) return val
  return DEFAULT_UI_THEME_TEMPLATE_ID
}

export function normalizeUiLayoutConfig(raw?: Partial<UiLayoutConfig> | null): UiLayoutConfig {
  const src = raw && typeof raw === "object" ? raw : {}
  return {
    layoutMode:
      src.layoutMode && ["vertical", "horizontal", "compact", "detached"].includes(src.layoutMode)
        ? src.layoutMode
        : DEFAULT_UI_LAYOUT_CONFIG.layoutMode,
    contentWidth:
      src.contentWidth && ["fluid", "boxed", "compact"].includes(src.contentWidth)
        ? src.contentWidth
        : DEFAULT_UI_LAYOUT_CONFIG.contentWidth,
    fontSize:
      src.fontSize && ["sm", "md", "lg"].includes(src.fontSize)
        ? src.fontSize
        : DEFAULT_UI_LAYOUT_CONFIG.fontSize,
    fontFamily:
      typeof src.fontFamily === "string" && src.fontFamily.trim()
        ? src.fontFamily.trim()
        : "template",
    density:
      src.density && ["compact", "comfortable", "spacious"].includes(src.density)
        ? src.density
        : DEFAULT_UI_LAYOUT_CONFIG.density,
    radiusScale:
      src.radiusScale && ["template", "sharp", "classic", "rounded", "pill"].includes(src.radiusScale)
        ? src.radiusScale
        : DEFAULT_UI_LAYOUT_CONFIG.radiusScale,
    sidebarTone:
      src.sidebarTone && ["template", "light", "dark", "brand"].includes(src.sidebarTone)
        ? src.sidebarTone
        : DEFAULT_UI_LAYOUT_CONFIG.sidebarTone,
    cardStyle:
      src.cardStyle && ["template", "bordered", "elevated", "flat", "glass"].includes(src.cardStyle)
        ? src.cardStyle
        : DEFAULT_UI_LAYOUT_CONFIG.cardStyle,
    primaryColor:
      typeof src.primaryColor === "string" && /^#[0-9a-f]{6}$/i.test(src.primaryColor.trim())
        ? src.primaryColor.trim()
        : "",
    accentColor:
      typeof src.accentColor === "string" && /^#[0-9a-f]{6}$/i.test(src.accentColor.trim())
        ? src.accentColor.trim()
        : "",
  }
}

export function getUiThemeTemplate(id?: string | null): UiThemeTemplateConfig {
  return UI_THEME_TEMPLATE_MAP[normalizeUiThemeTemplateId(id)]
}

export function hexToHslTokens(hex: string): string | null {
  const clean = String(hex || "").replace("#", "").trim()
  if (!/^[0-9a-f]{6}$/i.test(clean)) return null
  const r = parseInt(clean.slice(0, 2), 16) / 255
  const g = parseInt(clean.slice(2, 4), 16) / 255
  const b = parseInt(clean.slice(4, 6), 16) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  let h = 0
  if (delta !== 0) {
    if (max === r) h = ((g - b) / delta) % 6
    else if (max === g) h = (b - r) / delta + 2
    else h = (r - g) / delta + 4
    h = Math.round(h * 60)
    if (h < 0) h += 360
  }
  const l = (max + min) / 2
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1))
  return `${h} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`
}
