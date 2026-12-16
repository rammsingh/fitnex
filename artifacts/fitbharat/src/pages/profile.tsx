import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  User, Phone, Tag, Star, Wallet, Copy, Check, Shield, Edit2, Save, X,
  Award, Calendar, TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useGetMe } from "@workspace/api-client-react";
import { getGetMeQueryKey } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import PrivacyDashboard from "@/components/privacy-dashboard";
import SecurityDevicesCard from "@/components/security-devices-card";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      className="p-1.5 rounded hover:bg-orange-100 transition-colors"
      title="Copy"
    >
      {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
    </button>
  );
}

const ROLE_LABELS: Record<string, { label: string; color: string }> = {
  USER:      { label: "Member",          color: "bg-blue-100 text-blue-800 border-blue-300" },
  PARTNER:   { label: "Gym Partner",     color: "bg-purple-100 text-purple-800 border-purple-300" },
  MARKETING: { label: "Marketing",       color: "bg-pink-100 text-pink-800 border-pink-300" },
  ADMIN:     { label: "Admin",           color: "bg-red-100 text-red-800 border-red-300" },
};

export default function ProfilePage() {
  const qc = useQueryClient();
  const { data: me, isLoading } = useGetMe();
  const { data: walletData } = useQuery<{ referralCode?: string }>({
    queryKey: ["wallet-referral"],
    queryFn:  () => fetch("/api/wallet/referrals").then((r) => r.json() as Promise<{ referralCode?: string }>),
  });

  const [editing, setEditing]   = useState(false);
  const [nameVal, setNameVal]   = useState("");
  const [saving,  setSaving]    = useState(false);
  const [saveErr, setSaveErr]   = useState("");

  function startEdit() {
    setNameVal(me?.user?.fullName ?? "");
    setSaveErr("");
    setEditing(true);
  }

  async function saveProfile() {
    if (!nameVal.trim() || nameVal.trim().length < 2) {
      setSaveErr("Name must be at least 2 characters");
      return;
    }
    setSaving(true);
    setSaveErr("");
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: nameVal.trim() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({})) as { error?: string };
        setSaveErr(body.error ?? "Failed to save");
        return;
      }
      await qc.invalidateQueries({ queryKey: getGetMeQueryKey() });
      setEditing(false);
    } catch {
      setSaveErr("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!me?.user) {
    return (
      <div className="max-w-lg mx-auto mt-16 text-center">
        <p className="text-muted-foreground">Please log in to view your profile.</p>
      </div>
    );
  }

  const { user, wallet } = me;
  const roleConfig   = ROLE_LABELS[user.role ?? "USER"] ?? ROLE_LABELS.USER;
  const referralCode = walletData?.referralCode ?? null;
  const referralLink = referralCode ? `${window.location.origin}?ref=${referralCode}` : "";

  return (
    <div className="max-w-2xl mx-auto w-full px-4 space-y-5 pb-24 md:pb-10">
      {/* Header card */}
      <Card className="border-orange-200">
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
              <User className="w-8 h-8 text-orange-600" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                {editing ? (
                  <div className="flex items-center gap-2 w-full">
                    <Input
                      value={nameVal}
                      onChange={(e) => setNameVal(e.target.value)}
                      className="max-w-xs"
                      placeholder="Your full name"
                      onKeyDown={(e) => { if (e.key === "Enter") void saveProfile(); if (e.key === "Escape") setEditing(false); }}
                      autoFocus
                    />
                    <Button size="sm" onClick={() => void saveProfile()} disabled={saving}>
                      {saving ? <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" /> : <Save className="w-4 h-4" />}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ) : (
                  <>
                    <h1 className="text-2xl font-bold truncate">{user.fullName ?? "—"}</h1>
                    <button onClick={startEdit} className="p-1 rounded hover:bg-orange-100 transition-colors" title="Edit name">
                      <Edit2 className="w-4 h-4 text-muted-foreground" />
                    </button>
                  </>
                )}
              </div>
              {saveErr && <p className="text-xs text-red-500 mt-1">{saveErr}</p>}
              <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                <Phone className="w-3.5 h-3.5" />
                <span>{user.phone}</span>
              </div>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <Badge className={`text-xs border ${roleConfig.color}`}>{roleConfig.label}</Badge>
                {user.isSuperAdmin && (
                  <Badge className="text-xs border bg-red-100 text-red-800 border-red-300 flex items-center gap-1">
                    <Shield className="w-3 h-3" /> Super Admin
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Wallet Summary */}
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="pt-4 pb-4 text-center">
            <Wallet className="w-5 h-5 text-orange-500 mx-auto mb-1" />
            <p className="text-2xl font-bold">{(wallet?.balance ?? 0) + (wallet?.bonusBalance ?? 0)}</p>
            <p className="text-xs text-muted-foreground">Total Credits</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 text-center">
            <TrendingUp className="w-5 h-5 text-blue-500 mx-auto mb-1" />
            <p className="text-2xl font-bold">{wallet?.balance ?? 0}</p>
            <p className="text-xs text-muted-foreground">Purchased Cr</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 text-center">
            <Award className="w-5 h-5 text-green-500 mx-auto mb-1" />
            <p className="text-2xl font-bold">{wallet?.bonusBalance ?? 0}</p>
            <p className="text-xs text-muted-foreground">Bonus Cr</p>
          </CardContent>
        </Card>
      </div>

      {/* Referral Code */}
      <Card className="border-green-200 bg-green-50/40">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Tag className="w-4 h-4 text-green-700" />
            Your Referral Code
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-white border border-green-200 rounded-lg px-4 py-2 font-mono text-lg font-bold tracking-widest text-green-800">
              {referralCode ?? "—"}
            </div>
            {referralCode && <CopyButton text={referralCode} />}
          </div>
          {referralCode && (
            <div>
              <p className="text-xs text-muted-foreground mb-1">Share your invite link:</p>
              <div className="flex items-center gap-2 bg-white border rounded px-3 py-1.5">
                <span className="text-xs text-muted-foreground truncate flex-1">{referralLink}</span>
                <CopyButton text={referralLink} />
              </div>
            </div>
          )}
          <p className="text-xs text-muted-foreground border-t border-green-100 pt-2">
            You and your friend each get <strong>10 Bharat Credits (₹100)</strong> when they sign up using your code.
          </p>
        </CardContent>
      </Card>

      {/* Account Info */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Star className="w-4 h-4 text-yellow-600" />
            Account Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b">
              <span className="text-muted-foreground">Member since</span>
              <span className="font-medium">
                <Calendar className="w-3.5 h-3.5 inline mr-1 text-muted-foreground" />
                {new Date().toLocaleDateString("en-IN", { year: "numeric", month: "long" })}
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b">
              <span className="text-muted-foreground">Credit value</span>
              <span className="font-medium">₹{((wallet?.balance ?? 0) + (wallet?.bonusBalance ?? 0)) * 10} equivalent</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-muted-foreground">Account ID</span>
              <span className="font-mono text-xs text-muted-foreground">{user.id}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Linked Sign-In Methods & Registered Device */}
      <SecurityDevicesCard />

      {/* DPDP Privacy & Data Principal Controls */}
      <PrivacyDashboard />
    </div>
  );
}
