"use client"

import { useState } from "react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { InvoicesList } from "@/components/finance/invoices-list"
import { InvoiceFilters, type InvoiceFilterState } from "@/components/finance/invoice-filters"
import { InvoiceSummary } from "@/components/finance/invoice-summary"
import { CreateCustomInvoiceModal } from "@/components/finance/create-custom-invoice-modal"
import { apiRequest } from "@/lib/api"
import { toast } from "react-hot-toast"

export default function InvoicesPage() {
  const [createOpen, setCreateOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [downloading, setDownloading] = useState(false)
  const [filters, setFilters] = useState<InvoiceFilterState>({
    search: "",
    status: "all",
    startDate: "",
    endDate: "",
    datePreset: "all",
  })

  const handleExportCsv = async () => {
    setDownloading(true)
    try {
      let url = `/billing/invoices?page=1&limit=1000`
      if (filters.search.trim()) url += `&search=${encodeURIComponent(filters.search.trim())}`
      if (filters.status !== "all") url += `&status=${encodeURIComponent(filters.status)}`
      if (filters.startDate) url += `&startDate=${encodeURIComponent(filters.startDate)}`
      if (filters.endDate) url += `&endDate=${encodeURIComponent(filters.endDate)}`

      const res = await apiRequest<{ success: boolean; invoices?: any[] }>(url)
      const rows = res?.invoices || []
      if (rows.length === 0) {
        toast.error("No invoices to export for current filters")
        return
      }

      const escapeCsv = (val: any) => {
        const str = String(val ?? "")
        return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
      }

      const headers = ["Invoice ID", "Customer", "Customer ID", "Date", "Package", "Amount", "Status", "Payment Mode"]
      const csvLines = [
        headers.join(","),
        ...rows.map((inv) =>
          [
            inv.invoiceId || inv.id,
            inv.customerName || "",
            inv.customerUniqueId || "",
            inv.date ? new Date(inv.date).toISOString().slice(0, 10) : "",
            inv.packageName || "",
            inv.amount ?? 0,
            inv.status || "",
            inv.paymentMethod || "",
          ]
            .map(escapeCsv)
            .join(",")
        ),
      ]

      const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" })
      const href = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = href
      a.download = `invoices-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(href)
      toast.success(`Exported ${rows.length} invoices`)
    } catch (err: any) {
      toast.error(err?.message || "Failed to export invoices")
    } finally {
      setDownloading(false)
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Invoices & Statements"
          description="Manage customer invoices and payment records"
          actions={[
            { label: "Create Invoice", onClick: () => setCreateOpen(true) },
            { label: downloading ? "Exporting..." : "Export", onClick: handleExportCsv },
          ]}
        />

        <InvoiceSummary />
        <InvoiceFilters
          filters={filters}
          onChange={setFilters}
          onDownload={handleExportCsv}
          downloading={downloading}
          onNewInvoice={() => setCreateOpen(true)}
        />
        <InvoicesList
          key={refreshKey}
          externalFilters={filters}
          onExternalFiltersChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
        />
        <CreateCustomInvoiceModal
          open={createOpen}
          onOpenChange={setCreateOpen}
          onCreated={() => setRefreshKey((k) => k + 1)}
        />
      </div>
    </DashboardLayout>
  )
}
