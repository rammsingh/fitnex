import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  AlertTriangle,
  Sparkles,
  Lock,
  Send,
  Search,
  UserCheck,
  Loader2,
  CheckCircle2,
  FileText,
  Clock,
  Sliders,
} from "lucide-react";

interface AdminTicketRow {
  id: string;
  ticketNumber: string;
  requesterName: string;
  requesterPhone: string;
  requesterRole: string;
  categoryCode: string;
  department: string;
  subject: string;
  priority: string;
  status: string;
  assignedToId: string | null;
  aiSentiment: string | null;
  version: number;
  updatedAt: string;
}

interface AnalyticsResponse {
  summary: {
    totalTickets: number;
    openTickets: number;
    unassignedTickets: number;
    urgentTickets: number;
    escalatedTickets: number;
    reopenedTickets: number;
    avgFirstResponseMinutes: number | null;
    avgResolutionMinutes: number | null;
    avgSatisfaction: number | null;
    satisfactionCount: number;
  };
  byCategory: Record<string, number>;
  byAudience: Record<string, number>;
  agentWorkload: Array<{ agentId: string; fullName: string; assigned: number; open: number }>;
  slaConfigs: Array<{ priority: string; firstResponseMinutes: number | null; resolutionMinutes: number | null }>;
}

export default function AdminSupportDesk() {
  const { toast } = useToast();
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [tickets, setTickets] = useState<AdminTicketRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [aiAssist, setAiAssist] = useState<any>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  const [replyText, setReplyText] = useState("");
  const [internalNoteText, setInternalNoteText] = useState("");
  const [resolutionSummary, setResolutionSummary] = useState("");
  const [escalationReason, setEscalationReason] = useState("");
  const [assignAgentId, setAssignAgentId] = useState("UNASSIGNED");
  const [assignDept, setAssignDept] = useState("OPERATIONS");

  const [slaPriority, setSlaPriority] = useState("HIGH");
  const [slaFirstMins, setSlaFirstMins] = useState("60");
  const [slaResolveMins, setSlaResolveMins] = useState("480");

  const loadAnalytics = async () => {
    const r = await fetch("/api/support/analytics", { credentials: "include" });
    if (r.ok) setAnalytics(await r.json());
  };

  const loadQueue = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: "15" });
      if (statusFilter !== "ALL" && statusFilter !== "UNASSIGNED") qs.set("status", statusFilter);
      if (statusFilter === "UNASSIGNED") qs.set("unassigned", "true");
      if (priorityFilter !== "ALL") qs.set("priority", priorityFilter);
      if (searchQuery.trim()) qs.set("q", searchQuery.trim());
      const r = await fetch(`/api/support/tickets?${qs.toString()}`, { credentials: "include" });
      if (r.ok) {
        const d = await r.json();
        setTickets(d.tickets ?? []);
        setTotalPages(d.pagination?.totalPages ?? 1);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadDetail = async (id: string) => {
    const r = await fetch(`/api/support/tickets/${id}`, { credentials: "include" });
    if (r.ok) {
      const d = await r.json();
      setDetail(d);
      setAssignAgentId(d.ticket.assignedToId ?? "UNASSIGNED");
      setAssignDept(d.ticket.department ?? "OPERATIONS");
      setAiAssist(null);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  useEffect(() => {
    loadQueue();
  }, [page, statusFilter, priorityFilter]);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId);
  }, [selectedId]);

  const handleAssign = async () => {
    if (!detail) return;
    const r = await fetch(`/api/support/tickets/${detail.ticket.id}/assign`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        assignedToId: assignAgentId === "UNASSIGNED" ? null : assignAgentId,
        department: assignDept,
      }),
    });
    if (r.ok) {
      toast({ title: "Assignment updated" });
      await Promise.all([loadDetail(detail.ticket.id), loadQueue(), loadAnalytics()]);
    } else {
      const d = await r.json();
      toast({ title: "Assign failed", description: d.error, variant: "destructive" });
    }
  };

  const handleSendPublicReply = async () => {
    if (!detail || !replyText.trim()) return;
    const r = await fetch(`/api/support/tickets/${detail.ticket.id}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ body: replyText.trim() }),
    });
    if (r.ok) {
      setReplyText("");
      toast({ title: "Reply sent to requester" });
      await Promise.all([loadDetail(detail.ticket.id), loadQueue(), loadAnalytics()]);
    }
  };

  const handleAddInternalNote = async () => {
    if (!detail || !internalNoteText.trim()) return;
    const r = await fetch(`/api/support/tickets/${detail.ticket.id}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ note: internalNoteText.trim() }),
    });
    if (r.ok) {
      setInternalNoteText("");
      toast({ title: "Private internal note saved" });
      await loadDetail(detail.ticket.id);
    }
  };

  const handleUpdateStatus = async (status: string) => {
    if (!detail) return;
    const r = await fetch(`/api/support/tickets/${detail.ticket.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        status,
        resolutionSummary: status === "RESOLVED" ? resolutionSummary.trim() || "Resolved by Support Team" : undefined,
        escalationReason: status === "ESCALATED" ? escalationReason.trim() || "Urgent operational escalation" : undefined,
        expectedVersion: detail.ticket.version,
      }),
    });
    const d = await r.json();
    if (r.ok) {
      toast({ title: `Ticket moved to ${status}` });
      await Promise.all([loadDetail(detail.ticket.id), loadQueue(), loadAnalytics()]);
    } else {
      toast({ title: "Status update failed", description: d.error, variant: "destructive" });
    }
  };

  const handleAiAssist = async () => {
    if (!detail) return;
    setLoadingAi(true);
    try {
      const r = await fetch(`/api/support/tickets/${detail.ticket.id}/ai-assist`, {
        method: "POST",
        credentials: "include",
      });
      if (r.ok) {
        setAiAssist(await r.json());
      } else {
        const d = await r.json();
        toast({ title: "AI Assist blocked", description: d.error, variant: "destructive" });
      }
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSaveSla = async () => {
    const r = await fetch("/api/support/sla-config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        priority: slaPriority,
        firstResponseMinutes: slaFirstMins ? Number(slaFirstMins) : null,
        resolutionMinutes: slaResolveMins ? Number(slaResolveMins) : null,
      }),
    });
    if (r.ok) {
      toast({ title: `SLA target saved for ${slaPriority}` });
      loadAnalytics();
    }
  };

  return (
    <div className="space-y-6">
      {/* Support KPI Analytics Strip */}
      {analytics && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {[
            { label: "Total", value: analytics.summary.totalTickets },
            { label: "Open", value: analytics.summary.openTickets },
            { label: "Unassigned", value: analytics.summary.unassignedTickets },
            { label: "Urgent", value: analytics.summary.urgentTickets },
            { label: "Escalated", value: analytics.summary.escalatedTickets },
            { label: "Reopened", value: analytics.summary.reopenedTickets },
            {
              label: "Avg 1st Resp",
              value: analytics.summary.avgFirstResponseMinutes !== null ? `${analytics.summary.avgFirstResponseMinutes}m` : "—",
            },
            {
              label: "CSAT Avg",
              value: analytics.summary.avgSatisfaction !== null ? `${analytics.summary.avgSatisfaction}/5` : "—",
            },
          ].map((k) => (
            <Card key={k.label} className="bg-white">
              <CardContent className="p-3">
                <div className="text-[11px] text-muted-foreground font-medium">{k.label}</div>
                <div className="text-xl font-bold tabular-nums mt-0.5">{k.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search ticket #, user, phone, payment ref..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadQueue()}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[175px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            <SelectItem value="UNASSIGNED">Unassigned Only</SelectItem>
            <SelectItem value="OPEN">Open</SelectItem>
            <SelectItem value="ASSIGNED">Assigned</SelectItem>
            <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
            <SelectItem value="WAITING_ON_REQUESTER">Waiting on Requester</SelectItem>
            <SelectItem value="ESCALATED">Escalated</SelectItem>
            <SelectItem value="RESOLVED">Resolved</SelectItem>
            <SelectItem value="CLOSED">Closed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Priority" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Priorities</SelectItem>
            <SelectItem value="URGENT">Urgent</SelectItem>
            <SelectItem value="HIGH">High</SelectItem>
            <SelectItem value="NORMAL">Normal</SelectItem>
            <SelectItem value="LOW">Low</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={loadQueue}>Search</Button>
      </div>

      {/* Queue + Investigation Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 space-y-2">
          {loading ? (
            <div className="py-12 flex justify-center"><Loader2 className="w-5 h-5 animate-spin" /></div>
          ) : tickets.length === 0 ? (
            <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">No matching support tickets.</CardContent></Card>
          ) : (
            tickets.map((t) => (
              <Card
                key={t.id}
                onClick={() => setSelectedId(t.id)}
                className={`cursor-pointer transition-all ${selectedId === t.id ? "border-primary ring-1 ring-primary" : "hover:border-gray-400"}`}
              >
                <CardContent className="p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold">{t.ticketNumber}</span>
                    <div className="flex items-center gap-1">
                      <Badge variant="outline" className="text-[10px]">{t.status}</Badge>
                      <Badge variant="secondary" className="text-[10px]">{t.priority}</Badge>
                    </div>
                  </div>
                  <div className="font-semibold text-sm line-clamp-1">{t.subject}</div>
                  <div className="text-xs text-muted-foreground">
                    {t.requesterName} ({t.requesterPhone}) · {t.requesterRole} · {t.categoryCode}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
          <div className="flex items-center justify-between pt-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
            <span className="text-xs text-muted-foreground">Page {page} / {totalPages}</span>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>

        <div className="lg:col-span-7">
          {!detail ? (
            <Card><CardContent className="py-16 text-center text-sm text-muted-foreground">Select a support ticket from the queue to inspect, assign, triage with AI, and resolve.</CardContent></Card>
          ) : (
            <Card>
              <CardHeader className="border-b bg-gray-50/70">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold">{detail.ticket.ticketNumber}</span>
                      <Badge>{detail.ticket.status}</Badge>
                      <Badge variant="outline">{detail.ticket.priority}</Badge>
                      {detail.ticket.aiSentiment && <Badge variant="secondary">AI Sentiment: {detail.ticket.aiSentiment}</Badge>}
                    </div>
                    <CardTitle className="text-lg mt-1.5">{detail.ticket.subject}</CardTitle>
                    <CardDescription>
                      {detail.requester?.fullName} ({detail.requester?.phone}) · Version {detail.ticket.version}
                    </CardDescription>
                  </div>
                  <Button size="sm" variant="outline" onClick={handleAiAssist} disabled={loadingAi}>
                    <Sparkles className="w-3.5 h-3.5 mr-1.5 text-purple-600" />
                    {loadingAi ? "Analyzing..." : "AI Triage & Draft"}
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="pt-4 space-y-5">
                {aiAssist && (
                  <div className="p-3.5 rounded-lg bg-purple-50 border border-purple-200 text-xs space-y-2">
                    <div className="font-bold text-purple-900 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> AI Support Intelligence (Human Oversight Required)
                    </div>
                    <div>
                      Suggested Category: <strong>{aiAssist.suggestedCategory}</strong> · Priority: <strong>{aiAssist.suggestedPriority}</strong> · Urgency: <strong>{Math.round(aiAssist.urgencyScore * 100)}%</strong>
                    </div>
                    {aiAssist.potentialDuplicates?.length > 0 && (
                      <div className="text-amber-800">
                        Possible related category tickets: {aiAssist.potentialDuplicates.map((d: any) => d.ticketNumber).join(", ")}
                      </div>
                    )}
                    <div className="bg-white p-2 rounded border text-gray-800">{aiAssist.draftReply}</div>
                    <Button size="sm" variant="secondary" onClick={() => setReplyText(aiAssist.draftReply)}>
                      Insert Editable Draft Reply
                    </Button>
                  </div>
                )}

                {/* Assignment & Department */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end bg-gray-50 p-3 rounded-lg border">
                  <div>
                    <Label className="text-xs">Assign Staff</Label>
                    <Select value={assignAgentId} onValueChange={setAssignAgentId}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
                        {(analytics?.agentWorkload ?? []).map((a) => (
                          <SelectItem key={a.agentId} value={a.agentId}>
                            {a.fullName} ({a.open} open)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Department</Label>
                    <Select value={assignDept} onValueChange={setAssignDept}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="OPERATIONS">Operations</SelectItem>
                        <SelectItem value="FINANCE">Finance</SelectItem>
                        <SelectItem value="TRUST_SAFETY">Trust & Safety</SelectItem>
                        <SelectItem value="TECH">Technical</SelectItem>
                        <SelectItem value="PARTNER_OPS">Partner Ops</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button size="sm" className="h-8" onClick={handleAssign}>
                    <UserCheck className="w-3.5 h-3.5 mr-1" /> Save Assignment
                  </Button>
                </div>

                {/* Messages */}
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {detail.messages.map((m: any) => (
                    <div key={m.id} className="p-2.5 rounded-lg border text-xs bg-white">
                      <div className="font-semibold text-muted-foreground mb-0.5">
                        {m.senderName} ({m.senderRole}) · {new Date(m.createdAt).toLocaleString("en-IN")}
                      </div>
                      <p className="whitespace-pre-wrap text-sm">{m.body}</p>
                    </div>
                  ))}
                </div>

                {detail.attachments?.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {detail.attachments.map((a: any) => (
                      <a
                        key={a.id}
                        href={`/api/support/attachments/${a.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border bg-gray-50 text-blue-700"
                      >
                        <FileText className="w-3 h-3" /> {a.originalFilename}
                      </a>
                    ))}
                  </div>
                )}

                {/* Public Reply */}
                <div className="space-y-2">
                  <Label className="text-xs">Public Reply to {detail.ticket.requesterRole}</Label>
                  <Textarea rows={2} placeholder="Write reply..." value={replyText} onChange={(e) => setReplyText(e.target.value)} />
                  <Button size="sm" onClick={handleSendPublicReply} disabled={!replyText.trim()}>
                    <Send className="w-3.5 h-3.5 mr-1.5" /> Send Reply
                  </Button>
                </div>

                {/* Internal Private Staff Notes */}
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 space-y-2">
                  <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" /> Internal Staff Notes (Never visible to Customer/Partner)
                  </div>
                  {(detail.internalNotes ?? []).map((n: any) => (
                    <div key={n.id} className="text-xs bg-white/80 p-2 rounded border border-amber-200">
                      <strong>{n.authorName}:</strong> {n.note}
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <Input
                      className="h-8 text-xs bg-white"
                      placeholder="Add internal investigation note..."
                      value={internalNoteText}
                      onChange={(e) => setInternalNoteText(e.target.value)}
                    />
                    <Button size="sm" variant="outline" className="h-8 text-xs" onClick={handleAddInternalNote}>
                      Add Note
                    </Button>
                  </div>
                </div>

                {/* Workflow Actions */}
                <div className="border-t pt-3 space-y-2">
                  <Label className="text-xs">Resolution Summary / Escalation Reason</Label>
                  <Input
                    className="h-8 text-xs"
                    placeholder="Summary or escalation note..."
                    value={resolutionSummary}
                    onChange={(e) => {
                      setResolutionSummary(e.target.value);
                      setEscalationReason(e.target.value);
                    }}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => handleUpdateStatus("IN_PROGRESS")}>In Progress</Button>
                    <Button size="sm" variant="outline" onClick={() => handleUpdateStatus("WAITING_ON_REQUESTER")}>Waiting on User</Button>
                    <Button size="sm" variant="destructive" onClick={() => handleUpdateStatus("ESCALATED")}>
                      <AlertTriangle className="w-3.5 h-3.5 mr-1" /> Escalate
                    </Button>
                    <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handleUpdateStatus("RESOLVED")}>
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Mark Resolved
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => handleUpdateStatus("CLOSED")}>Close</Button>
                  </div>
                </div>

                {/* Audit History */}
                <div className="border-t pt-3 text-xs text-muted-foreground space-y-1">
                  <div className="font-semibold">Audit Trail</div>
                  {(detail.auditLogs ?? []).slice(0, 6).map((a: any) => (
                    <div key={a.id} className="flex items-center gap-1.5">
                      <Clock className="w-3 h-3" /> {new Date(a.createdAt).toLocaleString("en-IN")} · {a.action}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Configurable SLA Targets */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-1.5">
            <Sliders className="w-4 h-4" /> Configurable Support SLA Targets (Admin Managed)
          </CardTitle>
          <CardDescription className="text-xs">
            Response and resolution targets are admin-defined goals and never invented automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div>
            <Label className="text-xs">Priority</Label>
            <Select value={slaPriority} onValueChange={setSlaPriority}>
              <SelectTrigger className="w-28 h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="URGENT">URGENT</SelectItem>
                <SelectItem value="HIGH">HIGH</SelectItem>
                <SelectItem value="NORMAL">NORMAL</SelectItem>
                <SelectItem value="LOW">LOW</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">1st Response (min)</Label>
            <Input className="w-28 h-8 text-xs" type="number" value={slaFirstMins} onChange={(e) => setSlaFirstMins(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Resolution (min)</Label>
            <Input className="w-28 h-8 text-xs" type="number" value={slaResolveMins} onChange={(e) => setSlaResolveMins(e.target.value)} />
          </div>
          <Button size="sm" className="h-8" onClick={handleSaveSla}>Save Target</Button>
          {analytics?.slaConfigs && analytics.slaConfigs.length > 0 && (
            <div className="flex flex-wrap gap-1.5 ml-auto">
              {analytics.slaConfigs.map((s) => (
                <Badge key={s.priority} variant="outline" className="text-[11px]">
                  {s.priority}: {s.firstResponseMinutes ?? "—"}m / {s.resolutionMinutes ?? "—"}m
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
