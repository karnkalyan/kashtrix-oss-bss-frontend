"use client"

import React from "react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { GlobalPaymentGatewaysCard } from "@/components/master-settings/global-payment-gateways-card"

export default function PaymentGatewaysPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Global Payment Gateways"
          description="Configure official live & sandbox API credentials for Stripe, PayPal, Square Up, Razorpay, Apple Pay, Google Pay, Adyen, and InstaPay."
        />
        <GlobalPaymentGatewaysCard />
      </div>
    </DashboardLayout>
  )
}
