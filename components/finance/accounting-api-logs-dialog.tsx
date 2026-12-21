"use client"

import React, { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { apiRequest } from "@/lib/api"
import { toast } from "react-hot-toast"
import { Copy, Loader2, CheckCircle2, XCircle, Code2 } from "lucide-react"

interface AccountingApiLogsDialogProps {
  orderId: number | null
  invoiceLabel?: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AccountingApiLogsDialog({
  orderId,
  invoiceLabel,
  open,
  onOpenChange,
}: AccountingApiLogsDialogProps) {
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<any>(null)

  useEffect(() => {
    if (!open || !orderId) return
    setLoading(true)
    apiRequest<any>(`/billing/orders/${orderId}/accounting-logs`, { suppressToast: true })
      .then((res) => setData(res?.data || null))
      .catch((err) => {
        toast.error(err?.message || "Failed to load accounting API logs")
        setData(null)
      })
      .finally(() => setLoading(false))
  }, [open, orderId])

  const copyJson = (value: any, label: string) => {
    try {
      navigator.clipboard.writeText(JSON.stringify(value, null, 2))
      toast.success(`${label} copied`)
    } catch {
      toast.error("Failed to copy")
    }
  }

  const logs = Array.isArray(data?.logs) ? data.logs : []

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Code2 className="h-5 w-5 text-primary" />
            Accounting API Logs {invoiceLabel ? `— ${invoiceLabel}` : ""}
          </DialogTitle>
          <DialogDescription>
            Exact endpoint, request payload, and response stored for this invoice.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground gap-2">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading accounting API logs...
          </div>
        ) : !data ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            No accounting log data available for this invoice.
          </div>
        ) : (
          <div className="space-y-4">
            {/* Latest Summary */}
            <div className="rounded-lg border p-3 bg-muted/30 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline">{data.accountingProvider || "N/A"}</Badge>
                  {data.accountingApiEndpoint && (
                    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                      {data.accountingApiEndpoint}
                    </code>
                  )}
                  {data.accountingInvoiceId && (
                    <Badge variant="default">ID #{data.accountingInvoiceId}</Badge>
                  )}
                </div>
                {data.accountingSyncError ? (
                  <Badge variant="destructive" className="gap-1">
                    <XCircle className="h-3 w-3" /> Sync Error
                  </Badge>
                ) : data.accountingInvoiceId ? (
                  <Badge variant="secondary" className="gap-1 text-emerald-600">
                    <CheckCircle2 className="h-3 w-3" /> Synced
                  </Badge>
                ) : null}
              </div>
              {data.accountingSyncError && (
                <div className="text-rose-600 font-medium">{data.accountingSyncError}</div>
              )}
            </div>

            {data.accountingApiPayload && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Request Payload Sent
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => copyJson(data.accountingApiPayload, "Request payload")}
                  >
                    <Copy className="mr-1 h-3 w-3" /> Copy JSON
                  </Button>
                </div>
                <pre className="max-h-64 overflow-auto rounded-lg border bg-slate-950 p-3 text-xs text-slate-100 font-mono">
                  {JSON.stringify(data.accountingApiPayload, null, 2)}
                </pre>
              </div>
            )}

            {data.accountingApiResponse && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Response Received
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => copyJson(data.accountingApiResponse, "Response")}
                  >
                    <Copy className="mr-1 h-3 w-3" /> Copy JSON
                  </Button>
                </div>
                <pre className="max-h-52 overflow-auto rounded-lg border bg-slate-950 p-3 text-xs text-slate-100 font-mono">
                  {JSON.stringify(data.accountingApiResponse, null, 2)}
                </pre>
              </div>
            )}

            {logs.length > 0 && (
              <div className="space-y-2 pt-2 border-t">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  API Attempt History ({logs.length})
                </div>
                <div className="space-y-2">
                  {logs.map((log: any) => (
                    <div key={log.id} className="rounded-lg border p-3 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge variant={log.success ? "default" : "destructive"}>
                            {log.success ? "SUCCESS" : "FAILED"} {log.statusCode ? `(${log.statusCode})` : ""}
                          </Badge>
                          <code className="font-mono text-[11px]">
                            {log.method} {log.endpoint}
                          </code>
                        </div>
                        <span className="text-muted-foreground">
                          {log.createdAt ? new Date(log.createdAt).toLocaleString() : ""}
                        </span>
                      </div>
                      {log.errorMessage && (
                        <div className="text-rose-600">{log.errorMessage}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
