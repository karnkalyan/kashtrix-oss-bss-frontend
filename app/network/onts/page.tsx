import { Cpu } from "lucide-react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { OntInventory } from "@/components/fiber/ont-inventory"

export default function OntsPage() {
  return (
    <DashboardLayout>
      <div className="w-full space-y-5">
        <PageHeader
          title="ONU / ONT Inventory"
          description="Live synchronized optical inventory and customer assignment status."
          icon={Cpu}
          breadcrumbs={[
            { label: "Network & Optical Plant", href: "/fiber/map" },
            { label: "ONU / ONT Inventory" },
          ]}
        />
        <OntInventory />
      </div>
    </DashboardLayout>
  )
}
