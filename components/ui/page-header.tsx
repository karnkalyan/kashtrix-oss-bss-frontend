import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { LucideIcon } from "lucide-react"
import React from "react"
import { AnimatedStatIcon } from "@/components/ui/customer-style-kit"

interface Breadcrumb {
  label: string
  href?: string
}

interface PageAction {
  label: string
  href?: string
  component?: React.ReactNode
  onClick?: () => void
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link"
  icon?: React.ReactNode
}

interface PageHeaderProps {
  title: string
  description?: string

  icon?: LucideIcon

  badge?: {
    text: string
    variant?: "default" | "secondary" | "destructive" | "success" | "warning" | "info" | "critical" | "major" | "maintenance" | "neutral" | "outline"
  }

  breadcrumbs?: Breadcrumb[]

  actions?: PageAction[] | React.ReactNode
}

export function PageHeader({
  title,
  description,
  icon: Icon,
  badge,
  breadcrumbs,
  actions,
}: PageHeaderProps) {
  return (
    <header
      data-ui="page-header"
      className="app-page-header space-y-2.5 rounded-2xl border border-slate-200/80 bg-white/95 px-5 py-4 shadow-[0_6px_20px_-14px_rgba(79,46,229,0.16)] dark:border-slate-800 dark:bg-slate-900/90"
    >
      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center text-[11px] text-muted-foreground">
          {breadcrumbs.map((crumb, index) => (
            <React.Fragment key={index}>
              {crumb.href ? (
                <Link
                  href={crumb.href}
                  className="hover:text-foreground transition-colors"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-foreground">{crumb.label}</span>
              )}
              {index < breadcrumbs.length - 1 && (
                <span className="mx-2">/</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}

      {/* Title Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-3.5">
          {/* Solid Violet Customer-Management Style Icon Badge */}
          {Icon ? (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-[0_8px_20px_-6px_rgba(124,58,237,0.55)]">
              <Icon className="h-5 w-5" />
            </div>
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-[0_8px_20px_-6px_rgba(124,58,237,0.55)]">
              <AnimatedStatIcon tone="violet" variant="activity" className="h-8 w-8" />
            </div>
          )}

          {/* Title + Description */}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-heading text-2xl font-semibold leading-tight tracking-[-0.025em] md:text-[28px]">
                {title}
              </h1>

              {badge && (
                <Badge variant={badge.variant ?? "secondary"}>
                  {badge.text}
                </Badge>
              )}
            </div>

            {description && (
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            )}
          </div>
        </div>

        {/* Actions */}
        {actions && (
          Array.isArray(actions) ? (
            actions.length > 0 ? (
              <div className="flex shrink-0 flex-wrap gap-2">
                {actions.map((action, index) =>
                  action.component ? (
                    <React.Fragment key={index}>
                      {action.component}
                    </React.Fragment>
                  ) : action.href ? (
                    <Button asChild key={index} variant={action.variant}>
                      <Link href={action.href}>
                        {action.icon}
                        {action.label}
                      </Link>
                    </Button>
                  ) : (
                    <Button key={index} variant={action.variant} onClick={action.onClick}>
                      {action.icon}
                      {action.label}
                    </Button>
                  )
                )}
              </div>
            ) : null
          ) : (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {actions}
            </div>
          )
        )}
      </div>
    </header>
  )
}
