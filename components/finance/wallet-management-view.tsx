"use client"

import React, { useState, useEffect, useMemo, useCallback } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { PageHeader } from "@/components/ui/page-header"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import {
  Wallet,
  Building2,
  GitBranch,
  ArrowRightLeft,
  PlusCircle,
  Send,
  RefreshCw,
  AlertTriangle,
  ShieldAlert,
  Search,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Banknote,
  ArrowRight,
  Info,
} from "lucide-react"
import { apiRequest } from "@/lib/api"
import { toast } from "react-hot-toast"

export type WalletViewMode = "company" | "organizations" | "branches" | "transactions"

interface PaymentMethodOption {
  code: string
  name: string
}

interface SubBranchWallet {
  id: number
  name: string
  code?: string | null
  parentId: number
  parentName: string
  parentBalance: number
  walletBalance: number
  isActive: boolean
  invoiceNumberRequired?: boolean
}

interface OrganizationWallet {
  id: number
  name: string
  code?: string | null
  parentId: null
  walletBalance: number
  isActive: boolean
  invoiceNumberRequired?: boolean
  subBranchCount: number
  subBranchesBalance: number
  subBranches: Array<{
    id: number
    name: string
    code?: string | null
    walletBalance: number
  }>
}

interface WalletSummaryData {
  isGlobal: boolean
  canManageCompanyWallet: boolean
  company: {
    id: number
    name: string
    walletBalance: number
  } | null
  totals: {
    companyBalance: number | null
    totalOrganizationBalance: number
    totalSubBranchBalance: number
    totalCompanyDeposited: number | null
    totalAllocatedToOrgs: number | null
    totalTransferredToBranches: number
  }
  organizations: OrganizationWallet[]
  subBranches: SubBranchWallet[]
  paymentMethods: PaymentMethodOption[]
}

interface WalletTransaction {
  id: number
  transactionType: "COMPANY_DEPOSIT" | "COMPANY_TO_ORG" | "ORG_TO_BRANCH" | string
  fromEntityType: string
  fromBranchId: number | null
  fromLabel: string
  toEntityType: string
  toBranchId: number | null
  toLabel: string
  amount: number
  paymentMethod: string
  referenceNumber: string | null
  notes: string | null
  fromBalanceBefore: number | null
  fromBalanceAfter: number | null
  toBalanceBefore: number | null
  toBalanceAfter: number | null
  performedById: number | null
  performedByName: string
  createdAt: string
}

