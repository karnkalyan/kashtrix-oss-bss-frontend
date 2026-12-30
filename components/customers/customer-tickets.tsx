"use client"

import { useState, useEffect, useMemo } from "react"
import { ProfileSectionCard } from "@/components/customers/customer-profile-artwork"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { apiRequest } from "@/lib/api"
import { toast } from "@/hooks/use-toast"
import {
  LifeBuoy,
  Plus,
  MessageSquare,
  Clock,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Send,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Building,
  Mail,
  UserCheck,
  ExternalLink,
} from "lucide-react"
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
import { useAuth } from "@/contexts/AuthContext"
import { SearchableSelect } from "@/components/ui/searchable-select"

interface CustomerTicketsProps {
  customerId: number
  customerName?: string | null
  customerUniqueId?: string | null
  branchId?: number | null
  subBranchId?: number | null
  branchName?: string | null
}

interface Ticket {
  id: number
  ticketNumber: string
  title: string
  description?: string
  status: string
  priority: string
  category?: string
  createdAt: string
  updatedAt: string
  assignedTo?: { id: number; name: string; email: string }
  _count?: { comments: number }
  comments?: TicketComment[]
}

interface TicketComment {
  id: number
  content: string
  createdAt: string
  user: { id: number; name: string; email: string }
}

