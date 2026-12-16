import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ShieldAlert, Lock } from "lucide-react";

export default function AdminPrivacyTab() {
  const { toast } = useToast();
  const [data, setData] = useState<{ requests: any[]; breaches: any[] }>({ requests: [], breaches: [] });
  const [authSec, setAuthSec] = useState<{ events: any[]; devices: any[] }>({ events: [], devices: [] });
  const [title, setTitle] = useState("");
  const [severity, setSeverity] = useState("MEDIUM");
  const [classification, setClassification] = useState("Unauthorized access attempt");
  const [affected, setAffected] = useState("0");

  const load = async () => {
    const [r1, r2] = await Promise.all([
      fetch("/api/privacy/admin/overview", { credentials: "include" }),
      fetch("/api/admin-panel/security-events", { credentials: "include" }),
    ]);
    if (r1.ok) setData(await r1.json());
    if (r2.ok) setAuthSec(await r2.json());
  };

  useEffect(() => {
    load();
  }, []);

  const resolveRequest = async (id: string, status: "COMPLETED" | "REJECTED") => {
    const r = await fetch(`/api/privacy/admin/requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status, resolutionNote: `Processed by Admin (${status})` }),
    });
    if (r.ok) {
      toast({ title: `Privacy request marked ${status}` });
      load();
    }
  };

  const logBreach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const r = await fetch("/api/privacy/admin/breaches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        title: title.trim(),
        severity,
        classification,
        affectedRecordsCount: Number(affected) || 0,
      }),
    });
    if (r.ok) {
      toast({ title: "Security Incident Logged" });
      setTitle("");
      load();
    }
  };

  const advanceBreach = async (id: string, status: string) => {
    const r = await fetch(`/api/privacy/admin/breaches/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    if (r.ok) {
      toast({ title: `Incident moved to ${status}` });
      load();
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Lock className="w-4 h-4" /> Data Principal Privacy & Grievance Queue
          </CardTitle>
          <CardDescription>DPDP Act 2023 access, correction, deletion, and grievance tracking.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {data.requests.length === 0 ? (
            <p className="text-sm text-muted-foreground">No privacy requests submitted yet.</p>
          ) : (
            data.requests.map((r) => (
              <div key={r.id} className="border rounded-lg p-3 flex items-center justify-between gap-3 flex-wrap text-sm">
                <div>
                  <span className="font-mono font-bold mr-2">{r.requestNumber}</span>
                  <Badge variant="outline" className="mr-2">{r.requestType}</Badge>
                  <Badge>{r.status}</Badge>
                  <p className="text-xs text-muted-foreground mt-1">{r.details}</p>
                </div>
                {r.status === "SUBMITTED" && (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => resolveRequest(r.id, "COMPLETED")}>Mark Completed</Button>
                    <Button size="sm" variant="outline" onClick={() => resolveRequest(r.id, "REJECTED")}>Reject</Button>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-600" /> Data Breach & Security Incident Register
          </CardTitle>
          <CardDescription>Track containment, user notice, and Data Protection Board of India (DPBI) reporting.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={logBreach} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
            <div>
              <Label className="text-xs">Incident Title</Label>
              <Input placeholder="Suspicious API spike..." value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Severity</Label>
              <Select value={severity} onValueChange={setSeverity}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">LOW</SelectItem>
                  <SelectItem value="MEDIUM">MEDIUM</SelectItem>
                  <SelectItem value="HIGH">HIGH</SelectItem>
                  <SelectItem value="CRITICAL">CRITICAL</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Classification</Label>
              <Input value={classification} onChange={(e) => setClassification(e.target.value)} />
            </div>
            <div className="flex gap-2 items-end">
              <div className="w-20">
                <Label className="text-xs">Affected</Label>
                <Input type="number" value={affected} onChange={(e) => setAffected(e.target.value)} />
              </div>
              <Button type="submit">Log Incident</Button>
            </div>
          </form>

          <div className="space-y-2">
            {data.breaches.map((b) => (
              <div key={b.id} className="border rounded-lg p-3 flex items-center justify-between gap-2 flex-wrap text-xs">
                <div>
                  <span className="font-mono font-bold mr-2">{b.incidentNumber}</span>
                  <strong>{b.title}</strong> · <Badge variant="outline">{b.severity}</Badge> <Badge>{b.status}</Badge>
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  <Button size="sm" variant="outline" onClick={() => advanceBreach(b.id, "CONTAINED")}>Contain</Button>
                  <Button size="sm" variant="outline" onClick={() => advanceBreach(b.id, "NOTIFYING_USERS")}>Notify Users</Button>
                  <Button size="sm" variant="outline" onClick={() => advanceBreach(b.id, "REPORTED_TO_DPB")}>Report DPBI</Button>
                  <Button size="sm" onClick={() => advanceBreach(b.id, "CLOSED")}>Close</Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Auth & Registered Device Activity Monitor</CardTitle>
          <CardDescription>Review single-active-device registrations, transfers, and blocked concurrent attempts.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {authSec.events.length === 0 ? (
            <p className="text-muted-foreground">No authentication security events logged yet.</p>
          ) : (
            authSec.events.slice(0, 15).map((ev) => (
              <div key={ev.id} className="border rounded px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <Badge variant={ev.status === "BLOCKED" ? "destructive" : "outline"} className="mr-2">{ev.eventType}</Badge>
                  <span>{ev.provider} · {ev.reason}</span>
                </div>
                <span className="text-muted-foreground">{ev.ipPrefix ?? "no subnet"} · {new Date(ev.createdAt).toLocaleString("en-IN")}</span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
