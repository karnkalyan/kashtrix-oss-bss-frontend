"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import {
  CreditCard,
  Globe,
  Loader2,
  Save,
  CheckCircle2,
  FlaskConical,
  ExternalLink,
  Smartphone,
  Wallet,
  Building2,
  Zap,
  ShieldCheck,
  PhoneCall,
} from "lucide-react"
import { apiRequest } from "@/lib/api"
import { toast } from "react-hot-toast"
import { CardContainer } from "@/components/ui/card-container"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

type GatewayKey = "stripe" | "paypal" | "square" | "razorpay" | "apple_pay" | "google_pay" | "adyen" | "instapay"

interface GatewayMeta {
  key: GatewayKey
  title: string
  subtitle: string
  badge: string
  apiSpec: string
  docsUrl: string
  icon: React.ComponentType<{ className?: string }>
}

const GLOBAL_GATEWAYS: GatewayMeta[] = [
  {
    key: "stripe",
    title: "Stripe",
    subtitle: "Visa, MasterCard, Amex, Apple Pay, Google Pay & Link",
    badge: "Checkout v1 / Intents",
    apiSpec: "POST api.stripe.com/v1/checkout/sessions",
    docsUrl: "https://docs.stripe.com/api/checkout/sessions",
    icon: CreditCard,
  },
  {
    key: "paypal",
    title: "PayPal Global",
    subtitle: "PayPal Wallet, Venmo, Pay Later & Global Cards",
    badge: "Orders REST v2",
    apiSpec: "POST api-m.paypal.com/v2/checkout/orders",
    docsUrl: "https://developer.paypal.com/docs/api/orders/v2/",
    icon: Globe,
  },
  {
    key: "square",
    title: "Square Up",
    subtitle: "Cards, Apple Pay, Google Pay & Cash App Pay",
    badge: "Checkout Links v2",
    apiSpec: "POST connect.squareup.com/v2/online-checkout/payment-links",
    docsUrl: "https://developer.squareup.com/docs/checkout-api",
    icon: Building2,
  },
  {
    key: "razorpay",
    title: "Razorpay",
    subtitle: "UPI, Cards, NetBanking, Wallets & Payment Links",
    badge: "Orders & Links v1",
    apiSpec: "POST api.razorpay.com/v1/payment_links",
    docsUrl: "https://razorpay.com/docs/api/payments/payment-links/",
    icon: Zap,
  },
  {
    key: "apple_pay",
    title: "Apple Pay",
    subtitle: "Express 1-Tap Wallet on Safari, iOS & macOS",
    badge: "Express Wallet",
    apiSpec: "Routed via Stripe / Square / Adyen",
    docsUrl: "https://developer.apple.com/documentation/apple_pay_on_the_web",
    icon: Smartphone,
  },
  {
    key: "google_pay",
    title: "Google Pay",
    subtitle: "Express 1-Tap Wallet on Chrome & Android",
    badge: "Express Wallet",
    apiSpec: "Routed via Stripe / Square / Adyen",
    docsUrl: "https://developers.google.com/pay/api/web/overview",
    icon: Wallet,
  },
  {
    key: "adyen",
    title: "Adyen Global Cards",
    subtitle: "Enterprise Global Cards, SEPA, iDEAL & Wallets",
    badge: "Checkout v71",
    apiSpec: "POST checkout-live.adyenpayments.com/checkout/v71/sessions",
    docsUrl: "https://docs.adyen.com/api-explorer/Checkout/71/post/sessions",
    icon: ShieldCheck,
  },
  {
    key: "instapay",
    title: "InstaPay",
    subtitle: "Real-Time Instant Bank & QR Transfers",
    badge: "Instant API v1",
    apiSpec: "POST api.instapay.org/v1/payments",
    docsUrl: "https://developer.instapay.org",
    icon: Globe,
  },
]

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "INR", "AED", "SGD", "JPY", "EGP", "PHP", "NPR"]

