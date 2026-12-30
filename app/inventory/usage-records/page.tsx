import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { ItemUsageRecordsView } from "@/components/inventory/item-usage-records"

export default function InventoryUsageRecordsPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6 px-4 py-6">
        <PageHeader
          title="Items Used Records"
          description="Field staff & branch item usage entries with GPS location, photo proof, and approval-based stock deduction."
          actions={[{ label: "Back to Inventory", href: "/inventory", variant: "outline" }]}
        />
        <ItemUsageRecordsView />
      </div>
    </DashboardLayout>
  )
}
