import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface CardAction {
  label: string
  onClick: () => void
  icon?: ReactNode
  variant?: "default" | "outline" | "ghost" | "secondary" | "destructive"
}

interface CardContainerProps {
  title?: string
  description?: string
  children: ReactNode
  gradientColor?: string
  forceDarkMode?: boolean
  className?: string
  contentClassName?: string
  action?: ReactNode
  actions?: CardAction[]
}

export function CardContainer({
  title,
  description,
  children,
  gradientColor = "#3B82F6",
  forceDarkMode = false,
  className = "",
  contentClassName = "",
  action,
  actions
}: CardContainerProps) {
  const hasHeader = title !== undefined || description !== undefined || actions !== undefined || action !== undefined

  return (
    <Card
      className={cn(
        "card-container relative overflow-hidden",
        forceDarkMode && "dark bg-[#0f172a] border-[#1e293b] text-white",
        className
      )}
    >
      {/* Simul OSS BSS corner radial gradients (hidden on Kashtrix default & non-Simul themes via CSS) */}
      <div
        aria-hidden="true"
        className="card-container-glow pointer-events-none absolute -top-32 -left-32 w-64 h-64 rounded-full opacity-20"
        style={{
          background: `radial-gradient(circle, ${gradientColor} 0%, transparent 70%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="card-container-glow pointer-events-none absolute -bottom-32 -right-32 w-64 h-64 rounded-full opacity-20"
        style={{
          background: `radial-gradient(circle, ${gradientColor} 0%, transparent 70%)`,
        }}
      />

      {hasHeader && (
        <CardHeader className="relative z-10 border-b border-border p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              {title && <CardTitle>{title}</CardTitle>}
              {description && (
                <CardDescription>
                  {description}
                </CardDescription>
              )}
            </div>
            <div className="flex items-center gap-2">
              {actions && actions.map((act, i) => (
                <Button 
                  key={i} 
                  variant={act.variant || "ghost"} 
                  size="sm" 
                  onClick={act.onClick}
                  className="h-8 gap-1.5 px-3"
                >
                  {act.icon}
                  <span className="hidden sm:inline">{act.label}</span>
                </Button>
              ))}
              {action && <div>{action}</div>}
            </div>
          </div>
        </CardHeader>
      )}
      <CardContent className={cn("relative z-10 p-4", hasHeader && "pt-4", contentClassName)}>{children}</CardContent>
    </Card>
  )
}