function formatNPR(value: number | null | undefined): string {
  const num = Number(value || 0)
  return `NPR ${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatDateTime(value: string): string {
  const d = new Date(value)
  if (isNaN(d.getTime())) return value
  return d.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function getTxTypeMeta(type: string) {
  switch (type) {
    case "COMPANY_DEPOSIT":
      return {
        label: "Company Deposit",
        className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
      }
    case "COMPANY_TO_ORG":
      return {
        label: "Company → Org",
        className: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
      }
    case "ORG_TO_BRANCH":
      return {
        label: "Org → Branch",
        className: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30",
      }
    case "RECHARGE_DEDUCTION":
      return {
        label: "Customer Recharge",
        className: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
      }
    default:
      return {
        label: type,
        className: "bg-muted text-muted-foreground",
      }
  }
}

const MODE_CONFIG: Record<
  WalletViewMode,
  {
    title: string
    description: string
    breadcrumb: string
    icon: typeof Wallet
  }
> = {
  company: {
    title: "Company Main Account Wallet",
    description: "Add capital to the main company treasury and track company-level wallet balances.",
    breadcrumb: "Company Wallet",
    icon: Wallet,
  },
  organizations: {
    title: "Organization Wallets & Allocations",
    description: "Allocate funds from the Company Main Account to parent Organizations with balance validation.",
    breadcrumb: "Organization Wallets",
    icon: Building2,
  },
  branches: {
    title: "Sub-Branch Fund Transfers",
    description: "Transfer funds from a Parent Organization wallet to its Sub-Branches.",
    breadcrumb: "Branch Transfers",
    icon: GitBranch,
  },
  transactions: {
    title: "Wallet Transactions Ledger",
    description: "Complete audit trail of company deposits, organization allocations, and branch transfers.",
    breadcrumb: "Wallet Transactions",
    icon: ArrowRightLeft,
  },
}

export function WalletManagementView({ mode }: { mode: WalletViewMode }) {
  const router = useRouter()
  const [summary, setSummary] = useState<WalletSummaryData | null>(null)
  const [loadingSummary, setLoadingSummary] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  // Company Deposit form state
  const [depositAmount, setDepositAmount] = useState("")
  const [depositMethod, setDepositMethod] = useState("BANK_TRANSFER")
  const [depositRef, setDepositRef] = useState("")
  const [depositNotes, setDepositNotes] = useState("")

  // Company -> Organization transfer form state
  const [targetOrgId, setTargetOrgId] = useState("")
  const [orgAmount, setOrgAmount] = useState("")
  const [orgMethod, setOrgMethod] = useState("INTERNAL_TRANSFER")
  const [orgRef, setOrgRef] = useState("")
  const [orgNotes, setOrgNotes] = useState("")

  // Organization -> Branch transfer form state
  const [branchParentOrgFilter, setBranchParentOrgFilter] = useState("all")
  const [targetBranchId, setTargetBranchId] = useState("")
  const [branchAmount, setBranchAmount] = useState("")
  const [branchMethod, setBranchMethod] = useState("INTERNAL_TRANSFER")
  const [branchRef, setBranchRef] = useState("")
  const [branchNotes, setBranchNotes] = useState("")

  // Transactions ledger state
  const [transactions, setTransactions] = useState<WalletTransaction[]>([])
  const [loadingTx, setLoadingTx] = useState(true)
  const [txTotalVolume, setTxTotalVolume] = useState(0)
  const [txPagination, setTxPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 })
  const [txTypeFilter, setTxTypeFilter] = useState<string>(
    mode === "company" ? "COMPANY_DEPOSIT" : "all"
  )
  const [txOrgFilter, setTxOrgFilter] = useState("all")
  const [txBranchFilter, setTxBranchFilter] = useState("all")
  const [txMethodFilter, setTxMethodFilter] = useState("all")
  const [txFromDate, setTxFromDate] = useState("")
  const [txToDate, setTxToDate] = useState("")
  const [txSearch, setTxSearch] = useState("")
  const [txPage, setTxPage] = useState(1)

  // Directory table search
  const [dirSearch, setDirSearch] = useState("")

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true)
    try {
      const res = await apiRequest("/wallet/summary")
      if (res?.data) {
        setSummary(res.data)
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load wallet summary")
    } finally {
      setLoadingSummary(false)
    }
  }, [])

  const loadTransactions = useCallback(async () => {
    setLoadingTx(true)
    try {
      const params = new URLSearchParams()
      params.set("page", String(mode === "transactions" ? txPage : 1))
      params.set("limit", String(mode === "transactions" ? 25 : 10))
      if (mode === "transactions") {
        if (txTypeFilter !== "all") params.set("type", txTypeFilter)
        if (txOrgFilter !== "all") params.set("organizationId", txOrgFilter)
        if (txBranchFilter !== "all") params.set("branchId", txBranchFilter)
        if (txMethodFilter !== "all") params.set("paymentMethod", txMethodFilter)
        if (txFromDate) params.set("from", txFromDate)
        if (txToDate) params.set("to", txToDate)
        if (txSearch.trim()) params.set("search", txSearch.trim())
      } else if (mode === "company") {
        params.set("type", "COMPANY_DEPOSIT")
      } else if (mode === "organizations") {
        params.set("type", "COMPANY_TO_ORG")
      } else if (mode === "branches") {
        params.set("type", "ORG_TO_BRANCH")
      }

      const res = await apiRequest(`/wallet/transactions?${params.toString()}`)
      const payload = res?.data
      setTransactions(Array.isArray(payload?.transactions) ? payload.transactions : [])
      setTxTotalVolume(Number(payload?.totalVolume || 0))
      if (payload?.pagination) {
        setTxPagination(payload.pagination)
      }
    } catch (err: any) {
      console.error("Failed to load wallet transactions:", err)
    } finally {
      setLoadingTx(false)
    }
  }, [mode, txPage, txTypeFilter, txOrgFilter, txBranchFilter, txMethodFilter, txFromDate, txToDate, txSearch])

  useEffect(() => {
    loadSummary()
  }, [loadSummary])

  useEffect(() => {
    loadTransactions()
  }, [loadTransactions])

  const paymentMethods = summary?.paymentMethods || [
    { code: "CASH", name: "Cash" },
    { code: "BANK_TRANSFER", name: "Bank Transfer" },
    { code: "CHEQUE", name: "Cheque" },
    { code: "ESEWA", name: "eSewa" },
    { code: "KHALTI", name: "Khalti" },
    { code: "CONNECTIPS", name: "connectIPS" },
    { code: "FONEPAY", name: "Fonepay" },
    { code: "INTERNAL_TRANSFER", name: "Internal Wallet Transfer" },
  ]

  const organizations = summary?.organizations || []
  const subBranches = summary?.subBranches || []

  const orgOptions = useMemo(
    () =>
      organizations.map((org) => ({
        value: String(org.id),
        label: `${org.name}${org.code ? ` (${org.code})` : ""}`,
        description: `Balance: ${formatNPR(org.walletBalance)} · ${org.subBranchCount} sub-branch${org.subBranchCount === 1 ? "" : "es"}`,
      })),
    [organizations]
  )

  const filteredSubBranchesForSelect = useMemo(() => {
    if (branchParentOrgFilter === "all") return subBranches
    return subBranches.filter((sb) => String(sb.parentId) === branchParentOrgFilter)
  }, [subBranches, branchParentOrgFilter])

  const subBranchOptions = useMemo(
    () =>
      filteredSubBranchesForSelect.map((sb) => ({
        value: String(sb.id),
        label: `${sb.name}${sb.code ? ` (${sb.code})` : ""}`,
        description: `Org: ${sb.parentName} (Avail: ${formatNPR(sb.parentBalance)}) · Branch Bal: ${formatNPR(sb.walletBalance)}`,
      })),
    [filteredSubBranchesForSelect]
  )

  const selectedOrgForAllocation = useMemo(
    () => organizations.find((o) => String(o.id) === targetOrgId) || null,
    [organizations, targetOrgId]
  )

  const selectedSubBranch = useMemo(
    () => subBranches.find((sb) => String(sb.id) === targetBranchId) || null,
    [subBranches, targetBranchId]
  )

  const companyBalance = summary?.company?.walletBalance ?? 0
  const parsedOrgAmount = Number(orgAmount || 0)
  const orgExceedsCompany =
    parsedOrgAmount > 0 && summary?.company !== null && parsedOrgAmount > companyBalance

  const parsedBranchAmount = Number(branchAmount || 0)
  const branchExceedsParent =
    selectedSubBranch !== null &&
    parsedBranchAmount > 0 &&
    parsedBranchAmount > selectedSubBranch.parentBalance

  const filteredOrganizationsTable = useMemo(() => {
    const q = dirSearch.trim().toLowerCase()
    if (!q) return organizations
    return organizations.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        (o.code && o.code.toLowerCase().includes(q))
    )
  }, [organizations, dirSearch])

  const filteredBranchesTable = useMemo(() => {
    const q = dirSearch.trim().toLowerCase()
    return subBranches.filter((sb) => {
      if (branchParentOrgFilter !== "all" && String(sb.parentId) !== branchParentOrgFilter) {
        return false
      }
      if (!q) return true
      return (
        sb.name.toLowerCase().includes(q) ||
        sb.parentName.toLowerCase().includes(q) ||
        (sb.code && sb.code.toLowerCase().includes(q))
      )
    })
  }, [subBranches, branchParentOrgFilter, dirSearch])

  const handleDepositCompany = async (e: React.FormEvent) => {
    e.preventDefault()
    const amt = Number(depositAmount)
    if (!amt || amt <= 0) {
      toast.error("Please enter a valid deposit amount greater than 0.")
      return
    }
    setSubmitting(true)
    try {
      const res = await apiRequest("/wallet/company/deposit", {
        method: "POST",
        body: JSON.stringify({
          amount: amt,
          paymentMethod: depositMethod,
          referenceNumber: depositRef.trim() || null,
          notes: depositNotes.trim() || null,
        }),
      })
      toast.success(res?.message || "Funds added to Company Main Account")
      setDepositAmount("")
      setDepositRef("")
      setDepositNotes("")
      await Promise.all([loadSummary(), loadTransactions()])
    } catch (err: any) {
      toast.error(err?.message || "Failed to deposit funds")
    } finally {
      setSubmitting(false)
    }
  }

  const handleAllocateToOrganization = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!targetOrgId) {
      toast.error("Please select a target Organization.")
      return
    }
    const amt = Number(orgAmount)
    if (!amt || amt <= 0) {
      toast.error("Please enter a valid allocation amount greater than 0.")
      return
    }
    if (orgExceedsCompany) {
      toast.error(
        `Insufficient Company Main Account balance. Available: ${formatNPR(companyBalance)}`
      )
      return
    }
    setSubmitting(true)
    try {
      const res = await apiRequest("/wallet/transfer/organization", {
        method: "POST",
        body: JSON.stringify({
          organizationId: Number(targetOrgId),
          amount: amt,
          paymentMethod: orgMethod,
          referenceNumber: orgRef.trim() || null,
          notes: orgNotes.trim() || null,
        }),
      })
      toast.success(res?.message || "Funds allocated to Organization")
      setOrgAmount("")
      setOrgRef("")
      setOrgNotes("")
      await Promise.all([loadSummary(), loadTransactions()])
    } catch (err: any) {
      toast.error(err?.message || "Allocation failed")
    } finally {
      setSubmitting(false)
    }
  }

  const handleTransferToBranch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!targetBranchId) {
      toast.error("Please select a target Sub-Branch.")
      return
    }
    const amt = Number(branchAmount)
    if (!amt || amt <= 0) {
      toast.error("Please enter a valid transfer amount greater than 0.")
      return
    }
    if (selectedSubBranch && amt > selectedSubBranch.parentBalance) {
      toast.error(
        `Insufficient balance in parent organization "${selectedSubBranch.parentName}". Available: ${formatNPR(selectedSubBranch.parentBalance)}`
      )
      return
    }
    setSubmitting(true)
    try {
      const res = await apiRequest("/wallet/transfer/branch", {
        method: "POST",
        body: JSON.stringify({
          branchId: Number(targetBranchId),
          amount: amt,
          paymentMethod: branchMethod,
          referenceNumber: branchRef.trim() || null,
          notes: branchNotes.trim() || null,
        }),
      })
      toast.success(res?.message || "Funds transferred to Sub-Branch")
      setBranchAmount("")
      setBranchRef("")
      setBranchNotes("")
      await Promise.all([loadSummary(), loadTransactions()])
    } catch (err: any) {
      toast.error(err?.message || "Branch transfer failed")
    } finally {
      setSubmitting(false)
    }
  }

  const canSeeCompanyAccount = Boolean(summary?.canManageCompanyWallet)

  // Redirect non-company-admin / branch users away from /finance/wallet/company immediately
  useEffect(() => {
    if (mode === "company" && !loadingSummary && summary && !summary.canManageCompanyWallet) {
      const fallback =
        summary.organizations.length > 0
          ? "/finance/wallet/organizations"
          : summary.subBranches.length > 0
            ? "/finance/wallet/branches"
            : "/finance/wallet/transactions"
      router.replace(fallback)
    }
  }, [mode, loadingSummary, summary, router])

  const meta = MODE_CONFIG[mode]

  const txOrgOptions = useMemo(
    () => [
      { value: "all", label: "All Organizations" },
      ...organizations.map((o) => ({ value: String(o.id), label: o.name })),
    ],
    [organizations]
  )

  const txBranchOptions = useMemo(() => {
    const filtered =
      txOrgFilter === "all"
        ? subBranches
        : subBranches.filter((b) => String(b.parentId) === txOrgFilter)
    return [
      { value: "all", label: "All Sub-Branches" },
      ...filtered.map((b) => ({
        value: String(b.id),
        label: b.name,
        description: b.parentName,
      })),
    ]
  }, [subBranches, txOrgFilter])

  const handleRefreshAll = () => {
    loadSummary()
    loadTransactions()
  }

  if (mode === "company" && (loadingSummary || !canSeeCompanyAccount)) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-24 text-muted-foreground gap-2">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading wallet...</span>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={meta.title}
          description={
            mode === "organizations" && !canSeeCompanyAccount
              ? "View your Organization wallet balance and sub-branch wallet summary."
              : meta.description
          }
          icon={meta.icon}
          breadcrumbs={[
            { label: "Finance", href: "/finance/transactions" },
            {
              label: "Wallet & Transfers",
              href: canSeeCompanyAccount ? "/finance/wallet/company" : "/finance/wallet/organizations",
            },
            { label: meta.breadcrumb },
          ]}
          actions={[
            {
              label: "Refresh",
              onClick: handleRefreshAll,
              variant: "outline",
              icon: <RefreshCw className="h-4 w-4" />,
            },
          ]}
        />

        {/* Quick Navigation Tabs across Wallet Submenus */}
        <div className="flex flex-wrap gap-2 border-b pb-3">
          {canSeeCompanyAccount && (
            <Link href="/finance/wallet/company">
              <Button variant={mode === "company" ? "default" : "outline"} size="sm" className="gap-2">
                <Wallet className="h-4 w-4" />
                Company Wallet
              </Button>
            </Link>
          )}
          <Link href="/finance/wallet/organizations">
            <Button variant={mode === "organizations" ? "default" : "outline"} size="sm" className="gap-2">
              <Building2 className="h-4 w-4" />
              Organization Wallets
            </Button>
          </Link>
          <Link href="/finance/wallet/branches">
            <Button variant={mode === "branches" ? "default" : "outline"} size="sm" className="gap-2">
              <GitBranch className="h-4 w-4" />
              Branch Transfers
            </Button>
          </Link>
          <Link href="/finance/wallet/transactions">
            <Button variant={mode === "transactions" ? "default" : "outline"} size="sm" className="gap-2">
              <ArrowRightLeft className="h-4 w-4" />
              Wallet Transactions
            </Button>
          </Link>
        </div>

        {/* Summary KPI Cards */}
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${canSeeCompanyAccount ? "lg:grid-cols-4" : "lg:grid-cols-3"} gap-4`}>
          {canSeeCompanyAccount && (
            <CardContainer gradientColor="#10B981" className="p-0">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Company Main Account
                  </p>
                  <p className="text-2xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
                    {loadingSummary ? "—" : formatNPR(summary?.totals?.companyBalance)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Deposited: {formatNPR(summary?.totals?.totalCompanyDeposited)}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Wallet className="h-5 w-5" />
                </div>
              </div>
            </CardContainer>
          )}

          <CardContainer gradientColor="#3B82F6" className="p-0">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Organization Wallets
                </p>
                <p className="text-2xl font-bold mt-1 text-blue-600 dark:text-blue-400">
                  {loadingSummary ? "—" : formatNPR(summary?.totals?.totalOrganizationBalance)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {organizations.length} organization{organizations.length === 1 ? "" : "s"}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <Building2 className="h-5 w-5" />
              </div>
            </div>
          </CardContainer>

          <CardContainer gradientColor="#8B5CF6" className="p-0">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Sub-Branch Wallets
                </p>
                <p className="text-2xl font-bold mt-1 text-purple-600 dark:text-purple-400">
                  {loadingSummary ? "—" : formatNPR(summary?.totals?.totalSubBranchBalance)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {subBranches.length} sub-branch{subBranches.length === 1 ? "" : "es"}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
                <GitBranch className="h-5 w-5" />
              </div>
            </div>
          </CardContainer>

          <CardContainer gradientColor="#F59E0B" className="p-0">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {canSeeCompanyAccount ? "Total Allocated to Orgs" : "Transferred to Branches"}
                </p>
                <p className="text-2xl font-bold mt-1 text-amber-600 dark:text-amber-400">
                  {loadingSummary
                    ? "—"
                    : formatNPR(
                        canSeeCompanyAccount
                          ? summary?.totals?.totalAllocatedToOrgs
                          : summary?.totals?.totalTransferredToBranches
                      )}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Branch transfers: {formatNPR(summary?.totals?.totalTransferredToBranches)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Banknote className="h-5 w-5" />
              </div>
            </div>
          </CardContainer>
        </div>

        {/* ===================== MODE: COMPANY WALLET ===================== */}
        {mode === "company" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5">
              <CardContainer
                title="Add Funds to Company Main Account"
                description="Deposit capital into the main company wallet so Admin / Finance can allocate it to Organizations."
                gradientColor="#10B981"
              >
                {!loadingSummary && summary && !summary.canManageCompanyWallet ? (
                  <div className="flex items-start gap-3 p-4 rounded-lg bg-amber-500/10 border border-amber-500/30 text-sm text-amber-700 dark:text-amber-300">
                    <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Global Admin / Finance Access Required</p>
                      <p className="mt-1">
                        Only Company Administrators or Global Finance users can deposit capital into the Company Main Account.
                      </p>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleDepositCompany} className="space-y-4">
                    <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                      <span className="text-sm font-medium">Current Main Account Balance</span>
                      <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                        {formatNPR(companyBalance)}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="depositAmount">Deposit Amount (NPR) *</Label>
                      <Input
                        id="depositAmount"
                        type="number"
                        step="0.01"
                        min="1"
                        placeholder="e.g. 500000"
                        value={depositAmount}
                        onChange={(e) => setDepositAmount(e.target.value)}
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Payment / Funding Mode *</Label>
                      <Select value={depositMethod} onValueChange={setDepositMethod}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select payment mode" />
                        </SelectTrigger>
                        <SelectContent>
                          {paymentMethods.map((m) => (
                            <SelectItem key={m.code} value={m.code}>
                              {m.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="depositRef">Reference / Voucher / Cheque No.</Label>
                      <Input
                        id="depositRef"
                        placeholder="e.g. BANK-VCH-2026-001"
                        value={depositRef}
                        onChange={(e) => setDepositRef(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="depositNotes">Notes / Remarks</Label>
                      <Textarea
                        id="depositNotes"
                        rows={3}
                        placeholder="e.g. Monthly treasury capital top-up"
                        value={depositNotes}
                        onChange={(e) => setDepositNotes(e.target.value)}
                      />
                    </div>

                    <Button type="submit" className="w-full gap-2" disabled={submitting}>
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <PlusCircle className="h-4 w-4" />
                      )}
                      Add Funds to Company Account
                    </Button>
                  </form>
                )}
              </CardContainer>
            </div>

            <div className="lg:col-span-7">
              <CardContainer
                title="Recent Company Deposits"
                description="Latest capital additions recorded in the Company Main Account."
                action={
                  <Link href="/finance/wallet/transactions">
                    <Button variant="outline" size="sm">
                      View Full Ledger
                    </Button>
                  </Link>
                }
              >
                <TransactionMiniTable transactions={transactions} loading={loadingTx} />
              </CardContainer>
            </div>
          </div>
        )}

        {/* ===================== MODE: ORGANIZATION WALLETS ===================== */}
        {mode === "organizations" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {canSeeCompanyAccount && (
              <div className="lg:col-span-5">
                <CardContainer
                  title="Allocate Funds to Organization"
                  description="Transfers funds from the Company Main Account into a Parent Organization's wallet."
                  gradientColor="#3B82F6"
                >
                  <form onSubmit={handleAllocateToOrganization} className="space-y-4">
                    <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Company Main Account Available:</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {formatNPR(companyBalance)}
                        </span>
                      </div>
                      {selectedOrgForAllocation && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">
                            {selectedOrgForAllocation.name} Current Balance:
                          </span>
                          <span className="font-semibold text-blue-600 dark:text-blue-400">
                            {formatNPR(selectedOrgForAllocation.walletBalance)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label>Target Organization *</Label>
                      <SearchableSelect
                        options={orgOptions}
                        value={targetOrgId}
                        onValueChange={(v) => setTargetOrgId(typeof v === "string" ? v : v[0] || "")}
                        placeholder="Search & select Organization..."
                        emptyMessage="No organizations found."
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="orgAmount">Allocation Amount (NPR) *</Label>
                      <Input
                        id="orgAmount"
                        type="number"
                        step="0.01"
                        min="1"
                        placeholder="e.g. 50000"
                        value={orgAmount}
                        onChange={(e) => setOrgAmount(e.target.value)}
                        required
                      />
                      {orgExceedsCompany && (
                        <p className="text-xs text-destructive flex items-center gap-1 mt-1">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Insufficient Company Main Account balance ({formatNPR(companyBalance)} available).
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label>Payment / Transfer Mode *</Label>
                      <Select value={orgMethod} onValueChange={setOrgMethod}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select transfer mode" />
                        </SelectTrigger>
                        <SelectContent>
                          {paymentMethods.map((m) => (
                            <SelectItem key={m.code} value={m.code}>
                              {m.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="orgRef">Reference Number</Label>
                      <Input
                        id="orgRef"
                        placeholder="e.g. ALLOC-2026-014"
                        value={orgRef}
                        onChange={(e) => setOrgRef(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="orgNotes">Notes / Purpose</Label>
                      <Textarea
                        id="orgNotes"
                        rows={2}
                        placeholder="Optional transfer notes"
                        value={orgNotes}
                        onChange={(e) => setOrgNotes(e.target.value)}
                      />
                    </div>

                    <Button
                      type="submit"
                      className="w-full gap-2"
                      disabled={submitting || orgExceedsCompany || !targetOrgId}
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      Allocate from Company Account
                    </Button>
                  </form>
                </CardContainer>
              </div>
            )}

            <div className={`${canSeeCompanyAccount ? "lg:col-span-7" : "lg:col-span-12"} space-y-6`}>
              <CardContainer
                title="Organization Wallets Directory"
                description="Live balances across all parent Organizations and their sub-branches."
                action={
                  <div className="relative w-56">
                    <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-muted-foreground" />
                    <Input
                      className="pl-8 h-9"
                      placeholder="Search organizations..."
                      value={dirSearch}
                      onChange={(e) => setDirSearch(e.target.value)}
                    />
                  </div>
                }
              >
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Organization</TableHead>
                        <TableHead className="text-right">Org Wallet</TableHead>
                        <TableHead className="text-center">Sub-Branches</TableHead>
                        <TableHead className="text-right">Sub-Branch Total</TableHead>
                        {summary?.canManageCompanyWallet && <TableHead className="text-right">Action</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loadingSummary ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                            <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                            Loading organization wallets...
                          </TableCell>
                        </TableRow>
                      ) : filteredOrganizationsTable.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                            No organizations found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredOrganizationsTable.map((org) => (
                          <TableRow key={org.id}>
                            <TableCell>
                              <div className="font-medium">{org.name}</div>
                              {org.code && (
                                <div className="text-xs text-muted-foreground">{org.code}</div>
                              )}
                            </TableCell>
                            <TableCell className="text-right font-semibold text-blue-600 dark:text-blue-400">
                              {formatNPR(org.walletBalance)}
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge variant="secondary">{org.subBranchCount}</Badge>
                            </TableCell>
                            <TableCell className="text-right text-muted-foreground">
                              {formatNPR(org.subBranchesBalance)}
                            </TableCell>
                            {summary?.canManageCompanyWallet && (
                              <TableCell className="text-right">
                                <Button
                                  size="sm"
                                  variant={targetOrgId === String(org.id) ? "default" : "outline"}
                                  onClick={() => setTargetOrgId(String(org.id))}
                                >
                                  Select
                                </Button>
                              </TableCell>
                            )}
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContainer>

              <CardContainer
                title={
                  canSeeCompanyAccount
                    ? "Recent Company → Organization Allocations"
                    : "Recent Wallet Credits to Organization"
                }
              >
                <TransactionMiniTable transactions={transactions} loading={loadingTx} />
              </CardContainer>
            </div>
          </div>
        )}

        {/* ===================== MODE: BRANCH TRANSFERS ===================== */}
        {mode === "branches" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5">
              <CardContainer
                title="Transfer Funds to Sub-Branch"
                description="Funds are always validated and deducted from the Sub-Branch's Parent Organization wallet."
                gradientColor="#8B5CF6"
              >
                <form onSubmit={handleTransferToBranch} className="space-y-4">
                  <div className="flex items-start gap-2.5 p-3 rounded-lg bg-purple-500/10 border border-purple-500/20 text-xs text-purple-800 dark:text-purple-200">
                    <Info className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      <strong>Strict Parent Deduction Rule:</strong> Even when initiated by an Admin or Account Finance user, transferring funds to a Sub-Branch strictly validates and deducts from its <strong>Parent Organization wallet</strong> — never from the Company Main Account.
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Filter by Parent Organization (Optional)</Label>
                    <SearchableSelect
                      options={[
                        { value: "all", label: "All Parent Organizations" },
                        ...orgOptions,
                      ]}
                      value={branchParentOrgFilter}
                      onValueChange={(v) => {
                        const val = typeof v === "string" ? v : v[0] || "all"
                        setBranchParentOrgFilter(val)
                        setTargetBranchId("")
                      }}
                      placeholder="Filter by parent organization..."
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Target Sub-Branch *</Label>
                    <SearchableSelect
                      options={subBranchOptions}
                      value={targetBranchId}
                      onValueChange={(v) => setTargetBranchId(typeof v === "string" ? v : v[0] || "")}
                      placeholder="Search & select Sub-Branch..."
                      emptyMessage="No sub-branches available under this organization."
                    />
                  </div>

                  {selectedSubBranch && (
                    <div className="p-3 rounded-lg bg-muted/60 border space-y-1.5 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Parent Organization:</span>
                        <span className="font-semibold">{selectedSubBranch.parentName}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Parent Available Balance:</span>
                        <span
                          className={`font-bold ${
                            selectedSubBranch.parentBalance <= 0
                              ? "text-destructive"
                              : "text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {formatNPR(selectedSubBranch.parentBalance)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Sub-Branch Current Balance:</span>
                        <span className="font-semibold text-purple-600 dark:text-purple-400">
                          {formatNPR(selectedSubBranch.walletBalance)}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="branchAmount">Transfer Amount (NPR) *</Label>
                    <Input
                      id="branchAmount"
                      type="number"
                      step="0.01"
                      min="1"
                      placeholder="e.g. 2000"
                      value={branchAmount}
                      onChange={(e) => setBranchAmount(e.target.value)}
                      required
                    />
                    {branchExceedsParent && selectedSubBranch && (
                      <p className="text-xs text-destructive flex items-center gap-1 mt-1">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        Insufficient balance in &quot;{selectedSubBranch.parentName}&quot; (Available:{" "}
                        {formatNPR(selectedSubBranch.parentBalance)}). Allocate funds to the Parent Organization first.
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label>Payment / Transfer Mode *</Label>
                    <Select value={branchMethod} onValueChange={setBranchMethod}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select transfer mode" />
                      </SelectTrigger>
                      <SelectContent>
                        {paymentMethods.map((m) => (
                          <SelectItem key={m.code} value={m.code}>
                            {m.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="branchRef">Reference Number</Label>
                    <Input
                      id="branchRef"
                      placeholder="e.g. BR-TRF-2026-009"
                      value={branchRef}
                      onChange={(e) => setBranchRef(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="branchNotes">Notes / Remarks</Label>
                    <Textarea
                      id="branchNotes"
                      rows={2}
                      placeholder="Optional transfer notes"
                      value={branchNotes}
                      onChange={(e) => setBranchNotes(e.target.value)}
                    />
                  </div>

                  <Button
                    type="submit"
                    className="w-full gap-2"
                    disabled={submitting || branchExceedsParent || !targetBranchId}
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Transfer from Parent Organization
                  </Button>
                </form>
              </CardContainer>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <CardContainer
                title="Sub-Branch Wallets Directory"
                description="Current wallet balances for each Sub-Branch alongside its Parent Organization's available balance."
                action={
                  <div className="relative w-56">
                    <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-muted-foreground" />
                    <Input
                      className="pl-8 h-9"
                      placeholder="Search branches..."
                      value={dirSearch}
                      onChange={(e) => setDirSearch(e.target.value)}
                    />
                  </div>
                }
              >
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sub-Branch</TableHead>
                        <TableHead>Parent Organization</TableHead>
                        <TableHead className="text-right">Parent Balance</TableHead>
                        <TableHead className="text-right">Branch Wallet</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loadingSummary ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                            <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                            Loading sub-branch wallets...
                          </TableCell>
                        </TableRow>
                      ) : filteredBranchesTable.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                            No sub-branches found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredBranchesTable.map((sb) => (
                          <TableRow key={sb.id}>
                            <TableCell>
                              <div className="font-medium">{sb.name}</div>
                              {sb.code && (
                                <div className="text-xs text-muted-foreground">{sb.code}</div>
                              )}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {sb.parentName}
                            </TableCell>
                            <TableCell className="text-right text-sm font-medium text-blue-600 dark:text-blue-400">
                              {formatNPR(sb.parentBalance)}
                            </TableCell>
                            <TableCell className="text-right font-semibold text-purple-600 dark:text-purple-400">
                              {formatNPR(sb.walletBalance)}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                variant={targetBranchId === String(sb.id) ? "default" : "outline"}
                                onClick={() => setTargetBranchId(String(sb.id))}
                              >
                                Select
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContainer>

              <CardContainer title="Recent Organization → Branch Transfers">
                <TransactionMiniTable transactions={transactions} loading={loadingTx} />
              </CardContainer>
            </div>
          </div>
        )}

        {/* ===================== MODE: TRANSACTIONS LEDGER ===================== */}
        {mode === "transactions" && (
          <CardContainer
            title="Wallet Transactions & Transfer Ledger"
            description={`Showing ${txPagination.total} matching record(s) · Filtered Volume: ${formatNPR(txTotalVolume)}`}
            gradientColor="#6366F1"
          >
            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
              <div className="space-y-1">
                <Label className="text-xs">Transaction Type</Label>
                <Select
                  value={txTypeFilter}
                  onValueChange={(v) => {
                    setTxTypeFilter(v)
                    setTxPage(1)
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    {canSeeCompanyAccount && (
                      <SelectItem value="COMPANY_DEPOSIT">Company Deposit</SelectItem>
                    )}
                    <SelectItem value="COMPANY_TO_ORG">
                      {canSeeCompanyAccount ? "Company → Organization" : "Head Office → Organization"}
                    </SelectItem>
                    <SelectItem value="ORG_TO_BRANCH">Organization → Branch</SelectItem>
                    <SelectItem value="RECHARGE_DEDUCTION">Customer Recharge</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Organization</Label>
                <SearchableSelect
                  options={txOrgOptions}
                  value={txOrgFilter}
                  onValueChange={(v) => {
                    setTxOrgFilter(typeof v === "string" ? v : v[0] || "all")
                    setTxBranchFilter("all")
                    setTxPage(1)
                  }}
                  placeholder="All Organizations"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Sub-Branch</Label>
                <SearchableSelect
                  options={txBranchOptions}
                  value={txBranchFilter}
                  onValueChange={(v) => {
                    setTxBranchFilter(typeof v === "string" ? v : v[0] || "all")
                    setTxPage(1)
                  }}
                  placeholder="All Sub-Branches"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Payment Mode</Label>
                <Select
                  value={txMethodFilter}
                  onValueChange={(v) => {
                    setTxMethodFilter(v)
                    setTxPage(1)
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Modes</SelectItem>
                    {paymentMethods.map((m) => (
                      <SelectItem key={m.code} value={m.code}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">From Date</Label>
                <Input
                  type="date"
                  value={txFromDate}
                  onChange={(e) => {
                    setTxFromDate(e.target.value)
                    setTxPage(1)
                  }}
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">To Date</Label>
                <Input
                  type="date"
                  value={txToDate}
                  onChange={(e) => {
                    setTxToDate(e.target.value)
                    setTxPage(1)
                  }}
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Search (Reference, Notes, User, Organization)</Label>
                <div className="relative">
                  <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    placeholder="Search transactions..."
                    value={txSearch}
                    onChange={(e) => {
                      setTxSearch(e.target.value)
                      setTxPage(1)
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date & Time</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>From → To</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Mode & Ref</TableHead>
                    <TableHead>Balance Impact</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead>By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loadingTx ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-10 text-muted-foreground">
                        <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                        Loading wallet transactions...
                      </TableCell>
                    </TableRow>
                  ) : transactions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-10 text-muted-foreground">
                        No wallet transactions found for the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    transactions.map((tx) => {
                      const typeMeta = getTxTypeMeta(tx.transactionType)
                      return (
                        <TableRow key={tx.id}>
                          <TableCell className="whitespace-nowrap text-xs">
                            <div className="font-medium">{formatDateTime(tx.createdAt)}</div>
                            <div className="text-muted-foreground">#{tx.id}</div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            <Badge variant="outline" className={typeMeta.className}>
                              {typeMeta.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-medium">{tx.fromLabel}</span>
                              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              <span className="font-semibold">{tx.toLabel}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-bold whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                            {formatNPR(tx.amount)}
                          </TableCell>
                          <TableCell className="text-xs whitespace-nowrap">
                            <Badge variant="secondary" className="text-[11px]">
                              {tx.paymentMethod}
                            </Badge>
                            {tx.referenceNumber && (
                              <div className="text-muted-foreground mt-0.5 font-mono">
                                {tx.referenceNumber}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs whitespace-nowrap">
                            {tx.fromBalanceBefore !== null && tx.fromBalanceAfter !== null && (
                              <div className="text-rose-600 dark:text-rose-400">
                                From: {formatNPR(tx.fromBalanceBefore)} → {formatNPR(tx.fromBalanceAfter)}
                              </div>
                            )}
                            {tx.toBalanceBefore !== null && tx.toBalanceAfter !== null && (
                              <div className="text-emerald-600 dark:text-emerald-400">
                                To: {formatNPR(tx.toBalanceBefore)} → {formatNPR(tx.toBalanceAfter)}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs max-w-[200px] truncate" title={tx.notes || ""}>
                            {tx.notes || "—"}
                          </TableCell>
                          <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                            {tx.performedByName}
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {txPagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-4 border-t mt-4 text-sm">
                <span className="text-muted-foreground">
                  Page {txPagination.page} of {txPagination.totalPages} ({txPagination.total} total)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={txPagination.page <= 1}
                    onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={txPagination.page >= txPagination.totalPages}
                    onClick={() => setTxPage((p) => Math.min(txPagination.totalPages, p + 1))}
                  >
                    Next
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </CardContainer>
        )}
      </div>
    </DashboardLayout>
  )
}

function TransactionMiniTable({
  transactions,
  loading,
}: {
  transactions: WalletTransaction[]
  loading: boolean
}) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>From → To</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead>Mode / Ref</TableHead>
            <TableHead>By</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <TableRow>
              <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
                Loading transactions...
              </TableCell>
            </TableRow>
          ) : transactions.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                No transactions recorded yet.
              </TableCell>
            </TableRow>
          ) : (
            transactions.map((tx) => (
              <TableRow key={tx.id}>
                <TableCell className="text-xs whitespace-nowrap">
                  {formatDateTime(tx.createdAt)}
                </TableCell>
                <TableCell className="text-xs">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span>{tx.fromLabel}</span>
                    <ArrowRight className="h-3 w-3 text-muted-foreground" />
                    <span className="font-semibold">{tx.toLabel}</span>
                  </div>
                  {tx.notes && (
                    <div className="text-[11px] text-muted-foreground truncate max-w-[220px]">
                      {tx.notes}
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-right font-semibold text-xs whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                  {formatNPR(tx.amount)}
                </TableCell>
                <TableCell className="text-xs whitespace-nowrap">
                  <Badge variant="secondary" className="text-[10px]">
                    {tx.paymentMethod}
                  </Badge>
                  {tx.referenceNumber && (
                    <div className="text-[11px] text-muted-foreground font-mono">
                      {tx.referenceNumber}
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                  {tx.performedByName}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )
}