export function GlobalPaymentGatewaysCard() {
  const [activeTab, setActiveTab] = useState<GatewayKey>("stripe")
  const [configs, setConfigs] = useState<Record<string, any>>({})
  const [loading, setLoading] = useState(true)
  const [savingKey, setSavingKey] = useState<string | null>(null)
  const [testingKey, setTestingKey] = useState<string | null>(null)
  const [testResult, setTestResult] = useState<Record<string, { ok: boolean; message: string }>>({})

  useEffect(() => {
    apiRequest<{ success: boolean; data: Record<string, any> }>("/global-payments/gateways/all")
      .then((res) => {
        setConfigs(res?.data || {})
      })
      .catch((err: any) => {
        toast.error(err?.message || "Failed to load global payment gateways")
      })
      .finally(() => setLoading(false))
  }, [])

  const currentMeta = GLOBAL_GATEWAYS.find((g) => g.key === activeTab) || GLOBAL_GATEWAYS[0]
  const currentCfg = configs[activeTab] || {}

  const updateField = (key: GatewayKey, field: string, value: any) => {
    setConfigs((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || {}),
        [field]: value,
      },
    }))
  }

  const handleSave = async (key: GatewayKey) => {
    setSavingKey(key)
    try {
      const payload = configs[key] || {}
      await apiRequest(`/global-payments/config/${key.toUpperCase()}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      })
      toast.success(`${currentMeta.title} configuration saved`)
    } catch (err: any) {
      toast.error(err?.message || `Failed to save ${currentMeta.title}`)
    } finally {
      setSavingKey(null)
    }
  }

  const handleTest = async (key: GatewayKey) => {
    setTestingKey(key)
    try {
      // Save latest edits first so test uses current credentials
      await apiRequest(`/global-payments/config/${key.toUpperCase()}`, {
        method: "PUT",
        body: JSON.stringify(configs[key] || {}),
      })
      const res = await apiRequest<{ success: boolean; data?: { message?: string } }>(
        `/global-payments/test/${key.toUpperCase()}`,
        { method: "POST", body: "{}" }
      )
      const msg = res?.data?.message || `${currentMeta.title} connection verified`
      setTestResult((prev) => ({ ...prev, [key]: { ok: true, message: msg } }))
      toast.success(msg)
    } catch (err: any) {
      const msg = err?.message || `Connection test failed for ${currentMeta.title}`
      setTestResult((prev) => ({ ...prev, [key]: { ok: false, message: msg } }))
      toast.error(msg)
    } finally {
      setTestingKey(null)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-16 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin mr-2" />
        Loading global payment gateways...
      </div>
    )
  }

  const enabledCount = GLOBAL_GATEWAYS.filter((g) => configs[g.key]?.enabled).length

  return (
    <div className="space-y-6">
      {/* Top Info Strip: Clean separation from 3rd-Party Services (Twilio) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Globe className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold">Global Payment Gateways</h3>
              <Badge variant="secondary">{enabledCount} Active</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Official API integrations for Stripe, PayPal, Square Up, Razorpay, Apple Pay, Google Pay, Adyen & InstaPay.
            </p>
          </div>
        </div>
        <Link href="/services">
          <Button variant="outline" size="sm" className="gap-2">
            <PhoneCall className="h-3.5 w-3.5" />
            Twilio (SMS & Voice) in 3rd-Party Services
            <ExternalLink className="h-3 w-3" />
          </Button>
        </Link>
      </div>

      {/* Main Split Layout: Gateway Selector Sidebar + Official API Config Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2">
          {GLOBAL_GATEWAYS.map((gw) => {
            const Icon = gw.icon
            const isActive = activeTab === gw.key
            const isEnabled = Boolean(configs[gw.key]?.enabled)
            return (
              <button
                key={gw.key}
                type="button"
                onClick={() => setActiveTab(gw.key)}
                className={`w-full text-left rounded-xl border p-3.5 transition-all flex items-center justify-between gap-3 ${
                  isActive
                    ? "border-primary bg-primary/5 shadow-sm"
                    : "border-border bg-card hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      isActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{gw.title}</div>
                    <div className="text-[11px] text-muted-foreground truncate">{gw.subtitle}</div>
                  </div>
                </div>
                <Badge variant={isEnabled ? "default" : "outline"} className="shrink-0 text-[10px]">
                  {isEnabled ? "Enabled" : "Off"}
                </Badge>
              </button>
            )
          })}
        </div>

        <div className="lg:col-span-8">
          <CardContainer
            title={`${currentMeta.title} Configuration`}
            description={currentMeta.subtitle}
          >
            <div className="space-y-5">
              {/* Header Bar: Enable Toggle + Official API Reference */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-4">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Label className="text-sm font-semibold">Enable {currentMeta.title}</Label>
                    <Badge variant="outline" className="text-[10px] font-mono">{currentMeta.badge}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground font-mono">{currentMeta.apiSpec}</p>
                </div>
                <div className="flex items-center gap-3">
                  <a
                    href={currentMeta.docsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                  >
                    API Docs <ExternalLink className="h-3 w-3" />
                  </a>
                  <Switch
                    checked={Boolean(currentCfg.enabled)}
                    onCheckedChange={(checked) => updateField(activeTab, "enabled", checked)}
                  />
                </div>
              </div>

              {/* STRIPE FIELDS */}
              {activeTab === "stripe" && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2 md:col-span-2">
                    <Label>Publishable Key (pk_test_... / pk_live_...)</Label>
                    <Input
                      value={currentCfg.publishableKey || ""}
                      onChange={(e) => updateField("stripe", "publishableKey", e.target.value)}
                      placeholder="pk_live_..."
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Secret Key (sk_test_... / sk_live_...)</Label>
                    <Input
                      type="password"
                      value={currentCfg.secretKey || ""}
                      onChange={(e) => updateField("stripe", "secretKey", e.target.value)}
                      placeholder="sk_live_..."
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Webhook Signing Secret (whsec_...)</Label>
                    <Input
                      type="password"
                      value={currentCfg.webhookSecret || ""}
                      onChange={(e) => updateField("stripe", "webhookSecret", e.target.value)}
                      placeholder="whsec_..."
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Settlement Currency</Label>
                    <Select value={currentCfg.currency || "USD"} onValueChange={(v) => updateField("stripe", "currency", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <Label className="text-xs font-semibold">Test / Sandbox Mode</Label>
                      <p className="text-[11px] text-muted-foreground">Use pk_test / sk_test keys</p>
                    </div>
                    <Switch checked={Boolean(currentCfg.testMode)} onCheckedChange={(v) => updateField("stripe", "testMode", v)} />
                  </div>
                </div>
              )}

              {/* PAYPAL FIELDS */}
              {activeTab === "paypal" && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2 md:col-span-2">
                    <Label>OAuth 2.0 Client ID</Label>
                    <Input
                      value={currentCfg.clientId || ""}
                      onChange={(e) => updateField("paypal", "clientId", e.target.value)}
                      placeholder="AYSq3RDGsmBLJE-otTkBtM-jBRd1TCQwFf9RGfwddNXWz0uFU9ztymylOhRS"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label>OAuth 2.0 Client Secret</Label>
                    <Input
                      type="password"
                      value={currentCfg.clientSecret || ""}
                      onChange={(e) => updateField("paypal", "clientSecret", e.target.value)}
                      placeholder="EGnHDxD_qRPdaLdZz8iCr8N7_MzF-YHPTkjs6NKYQvQSBngp4PTTVWkPZRbL"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Environment</Label>
                    <Select value={currentCfg.mode || "sandbox"} onValueChange={(v) => updateField("paypal", "mode", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="sandbox">Sandbox (api-m.sandbox.paypal.com)</SelectItem>
                        <SelectItem value="live">Live Production (api-m.paypal.com)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Currency</Label>
                    <Select value={currentCfg.currency || "USD"} onValueChange={(v) => updateField("paypal", "currency", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {/* SQUARE UP FIELDS */}
              {activeTab === "square" && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Application ID (sq0idp-... / sandbox-sq0idb-...)</Label>
                    <Input
                      value={currentCfg.applicationId || ""}
                      onChange={(e) => updateField("square", "applicationId", e.target.value)}
                      placeholder="sq0idp-..."
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Location ID</Label>
                    <Input
                      value={currentCfg.locationId || ""}
                      onChange={(e) => updateField("square", "locationId", e.target.value)}
                      placeholder="LXXXXXXXXXXXX"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label>Access Token (Bearer)</Label>
                    <Input
                      type="password"
                      value={currentCfg.accessToken || ""}
                      onChange={(e) => updateField("square", "accessToken", e.target.value)}
                      placeholder="EAAAl..."
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Webhook Signature Key (Optional)</Label>
                    <Input
                      type="password"
                      value={currentCfg.webhookSignatureKey || ""}
                      onChange={(e) => updateField("square", "webhookSignatureKey", e.target.value)}
                      placeholder="Signature key from Square Developer Console"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Square-Version Header</Label>
                    <Input
                      value={currentCfg.apiVersion || "2025-01-23"}
                      onChange={(e) => updateField("square", "apiVersion", e.target.value)}
                      placeholder="2025-01-23"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Environment</Label>
                    <Select value={currentCfg.environment || "sandbox"} onValueChange={(v) => updateField("square", "environment", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="sandbox">Sandbox (connect.squareupsandbox.com)</SelectItem>
                        <SelectItem value="production">Production (connect.squareup.com)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Currency</Label>
                    <Select value={currentCfg.currency || "USD"} onValueChange={(v) => updateField("square", "currency", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {/* RAZORPAY FIELDS */}
              {activeTab === "razorpay" && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Key ID (rzp_test_... / rzp_live_...)</Label>
                    <Input
                      value={currentCfg.keyId || ""}
                      onChange={(e) => updateField("razorpay", "keyId", e.target.value)}
                      placeholder="rzp_live_..."
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Key Secret</Label>
                    <Input
                      type="password"
                      value={currentCfg.keySecret || ""}
                      onChange={(e) => updateField("razorpay", "keySecret", e.target.value)}
                      placeholder="Razorpay Key Secret"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Webhook Secret</Label>
                    <Input
                      type="password"
                      value={currentCfg.webhookSecret || ""}
                      onChange={(e) => updateField("razorpay", "webhookSecret", e.target.value)}
                      placeholder="Webhook HMAC secret"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Currency</Label>
                    <Select value={currentCfg.currency || "INR"} onValueChange={(v) => updateField("razorpay", "currency", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {/* APPLE PAY FIELDS */}
              {activeTab === "apple_pay" && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Apple Merchant Identifier</Label>
                    <Input
                      value={currentCfg.merchantIdentifier || ""}
                      onChange={(e) => updateField("apple_pay", "merchantIdentifier", e.target.value)}
                      placeholder="merchant.com.yourdomain.isp"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Display Merchant Name</Label>
                    <Input
                      value={currentCfg.merchantName || ""}
                      onChange={(e) => updateField("apple_pay", "merchantName", e.target.value)}
                      placeholder="Kashtrix Telecom"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Underlying Payment Processor</Label>
                    <Select value={currentCfg.processor || "stripe"} onValueChange={(v) => updateField("apple_pay", "processor", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="stripe">Stripe (Automatic Express Checkout)</SelectItem>
                        <SelectItem value="square">Square Up (Checkout v2)</SelectItem>
                        <SelectItem value="adyen">Adyen (Checkout v71)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <Label className="text-xs font-semibold">Domain Verification File Hosted</Label>
                      <p className="text-[11px] text-muted-foreground">/.well-known/apple-developer-merchantid-domain-association</p>
                    </div>
                    <Switch checked={Boolean(currentCfg.domainVerified)} onCheckedChange={(v) => updateField("apple_pay", "domainVerified", v)} />
                  </div>
                </div>
              )}

              {/* GOOGLE PAY FIELDS */}
              {activeTab === "google_pay" && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Google Pay Merchant ID (BCR2DN...)</Label>
                    <Input
                      value={currentCfg.googleMerchantId || ""}
                      onChange={(e) => updateField("google_pay", "googleMerchantId", e.target.value)}
                      placeholder="BCR2DN4T..."
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Display Merchant Name</Label>
                    <Input
                      value={currentCfg.merchantName || ""}
                      onChange={(e) => updateField("google_pay", "merchantName", e.target.value)}
                      placeholder="Kashtrix Telecom"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Underlying Payment Processor</Label>
                    <Select value={currentCfg.processor || "stripe"} onValueChange={(v) => updateField("google_pay", "processor", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="stripe">Stripe (Automatic Express Checkout)</SelectItem>
                        <SelectItem value="square">Square Up (Checkout v2)</SelectItem>
                        <SelectItem value="adyen">Adyen (Checkout v71)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Environment</Label>
                    <Select value={currentCfg.environment || "TEST"} onValueChange={(v) => updateField("google_pay", "environment", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="TEST">TEST</SelectItem>
                        <SelectItem value="PRODUCTION">PRODUCTION</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {/* ADYEN FIELDS */}
              {activeTab === "adyen" && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Merchant Account</Label>
                    <Input
                      value={currentCfg.merchantAccount || ""}
                      onChange={(e) => updateField("adyen", "merchantAccount", e.target.value)}
                      placeholder="YourCompanyECOM"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>API Key (X-API-Key)</Label>
                    <Input
                      type="password"
                      value={currentCfg.apiKey || ""}
                      onChange={(e) => updateField("adyen", "apiKey", e.target.value)}
                      placeholder="AQE..."
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Client Key (Drop-in / Components)</Label>
                    <Input
                      value={currentCfg.clientKey || ""}
                      onChange={(e) => updateField("adyen", "clientKey", e.target.value)}
                      placeholder="test_... / live_..."
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Webhook HMAC Key</Label>
                    <Input
                      type="password"
                      value={currentCfg.hmacKey || ""}
                      onChange={(e) => updateField("adyen", "hmacKey", e.target.value)}
                      placeholder="Hex HMAC Key"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Environment</Label>
                    <Select value={currentCfg.environment || "test"} onValueChange={(v) => updateField("adyen", "environment", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="test">Test (checkout-test.adyen.com/v71)</SelectItem>
                        <SelectItem value="live">Live Production</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Live URL Prefix (Live only)</Label>
                    <Input
                      value={currentCfg.liveUrlPrefix || ""}
                      onChange={(e) => updateField("adyen", "liveUrlPrefix", e.target.value)}
                      placeholder="1797a841fbb37ca7-AdyenDemo"
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
              )}

              {/* INSTAPAY FIELDS */}
              {activeTab === "instapay" && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Merchant ID</Label>
                    <Input
                      value={currentCfg.merchantId || ""}
                      onChange={(e) => updateField("instapay", "merchantId", e.target.value)}
                      placeholder="INSTA_MERCHANT_01"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>API Key</Label>
                    <Input
                      type="password"
                      value={currentCfg.apiKey || ""}
                      onChange={(e) => updateField("instapay", "apiKey", e.target.value)}
                      placeholder="InstaPay API Key"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Secret Key</Label>
                    <Input
                      type="password"
                      value={currentCfg.secretKey || ""}
                      onChange={(e) => updateField("instapay", "secretKey", e.target.value)}
                      placeholder="Signing Secret"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>API Base URL</Label>
                    <Input
                      value={currentCfg.baseUrl || "https://api.instapay.org/v1"}
                      onChange={(e) => updateField("instapay", "baseUrl", e.target.value)}
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
              )}

              {/* Test Result Banner */}
              {testResult[activeTab] && (
                <div
                  className={`rounded-lg border p-3 text-xs flex items-center gap-2 ${
                    testResult[activeTab].ok
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-destructive/30 bg-destructive/10 text-destructive"
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{testResult[activeTab].message}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
                <Button onClick={() => handleSave(activeTab)} disabled={savingKey === activeTab} className="gap-2">
                  {savingKey === activeTab ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save {currentMeta.title}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleTest(activeTab)}
                  disabled={testingKey === activeTab}
                  className="gap-2"
                >
                  {testingKey === activeTab ? <Loader2 className="h-4 w-4 animate-spin" /> : <FlaskConical className="h-4 w-4" />}
                  Test Live Connection
                </Button>
              </div>
            </div>
          </CardContainer>
        </div>
      </div>
    </div>
  )
}
