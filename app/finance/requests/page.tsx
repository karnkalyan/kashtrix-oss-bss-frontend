"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { Loader2 } from "lucide-react"

export default function LegacyFinanceRequestsRedirect() {
  const router = useRouter()

  useEffect(() => {
    router.replace("/inventory/stock-requisition")
  }, [router])

  return (
    <DashboardLayout>
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-sm text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <p>Branch Requests moved to Inventory → Stock Requisition.</p>
        <Link href="/inventory/stock-requisition" className="text-primary underline">
          Open Stock Requisition
        </Link>
      </div>
    </DashboardLayout>
  )
}
