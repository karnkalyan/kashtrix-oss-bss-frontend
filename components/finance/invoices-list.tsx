"use client"

import React, { useEffect, useState, useCallback } from "react"
import { CardContainer } from "@/components/ui/card-container"
import { StatusBadge } from "@/components/ui/status-badge"
import { MoreHorizontal, FileText, Loader2, Printer, Search, Trash, Plus, ExternalLink, AlertTriangle, Percent, Tag, SlidersHorizontal, CheckCircle2, MinusCircle, Sparkles, Pencil, Check, X } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/contexts/AuthContext"
import { apiRequest } from "@/lib/api"
import { allocateLineDiscountsUI } from "@/lib/discount-calc"
import { toast } from "react-hot-toast"
import { AccountingApiLogsDialog } from "@/components/finance/accounting-api-logs-dialog"
import { InvoiceItemSelector } from "@/components/finance/invoice-item-selector"

const numberToWords = (amount: number) => {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"]
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]
  const toWords = (n: number): string => {
    if (n < 20) return ones[n]
    if (n < 100) return `${tens[Math.floor(n / 10)]} ${ones[n % 10]}`.trim()
    if (n < 1000) return `${ones[Math.floor(n / 100)]} Hundred ${toWords(n % 100)}`.trim()
    if (n < 100000) return `${toWords(Math.floor(n / 1000))} Thousand ${toWords(n % 1000)}`.trim()
    if (n < 10000000) return `${toWords(Math.floor(n / 100000))} Lakh ${toWords(n % 100000)}`.trim()
    return `${toWords(Math.floor(n / 10000000))} Crore ${toWords(n % 10000000)}`.trim()
  }
  return `${toWords(Math.round(amount)) || "Zero"} Only`
}

const getDisplayPaymentMethod = (pm: string): string => {
  if (!pm) return "Payment"
  const raw = String(pm).trim()
  const resellerMatch = raw.match(/^(reseller)\s*-\s*(.+)$/i)
  if (resellerMatch) {
    const inner: string = getDisplayPaymentMethod(resellerMatch[2])
    return `Reseller - ${inner}`
  }
  const cleaned = raw.toUpperCase()
  if (cleaned === "CREDIT") return "Credit"
  if (cleaned.includes("FONEPAY")) return "Fonepay"
  if (cleaned.includes("NEPALPAY")) return "NepalPay"
  if (cleaned.includes("CONNECTIPS")) return "ConnectIPS"
  if (cleaned.includes("IMEPAY") || cleaned.includes("IME_PAY")) return "IME Pay"
  if (cleaned.includes("ESEWA")) return "eSewa"
  if (cleaned.includes("KHALTI")) return "Khalti"
  if (cleaned.includes("EPAY")) return "ePay"
  if (cleaned === "CASH") return "Cash"
  return raw.replaceAll("_", " ")
}

