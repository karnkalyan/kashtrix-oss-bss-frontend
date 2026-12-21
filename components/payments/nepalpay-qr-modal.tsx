"use client";

import React, { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiRequest } from "@/lib/api";
import { useWebSocket } from "@/contexts/WebSocketContext";
import { CheckCircle2, Loader2, QrCode, RefreshCw, ShieldCheck, Wallet, XCircle } from "lucide-react";
import { toast } from "sonner";

export interface NepalPayStatusData {
  enabled: boolean;
  configured: boolean;
  showInCustomerPortal: boolean;
  showInBranch: boolean;
  branchId?: number | null;
  branchName?: string | null;
  isReseller?: boolean;
  loading: boolean;
}

export function useNepalPayStatus(branchScopeKey?: number | string | null): NepalPayStatusData {
  const [status, setStatus] = useState<NepalPayStatusData>({
    enabled: false,
    configured: false,
    showInCustomerPortal: false,
    showInBranch: false,
    branchId: null,
    branchName: null,
    isReseller: false,
    loading: true,
  });

  useEffect(() => {
    let active = true;
    apiRequest<{ success: boolean; data?: Partial<NepalPayStatusData> }>("/nepalpay/status")
      .then((res) => {
        if (!active) return;
        const d = res?.data;
        setStatus({
          enabled: Boolean(d?.enabled),
          configured: Boolean(d?.configured),
          showInCustomerPortal: Boolean(d?.showInCustomerPortal),
          showInBranch: Boolean(d?.showInBranch),
          branchId: d?.branchId ?? null,
          branchName: d?.branchName ?? null,
          isReseller: Boolean(d?.isReseller),
          loading: false,
        });
      })
      .catch(() => {
        if (active) {
          setStatus((prev) => ({ ...prev, loading: false }));
        }
      });
    return () => {
      active = false;
    };
  }, [branchScopeKey]);

  return status;
}

export function useNepalPayEnabled() {
  const status = useNepalPayStatus();
  return status.enabled && status.configured;
}

interface NepalPayQrModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  purpose?: "CUSTOMER_PAYMENT" | "WALLET_TOPUP";
  branchId?: number | null;
  branchName?: string | null;
  customerId?: number | string | null;
  packageId?: number | string | null;
  orderId?: number | string | null;
  amount?: number | null;
  description?: string;
  allowManualConfirm?: boolean;
  onSuccess?: (result?: any) => void;
}

interface QrSessionData {
  id: number;
  purpose?: string;
  traceId: string;
  billNumber: string;
  amount: number;
  qrString: string;
  status: string;
}

const QUICK_TOPUP_AMOUNTS = [500, 1000, 2000, 5000, 10000];

