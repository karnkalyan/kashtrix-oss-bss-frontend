"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { RolePermissionsMatrix } from "@/components/admin/role-permissions-matrix"

interface UserPermissionsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: {
    id: string | number
    name: string
    roleName?: string
  } | null
  onSaved?: () => void
}

export function UserPermissionsDialog({
  open,
  onOpenChange,
  user,
  onSaved,
}: UserPermissionsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl max-h-[92vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>
            User-Wise Permissions{user ? ` — ${user.name}` : ""}
          </DialogTitle>
          <DialogDescription>
            Customize extra or restricted permissions for this user while keeping their assigned role unchanged.
          </DialogDescription>
        </DialogHeader>
        {user && (
          <RolePermissionsMatrix
            selectedUser={{
              id: user.id,
              name: user.name,
              roleName: user.roleName,
            }}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
