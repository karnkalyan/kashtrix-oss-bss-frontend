"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import AsteriskDashboard from "@/components/asterisk/AsteriskDashboard"
import YeastarDashboard from "@/components/yeaster/YeasterDashboard"
import { ServicesAPI } from "@/lib/api/service"
import { useAuth } from "@/contexts/AuthContext"
import { Loader2, Phone, RefreshCw } from "lucide-react"

interface ActiveVoipService {
  code: string
  name: string
  category: string
  isEnabled: boolean
  isActive: boolean
  baseUrl?: string
}

export default function VoipPage() {
  const { user } = useAuth()
  const ispId = Number((user as any)?.ispId || 1)
  const [activeService, setActiveService] = useState<ActiveVoipService | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>("")
  const [makeCallModalOpen, setMakeCallModalOpen] = useState(false)

  const loadActiveVoip = async () => {
    setLoading(true)
    setError("")
    try {
      const res = await ServicesAPI.getActiveVoip()
      setActiveService(res?.data || null)
    } catch (err: any) {
      setError(err?.message || "Failed to detect active VoIP service")
      setActiveService(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadActiveVoip()
  }, [])

  const code = String(activeService?.code || "").toUpperCase()
  const title = activeService?.name ? `${activeService.name}` : "VoIP / PBX Service"

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={title}
          description="Manage your active enabled VoIP PBX service, extensions, active calls, and call logs"
          actions={[
            ...(code === "YEASTAR"
              ? [
                  {
                    label: "Make Call",
                    onClick: () => setMakeCallModalOpen(true),
                    variant: "default" as const
                  }
                ]
              : []),
            {
              label: "Configure Service",
              href: "/services",
              variant: "outline" as const
            },
            {
              label: "Refresh",
              onClick: loadActiveVoip,
              variant: "outline" as const
            }
          ]}
          icon={Phone}
        />

        {loading ? (
          <CardContainer title="VoIP / PBX Service">
            <div className="flex items-center gap-2 py-8 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Detecting enabled VoIP service...</span>
            </div>
          </CardContainer>
        ) : code === "ASTERISK" ? (
          <AsteriskDashboard ispId={ispId} />
        ) : code === "YEASTAR" ? (
          <YeastarDashboard
            ispId={ispId}
            makeCallModalOpen={makeCallModalOpen}
            onMakeCallModalChange={setMakeCallModalOpen}
          />
        ) : (
          <CardContainer
            title={activeService ? `${activeService.name} (${activeService.code})` : "No Active VoIP Service"}
            description={
              activeService
                ? "This VoIP service is enabled, and no specialized UI module is loaded for it yet."
                : "Enable and configure a VoIP service (e.g., Asterisk or Yeastar) in Services Catalog."
            }
          >
            <div className="flex flex-col items-start gap-4 py-4">
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex gap-2">
                <Button asChild>
                  <Link href="/services">Go to Services</Link>
                </Button>
                <Button variant="outline" onClick={loadActiveVoip}>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Retry
                </Button>
              </div>
            </div>
          </CardContainer>
        )}
      </div>
    </DashboardLayout>
  )
}