export function NepalPayQrModal({
  open,
  onOpenChange,
  purpose = "CUSTOMER_PAYMENT",
  branchId,
  branchName,
  customerId,
  packageId,
  orderId,
  amount,
  description,
  allowManualConfirm = false,
  onSuccess,
}: NepalPayQrModalProps) {
  const isWalletTopup = purpose === "WALLET_TOPUP";
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [qrParsed, setQrParsed] = useState(false);
  const { on } = useWebSocket();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrData, setQrData] = useState<QrSessionData | null>(null);
  const [paid, setPaid] = useState(false);
  const [topupAmountInput, setTopupAmountInput] = useState<string>(amount ? String(amount) : "1000");
  const pollTimerRef = useRef<NodeJS.Timeout | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const checkStatus = async (traceId: string, silent = false) => {
    if (!traceId) return;
    if (!silent) setChecking(true);
    try {
      const res = await apiRequest<{
        success: boolean;
        data?: { status: string; completedOrderId?: number | null; walletCredited?: boolean };
        error?: string;
      }>(`/nepalpay/status/${encodeURIComponent(traceId)}`);
      if (res?.data?.status === "SUCCESS") {
        stopPolling();
        setPaid(true);
        toast.success(
          isWalletTopup
            ? "NEPALPAY QR payment verified! Wallet balance credited."
            : "NEPALPAY QR payment confirmed!"
        );
        onSuccess?.(res.data);
      } else if (!silent) {
        toast.info("Payment still pending. Please scan and complete payment in your banking app.");
      }
    } catch (err: any) {
      if (!silent) {
        toast.error(err?.message || "Could not check payment status");
      }
    } finally {
      if (!silent) setChecking(false);
    }
  };

  useEffect(() => {
    if (!open || !qrData?.traceId) return;
    const unsubParsed = on("nepalpay.qr.parsed", (evt: any) => {
      if (evt?.traceId === qrData.traceId) {
        setQrParsed(true);
      }
    });
    const unsubCompleted = on("nepalpay.qr.completed", (evt: any) => {
      if (evt?.traceId === qrData.traceId) {
        checkStatus(qrData.traceId, true);
      }
    });
    return () => {
      unsubParsed?.();
      unsubCompleted?.();
    };
  }, [open, qrData?.traceId, on]);

  const generateQr = async (overrideAmount?: number) => {
    stopPolling();
    setLoading(true);
    setError(null);
    setPaid(false);
    setQrParsed(false);
    setQrData(null);
    try {
      const resolvedAmount = isWalletTopup
        ? Number(overrideAmount ?? topupAmountInput)
        : (amount ? Number(amount) : undefined);

      if (isWalletTopup && (!Number.isFinite(resolvedAmount) || Number(resolvedAmount) <= 0)) {
        throw new Error("Please enter a valid positive NPR amount.");
      }

      const res = await apiRequest<{ success: boolean; data?: QrSessionData; error?: string }>("/nepalpay/dynamic-qr", {
        method: "POST",
        body: JSON.stringify({
          purpose,
          branchId: branchId ? Number(branchId) : undefined,
          customerId: customerId ? Number(customerId) : undefined,
          packageId: packageId ? Number(packageId) : undefined,
          orderId: orderId ? Number(orderId) : undefined,
          amount: resolvedAmount,
          description: description || (isWalletTopup ? `Wallet Top-Up${branchName ? ` - ${branchName}` : ""}` : undefined),
        }),
      });
      if (!res?.success || !res?.data) {
        throw new Error(res?.error || "Failed to generate NEPALPAY QR");
      }
      setQrData(res.data);

      pollTimerRef.current = setInterval(() => {
        checkStatus(res.data!.traceId, true);
      }, 4000);
    } catch (err: any) {
      setError(err?.message || "Failed to generate NEPALPAY QR");
    } finally {
      setLoading(false);
    }
  };

  const handleManualConfirm = async () => {
    if (!qrData?.traceId || isWalletTopup) return;
    setConfirming(true);
    try {
      const res = await apiRequest<{ success: boolean; data?: any; error?: string }>("/nepalpay/mark-paid", {
        method: "POST",
        body: JSON.stringify({ traceId: qrData.traceId }),
      });
      if (!res?.success) {
        throw new Error(res?.error || "Failed to confirm payment");
      }
      stopPolling();
      setPaid(true);
      toast.success("NEPALPAY QR payment marked as paid!");
      onSuccess?.(res.data);
    } catch (err: any) {
      toast.error(err?.message || "Failed to confirm payment");
    } finally {
      setConfirming(false);
    }
  };

  useEffect(() => {
    if (open) {
      setPaid(false);
      setError(null);
      setQrData(null);
      if (!isWalletTopup) {
        generateQr();
      } else {
        setTopupAmountInput(amount ? String(amount) : "1000");
      }
    } else {
      stopPolling();
      setQrData(null);
      setPaid(false);
      setError(null);
    }
    return () => stopPolling();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, purpose, branchId, customerId, packageId, orderId, amount]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isWalletTopup ? (
              <Wallet className="h-5 w-5 text-red-600" />
            ) : (
              <QrCode className="h-5 w-5 text-red-600" />
            )}
            <span>{isWalletTopup ? "NEPALPAY QR Wallet Top-Up" : "NEPALPAY Dynamic QR"}</span>
            <Badge variant="outline" className="ml-auto border-red-200 text-red-600 text-[10px]">
              NCHL Gateway QR
            </Badge>
          </DialogTitle>
          <DialogDescription>
            {isWalletTopup
              ? `Enter top-up amount${branchName ? ` for ${branchName}` : ""} and scan the NEPALPAY QR. Your wallet is credited automatically once NCHL confirms payment.`
              : description || "Scan this dynamic QR with any NEPALPAY-enabled mobile banking or wallet app."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center justify-center py-3 space-y-4">
          {isWalletTopup && !qrData && !loading && !paid && (
            <div className="w-full space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="nepalpay-topup-amount" className="text-xs font-medium">
                  Top-Up Amount (NPR)
                </Label>
                <Input
                  id="nepalpay-topup-amount"
                  type="number"
                  min={1}
                  step="any"
                  value={topupAmountInput}
                  onChange={(e) => setTopupAmountInput(e.target.value)}
                  placeholder="Enter NPR amount"
                  className="text-base font-semibold"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_TOPUP_AMOUNTS.map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    size="sm"
                    variant={Number(topupAmountInput) === preset ? "default" : "outline"}
                    className="h-7 px-2.5 text-xs"
                    onClick={() => setTopupAmountInput(String(preset))}
                  >
                    NPR {preset.toLocaleString()}
                  </Button>
                ))}
              </div>
              {error && (
                <p className="text-xs text-destructive">{error}</p>
              )}
              <Button
                type="button"
                className="w-full gap-2 bg-red-600 text-white hover:bg-red-700"
                onClick={() => generateQr(Number(topupAmountInput))}
                disabled={!topupAmountInput || Number(topupAmountInput) <= 0}
              >
                <QrCode className="h-4 w-4" />
                Generate NEPALPAY QR
              </Button>
            </div>
          )}

          {loading && (
            <div className="flex flex-col items-center justify-center py-10 space-y-2 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-red-600" />
              <p className="text-sm">Generating NEPALPAY QR...</p>
            </div>
          )}

          {!loading && error && (!isWalletTopup || qrData) && (
            <div className="flex flex-col items-center text-center py-6 space-y-3">
              <XCircle className="h-10 w-10 text-destructive" />
              <p className="text-sm text-destructive max-w-xs">{error}</p>
              <Button size="sm" variant="outline" onClick={() => generateQr()}>
                <RefreshCw className="h-4 w-4 mr-1.5" />
                Retry
              </Button>
            </div>
          )}

          {!loading && !error && paid && (
            <div className="flex flex-col items-center text-center py-6 space-y-3">
              <CheckCircle2 className="h-14 w-14 text-emerald-500" />
              <h3 className="text-lg font-semibold text-emerald-600">
                {isWalletTopup ? "Wallet Credited!" : "Payment Successful!"}
              </h3>
              <p className="text-sm text-muted-foreground">
                {isWalletTopup
                  ? `NPR ${Number(qrData?.amount || topupAmountInput || 0).toLocaleString()} has been added to the wallet.`
                  : "Your NEPALPAY QR payment has been verified and processed."}
              </p>
              <Button onClick={() => onOpenChange(false)} className="mt-2">
                Done
              </Button>
            </div>
          )}

          {!loading && !error && !paid && qrData && (
            <>
              <div className="rounded-xl border-2 border-red-100 bg-white p-4 shadow-sm flex flex-col items-center gap-2.5">
                <img
                  src="/images/nepalpay-logo.png"
                  alt="NEPALPAY - Integrating NepalQR"
                  className="h-9 w-auto object-contain"
                />
                <QRCodeSVG value={qrData.qrString} size={220} level="M" includeMargin />
              </div>

              <div className="w-full rounded-lg bg-muted/50 p-3 text-center space-y-1">
                <p className="text-xs text-muted-foreground">Amount Payable</p>
                <p className="text-2xl font-bold text-foreground">
                  NPR {Number(qrData.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <p className="text-[11px] font-mono text-muted-foreground">
                  Bill: {qrData.billNumber} &bull; Trace: {qrData.traceId}
                </p>
                {qrParsed && (
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    QR Scanned! Waiting for payment confirmation...
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => checkStatus(qrData.traceId, false)}
                  disabled={checking}
                  className="flex-1"
                >
                  {checking ? (
                    <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4 mr-1.5" />
                  )}
                  Check Payment Status
                </Button>

                {isWalletTopup && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      stopPolling();
                      setQrData(null);
                      setError(null);
                    }}
                  >
                    Change Amount
                  </Button>
                )}

                {allowManualConfirm && !isWalletTopup && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleManualConfirm}
                    disabled={confirming}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    {confirming ? (
                      <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-4 w-4 mr-1.5" />
                    )}
                    Mark as Paid (Staff)
                  </Button>
                )}
              </div>

              <p className="text-[11px] text-center text-muted-foreground">
                Waiting for automatic confirmation... Status updates every few seconds after payment.
              </p>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