function PrintableInvoice({
  invoice,
  isp,
  addonCharges = [],
  tscPercentage = 10
}: {
  invoice: any
  isp: any
  addonCharges?: any[]
  tscPercentage?: number
}) {
  const tscPct = Number(tscPercentage || 10)
  const isTaxDetailLine = (name?: string | null) => {
    const cleaned = String(name || "").trim().toLowerCase()
    return cleaned === "taxes & vat" || cleaned === "tax & vat" || cleaned === "vat" || cleaned === "tax" || cleaned === "taxes" || /^taxes\s*&\s*vat/i.test(cleaned)
  }
  const isCancelAuditLine = (item: any) => {
    return String(item?.referenceId || "").trim().toUpperCase() === "CANCELLED" || /^cancelled:/i.test(String(item?.itemName || "").trim())
  }
  const actualOrderItems = Array.isArray(invoice?.items)
    ? invoice.items.filter((item: any) => !isTaxDetailLine(item?.itemName) && !isCancelAuditLine(item))
    : []
  const hasConfiguredPackageItems = Array.isArray(invoice?.packageItems) && invoice.packageItems.length > 0
  const configuredByReference = new Map((invoice?.packageItems || []).filter((item: any) => item.referenceId).map((item: any) => [String(item.referenceId).trim().toUpperCase(), item]))
  const isLegacySinglePackageRow =
    actualOrderItems.length === 1 &&
    hasConfiguredPackageItems &&
    !(actualOrderItems[0]?.referenceId && configuredByReference.has(String(actualOrderItems[0].referenceId).trim().toUpperCase())) &&
    (
      (invoice?.packagePrice?.referenceId && String(actualOrderItems[0]?.referenceId || "").trim().toUpperCase() === String(invoice.packagePrice.referenceId).trim().toUpperCase()) ||
      (invoice?.packageName && String(actualOrderItems[0]?.itemName || "").trim().toLowerCase() === String(invoice.packageName).trim().toLowerCase())
    )
  const hasActualOrderItems = actualOrderItems.length > 0 && !isLegacySinglePackageRow
  const items = invoice?.isTrialInvoice
    ? [{ itemName: invoice?.packageName || "Trial Package", description: "Trial subscription", referenceId: null, itemPrice: 0, isTaxable: false, isTscApplicable: false }]
    : hasActualOrderItems
    ? actualOrderItems.map((item: any) => {
        const refKey = item.referenceId ? String(item.referenceId).trim().toUpperCase() : ""
        const configured: any = refKey ? configuredByReference.get(refKey) : null
        const isExtraAdjustment = refKey === "ADJUSTMENT" || (hasConfiguredPackageItems && !configured && !refKey && Number(item.itemPrice || 0) > 0)
        return {
          ...item,
          isTaxable: isExtraAdjustment ? false : (configured ? (configured.isTaxable !== false && configured.IsTaxable !== false) : (item.isTaxable !== false)),
          isTscApplicable: isExtraAdjustment ? false : (configured ? (configured.isTscApplicable === true || configured.IsExcisable === true) : (item.isTscApplicable === true || (Number(item.itemPrice || 0) > 0 && /internet/i.test(String(item.itemName || ""))))),
        }
      })
    : hasConfiguredPackageItems
    ? invoice.packageItems.map((item: any) => ({
        id: `package-${item.id}`,
        itemName: item.name || "Package item",
        description: item.description || item.name || "Package item",
        referenceId: item.referenceId,
        itemPrice: Number(item.amount || 0),
        isTaxable: item.isTaxable !== false,
        isTscApplicable: item.isTscApplicable === true,
      }))
    : [{ itemName: "Internet", referenceId: null, itemPrice: Number(invoice?.amount || 0), isTaxable: true, isTscApplicable: invoice?.isTscApplicable || false }]
  
  const itemsSum = items.reduce((sum: number, item: any) => sum + Number(item.itemPrice || 0), 0)
  const invoiceTotalAmount = Number(invoice?.amount || 0)
 
  let subtotal = 0
  let totalTsc = 0
  let taxableAmount = 0
  let vat = 0
  let total = 0
  let displayItems: any[] = []
 
  const findAddonConfig = (refId: string) => {
    if (!refId) return null
    const cleanRefId = String(refId).toUpperCase().trim()
    let found = addonCharges.find(a => String(a.referenceId || a.ReferenceId || '').toUpperCase().trim() === cleanRefId)
    if (found) return found
    const cleanCode = cleanRefId.startsWith('INT-') ? cleanRefId.substring(4) : cleanRefId
    found = addonCharges.find(a => {
      const isForPkg = a.forPackageCreation === true || a.ForPackageCreation === true
      const aCode = String(a.code || a.Code || '').toUpperCase().trim()
      return isForPkg && cleanCode.startsWith(aCode)
    })
    return found || null
  }

  const isLegacy = !invoice?.isTrialInvoice && !hasActualOrderItems && !hasConfiguredPackageItems && Math.abs(itemsSum - invoiceTotalAmount) < 1

  if (isLegacy) {
    total = invoiceTotalAmount
    const tscFactor = invoice?.isTscApplicable ? (tscPct / 100) : 0
    const baseAmount = total / ((1 + tscFactor) * 1.13)
    totalTsc = Math.round(baseAmount * tscFactor * 100) / 100
    taxableAmount = Math.round(baseAmount * (1 + tscFactor) * 100) / 100
    vat = Math.round(taxableAmount * 0.13 * 100) / 100
    subtotal = Math.round((total - totalTsc - vat) * 100) / 100

    displayItems = items.map((item: any) => {
      const itemPrice = Number(item.itemPrice || 0)
      const addon = item.referenceId ? findAddonConfig(item.referenceId) : null
      const itemIsTsc = addon
        ? (addon.isTscApplicable === true || addon.IsExcisable === true)
        : (invoice?.isTscApplicable || false)
      const itemTscFactor = itemIsTsc ? (tscPct / 100) : 0
      const itemPreTax = itemPrice / ((1 + itemTscFactor) * 1.13)
      return {
        ...item,
        preTaxPrice: itemPreTax
      }
    })
  } else {
    displayItems = items.map((item: any) => {
      const price = Number(item.itemPrice || 0)
      let isTaxable = true
      let isTscApplicable = false

      if (hasActualOrderItems || hasConfiguredPackageItems) {
        isTaxable = item.isTaxable !== false
        isTscApplicable = item.isTscApplicable === true
      } else if (item.referenceId) {
        const addon = findAddonConfig(item.referenceId)
        if (addon) {
          isTaxable = addon.isTaxable !== false && addon.IsTaxable !== false
          isTscApplicable = addon.isTscApplicable === true || addon.IsExcisable === true
        } else {
          isTaxable = true
          isTscApplicable = invoice?.isTscApplicable || false
        }
      } else {
        isTaxable = true
        isTscApplicable = false
      }

      const itemTsc = isTscApplicable ? (price * tscPct) / 100 : 0

      return {
        ...item,
        preTaxPrice: price,
        isTaxable,
        isTscApplicable,
        itemTsc
      }
    })

    subtotal = displayItems.reduce((sum: number, item: any) => sum + item.preTaxPrice, 0)
    totalTsc = displayItems.reduce((sum: number, item: any) => sum + item.itemTsc, 0)
    taxableAmount = displayItems.reduce((sum: number, item: any) => {
      if (item.isTaxable) {
        return sum + item.preTaxPrice + item.itemTsc
      }
      return sum
    }, 0)
    vat = Math.round(taxableAmount * 0.13 * 100) / 100
    total = Math.round((subtotal + totalTsc + vat) * 100) / 100
  }

  const grossSubtotal = displayItems.filter((i: any) => Number(i.preTaxPrice) > 0).reduce((sum: number, item: any) => sum + Number(item.preTaxPrice), 0)
  const discountTotal = displayItems.filter((i: any) => Number(i.preTaxPrice) < 0).reduce((sum: number, item: any) => sum + Math.abs(Number(item.preTaxPrice)), 0)
  const positiveDisplayItems = displayItems.filter((i: any) => Number(i.preTaxPrice) >= 0 && String(i.referenceId || "").toUpperCase() !== "DISCOUNT")
  const printAlloc = allocateLineDiscountsUI(
    positiveDisplayItems.map((it: any) => ({
      ...it,
      total: Number(it.preTaxPrice || 0),
      discountAmount: Number(it.discountAmount || 0),
    })),
    discountTotal,
    tscPct
  )
  if (discountTotal > 0 && !isLegacy) {
    subtotal = printAlloc.subTotal
    totalTsc = printAlloc.tscTotal
    taxableAmount = printAlloc.taxableAmount
    vat = printAlloc.vatAmount
    total = Number(invoice?.amount ?? printAlloc.netTotal)
  }

  const printedAt = new Date()

  return (
    <div id="printable-invoice" className="printable-invoice relative mx-auto bg-white p-5 text-black">
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
        <div className="-rotate-45 text-6xl font-bold tracking-widest text-slate-300/50">COPY OF ORIGINAL</div>
      </div>
      <div className="relative border-2 border-black p-3">
        <div className="grid grid-cols-[1fr_auto] gap-4">
          <div className="text-center">
            <div className="text-xl font-bold">{isp?.companyName || isp?.name || "ISP"}</div>
            <div className="text-sm font-semibold">{isp?.address || "Address"}</div>
            <div className="text-sm font-semibold">
              Tel: {isp?.phoneNumber || "-"} {isp?.masterEmail ? ` Email: ${isp.masterEmail}` : ""}
            </div>
          </div>
          <div className="text-right text-sm">
            <div>Transaction Date:</div>
            <div>{new Date(invoice?.date || Date.now()).toLocaleString()}</div>
            <div className="mt-4">Copy of Original 1</div>
            <div className="mt-4">Reprint Date:</div>
            <div>{printedAt.toLocaleString()}</div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 items-start">
          <div>
            <div className="font-bold">TPIN</div>
            <div className="mt-1 inline-flex border border-black font-mono text-sm">
              {String(isp?.panNo || "000000000").split("").map((digit: string, index: number) => (
                <span key={index} className="border-r border-black px-1 last:border-r-0">{digit}</span>
              ))}
            </div>
          </div>
          <div className="text-center text-3xl font-bold">{invoice?.status === "cancelled" || invoice?.isCancelled ? "CANCELLED INVOICE" : "INVOICE"}</div>
          <div className="text-right text-xl">Invoice No.: <span className="text-2xl font-semibold">{invoice?.invoiceId}</span></div>
        </div>
        {(invoice?.status === "cancelled" || invoice?.isCancelled) && (
          <div className="mt-4 border-2 border-red-700 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
            Cancellation Reason: {invoice?.cancelNote || "Cancelled by administrator"}
          </div>
        )}

        <div className="mt-8 grid grid-cols-2 gap-6 text-sm">
          <div className="grid grid-cols-[110px_1fr] gap-y-2">
            <div className="font-bold">Username:</div><div>{invoice?.customerId || "-"}</div>
            <div className="font-bold">Address:</div><div>{invoice?.customerAddress || "-"}</div>
            <div className="font-bold">TPIN</div><div>{invoice?.customerPan || "-"}</div>
          </div>
          <div className="grid grid-cols-[160px_1fr] gap-y-2">
            <div className="font-bold">Subscriber&apos;s Name:</div><div>{invoice?.customer || "-"}</div>
            <div className="font-bold">Tel:</div><div>{invoice?.customerPhone || "-"}</div>
          </div>
        </div>

        {invoice?.packageStart && invoice?.packageEnd && (
          <div className="mt-4 text-sm font-semibold">
            Effective from {invoice.packageStart} to {invoice.packageEnd} - {invoice.planName || invoice.packageName || "Internet"}
          </div>
        )}

        <table className="mt-8 w-full border-collapse text-sm">
          <thead>
            <tr>
              {["S.N", "HS Code", "Particulars", "Description", "Qty", "Rate", ...(discountTotal > 0 ? ["Discount"] : []), "Amount (Rs.)"].map((head) => (
                <th key={head} className="border border-black p-1 text-left">{head}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(discountTotal > 0 ? printAlloc.lines : positiveDisplayItems).map((item: any, index: number) => {
              const rateVal = Number(item.rate ?? item.preTaxPrice ?? 0)
              const discVal = Number(item.lineDiscount || 0)
              const amountVal = discountTotal > 0 ? Number(item.discountedTotal ?? (rateVal - discVal)) : rateVal
              const normPkg = (s?: string) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "")
              const itemNorm = normPkg(item.itemName)
              const isPkgNameItem = Boolean(
                itemNorm && (
                  (invoice?.packageName && itemNorm === normPkg(invoice.packageName)) ||
                  (invoice?.planName && itemNorm === normPkg(invoice.planName))
                )
              )
              const isInternet = !item.referenceId || item.itemName?.toUpperCase().includes('INTERNET') || isPkgNameItem;
              const displayParticulars = isPkgNameItem ? "Internet" : (item.itemName || "Internet");
              const itemDesc = isInternet && invoice?.packageStart && invoice?.packageEnd
                ? `INTERNET CHARGE FOR ${invoice.planName || invoice.packageName || "Internet"} EFFECTIVE FROM ${invoice.packageStart} TO ${invoice.packageEnd}`
                : (item.description || item.itemName || "Internet service package");

              return (
                <tr key={item.id || index}>
                  <td className="border-x border-black p-1 align-top">{index + 1}</td>
                  <td className="border-x border-black p-1 align-top"></td>
                  <td className="border-x border-black p-1 align-top">{displayParticulars}</td>
                  <td className="border-x border-black p-1 align-top">{itemDesc}</td>
                  <td className="border-x border-black p-1 align-top">1</td>
                  <td className="border-x border-black p-1 text-right align-top">{rateVal.toFixed(2)}</td>
                  {discountTotal > 0 && (
                    <td className="border-x border-black p-1 text-right align-top">{discVal > 0 ? discVal.toFixed(2) : "-"}</td>
                  )}
                  <td className="border-x border-black p-1 text-right align-top">{amountVal.toFixed(2)}</td>
                </tr>
              )
            })}
            <tr><td colSpan={discountTotal > 0 ? 8 : 7} className="h-10 border-x border-b border-black"></td></tr>
          </tbody>
        </table>

        <div className="grid grid-cols-[1fr_1.6fr]">
          <div className="border-x border-b border-black p-5">
            <div className="font-bold underline">Payment Mode#</div>
            <div className="mt-3 font-semibold text-xs">
              <div>
                {invoice?.status === "paid" || invoice?.status === "credit" || invoice?.isCredit || String(invoice?.paymentMethod || "").toUpperCase().includes("CREDIT")
                  ? getDisplayPaymentMethod(invoice?.paymentMethod || "Credit")
                  : "Unpaid"}
              </div>
              {invoice?.status === "paid" && invoice?.paymentTransactionCode && (
                <div className="mt-1 font-mono text-[10px] text-slate-700 font-normal">
                  Txn ID: {invoice.paymentTransactionCode}
                </div>
              )}
            </div>
          </div>
          <table className="border-collapse text-sm">
            <tbody>
              {[
                ["Total", grossSubtotal > 0 && discountTotal > 0 ? grossSubtotal : subtotal],
                ["Discount", discountTotal],
                ["TSC", totalTsc],
                ["Taxable Amount", taxableAmount],
                ["Vat 13 %", vat],
                ["Total Amount", total],
              ].map(([label, value]) => (
                <tr key={String(label)}>
                  <td className="border-b border-r border-black p-1 text-right">{label}</td>
                  <td className="w-36 border-b border-r border-black p-1 text-right">{Number(value).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 flex items-end justify-between text-sm">
          <div>In Words : {numberToWords(total)}</div>
          <div className="w-72 text-center">
            <div className="border-b border-slate-400 pb-1">{invoice?.paymentMethod ? getDisplayPaymentMethod(invoice.paymentMethod) : "Payment"}</div>
            <div className="mt-1">For {isp?.companyName || isp?.name || "ISP"}</div>
          </div>
        </div>
        <div className="mt-8 text-sm">Note: This is a pdf copy of computer generated invoice.</div>
      </div>
    </div>
  )
}

function PrintableReceipt({
  invoice,
  isp
}: {
  invoice: any
  isp: any
  addonCharges?: any[]
  tscPercentage?: number
}) {
  const amount = Number(invoice?.amount || 0)
  const paymentMethod = invoice?.paymentMethod ? getDisplayPaymentMethod(invoice.paymentMethod) : "Cash"
  const receiptNumber = `REC-${invoice?.invoiceId || invoice?.id || ""}`

  return (
    <div id="printable-receipt" className="printable-receipt relative mx-auto bg-white p-5 text-black">
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
        <div className="-rotate-45 text-5xl font-bold tracking-widest text-slate-300/30">CASH RECEIPT</div>
      </div>
      <div className="receipt-shell relative mx-auto max-h-[400px] max-w-3xl overflow-hidden border-2 border-black p-4">
        <div className="receipt-header text-center border-b border-black pb-3">
          <div className="text-xl font-bold">{isp?.companyName || isp?.name || "Kisan Net Pvt Ltd"}</div>
          <div className="text-xs font-semibold">{isp?.address || "Address"}</div>
          <div className="text-xs font-semibold">
            Tel: {isp?.phoneNumber || "-"} | Email: {isp?.masterEmail || "-"}
          </div>
          <div className="text-xs font-bold mt-1">TPIN/PAN: {isp?.panNo || "000000000"}</div>
          <div className="text-lg font-bold mt-2 uppercase tracking-wide">Cash Receipt</div>
        </div>

        <div className="receipt-meta mt-2 flex justify-between border-b border-black pb-2 text-xs">
          <div><span className="font-bold">Receipt No.:</span> {receiptNumber}</div>
          <div><span className="font-bold">Date:</span> {new Date(invoice?.date || Date.now()).toLocaleDateString()}</div>
        </div>

        <div className="receipt-body space-y-2 py-3 text-sm leading-6">
          <p>
            Received with thanks from <span className="receipt-line inline-block min-w-64 border-b border-black px-2 font-semibold">{invoice?.customer || ""}</span>
            <span className="ml-2 text-sm">(Subscriber ID: {invoice?.customerId || "____________"})</span>
          </p>
          <p>
            the sum of <span className="receipt-line receipt-line-wide inline-block min-w-96 border-b border-black px-2 font-semibold">{numberToWords(amount)}</span>
          </p>
          <p>
            as <span className="receipt-line receipt-line-short inline-block min-w-32 border-b border-black px-2">&nbsp;</span> part / full payment against order / bill / subscription for
            <span className="receipt-line ml-2 inline-block min-w-56 border-b border-black px-2 font-semibold">{invoice?.packageName || ""}</span>.
          </p>
          <p>
            Paid in cash / by cheque no. <span className="receipt-line inline-block min-w-48 border-b border-black px-2 font-semibold">{paymentMethod}</span>
            <span className="ml-2">against</span> <span className="receipt-line inline-block min-w-48 border-b border-black px-2 font-semibold">subscription charge</span>.
          </p>

          <div className="flex items-center gap-3 pt-1 text-base font-bold">
            <span>Amount:</span>
            <span className="receipt-amount inline-block min-w-64 border-2 border-black px-3 py-1">NPR {amount.toLocaleString("en-NP", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
        </div>

        <div className="receipt-footer mt-4 flex items-end justify-between text-xs">
          <div>
            <div>
              <span className="font-semibold">Payment mode:</span> {paymentMethod}
              {invoice?.paymentTransactionCode && (
                <div className="mt-1 font-mono text-[10px] text-slate-700">Txn ID: {invoice.paymentTransactionCode}</div>
              )}
            </div>
            <div className="mt-4">Remarks: <span className="receipt-line receipt-line-wide inline-block min-w-72 border-b border-black">&nbsp;</span></div>
          </div>
          <div className="w-48 border-t border-black pt-2 text-center">
            Received by
          </div>
        </div>
      </div>
    </div>
  )
}

export function InvoicesList({
  externalFilters,
  onExternalFiltersChange,
}: {
  externalFilters?: {
    search?: string
    status?: string
    startDate?: string
    endDate?: string
  }
  onExternalFiltersChange?: (patch: { search?: string; status?: string }) => void
} = {}) {
  const { user, hasPermission } = useAuth()
  const currentRoleLower = String(typeof user?.role === "string" ? user.role : (user?.role as any)?.name || "").toLowerCase()
  const isAdminUser = ["administrator", "admin", "isp_admin", "super_admin", "super admin", "global admin", "global_admin"].includes(currentRoleLower)
  const isAdminOrGlobal = isAdminUser || currentRoleLower === "global manager" || currentRoleLower === "global support" || currentRoleLower === "global_support" || currentRoleLower.startsWith("global ") || currentRoleLower.startsWith("global_")
  const canViewAccountingUrl = isAdminOrGlobal || hasPermission("billing_view_accounting_url")
  const [apiLogsTarget, setApiLogsTarget] = useState<{ orderId: number; label: string } | null>(null)
  const canCancelInvoice = isAdminUser || hasPermission("finance_cancel_invoice") || hasPermission("sub_revert_cancel_invoice")
  const canEditPaidInvoiceItems = isAdminUser || hasPermission("finance_edit_paid_invoice_items")
  const canEnableDiscount =
    isAdminUser ||
    hasPermission("finance_enable_discount_in_invoice") ||
    hasPermission("finance_discount_up_to_50") ||
    hasPermission("finance_discount_up_to_60") ||
    hasPermission("finance_discount_up_to_70") ||
    hasPermission("finance_discount_up_to_80") ||
    hasPermission("finance_discount_up_to_90") ||
    hasPermission("finance_discount_100_no_invoice")
  const maxAllowedDiscountPct = isAdminUser
    ? 100
    : hasPermission("finance_discount_100_no_invoice")
    ? 100
    : hasPermission("finance_discount_up_to_90")
    ? 90
    : hasPermission("finance_discount_up_to_80")
    ? 80
    : hasPermission("finance_discount_up_to_70")
    ? 70
    : hasPermission("finance_discount_up_to_60")
    ? 60
    : hasPermission("finance_discount_up_to_50")
    ? 50
    : hasPermission("finance_enable_discount_in_invoice")
    ? 49.99
    : 0

  const [loading, setLoading] = useState(true)
  const [invoices, setInvoices] = useState<any[]>([])
  const [cancelTargetInvoice, setCancelTargetInvoice] = useState<any | null>(null)
  const [cancelReason, setCancelReason] = useState("")
  const [cancelReleaseInvoiceNo, setCancelReleaseInvoiceNo] = useState(true)
  const [cancelSubmitting, setCancelSubmitting] = useState(false)
  const [cancelPreview, setCancelPreview] = useState<any | null>(null)
  const [cancelDeductionAmount, setCancelDeductionAmount] = useState<string>("0")
  const [cancelRefundableAmount, setCancelRefundableAmount] = useState<string>("0")
  const [cancelAdjustNextDates, setCancelAdjustNextDates] = useState(true)
  const [cancelNextStartDate, setCancelNextStartDate] = useState("")
  const [cancelNextEndDate, setCancelNextEndDate] = useState("")
  const [cancelRestoreOrderId, setCancelRestoreOrderId] = useState<string>("")

  const toNepalDateInput = (val: any): string => {
    if (!val) return ""
    const d = new Date(val)
    if (Number.isNaN(d.getTime())) return ""
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kathmandu",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(d)
    } catch {
      return d.toISOString().slice(0, 10)
    }
  }

  useEffect(() => {
    if (!cancelTargetInvoice?.id) {
      setCancelPreview(null)
      setCancelDeductionAmount("0")
      setCancelRefundableAmount("0")
      setCancelAdjustNextDates(true)
      setCancelNextStartDate("")
      setCancelNextEndDate("")
      setCancelRestoreOrderId("")
      return
    }
    let alive = true
    apiRequest<any>(`/billing/orders/${cancelTargetInvoice.id}/cancel-preview`)
      .then((res) => {
        if (!alive) return
        setCancelPreview(res)
        const orig = Number(res?.originalDeducted || 0)
        const orderTot = Number(res?.orderTotal || cancelTargetInvoice?.amount || 0)
        const maxBase = orig > 0 ? orig : orderTot
        const sugDed = Math.min(maxBase, Math.max(0, Number(res?.suggestedDeduction ?? 0)))
        const sugRef = Math.max(0, Math.round((maxBase - sugDed) * 100) / 100)
        setCancelDeductionAmount(String(sugDed))
        setCancelRefundableAmount(String(sugRef))
        if (res?.defaultPreviousOrderId) {
          setCancelRestoreOrderId(String(res.defaultPreviousOrderId))
        } else if (Array.isArray(res?.previousActiveOrders) && res.previousActiveOrders.length > 0) {
          setCancelRestoreOrderId(String(res.previousActiveOrders[0].id))
        } else {
          setCancelRestoreOrderId("NONE")
        }
        if (res?.nextActiveOrder) {
          setCancelAdjustNextDates(true)
          setCancelNextStartDate(toNepalDateInput(res.nextActiveOrder.suggestedStart || res.nextActiveOrder.currentPackageStart))
          setCancelNextEndDate(toNepalDateInput(res.nextActiveOrder.suggestedEnd || res.nextActiveOrder.currentPackageEnd))
        } else {
          setCancelNextStartDate("")
          setCancelNextEndDate("")
        }
      })
      .catch(() => {
        if (!alive) return
        setCancelPreview(null)
        setCancelDeductionAmount("0")
        setCancelRefundableAmount("0")
        setCancelNextStartDate("")
        setCancelNextEndDate("")
        setCancelRestoreOrderId("")
      })
    return () => { alive = false }
  }, [cancelTargetInvoice?.id])
  const [search, setSearch] = useState(externalFilters?.search ?? "")
  const [debouncedSearch, setDebouncedSearch] = useState(externalFilters?.search ?? "")
  const [status, setStatus] = useState(externalFilters?.status ?? "all")
  const [page, setPage] = useState(1)

  useEffect(() => {
    if (externalFilters?.search !== undefined && externalFilters.search !== search) {
      setSearch(externalFilters.search)
      setPage(1)
    }
  }, [externalFilters?.search])

  useEffect(() => {
    if (externalFilters?.status !== undefined && externalFilters.status !== status) {
      setStatus(externalFilters.status)
      setPage(1)
    }
  }, [externalFilters?.status])

  useEffect(() => {
    setPage(1)
  }, [externalFilters?.startDate, externalFilters?.endDate])
  const [totalPages, setTotalPages] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [jumpPageInput, setJumpPageInput] = useState("1")
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null)
  const [paymentInvoice, setPaymentInvoice] = useState<any>(null)
  const [paymentInvoiceNumber, setPaymentInvoiceNumber] = useState("")
  const [paymentSubmitting, setPaymentSubmitting] = useState(false)
  const [isp, setIsp] = useState<any>(null)
  const [adjustingInvoice, setAdjustingInvoice] = useState<any>(null)
  const [discountingInvoice, setDiscountingInvoice] = useState<any>(null)
  const [discountType, setDiscountType] = useState<"percentage" | "flat">("percentage")
  const [discountValue, setDiscountValue] = useState("")
  const [discountReason, setDiscountReason] = useState("")
  const [discountTargetItemId, setDiscountTargetItemId] = useState<string>("all")
  const [discountSubmitting, setDiscountSubmitting] = useState(false)
  const [newItemName, setNewItemName] = useState("")
  const [newItemPrice, setNewItemPrice] = useState("")
  const [newItemRef, setNewItemRef] = useState<string | null>(null)
  const [adjustmentSubmitting, setAdjustmentSubmitting] = useState(false)
  const [editingItemId, setEditingItemId] = useState<number | null>(null)
  const [editingItemName, setEditingItemName] = useState("")
  const [editingItemPrice, setEditingItemPrice] = useState("")
  const [addonCharges, setAddonCharges] = useState<any[]>([])
  const [tscPercentage, setTscPercentage] = useState(10)
  const [paymentMethods, setPaymentMethods] = useState<any[]>([])
  const [newPaymentMethodId, setNewPaymentMethodId] = useState("")
  const [dialogView, setDialogView] = useState<"invoice" | "receipt">("invoice")
  const [accountingSyncingId, setAccountingSyncingId] = useState<number | null>(null)
  const [accountingRepushingId, setAccountingRepushingId] = useState<number | null>(null)
  const [billingSyncingId, setBillingSyncingId] = useState<number | null>(null)
  const [creditMarkingId, setCreditMarkingId] = useState<number | null>(null)
  const [accountingStatus, setAccountingStatus] = useState<string>("all")

  const fetchInvoices = useCallback(async () => {
    setLoading(true)
    try {
      let url = `/billing/invoices?page=${page}&limit=${pageSize}`
      if (debouncedSearch.trim()) url += `&search=${encodeURIComponent(debouncedSearch.trim())}`
      if (status !== "all") url += `&status=${status}`
      if (accountingStatus !== "all") url += `&accountingStatus=${encodeURIComponent(accountingStatus)}`
      if (externalFilters?.startDate) url += `&startDate=${encodeURIComponent(externalFilters.startDate)}`
      if (externalFilters?.endDate) url += `&endDate=${encodeURIComponent(externalFilters.endDate)}`
      
      const res = await apiRequest(url)
      if (res.success) {
        setInvoices(res.invoices)
        const nextTotalPages = Math.max(1, Number(res.pagination?.totalPages || 1))
        const nextTotalItems = Number(res.pagination?.total ?? (Array.isArray(res.invoices) ? res.invoices.length : 0))
        setTotalPages(nextTotalPages)
        setTotalItems(nextTotalItems)
        setJumpPageInput(String(page))
      }
    } catch (err) {
      console.error("Failed to fetch invoices:", err)
      toast.error("Failed to load invoices")
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, debouncedSearch, status, accountingStatus, externalFilters?.startDate, externalFilters?.endDate])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 350)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    fetchInvoices()
  }, [fetchInvoices])

  useEffect(() => {
    apiRequest<any>("/isp/active")
      .then((response) => setIsp(response?.data || response?.isp || response))
      .catch(() => setIsp(null))

    apiRequest<any[]>("/extra-charges")
      .then((data) => setAddonCharges(Array.isArray(data) ? data : []))
      .catch((err) => console.error("Failed to load extra charges:", err))

    apiRequest<Record<string, string>>("/settings")
      .then((data) => {
        if (data && data.tscPercentage) {
          setTscPercentage(Number(data.tscPercentage))
        }
      })
      .catch((err) => console.error("Failed to load settings:", err))

    apiRequest<any[]>("/billing/payment-methods?enabled=true")
      .then((data) => setPaymentMethods(Array.isArray(data) ? data : []))
      .catch((err) => console.error("Failed to load payment methods:", err))
  }, [])

  const openMarkPaid = (invoice: any) => {
    setPaymentInvoice(invoice)
    setPaymentInvoiceNumber(invoice.invoiceId?.startsWith("INV-") ? "" : invoice.invoiceId || "")
    const defaultPm = paymentMethods.find(p => p.isDefault)
    setNewPaymentMethodId(defaultPm ? String(defaultPm.id) : (paymentMethods[0] ? String(paymentMethods[0].id) : "CASH"))
  }

  const openInvoiceDetails = (invoice: any) => {
    setSelectedInvoice(invoice)
    setDialogView("invoice")
  }

  const handleMarkPaid = async () => {
    if (!paymentInvoice || !paymentInvoiceNumber.trim()) {
      toast.error("Invoice number is required")
      return
    }
    try {
      setPaymentSubmitting(true)
      toast.loading("Processing payment...", { id: "payment" })
      
      const body: any = {
        orderId: paymentInvoice.id,
        invoiceId: paymentInvoiceNumber.trim(),
        amount: paymentInvoice.amount
      }
      const numericId = Number(newPaymentMethodId)
      if (!isNaN(numericId)) {
        body.paymentMethodId = numericId
        const pm = paymentMethods.find(p => p.id === numericId)
        body.paymentMethod = pm ? pm.code : "CASH"
      } else {
        body.paymentMethod = newPaymentMethodId || "CASH"
      }

      await apiRequest("/billing/pay", {
        method: "POST",
        body: JSON.stringify(body)
      })
      toast.success("Payment recorded successfully", { id: "payment" })
      setPaymentInvoice(null)
      setPaymentInvoiceNumber("")
      fetchInvoices()
    } catch (err: any) {
      toast.error(err.message || "Failed to record payment", { id: "payment" })
    } finally {
      setPaymentSubmitting(false)
    }
  }

  const handleSendToAccounting = async (invoice: any) => {
    try {
      setAccountingSyncingId(invoice.id)
      toast.loading("Sending sales invoice to accounting...", { id: "accounting-sync" })
      await apiRequest(`/billing/invoices/${invoice.id}/sync-accounting`, { method: "POST" })
      toast.success("Sales invoice created in accounting", { id: "accounting-sync" })
      await fetchInvoices()
    } catch (error: any) {
      toast.error(error.message || "Failed to send invoice to accounting", { id: "accounting-sync" })
    } finally {
      setAccountingSyncingId(null)
    }
  }

  const handleRepushToAccounting = async (invoice: any) => {
    if (!invoice?.id || !invoice?.accountingInvoiceId) return
    try {
      setAccountingRepushingId(invoice.id)
      toast.loading("Updating synced invoice in accounting...", { id: "accounting-repush" })
      const res = await apiRequest<{ success?: boolean; results?: Array<{ success?: boolean; error?: string }> }>(
        "/secure-settings/accounting/revalidate",
        {
          method: "POST",
          body: JSON.stringify({
            orderId: invoice.id,
            accountingInvoiceId: invoice.accountingInvoiceId,
            apiPath: "/api/v1/update-sales-invoices",
            method: "POST"
          })
        }
      )
      const firstResult = res?.results?.[0]
      if (firstResult && firstResult.success === false) {
        throw new Error(firstResult.error || "Failed to update accounting invoice")
      }
      toast.success(`Updated Accounting #${invoice.accountingInvoiceId}`, { id: "accounting-repush" })
      await fetchInvoices()
    } catch (error: any) {
      toast.error(error?.message || "Failed to update invoice in accounting", { id: "accounting-repush" })
    } finally {
      setAccountingRepushingId(null)
    }
  }

  const handleMarkAsCredit = async (invoice: any) => {
    try {
      setCreditMarkingId(invoice.id)
      toast.loading("Marking invoice as Credit & syncing to accounting...", { id: "mark-credit" })
      await apiRequest(`/billing/invoices/${invoice.id}/mark-credit`, { method: "POST" })
      toast.success("Marked as Credit invoice & synced to accounting", { id: "mark-credit" })
      await fetchInvoices()
    } catch (error: any) {
      toast.error(error.message || "Failed to mark invoice as credit", { id: "mark-credit" })
    } finally {
      setCreditMarkingId(null)
    }
  }

  const handleSyncBilling = async (invoice: any) => {
    try {
      setBillingSyncingId(invoice.id)
      toast.loading("Syncing billing, plan, status & expiration...", { id: "billing-sync" })
      await apiRequest(`/billing/orders/${invoice.id}/sync-billing`, { method: "POST" })
      toast.success("Customer status, package, expiration & RADIUS synced", { id: "billing-sync" })
      await fetchInvoices()
    } catch (error: any) {
      toast.error(error.message || "Failed to sync billing", { id: "billing-sync" })
    } finally {
      setBillingSyncingId(null)
    }
  }

  const formatNpr = (val: number) => {
    return new Intl.NumberFormat("en-NP", { style: "currency", currency: "NPR", maximumFractionDigits: 0 }).format(val)
  }

  const printInvoice = () => {
    const printTarget = dialogView === "invoice" ? "printable-invoice" : "printable-receipt"
    const el = document.getElementById(printTarget)
    if (!el) return
    const printWindow = window.open("", "_blank", "width=1100,height=800")
    if (!printWindow) return
    printWindow.document.write(`<!DOCTYPE html><html><head><title>${dialogView === "invoice" ? "Invoice" : "Receipt"} - ${selectedInvoice?.invoiceId || ""}</title><style>
      @page { size: A4 portrait; margin: ${dialogView === "invoice" ? "6mm" : "5mm"}; }
      * { margin: 0; padding: 0; box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      body { font-family: system-ui, -apple-system, sans-serif; background: white; color: black; }
      .printable-invoice, .printable-receipt { position: relative; width: 100%; max-width: 100%; background: white; padding: 20px; color: black; }
      .printable-receipt { width: 100%; padding: 0; break-inside: avoid; page-break-inside: avoid; }
      .receipt-shell { position: relative; width: 100%; max-width: 190mm; height: 88mm !important; max-height: 88mm !important; margin: 0 auto; overflow: hidden; break-inside: avoid; page-break-inside: avoid; border: 1.5px solid #000; padding: 4mm 5mm !important; }
      .receipt-header { text-align: center; border-bottom: 1px solid #000; padding-bottom: 2mm; line-height: 1.15; }
      .receipt-header .text-xl { font-size: 16px; }
      .receipt-header .text-lg { font-size: 14px; margin-top: 2px; }
      .receipt-header .text-xs { font-size: 9px; }
      .receipt-meta { display: flex; justify-content: space-between; margin-top: 2mm !important; padding-bottom: 2mm !important; border-bottom: 1px solid #000; font-size: 10px; }
      .receipt-body { padding: 2.5mm 0 1.5mm !important; font-size: 10px; line-height: 1.75; }
      .receipt-body p { margin: 0; }
      .receipt-line { display: inline-block; min-width: 42mm; padding: 0 1.5mm 1px; border: 0 !important; border-bottom: 1px solid #000 !important; vertical-align: baseline; }
      .receipt-line-short { min-width: 18mm; }
      .receipt-line-wide { min-width: 70mm; }
      .receipt-amount { display: inline-block; min-width: 48mm; padding: 1.5mm 3mm; border: 1.5px solid #000 !important; }
      .receipt-body .text-lg { font-size: 12px; }
      .receipt-footer { display: flex; align-items: flex-end; justify-content: space-between; margin-top: 1.5mm !important; font-size: 10px; }
      .receipt-footer .mt-4 { margin-top: 2mm; }
      .receipt-footer .w-48 { width: 38mm; }
      .pointer-events-none { pointer-events: none; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; }
      .pointer-events-none > div { transform: rotate(-45deg); font-size: 3.75rem; font-weight: bold; letter-spacing: 0.1em; color: rgba(148,163,184,0.5); }
      .relative { position: relative; }
      .border-2 { border: 2px solid black; }
      .border { border: 1px solid black; }
      .border-black { border-color: black; }
      .border-b { border-bottom: 1px solid black; }
      .border-r { border-right: 1px solid black; }
      .border-x { border-left: 1px solid black; border-right: 1px solid black; }
      .border-dotted { border-style: dotted; }
      .border-slate-300 { border-color: #cbd5e1; }
      .border-slate-400 { border-color: #94a3b8; }
      .p-1 { padding: 4px; } .p-3 { padding: 12px; } .p-4 { padding: 16px; } .p-5 { padding: 20px; }
      .px-1 { padding-left: 4px; padding-right: 4px; }
      .py-0\\.5 { padding-top: 2px; padding-bottom: 2px; }
      .pb-1 { padding-bottom: 4px; } .pb-3 { padding-bottom: 12px; }
      .pt-1 { padding-top: 4px; }
      .mt-1 { margin-top: 4px; } .mt-2 { margin-top: 8px; } .mt-3 { margin-top: 12px; } .mt-4 { margin-top: 16px; } .mt-5 { margin-top: 20px; } .mt-8 { margin-top: 32px; }
      .mr-6 { margin-right: 24px; }
      .mb-1 { margin-bottom: 4px; }
      .gap-2 { gap: 8px; } .gap-4 { gap: 16px; } .gap-6 { gap: 24px; }
      .gap-y-2 { row-gap: 8px; }
      .text-center { text-align: center; }
      .text-right { text-align: right; }
      .text-left { text-align: left; }
      .text-xs { font-size: 0.75rem; } .text-sm { font-size: 0.875rem; } .text-lg { font-size: 1.125rem; } .text-xl { font-size: 1.25rem; } .text-2xl { font-size: 1.5rem; } .text-3xl { font-size: 1.875rem; }
      .text-6xl { font-size: 3.75rem; }
      .text-5xl { font-size: 3rem; }
      .font-bold { font-weight: 700; } .font-semibold { font-weight: 600; } .font-mono { font-family: monospace; }
      .uppercase { text-transform: uppercase; } .underline { text-decoration: underline; } .italic { font-style: italic; }
      .tracking-wide { letter-spacing: 0.025em; } .tracking-widest { letter-spacing: 0.1em; }
      .leading-none { line-height: 1; }
      .grid { display: grid; }
      .grid-cols-2 { grid-template-columns: repeat(2, 1fr); }
      .grid-cols-3 { grid-template-columns: repeat(3, 1fr); }
      .grid-cols-\\[1fr_auto\\] { grid-template-columns: 1fr auto; }
      .grid-cols-\\[1fr_1\\.6fr\\] { grid-template-columns: 1fr 1.6fr; }
      .grid-cols-\\[110px_1fr\\] { grid-template-columns: 110px 1fr; }
      .grid-cols-\\[160px_1fr\\] { grid-template-columns: 160px 1fr; }
      .items-start { align-items: flex-start; } .items-end { align-items: flex-end; } .items-center { align-items: center; }
      .flex { display: flex; } .inline-flex { display: inline-flex; }
      .justify-between { justify-content: space-between; } .justify-center { justify-content: center; }
      .overflow-hidden { overflow: hidden; }
      .w-full { width: 100%; } .w-36 { width: 9rem; } .w-48 { width: 12rem; } .w-72 { width: 18rem; }
      .h-10 { height: 2.5rem; }
      .align-top { vertical-align: top; }
      table { width: 100%; border-collapse: collapse; }
      .last\\:border-r-0:last-child { border-right: 0; }
      .-rotate-45 { transform: rotate(-45deg); }
      .inset-0 { inset: 0; } .absolute { position: absolute; }
      .text-slate-300\\/50 { color: rgba(203,213,225,0.5); }
      .text-slate-300\\/30 { color: rgba(203,213,225,0.3); }
    </style></head><body>${el.outerHTML}</body></html>`)
    printWindow.document.close()
    printWindow.onload = () => {
      printWindow.focus()
      printWindow.print()
      printWindow.onafterprint = () => printWindow.close()
    }
  }

  const handleApplyDiscount = async () => {
    if (!discountingInvoice) return
    if (!canEnableDiscount || maxAllowedDiscountPct <= 0) {
      toast.error("Your role does not have permission to apply discounts")
      return
    }
    const val = parseFloat(discountValue)
    if (isNaN(val) || val <= 0) {
      toast.error("Please enter a valid positive discount value")
      return
    }
    if (discountType === "percentage" && val > 100) {
      toast.error("Percentage discount cannot exceed 100%")
      return
    }
    if (discountType === "percentage" && val > maxAllowedDiscountPct) {
      toast.error(`Discount exceeds your allowed limit (${Math.floor(maxAllowedDiscountPct)}%)`)
      return
    }

    try {
      setDiscountSubmitting(true)
      const payload: any = {
        orderId: discountingInvoice.id,
        discountType,
        discountValue: val,
        reason: discountReason.trim() || undefined,
        applyToItemId: discountTargetItemId !== "all" ? Number(discountTargetItemId) : undefined
      }

      await apiRequest("/billing/invoices/discount", {
        method: "POST",
        body: JSON.stringify(payload)
      })

      toast.success("Discount applied successfully")
      setDiscountingInvoice(null)
      setDiscountValue("")
      setDiscountReason("")
      setDiscountTargetItemId("all")
      fetchInvoices()
    } catch (err: any) {
      toast.error(err.message || "Failed to apply discount")
    } finally {
      setDiscountSubmitting(false)
    }
  }

  const handleAddAdjustment = async () => {
    if (!adjustingInvoice || !newItemName.trim() || !newItemPrice.trim()) {
      toast.error("Item name and price are required")
      return
    }
    const priceNum = parseFloat(newItemPrice)
    if (isNaN(priceNum)) {
      toast.error("Price must be a number")
      return
    }
    if (priceNum < 0 && !canEnableDiscount) {
      toast.error("Your role does not have permission to apply discounts")
      return
    }
    try {
      setAdjustmentSubmitting(true)
      const res = await apiRequest("/billing/adjustments/add", {
        method: "POST",
        body: JSON.stringify({
          orderId: adjustingInvoice.id,
          itemName: newItemName.trim(),
          itemPrice: priceNum,
          ...(newItemRef ? { referenceId: newItemRef } : {}),
        })
      })
      toast.success("Adjustment added successfully")
      
      // Update adjustingInvoice details
      setAdjustingInvoice((prev: any) => ({
        ...prev,
        amount: res.totalAmount,
        items: res.items
      }))
      setNewItemName("")
      setNewItemPrice("")
      setNewItemRef(null)
      fetchInvoices()
    } catch (err: any) {
      toast.error(err.message || "Failed to add adjustment")
    } finally {
      setAdjustmentSubmitting(false)
    }
  }

  const handleRemoveAdjustment = async (detailId: number) => {
    try {
      setAdjustmentSubmitting(true)
      const res = await apiRequest("/billing/adjustments/remove", {
        method: "POST",
        body: JSON.stringify({
          detailId
        })
      })
      toast.success("Adjustment removed & taxes recalculated")
      
      // Update adjustingInvoice details
      setAdjustingInvoice((prev: any) => ({
        ...prev,
        amount: res.totalAmount,
        items: res.items
      }))
      fetchInvoices()
    } catch (err: any) {
      toast.error(err.message || "Failed to remove adjustment")
    } finally {
      setAdjustmentSubmitting(false)
    }
  }

  const handleUpdateAdjustment = async (detailId: number) => {
    const nextPrice = parseFloat(editingItemPrice)
    const nextName = editingItemName.trim()
    if (!nextName) {
      toast.error("Please enter an item name")
      return
    }
    if (isNaN(nextPrice)) {
      toast.error("Please enter a valid amount")
      return
    }
    try {
      setAdjustmentSubmitting(true)
      const res = await apiRequest("/billing/adjustments/update", {
        method: "POST",
        body: JSON.stringify({
          detailId,
          itemName: nextName,
          itemPrice: nextPrice
        })
      })
      toast.success("Item updated & taxes recalculated")
      setAdjustingInvoice((prev: any) => ({
        ...prev,
        amount: res.totalAmount,
        items: res.items
      }))
      setEditingItemId(null)
      setEditingItemName("")
      setEditingItemPrice("")
      fetchInvoices()
    } catch (err: any) {
      toast.error(err.message || "Failed to update item")
    } finally {
      setAdjustmentSubmitting(false)
    }
  }

  return (
    <CardContainer title="Recent Invoices" description="Latest customer invoices and payments">
      <div className="flex flex-col md:flex-row gap-4 mb-6 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Input
            placeholder="Search by invoice number or name..."
            value={search}
            onChange={(e) => {
              const val = e.target.value
              setSearch(val)
              setPage(1)
              onExternalFiltersChange?.({ search: val })
            }}
            className="rounded-lg border-slate-300 bg-white pl-9 text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        </div>
        <div className="flex gap-2 items-center w-full md:w-auto">
          <Select
            value={status}
            onValueChange={(val) => {
              setStatus(val)
              setPage(1)
              onExternalFiltersChange?.({ status: val })
            }}
          >
            <SelectTrigger className="w-full border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:w-40">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent className="border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="credit">Credit</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="overdue">Overdue</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          {canViewAccountingUrl && (
            <Select
              value={accountingStatus}
              onValueChange={(val) => {
                setAccountingStatus(val)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-full border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 md:w-44">
                <SelectValue placeholder="Accounting sync" />
              </SelectTrigger>
              <SelectContent className="border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
                <SelectItem value="all">All Accounting</SelectItem>
                <SelectItem value="failed">Sync Failed</SelectItem>
                <SelectItem value="not_synced">Not Synced (Paid)</SelectItem>
                <SelectItem value="synced">Synced</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      <div className="overflow-x-auto min-h-[200px]">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : invoices.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground text-center">
            <FileText className="h-12 w-12 mb-3 text-muted-foreground/60 mx-auto" />
            <p>No invoices found matching criteria.</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Invoice ID</th>
                <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Customer</th>
                <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Date</th>
                <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Package</th>
                <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Amount</th>
                <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Status</th>
                <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Payment Mode</th>
                {canViewAccountingUrl && <th className="text-left p-4 text-sm font-semibold text-muted-foreground">Accounting</th>}
                <th className="text-right p-4 text-sm font-semibold text-muted-foreground"></th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id} className="border-b border-border/60 hover:bg-muted/50">
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="rounded-full p-2 bg-blue-500/15">
                        <FileText className="h-4 w-4 text-blue-500" />
                      </div>
                      <span className="text-sm font-medium text-foreground">{invoice.invoiceId}</span>
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="text-sm font-semibold text-foreground">{invoice.customer}</div>
                    <div className="text-xs text-muted-foreground">{invoice.customerId}</div>
                  </td>
                  <td className="p-4">
                    <div className="text-sm text-foreground/80">{new Date(invoice.date).toLocaleDateString()}</div>
                    <div className="text-xs text-muted-foreground">Due: {new Date(invoice.dueDate).toLocaleDateString()}</div>
                  </td>
                  <td className="p-4 text-sm text-foreground/80">{invoice.packageName}</td>
                  <td className="p-4 text-sm font-semibold text-foreground">{formatNpr(invoice.amount)}</td>
                  <td className="p-4">
                    {invoice.status === "cancelled" || invoice.isCancelled ? (
                      <div className="space-y-1">
                        <Badge variant="destructive" className="bg-red-600 text-white">Cancelled</Badge>
                        {invoice.cancelNote && (
                          <div className="max-w-[260px] break-words text-[11px] leading-4 text-red-600 dark:text-red-400" title={invoice.cancelNote}>
                            {invoice.cancelNote}
                          </div>
                        )}
                      </div>
                    ) : (
                      <StatusBadge status={invoice.status as any} />
                    )}
                  </td>
                  <td className="p-4 text-sm font-medium text-foreground">{invoice.paymentMethod ? getDisplayPaymentMethod(invoice.paymentMethod) : "—"}</td>
                  {canViewAccountingUrl && (
                  <td className="p-4 text-sm">
                    {invoice.accountingInvoiceId ? (
                      <div className="space-y-1">
                        <div className="font-medium">{invoice.accountingProvider} #{invoice.accountingInvoiceId}</div>
                        {invoice.accountingInvoiceUrl && (
                          <a href={invoice.accountingInvoiceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline font-medium">
                            {invoice.accountingProvider === "NEPURIX" ? "Print Nepurix Invoice" : "Open sales invoice"} <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    ) : invoice.accountingSyncError ? (
                      <div
                        className="flex max-w-xs items-start gap-1.5 text-xs text-red-600"
                        title={invoice.accountingSyncError}
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <div className="space-y-0.5">
                          <div className="font-semibold">
                            {invoice.accountingProvider ? `${invoice.accountingProvider} sync failed` : "Accounting sync failed"}
                          </div>
                          <div className="break-words leading-4">{invoice.accountingSyncError}</div>
                        </div>
                      </div>
                    ) : <span className="text-muted-foreground">—</span>}
                  </td>
                  )}
                  <td className="p-4 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Open menu</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-[160px] bg-popover border-border text-popover-foreground">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuSeparator className="bg-border" />
                        <DropdownMenuItem className="cursor-pointer" onClick={() => openInvoiceDetails(invoice)}>
                          View details
                        </DropdownMenuItem>
                        {canViewAccountingUrl && (
                          <DropdownMenuItem className="cursor-pointer" onClick={() => setApiLogsTarget({ orderId: invoice.id, label: invoice.invoiceId })}>
                            Accounting API Logs
                          </DropdownMenuItem>
                        )}
                        {(invoice.status === "paid" || invoice.status === "credit" || invoice.isCredit) && (
                          <>
                            {invoice.status === "paid" && (
                              <DropdownMenuItem className="cursor-pointer" onClick={() => { setSelectedInvoice(invoice); setDialogView("receipt"); }}>
                                Print Cash Receipt
                              </DropdownMenuItem>
                            )}
                            {canViewAccountingUrl && invoice.accountingInvoiceId && invoice.accountingProvider === "NEPURIX" && invoice.accountingInvoiceUrl && (
                              <DropdownMenuItem className="cursor-pointer text-purple-600 focus:text-purple-600" onClick={() => window.open(invoice.accountingInvoiceUrl, "_blank")}>
                                Print Nepurix Invoice
                              </DropdownMenuItem>
                            )}
                            {isAdminUser && invoice.accountingInvoiceId && (
                              <DropdownMenuItem
                                className="cursor-pointer text-indigo-600 focus:text-indigo-600"
                                disabled={accountingRepushingId === invoice.id}
                                onClick={() => handleRepushToAccounting(invoice)}
                              >
                                {accountingRepushingId === invoice.id ? "Updating Accounting..." : "Update / Re-Push to Accounting"}
                              </DropdownMenuItem>
                            )}
                            {!invoice.accountingInvoiceId && !invoice.isTrialInvoice && Number(invoice.amount) > 0 && (
                              <DropdownMenuItem
                                className="cursor-pointer text-blue-600 focus:text-blue-600"
                                disabled={accountingSyncingId === invoice.id}
                                onClick={() => handleSendToAccounting(invoice)}
                              >
                                {accountingSyncingId === invoice.id ? "Sending to accounting..." : "Send to Accounting"}
                              </DropdownMenuItem>
                            )}
                            {invoice.status === "paid" && !invoice.isTrialInvoice && (
                              <DropdownMenuItem
                                className="cursor-pointer text-teal-600 focus:text-teal-600"
                                disabled={billingSyncingId === invoice.id}
                                onClick={() => handleSyncBilling(invoice)}
                              >
                                {billingSyncingId === invoice.id ? "Syncing billing..." : "Sync Billing & Plan"}
                              </DropdownMenuItem>
                            )}
                            {invoice.status === "paid" && !invoice.isCancelled && canEditPaidInvoiceItems && (
                              <DropdownMenuItem
                                className="text-blue-600 focus:text-blue-600 dark:focus:bg-blue-950 cursor-pointer flex items-center gap-2"
                                onClick={() => setAdjustingInvoice(invoice)}
                              >
                                <SlidersHorizontal className="h-4 w-4" />
                                Edit Invoice Items
                              </DropdownMenuItem>
                            )}
                          </>
                        )}
                        {invoice.status !== "paid" && invoice.status !== "cancelled" && !invoice.isCancelled && (
                          <>
                            <DropdownMenuSeparator className="bg-border" />
                            {canEnableDiscount && (
                              <DropdownMenuItem 
                                className="text-amber-600 focus:text-amber-600 dark:focus:bg-amber-950 cursor-pointer flex items-center gap-2" 
                                onClick={() => {
                                  setDiscountingInvoice(invoice)
                                  setDiscountType("percentage")
                                  setDiscountValue("")
                                  setDiscountReason("")
                                  setDiscountTargetItemId("all")
                                }}
                              >
                                <Percent className="h-4 w-4" />
                                Discount
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem 
                              className="text-blue-600 focus:text-blue-600 dark:focus:bg-blue-950 cursor-pointer flex items-center gap-2" 
                              onClick={() => setAdjustingInvoice(invoice)}
                            >
                              <SlidersHorizontal className="h-4 w-4" />
                              Adjust / Items
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-border" />
                            <DropdownMenuItem 
                              className="text-green-600 focus:text-green-600 focus:bg-green-50 dark:focus:bg-green-950 cursor-pointer flex items-center gap-2" 
                              onClick={() => openMarkPaid(invoice)}
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              Mark as paid
                            </DropdownMenuItem>
                            {!invoice.isCredit && invoice.status !== "credit" && (
                              <DropdownMenuItem
                                className="text-amber-600 focus:text-amber-600 focus:bg-amber-50 dark:focus:bg-amber-950 cursor-pointer flex items-center gap-2"
                                disabled={creditMarkingId === invoice.id}
                                onClick={() => handleMarkAsCredit(invoice)}
                              >
                                <Tag className="h-4 w-4" />
                                {creditMarkingId === invoice.id ? "Marking Credit..." : "Mark as Credit"}
                              </DropdownMenuItem>
                            )}
                          </>
                        )}
                        {invoice.status !== "cancelled" && !invoice.isCancelled && canCancelInvoice && (
                          <>
                            <DropdownMenuSeparator className="bg-border" />
                            <DropdownMenuItem
                              className="text-red-600 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-950 cursor-pointer flex items-center gap-2"
                              onClick={() => {
                                setCancelTargetInvoice(invoice)
                                setCancelReason("")
                                setCancelReleaseInvoiceNo(true)
                              }}
                            >
                              <X className="h-4 w-4" />
                              Cancel Invoice
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalItems > 0 && (
        <div className="p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-t border-border mt-4">
          <div className="text-sm text-muted-foreground">
            Showing{" "}
            <span className="font-medium text-foreground">
              {Math.min(totalItems, (page - 1) * pageSize + 1)}
            </span>{" "}
            to{" "}
            <span className="font-medium text-foreground">
              {Math.min(totalItems, page * pageSize)}
            </span>{" "}
            of <span className="font-medium text-foreground">{totalItems.toLocaleString()}</span> invoices
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center space-x-2">
              <span className="text-sm text-muted-foreground">Rows per page:</span>
              <select
                className="h-8 rounded-md border border-input bg-background px-2 py-1 text-sm"
                value={pageSize}
                onChange={(e) => {
                  const nextSize = Number(e.target.value) || 20
                  setPageSize(nextSize)
                  setPage(1)
                }}
              >
                {[10, 20, 25, 50, 100].map((limit) => (
                  <option key={limit} value={limit}>
                    {limit}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center space-x-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                Previous
              </Button>
              <div className="flex items-center space-x-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => Math.abs(p - page) <= 2 || p === 1 || p === totalPages)
                  .map((p, idx, arr) => (
                    <React.Fragment key={p}>
                      {idx > 0 && arr[idx - 1] !== p - 1 && (
                        <span className="px-2 text-muted-foreground">…</span>
                      )}
                      <Button
                        variant={page === p ? "default" : "outline"}
                        size="sm"
                        onClick={() => setPage(p)}
                      >
                        {p}
                      </Button>
                    </React.Fragment>
                  ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Next
              </Button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                const parsed = parseInt(jumpPageInput, 10)
                if (!Number.isNaN(parsed)) {
                  const target = Math.min(totalPages, Math.max(1, parsed))
                  setPage(target)
                  setJumpPageInput(String(target))
                }
              }}
              className="flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              <span>Go to:</span>
              <Input
                type="number"
                min={1}
                max={totalPages}
                value={jumpPageInput}
                onChange={(e) => setJumpPageInput(e.target.value)}
                className="h-8 w-[68px] text-xs px-2"
                aria-label="Jump to page number"
              />
              <Button type="submit" size="sm" variant="outline" className="h-8 px-2.5 text-xs">
                Go
              </Button>
            </form>
          </div>
        </div>
      )}

      <Dialog open={!!paymentInvoice} onOpenChange={(open) => { if (!open) setPaymentInvoice(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Mark Invoice as Paid</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 my-2">
            <div className="text-sm text-muted-foreground">
              Record payment for {paymentInvoice?.customer || "customer"} totaling {formatNpr(Number(paymentInvoice?.amount || 0))}.
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Invoice Number</label>
              <Input
                value={paymentInvoiceNumber}
                onChange={(event) => setPaymentInvoiceNumber(event.target.value)}
                placeholder="Enter invoice number"
                autoFocus
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Payment Method</label>
              <Select value={newPaymentMethodId} onValueChange={setNewPaymentMethodId}>
                <SelectTrigger className="bg-background border-input text-foreground">
                  <SelectValue placeholder="Select Payment Method" />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border text-popover-foreground">
                  {paymentMethods.map((pm) => (
                    <SelectItem key={pm.id} value={String(pm.id)}>
                      {pm.name}
                    </SelectItem>
                  ))}
                  {paymentMethods.length === 0 && (
                    <>
                      <SelectItem value="CASH">Cash</SelectItem>
                      <SelectItem value="ESEWA">eSewa</SelectItem>
                      <SelectItem value="KHALTI">Khalti</SelectItem>
                      <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setPaymentInvoice(null)} disabled={paymentSubmitting}>Cancel</Button>
              <Button onClick={handleMarkPaid} disabled={paymentSubmitting || !paymentInvoiceNumber.trim()}>
                {paymentSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Record Payment
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Discount Modal */}
      <Dialog open={!!discountingInvoice} onOpenChange={(open) => { if (!open) { setDiscountingInvoice(null); setDiscountValue(""); setDiscountReason(""); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-foreground">
              <Tag className="h-5 w-5 text-amber-500" />
              Apply Discount - {discountingInvoice?.invoiceId || `INV-${discountingInvoice?.id}`}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 my-2">
            <div className="bg-muted/40 p-3 rounded-lg flex justify-between items-center text-sm border border-border">
              <div>
                <p className="font-semibold text-foreground">{discountingInvoice?.customer || "Customer"}</p>
                <p className="text-xs text-muted-foreground">{discountingInvoice?.packageName || "Package"}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Current Total</p>
                <p className="font-bold text-base text-foreground">{formatNpr(Number(discountingInvoice?.amount || 0))}</p>
              </div>
            </div>

            {/* Discount Type Selector */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Discount Mode</label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={discountType === "percentage" ? "default" : "outline"}
                  onClick={() => { setDiscountType("percentage"); setDiscountValue(""); }}
                  className={`gap-2 ${discountType === "percentage" ? "bg-amber-600 hover:bg-amber-700 text-white" : ""}`}
                >
                  <Percent className="h-4 w-4" />
                  Percentage (%)
                </Button>
                <Button
                  type="button"
                  variant={discountType === "flat" ? "default" : "outline"}
                  onClick={() => { setDiscountType("flat"); setDiscountValue(""); }}
                  className={`gap-2 ${discountType === "flat" ? "bg-amber-600 hover:bg-amber-700 text-white" : ""}`}
                >
                  <span className="font-bold text-xs">NPR</span>
                  Flat Amount
                </Button>
              </div>
            </div>

            {/* Target Item Selection (Optional) */}
            {discountingInvoice?.items && discountingInvoice.items.length > 1 && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Apply Discount On</label>
                <Select value={discountTargetItemId} onValueChange={setDiscountTargetItemId}>
                  <SelectTrigger className="bg-background border-input text-foreground">
                    <SelectValue placeholder="Select target item" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-popover-foreground">
                    <SelectItem value="all">Entire Invoice / Subtotal</SelectItem>
                    {discountingInvoice.items.filter((i: any) => Number(i.itemPrice) > 0).map((item: any) => (
                      <SelectItem key={item.id} value={String(item.id)}>
                        {item.itemName} ({formatNpr(Number(item.itemPrice))})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Discount Value Input & Presets */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                {discountType === "percentage" ? "Discount Percentage (%)" : "Discount Amount (NPR)"}
              </label>
              <Input
                type="number"
                min="0"
                max={discountType === "percentage" ? "100" : undefined}
                placeholder={discountType === "percentage" ? "e.g. 10" : "e.g. 250"}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                disabled={discountSubmitting}
                autoFocus
              />

              {/* Quick Presets */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {discountType === "percentage" ? (
                  [5, 10, 15, 20, 25, 50, 100].map((pct) => (
                    <Button
                      key={pct}
                      type="button"
                      variant="outline"
                      size="sm"
                      className={`h-7 px-2.5 text-xs ${discountValue === String(pct) ? "border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold" : ""}`}
                      onClick={() => setDiscountValue(String(pct))}
                    >
                      {pct}%
                    </Button>
                  ))
                ) : (
                  [100, 200, 300, 500, 1000].map((amt) => (
                    <Button
                      key={amt}
                      type="button"
                      variant="outline"
                      size="sm"
                      className={`h-7 px-2.5 text-xs ${discountValue === String(amt) ? "border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold" : ""}`}
                      onClick={() => setDiscountValue(String(amt))}
                    >
                      NPR {amt}
                    </Button>
                  ))
                )}
              </div>
            </div>

            {/* Reason / Notes Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Reason / Description (Optional)</label>
              <Input
                placeholder="e.g. Promotional Offer, Customer Retention"
                value={discountReason}
                onChange={(e) => setDiscountReason(e.target.value)}
                disabled={discountSubmitting}
              />
              <div className="flex flex-wrap gap-1 pt-1">
                {["Special Promotion", "Customer Retention", "Management Approval", "Service Compensation"].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setDiscountReason(tag)}
                    className="text-[11px] bg-muted hover:bg-muted/80 text-muted-foreground px-2 py-0.5 rounded-md transition-colors border border-border"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Calculation Preview */}
            {(() => {
              const val = parseFloat(discountValue)
              if (isNaN(val) || val <= 0) return null

              let targetBase = Number(discountingInvoice?.amount || 0)
              if (discountTargetItemId !== "all") {
                const target = discountingInvoice?.items?.find((i: any) => i.id === Number(discountTargetItemId))
                if (target) targetBase = Math.max(0, Number(target.itemPrice))
              }
              const calcDiscount = discountType === "percentage"
                ? Math.round((targetBase * val) / 100 * 100) / 100
                : Math.min(Number(discountingInvoice?.amount || 0), val)
              const newTotal = Math.max(0, Number(discountingInvoice?.amount || 0) - calcDiscount)

              return (
                <div className="border border-amber-500/30 bg-amber-500/10 dark:bg-amber-950/30 p-3.5 rounded-lg space-y-1.5 text-sm">
                  <div className="flex justify-between text-muted-foreground text-xs">
                    <span>Base Amount:</span>
                    <span>{formatNpr(Number(discountingInvoice?.amount || 0))}</span>
                  </div>
                  <div className="flex justify-between font-medium text-amber-600 dark:text-amber-400">
                    <span>Calculated Discount:</span>
                    <span>- {formatNpr(calcDiscount)}</span>
                  </div>
                  <div className="border-t border-amber-500/20 pt-1.5 flex justify-between font-bold text-foreground">
                    <span>New Total Amount:</span>
                    <span className="text-base text-primary">{formatNpr(newTotal)}</span>
                  </div>
                </div>
              )
            })()}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setDiscountingInvoice(null)} disabled={discountSubmitting}>
                Cancel
              </Button>
              <Button
                onClick={handleApplyDiscount}
                disabled={discountSubmitting || !discountValue.trim() || isNaN(parseFloat(discountValue)) || parseFloat(discountValue) <= 0}
                className="gap-2 bg-amber-600 hover:bg-amber-700 text-white"
              >
                {discountSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Percent className="h-4 w-4" />
                )}
                Apply Discount
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Adjust Invoice Items Modal */}
      <Dialog open={!!adjustingInvoice} onOpenChange={(open) => { if (!open) { setAdjustingInvoice(null); setNewItemName(""); setNewItemPrice(""); setEditingItemId(null); setEditingItemPrice(""); } }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-5 w-5 text-blue-500" />
              Adjust Invoice Items: {adjustingInvoice?.invoiceId || `INV-${adjustingInvoice?.id}`}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 my-2">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-semibold text-foreground">Current Items & Adjustments</h4>
                <span className="text-[11px] text-muted-foreground">Taxes &amp; VAT recalculate automatically</span>
              </div>
              {adjustingInvoice?.items && adjustingInvoice.items.length > 0 ? (
                <div className="border border-border rounded-lg divide-y divide-border overflow-hidden bg-background max-h-64 overflow-y-auto">
                  {adjustingInvoice.items.map((item: any) => {
                    const isDiscount = Number(item.itemPrice) < 0
                    const isEditing = editingItemId === item.id
                    return (
                      <div key={item.id} className="flex justify-between items-center gap-2 p-3 text-sm">
                        <div className="flex-1 min-w-0 pr-2">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-foreground truncate">{item.itemName}</p>
                            {isDiscount && (
                              <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                Discount
                              </span>
                            )}
                          </div>
                          {isEditing ? (
                            <div className="space-y-1.5 mt-1.5">
                              <InvoiceItemSelector
                                addonCharges={addonCharges}
                                disabled={adjustmentSubmitting}
                                onSelectItem={({ itemName, itemPrice }) => {
                                  setEditingItemName(itemName)
                                  if (itemPrice && (!editingItemPrice || Number(editingItemPrice) === 0)) {
                                    setEditingItemPrice(itemPrice)
                                  }
                                }}
                              />
                              <Input
                                type="text"
                                value={editingItemName}
                                onChange={(e) => setEditingItemName(e.target.value)}
                                placeholder="Item name"
                                className="h-7 w-full text-xs"
                                disabled={adjustmentSubmitting}
                              />
                              <div className="flex items-center gap-1.5">
                                <Input
                                  type="number"
                                  step="0.01"
                                  value={editingItemPrice}
                                  onChange={(e) => setEditingItemPrice(e.target.value)}
                                  placeholder="Amount"
                                  className="h-7 w-28 text-xs"
                                  disabled={adjustmentSubmitting}
                                  autoFocus
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  className="h-7 px-2 text-xs gap-1"
                                  disabled={adjustmentSubmitting}
                                  onClick={() => handleUpdateAdjustment(item.id)}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Save
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 px-2 text-xs"
                                  disabled={adjustmentSubmitting}
                                  onClick={() => {
                                    setEditingItemId(null)
                                    setEditingItemName("")
                                    setEditingItemPrice("")
                                  }}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <p className={`text-xs ${isDiscount ? "text-amber-600 dark:text-amber-400 font-semibold" : "text-muted-foreground"}`}>
                              {isDiscount ? `- ${formatNpr(Math.abs(item.itemPrice))}` : formatNpr(item.itemPrice)}
                            </p>
                          )}
                        </div>
                        {!isEditing && (
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={adjustmentSubmitting}
                              onClick={() => {
                                setEditingItemId(item.id)
                                setEditingItemName(String(item.itemName ?? ""))
                                setEditingItemPrice(String(item.itemPrice ?? 0))
                              }}
                              className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                              title="Edit item"
                            >
                              <Pencil className="h-4 w-4" />
                              <span className="sr-only">Edit Amount</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={adjustmentSubmitting}
                              onClick={() => handleRemoveAdjustment(item.id)}
                              className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                              title="Remove item from invoice"
                            >
                              <Trash className="h-4 w-4" />
                              <span className="sr-only">Delete</span>
                            </Button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground italic bg-muted/40 p-4 rounded-lg text-center">No items on this invoice.</p>
              )}
            </div>

            <div className="border-t border-border pt-4 space-y-3">
              <h4 className="text-sm font-semibold text-foreground">Add Custom Item / Charge</h4>
              <InvoiceItemSelector
                addonCharges={addonCharges}
                disabled={adjustmentSubmitting}
                onSelectItem={({ itemName, itemPrice, referenceId }) => {
                  setNewItemName(itemName)
                  if (itemPrice) setNewItemPrice(itemPrice)
                  setNewItemRef(referenceId ?? null)
                }}
              />
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Item Name</label>
                  <Input
                    placeholder="e.g. Router Charge, Setup Fee"
                    value={newItemName}
                    onChange={(e) => { setNewItemName(e.target.value); setNewItemRef(null) }}
                    disabled={adjustmentSubmitting}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Amount (NPR)</label>
                  <Input
                    type="number"
                    placeholder="e.g. 500 or -200"
                    value={newItemPrice}
                    onChange={(e) => setNewItemPrice(e.target.value)}
                    disabled={adjustmentSubmitting}
                  />
                </div>
              </div>
              <Button
                onClick={handleAddAdjustment}
                disabled={adjustmentSubmitting || !newItemName.trim() || !newItemPrice.trim()}
                className="w-full gap-2"
              >
                {adjustmentSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Add Item
              </Button>
            </div>

            <div className="border-t border-border pt-4 flex justify-between items-center text-sm font-semibold">
              <span className="text-foreground">Updated Total:</span>
              <span className="text-primary text-base font-bold">
                {adjustingInvoice && formatNpr(Number(adjustingInvoice.amount))}
              </span>
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={() => setAdjustingInvoice(null)}>
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedInvoice} onOpenChange={(open) => !open && setSelectedInvoice(null)}>
        <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto">
          <DialogHeader className="print:hidden">
            <div className="flex items-center justify-between gap-3 mr-6">
              <DialogTitle>
                {dialogView === "invoice" ? "Invoice" : "Cash Receipt"} - {selectedInvoice?.invoiceId}
              </DialogTitle>
              <div className="flex gap-2">
                <div className="flex border border-input rounded-md overflow-hidden mr-2">
                  <Button
                    variant={dialogView === "invoice" ? "default" : "ghost"}
                    size="sm"
                    className="rounded-none h-8"
                    onClick={() => setDialogView("invoice")}
                  >
                    Invoice
                  </Button>
                  {selectedInvoice?.status === "paid" && (
                    <Button
                      variant={dialogView === "receipt" ? "default" : "ghost"}
                      size="sm"
                      className="rounded-none h-8"
                      onClick={() => setDialogView("receipt")}
                    >
                      Cash Receipt
                    </Button>
                  )}
                </div>
                <Button onClick={printInvoice} className="gap-2 h-8">
                  <Printer className="h-4 w-4" />
                  Print
                </Button>
              </div>
            </div>
          </DialogHeader>
          {selectedInvoice && dialogView === "invoice" && (
            <PrintableInvoice 
              invoice={selectedInvoice} 
              isp={isp} 
              addonCharges={addonCharges} 
              tscPercentage={tscPercentage} 
            />
          )}
          {selectedInvoice && dialogView === "receipt" && (
            <PrintableReceipt 
              invoice={selectedInvoice} 
              isp={isp} 
              addonCharges={addonCharges} 
              tscPercentage={tscPercentage} 
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Cancel Invoice Confirmation Modal */}
      <Dialog
        open={Boolean(cancelTargetInvoice)}
        onOpenChange={(open) => {
          if (!open && !cancelSubmitting) {
            setCancelTargetInvoice(null)
            setCancelReason("")
            setCancelReleaseInvoiceNo(true)
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Cancel Invoice {cancelTargetInvoice?.invoiceId}
            </DialogTitle>
            <DialogDescription>
              Confirm cancelling this invoice. This will mark the invoice cancelled and reverse the customer&apos;s subscription expiration date back to the previous expiry date.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="rounded-lg border bg-muted/40 p-3 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Customer:</span>
                <span className="font-medium">{cancelTargetInvoice?.customer}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Order #:</span>
                <span className="font-mono font-medium">{cancelTargetInvoice?.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Used Invoice Number:</span>
                <span className="font-mono font-semibold">
                  {cancelTargetInvoice?.rawInvoiceId ? `#${cancelTargetInvoice.rawInvoiceId}` : "Not assigned"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount:</span>
                <span className="font-mono font-semibold">{formatNpr(cancelTargetInvoice?.amount || 0)}</span>
              </div>
            </div>

            <div className={`rounded-lg border p-3 space-y-1.5 ${cancelTargetInvoice?.rawInvoiceId ? "border-amber-300 bg-amber-50/70 dark:bg-amber-950/20" : "border-border bg-muted/30"}`}>
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <Label htmlFor="invoices-cancel-release-inv" className="text-sm font-semibold cursor-pointer">
                    Free Invoice Number for Reuse
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {cancelTargetInvoice?.rawInvoiceId
                      ? (cancelReleaseInvoiceNo
                          ? `ON: Invoice #${cancelTargetInvoice.rawInvoiceId} will be freed so the branch can reuse it on the next recharge.`
                          : `OFF: Invoice #${cancelTargetInvoice.rawInvoiceId} will stay voided/locked and cannot be reused in this fiscal year.`)
                      : "No branch invoice number was assigned to this credit/unpaid order."}
                  </p>
                </div>
                <Switch
                  id="invoices-cancel-release-inv"
                  checked={Boolean(cancelTargetInvoice?.rawInvoiceId) && cancelReleaseInvoiceNo}
                  disabled={!cancelTargetInvoice?.rawInvoiceId || cancelSubmitting}
                  onCheckedChange={(checked) => setCancelReleaseInvoiceNo(Boolean(checked))}
                />
              </div>
            </div>

            {cancelPreview && (() => {
              const orig = Number(cancelPreview.originalDeducted || 0)
              const orderTotal = Number(cancelPreview.orderTotal || cancelTargetInvoice?.amount || 0)
              const maxDed = orig > 0 ? orig : orderTotal
              const dedVal = Math.min(maxDed, Math.max(0, Number(cancelDeductionAmount || 0) || 0))
              const refVal = Math.min(maxDed, Math.max(0, Number(cancelRefundableAmount || 0) || 0))
              const walletLabel = cancelPreview.entityName || cancelPreview.entityType || "Branch"
              return (
                <div className="rounded-lg border border-blue-200 bg-blue-50/60 dark:border-blue-800/50 dark:bg-blue-950/20 p-3 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      {orig > 0 ? `Wallet Deducted (${walletLabel}):` : `Invoice Amount (${walletLabel} Wallet):`}
                    </span>
                    <span className="font-mono font-semibold">{formatNpr(maxDed)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Used Duration (Auto):</span>
                    <span className="font-mono">{cancelPreview.usedDays} / {cancelPreview.totalDays} days</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label htmlFor="invoices-cancel-deduction" className="text-xs font-semibold">
                        Usage Deduction (NPR) — Editable
                      </Label>
                      <Input
                        id="invoices-cancel-deduction"
                        type="number"
                        min="0"
                        max={maxDed}
                        step="0.01"
                        value={cancelDeductionAmount}
                        onChange={(e) => {
                          const raw = e.target.value
                          setCancelDeductionAmount(raw)
                          const parsed = Number(raw)
                          if (!isNaN(parsed)) {
                            const clamped = Math.min(maxDed, Math.max(0, parsed))
                            setCancelRefundableAmount(String(Math.max(0, Math.round((maxDed - clamped) * 100) / 100)))
                          }
                        }}
                        disabled={cancelSubmitting}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="invoices-cancel-refund" className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        Refund to Wallet (NPR) — Editable
                      </Label>
                      <Input
                        id="invoices-cancel-refund"
                        type="number"
                        min="0"
                        max={maxDed}
                        step="0.01"
                        value={cancelRefundableAmount}
                        onChange={(e) => {
                          const raw = e.target.value
                          setCancelRefundableAmount(raw)
                          const parsed = Number(raw)
                          if (!isNaN(parsed)) {
                            const clamped = Math.min(maxDed, Math.max(0, parsed))
                            setCancelDeductionAmount(String(Math.max(0, Math.round((maxDed - clamped) * 100) / 100)))
                          }
                        }}
                        disabled={cancelSubmitting}
                      />
                    </div>
                  </div>
                  <div className="flex justify-between border-t pt-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <span>Will credit {walletLabel} wallet (after {formatNpr(dedVal)} cut):</span>
                    <span className="font-mono">{formatNpr(refVal)}</span>
                  </div>
                </div>
              )
            })()}

            {cancelPreview?.nextActiveOrder && (
              <div className="rounded-lg border border-amber-300 bg-amber-50/70 dark:border-amber-800/60 dark:bg-amber-950/25 p-3 space-y-2.5 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-amber-900 dark:text-amber-200">
                      Next Active Invoice Date Adjustment (#{cancelPreview.nextActiveOrder.id}{cancelPreview.nextActiveOrder.invoiceId ? ` • Inv ${cancelPreview.nextActiveOrder.invoiceId}` : ""})
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {cancelPreview.nextActiveOrder.packageName || "Active renewal"} currently runs{" "}
                      {toNepalDateInput(cancelPreview.nextActiveOrder.currentPackageStart) || "—"} to{" "}
                      {toNepalDateInput(cancelPreview.nextActiveOrder.currentPackageEnd) || "—"}.
                    </p>
                  </div>
                  <Switch
                    checked={cancelAdjustNextDates}
                    disabled={cancelSubmitting}
                    onCheckedChange={(checked) => setCancelAdjustNextDates(Boolean(checked))}
                  />
                </div>
                {cancelAdjustNextDates && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div className="space-y-1">
                      <Label htmlFor="invoices-cancel-next-start" className="text-xs">New Start Date</Label>
                      <Input
                        id="invoices-cancel-next-start"
                        type="date"
                        value={cancelNextStartDate}
                        onChange={(e) => setCancelNextStartDate(e.target.value)}
                        disabled={cancelSubmitting}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="invoices-cancel-next-end" className="text-xs">New End Date</Label>
                      <Input
                        id="invoices-cancel-next-end"
                        type="date"
                        value={cancelNextEndDate}
                        onChange={(e) => setCancelNextEndDate(e.target.value)}
                        disabled={cancelSubmitting}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {!cancelPreview?.nextActiveOrder && Array.isArray(cancelPreview?.previousActiveOrders) && cancelPreview.previousActiveOrders.length > 0 && (() => {
              const selectedPrev = cancelPreview.previousActiveOrders.find((o: any) => String(o.id) === String(cancelRestoreOrderId)) || null
              return (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 dark:border-indigo-800/60 dark:bg-indigo-950/25 p-3 space-y-2 text-sm">
                  <Label htmlFor="invoices-cancel-prev-order" className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                    Restore Expiry Date From Previous Active Invoice
                  </Label>
                  <Select
                    value={cancelRestoreOrderId || String(cancelPreview.defaultPreviousOrderId || cancelPreview.previousActiveOrders[0].id)}
                    onValueChange={(val) => setCancelRestoreOrderId(val)}
                    disabled={cancelSubmitting}
                  >
                    <SelectTrigger id="invoices-cancel-prev-order" className="w-full bg-background text-xs h-9">
                      <SelectValue placeholder="Select previous active invoice..." />
                    </SelectTrigger>
                    <SelectContent>
                      {cancelPreview.previousActiveOrders.map((prev: any) => (
                        <SelectItem key={prev.id} value={String(prev.id)} className="text-xs">
                          Order #{prev.id}{prev.invoiceId ? ` (Inv #${prev.invoiceId})` : ""} • {prev.packageName || "Package"} • Exp: {toNepalDateInput(prev.packageEnd) || "—"}
                        </SelectItem>
                      ))}
                      <SelectItem value="NONE" className="text-xs text-muted-foreground">
                        Auto-subtract duration (do not restore from older invoice)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  {selectedPrev && (
                    <p className="text-[11px] text-indigo-800 dark:text-indigo-300">
                      Customer expiry date will revert to{" "}
                      <span className="font-mono font-semibold">{toNepalDateInput(selectedPrev.packageEnd) || "—"}</span>{" "}
                      (from Order #{selectedPrev.id} • {toNepalDateInput(selectedPrev.packageStart) || "—"} to {toNepalDateInput(selectedPrev.packageEnd) || "—"}).
                    </p>
                  )}
                </div>
              )
            })()}

            <div className="space-y-1.5">
              <Label htmlFor="invoices-cancel-reason">Cancellation Comment / Reason <span className="text-red-500">*</span></Label>
              <Input
                id="invoices-cancel-reason"
                placeholder="e.g. Wrong package / duplicate entry (required)"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                disabled={cancelSubmitting}
              />
            </div>

            <div className="rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 p-2.5 text-xs text-red-700 dark:text-red-300">
              {cancelPreview?.nextActiveOrder
                ? "Remaining active invoice dates and customer RADIUS expiration will be synced safely without wiping newer paid periods."
                : "Customer's subscription expiration date will be restored to the selected previous active invoice's expiry date and synced to RADIUS."}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={cancelSubmitting}
              onClick={() => setCancelTargetInvoice(null)}
            >
              Keep Invoice
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={cancelSubmitting || !cancelReason.trim()}
              onClick={async () => {
                if (!cancelTargetInvoice) return
                const cleanReason = cancelReason.trim()
                if (!cleanReason) {
                  toast.error("Please enter a cancellation comment/reason")
                  return
                }
                try {
                  setCancelSubmitting(true)
                  const res = await apiRequest(`/billing/orders/${cancelTargetInvoice.id}/cancel`, {
                    method: "POST",
                    body: JSON.stringify({
                      reason: cleanReason,
                      releaseInvoiceNumber: cancelReleaseInvoiceNo,
                      deductionAmount: Math.max(0, Number(cancelDeductionAmount || 0) || 0),
                      refundableAmount: Math.max(0, Number(cancelRefundableAmount || 0) || 0),
                      ...(cancelRestoreOrderId ? { restoreFromOrderId: cancelRestoreOrderId } : {}),
                      ...(cancelPreview?.nextActiveOrder ? {
                        adjustNextInvoiceDates: cancelAdjustNextDates,
                        nextOrderId: cancelPreview.nextActiveOrder.id,
                        ...(cancelAdjustNextDates && cancelNextStartDate ? { nextPackageStart: cancelNextStartDate } : {}),
                        ...(cancelAdjustNextDates && cancelNextEndDate ? { nextPackageEnd: cancelNextEndDate } : {}),
                      } : {}),
                    }),
                  })
                  const freedMsg = res?.releasedInvoiceNumber ? ` (Invoice #${res.releasedInvoiceNumber} freed for reuse)` : ""
                  const adjMsg = res?.adjustedNextOrder ? ` • Order #${res.adjustedNextOrder.id} updated` : ""
                  const refundMsg = res?.walletRefund?.refunded ? ` • Refunded NPR ${Number(res.walletRefund.refundableAmount || 0).toFixed(2)} to wallet` : ""
                  toast.success(`Invoice cancelled & expiry synced${freedMsg}${adjMsg}${refundMsg}`)
                  setCancelTargetInvoice(null)
                  setCancelReason("")
                  setCancelReleaseInvoiceNo(true)
                  fetchInvoices()
                } catch (err: any) {
                  toast.error(err?.message || "Failed to cancel invoice")
                } finally {
                  setCancelSubmitting(false)
                }
              }}
            >
              {cancelSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
              Confirm Cancel Invoice
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AccountingApiLogsDialog
        orderId={apiLogsTarget?.orderId ?? null}
        invoiceLabel={apiLogsTarget?.label}
        open={Boolean(apiLogsTarget)}
        onOpenChange={(open) => { if (!open) setApiLogsTarget(null) }}
      />
    </CardContainer>
  )
}
