"use client"

import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { DatabaseBackupSettings } from "@/components/master-settings/database-backup-settings"

export default function DatabaseBackupsPage() {
  return (
    <DashboardLayout>
      <div className="w-full px-4 py-6 space-y-6">
        <PageHeader
          title="Database Backups & Recovery Schedule"
          description="Configure automated daily PostgreSQL database backups, retention, email delivery, and on-demand snapshots"
        />
        <DatabaseBackupSettings />
      </div>
    </DashboardLayout>
  )
}
