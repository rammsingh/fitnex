import { useState } from "react";
import {
  Copy, Check, Plus, Tag, Megaphone, Percent, Users, BarChart2,
  Mail, Building2, MapPin, Search, UserPlus, CheckCircle2, Clock, Loader2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { useGetLeads, useCreateLead, useInviteLead } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetLeadsQueryKey } from "@workspace/api-client-react";

/* ── Promo Code types ──────────────────────────────────────────────── */
interface PromoCode {
  code: string;
  discount: number;
  type: "PERCENT" | "FLAT";
  maxUses: number;
  used: number;
  expiresIn: string;
  status: "ACTIVE" | "PAUSED" | "EXPIRED";
}

const SEED_CODES: PromoCode[] = [
  { code: "FITBHARAT50", discount: 50, type: "FLAT",    maxUses: 500,  used: 134, expiresIn: "30 days", status: "ACTIVE"  },
  { code: "WELCOME20",   discount: 20, type: "PERCENT", maxUses: 1000, used: 312, expiresIn: "60 days", status: "ACTIVE"  },
  { code: "YOGA10",      discount: 10, type: "FLAT",    maxUses: 200,  used: 200, expiresIn: "—",       status: "EXPIRED" },
  { code: "SUMMER25",    discount: 25, type: "PERCENT", maxUses: 300,  used: 88,  expiresIn: "15 days", status: "PAUSED"  },
];

const STATUS_BADGE: Record<string, string> = {
  ACTIVE:  "bg-green-100 text-green-800 border-green-300",
  PAUSED:  "bg-yellow-100 text-yellow-800 border-yellow-300",
  EXPIRED: "bg-gray-200 text-gray-600 border-gray-300",
};

const LEAD_STATUS_CONFIG: Record<string, { label: string; cls: string; icon: React.ElementType }> = {
  DISCOVERED: { label: "Discovered",  cls: "bg-blue-100 text-blue-800",   icon: Search },
  INVITED:    { label: "Invited",      cls: "bg-yellow-100 text-yellow-800", icon: Mail },
  REGISTERED: { label: "Registered",  cls: "bg-green-100 text-green-800", icon: CheckCircle2 },
};

const FACILITY_TYPE_LABELS: Record<string, string> = {
  GYM:  "Gym",
  YOGA: "Yoga Studio",
  CLUB: "Club",
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="p-1.5 rounded hover:bg-yellow-200 transition-colors"
    >
      {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
    </button>
  );
}

function generateCode(prefix: string, discount: number, type: string) {
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const tag = type === "PERCENT" ? `${discount}PCT` : `${discount}CR`;
  return `${prefix.toUpperCase()}${tag}${suffix}`;
}

