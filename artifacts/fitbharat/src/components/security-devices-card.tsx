import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Smartphone, KeyRound, LogOut } from "lucide-react";

export default function SecurityDevicesCard() {
  const { toast } = useToast();
  const [info, setInfo] = useState<{ identities: any[]; devices: any[]; events: any[] } | null>(null);

  const load = async () => {
    const r = await fetch("/api/auth/security/overview", { credentials: "include" });
    if (r.ok) setInfo(await r.json());
  };

  useEffect(() => {
    load();
  }, []);

  const handleLogoutAll = async () => {
    const r = await fetch("/api/auth/logout-all", { method: "POST", credentials: "include" });
    if (r.ok) {
      toast({ title: "Signed Out of All Sessions", description: "Please sign in again cleanly." });
      window.location.href = "/login";
    }
  };

  if (!info) return null;

  return (
    <Card className="border-indigo-200 bg-indigo-50/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <CardTitle className="text-sm flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-indigo-700" />
              Linked Sign-In Methods & Registered Device (Max 1 Active)
            </CardTitle>
            <CardDescription className="text-xs mt-1">
              Cryptographic single-device protection prevents unauthorized simultaneous sessions.
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={handleLogoutAll}>
            <LogOut className="w-3.5 h-3.5 mr-1.5" /> Sign Out All Sessions
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="flex flex-wrap gap-2">
          {info.identities.length === 0 ? (
            <Badge variant="outline">PHONE_OTP (Primary)</Badge>
          ) : (
            info.identities.map((idRow) => (
              <Badge key={idRow.id} variant="outline" className="bg-white">
                {idRow.provider}: {idRow.email || idRow.providerSubject}
              </Badge>
            ))
          )}
        </div>

        <div className="space-y-2">
          {info.devices.map((d) => (
            <div key={d.id} className="bg-white border rounded-lg p-2.5 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-indigo-600" />
                <div>
                  <div className="font-semibold">{d.deviceLabel} ({d.deviceType})</div>
                  <div className="text-[11px] text-muted-foreground">
                    OS: {d.osName} · Browser: {d.browserApp} · Subnet: {d.lastIpPrefix ?? "N/A"} · Last active: {new Date(d.lastLoginAt).toLocaleString("en-IN")}
                  </div>
                </div>
              </div>
              <Badge variant={d.isActive ? "default" : "secondary"}>
                {d.isActive ? "ACTIVE DEVICE" : "REVOKED"}
              </Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
