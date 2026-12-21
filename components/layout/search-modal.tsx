"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Users, UserCheck, Router, X, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { apiRequest } from "@/lib/api"

type SearchCategory = "All" | "Customers" | "Leads" | "Devices"

type SearchResult = {
  id: string
  title: string
  description: string
  url: string
  category: "Customers" | "Leads" | "Devices"
  avatar?: string
  initials?: string
  status?: "active" | "inactive" | "pending"
}

type SearchModalProps = {
  open: boolean
  onOpenChange?: (open: boolean) => void
  initialQuery?: string
}

export function SearchModal({ open, onOpenChange, initialQuery = "" }: SearchModalProps) {
  const [query, setQuery] = useState(initialQuery || "")
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<SearchCategory>("All")
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)

  const performSearch = async (searchQuery: string, category: SearchCategory) => {
    const q = searchQuery.trim()
    if (!q) {
      setResults([])
      return
    }
    setLoading(true)
    try {
      const encoded = encodeURIComponent(q)
      const [custRes, leadRes, devRes] = await Promise.all([
        category === "All" || category === "Customers"
          ? apiRequest<any>(`/customer?search=${encoded}&limit=5`, { suppressToast: true }).catch(() => null)
          : Promise.resolve(null),
        category === "All" || category === "Leads"
          ? apiRequest<any>(`/lead?search=${encoded}&limit=5`, { suppressToast: true }).catch(() => null)
          : Promise.resolve(null),
        category === "All" || category === "Devices"
          ? apiRequest<any>(`/devices?search=${encoded}&limit=5`, { suppressToast: true }).catch(() => null)
          : Promise.resolve(null),
      ])

      const custArr = Array.isArray(custRes?.data) ? custRes.data : Array.isArray(custRes) ? custRes : []
      const leadArr = Array.isArray(leadRes?.data) ? leadRes.data : Array.isArray(leadRes) ? leadRes : []
      const devArr = Array.isArray(devRes?.data) ? devRes.data : Array.isArray(devRes) ? devRes : []

      const mapped: SearchResult[] = [
        ...custArr.slice(0, 5).map((c: any) => {
          const fullName = [c.firstName || c.lead?.firstName, c.lastName || c.lead?.lastName].filter(Boolean).join(" ") || c.customerUniqueId || `Customer #${c.id}`
          const phone = c.phoneNumber || c.lead?.phoneNumber || ""
          const username = c.connectionUsers?.[0]?.username || ""
          return {
            id: `cust-${c.id}`,
            title: fullName,
            description: [c.customerUniqueId, username, phone].filter(Boolean).join(" • ") || "Customer",
            url: `/customers/${c.id}`,
            category: "Customers" as const,
            initials: fullName.slice(0, 2).toUpperCase(),
            status: String(c.status || "").toLowerCase() === "active" ? "active" : "inactive",
          }
        }),
        ...leadArr.slice(0, 5).map((l: any) => {
          const fullName = [l.firstName, l.lastName].filter(Boolean).join(" ") || `Lead #${l.id}`
          return {
            id: `lead-${l.id}`,
            title: fullName,
            description: [l.email, l.phoneNumber, l.status].filter(Boolean).join(" • ") || "Lead",
            url: `/leads/view/${l.id}`,
            category: "Leads" as const,
            initials: fullName.slice(0, 2).toUpperCase(),
            status: l.status === "qualified" ? "active" : l.status === "unqualified" ? "inactive" : "pending",
          }
        }),
        ...devArr.slice(0, 5).map((d: any) => ({
          id: `dev-${d.id}`,
          title: d.name || d.uuid || `Device #${d.id}`,
          description: [d.deviceType, d.vendor, d.model, d.site].filter(Boolean).join(" • ") || "Managed Device",
          url: `/network-admin/devices/${d.id}/overview?deviceType=${encodeURIComponent(d.deviceType || "mikrotik")}`,
          category: "Devices" as const,
          status: String(d.status || "").toLowerCase() === "online" ? "active" : "inactive",
        })),
      ]
      setResults(mapped)
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void performSearch(query, selectedCategory)
    }, 250)
    return () => clearTimeout(timer)
  }, [query, selectedCategory])

  const handleSelect = (result: SearchResult) => {
    router.push(result.url)
    onOpenChange?.(false)
  }

  useEffect(() => {
    if (!open) {
      setQuery("")
      setResults([])
      setSelectedCategory("All")
    } else {
      if (initialQuery) setQuery(initialQuery)
      setTimeout(() => inputRef.current?.focus(), 80)
    }
  }, [open, initialQuery])

  const getCategoryIcon = (category: SearchResult["category"]) => {
    if (category === "Customers") return <UserCheck className="h-4 w-4 text-emerald-500" />
    if (category === "Devices") return <Router className="h-4 w-4 text-sky-500" />
    return <Users className="h-4 w-4 text-primary" />
  }

  const categoriesToShow: Array<"Customers" | "Leads" | "Devices"> = ["Customers", "Leads", "Devices"]

  return (
    <Dialog open={open} onOpenChange={(v) => onOpenChange?.(v)}>
      <DialogContent className="sm:max-w-[580px] p-5 gap-3">
        <DialogHeader className="pb-2 border-b">
          <DialogTitle className="text-base font-semibold">Quick Search</DialogTitle>
          <DialogDescription className="text-xs">
            Search across customers, CRM leads, and network devices.
          </DialogDescription>
        </DialogHeader>

        <Command className="rounded-lg border bg-background/60" shouldFilter={false}>
          <div className="relative flex items-center border-b">
            <CommandInput
              ref={inputRef}
              placeholder="Type name, username, phone, email, or device..."
              className="h-11 w-full bg-transparent text-sm outline-none border-none pr-9"
              value={query}
              onValueChange={setQuery}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 px-4 py-2 border-b bg-muted/10">
            {(["All", "Customers", "Leads", "Devices"] as SearchCategory[]).map((cat) => (
              <Button
                key={cat}
                type="button"
                size="sm"
                variant={selectedCategory === cat ? "default" : "outline"}
                className="h-7 px-2.5 text-xs"
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </Button>
            ))}
          </div>

          <CommandList className="max-h-[320px] overflow-y-auto">
            {query.trim() === "" ? (
              <div className="py-10 text-center space-y-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <Search className="h-5 w-5 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">Type to search customers, leads, or devices</p>
              </div>
            ) : loading && results.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">Searching...</div>
            ) : results.length === 0 ? (
              <CommandEmpty className="py-10 text-center text-sm text-muted-foreground">
                No results found for "{query}"
              </CommandEmpty>
            ) : (
              categoriesToShow.map((category) => {
                const items = results.filter((r) => r.category === category)
                if (!items.length) return null
                return (
                  <CommandGroup key={category} heading={category} className="py-1.5">
                    {items.map((result) => (
                      <CommandItem
                        key={result.id}
                        onSelect={() => handleSelect(result)}
                        className="mx-2 my-0.5 rounded-lg cursor-pointer"
                      >
                        <div className="flex items-center gap-3 w-full py-1 min-w-0">
                          {result.initials ? (
                            <Avatar className="h-8 w-8 shrink-0">
                              <AvatarImage src={result.avatar || ""} alt={result.title} />
                              <AvatarFallback className="text-xs">{result.initials}</AvatarFallback>
                            </Avatar>
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
                              {getCategoryIcon(result.category)}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm truncate">{result.title}</span>
                              <Badge variant="outline" className="text-[10px] shrink-0">{result.category}</Badge>
                            </div>
                            <p className="text-xs text-muted-foreground truncate">{result.description}</p>
                          </div>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )
              })
            )}
          </CommandList>

          <div className="px-4 py-2.5 border-t bg-muted/20 flex justify-between items-center text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <kbd className="px-1.5 py-0.5 bg-muted border rounded text-[10px] font-mono">Ctrl+K</kbd>
              <span>to open</span>
            </div>
            <div className="flex items-center gap-2">
              <kbd className="px-1.5 py-0.5 bg-muted border rounded text-[10px] font-mono">Enter</kbd>
              <span>to select</span>
            </div>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
