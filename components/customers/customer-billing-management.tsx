"use client"

import React, { useState } from "react"
import { ProfileSectionCard, ProfileDetailRow } from "@/components/customers/customer-profile-artwork"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { 
    Calendar, 
    Plus, 
    Trash2, 
    Clock, 
    Pause, 
    Play, 
    History,
    AlertCircle,
    CheckCircle2,
    CalendarDays
} from "lucide-react"
import { apiRequest } from "@/lib/api"
import { toast } from "@/hooks/use-toast"
import { useAuth } from "@/contexts/AuthContext"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"

interface BillingProps {
    customer: any
    refreshCustomer: () => void | Promise<void>
    controlsOnly?: boolean
}

export function CustomerBillingManagement({ customer, refreshCustomer, controlsOnly = false }: BillingProps) {
    const { user, hasPermission } = useAuth()
    const [loading, setLoading] = useState(false)
    const [showExtendDialog, setShowExtendDialog] = useState(false)
    const [extendDays, setExtendDays] = useState("3")
    const [extendToDate, setExtendToDate] = useState("")
    const [extendType, setExtendType] = useState<"grace" | "special_grace" | "compensation" | "admin_extension" | "admin_set_expiry">("grace")
    const [setExpiryMode, setSetExpiryMode] = useState<"non_deductible" | "deductible">("non_deductible")
    const [showPauseDialog, setShowPauseDialog] = useState(false)
    const [pauseComment, setPauseComment] = useState("")
    const [configuredGraceDays, setConfiguredGraceDays] = useState(3)
    const [specialGraceMaxDays, setSpecialGraceMaxDays] = useState(10)
    const [graceAllowedBeforeExpiryDays, setGraceAllowedBeforeExpiryDays] = useState(0)

    const latestSub = customer.customerSubscriptions?.[0]

    const isGlobalAdmin = React.useMemo(() => {
        if (!user) return false
        const roleStr = typeof user.role === 'string' ? user.role : (user.role?.name || '')
        const roleName = roleStr.toLowerCase()
        return ['administrator', 'admin', 'isp_admin', 'super_admin', 'super admin', 'global admin', 'global_admin'].includes(roleName)
    }, [user])

    const canSetExpiryDate = isGlobalAdmin || hasPermission("sub_set_expiry_date")
    const canExtendSubscription = isGlobalAdmin || hasPermission("sub_extend_subscription")
    const canSpecialGrace = isGlobalAdmin || hasPermission("sub_special_grace")
    const canEnableDiscount =
        isGlobalAdmin ||
        hasPermission("finance_enable_discount_in_invoice") ||
        hasPermission("finance_discount_up_to_50") ||
        hasPermission("finance_discount_up_to_60") ||
        hasPermission("finance_discount_up_to_70") ||
        hasPermission("finance_discount_up_to_80") ||
        hasPermission("finance_discount_up_to_90") ||
        hasPermission("finance_discount_100_no_invoice")

    React.useEffect(() => {
        if (latestSub?.isTrial) {
            setExtendType("compensation")
        } else {
            setExtendType("grace")
        }
    }, [latestSub])

    React.useEffect(() => {
        apiRequest<Record<string, string>>("/settings")
            .then(settings => {
                setConfiguredGraceDays(Math.max(1, Number(settings?.maxStaffGraceDays || 3)))
                setSpecialGraceMaxDays(Math.max(1, Number(settings?.specialGraceMaxDays || 10)))
                setGraceAllowedBeforeExpiryDays(Math.max(0, Number(settings?.graceAllowedBeforeExpiryDays || 0)))
            })
            .catch(() => {
                setConfiguredGraceDays(3)
                setSpecialGraceMaxDays(10)
                setGraceAllowedBeforeExpiryDays(0)
            })
    }, [])

    const usedGraceDays = Math.max(0, Number(latestSub?.graceDaysBalance || 0))
    const remainingSpecialGraceDays = Math.max(0, specialGraceMaxDays - usedGraceDays)

    const openExtendDialog = (type: "grace" | "special_grace" | "compensation" | "admin_extension" | "admin_set_expiry") => {
        setExtendType(type)
        if (type === "admin_set_expiry") {
            setSetExpiryMode("non_deductible")
            setExtendDays("0")
            const fallbackDate = latestSub?.planEnd
                ? new Date(latestSub.planEnd).toISOString().slice(0, 10)
                : new Date().toISOString().slice(0, 10)
            setExtendToDate(fallbackDate)
        } else if (type === "special_grace") {
            const defaultDays = Math.min(3, Math.max(1, remainingSpecialGraceDays || specialGraceMaxDays))
            setExtendDays(String(defaultDays))
            setExtendToDate("")
        } else {
            setExtendDays(type === "grace" ? String(configuredGraceDays) : "3")
            setExtendToDate("")
        }
        setShowExtendDialog(true)
    }

    const handleExtend = async () => {
        if (extendType === "special_grace") {
            const parsedDays = Number(extendDays)
            if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > specialGraceMaxDays) {
                toast({
                    title: "Invalid Special Grace Days",
                    description: `Please enter between 1 and ${specialGraceMaxDays} day(s).`,
                    variant: "destructive"
                })
                return
            }
            if (parsedDays > remainingSpecialGraceDays) {
                toast({
                    title: "Special Grace Limit Reached",
                    description: remainingSpecialGraceDays > 0
                        ? `Only ${remainingSpecialGraceDays} additional day(s) allowed in this cycle (max ${specialGraceMaxDays} days).`
                        : `Maximum Special Grace limit (${specialGraceMaxDays} days) already used in this cycle.`,
                    variant: "destructive"
                })
                return
            }
        }
        setLoading(true)
        try {
            await apiRequest("/billing/extend", {
                method: "POST",
                body: JSON.stringify({
                    customerId: customer.id,
                    days: extendType === "grace" ? configuredGraceDays : extendDays,
                    extendToDate: (extendType === "grace" || extendType === "special_grace") ? undefined : (extendToDate || undefined),
                    type: extendType,
                    extensionMode: extendType === "admin_set_expiry" ? setExpiryMode : undefined
                })
            })
            toast({ title: "Success", description: "Subscription extended successfully" })
            setShowExtendDialog(false)
            await refreshCustomer()
        } catch (error: any) {
            toast({ title: "Error", description: error.message, variant: "destructive" })
        } finally {
            setLoading(false)
        }
    }

    const handlePauseToggle = async () => {
        if (!latestSub?.isPaused) {
            setPauseComment("")
            setShowPauseDialog(true)
            return
        }
        setLoading(true)
        try {
            await apiRequest("/billing/pause-play", {
                method: "POST",
                body: JSON.stringify({
                    customerId: customer.id,
                    action: 'play'
                })
            })
            toast({ title: "Success", description: "Subscription resumed successfully" })
            await refreshCustomer()
        } catch (error: any) {
            toast({ title: "Error", description: error.message, variant: "destructive" })
        } finally {
            setLoading(false)
        }
    }

    const handleConfirmPause = async () => {
        const trimmedComment = pauseComment.trim()
        if (!trimmedComment) {
            toast({ title: "Required", description: "Please enter a comment before pausing service", variant: "destructive" })
            return
        }
        setLoading(true)
        try {
            await apiRequest("/billing/pause-play", {
                method: "POST",
                body: JSON.stringify({
                    customerId: customer.id,
                    action: 'pause',
                    comment: trimmedComment
                })
            })
            setShowPauseDialog(false)
            setPauseComment("")
            toast({ title: "Success", description: "Subscription paused successfully" })
            await refreshCustomer()
        } catch (error: any) {
            toast({ title: "Error", description: error.message, variant: "destructive" })
        } finally {
            setLoading(false)
        }
    }

    const hasSubscribedPackage = Boolean(customer?.subscribedPkg?.id || customer?.subscribedPkgId || customer?.assignedPkg)

    if (!latestSub && !hasSubscribedPackage && !canSetExpiryDate && !canExtendSubscription && !canSpecialGrace) {
        return (
            <div className="flex flex-col items-center justify-center p-12 text-center border-2 border-dashed rounded-xl bg-slate-50 dark:bg-slate-900">
                <AlertCircle className="h-12 w-12 text-slate-300 mb-4" />
                <h3 className="text-lg font-medium">No Active Subscription</h3>
                <p className="text-muted-foreground">This customer doesn&apos;t have an active subscription yet.</p>
            </div>
        )
    }

    const graceEligibleCutoffMs = Date.now() + graceAllowedBeforeExpiryDays * 24 * 60 * 60 * 1000
    const canShowGraceButton =
        !latestSub ||
        (new Date(latestSub.planEnd).getTime() <= graceEligibleCutoffMs && Number(latestSub.graceDaysBalance || 0) === 0)

    return (
        <div className="space-y-5">
            <div className={`grid grid-cols-1 ${controlsOnly ? '' : 'md:grid-cols-3'} gap-4`}>
                {/* Current Status Card */}
                <ProfileSectionCard
                    icon={<Clock className="h-4 w-4" />}
                    title="Subscription Controls"
                    subtitle="Pause, resume, grant grace, extend, or override expiration date"
                    badge={!latestSub ? "NOT SET" : (latestSub.isTrial ? "TRIAL" : "PREPAID")}
                    badgeTone={!latestSub || !latestSub.isActive ? "slate" : (latestSub.isPaused ? "amber" : "emerald")}
                    className={controlsOnly ? "" : "md:col-span-2"}
                >
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 mb-5 rounded-xl bg-gradient-to-r from-violet-50/70 via-white to-indigo-50/40 dark:from-slate-800/70 dark:to-slate-900 border border-violet-100/80 dark:border-slate-800">
                        <div className="flex items-center gap-3.5">
                            <div className={`p-3 rounded-full ring-4 ${!latestSub ? 'bg-slate-200/70 text-slate-600 ring-slate-200/40' : (latestSub.isPaused ? 'bg-amber-500/15 text-amber-600 ring-amber-500/15' : 'bg-emerald-500/15 text-emerald-600 ring-emerald-500/15')}`}>
                                {!latestSub ? <AlertCircle className="h-5 w-5" /> : (latestSub.isPaused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />)}
                            </div>
                            <div>
                                <div className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">Current State</div>
                                <div className="text-lg font-extrabold flex items-center gap-2 text-slate-900 dark:text-white">
                                    {!latestSub ? "No Active Subscription" : (!latestSub.isActive ? "Inactive / Expired" : (latestSub.isPaused ? "Paused" : "Active"))}
                                    <Badge variant={!latestSub || !latestSub.isActive ? "secondary" : (latestSub.isPaused ? "warning" : "success")}>
                                        {!latestSub ? "NOT SET" : (latestSub.isTrial ? "TRIAL" : "PREPAID")}
                                    </Badge>
                                </div>
                                {latestSub?.isPaused && (latestSub.pauseReason || latestSub.pauseDate) && (
                                    <div className="mt-2 text-xs rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-2.5 py-1.5 text-amber-900 dark:text-amber-200 space-y-0.5">
                                        {latestSub.pauseReason && (
                                            <div>
                                                <span className="font-semibold">Pause Comment:</span> {latestSub.pauseReason}
                                            </div>
                                        )}
                                        <div className="text-[11px] text-amber-700 dark:text-amber-300">
                                            {latestSub.pauseDate ? `Paused on ${new Date(latestSub.pauseDate).toLocaleString()}` : ""}
                                            {latestSub.pausedByName ? `${latestSub.pauseDate ? " · " : ""}By ${latestSub.pausedByName}` : ""}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                        {latestSub && (
                        <Button 
                            variant={latestSub.isPaused ? "default" : "outline"}
                            size="lg"
                            className="gap-2 font-semibold shadow-sm"
                            onClick={handlePauseToggle}
                            disabled={loading}
                        >
                            {latestSub.isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                            {latestSub.isPaused ? "Resume Service" : "Pause Service"}
                        </Button>
                        )}
                    </div>

                    <Dialog open={showPauseDialog} onOpenChange={(open) => { setShowPauseDialog(open); if (!open) setPauseComment(""); }}>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Pause Service</DialogTitle>
                                <DialogDescription>
                                    Please enter a mandatory comment/reason for pausing this customer&apos;s subscription. It will be saved and displayed on their profile.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-3 py-2">
                                <Label htmlFor="pause-comment">Pause Comment <span className="text-red-500">*</span></Label>
                                <Textarea
                                    id="pause-comment"
                                    value={pauseComment}
                                    onChange={(e) => setPauseComment(e.target.value)}
                                    placeholder="e.g., Customer requested temporary vacation hold / relocation..."
                                    rows={3}
                                />
                            </div>
                            <DialogFooter>
                                <Button variant="outline" onClick={() => setShowPauseDialog(false)} disabled={loading}>Cancel</Button>
                                <Button onClick={handleConfirmPause} disabled={loading || !pauseComment.trim()} className="bg-amber-600 hover:bg-amber-700 text-white">
                                    {loading ? "Pausing..." : "Confirm Pause"}
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 h-full">
                        <Dialog open={showExtendDialog} onOpenChange={setShowExtendDialog}>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>
                                        {extendType === "admin_set_expiry"
                                            ? "Set Subscription Expiration Date"
                                            : extendType === "special_grace"
                                                ? "Special Grace Period (Deductible)"
                                                : "Extend Subscription"}
                                    </DialogTitle>
                                    <DialogDescription>
                                        {extendType === "admin_set_expiry"
                                            ? "Enter number of days (+/-) or pick a specific expiration date from the calendar."
                                            : extendType === "special_grace"
                                                ? `Grant 1 to ${specialGraceMaxDays} deductible grace day(s) (works on Trial & Prepaid accounts).`
                                                : "Adjust the subscription expiration date."}
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="space-y-4 py-4">
                                    <div className="space-y-2">
                                        <Label>Extension Type</Label>
                                        {extendType === "admin_set_expiry" ? (
                                            <Select
                                                value={setExpiryMode}
                                                onValueChange={(value) => setSetExpiryMode(value as "non_deductible" | "deductible")}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Non-Deductible (Default)" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="non_deductible">Non-Deductible (Default)</SelectItem>
                                                    <SelectItem value="deductible">Deductible (Admin Extension)</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        ) : (
                                            <Select value={extendType} onValueChange={(value) => setExtendType(value as typeof extendType)} disabled={extendType === "grace" || extendType === "special_grace" || !isGlobalAdmin}>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select extension type" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {extendType === "grace" ? (
                                                        <SelectItem value="grace">Grace Period (Fixed)</SelectItem>
                                                    ) : extendType === "special_grace" ? (
                                                        <SelectItem value="special_grace">Special Grace (Deductible)</SelectItem>
                                                    ) : (
                                                        <>
                                                            <SelectItem value="compensation">Compensation (Non-deductible)</SelectItem>
                                                            {isGlobalAdmin && <SelectItem value="admin_extension">Admin Extension (Deductible)</SelectItem>}
                                                        </>
                                                    )}
                                                </SelectContent>
                                            </Select>
                                        )}
                                        <p className="text-xs text-muted-foreground">
                                            {extendType === "admin_set_expiry"
                                                ? setExpiryMode === "deductible"
                                                    ? "Added days will be deducted from the next renewal payment."
                                                    : "Non-deductible: Sets the expiration date without deducting days from the next renewal."
                                                : extendType === "special_grace"
                                                    ? `Deductible Special Grace: up to ${specialGraceMaxDays} day(s) max (${remainingSpecialGraceDays} day(s) remaining in this cycle). Automatically deducted on next renewal.`
                                                    : latestSub?.isTrial
                                                        ? "Days will be added to the trial package duration."
                                                        : extendType === 'grace' 
                                                            ? "Days will be deducted automatically from the next renewal payment."
                                                            : extendType === 'admin_extension'
                                                                ? "Admin extension is deducted from the next renewal."
                                                                : "Compensation is added to the current expiry without any future deduction."}
                                        </p>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label>{extendType === "admin_set_expiry" ? "Days Offset (+/-)" : "Days to Add"}</Label>
                                            <Input 
                                                type="number" 
                                                min={extendType === "special_grace" ? 1 : undefined}
                                                max={extendType === "special_grace" ? Math.max(1, remainingSpecialGraceDays) : undefined}
                                                value={extendDays} 
                                                onChange={(e) => {
                                                    setExtendDays(e.target.value)
                                                    if (extendType === "admin_set_expiry") setExtendToDate("")
                                                }}
                                                placeholder="e.g. 3"
                                                readOnly={extendType === "grace"}
                                            />
                                            {extendType === "grace" && <p className="text-xs text-muted-foreground">Fixed by System Setup.</p>}
                                            {extendType === "special_grace" && (
                                                <p className="text-xs text-muted-foreground">
                                                    Max allowed: {specialGraceMaxDays} days ({remainingSpecialGraceDays} remaining).
                                                </p>
                                            )}
                                        </div>
                                        {extendType !== "grace" && extendType !== "special_grace" && <div className="space-y-2">
                                            <Label>{extendType === "admin_set_expiry" ? "Specific Expiry Date" : "Or Pick Specific Date"}</Label>
                                            <Input 
                                                type="date" 
                                                value={extendToDate} 
                                                onChange={(e) => setExtendToDate(e.target.value)}
                                            />
                                        </div>}
                                    </div>
                                </div>
                                <DialogFooter>
                                    <Button variant="outline" onClick={() => setShowExtendDialog(false)}>Cancel</Button>
                                    <Button onClick={handleExtend} disabled={loading || (extendType === "special_grace" && remainingSpecialGraceDays <= 0)}>Confirm Extension</Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                        {canShowGraceButton && !latestSub?.isTrial && <Button variant="outline" className="h-20 flex-col gap-1.5 rounded-xl border-dashed border-amber-300/80 hover:bg-amber-50/60 dark:hover:bg-amber-950/20" onClick={() => openExtendDialog("grace")}><Clock className="h-5 w-5 text-amber-500" /><span className="text-xs font-semibold">Grace Period</span></Button>}
                        {canSpecialGrace && <Button variant="outline" className="h-20 flex-col gap-1.5 rounded-xl border-dashed border-orange-300/90 hover:bg-orange-50/60 dark:hover:bg-orange-950/20" onClick={() => openExtendDialog("special_grace")}><Clock className="h-5 w-5 text-orange-600" /><span className="text-xs font-semibold">Special Grace</span></Button>}
                        {canExtendSubscription && <Button variant="outline" className="h-20 flex-col gap-1.5 rounded-xl border-dashed border-emerald-300/80 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/20" onClick={() => openExtendDialog("compensation")}><CalendarDays className="h-5 w-5 text-emerald-500" /><span className="text-xs font-semibold">Extend Subscription</span></Button>}
                        {canSetExpiryDate && <Button variant="outline" className="h-20 flex-col gap-1.5 rounded-xl border-dashed border-violet-300/90 hover:bg-violet-50/60 dark:hover:bg-violet-950/20" onClick={() => openExtendDialog("admin_set_expiry")}><Calendar className="h-5 w-5 text-violet-600" /><span className="text-xs font-semibold">Set Expiry Date</span></Button>}
                    </div>
                </ProfileSectionCard>

                {/* Quick Stats Card */}
                {!controlsOnly && latestSub && <div className="space-y-4">
                    <ProfileSectionCard icon={<Calendar className="h-4 w-4" />} title="Plan Details">
                        <div className="space-y-0.5">
                            <ProfileDetailRow label="Start Date" value={new Date(latestSub.planStart).toLocaleDateString()} />
                            <ProfileDetailRow label="Expiry Date" value={<span className="text-rose-600 dark:text-rose-400">{new Date(latestSub.planEnd).toLocaleDateString()}</span>} />
                            <ProfileDetailRow label="Extensions" value={<Badge variant="secondary">{latestSub.extensionCount || 0} times</Badge>} />
                            <ProfileDetailRow label="Compensation" value={<Badge variant="secondary" className="bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">{latestSub.compensationDays || 0} Days</Badge>} />
                        </div>
                    </ProfileSectionCard>
                </div>}
            </div>

            {/* Invoices & Adjustments Section */}
            {!controlsOnly && <ProfileSectionCard icon={<History className="h-4 w-4" />} title="Order Adjustments & History" subtitle="Manage custom charges and discounts for recent orders">

                <div className="space-y-4">
                    {customer.orders?.slice(0, 3).map((order: any) => (
                        <div key={order.id} className="p-4 rounded-xl border bg-card shadow-sm hover:shadow-md transition-all">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold">Invoice #{order.invoiceId || order.id}</span>
                                        <Badge variant={order.isPaid ? "success" : "warning"}>
                                            {order.isPaid ? "Paid" : "Pending"}
                                        </Badge>
                                        {!order.isPaid && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={order.approvedForOnlinePayment ? "default" : "outline"}
                                                className="h-6 px-2 text-[11px]"
                                                onClick={async () => {
                                                    try {
                                                        const nextVal = !order.approvedForOnlinePayment
                                                        await apiRequest(`/billing/orders/${order.id}/approve-payment`, {
                                                            method: "POST",
                                                            body: JSON.stringify({ approved: nextVal })
                                                        })
                                                        toast({
                                                            title: nextVal ? "Approved for Online / External Payment" : "Removed from Online / External Payment"
                                                        })
                                                        refreshCustomer()
                                                    } catch (e: any) {
                                                        toast({ title: "Error", description: e.message, variant: "destructive" })
                                                    }
                                                }}
                                            >
                                                {order.approvedForOnlinePayment ? "Approved for Gateway" : "Approve for Payment"}
                                            </Button>
                                        )}
                                    </div>
                                    <span className="text-xs text-muted-foreground">{new Date(order.orderDate).toLocaleDateString()}</span>
                                </div>
                                <div className="text-xl font-black">
                                    Total: {new Intl.NumberFormat('en-NP', { style: 'currency', currency: 'NPR' }).format(order.totalAmount)}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-3">
                                    <div className="text-xs font-bold uppercase text-muted-foreground mb-2 flex items-center gap-1">
                                        <History className="h-3 w-3" /> Itemized List
                                    </div>
                                    <div className="space-y-1">
                                        {order.items?.map((item: any) => (
                                            <div key={item.id} className="flex items-center justify-between text-sm group">
                                                <span>{item.itemName}</span>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-medium">{new Intl.NumberFormat('en-NP').format(item.itemPrice)}</span>
                                                    {!order.isPaid && (
                                                        <Button 
                                                            variant="ghost" 
                                                            size="icon" 
                                                            className="h-6 w-6 text-rose-500 opacity-70 group-hover:opacity-100 transition-opacity"
                                                            title="Remove item from unpaid invoice"
                                                            onClick={async () => {
                                                                if(confirm("Delete this adjustment?")) {
                                                                    try {
                                                                        await apiRequest("/billing/adjustments/remove", { method: "POST", body: JSON.stringify({ detailId: item.id }) })
                                                                        refreshCustomer()
                                                                    } catch(e:any) { toast({title: "Error", description: e.message, variant: "destructive"}) }
                                                                }
                                                            }}
                                                        >
                                                            <Trash2 className="h-3 w-3" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex flex-col justify-center gap-3">
                                    <Dialog>
                                        <DialogTrigger asChild>
                                            <Button variant="outline" size="sm" className="gap-2">
                                                <Plus className="h-4 w-4" /> Add Adjustment
                                            </Button>
                                        </DialogTrigger>
                                        <DialogContent>
                                            <DialogHeader>
                                                <DialogTitle>Add Manual Adjustment</DialogTitle>
                                                <DialogDescription>Apply a custom charge or discount to this order.</DialogDescription>
                                            </DialogHeader>
                                            <div className="space-y-4 py-4">
                                                <div className="space-y-2">
                                                    <Label>Item Description</Label>
                                                    <Input id="adjItemName" placeholder="e.g. Technical Visit Charge" />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label>Amount (NPR)</Label>
                                                    <Input id="adjItemPrice" type="number" placeholder="e.g. 500" />
                                                </div>
                                            </div>
                                            <DialogFooter>
                                                <Button onClick={async () => {
                                                    const name = (document.getElementById('adjItemName') as HTMLInputElement).value
                                                    const price = (document.getElementById('adjItemPrice') as HTMLInputElement).value
                                                    if(!name || !price) return
                                                    const parsed = parseFloat(price)
                                                    if (parsed < 0 && !canEnableDiscount) {
                                                        toast({ title: "Permission Denied", description: "Your role does not have permission to apply discounts.", variant: "destructive" })
                                                        return
                                                    }
                                                    try {
                                                        await apiRequest("/billing/adjustments/add", {
                                                            method: "POST",
                                                            body: JSON.stringify({
                                                                orderId: order.id,
                                                                itemName: name,
                                                                itemPrice: price
                                                            })
                                                        })
                                                        toast({ title: "Success", description: "Adjustment added" })
                                                        refreshCustomer()
                                                    } catch(e:any) { toast({title: "Error", description: e.message, variant: "destructive"})}
                                                }}>Add to Order</Button>
                                            </DialogFooter>
                                        </DialogContent>
                                    </Dialog>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </ProfileSectionCard>}
        </div>
    )
}
