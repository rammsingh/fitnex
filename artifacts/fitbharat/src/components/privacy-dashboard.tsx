import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { Shield, Download, FileWarning, CheckCircle2 } from "lucide-react";

export default function PrivacyDashboard() {
  const { toast } = useToast();
  const [summary, setSummary] = useState<any>(null);
  const [reqType, setReqType] = useState("DATA_CORRECTION");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadSummary = async () => {
    const r = await fetch("/api/privacy/summary", { credentials: "include" });
    if (r.ok) setSummary(await r.json());
  };

  useEffect(() => {
    loadSummary();
  }, []);

  const handleConsentToggle = async (purpose: "MARKETING_OPTIONAL" | "LOCATION_DISCOVERY", granted: boolean) => {
    const r = await fetch("/api/privacy/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ purpose, consentGranted: granted, source: "privacy_dashboard" }),
    });
    if (r.ok) {
      toast({ title: granted ? "Consent Granted" : "Consent Withdrawn", description: `Preference logged for ${purpose}.` });
      loadSummary();
    }
  };

  const handleExport = async () => {
    const r = await fetch("/api/privacy/export", { credentials: "include" });
    if (!r.ok) return;
    const blob = new Blob([JSON.stringify(await r.json(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fitnex-personal-data-export.json";
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Personal Data Export Downloaded" });
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (details.trim().length < 6) return;
    setSubmitting(true);
    try {
      const r = await fetch("/api/privacy/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ requestType: reqType, details: details.trim() }),
      });
      if (r.ok) {
        const d = await r.json();
        toast({ title: `Privacy Request ${d.requestNumber} Submitted` });
        setDetails("");
        loadSummary();
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!summary) return null;
  const marketingOn = Boolean(summary.profile?.marketingOptIn);

  return (
    <Card className="border-sky-200 bg-sky-50/30">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <CardTitle className="text-sm flex items-center gap-2">
              <Shield className="w-4 h-4 text-sky-700" />
              Privacy & Data Controls (DPDP Notice {summary.noticeVersion})
            </CardTitle>
            <CardDescription className="text-xs mt-1">
              Manage your communication consent, download your personal data, or raise correction/deletion/grievance requests.
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={handleExport}>
            <Download className="w-3.5 h-3.5 mr-1.5" /> Export My Data
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Consent Toggle */}
        <div className="bg-white border rounded-lg p-3 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="text-sm font-semibold">Optional Marketing & Promo Communications</div>
            <div className="text-xs text-muted-foreground">
              Status: <strong>{marketingOn ? "Opted In" : "Opted Out"}</strong> (never required to use Fitnex bookings)
            </div>
          </div>
          <Button
            size="sm"
            variant={marketingOn ? "outline" : "default"}
            onClick={() => handleConsentToggle("MARKETING_OPTIONAL", !marketingOn)}
          >
            {marketingOn ? "Withdraw Marketing Consent" : "Opt In to Offers"}
          </Button>
        </div>

        <p className="text-[11px] text-muted-foreground">{summary.retentionNotice}</p>

        {/* Data Principal Rights Request Form */}
        <form onSubmit={handleSubmitRequest} className="bg-white border rounded-lg p-3 space-y-2.5">
          <div className="text-xs font-semibold flex items-center gap-1.5">
            <FileWarning className="w-3.5 h-3.5 text-sky-700" /> Submit Data Rights Request or Privacy Grievance
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Select value={reqType} onValueChange={setReqType}>
              <SelectTrigger className="text-xs h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="DATA_CORRECTION">Data Correction</SelectItem>
                <SelectItem value="DATA_EXPORT">Formal Data Access</SelectItem>
                <SelectItem value="ACCOUNT_DELETION">Account Anonymisation / Deletion</SelectItem>
                <SelectItem value="GRIEVANCE">Privacy Grievance</SelectItem>
              </SelectContent>
            </Select>
            <div className="sm:col-span-2">
              <Textarea
                rows={2}
                placeholder="Describe your privacy request or correction details..."
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button size="sm" type="submit" disabled={submitting || details.trim().length < 6}>
              Submit Request
            </Button>
          </div>
        </form>

        {/* Request History */}
        {summary.requests?.length > 0 && (
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Your Privacy Requests</Label>
            {summary.requests.slice(0, 5).map((r: any) => (
              <div key={r.id} className="bg-white border rounded px-3 py-2 text-xs flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-bold mr-2">{r.requestNumber}</span>
                  <span>{r.requestType}</span>
                  {r.resolutionNote && (
                    <span className="text-emerald-700 ml-2 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> {r.resolutionNote}
                    </span>
                  )}
                </div>
                <Badge variant="outline">{r.status}</Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
