import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { InventoryLifecycle } from "@/components/inventory/inventory-lifecycle"

export default function InventoryLifecyclePage() {
  return (
    <DashboardLayout>
      <div className="w-full space-y-6">
        <PageHeader 
            title="Hardware Lifecycle Tracking" 
            description="Track movement, assignment, and status of inventory items." 
        />
        <InventoryLifecycle />
      </div>
    </DashboardLayout>
  )
}
