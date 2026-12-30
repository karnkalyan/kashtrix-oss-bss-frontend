"use client"

import React, { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronDown, ChevronRight } from "lucide-react"
import { useResolvedNavigation, type NavMenuItem } from "@/lib/navigation-menu"
import { useThemeTemplate } from "@/contexts/ThemeTemplateContext"

export function HorizontalNavBar() {
  const pathname = usePathname()
  const categories = useResolvedNavigation()
  const { effectiveSidebarTone } = useThemeTemplate()
  const [openCategory, setOpenCategory] = useState<string | null>(null)
  const [hoveredItem, setHoveredItem] = useState<string | null>(null)

  const isDarkBar = effectiveSidebarTone === "dark" || effectiveSidebarTone === "brand"

  const isItemActive = (item: NavMenuItem) => {
    if (item.submenu) return item.submenu.some((s) => pathname === s.href || pathname.startsWith(`${s.href}/`))
    return Boolean(item.href && (pathname === item.href || pathname.startsWith(`${item.href}/`)))
  }

  return (
    <nav
      aria-label="Horizontal navigation"
      className={`app-horizontal-nav hidden md:flex items-center flex-wrap gap-1 px-4 py-1.5 border-b z-30 shrink-0 ${
        isDarkBar
          ? "bg-[#2a3042] text-slate-200 border-white/10"
          : "bg-card text-foreground border-border"
      }`}
    >
      {categories.map((cat) => {
        const isCatActive = cat.items.some(isItemActive)
        const isOpen = openCategory === cat.category
        const singleDirectLink = cat.items.length === 1 && !cat.items[0].submenu && cat.items[0].href

        if (singleDirectLink) {
          const only = cat.items[0]
          const Icon = only.icon
          return (
            <Link
              key={cat.category}
              href={only.href!}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                isCatActive
                  ? isDarkBar
                    ? "bg-white/15 text-white"
                    : "bg-primary/10 text-primary"
                  : isDarkBar
                    ? "text-slate-200 hover:bg-white/10 hover:text-white"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{only.title}</span>
            </Link>
          )
        }

        const FirstIcon = cat.items[0]?.icon

        return (
          <div
            key={cat.category}
            className="relative"
            onMouseEnter={() => {
              setOpenCategory(cat.category)
              setHoveredItem(cat.items[0]?.title || null)
            }}
            onMouseLeave={() => {
              setOpenCategory(null)
              setHoveredItem(null)
            }}
          >
            <button
              type="button"
              onClick={() => setOpenCategory(isOpen ? null : cat.category)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                isCatActive
                  ? isDarkBar
                    ? "bg-white/15 text-white"
                    : "bg-primary/10 text-primary"
                  : isDarkBar
                    ? "text-slate-200 hover:bg-white/10 hover:text-white"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {FirstIcon && <FirstIcon className="h-3.5 w-3.5 shrink-0 opacity-85" />}
              <span>{cat.category}</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </button>

            {isOpen && (
              <div className="absolute left-0 top-full pt-1 z-50">
                <div className="rounded-lg border border-border bg-popover text-popover-foreground shadow-xl py-1.5 min-w-[240px] max-h-[75vh] overflow-y-auto">
                  {cat.items.map((item) => {
                    const ItemIcon = item.icon
                    const itemActive = isItemActive(item)
                    const hasSub = Boolean(item.submenu && item.submenu.length > 0)

                    if (!hasSub && item.href) {
                      return (
                        <Link
                          key={item.title}
                          href={item.href}
                          onClick={() => setOpenCategory(null)}
                          className={`flex items-center gap-2 px-3.5 py-2 text-xs transition-colors ${
                            itemActive
                              ? "bg-primary/10 text-primary font-semibold"
                              : "hover:bg-muted text-popover-foreground"
                          }`}
                        >
                          <ItemIcon className="h-3.5 w-3.5 shrink-0 opacity-75" />
                          <span className="truncate">{item.title}</span>
                        </Link>
                      )
                    }

                    const subOpen = hoveredItem === item.title || cat.items.length === 1

                    return (
                      <div
                        key={item.title}
                        className="border-b border-border/40 last:border-b-0"
                        onMouseEnter={() => setHoveredItem(item.title)}
                      >
                        <button
                          type="button"
                          onClick={() => setHoveredItem(subOpen ? null : item.title)}
                          className={`flex w-full items-center justify-between gap-2 px-3.5 py-2 text-xs font-semibold transition-colors ${
                            itemActive
                              ? "bg-primary/10 text-primary"
                              : "hover:bg-muted/70 text-popover-foreground"
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <ItemIcon className="h-3.5 w-3.5 shrink-0 opacity-75" />
                            <span className="truncate">{item.title}</span>
                          </span>
                          <ChevronRight className={`h-3 w-3 shrink-0 transition-transform ${subOpen ? "rotate-90" : ""}`} />
                        </button>
                        {subOpen && item.submenu && (
                          <div className="bg-muted/30 py-1">
                            {item.submenu.map((sub) => {
                              const subActive = pathname === sub.href
                              return (
                                <Link
                                  key={sub.href}
                                  href={sub.href}
                                  onClick={() => setOpenCategory(null)}
                                  className={`block pl-9 pr-3.5 py-1.5 text-xs transition-colors ${
                                    subActive
                                      ? "bg-primary/15 text-primary font-semibold"
                                      : "hover:bg-muted text-popover-foreground/90"
                                  }`}
                                >
                                  {sub.title}
                                </Link>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )
}
