"use client"

import { useState, useEffect, useCallback } from "react"
import { LayoutDashboard, Router, Settings, Users, UserPlus, HelpCircle, Receipt, MessageCircle, ListChecks, Cable, LogOut, Wallet, Building2, Check, ArrowRightLeft } from "lucide-react"
import { cn } from "@/lib/utils"
import { usePathname } from "next/navigation"
import { motion } from "framer-motion"
import { useAuth } from "@/contexts/AuthContext"
import { useBranch } from "@/contexts/BranchContext"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { apiRequest } from "@/lib/api"
import Link from "next/link"

const navItems = [
  {
    title: "Dashboard",
    icon: LayoutDashboard,
    href: "/",
  },
  {
    title: "Users",
    icon: Users,
    href: "/admin/users",
    permission: "users_read",
  },
  {
    title: "Leads",
    icon: UserPlus,
    href: "/leads",
    permission: "lead_read",
  },
  {
    title: "Customers",
    icon: Users,
    href: "/customers/all",
    permission: "customer_read",
  },
  {
    title: "Packages",
    icon: Settings,
    href: "/dashboard/settings",
    permission: "settings_read",
  },
]

export function BottomNav() {
  const pathname = usePathname()
  const { user, hasPermission, logout } = useAuth()
  const { branches, selectedBranchId, setSelectedBranchId } = useBranch()
  const [accountOpen, setAccountOpen] = useState(false)
  const [walletData, setWalletData] = useState<any>(null)
  const roleName = typeof user?.role === "string" ? user.role : user?.role?.name
  const isCustomer = String(roleName || "").toLowerCase() === "customer"
  const normalizedRole = String(roleName || "").toLowerCase()
  const isFieldStaff = normalizedRole.includes("field staff")
  const isGlobalRole = [
    "administrator",
    "admin",
    "super admin",
    "superadmin",
    "isp_admin",
    "isp admin",
    "global manager",
    "global admin",
  ].includes(normalizedRole) || normalizedRole.startsWith("global ")

  const canShowWallet = Boolean(user && !isCustomer && hasPermission("finance_show_balance_header"))
  const canSwitchBranch = Boolean(user && !isCustomer && !isGlobalRole && branches.length > 1)
  const showMobileAccountMenu = canShowWallet || canSwitchBranch

  const fetchWallet = useCallback(async () => {
    if (!canShowWallet) return
    try {
      const res = await apiRequest<{ success: boolean; data: any }>("/wallet/my-balance", { method: "GET", suppressToast: true })
      setWalletData(res?.data ?? null)
    } catch {
      // silent
    }
  }, [canShowWallet])

  useEffect(() => {
    fetchWallet()
  }, [fetchWallet, selectedBranchId])

  const orgBalance = walletData
    ? (walletData.scope === "GLOBAL"
        ? Number(walletData.totalOrganizationBalance ?? 0)
        : Number(walletData.organization?.walletBalance ?? 0))
    : null
  const branchBalance = walletData
    ? (walletData.scope === "GLOBAL" || walletData.scope === "ORGANIZATION"
        ? Number(walletData.totalSubBranchBalance ?? 0)
        : Number(walletData.branch?.walletBalance ?? 0))
    : null

  const customerItems = [
    { title: "Home", icon: LayoutDashboard, href: "/customer/dashboard" },
    { title: "Router", icon: Router, href: "/customer/router" },
    { title: "Chat", icon: MessageCircle, href: "/messages" },
    { title: "Billing", icon: Receipt, href: "/customer/billing" },
    { title: "Support", icon: HelpCircle, href: "/customer/support" },
  ]

  const fieldStaffItems = [
    { title: "Dashboard", icon: LayoutDashboard, href: "/" },
    { title: "Tickets", icon: HelpCircle, href: "/tickets" },
    { title: "Task", icon: ListChecks, href: "/tasks" },
    { title: "Splitter", icon: Cable, href: "/fiber/splitters/nearby" },
  ]

  const visibleItems = isCustomer 
    ? customerItems 
    : isFieldStaff 
      ? fieldStaffItems 
      : navItems.filter(item => !item.permission || hasPermission(item.permission))

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 px-3 pb-[max(.5rem,env(safe-area-inset-bottom))] md:hidden">
      <nav className="flex h-16 items-center rounded-[1.5rem] border border-border/60 bg-background/95 px-1 shadow-[0_-8px_30px_rgba(15,23,42,0.12)] backdrop-blur-xl" aria-label="Mobile navigation">
        {visibleItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
          return (
            <Link
              key={item.title}
              href={item.href}
              className={cn("flex flex-1 flex-col items-center justify-center gap-1 transition-transform", isActive && "-translate-y-3")}
              aria-current={isActive ? "page" : undefined}
            >
              <div className={cn(
                "relative flex h-12 w-12 items-center justify-center rounded-full transition-colors",
                isActive ? "bg-primary text-primary-foreground shadow-lg shadow-primary/30" : "bg-transparent"
              )}>
                {isActive && (
                  <motion.div
                    layoutId="bottomNavIndicator"
                    className="absolute inset-0 -z-10 rounded-full bg-primary"
                    initial={false}
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
                <item.icon
                  className={cn("h-5 w-5", isActive ? "text-primary-foreground" : "text-muted-foreground")}
                  aria-hidden="true"
                />
              </div>
              <span className={cn("text-[10px] font-medium", isActive ? "text-primary" : "text-muted-foreground")}>
                {item.title}
              </span>
            </Link>
          )
        })}
        {showMobileAccountMenu && (
          <Popover open={accountOpen} onOpenChange={(next) => { setAccountOpen(next); if (next) fetchWallet() }}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="flex flex-1 flex-col items-center justify-center gap-1"
                aria-label="Wallet and branch switcher"
              >
                <div className={cn("flex h-12 w-12 items-center justify-center rounded-full", accountOpen ? "bg-emerald-500/15 text-emerald-600" : "text-emerald-600 dark:text-emerald-400")}>
                  <Wallet className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                  {canShowWallet ? "Wallet" : "Branch"}
                </span>
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" side="top" className="w-72 p-3 space-y-3 mb-2">
              {canShowWallet && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold flex items-center gap-1.5">
                      <Wallet className="h-3.5 w-3.5 text-emerald-600" />
                      Wallet Balance
                    </span>
                    <Link href="/finance/wallet/transactions" onClick={() => setAccountOpen(false)} className="text-[11px] font-medium text-primary hover:underline">
                      Ledger
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 rounded-lg border bg-muted/40 p-2 text-xs">
                    {walletData?.scope !== "BRANCH" && (
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Organization:</span>
                        <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                          {orgBalance === null ? "..." : `NPR ${orgBalance.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">
                        {walletData?.scope === "BRANCH" ? (walletData?.branch?.name || "Branch") : "Branches"}:
                      </span>
                      <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        {branchBalance === null ? "..." : `NPR ${branchBalance.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`}
                      </span>
                    </div>
                  </div>
                </div>
              )}
              {canSwitchBranch && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold flex items-center gap-1.5 text-muted-foreground">
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    Switch Branch
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1">
                    {branches.map((branch: any) => {
                      const active = Number(branch.id) === Number(selectedBranchId)
                      return (
                        <button
                          key={branch.id}
                          type="button"
                          onClick={() => { setAccountOpen(false); setSelectedBranchId(Number(branch.id)) }}
                          className={cn(
                            "w-full flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs border transition-colors",
                            active ? "bg-primary/10 border-primary/40 text-primary font-semibold" : "border-transparent hover:bg-accent"
                          )}
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Building2 className="h-3.5 w-3.5 shrink-0 opacity-70" />
                            <span className="truncate">{branch.name}</span>
                          </span>
                          {active && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </PopoverContent>
          </Popover>
        )}
        {(isCustomer || isFieldStaff) && (
          <button
            type="button"
            onClick={logout}
            className="flex flex-1 flex-col items-center justify-center gap-1 text-red-600"
            aria-label="Log out"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full">
              <LogOut className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-[10px] font-medium">Logout</span>
          </button>
        )}
      </nav>
    </div>
  )
}
