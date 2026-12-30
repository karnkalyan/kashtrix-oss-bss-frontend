import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { CustomerProfile } from "@/components/customers/customer-profile"

export default async function CustomerDetailsPage({
  params,
}: {
  params: { id: string }
}) {
  // await params per Next.js requirement
  const { id } = await params

  return (
    <DashboardLayout>
      <CustomerProfile customerId={id} />
    </DashboardLayout>
  )
}
