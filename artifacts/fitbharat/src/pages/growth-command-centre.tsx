import { useEffect, useState } from "react";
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
  Sparkles,
  Megaphone,
  Users,
  TrendingUp,
  ShieldCheck,
  OctagonAlert,
  CheckCircle2,
  XCircle,
  Send,
  Tag,
  Building2,
  BarChart3,
  Loader2,
  Lock,
  Copy,
} from "lucide-react";

const TABS = [
  { id: "manager", label: "AI Manager & Insights", icon: Sparkles },
  { id: "studio", label: "AI Content Studio (3 Langs)", icon: Megaphone },
  { id: "campaigns", label: "Campaigns & Channels", icon: Send },
  { id: "approvals", label: "Approval Centre", icon: ShieldCheck },
  { id: "segments", label: "Segmentation & Retention", icon: Users },
  { id: "offers", label: "Offers & Promo DB", icon: Tag },
  { id: "partners", label: "Partner Acquisition", icon: Building2 },
  { id: "analytics", label: "Analytics & Budget", icon: BarChart3 },
] as const;

type TabId = (typeof TABS)[number]["id"];

export default function GrowthCommandCentre() {
  const { data: meData } = useGetMe();
  const meUser = (meData as { user?: { role?: string; isSuperAdmin?: boolean } } | undefined)?.user;
  const isAdmin = meUser?.role === "ADMIN" || meUser?.isSuperAdmin === true;
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<TabId>("manager");
  const [configState, setConfigState] = useState<any>(null);
  const [integrations, setIntegrations] = useState<any>({});
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [runningScan, setRunningScan] = useState(false);

  // Content Studio state
  const [contentFormat, setContentFormat] = useState("instagram_post");
  const [contentLang, setContentLang] = useState("en");
  const [contentGym, setContentGym] = useState("Iron Forge MG Road");
  const [contentCity, setContentCity] = useState("Bengaluru");
  const [contentGoal, setContentGoal] = useState("Fill off-peak afternoon slots");
  const [contentOffer, setContentOffer] = useState("Flat 20% off with WELCOME20");
  const [contentAudience, setContentAudience] = useState("Working professionals & students");
  const [contentTone, setContentTone] = useState("energetic");
  const [generatedContent, setGeneratedContent] = useState<any>(null);
  const [generatingContent, setGeneratingContent] = useState(false);
  const [editableHeadline, setEditableHeadline] = useState("");
  const [editableBody, setEditableBody] = useState("");

  // Campaigns & Approvals
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [campChannel, setCampChannel] = useState("IN_APP");
  const [campName, setCampName] = useState("");
  const [campSegmentId, setCampSegmentId] = useState("ALL");
  const [campBudget, setCampBudget] = useState("0");

  // Segments, Promos, Leads, Analytics
  const [segments, setSegments] = useState<any[]>([]);
  const [optedOutCount, setOptedOutCount] = useState(0);
  const [promos, setPromos] = useState<any[]>([]);
  const [newPromoCode, setNewPromoCode] = useState("");
  const [newPromoType, setNewPromoType] = useState<"FLAT" | "PERCENT">("FLAT");
  const [newPromoValue, setNewPromoValue] = useState("25");
  const [leads, setLeads] = useState<any[]>([]);
  const [pitchResult, setPitchResult] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);

  // Budget controls
  const [budgetCap, setBudgetCap] = useState("5000");
  const [campaignCap, setCampaignCap] = useState("25000");

  const loadAll = async () => {
    const [cfgR, recR, segR, campR, appR, proR, leadR, anaR] = await Promise.all([
      fetch("/api/growth/config", { credentials: "include" }),
      fetch("/api/growth/recommendations", { credentials: "include" }),
      fetch("/api/growth/segments", { credentials: "include" }),
      fetch("/api/growth/campaigns", { credentials: "include" }),
      fetch("/api/growth/approvals", { credentials: "include" }),
      fetch("/api/growth/promo-codes", { credentials: "include" }),
      fetch("/api/leads", { credentials: "include" }),
      fetch("/api/growth/analytics", { credentials: "include" }),
    ]);

    if (cfgR.ok) {
      const c = await cfgR.json();
      setConfigState(c.config);
      setIntegrations(c.integrations);
      setBudgetCap(String(c.config.monthlyAiBudgetInr));
      setCampaignCap(String(c.config.maxCampaignBudgetInr));
    }
    if (recR.ok) setRecommendations(await recR.json());
    if (segR.ok) {
      const s = await segR.json();
      setSegments(s.segments ?? []);
      setOptedOutCount(s.optedOutCount ?? 0);
    }
    if (campR.ok) setCampaigns(await campR.json());
    if (appR.ok) setApprovals(await appR.json());
    if (proR.ok) setPromos(await proR.json());
    if (leadR.ok) setLeads(await leadR.json());
    if (anaR.ok) setAnalytics(await anaR.json());
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleRunScan = async () => {
    setRunningScan(true);
    try {
      const r = await fetch("/api/growth/recommendations/run", {
        method: "POST",
        credentials: "include",
      });
      const d = await r.json();
      if (!r.ok) {
        toast({ title: "Growth Scan Blocked", description: d.error, variant: "destructive" });
        return;
      }
      toast({ title: "AI Growth Scan Complete", description: `${d.generatedCount} recommendation(s) generated from live data.` });
      await loadAll();
    } finally {
      setRunningScan(false);
    }
  };

  const handleDecideRec = async (id: string, status: "APPROVED" | "DISMISSED") => {
    const r = await fetch(`/api/growth/recommendations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    if (r.ok) {
      toast({ title: `Recommendation ${status}` });
      loadAll();
    }
  };

  const handleGenerateContent = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingContent(true);
    try {
      const r = await fetch("/api/growth/content/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          format: contentFormat,
          language: contentLang,
          gymName: contentGym,
          city: contentCity,
          goal: contentGoal,
          offer: contentOffer,
          targetAudience: contentAudience,
          tone: contentTone,
        }),
      });
      const d = await r.json();
      if (!r.ok) {
        toast({ title: "Generation Blocked", description: d.error, variant: "destructive" });
        return;
      }
      setGeneratedContent(d);
      setEditableHeadline(d.headline);
      setEditableBody(d.variants?.[0] ?? "");
      await loadAll();
    } finally {
      setGeneratingContent(false);
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = `${contentCity}_${campChannel}_${Date.now().toString(36)}`
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "_");
    const r = await fetch("/api/growth/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        name: campName.trim() || `${contentGym} (${campChannel})`,
        objective: contentGoal,
        channel: campChannel,
        language: contentLang,
        segmentId: campSegmentId === "ALL" ? undefined : campSegmentId,
        utmCampaign: slug,
        contentHeadline: editableHeadline || `${contentGym} Special Pass`,
        contentBody: editableBody || `Book flexible workouts at ${contentGym}, ${contentCity} with Bharat Credits.`,
        budgetLimitInr: Number(campBudget) || 0,
      }),
    });
    const d = await r.json();
    if (!r.ok) {
      toast({ title: "Campaign Creation Failed", description: d.error, variant: "destructive" });
      return;
    }
    toast({
      title: "Campaign Queued",
      description: d.approvalRequired ? "Submitted to Human Approval Centre." : "Campaign approved.",
    });
    setCampName("");
    setActiveTab("campaigns");
    loadAll();
  };

  const handlePublishCampaign = async (id: string) => {
    const r = await fetch(`/api/growth/campaigns/${id}/publish`, {
      method: "POST",
      credentials: "include",
    });
    const d = await r.json();
    if (!r.ok) {
      toast({ title: "Publish Denied", description: d.error, variant: "destructive" });
      return;
    }
    if (d.blocked) {
      toast({
        title: "External Channel Blocked (Not Configured)",
        description: d.campaign.blockedReason,
        variant: "destructive",
      });
    } else {
      toast({ title: "Campaign Published", description: `Delivered in-app to ${d.deliveredCount} opted-in members.` });
    }
    loadAll();
  };

  const handleApprovalDecision = async (id: string, decision: "APPROVED" | "REJECTED") => {
    const r = await fetch(`/api/growth/approvals/${id}/decide`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ decision, reviewNote: `Reviewed via Command Centre (${decision})` }),
    });
    if (r.ok) {
      toast({ title: `Approval ${decision}` });
      loadAll();
    } else {
      const d = await r.json();
      toast({ title: "Approval Failed", description: d.error, variant: "destructive" });
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromoCode.trim()) return;
    const r = await fetch("/api/growth/promo-codes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        code: newPromoCode.trim().toUpperCase(),
        discountType: newPromoType,
        discountValue: Number(newPromoValue) || 10,
      }),
    });
    const d = await r.json();
    if (r.ok) {
      toast({ title: `Promo Code ${d.code} Created` });
      setNewPromoCode("");
      loadAll();
    } else {
      toast({ title: "Error", description: d.error, variant: "destructive" });
    }
  };

  const handleToggleEmergencyStop = async () => {
    if (!configState) return;
    const next = !configState.emergencyStop;
    const r = await fetch("/api/growth/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ emergencyStop: next }),
    });
    if (r.ok) {
      toast({
        title: next ? "EMERGENCY STOP ACTIVATED" : "AI Operations Resumed",
        variant: next ? "destructive" : "default",
      });
      loadAll();
    }
  };

  const handleSaveBudgets = async () => {
    const r = await fetch("/api/growth/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        monthlyAiBudgetInr: Number(budgetCap) || 0,
        maxCampaignBudgetInr: Number(campaignCap) || 0,
      }),
    });
    if (r.ok) {
      toast({ title: "Budget Limits Updated" });
      loadAll();
    }
  };

  const handleGeneratePitch = async (leadId: string) => {
    const r = await fetch(`/api/growth/leads/${leadId}/pitch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ language: "en" }),
    });
    if (r.ok) {
      setPitchResult(await r.json());
      toast({ title: "Partner Sales Pitch Ready" });
    }
  };

  return (
    <div className="container max-w-6xl mx-auto px-4 py-6 pb-24 md:pb-8 space-y-6">
      {/* Header + Emergency Stop Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Sparkles className="w-6 h-6 text-amber-600" />
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              FitNex AI Marketing Command Centre
            </h1>
            <Badge className="bg-amber-100 text-amber-900 border-amber-300" variant="outline">
              Human Approval Default
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Intelligence → Content & Segmentation → Human-Approved Orchestration & Measured Attribution
          </p>
        </div>

        {isAdmin && configState && (
          <Button
            variant={configState.emergencyStop ? "default" : "destructive"}
            onClick={handleToggleEmergencyStop}
          >
            <OctagonAlert className="w-4 h-4 mr-1.5" />
            {configState.emergencyStop ? "Resume AI & Campaigns" : "Emergency Stop"}
          </Button>
        )}
      </div>

      {configState?.emergencyStop && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-900 text-sm font-medium flex items-center gap-2">
          <OctagonAlert className="w-5 h-5 text-red-600 shrink-0" />
          EMERGENCY STOP ACTIVE — All AI generation and external campaign execution are paused until an Admin resumes operations.
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex gap-1.5 overflow-x-auto border-b pb-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === id
                ? "bg-amber-500 text-white shadow-sm"
                : "bg-white border text-gray-700 hover:bg-gray-50"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* 1. AI Manager & Recommendations */}
      {activeTab === "manager" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-lg font-bold">AI Marketing Manager & Next Best Actions</h2>
              <p className="text-xs text-muted-foreground">
                Event-driven scan of real registrations, 20-day inactive users, underutilized partner slots, and CRM leads.
              </p>
            </div>
            <Button onClick={handleRunScan} disabled={runningScan}>
              {runningScan ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <TrendingUp className="w-4 h-4 mr-1.5" />}
              Run Multi-Agent Growth Scan
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recommendations.map((rec) => (
              <Card key={rec.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">{rec.agentName}</Badge>
                    <Badge
                      className={
                        rec.status === "APPROVED"
                          ? "bg-emerald-100 text-emerald-800"
                          : rec.status === "DISMISSED"
                            ? "bg-gray-100 text-gray-600"
                            : "bg-amber-100 text-amber-800"
                      }
                    >
                      {rec.status}
                    </Badge>
                  </div>
                  <CardTitle className="text-base mt-1">{rec.category.replace(/_/g, " ")}</CardTitle>
                  <CardDescription className="text-xs">{rec.businessReason}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div><strong>Target Audience:</strong> {rec.targetAudience}</div>
                  <div><strong>Expected Outcome:</strong> {rec.expectedOutcome}</div>
                  <div className="flex gap-4">
                    <span><strong>Est. Cost:</strong> ₹{rec.estimatedCostInr}</span>
                    <span><strong>Confidence:</strong> {Math.round(rec.confidenceScore * 100)}%</span>
                  </div>
                  {Array.isArray(rec.suggestedSteps) && rec.suggestedSteps.length > 0 && (
                    <ul className="list-disc pl-4 text-muted-foreground space-y-0.5">
                      {rec.suggestedSteps.map((s: string, i: number) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  )}
                  {isAdmin && rec.status === "NEW" && (
                    <div className="flex gap-2 pt-2">
                      <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handleDecideRec(rec.id, "APPROVED")}>
                        Approve Action
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleDecideRec(rec.id, "DISMISSED")}>
                        Dismiss
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* 2. Multi-Language Content Studio */}
      {activeTab === "studio" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">AI Content Generator (15 Formats · 3 Languages)</CardTitle>
              <CardDescription>
                Uses `gpt-4o-mini` when OpenAI is configured, or FitNex deterministic copy templates at ₹0 cost. All outputs remain editable.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerateContent} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Campaign Format</Label>
                    <Select value={contentFormat} onValueChange={setContentFormat}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="instagram_post">Instagram Post</SelectItem>
                        <SelectItem value="instagram_story">Instagram Story</SelectItem>
                        <SelectItem value="reels_script">Instagram Reels Script</SelectItem>
                        <SelectItem value="youtube_shorts">YouTube Shorts Script</SelectItem>
                        <SelectItem value="facebook">Facebook Campaign</SelectItem>
                        <SelectItem value="whatsapp">WhatsApp Message</SelectItem>
                        <SelectItem value="email">Email Campaign</SelectItem>
                        <SelectItem value="google_ad">Google Ads Copy</SelectItem>
                        <SelectItem value="meta_ad">Meta Ads Copy</SelectItem>
                        <SelectItem value="customer_flyer">Customer Flyer</SelectItem>
                        <SelectItem value="partner_flyer">Gym Partner Flyer</SelectItem>
                        <SelectItem value="banner">Promotional Banner</SelectItem>
                        <SelectItem value="festival_campaign">Festival Campaign</SelectItem>
                        <SelectItem value="gym_launch">Local Gym Launch</SelectItem>
                        <SelectItem value="referral_campaign">Referral Campaign</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Language</Label>
                    <Select value={contentLang} onValueChange={setContentLang}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">English (India)</SelectItem>
                        <SelectItem value="hi">Hindi (हिन्दी)</SelectItem>
                        <SelectItem value="hinglish">Hinglish</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Gym / Studio Name</Label>
                    <Input value={contentGym} onChange={(e) => setContentGym(e.target.value)} />
                  </div>
                  <div>
                    <Label className="text-xs">City</Label>
                    <Input value={contentCity} onChange={(e) => setContentCity(e.target.value)} />
                  </div>
                </div>
                <div>
                  <Label className="text-xs">Campaign Goal</Label>
                  <Input value={contentGoal} onChange={(e) => setContentGoal(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Target Audience</Label>
                    <Input value={contentAudience} onChange={(e) => setContentAudience(e.target.value)} />
                  </div>
                  <div>
                    <Label className="text-xs">Tone</Label>
                    <Select value={contentTone} onValueChange={setContentTone}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="energetic">Energetic</SelectItem>
                        <SelectItem value="friendly">Friendly</SelectItem>
                        <SelectItem value="urgent">Urgent</SelectItem>
                        <SelectItem value="premium">Premium</SelectItem>
                        <SelectItem value="humorous">Humorous</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label className="text-xs">Special Offer (Optional)</Label>
                  <Input value={contentOffer} onChange={(e) => setContentOffer(e.target.value)} />
                </div>
                <Button type="submit" disabled={generatingContent} className="w-full">
                  {generatingContent && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                  Generate 3 Editable Variants
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Editable Creative & Campaign Queue</CardTitle>
              <CardDescription>
                {generatedContent
                  ? `Provider: ${generatedContent.provider} (${generatedContent.model}) · Est. AI Cost: ₹${generatedContent.estimatedCostInr}`
                  : "Generate variants on the left or author custom copy below to queue a campaign."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {generatedContent?.variants && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Pick Variant</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {generatedContent.variants.map((v: string, idx: number) => (
                      <Button key={idx} size="sm" variant="outline" onClick={() => setEditableBody(v)}>
                        Use Variant {idx + 1}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <Label className="text-xs">Headline (Editable)</Label>
                <Input value={editableHeadline} onChange={(e) => setEditableHeadline(e.target.value)} placeholder="Campaign headline..." />
              </div>
              <div>
                <Label className="text-xs">Body Copy (Editable)</Label>
                <Textarea rows={4} value={editableBody} onChange={(e) => setEditableBody(e.target.value)} placeholder="Marketing message copy..." />
              </div>
              <form onSubmit={handleCreateCampaign} className="grid grid-cols-2 gap-3 border-t pt-3">
                <div>
                  <Label className="text-xs">Campaign Channel</Label>
                  <Select value={campChannel} onValueChange={setCampChannel}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="IN_APP">FitNex In-App Notification</SelectItem>
                      <SelectItem value="EMAIL">Email (SMTP)</SelectItem>
                      <SelectItem value="WHATSAPP">WhatsApp Business</SelectItem>
                      <SelectItem value="INSTAGRAM">Instagram (Meta)</SelectItem>
                      <SelectItem value="FACEBOOK">Facebook (Meta)</SelectItem>
                      <SelectItem value="GOOGLE_ADS">Google Ads</SelectItem>
                      <SelectItem value="FLYER">Print / QR Flyer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Target Segment (Opted-in Only)</Label>
                  <Select value={campSegmentId} onValueChange={setCampSegmentId}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Opted-in Users</SelectItem>
                      {segments.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name} ({s.estimatedCount})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Campaign Name</Label>
                  <Input value={campName} onChange={(e) => setCampName(e.target.value)} placeholder="e.g. Bengaluru Afternoon Push" />
                </div>
                <div>
                  <Label className="text-xs">Budget Limit (₹)</Label>
                  <Input type="number" value={campBudget} onChange={(e) => setCampBudget(e.target.value)} />
                </div>
                <Button type="submit" className="col-span-2">
                  Submit Campaign to Approval Queue
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 3. Campaigns & Channel Orchestration */}
      {activeTab === "campaigns" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { name: "In-App", ok: true },
              { name: "Email SMTP", ok: Boolean(integrations.smtpConfigured) },
              { name: "WhatsApp API", ok: Boolean(integrations.whatsappConfigured) },
              { name: "Meta IG/FB", ok: Boolean(integrations.metaConfigured) },
              { name: "Google Ads", ok: Boolean(integrations.googleAdsConfigured) },
            ].map((ch) => (
              <Card key={ch.name}>
                <CardContent className="p-3 flex items-center justify-between text-xs">
                  <span className="font-semibold">{ch.name}</span>
                  <Badge variant={ch.ok ? "default" : "secondary"}>
                    {ch.ok ? "READY" : "BLOCKED"}
                  </Badge>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="space-y-3">
            {campaigns.map((c) => (
              <Card key={c.id}>
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold">{c.name}</span>
                      <Badge variant="outline">{c.channel}</Badge>
                      <Badge variant="outline">{c.language.toUpperCase()}</Badge>
                      <Badge
                        className={
                          c.status === "PUBLISHED"
                            ? "bg-emerald-100 text-emerald-800"
                            : c.status === "BLOCKED_MISSING_INTEGRATION"
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-800"
                        }
                      >
                        {c.status}
                      </Badge>
                    </div>
                    <div className="text-sm font-medium">{c.contentHeadline}</div>
                    <p className="text-xs text-muted-foreground">{c.contentBody}</p>
                    <div className="text-[11px] font-mono text-muted-foreground">
                      UTM: ?utm_source={c.utmSource}&utm_medium={c.utmMedium}&utm_campaign={c.utmCampaign} · Budget Cap: ₹{c.budgetLimitInr}
                    </div>
                    {c.blockedReason && (
                      <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2 mt-1">
                        {c.blockedReason}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        navigator.clipboard.writeText(`${c.contentHeadline}\n\n${c.contentBody}\n\n?utm_campaign=${c.utmCampaign}`);
                        toast({ title: "Copied for manual publish" });
                      }}
                    >
                      <Copy className="w-3.5 h-3.5 mr-1" /> Copy Bundle
                    </Button>
                    {(c.status === "APPROVED" || c.status === "PENDING_APPROVAL") && (
                      <Button size="sm" onClick={() => handlePublishCampaign(c.id)}>
                        Publish / Execute
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* 4. Approval Centre */}
      {activeTab === "approvals" && (
        <div className="space-y-3">
          {approvals.length === 0 ? (
            <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No pending or historical approvals yet.</CardContent></Card>
          ) : (
            approvals.map((a) => (
              <Card key={a.id}>
                <CardContent className="p-4 flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{a.entityType}</Badge>
                      <Badge>{a.status}</Badge>
                      <span className="text-xs font-semibold">Est. Spend: ₹{a.estimatedCostInr}</span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Entity ID: {a.entityId} · Requested {new Date(a.createdAt).toLocaleString("en-IN")}
                    </div>
                  </div>
                  {isAdmin && a.status === "PENDING" && (
                    <div className="flex gap-2">
                      <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handleApprovalDecision(a.id, "APPROVED")}>
                        <CheckCircle2 className="w-4 h-4 mr-1" /> Approve
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => handleApprovalDecision(a.id, "REJECTED")}>
                        <XCircle className="w-4 h-4 mr-1" /> Reject
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* 5. Customer Segmentation & Retention */}
      {activeTab === "segments" && (
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            Privacy & Consent Enforcement Active: Segments query only first-party behavioral data for members with <strong>marketing_opt_in = true</strong>. Currently excluded opted-out accounts: <strong>{optedOutCount}</strong>.
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {segments.map((s) => (
              <Card key={s.id}>
                <CardContent className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">{s.name}</span>
                    <Badge>{s.estimatedCount} users</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{s.description}</p>
                  <div className="text-[11px] font-mono text-gray-500">Rule: {s.ruleType}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* 6. Offers & PostgreSQL Promo Codes */}
      {activeTab === "offers" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Create DB-Backed Promo Code</CardTitle>
              <CardDescription>Persisted in PostgreSQL `promo_codes` table (replaces static mock list).</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreatePromo} className="flex flex-wrap items-end gap-3">
                <div>
                  <Label className="text-xs">Code</Label>
                  <Input placeholder="SUMMER25" value={newPromoCode} onChange={(e) => setNewPromoCode(e.target.value)} />
                </div>
                <div>
                  <Label className="text-xs">Type</Label>
                  <Select value={newPromoType} onValueChange={(v) => setNewPromoType(v as "FLAT" | "PERCENT")}>
                    <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FLAT">Flat Cr</SelectItem>
                      <SelectItem value="PERCENT">% Off</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Discount Value</Label>
                  <Input type="number" className="w-28" value={newPromoValue} onChange={(e) => setNewPromoValue(e.target.value)} />
                </div>
                <Button type="submit">Create Promo Code</Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {promos.map((p) => (
              <Card key={p.id}>
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <div className="font-mono font-bold text-base">{p.code}</div>
                    <div className="text-xs text-muted-foreground">
                      {p.discountType === "FLAT" ? `${p.discountValue} Cr off` : `${p.discountValue}% off`} · {p.usedCount}/{p.maxUses} uses
                    </div>
                  </div>
                  <Badge variant={p.status === "ACTIVE" ? "default" : "secondary"}>{p.status}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* 7. Partner Acquisition & Tailored Pitches */}
      {activeTab === "partners" && (
        <div className="space-y-4">
          {pitchResult && (
            <Card className="border-amber-300 bg-amber-50/40">
              <CardHeader>
                <CardTitle className="text-base">Personalized Partner Pitch — {pitchResult.lead.name}</CardTitle>
                <CardDescription>{pitchResult.outreachNote}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="font-semibold">{pitchResult.pitch.headline}</div>
                <p>{pitchResult.pitch.variants?.[0]}</p>
              </CardContent>
            </Card>
          )}
          <div className="space-y-2">
            {leads.map((l) => (
              <Card key={l.id}>
                <CardContent className="p-3.5 flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <div className="font-semibold">{l.name} <Badge variant="outline">{l.type}</Badge> <Badge variant="secondary">{l.status}</Badge></div>
                    <div className="text-xs text-muted-foreground">{l.address}, {l.city} · {l.pincode}</div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => handleGeneratePitch(l.id)}>
                    <Sparkles className="w-3.5 h-3.5 mr-1.5" /> Generate Partner Pitch
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* 8. Measured Attribution Analytics & Budget Controls */}
      {activeTab === "analytics" && (
        <div className="space-y-5">
          {analytics && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Measured Impressions</div><div className="text-2xl font-bold">{analytics.measured.byEventType.IMPRESSION ?? 0}</div></CardContent></Card>
              <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Measured Bookings (Total)</div><div className="text-2xl font-bold">{analytics.measured.totalPlatformBookings}</div></CardContent></Card>
              <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Campaign Ad Spend (₹)</div><div className="text-2xl font-bold">₹{analytics.measured.totalCampaignSpendInr}</div></CardContent></Card>
              <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">AI Spend This Month (₹)</div><div className="text-2xl font-bold">₹{analytics.measured.totalAiSpendInr}</div></CardContent></Card>
            </div>
          )}

          {isAdmin && configState && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Hard Spending Limits & Budget Controls</CardTitle>
                <CardDescription>AI agents cannot exceed monthly budget caps without Admin update.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-end gap-3">
                <div>
                  <Label className="text-xs">Monthly AI Budget Cap (₹)</Label>
                  <Input type="number" className="w-40" value={budgetCap} onChange={(e) => setBudgetCap(e.target.value)} />
                </div>
                <div>
                  <Label className="text-xs">Max Single Campaign Budget (₹)</Label>
                  <Input type="number" className="w-40" value={campaignCap} onChange={(e) => setCampaignCap(e.target.value)} />
                </div>
                <Button onClick={handleSaveBudgets}>Save Hard Limits</Button>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
