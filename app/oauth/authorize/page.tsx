"use client"

import React, { Suspense, useEffect, useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { apiRequest } from "@/lib/api"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CheckCircle2, Loader2, ShieldCheck, XCircle } from "lucide-react"
import { toast } from "react-hot-toast"

function OAuthConsentContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()

  const clientId = searchParams.get("client_id") || ""
  const redirectUri = searchParams.get("redirect_uri") || ""
  const scope = searchParams.get("scope") || "openid profile email"
  const state = searchParams.get("state") || ""
  const codeChallenge = searchParams.get("code_challenge") || ""
  const codeChallengeMethod = searchParams.get("code_challenge_method") || ""

  const [clientInfo, setClientInfo] = useState<{ name: string; description?: string; scopes?: string[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!authLoading && !user) {
      const returnUrl = `/oauth/authorize?${searchParams.toString()}`
      router.replace(`/login?redirect=${encodeURIComponent(returnUrl)}`)
    }
  }, [authLoading, user, router, searchParams])

  useEffect(() => {
    if (!clientId) {
      setError("Missing client_id parameter")
      setLoading(false)
      return
    }
    apiRequest<{ success: boolean; data: { name: string; description?: string; scopes?: string[] } }>(
      `/oauth/client-info?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}`,
      { suppressToast: true }
    )
      .then((res) => {
        if (res?.data) setClientInfo(res.data)
        else setError("Invalid OAuth application")
      })
      .catch((err: any) => setError(err?.message || "Invalid OAuth request"))
      .finally(() => setLoading(false))
  }, [clientId, redirectUri])

  const handleDecision = async (approve: boolean) => {
    setSubmitting(true)
    try {
      const res = await apiRequest<{ success: boolean; redirectTo: string }>("/oauth/authorize", {
        method: "POST",
        body: JSON.stringify({
          client_id: clientId,
          redirect_uri: redirectUri,
          scope,
          state,
          code_challenge: codeChallenge || undefined,
          code_challenge_method: codeChallengeMethod || undefined,
          approve,
        }),
      })
      if (res?.redirectTo) {
        window.location.href = res.redirectTo
      }
    } catch (err: any) {
      toast.error(err?.message || "Authorization failed")
      setSubmitting(false)
    }
  }

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <CardTitle>Kashtrix Global Sign-In</CardTitle>
          <CardDescription>
            {error
              ? "Authorization request cannot proceed"
              : `${clientInfo?.name || "External Application"} wants to sign in with your Kashtrix account`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive flex items-center gap-2">
              <XCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : (
            <>
              <div className="rounded-lg border p-3 bg-muted/40 space-y-1 text-sm">
                <div className="text-xs text-muted-foreground">Signed in as</div>
                <div className="font-semibold">{user?.name}</div>
                <div className="text-xs text-muted-foreground">{user?.email}</div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium uppercase text-muted-foreground">Requested Permissions</div>
                <div className="flex flex-wrap gap-1.5">
                  {scope.split(/\s+/).filter(Boolean).map((sc) => (
                    <Badge key={sc} variant="secondary" className="gap-1">
                      <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                      {sc}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <Button variant="outline" className="flex-1" disabled={submitting} onClick={() => void handleDecision(false)}>
                  Deny
                </Button>
                <Button className="flex-1" disabled={submitting} onClick={() => void handleDecision(true)}>
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Authorize & Continue
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default function OAuthAuthorizePage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>}>
      <OAuthConsentContent />
    </Suspense>
  )
}
