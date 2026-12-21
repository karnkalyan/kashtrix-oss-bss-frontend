"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { resolveDefaultLandingPath } from "@/lib/default-route"

export default function Home() {
  const router = useRouter()
  const { user, loading, hasPermission } = useAuth()

  useEffect(() => {
    if (loading) return

    if (!user) {
      router.replace("/login")
      return
    }

    const roleName = typeof user.role === "string" ? user.role : (user.role?.name || "")
    const target = resolveDefaultLandingPath(hasPermission, roleName)
    router.replace(target)
  }, [user, loading, router, hasPermission])

  return (
    <div className="flex h-screen items-center justify-center">
      <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  )
}
