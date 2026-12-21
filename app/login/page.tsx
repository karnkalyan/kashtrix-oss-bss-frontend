import { LoginForm } from "@/components/auth/login-form"
import type { Metadata } from "next"
import { Suspense } from "react"
import { BrandLogo } from "@/components/brand-logo"
import { CheckCircle2, KeyRound, Lock, ShieldCheck, Smartphone, Users } from "lucide-react"

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Kashtrix",
}

const SECURITY_PILLARS = [
  {
    icon: ShieldCheck,
    title: "2FA & Hardware-Bound License",
    desc: "Authenticator TOTP verification and tenant-isolated session cookies.",
  },
  {
    icon: KeyRound,
    title: "Global Kashtrix OAuth 2.0 & Google",
    desc: "Single sign-on across billing, NOC, customer portal, and partner apps.",
  },
  {
    icon: Users,
    title: "Role & Branch Scoped Access",
    desc: "Granular permissions per department, branch, and reseller workspace.",
  },
]

export default function LoginPage() {
  return (
    <main className="grid min-h-screen bg-slate-50 dark:bg-[#090d16] lg:grid-cols-[1.08fr_.92fr]">
      {/* Left Side: Login & Access Security Showcase (Deep Purple & Pink Theme) */}
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-[#1b0726] via-[#2B0D3A] to-[#4A1B7A] p-10 xl:p-14 text-white lg:flex lg:flex-col lg:justify-between">
        {/* Subtle dot grid + deep purple & pink glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(rgba(236,72,153,0.4) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-purple-600/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-pink-500/25 blur-3xl"
        />

        {/* Top Brand */}
        <div className="relative z-10 flex items-center justify-between">
          <BrandLogo variant="wide" priority className="h-9 brightness-0 invert" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-400/35 bg-pink-500/15 px-3 py-1 text-xs font-medium text-pink-200">
            <span className="h-2 w-2 rounded-full bg-pink-400 animate-pulse" />
            Auth Gateway Online
          </span>
        </div>

        {/* Center Login Security Visual */}
        <div className="relative z-10 max-w-xl space-y-7 my-auto py-8">
          <div className="space-y-3">
            <p className="inline-flex items-center gap-2 rounded-full border border-pink-400/30 bg-pink-500/15 px-3 py-1 text-xs font-medium text-pink-200">
              <Lock className="h-3.5 w-3.5 text-pink-300" />
              Zero-Trust Workspace Access
            </p>
            <h1 className="font-heading text-4xl xl:text-5xl font-semibold leading-[1.12] tracking-tight text-white">
              Secure sign-in to your Kashtrix workspace.
            </h1>
            <p className="max-w-lg text-sm xl:text-base leading-relaxed text-purple-100/80">
              Authenticate once with password, 2FA Authenticator, Google, or Kashtrix OAuth SSO to access your ISP operations, billing, and NOC tools.
            </p>
          </div>

          {/* Auth Readiness Cards */}
          <div className="space-y-3">
            {SECURITY_PILLARS.map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-white/15 bg-white/[0.06] p-4 backdrop-blur-md transition-colors hover:bg-white/[0.1]"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pink-500/20 text-pink-200 ring-1 ring-pink-400/30">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-white">{item.title}</div>
                    <div className="text-xs leading-relaxed text-purple-100/75">{item.desc}</div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Quick Session Verification Bar */}
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-white/15 bg-black/25 px-4 py-3 text-xs text-purple-100/85">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-pink-400" />
              Encrypted Cookie Session
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Smartphone className="h-3.5 w-3.5 text-purple-300" />
              TOTP 2FA Supported
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-pink-300" />
              Full Audit Logging
            </span>
          </div>
        </div>

        {/* Footer */}
        <p className="relative z-10 text-xs text-purple-200/60">
          Kashtrix OSS/BSS · Unified Identity & Access Command Center
        </p>
      </section>

      {/* Right Side: Sign-In Card */}
      <section className="flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <BrandLogo variant="wide" priority className="h-9" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">
            Secure workspace
          </p>
          <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-foreground">
            Welcome back
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in with your email, username, phone, Google, or Kashtrix OAuth.
          </p>
          <div className="mt-7">
            <Suspense
              fallback={
                <div className="flex h-[320px] w-full flex-col items-center justify-center rounded-2xl border bg-card p-6">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                </div>
              }
            >
              <LoginForm />
            </Suspense>
          </div>
        </div>
      </section>
    </main>
  )
}