export function CustomerTickets({
  customerId,
  customerName,
  customerUniqueId,
  branchId,
  subBranchId,
  branchName,
}: CustomerTicketsProps) {
  const { hasPermission } = useAuth()
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [expandedTicket, setExpandedTicket] = useState<number | null>(null)
  const [newComment, setNewComment] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [showCommentsEnabled, setShowCommentsEnabled] = useState<boolean | null>(null)

  // Create form (aligned with main Tickets page, with current customer pre-selected)
  const [newTitle, setNewTitle] = useState("")
  const [newDescription, setNewDescription] = useState("")
  const [newPriority, setNewPriority] = useState("MEDIUM")
  const [newCategory, setNewCategory] = useState("")
  const [ticketTypes, setTicketTypes] = useState<any[]>([])
  const [ticketTypeId, setTicketTypeId] = useState("")
  const [complaintCategory, setComplaintCategory] = useState("")
  const [departments, setDepartments] = useState<any[]>([])
  const [departmentId, setDepartmentId] = useState("")
  const [branches, setBranches] = useState<any[]>([])
  const [targetBranchId, setTargetBranchId] = useState<string>("none")
  const [assignableUsers, setAssignableUsers] = useState<any[]>([])
  const [assignedToId, setAssignedToId] = useState<string>("none")
  const [notifyEmail, setNotifyEmail] = useState(true)

  const effectiveCustomerBranchId = subBranchId || branchId || null

  const complaintCategoryOptions = Array.from(new Set(ticketTypes.map(type => String(type.description || type.name?.split(" / ")[0] || "Other"))))
    .map(category => ({ value: category, label: category }))
  const complaintSubtypeOptions = ticketTypes
    .filter(type => String(type.description || type.name?.split(" / ")[0] || "Other") === complaintCategory)
    .map(type => ({ value: String(type.id), label: String(type.name || "Other").split(" / ").pop() || "Other" }))

  const filteredAssignableUsers = useMemo(() => {
    const activeBranchId = targetBranchId !== "none" ? Number(targetBranchId) : effectiveCustomerBranchId
    return assignableUsers.filter((u: any) => {
      const roleName = String(u.role?.name || "").toLowerCase()
      if (roleName === "customer") return false
      if (!activeBranchId) return true
      const isGlobalRole =
        roleName === "administrator" ||
        roleName === "admin" ||
        roleName === "super admin" ||
        roleName === "isp_admin" ||
        roleName.startsWith("global ")
      if (isGlobalRole) return true
      return (
        u.branchId === activeBranchId ||
        u.branch?.id === activeBranchId ||
        u.userBranches?.some((ub: any) => (ub.branch?.id ?? ub.branchId) === activeBranchId)
      )
    })
  }, [assignableUsers, targetBranchId, effectiveCustomerBranchId])

  const handleAssigneeSelection = (value: string | string[]) => {
    const next = Array.isArray(value) ? value[0] || "none" : value
    setAssignedToId(next)
    if (next === "none") return
    const assignee = assignableUsers.find((u: any) => String(u.id) === next)
    const depId = assignee?.departmentId || assignee?.department?.id
    if (depId) setDepartmentId(String(depId))
  }

  // Fetch the global setting for ticket comment visibility
  const fetchCommentSetting = async () => {
    try {
      const settings = await apiRequest<Record<string, string>>("/settings")
      const value = settings?.show_ticket_comments_to_customer
      setShowCommentsEnabled(value === "true" || value === "Enable")
    } catch {
      setShowCommentsEnabled(true) // default to showing comments on error
    }
  }

  const handleStatusChange = async (ticketId: number, status: string) => {
    try {
      await apiRequest(`/tickets/${ticketId}`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      })
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, status } : t)))
      toast({ title: "Status Updated", description: `Ticket status changed to ${status.replace("_", " ")}` })
    } catch (error: any) {
      toast({ title: "Error", description: error?.message || "Failed to update ticket status", variant: "destructive" })
    }
  }

  const fetchTickets = async () => {
    try {
      setLoading(true)
      const data = await apiRequest<Ticket[]>(`/tickets/customer/${customerId}`)
      setTickets(data || [])
    } catch (error: any) {
      console.error("Error fetching tickets:", error)
      setTickets([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCommentSetting()
    if (customerId) fetchTickets()
    apiRequest<any[]>("/tickets/types?active=true").then(data => setTicketTypes(Array.isArray(data) ? data : [])).catch(() => setTicketTypes([]))
    apiRequest<any>("/department").then(deps => setDepartments(Array.isArray(deps) ? deps : (deps?.data || []))).catch(() => setDepartments([]))
    apiRequest<any>("/branches/my-access").then(res => {
      const list = Array.isArray(res) ? res : (res?.data || [])
      setBranches([...list].sort((a, b) => String(a?.name || "").localeCompare(String(b?.name || ""))))
    }).catch(() => setBranches([]))
    apiRequest<any[]>("/users").then(users => setAssignableUsers(Array.isArray(users) ? users : [])).catch(() => setAssignableUsers([]))
  }, [customerId])

  useEffect(() => {
    if (showCreateDialog) {
      setTargetBranchId(effectiveCustomerBranchId ? String(effectiveCustomerBranchId) : "none")
      setAssignedToId("none")
    }
  }, [showCreateDialog, effectiveCustomerBranchId])

  const handleCreateTicket = async () => {
    if (!newTitle.trim()) {
      toast({ title: "Error", description: "Title is required", variant: "destructive" })
      return
    }
    if (!ticketTypeId) {
      toast({ title: "Error", description: "Complaint type is required", variant: "destructive" })
      return
    }
    setSubmitting(true)
    try {
      const selectedType = ticketTypes.find(t => String(t.id) === ticketTypeId)
      const resolvedCategory = String(selectedType?.code || newCategory || complaintCategory || "").toLowerCase() || undefined
      await apiRequest("/tickets", {
        method: "POST",
        body: JSON.stringify({
          title: newTitle,
          description: newDescription,
          priority: newPriority,
          category: resolvedCategory,
          ticketTypeId: Number(ticketTypeId),
          departmentId: departmentId ? Number(departmentId) : undefined,
          targetBranchId: targetBranchId !== "none" ? Number(targetBranchId) : undefined,
          assignedToId: assignedToId !== "none" ? Number(assignedToId) : undefined,
          notifyEmail,
          customerId,
        }),
      })
      toast({ title: "Success", description: "Ticket created successfully" })
      setShowCreateDialog(false)
      setNewTitle("")
      setNewDescription("")
      setNewPriority("MEDIUM")
      setNewCategory("")
      setTicketTypeId("")
      setComplaintCategory("")
      setDepartmentId("")
      setAssignedToId("none")
      fetchTickets()
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" })
    } finally {
      setSubmitting(false)
    }
  }

  const handleAddComment = async (ticketId: number) => {
    if (!newComment.trim()) return
    setSubmitting(true)
    try {
      await apiRequest(`/tickets/${ticketId}/comments`, {
        method: "POST",
        body: JSON.stringify({ content: newComment }),
      })
      toast({ title: "Comment added" })
      setNewComment("")
      // Refresh the ticket detail
      const updatedTicket = await apiRequest<Ticket>(`/tickets/${ticketId}`)
      if (updatedTicket) {
        setTickets(prev => prev.map(t => t.id === ticketId ? { ...t, ...updatedTicket } : t))
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" })
    } finally {
      setSubmitting(false)
    }
  }

  const loadTicketDetails = async (ticketId: number) => {
    if (expandedTicket === ticketId) {
      setExpandedTicket(null)
      return
    }
    try {
      const detail = await apiRequest<Ticket>(`/tickets/${ticketId}`)
      if (detail) {
        setTickets(prev => prev.map(t => t.id === ticketId ? { ...t, ...detail } : t))
      }
      setExpandedTicket(ticketId)
    } catch (error: any) {
      console.error("Error loading ticket details:", error)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "OPEN": return "bg-blue-500"
      case "IN_PROGRESS": return "bg-amber-500"
      case "RESOLVED": return "bg-green-500"
      case "CLOSED": return "bg-gray-500"
      default: return "bg-gray-500"
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "CRITICAL": return "bg-red-500 text-white"
      case "HIGH": return "bg-orange-500 text-white"
      case "MEDIUM": return "bg-yellow-500 text-black"
      case "LOW": return "bg-green-500 text-white"
      default: return "bg-gray-500"
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <ProfileSectionCard
      icon={<LifeBuoy className="h-4 w-4" />}
      title="Support Tickets"
      subtitle="Subscriber trouble tickets, status updates, and staff escalations"
      badge={`${tickets.length} ticket${tickets.length === 1 ? "" : "s"}`}
      badgeTone="amber"
      actions={
        <div className="flex items-center gap-2">
          {showCommentsEnabled === false && (
            <div className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 px-2.5 py-1 rounded-full">
              <EyeOff className="h-3 w-3" />
              <span>Comments hidden</span>
            </div>
          )}
          {hasPermission("tickets_create") && (
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button size="sm" className="h-8 gap-1.5 rounded-xl bg-gradient-to-r from-[#5b3ff2] to-[#7c3aed] text-xs font-semibold text-white border-0 shadow-sm hover:opacity-95 transition-all">
                <Plus className="h-3.5 w-3.5" /> Create Ticket
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-2xl md:max-w-3xl p-6">
              <DialogHeader>
                <DialogTitle className="text-xl font-bold flex items-center gap-2 text-primary">
                  <LifeBuoy className="h-5 w-5" /> Create Support Ticket
                </DialogTitle>
                <DialogDescription>
                  Create a new support ticket for{" "}
                  <span className="font-semibold text-foreground">
                    {customerName || `Customer #${customerId}`}
                    {customerUniqueId ? ` (${customerUniqueId})` : ""}
                  </span>.
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 py-4 max-h-[70vh] overflow-y-auto pr-1">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Title *</Label>
                    <Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Internet Speed Issue" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Description</Label>
                    <Textarea value={newDescription} onChange={(e) => setNewDescription(e.target.value)} placeholder="Detailed description..." rows={3} />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Priority</Label>
                      <Select value={newPriority} onValueChange={setNewPriority}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="LOW">Low</SelectItem>
                          <SelectItem value="MEDIUM">Medium</SelectItem>
                          <SelectItem value="HIGH">High</SelectItem>
                          <SelectItem value="CRITICAL">Critical</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Complaint Type *</Label>
                      <SearchableSelect options={complaintCategoryOptions} value={complaintCategory} onValueChange={(value) => {
                        const next = Array.isArray(value) ? value[0] || "" : value
                        setComplaintCategory(next)
                        setTicketTypeId("")
                        setNewCategory(next)
                      }} placeholder="Search type..." className="w-full" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Complaint Sub-Type *</Label>
                      <SearchableSelect options={complaintSubtypeOptions} value={ticketTypeId} onValueChange={(value) => {
                        const next = Array.isArray(value) ? value[0] || "" : value
                        setTicketTypeId(next)
                      }} placeholder={complaintCategory ? "Search sub-type..." : "Choose type first"} disabled={!complaintCategory} className="w-full" />
                    </div>
                  </div>
                </div>

                <div className="space-y-4 md:border-l md:pl-5 border-slate-200 dark:border-slate-800">
                  <div className="space-y-1.5 rounded-lg border bg-muted/40 p-3">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <UserCheck className="h-3.5 w-3.5 text-primary" /> Linked Customer (Default)
                    </Label>
                    <p className="text-sm font-semibold text-foreground">
                      {customerName || `Customer #${customerId}`}
                      {customerUniqueId ? ` (${customerUniqueId})` : ""}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Assignee Staff</Label>
                    <SearchableSelect
                      options={[
                        { value: "none", label: "Auto / Unassigned" },
                        ...filteredAssignableUsers.map((u: any) => ({
                          value: String(u.id),
                          label: u.name || u.email
                        }))
                      ]}
                      value={assignedToId}
                      onValueChange={handleAssigneeSelection}
                      placeholder="Search staff member..."
                      className="w-full"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Department</Label>
                      <Select value={departmentId} onValueChange={setDepartmentId}>
                        <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                        <SelectContent>
                          {departments.map(dep => (
                            <SelectItem key={dep.id} value={String(dep.id)}>{dep.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {effectiveCustomerBranchId ? (
                      <div className="space-y-1 rounded-lg border bg-muted/40 p-2.5">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                          <Building className="h-3 w-3" /> Branch
                        </Label>
                        <p className="text-xs font-medium truncate">
                          {branchName || branches.find(b => b.id === Number(effectiveCustomerBranchId))?.name || `Branch #${effectiveCustomerBranchId}`}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Target Branch</Label>
                        <Select value={targetBranchId} onValueChange={setTargetBranchId}>
                          <SelectTrigger><SelectValue placeholder="General / No branch" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">General / No branch</SelectItem>
                            {branches.map(b => (
                              <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                <div className="flex items-center space-x-2">
                  <Checkbox id="customer-ticket-notify" checked={notifyEmail} onCheckedChange={(c) => setNotifyEmail(Boolean(c))} />
                  <Label htmlFor="customer-ticket-notify" className="flex items-center gap-1 cursor-pointer font-normal text-xs text-muted-foreground">
                    <Mail className="w-3.5 h-3.5" /> Send Notification to Customer / Assignee
                  </Label>
                </div>
                <DialogFooter className="gap-2">
                  <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
                  <Button onClick={handleCreateTicket} disabled={submitting}>
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Create Ticket
                  </Button>
                </DialogFooter>
              </div>
            </DialogContent>
          </Dialog>
          )}
        </div>
      }
    >
      {tickets.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-10 text-center border border-dashed border-violet-200/80 rounded-2xl bg-violet-50/30 dark:border-slate-800 dark:bg-slate-900/40">
          <LifeBuoy className="h-10 w-10 text-violet-300 dark:text-slate-600 mb-3" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">No Support Tickets</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">No tickets have been created for this customer yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket) => (
            <div key={ticket.id} className="rounded-xl border border-violet-100/90 bg-white/80 dark:border-slate-800 dark:bg-slate-900/60 shadow-xs hover:border-violet-300/80 hover:shadow-sm transition-all overflow-hidden">
              <div
                className="p-4 cursor-pointer flex items-center justify-between"
                onClick={() => loadTicketDetails(ticket.id)}
              >
                <div className="flex items-center gap-3 flex-1">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{ticket.ticketNumber}</span>
                      <Badge className={getStatusColor(ticket.status)}>{ticket.status.replace("_", " ")}</Badge>
                      <Badge className={getPriorityColor(ticket.priority)} variant="outline">{ticket.priority}</Badge>
                      {ticket.category && <Badge variant="outline" className="text-xs">{ticket.category}</Badge>}
                    </div>
                    <span className="font-medium">{ticket.title}</span>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{new Date(ticket.createdAt).toLocaleDateString()}</span>
                      {ticket.assignedTo && <span>Assigned: {ticket.assignedTo.name}</span>}
                      {ticket._count && (
                        <span className="flex items-center gap-1">
                          <MessageSquare className="h-3 w-3" />
                          {ticket._count.comments} comments
                          {!showCommentsEnabled && (
                            <span className="text-amber-500 flex items-center gap-0.5 ml-1">
                              <EyeOff className="h-3 w-3" /> hidden from customer
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {expandedTicket === ticket.id ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
              </div>

              {expandedTicket === ticket.id && (
                <div className="border-t px-4 pb-4 pt-3 space-y-4 bg-slate-50/50 dark:bg-slate-900/50">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-muted-foreground">Status:</span>
                      <Select value={ticket.status} onValueChange={(val) => handleStatusChange(ticket.id, val)}>
                        <SelectTrigger className="h-8 w-[150px] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="OPEN">OPEN</SelectItem>
                          <SelectItem value="IN_PROGRESS">IN PROGRESS</SelectItem>
                          <SelectItem value="RESOLVED">RESOLVED</SelectItem>
                          <SelectItem value="CLOSED">CLOSED</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                      <a href={`/tickets/${ticket.id}`} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Open Full Ticket
                      </a>
                    </Button>
                  </div>
                  {ticket.description && (
                    <div className="text-sm text-muted-foreground bg-white dark:bg-slate-800 p-3 rounded-lg border">
                      {ticket.description}
                    </div>
                  )}

                  {/* Comments — shown if setting is enabled OR if the viewer is admin (always show for admins) */}
                  {showCommentsEnabled !== false ? (
                    <>
                      {ticket.comments && ticket.comments.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-sm font-medium flex items-center gap-1">
                            <MessageSquare className="h-4 w-4" /> Comments ({ticket.comments.length})
                          </h4>
                          <div className="space-y-2 max-h-60 overflow-y-auto">
                            {ticket.comments.map((comment) => (
                              <div key={comment.id} className="bg-white dark:bg-slate-800 p-3 rounded-lg border text-sm">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="font-medium text-xs">{comment.user?.name || "System"}</span>
                                  <span className="text-xs text-muted-foreground">{new Date(comment.createdAt).toLocaleString()}</span>
                                </div>
                                <p className="text-muted-foreground">{comment.content}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Add Comment */}
                      <div className="flex gap-2">
                        <Input
                          placeholder="Add a comment..."
                          value={newComment}
                          onChange={(e) => setNewComment(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleAddComment(ticket.id)}
                          className="flex-1"
                        />
                        <Button
                          size="icon"
                          onClick={() => handleAddComment(ticket.id)}
                          disabled={submitting || !newComment.trim()}
                        >
                          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center gap-2 p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg text-sm text-amber-700 dark:text-amber-400">
                      <EyeOff className="h-4 w-4 flex-shrink-0" />
                      <span>Ticket comments are currently hidden from customer view. Enable <strong>Customer Ticket Comments</strong> in master settings to show them.</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </ProfileSectionCard>
  )
}
