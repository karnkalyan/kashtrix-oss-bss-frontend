"use client"

import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { NotificationsWhatsAppSettings } from "@/components/master-settings/notifications-whatsapp-settings"

export default function WhatsAppIntegrationPage() {
  return (
    <DashboardLayout>
      <div className="w-full px-4 py-6 space-y-6">
        <PageHeader
          title="WhatsApp Integration & Telemetry Alarms"
          description="Connect Meta Cloud API or WhatsApp Web QR sessions, manage live customer chats, automation rules, and alert rules"
        />
        <NotificationsWhatsAppSettings />
      </div>
    </DashboardLayout>
  )
}