/* ── Add Lead Dialog ───────────────────────────────────────────────── */
function AddLeadDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const createLead = useCreateLead();
  const [form, setForm] = useState({
    name: "", type: "GYM" as "GYM" | "YOGA" | "CLUB",
    address: "", city: "", pincode: "",
    contactName: "", contactEmail: "", contactPhone: "",
  });
  const [done, setDone] = useState(false);

  const handleSubmit = () => {
    createLead.mutate(
      { data: { name: form.name, type: form.type, address: form.address, city: form.city, pincode: form.pincode, contactName: form.contactName || undefined, contactEmail: form.contactEmail || undefined, contactPhone: form.contactPhone || undefined } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetLeadsQueryKey() });
          setDone(true);
          setTimeout(() => { setDone(false); onClose(); setForm({ name: "", type: "GYM", address: "", city: "", pincode: "", contactName: "", contactEmail: "", contactPhone: "" }); }, 1200);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Add New Lead</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1">
              <Label>Facility Name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Gold's Gym Koramangala" />
            </div>
            <div className="space-y-1">
              <Label>Type *</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as "GYM" | "YOGA" | "CLUB" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="GYM">Gym</SelectItem>
                  <SelectItem value="YOGA">Yoga Studio</SelectItem>
                  <SelectItem value="CLUB">Club</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Pin Code *</Label>
              <Input value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} placeholder="560001" maxLength={6} />
            </div>
            <div className="space-y-1">
              <Label>City *</Label>
              <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Bengaluru" />
            </div>
            <div className="space-y-1">
              <Label>Contact Name</Label>
              <Input value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} placeholder="Owner / Manager" />
            </div>
            <div className="col-span-2 space-y-1">
              <Label>Address *</Label>
              <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Full street address" />
            </div>
            <div className="space-y-1">
              <Label>Contact Email</Label>
              <Input type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} placeholder="owner@gym.com" />
            </div>
            <div className="space-y-1">
              <Label>Contact Phone</Label>
              <Input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} placeholder="9876543210" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            disabled={!form.name || !form.address || !form.city || !form.pincode || createLead.isPending}
            className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950"
          >
            {done ? <><Check className="w-4 h-4 mr-1" /> Added!</> : createLead.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Plus className="w-4 h-4 mr-1" /> Add Lead</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Lead Discovery Tab ─────────────────────────────────────────────── */
function LeadDiscovery() {
  const [pincode, setPincode]   = useState("");
  const [typeFilter, setTypeFilter]   = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [addOpen, setAddOpen]   = useState(false);
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const [invitedIds, setInvitedIds] = useState<Set<string>>(new Set());
  const qc = useQueryClient();

  const inviteLead = useInviteLead();

  const { data: leads = [], isLoading } = useGetLeads(
    {
      pincode: pincode || undefined,
      type: typeFilter !== "ALL" ? typeFilter as "GYM" | "YOGA" | "CLUB" : undefined,
      status: statusFilter !== "ALL" ? statusFilter as "DISCOVERED" | "INVITED" | "REGISTERED" : undefined,
    },
    { query: { refetchOnWindowFocus: false } }
  );

  const handleInvite = (id: string) => {
    setInvitingId(id);
    inviteLead.mutate(
      { id },
      {
        onSuccess: () => {
          setInvitedIds((s) => new Set([...s, id]));
          qc.invalidateQueries({ queryKey: getGetLeadsQueryKey() });
        },
        onSettled: () => setInvitingId(null),
      }
    );
  };

  const statusCounts = {
    total:      leads.length,
    discovered: leads.filter((l) => l.status === "DISCOVERED").length,
    invited:    leads.filter((l) => l.status === "INVITED").length,
    registered: leads.filter((l) => l.status === "REGISTERED").length,
  };

  return (
    <div className="space-y-6">
      <AddLeadDialog open={addOpen} onClose={() => setAddOpen(false)} />

      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Total Leads",  value: statusCounts.total,      cls: "border-yellow-300 bg-yellow-50", icon: Building2 },
          { label: "Discovered",   value: statusCounts.discovered,  cls: "border-blue-200 bg-blue-50",    icon: Search },
          { label: "Invited",      value: statusCounts.invited,     cls: "border-orange-200 bg-orange-50",icon: Mail },
          { label: "Registered",   value: statusCounts.registered,  cls: "border-green-200 bg-green-50",  icon: CheckCircle2 },
        ].map(({ label, value, cls, icon: Icon }) => (
          <Card key={label} className={`border-2 ${cls}`}>
            <CardHeader className="flex flex-row items-center justify-between pb-1 pt-3 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground">{label}</CardTitle>
              <Icon className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="text-2xl font-bold">{value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Search filters */}
      <div className="flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[140px] space-y-1">
          <Label className="text-xs">Pin Code</Label>
          <div className="relative">
            <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="e.g. 560001"
              className="pl-7 h-9 text-sm"
            />
          </div>
        </div>
        <div className="min-w-[130px] space-y-1">
          <Label className="text-xs">Facility Type</Label>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Types</SelectItem>
              <SelectItem value="GYM">Gym</SelectItem>
              <SelectItem value="YOGA">Yoga Studio</SelectItem>
              <SelectItem value="CLUB">Club</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-[140px] space-y-1">
          <Label className="text-xs">Status</Label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="DISCOVERED">Discovered</SelectItem>
              <SelectItem value="INVITED">Invited</SelectItem>
              <SelectItem value="REGISTERED">Registered</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button
          onClick={() => setAddOpen(true)}
          className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950 h-9"
        >
          <UserPlus className="w-4 h-4 mr-1.5" />
          Add Lead
        </Button>
      </div>

      {/* Leads list */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin mr-2" />
          Loading leads…
        </div>
      ) : leads.length === 0 ? (
        <Card className="border border-dashed border-yellow-400 bg-yellow-50/50">
          <CardContent className="py-12 text-center text-muted-foreground">
            <Building2 className="w-10 h-10 mx-auto mb-3 text-yellow-400" />
            <p className="font-medium">No leads found</p>
            <p className="text-sm mt-1">Add a facility lead or adjust your filters.</p>
            <Button onClick={() => setAddOpen(true)} className="mt-4 bg-yellow-500 hover:bg-yellow-600 text-yellow-950" size="sm">
              <Plus className="w-4 h-4 mr-1" /> Add First Lead
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {leads.map((lead) => {
            const cfg = LEAD_STATUS_CONFIG[lead.status];
            const StatusIcon = cfg.icon;
            const alreadyInvited = invitedIds.has(lead.id) || lead.status === "INVITED" || lead.status === "REGISTERED";
            return (
              <Card key={lead.id} className="border border-yellow-200 hover:border-yellow-400 transition-colors">
                <CardContent className="py-3 px-4">
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm truncate">{lead.name}</span>
                        <span className="text-xs px-1.5 py-0.5 rounded bg-yellow-100 text-yellow-800 font-medium">
                          {FACILITY_TYPE_LABELS[lead.type] ?? lead.type}
                        </span>
                        <span className={`text-xs px-1.5 py-0.5 rounded flex items-center gap-1 font-medium ${cfg.cls}`}>
                          <StatusIcon className="w-3 h-3" />
                          {cfg.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 mt-0.5 text-xs text-muted-foreground">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{lead.address}, {lead.city}</span>
                        <span className="shrink-0 font-mono">· {lead.pincode}</span>
                      </div>
                      {lead.contactEmail && (
                        <div className="flex items-center gap-1 mt-0.5 text-xs text-muted-foreground">
                          <Mail className="w-3 h-3 shrink-0" />
                          <span>{lead.contactEmail}</span>
                        </div>
                      )}
                    </div>

                    {lead.status === "REGISTERED" ? (
                      <Badge className="bg-green-100 text-green-800 border-green-300 shrink-0" variant="outline">
                        <CheckCircle2 className="w-3 h-3 mr-1" /> Registered
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant={alreadyInvited ? "outline" : "default"}
                        disabled={alreadyInvited || invitingId === lead.id || !lead.contactEmail}
                        onClick={() => handleInvite(lead.id)}
                        className={alreadyInvited ? "text-muted-foreground" : "bg-yellow-500 hover:bg-yellow-600 text-yellow-950"}
                        title={!lead.contactEmail ? "Add contact email to send invite" : ""}
                      >
                        {invitingId === lead.id
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : alreadyInvited
                            ? <><Check className="w-3.5 h-3.5 mr-1" />Invited</>
                            : <><Mail className="w-3.5 h-3.5 mr-1" />Send Invite</>
                        }
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Promo Codes Tab ────────────────────────────────────────────────── */
function PromoCodes() {
  const [codes, setCodes] = useState<PromoCode[]>(SEED_CODES);
  const [prefix, setPrefix] = useState("FITBHARAT");
  const [discount, setDiscount] = useState("50");
  const [discountType, setDiscountType] = useState<"FLAT" | "PERCENT">("FLAT");
  const [maxUses, setMaxUses] = useState("100");
  const [generating, setGenerating] = useState(false);
  const [lastGenerated, setLastGenerated] = useState("");

  const handleGenerate = () => {
    setGenerating(true);
    setTimeout(() => {
      const code = generateCode(prefix, Number(discount), discountType);
      setCodes((c) => [{
        code, discount: Number(discount), type: discountType,
        maxUses: Number(maxUses), used: 0, expiresIn: "30 days", status: "ACTIVE",
      }, ...c]);
      setLastGenerated(code);
      setGenerating(false);
    }, 600);
  };

  const totalActiveUses = codes.filter((c) => c.status === "ACTIVE").reduce((a, c) => a + c.used, 0);
  const activeCodes     = codes.filter((c) => c.status === "ACTIVE").length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { icon: Tag,       label: "Active Codes",      value: activeCodes },
          { icon: Users,     label: "Total Redemptions", value: totalActiveUses },
          { icon: Percent,   label: "Avg Discount",      value: "32 Cr" },
          { icon: BarChart2, label: "Promo GMV",         value: `₹${(totalActiveUses * 38).toLocaleString("en-IN")}` },
        ].map(({ icon: Icon, label, value }) => (
          <Card key={label} className="border-2 border-yellow-300 bg-yellow-50">
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-xs font-medium text-muted-foreground">{label}</CardTitle>
              <Icon className="w-4 h-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-yellow-600" />
          Code Generator
        </h2>
        <Card className="border-2 border-yellow-400">
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Prefix</label>
                <Input value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="FITBHARAT" className="uppercase" maxLength={12} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Type</label>
                <Select value={discountType} onValueChange={(v) => setDiscountType(v as "FLAT" | "PERCENT")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FLAT">Flat (Credits)</SelectItem>
                    <SelectItem value="PERCENT">Percent (%)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">
                  Discount {discountType === "FLAT" ? "(credits)" : "(%)"}
                </label>
                <Input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} min={1} max={discountType === "PERCENT" ? 100 : 500} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Max Redemptions</label>
                <Input type="number" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} min={1} max={10000} />
              </div>
            </div>
            <div className="flex items-center gap-4 mt-4">
              <Button onClick={handleGenerate} disabled={generating || !prefix.trim()} className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950">
                <Plus className="w-4 h-4 mr-2" />
                {generating ? "Generating…" : "Generate Code"}
              </Button>
              {lastGenerated && (
                <div className="flex items-center gap-2 bg-yellow-100 border border-yellow-300 rounded-lg px-4 py-2">
                  <span className="font-mono font-bold text-yellow-900 text-sm">{lastGenerated}</span>
                  <CopyButton text={lastGenerated} />
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Tag className="w-5 h-5 text-yellow-600" />
          All Promo Codes
        </h2>
        <div className="space-y-2">
          {codes.map((c) => {
            const usePct = c.maxUses > 0 ? Math.min(100, Math.round((c.used / c.maxUses) * 100)) : 0;
            return (
              <Card key={c.code} className="border border-yellow-200">
                <CardContent className="pt-4 pb-3">
                  <div className="flex items-center gap-4 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-base">{c.code}</span>
                      <CopyButton text={c.code} />
                    </div>
                    <Badge className={`text-xs border ${STATUS_BADGE[c.status]}`} variant="outline">{c.status}</Badge>
                    <span className="text-sm text-muted-foreground">{c.type === "FLAT" ? `${c.discount} Cr off` : `${c.discount}% off`}</span>
                    <span className="text-sm text-muted-foreground ml-auto">{c.used} / {c.maxUses} uses</span>
                    <span className="text-xs text-muted-foreground hidden md:block">Expires: {c.expiresIn}</span>
                  </div>
                  <div className="mt-2 w-full bg-yellow-100 rounded-full h-1.5">
                    <div className="h-1.5 rounded-full bg-yellow-500 transition-all" style={{ width: `${usePct}%` }} />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ── Main Page ──────────────────────────────────────────────────────── */
type MarketingTab = "promo" | "leads";

export default function MarketingPage() {
  const [tab, setTab] = useState<MarketingTab>("leads");

  return (
    <div className="container max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Marketing Hub</h1>
          <p className="text-muted-foreground mt-1">Partner acquisition, promo codes, and campaign tools</p>
        </div>
        <Badge variant="outline" className="text-xs border-yellow-500 text-yellow-800">Phase 1 Pilot</Badge>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-yellow-100 rounded-lg p-1 w-fit">
        {([
          { id: "leads", label: "Lead Discovery", icon: Building2 },
          { id: "promo", label: "Promo Codes",    icon: Tag },
        ] as { id: MarketingTab; label: string; icon: React.ElementType }[]).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              tab === id
                ? "bg-white shadow-sm text-yellow-900"
                : "text-yellow-700 hover:bg-yellow-200"
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === "leads" ? <LeadDiscovery /> : <PromoCodes />}
    </div>
  );
}
