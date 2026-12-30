  "use client"

  import { useState, useEffect, useMemo } from "react"
  import { DataTable } from "@/components/ui/data-table"
  import { Pagination } from "@/components/ui/table"
  import type { User } from "@/components/admin/user-management"
  import { Button } from "@/components/ui/button"
  import { Input } from "@/components/ui/input"
  import { Eye, Edit, Trash2, Search, ShieldCheck } from "lucide-react"
  import { Badge } from "@/components/ui/badge"
  import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
  import { format } from "date-fns"

  interface Option {
    label: string
    value: string
  }

  interface UsersListProps {
    users: User[]
    roleOptions: Option[]
    departmentOptions: Option[]
    branchOptions: Option[]
    onView: (user: User) => void
    onEdit: (user: User) => void
    onPermissions?: (user: User) => void
    onDelete: (user: User) => void
    buildAvatarUrl: (avatarPath?: string | null) => string
  }

  export function UsersList({
    users,
    roleOptions,
    departmentOptions,
    branchOptions,
    onView,
    onEdit,
    onPermissions,
    onDelete,
    buildAvatarUrl,
  }: UsersListProps) {
    const [searchTerm, setSearchTerm] = useState("")
    const [currentPage, setCurrentPage] = useState(1)
    const [itemsPerPage, setItemsPerPage] = useState(20)
    const term = searchTerm.toLowerCase()

    const roleToLabel = (value: any) => {
      const str = String(value)
      return roleOptions.find((r) => r.value === str)?.label ?? str
    }

    const deptToLabel = (value: any) => {
      if (value == null) return "-"
      const str = String(value)
      if (!/^\d+$/.test(str)) return str
      return departmentOptions.find((d) => d.value === str)?.label ?? str
    }

    const branchToLabel = (value: any) => {
      if (value == null || value === "") return "-"
      const str = String(value)
      return branchOptions.find((branch) => branch.value === str)?.label ?? str
    }

    const filteredUsers = users.filter((user) => {
      const nameMatch  = user.name?.toLowerCase().includes(term)    ?? false
      const emailMatch = user.email?.toLowerCase().includes(term)   ?? false
      const roleMatch  = roleToLabel(user.role).toLowerCase().includes(term)
      const deptMatch  = deptToLabel(user.department).toLowerCase().includes(term)
      const branchMatch = [
        branchToLabel(user.branchId),
        ...(user.branchNames || []),
      ].join(" ").toLowerCase().includes(term)
      const extMatch = user.yeastarExt?.toLowerCase().includes(term) ?? false
      return nameMatch || emailMatch || roleMatch || deptMatch || branchMatch || extMatch
    })

    useEffect(() => {
      setCurrentPage(1)
    }, [searchTerm, users.length])

    const paginatedUsers = useMemo(() => {
      const start = (currentPage - 1) * itemsPerPage
      return filteredUsers.slice(start, start + itemsPerPage)
    }, [filteredUsers, currentPage, itemsPerPage])
    

    const getInitials = (name: string) =>
      name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()

    const formatDate = (dateString: string) => {
      if (!dateString || dateString === "-") return "-"
      try {
        return format(new Date(dateString), "MMM d, yyyy")
      } catch {
        return dateString
      }
    }

    const columns = [
      {
        key: "user",
        header: "User",
        cell: (user: User) => (
          <div className="flex items-center gap-3">
            <Avatar className="h-9 w-9 border border-border/70">
              {user.avatar && <AvatarImage src={buildAvatarUrl(user.avatar)} alt={user.name} />}
              <AvatarFallback className="bg-primary/10 text-primary font-semibold text-xs">
                {getInitials(user.name)}
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="font-medium text-foreground dark:text-slate-100">{user.name}</div>
              <div className="text-sm text-muted-foreground dark:text-slate-400">{user.email}</div>
            </div>
          </div>
        ),
      },
      {
        key: "role",
        header: "Role",
        cell: (user: User) => {
          const grantedCount = user.userPermissionOverrides?.grantedPermissionIds?.length || 0
          const deniedCount = user.userPermissionOverrides?.deniedPermissionIds?.length || 0
          return (
            <div className="space-y-1 text-foreground dark:text-slate-300">
              <div>{roleToLabel(user.role)}</div>
              {(grantedCount > 0 || deniedCount > 0) && (
                <div className="flex flex-wrap gap-1">
                  {grantedCount > 0 && (
                    <Badge className="text-[10px] px-1.5 py-0 bg-emerald-600 text-white">+{grantedCount} Extra</Badge>
                  )}
                  {deniedCount > 0 && (
                    <Badge variant="destructive" className="text-[10px] px-1.5 py-0">-{deniedCount} Revoked</Badge>
                  )}
                </div>
              )}
            </div>
          )
        },
      },
      {
        key: "department",
        header: "Department",
        cell: (user: User) => <div className="text-foreground dark:text-slate-300">{deptToLabel(user.department)}</div>,
      },
      {
        key: "branch",
        header: "Branch Access",
        cell: (user: User) => (
          <div className="space-y-1 text-foreground dark:text-slate-300">
            <div>{branchToLabel(user.branchId)}</div>
            {(user.branchNames || []).length > 0 && (
              <div className="text-xs text-muted-foreground dark:text-slate-400">
                Also: {(user.branchNames || []).join(", ")}
              </div>
            )}
          </div>
        ),
      },
      {
        key: "yeastarExt",
        header: "VoIP Ext",
        cell: (user: User) => <div className="text-foreground dark:text-slate-300">{user.yeastarExt || "-"}</div>,
      },
      {
        key: "status",
        header: "Status",
        cell: (user: User) => (
          <Badge
            variant={user.status === "active" ? "success" : user.status === "pending" ? "warning" : "destructive"}
            className="capitalize"
          >
            {user.status}
          </Badge>
        ),
      },
      {
        key: "lastLogin",
        header: "Last Login",
        cell: (user: User) => <div className="text-foreground dark:text-slate-300">{formatDate(user.lastLogin)}</div>,
      },
      {
        key: "actions",
        header: "Actions",
        cell: (user: User) => (
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => onView(user)} className="h-8 w-8" title="View User">
              <Eye className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => onEdit(user)} className="h-8 w-8" title="Edit User">
              <Edit className="h-4 w-4" />
            </Button>
            {onPermissions && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onPermissions(user)}
                className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50"
                title="Modify User Permissions"
              >
                <ShieldCheck className="h-4 w-4" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDelete(user)}
              className="h-8 w-8 text-destructive hover:text-destructive/90"
              title="Delete User"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ),
      },
    ]

    return (
      <div className="space-y-4">
        <div className="flex items-center">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search users..."
              className="w-full pl-9 bg-background dark:bg-slate-800/50 border-input dark:border-0 focus-visible:ring-0 text-foreground dark:text-slate-100"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
        <DataTable
          data={paginatedUsers}
          columns={columns}
          emptyState={
            <div className="flex flex-col items-center justify-center p-8 text-center">
              <p className="text-muted-foreground dark:text-slate-400 mb-2">No users found</p>
              <p className="text-sm text-muted-foreground/70 dark:text-slate-500">Try adjusting your search terms</p>
            </div>
          }
        />
        <Pagination
          totalItems={filteredUsers.length}
          itemsPerPage={itemsPerPage}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(size) => {
            setItemsPerPage(size)
            setCurrentPage(1)
          }}
          pageSizeOptions={[10, 20, 50, 100]}
          showPageSizeSelector
          showItemCount
        />
      </div>
    )
  }
