"use client"

import { useState } from "react"
import { ArrowLeftRight, KeyRound, LogOut, RotateCcw, Search, Settings, User } from "lucide-react"
import { useRouter } from "next/navigation"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/contexts/AuthContext"
import { Badge } from "@/components/ui/badge"
import { apiRequest, getDynamicBaseUrl } from "@/lib/api"
import { toast } from "react-hot-toast"

export function UserNav() {
  const router = useRouter()
  const { user, logout, impersonating, isSystemAdmin, switchUser, revertToAdmin } = useAuth()
  const [switchOpen, setSwitchOpen] = useState(false)
  const [switchUsers, setSwitchUsers] = useState<Array<{ id: number; name: string; email: string; role?: { name?: string } | string }>>([])
  const [switchSearch, setSwitchSearch] = useState("")
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [switchingId, setSwitchingId] = useState<number | null>(null)

  const getInitials = (name: string) =>
    name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()

  const buildAvatarUrl = (avatarPath?: string | null) => {
    const base = getDynamicBaseUrl().replace(/\/+$/, "")
    const pathPart = avatarPath?.replace(/^\/+/, "") ?? ""
    return pathPart ? `${base}/${pathPart}` : "/placeholder.svg"
  }

  if (!user) return null

  const roleName = typeof user.role === "string" ? user.role : (user.role?.name || "User")
  const branchName = user.branch?.name || null
  const isCustomer = String(roleName).toLowerCase() === "customer"
  const canSwitchUser = Boolean(
    isSystemAdmin ||
    ["administrator", "admin", "isp_admin", "super_admin", "super admin", "global admin", "global_admin"].includes(
      String(roleName).toLowerCase()
    )
  )

  const openSwitchUserModal = async () => {
    setSwitchOpen(true)
    setLoadingUsers(true)
    try {
      const res = await apiRequest<any>("/users", { suppressToast: true })
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : Array.isArray(res?.users) ? res.users : []
      setSwitchUsers(list)
    } catch (err: any) {
      toast.error(err?.message || "Failed to load users")
    } finally {
      setLoadingUsers(false)
    }
  }

  const handleSwitchUser = async (targetUserId: number) => {
    setSwitchingId(targetUserId)
    try {
      await switchUser(targetUserId)
      setSwitchOpen(false)
    } catch (err: any) {
      toast.error(err?.message || "Failed to switch user")
    } finally {
      setSwitchingId(null)
    }
  }

  const filteredSwitchUsers = switchUsers.filter((u) => {
    if (u.id === user.id) return false
    const q = switchSearch.trim().toLowerCase()
    if (!q) return true
    const r = typeof u.role === "string" ? u.role : (u.role?.name || "")
    return (
      String(u.name || "").toLowerCase().includes(q) ||
      String(u.email || "").toLowerCase().includes(q) ||
      String(r).toLowerCase().includes(q)
    )
  })

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="relative h-8 w-8 rounded-full focus:outline-none" aria-label="User menu">
          <Avatar className="h-8 w-8 border border-border/50 hover:border-primary/50 transition-colors">
            <AvatarImage src={buildAvatarUrl(user.profilePicture)} alt={user.name || "User"} />
            <AvatarFallback className="bg-muted text-foreground dark:bg-slate-700 dark:text-slate-100">
              {getInitials(user.name || "User")}
            </AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64 glass" align="end" forceMount>
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1.5">
            <p className="text-sm font-medium leading-none">{user.name}</p>
            <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
            <div className="flex items-center gap-2 pt-1">
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                {roleName}
              </Badge>
              {branchName && (
                <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                  {branchName}
                </Badge>
              )}
            </div>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => router.push("/profile")} className="cursor-pointer">
            <User className="mr-2 h-4 w-4" />
            <span>Profile</span>
          </DropdownMenuItem>
          {!isCustomer && (
            <DropdownMenuItem onClick={() => router.push("/master-settings")} className="cursor-pointer">
              <Settings className="mr-2 h-4 w-4" />
              <span>Settings</span>
            </DropdownMenuItem>
          )}
          {!isCustomer && (
            <DropdownMenuItem onClick={() => router.push("/settings/api-tokens")} className="cursor-pointer">
              <KeyRound className="mr-2 h-4 w-4" />
              <span>API Tokens</span>
            </DropdownMenuItem>
          )}
          {canSwitchUser && (
            <DropdownMenuItem onClick={openSwitchUserModal} className="cursor-pointer">
              <ArrowLeftRight className="mr-2 h-4 w-4" />
              <span>Switch User</span>
            </DropdownMenuItem>
          )}
          {impersonating && (
            <DropdownMenuItem onClick={() => void revertToAdmin()} className="cursor-pointer text-amber-600 focus:text-amber-600">
              <RotateCcw className="mr-2 h-4 w-4" />
              <span>Revert to Admin</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={logout} className="cursor-pointer text-red-500 focus:text-red-500">
          <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>

    <Dialog open={switchOpen} onOpenChange={setSwitchOpen}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Switch User</DialogTitle>
          <DialogDescription>Select a user account to impersonate for testing or support.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, or role..."
              value={switchSearch}
              onChange={(e) => setSwitchSearch(e.target.value)}
              className="pl-8"
            />
          </div>
          <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
            {loadingUsers ? (
              <div className="py-6 text-center text-sm text-muted-foreground">Loading users...</div>
            ) : filteredSwitchUsers.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">No matching users found.</div>
            ) : (
              filteredSwitchUsers.map((u) => {
                const uRole = typeof u.role === "string" ? u.role : (u.role?.name || "User")
                return (
                  <button
                    key={u.id}
                    type="button"
                    disabled={switchingId === u.id}
                    onClick={() => void handleSwitchUser(u.id)}
                    className="w-full flex items-center justify-between rounded-lg border px-3 py-2 text-left text-sm hover:bg-accent transition-colors disabled:opacity-50"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{u.name}</div>
                      <div className="text-xs text-muted-foreground truncate">{u.email}</div>
                    </div>
                    <Badge variant="secondary" className="shrink-0 ml-2 text-[10px]">{uRole}</Badge>
                  </button>
                )
              })
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
    </>
  )
}
