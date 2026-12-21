"use client";

import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { CardContainer } from "@/components/ui/card-container";
import { NotificationEventsSettings } from "@/components/settings/notification-events-settings";

export default function NotificationEventsPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <CardContainer
          title="SMS & Email Event Settings"
          description="Configure automated SMS & Email events (before expiry, on expiry, on renew, new customer, grace period) with deduplication and customer logs"
          gradientColor="#0ea5e9"
        >
          <NotificationEventsSettings />
        </CardContainer>
      </div>
    </DashboardLayout>
  );
}
