import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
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
  LifeBuoy,
  Plus,
  Send,
  Paperclip,
  Star,
  CheckCircle2,
  RotateCcw,
  Clock,
  AlertTriangle,
  FileText,
  ArrowLeft,
  Loader2,
  ShieldAlert,
} from "lucide-react";

interface SupportCategory {
  code: string;
  audience: "CUSTOMER" | "PARTNER";
  label: string;
  department: string;
  defaultPriority: string;
}

interface TicketListItem {
  id: string;
  ticketNumber: string;
  requesterRole: string;
  categoryCode: string;
  department: string;
  subject: string;
  priority: string;
  status: string;
  reopenCount: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

interface TicketDetailResponse {
  ticket: TicketListItem & {
    description: string;
    paymentReference?: string | null;
    resolutionSummary?: string | null;
    bookingId?: string | null;
    facilityId?: string | null;
    ledgerEntryId?: string | null;
    payoutId?: string | null;
  };
  messages: Array<{
    id: string;
    senderName: string;
    senderRole: string;
    body: string;
    createdAt: string;
  }>;
  attachments: Array<{
    id: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    createdAt: string;
  }>;
  statusHistory: Array<{
    id: string;
    actorRole: string;
    fromStatus: string | null;
    toStatus: string;
    reason: string | null;
    createdAt: string;
  }>;
  satisfaction: { rating: number; comment: string | null } | null;
}

const STATUS_BADGE: Record<string, string> = {
  OPEN: "bg-blue-100 text-blue-800 border-blue-200",
  ASSIGNED: "bg-indigo-100 text-indigo-800 border-indigo-200",
  IN_PROGRESS: "bg-amber-100 text-amber-800 border-amber-200",
  WAITING_ON_REQUESTER: "bg-orange-100 text-orange-800 border-orange-200",
  ESCALATED: "bg-red-100 text-red-800 border-red-200",
  RESOLVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  CLOSED: "bg-gray-200 text-gray-700 border-gray-300",
};

const PRIORITY_BADGE: Record<string, string> = {
  LOW: "bg-gray-100 text-gray-700",
  NORMAL: "bg-sky-100 text-sky-800",
  HIGH: "bg-orange-100 text-orange-800",
  URGENT: "bg-red-100 text-red-800 font-bold",
};

export default function SupportPage() {
  const { data: meData } = useGetMe();
  const userRole = (meData as { user?: { role?: string; isSuperAdmin?: boolean } } | undefined)?.user?.role ?? "USER";
  const isPartnerCapable = userRole === "PARTNER" || userRole === "ADMIN";

  const [location] = useLocation();
  const { toast } = useToast();

  const initialAudience =
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("audience") === "PARTNER" && isPartnerCapable
      ? "PARTNER"
      : "CUSTOMER";

  const [audience, setAudience] = useState<"CUSTOMER" | "PARTNER">(initialAudience);
  const [categories, setCategories] = useState<SupportCategory[]>([]);
  const [contextLinks, setContextLinks] = useState<{
    bookings: Array<{ id: string; facilityName: string; status: string; creditsCharged: number }>;
    ledgerEntries: Array<{ id: string; type: string; amount: number; description: string }>;
    facilities: Array<{ id: string; name: string; city: string }>;
    payouts: Array<{ id: string; amountCredits: number; status: string }>;
  }>({ bookings: [], ledgerEntries: [], facilities: [], payouts: [] });

  const [tickets, setTickets] = useState<TicketListItem[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [detail, setDetail] = useState<TicketDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [categoryCode, setCategoryCode] = useState("");
  const [priority, setPriority] = useState("NORMAL");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [linkedBookingId, setLinkedBookingId] = useState("");
  const [linkedFacilityId, setLinkedFacilityId] = useState("");
  const [linkedLedgerId, setLinkedLedgerId] = useState("");
  const [linkedPayoutId, setLinkedPayoutId] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [replyBody, setReplyBody] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [ratingVal, setRatingVal] = useState(5);
  const [ratingComment, setRatingComment] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const bId = sp.get("bookingId");
      if (bId) {
        setLinkedBookingId(bId);
        setShowCreateForm(true);
      }
      if (sp.get("audience") === "PARTNER" && isPartnerCapable) {
        setAudience("PARTNER");
      }
    }
  }, [location, isPartnerCapable]);

  const loadCategoriesAndContext = async (aud: "CUSTOMER" | "PARTNER") => {
    const [catRes, ctxRes] = await Promise.all([
      fetch(`/api/support/categories?audience=${aud}`, { credentials: "include" }),
      fetch(`/api/support/context-links`, { credentials: "include" }),
    ]);
    if (catRes.ok) {
      const cats = (await catRes.json()) as SupportCategory[];
      setCategories(cats);
      if (cats.length > 0) setCategoryCode(cats[0].code);
    }
    if (ctxRes.ok) {
      setContextLinks(await ctxRes.json());
    }
  };

  const loadTickets = async () => {
    setLoadingTickets(true);
    try {
      const r = await fetch(`/api/support/tickets?audience=${audience}&limit=25`, {
        credentials: "include",
      });
      if (r.ok) {
        const d = await r.json();
        setTickets(d.tickets ?? []);
      }
    } finally {
      setLoadingTickets(false);
    }
  };

  const loadTicketDetail = async (id: string) => {
    setLoadingDetail(true);
    try {
      const r = await fetch(`/api/support/tickets/${id}`, { credentials: "include" });
      if (r.ok) {
        setDetail(await r.json());
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    loadCategoriesAndContext(audience);
    loadTickets();
    setSelectedTicketId(null);
    setDetail(null);
  }, [audience]);

  useEffect(() => {
    if (selectedTicketId) loadTicketDetail(selectedTicketId);
  }, [selectedTicketId]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryCode || subject.trim().length < 4 || description.trim().length < 8) {
      toast({ title: "Incomplete Ticket", description: "Please enter a clear subject (4+ chars) and issue description (8+ chars).", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const r = await fetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          audience,
          categoryCode,
          priority,
          subject: subject.trim(),
          description: description.trim(),
          bookingId: linkedBookingId || undefined,
          facilityId: linkedFacilityId || undefined,
          ledgerEntryId: linkedLedgerId || undefined,
          payoutId: linkedPayoutId || undefined,
          paymentReference: paymentReference.trim() || undefined,
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        toast({ title: "Failed to raise ticket", description: data.error ?? "Validation error", variant: "destructive" });
        return;
      }
      toast({ title: `Ticket ${data.ticketNumber} Created`, description: "Our support team has been notified." });
      setSubject("");
      setDescription("");
      setPaymentReference("");
      setShowCreateForm(false);
      await loadTickets();
      setSelectedTicketId(data.id);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicketId || !replyBody.trim()) return;
    setSendingReply(true);
    try {
      const r = await fetch(`/api/support/tickets/${selectedTicketId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ body: replyBody.trim() }),
      });
      if (r.ok) {
        setReplyBody("");
        await loadTicketDetail(selectedTicketId);
        await loadTickets();
      } else {
        const d = await r.json();
        toast({ title: "Reply failed", description: d.error, variant: "destructive" });
      }
    } finally {
      setSendingReply(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!selectedTicketId) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "File too large", description: "Max attachment size is 5 MB.", variant: "destructive" });
      return;
    }
    setUploadingFile(true);
    try {
      const res = await fetch(`/api/support/tickets/${selectedTicketId}/attachments`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": file.type,
          "X-File-Name": encodeURIComponent(file.name),
        },
        body: file,
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Upload failed", description: data.error, variant: "destructive" });
        return;
      }
      toast({ title: "Attachment uploaded", description: file.name });
      await loadTicketDetail(selectedTicketId);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleStatusChange = async (nextStatus: "CLOSED" | "IN_PROGRESS", reason: string) => {
    if (!detail) return;
    const r = await fetch(`/api/support/tickets/${detail.ticket.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        status: nextStatus,
        reason,
        expectedVersion: detail.ticket.version,
      }),
    });
    if (r.ok) {
      toast({ title: nextStatus === "CLOSED" ? "Ticket Confirmed & Closed" : "Ticket Reopened" });
      await loadTicketDetail(detail.ticket.id);
      await loadTickets();
    } else {
      const d = await r.json();
      toast({ title: "Action failed", description: d.error, variant: "destructive" });
    }
  };

  const handleRateTicket = async () => {
    if (!detail) return;
    const r = await fetch(`/api/support/tickets/${detail.ticket.id}/satisfaction`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ rating: ratingVal, comment: ratingComment.trim() || undefined }),
    });
    if (r.ok) {
      toast({ title: "Thank you for your feedback!" });
      await loadTicketDetail(detail.ticket.id);
    } else {
      const d = await r.json();
      toast({ title: "Rating failed", description: d.error, variant: "destructive" });
    }
  };

  return (
    <div className="container max-w-5xl mx-auto px-4 py-6 pb-24 md:pb-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <LifeBuoy className="w-6 h-6 text-primary" />
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">FitNex Support Centre</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {audience === "PARTNER"
              ? "Dedicated partner helpdesk for KYC, slots, QR check-in, settlements & payouts."
              : "24/7 ticket tracking for bookings, Bharat Wallet refunds, QR passes & safety."}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {isPartnerCapable && (
            <div className="inline-flex rounded-lg border bg-white p-1">
              <button
                onClick={() => setAudience("CUSTOMER")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  audience === "CUSTOMER" ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Customer Help
              </button>
              <button
                onClick={() => setAudience("PARTNER")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  audience === "PARTNER" ? "bg-orange-500 text-white" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Partner Support
              </button>
            </div>
          )}

          <Button onClick={() => setShowCreateForm((v) => !v)}>
            <Plus className="w-4 h-4 mr-1.5" />
            {showCreateForm ? "Close Form" : "Raise New Ticket"}
          </Button>
        </div>
      </div>

      {/* Create Ticket Form */}
      {showCreateForm && (
        <Card className="border-primary/30 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">
              {audience === "PARTNER" ? "Raise Partner Support Ticket" : "Raise Customer Support Ticket"}
            </CardTitle>
            <CardDescription>
              Never share passwords, OTPs, or full card numbers. Link your booking or transaction for faster investigation.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateTicket} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Issue Category *</Label>
                  <Select value={categoryCode} onValueChange={setCategoryCode}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.code} value={c.code}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Priority *</Label>
                  <Select value={priority} onValueChange={setPriority}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="LOW">Low — General query</SelectItem>
                      <SelectItem value="NORMAL">Normal — Standard issue</SelectItem>
                      <SelectItem value="HIGH">High — Affecting session / settlement</SelectItem>
                      <SelectItem value="URGENT">Urgent — Safety, payment stuck, locked check-in</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {audience === "CUSTOMER" ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>Link Booking (Optional)</Label>
                    <Select value={linkedBookingId || "NONE"} onValueChange={(v) => setLinkedBookingId(v === "NONE" ? "" : v)}>
                      <SelectTrigger><SelectValue placeholder="Select booking" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">None</SelectItem>
                        {contextLinks.bookings.map((b) => (
                          <SelectItem key={b.id} value={b.id}>
                            {b.facilityName} · {b.creditsCharged} Cr ({b.status})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Link Wallet Transaction (Optional)</Label>
                    <Select value={linkedLedgerId || "NONE"} onValueChange={(v) => setLinkedLedgerId(v === "NONE" ? "" : v)}>
                      <SelectTrigger><SelectValue placeholder="Select transaction" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">None</SelectItem>
                        {contextLinks.ledgerEntries.map((l) => (
                          <SelectItem key={l.id} value={l.id}>
                            {l.type} ({l.amount > 0 ? `+${l.amount}` : l.amount} Cr)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Payment / UTR Ref (Optional)</Label>
                    <Input
                      placeholder="e.g. pay_Px92... or UTR"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>Related Facility (Optional)</Label>
                    <Select value={linkedFacilityId || "NONE"} onValueChange={(v) => setLinkedFacilityId(v === "NONE" ? "" : v)}>
                      <SelectTrigger><SelectValue placeholder="Select facility" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">None</SelectItem>
                        {contextLinks.facilities.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.name} ({f.city})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Related Payout (Optional)</Label>
                    <Select value={linkedPayoutId || "NONE"} onValueChange={(v) => setLinkedPayoutId(v === "NONE" ? "" : v)}>
                      <SelectTrigger><SelectValue placeholder="Select payout" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">None</SelectItem>
                        {contextLinks.payouts.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            ₹{p.amountCredits * 10} ({p.status})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Reference ID (Optional)</Label>
                    <Input
                      placeholder="Booking / UTR reference"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Subject *</Label>
                <Input
                  required
                  minLength={4}
                  maxLength={160}
                  placeholder="Brief summary of the issue"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Explain the issue *</Label>
                <Textarea
                  required
                  minLength={8}
                  rows={4}
                  placeholder="Describe what happened, date/time, and what outcome you expect..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowCreateForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                  Submit Ticket
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Main Split: Ticket List or Detail */}
      {selectedTicketId && detail ? (
        <div className="space-y-4">
          <Button variant="ghost" size="sm" onClick={() => setSelectedTicketId(null)}>
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to My Tickets
          </Button>

          <Card>
            <CardHeader className="border-b bg-muted/20">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-gray-900 text-white">
                      {detail.ticket.ticketNumber}
                    </span>
                    <Badge variant="outline" className={STATUS_BADGE[detail.ticket.status] ?? ""}>
                      {detail.ticket.status.replace(/_/g, " ")}
                    </Badge>
                    <Badge variant="secondary" className={PRIORITY_BADGE[detail.ticket.priority] ?? ""}>
                      {detail.ticket.priority}
                    </Badge>
                    <Badge variant="outline">{detail.ticket.department}</Badge>
                  </div>
                  <CardTitle className="mt-2 text-xl">{detail.ticket.subject}</CardTitle>
                  <CardDescription className="mt-1">
                    Created {new Date(detail.ticket.createdAt).toLocaleString("en-IN")}
                    {detail.ticket.paymentReference ? ` · Ref: ${detail.ticket.paymentReference}` : ""}
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {detail.ticket.status === "RESOLVED" && (
                    <>
                      <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handleStatusChange("CLOSED", "Requester confirmed resolution")}>
                        <CheckCircle2 className="w-4 h-4 mr-1.5" /> Confirm Resolution
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleStatusChange("IN_PROGRESS", "Requester reopened resolved ticket")}>
                        <RotateCcw className="w-4 h-4 mr-1.5" /> Reopen
                      </Button>
                    </>
                  )}
                  {detail.ticket.status === "CLOSED" && (
                    <Button size="sm" variant="outline" onClick={() => handleStatusChange("IN_PROGRESS", "Requester reopened closed ticket")}>
                      <RotateCcw className="w-4 h-4 mr-1.5" /> Reopen Ticket
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-5 space-y-6">
              {detail.ticket.resolutionSummary && (
                <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
                  <div className="font-semibold flex items-center gap-1.5 mb-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Resolution Summary
                  </div>
                  <p>{detail.ticket.resolutionSummary}</p>
                </div>
              )}

              {/* Conversation Thread */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Conversation History
                </h3>
                {detail.messages.map((m) => {
                  const isStaff = m.senderRole === "SUPPORT_AGENT";
                  return (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-xl border text-sm ${
                        isStaff ? "bg-orange-50/70 border-orange-200 ml-4" : "bg-white border-gray-200 mr-4"
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                        <span className="font-semibold text-foreground">
                          {m.senderName} · {isStaff ? "FitNex Support" : m.senderRole}
                        </span>
                        <span>{new Date(m.createdAt).toLocaleString("en-IN")}</span>
                      </div>
                      <p className="whitespace-pre-wrap">{m.body}</p>
                    </div>
                  );
                })}
              </div>

              {/* Attachments */}
              <div className="space-y-2 border-t pt-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold">Screenshots & Receipts ({detail.attachments.length})</h4>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-md border bg-white hover:bg-gray-50 cursor-pointer">
                    <Paperclip className="w-3.5 h-3.5" />
                    {uploadingFile ? "Uploading..." : "Attach PNG / JPG / PDF"}
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.pdf"
                      className="hidden"
                      disabled={uploadingFile}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileUpload(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
                {detail.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {detail.attachments.map((a) => (
                      <a
                        key={a.id}
                        href={`/api/support/attachments/${a.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border bg-gray-50 hover:bg-gray-100 text-blue-700"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {a.originalFilename} ({Math.max(1, Math.round(a.sizeBytes / 1024))} KB)
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {/* Reply Input */}
              {detail.ticket.status !== "CLOSED" && (
                <form onSubmit={handleSendReply} className="space-y-2 border-t pt-4">
                  <Label>Add Reply</Label>
                  <Textarea
                    rows={3}
                    placeholder="Write your reply to FitNex Support..."
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                  />
                  <div className="flex justify-end">
                    <Button type="submit" disabled={sendingReply || !replyBody.trim()}>
                      <Send className="w-4 h-4 mr-1.5" /> Send Reply
                    </Button>
                  </div>
                </form>
              )}

              {/* Satisfaction Rating (RESOLVED or CLOSED) */}
              {(detail.ticket.status === "RESOLVED" || detail.ticket.status === "CLOSED") && (
                <div className="border-t pt-4">
                  {detail.satisfaction ? (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm flex items-center gap-2">
                      <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                      <span>
                        You rated this support experience <strong>{detail.satisfaction.rating}/5</strong>
                        {detail.satisfaction.comment ? ` — "${detail.satisfaction.comment}"` : ""}
                      </span>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl border bg-muted/20 space-y-3">
                      <div className="font-semibold text-sm">Rate Support Experience</div>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setRatingVal(n)}
                            className={`p-1.5 rounded-md border ${
                              ratingVal >= n ? "bg-amber-100 border-amber-400 text-amber-700" : "bg-white text-gray-400"
                            }`}
                          >
                            <Star className={`w-4 h-4 ${ratingVal >= n ? "fill-amber-500" : ""}`} />
                          </button>
                        ))}
                        <span className="text-xs text-muted-foreground ml-2">{ratingVal} / 5</span>
                      </div>
                      <Input
                        placeholder="Optional feedback on how we handled your request..."
                        value={ratingComment}
                        onChange={(e) => setRatingComment(e.target.value)}
                      />
                      <Button size="sm" onClick={handleRateTicket}>
                        Submit Feedback
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Timeline History */}
              <div className="border-t pt-4 space-y-2">
                <h4 className="text-xs font-semibold uppercase text-muted-foreground">Status Timeline</h4>
                <div className="space-y-1.5">
                  {detail.statusHistory.map((h) => (
                    <div key={h.id} className="text-xs text-muted-foreground flex items-center gap-2">
                      <Clock className="w-3 h-3" />
                      <span>
                        {new Date(h.createdAt).toLocaleString("en-IN")} — <strong>{h.toStatus}</strong>
                        {h.reason ? ` (${h.reason})` : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : loadingDetail ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-3">
          {loadingTickets ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : tickets.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center space-y-3">
                <ShieldAlert className="w-10 h-10 text-muted-foreground mx-auto opacity-60" />
                <div className="font-semibold text-lg">No support tickets yet</div>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  Need help with a booking, credit refund, rotating QR code, payout, or safety concern? Raise a ticket above.
                </p>
                <Button onClick={() => setShowCreateForm(true)}>
                  <Plus className="w-4 h-4 mr-1.5" /> Raise Your First Ticket
                </Button>
              </CardContent>
            </Card>
          ) : (
            tickets.map((t) => (
              <Card
                key={t.id}
                onClick={() => setSelectedTicketId(t.id)}
                className="cursor-pointer hover:border-primary/50 transition-colors"
              >
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-gray-800">{t.ticketNumber}</span>
                      <Badge variant="outline" className={STATUS_BADGE[t.status] ?? ""}>
                        {t.status.replace(/_/g, " ")}
                      </Badge>
                      <Badge variant="secondary" className={PRIORITY_BADGE[t.priority] ?? ""}>
                        {t.priority}
                      </Badge>
                      {t.priority === "URGENT" && <AlertTriangle className="w-3.5 h-3.5 text-red-500" />}
                    </div>
                    <div className="font-semibold">{t.subject}</div>
                    <div className="text-xs text-muted-foreground">
                      Category: {t.categoryCode} · Dept: {t.department} · Updated{" "}
                      {new Date(t.updatedAt).toLocaleString("en-IN")}
                    </div>
                  </div>
                  <Button variant="outline" size="sm">
                    View Thread
                  </Button>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
