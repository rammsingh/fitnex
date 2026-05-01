import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  IndianRupee,
  TrendingUp,
  Users,
  Building2,
  Calendar,
  RotateCcw,
  Gift,
  BarChart3,
  AlertCircle,
  ShieldCheck,
  Dumbbell,
  UserCog,
  ChevronDown,
  ChevronUp,
  Coins,
  Wallet,
  Plus,
  Minus,
  Check,
  X,
  Smartphone,
  UserCheck,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGetMe, useAdminGetReferrals, useAdminResetDevice } from "@workspace/api-client-react";

// ─── Types ───────────────────────────────────────────────────────────────────

interface PlatformStats {
  creditsSold: number;
  creditsRealized: number;
  creditsRefunded: number;
  creditsBonus: number;
  activeUsers: number;
  totalBookings: number;
  totalFacilities: number;
  conversionRate: number;
  grossGmvInr: number;
}

interface FinancialReport {
  creditsSold: number;
  creditsRealized: number;
  creditsRefunded: number;
  creditsBonus: number;
  totalUsers: number;
  totalRevenue: number;
}

interface UserRecord {
  id: string;
  phone: string;
  fullName: string;
  role: string;
  isSuperAdmin: boolean;
  createdAt: string;
  lastLoginAt:  string | null;
  lastLoginLat: number | null;
  lastLoginLon: number | null;
  balance: number | null;
  bonusBalance: number | null;
}

interface FacilityRecord {
  id: string;
  name: string;
  type: string;
  city: string;
  address: string;
  baseCreditCost: number;
  ownerId: string;
  ownerPhone?: string | null;
}

interface BookingAnalytic {
  facilityId: string;
  facilityName: string;
  facilityType: string;
  city: string;
  totalSlots: number;
  totalBooked: number;
  totalAttended: number;
  totalCancelled: number;
  occupancyRate: number;
}

interface SlotDrillDown {
  slotId: string;
  startTime: string;
  endTime: string;
  totalCapacity: number;
  creditCost: number;
  booked: number;
  attended: number;
  cancelled: number;
  creditsEarned: number;
}

interface FacilityDrillDown {
  facilityId: string;
  facilityName: string;
  facilityType: string;
  city: string;
  address: string;
  baseCreditCost: number;
  ownerPhone?: string | null;
  totalSlots: number;
  totalBooked: number;
  totalAttended: number;
  totalCancelled: number;
  totalCreditsEarned: number;
  slots: SlotDrillDown[];
}

// ─── Types ─ Financial Drill ──────────────────────────────────────────────────

interface LedgerEntry {
  id: string;
  userId: string;
  amount: number;
  type: string;
  balanceAfter: number;
  description: string;
  createdAt: string;
  userName: string | null;
  userPhone: string | null;
}

interface WalletEntry {
  userId: string;
  balance: number;
  bonusBalance: number;
  userName: string | null;
  userPhone: string | null;
  updatedAt: string;
}

// ─── Fetcher helpers ──────────────────────────────────────────────────────────

const BASE = () => import.meta.env.BASE_URL;

function usePlatformStats() {
  return useQuery<PlatformStats>({
    queryKey: ["platform-stats"],
    queryFn: async () => {
      const r = await fetch(`${BASE()}api/admin-panel/platform-stats`, { credentials: "include" });
      if (!r.ok) throw new Error("Failed");
      return r.json();
    },
    refetchInterval: 30_000,
  });
}

function useFinancialReport() {
  return useQuery<FinancialReport>({
    queryKey: ["financial-report"],
    queryFn: async () => {
      const r = await fetch(`${BASE()}api/admin-panel/financial-report`, { credentials: "include" });
      if (!r.ok) throw new Error("Failed");
      return r.json();
    },
    refetchInterval: 60_000,
  });
}

function useUserRegistry() {
  return useQuery<UserRecord[]>({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const r = await fetch(`${BASE()}api/admin-panel/users`, { credentials: "include" });
      if (!r.ok) throw new Error("Failed");
      return r.json();
    },
    refetchInterval: 30_000,
  });
}

function useFacilityRegistry() {
  return useQuery<FacilityRecord[]>({
    queryKey: ["admin-facilities"],
    queryFn: async () => {
      const r = await fetch(`${BASE()}api/admin-panel/facilities-registry`, { credentials: "include" });
      if (!r.ok) throw new Error("Failed");
      return r.json();
    },
    refetchInterval: 60_000,
  });
}

function useBookingAnalytics() {
  return useQuery<BookingAnalytic[]>({
    queryKey: ["admin-booking-analytics"],
    queryFn: async () => {
      const r = await fetch(`${BASE()}api/admin-panel/booking-analytics`, { credentials: "include" });
      if (!r.ok) throw new Error("Failed");
      return r.json();
    },
    refetchInterval: 30_000,
  });
}

function useLedgerEntries(type: string, enabled: boolean) {
  return useQuery<LedgerEntry[]>({
    queryKey: ["ledger-entries", type],
    queryFn: async () => {
      const r = await fetch(`${BASE()}api/admin-panel/ledger-entries?type=${type}&limit=50`, { credentials: "include" });
      if (!r.ok) throw new Error("Failed");
      return r.json();
    },
    enabled,
    staleTime: 30_000,
  });
}

function useTopWallets(enabled: boolean) {
  return useQuery<WalletEntry[]>({
    queryKey: ["top-wallets"],
    queryFn: async () => {
      const r = await fetch(`${BASE()}api/admin-panel/top-wallets?limit=20`, { credentials: "include" });
      if (!r.ok) throw new Error("Failed");
      return r.json();
    },
    enabled,
    staleTime: 30_000,
  });
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  accent,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
  onClick?: () => void;
}) {
  return (
    <Card
      className={`border-2 transition-all ${onClick ? "cursor-pointer hover:shadow-md hover:scale-[1.02]" : ""}`}
      style={{ borderColor: accent ?? "#9E9E9E" }}
      onClick={onClick}
    >
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
        <Icon className={`w-4 h-4 ${onClick ? "text-gray-500" : "text-muted-foreground"}`} />
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold">{value}</div>
        {sub && (
          <p className="text-xs text-muted-foreground mt-1">
            {sub}
            {onClick && <span className="ml-1 text-gray-400">→ click to drill down</span>}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

const ROLE_COLORS: Record<string, string> = {
  USER:      "bg-blue-100 text-blue-800",
  PARTNER:   "bg-orange-100 text-orange-800",
  ADMIN:     "bg-gray-200 text-gray-800",
  MARKETING: "bg-yellow-100 text-yellow-800",
};

const VALID_ROLES = ["USER", "PARTNER", "ADMIN", "MARKETING"] as const;
type Role = typeof VALID_ROLES[number];

type BalanceAction = { userId: string; mode: "add" | "sub" };

function UserRegistryTab({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const qc = useQueryClient();
  const { data, isLoading, isError } = useUserRegistry();
  const [changingId, setChangingId] = useState<string | null>(null);
  const [balanceAction, setBalanceAction] = useState<BalanceAction | null>(null);
  const [balanceAmount, setBalanceAmount] = useState("");
  const [balanceNote, setBalanceNote] = useState("");
  const [balanceError, setBalanceError] = useState("");

  const [resettingDeviceId, setResettingDeviceId] = useState<string | null>(null);

  const resetDevice = useAdminResetDevice({
    mutation: {
      onSuccess: () => {
        setResettingDeviceId(null);
        qc.invalidateQueries({ queryKey: ["admin-users"] });
      },
    },
  });

  const changeRole = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: string }) => {
      const r = await fetch(`${BASE()}api/admin-panel/users/${id}/role`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
        credentials: "include",
      });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    onSuccess: () => {
      setChangingId(null);
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
  });

  const adjustBalance = useMutation({
    mutationFn: async ({ id, amount, note }: { id: string; amount: number; note: string }) => {
      const r = await fetch(`${BASE()}api/admin-panel/users/${id}/adjust-balance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, note }),
        credentials: "include",
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({ error: "Failed" }));
        throw new Error((err as { error?: string }).error ?? "Failed");
      }
      return r.json();
    },
    onSuccess: () => {
      setBalanceAction(null);
      setBalanceAmount("");
      setBalanceNote("");
      setBalanceError("");
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (e: Error) => setBalanceError(e.message),
  });

  const resetBalance = useMutation({
    mutationFn: async ({ id, note }: { id: string; note?: string }) => {
      const r = await fetch(`${BASE()}api/admin-panel/users/${id}/reset-balance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
        credentials: "include",
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({ error: "Failed" }));
        throw new Error((err as { error?: string }).error ?? "Failed");
      }
      return r.json();
    },
    onSuccess: () => {
      setBalanceAction(null);
      setBalanceAmount("");
      setBalanceNote("");
      setBalanceError("");
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (e: Error) => setBalanceError(e.message),
  });

  const resetAllWallets = useMutation({
    mutationFn: async () => {
      const r = await fetch(`${BASE()}api/admin-panel/reset-all-wallets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: "Admin: system-wide wallet reset" }),
        credentials: "include",
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({ error: "Failed" }));
        throw new Error((err as { error?: string }).error ?? "Failed");
      }
      return r.json() as Promise<{ ok: boolean; usersReset: number }>;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-users"] }),
  });

  const submitBalance = (userId: string) => {
    const n = parseInt(balanceAmount, 10);
    if (!balanceAmount || isNaN(n) || n <= 0) {
      setBalanceError("Enter a positive whole number");
      return;
    }
    if (n > 100_000) {
      setBalanceError("Max ±1,00,000 per adjustment");
      return;
    }
    setBalanceError("");
    const signed = balanceAction?.mode === "sub" ? -n : n;
    adjustBalance.mutate({ id: userId, amount: signed, note: balanceNote || (signed > 0 ? "Admin credit adjustment" : "Admin credit deduction") });
  };

  if (isLoading) return <div className="text-center py-12 text-muted-foreground">Loading users…</div>;
  if (isError)
    return (
      <div className="flex items-center gap-3 p-4 bg-destructive/10 text-destructive rounded-lg">
        <AlertCircle className="w-5 h-5" />
        <span>Failed to load user registry</span>
      </div>
    );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-sm text-muted-foreground">
          {data?.length ?? 0} registered accounts
          {isSuperAdmin && " · Role changes & balance adjustments enabled"}
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-gray-100 rounded px-2 py-1">
            <Wallet className="w-3.5 h-3.5" />
            Balance = purchased credits &nbsp;|&nbsp; Bonus = welcome/promo credits
          </div>
          {isSuperAdmin && (
            <button
              disabled={resetAllWallets.isPending}
              onClick={() => {
                const nonZero = (data ?? []).filter((u) => (u.balance ?? 0) > 0 || (u.bonusBalance ?? 0) > 0);
                if (nonZero.length === 0) { alert("All wallets are already at zero."); return; }
                if (window.confirm(`Reset ALL wallets to zero for ${nonZero.length} user(s)? Both balance and bonus will be cleared. This cannot be undone.`)) {
                  resetAllWallets.mutate();
                }
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white text-xs rounded font-medium hover:bg-red-700 disabled:opacity-50"
            >
              <RotateCcw className="w-3 h-3" />
              {resetAllWallets.isPending ? "Resetting all…" : "Reset ALL Wallets"}
            </button>
          )}
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border border-gray-300">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-gray-700 text-xs uppercase tracking-wide">
            <tr>
              <th className="px-4 py-2 text-left">Name</th>
              <th className="px-4 py-2 text-left">Phone</th>
              <th className="px-4 py-2 text-left">Role</th>
              <th className="px-4 py-2 text-right">Balance</th>
              <th className="px-4 py-2 text-right">Bonus</th>
              <th className="px-4 py-2 text-left">Joined</th>
              <th className="px-4 py-2 text-left">Last Login</th>
              {isSuperAdmin && <th className="px-4 py-2 text-left">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {(data ?? []).map((u) => {
              const isBalanceOpen = balanceAction?.userId === u.id;
              return (
                <>
                  <tr key={u.id} className="bg-white hover:bg-gray-50">
                    <td className="px-4 py-2.5 font-medium">
                      {u.fullName}
                      {u.isSuperAdmin && (
                        <ShieldCheck className="inline w-3.5 h-3.5 ml-1 text-gray-600" />
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{u.phone}</td>
                    <td className="px-4 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${ROLE_COLORS[u.role] ?? "bg-gray-100 text-gray-700"}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-primary tabular-nums">
                      {u.balance !== null ? u.balance.toLocaleString("en-IN") : <span className="text-gray-400 font-normal">—</span>}
                      <span className="text-xs font-normal text-muted-foreground ml-0.5">Cr</span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-amber-600 tabular-nums">
                      {u.bonusBalance !== null ? u.bonusBalance.toLocaleString("en-IN") : <span className="text-gray-400 font-normal">—</span>}
                      <span className="text-xs font-normal text-muted-foreground ml-0.5">Cr</span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">
                      {new Date(u.createdAt).toLocaleDateString("en-IN")}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">
                      {u.lastLoginAt ? (
                        <div className="space-y-0.5">
                          <div>{new Date(u.lastLoginAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</div>
                          {u.lastLoginLat && u.lastLoginLon ? (
                            <a
                              href={`https://maps.google.com/?q=${u.lastLoginLat},${u.lastLoginLon}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-500 hover:underline font-mono"
                              title={`${u.lastLoginLat.toFixed(4)}, ${u.lastLoginLon.toFixed(4)}`}
                            >
                              📍 {u.lastLoginLat.toFixed(3)}, {u.lastLoginLon.toFixed(3)}
                            </a>
                          ) : (
                            <span className="text-gray-300">no coords</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                    {isSuperAdmin && (
                      <td className="px-4 py-2.5">
                        {u.isSuperAdmin ? (
                          <span className="text-xs text-muted-foreground italic">protected</span>
                        ) : (
                          <div className="flex items-center gap-2 flex-wrap">
                            {/* Role change */}
                            {changingId === u.id ? (
                              <div className="flex items-center gap-1">
                                <select
                                  className="text-xs border rounded px-1 py-0.5"
                                  defaultValue={u.role}
                                  onChange={(e) => changeRole.mutate({ id: u.id, role: e.target.value })}
                                >
                                  {VALID_ROLES.map((r) => (
                                    <option key={r} value={r}>{r}</option>
                                  ))}
                                </select>
                                <button
                                  className="text-xs text-muted-foreground hover:text-destructive"
                                  onClick={() => setChangingId(null)}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                className="text-xs font-medium text-gray-600 hover:text-primary flex items-center gap-1 border border-gray-300 rounded px-1.5 py-0.5"
                                onClick={() => { setChangingId(u.id); setBalanceAction(null); }}
                              >
                                <UserCog className="w-3 h-3" />
                                Role
                              </button>
                            )}
                            {/* Balance adjustment */}
                            <button
                              className={`text-xs font-medium flex items-center gap-1 border rounded px-1.5 py-0.5 transition-colors ${isBalanceOpen ? "bg-green-50 border-green-400 text-green-700" : "border-gray-300 text-gray-600 hover:text-primary"}`}
                              onClick={() => {
                                setChangingId(null);
                                setBalanceError("");
                                setBalanceAmount("");
                                setBalanceNote("");
                                setBalanceAction(isBalanceOpen ? null : { userId: u.id, mode: "add" });
                              }}
                            >
                              <Wallet className="w-3 h-3" />
                              Balance
                            </button>
                            {/* Device reset */}
                            <button
                              className="text-xs font-medium flex items-center gap-1 border border-gray-300 rounded px-1.5 py-0.5 text-gray-600 hover:text-orange-700 hover:border-orange-400 transition-colors disabled:opacity-50"
                              disabled={resetDevice.isPending && resettingDeviceId === u.id}
                              onClick={() => {
                                if (!confirm(`Clear device lock for ${u.fullName}?`)) return;
                                setResettingDeviceId(u.id);
                                resetDevice.mutate({ id: u.id });
                              }}
                            >
                              {resetDevice.isPending && resettingDeviceId === u.id
                                ? <Loader2 className="w-3 h-3 animate-spin" />
                                : <Smartphone className="w-3 h-3" />
                              }
                              Device
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                  {/* Inline balance adjustment panel */}
                  {isBalanceOpen && isSuperAdmin && (
                    <tr key={`${u.id}-balance`} className="bg-green-50 border-green-200">
                      <td colSpan={isSuperAdmin ? 7 : 6} className="px-4 py-3">
                        <div className="flex flex-wrap items-end gap-3">
                          <div className="flex flex-col gap-1">
                            <span className="text-xs font-medium text-gray-600">Adjust balance for <strong>{u.fullName}</strong> (current: {(u.balance ?? 0).toLocaleString("en-IN")} Cr)</span>
                            <div className="flex items-center gap-2">
                              <button
                                className={`flex items-center gap-1 px-2 py-1 text-xs rounded border font-medium transition-colors ${balanceAction.mode === "add" ? "bg-green-600 text-white border-green-600" : "border-gray-300 text-gray-600 hover:bg-gray-50"}`}
                                onClick={() => setBalanceAction({ userId: u.id, mode: "add" })}
                              >
                                <Plus className="w-3 h-3" /> Add
                              </button>
                              <button
                                className={`flex items-center gap-1 px-2 py-1 text-xs rounded border font-medium transition-colors ${balanceAction.mode === "sub" ? "bg-red-600 text-white border-red-600" : "border-gray-300 text-gray-600 hover:bg-gray-50"}`}
                                onClick={() => setBalanceAction({ userId: u.id, mode: "sub" })}
                              >
                                <Minus className="w-3 h-3" /> Deduct
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-col gap-1">
                            <label className="text-xs text-gray-500">Credits</label>
                            <input
                              type="number"
                              min={1}
                              max={100000}
                              placeholder="e.g. 500"
                              value={balanceAmount}
                              onChange={(e) => { setBalanceAmount(e.target.value); setBalanceError(""); }}
                              className="border border-gray-300 rounded px-2 py-1 text-sm w-28 focus:outline-none focus:border-gray-500"
                            />
                          </div>
                          <div className="flex flex-col gap-1 flex-1 min-w-[160px]">
                            <label className="text-xs text-gray-500">Note (optional)</label>
                            <input
                              type="text"
                              placeholder="Reason for adjustment…"
                              value={balanceNote}
                              onChange={(e) => setBalanceNote(e.target.value)}
                              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-gray-500"
                            />
                          </div>
                          <div className="flex items-end gap-2 flex-wrap">
                            <button
                              disabled={adjustBalance.isPending || resetBalance.isPending}
                              onClick={() => submitBalance(u.id)}
                              className="flex items-center gap-1 px-3 py-1.5 bg-gray-800 text-white text-xs rounded font-medium hover:bg-gray-700 disabled:opacity-50"
                            >
                              <Check className="w-3 h-3" />
                              {adjustBalance.isPending ? "Saving…" : "Apply"}
                            </button>
                            {(u.balance ?? 0) > 0 && (
                              <button
                                disabled={adjustBalance.isPending || resetBalance.isPending}
                                onClick={() => {
                                  if (window.confirm(`Reset ENTIRE balance (${(u.balance ?? 0).toLocaleString("en-IN")} Cr) AND bonus (${(u.bonusBalance ?? 0).toLocaleString("en-IN")} Cr) to zero for ${u.fullName}? This cannot be undone.`)) {
                                    resetBalance.mutate({ id: u.id, note: balanceNote || "Admin: balance reset to zero" });
                                  }
                                }}
                                className="flex items-center gap-1 px-3 py-1.5 bg-red-600 text-white text-xs rounded font-medium hover:bg-red-700 disabled:opacity-50"
                              >
                                <RotateCcw className="w-3 h-3" />
                                {resetBalance.isPending ? "Resetting…" : "Reset All to Zero"}
                              </button>
                            )}
                            <button
                              onClick={() => { setBalanceAction(null); setBalanceError(""); setBalanceAmount(""); }}
                              className="flex items-center gap-1 px-2 py-1.5 text-xs text-muted-foreground hover:text-destructive"
                            >
                              <X className="w-3 h-3" /> Cancel
                            </button>
                          </div>
                          {balanceError && (
                            <div className="w-full text-xs text-destructive flex items-center gap-1">
                              <AlertCircle className="w-3 h-3" /> {balanceError}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FacilityRegistryTab() {
  const { data, isLoading, isError } = useFacilityRegistry();

  if (isLoading) return <div className="text-center py-12 text-muted-foreground">Loading…</div>;
  if (isError)
    return (
      <div className="flex items-center gap-3 p-4 bg-destructive/10 text-destructive rounded-lg">
        <AlertCircle className="w-5 h-5" />
        <span>Failed to load facility registry</span>
      </div>
    );

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{data?.length ?? 0} onboarded partners</p>
      <div className="overflow-x-auto rounded-lg border border-gray-300">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-gray-700 text-xs uppercase tracking-wide">
            <tr>
              <th className="px-4 py-2 text-left">Name</th>
              <th className="px-4 py-2 text-left">Type</th>
              <th className="px-4 py-2 text-left">Mobile Number</th>
              <th className="px-4 py-2 text-left">Base Cost</th>
              <th className="px-4 py-2 text-left">City</th>
              <th className="px-4 py-2 text-left">Address</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {(data ?? []).map((f) => (
              <tr key={f.id} className="bg-white hover:bg-gray-50">
                <td className="px-4 py-2.5 font-medium">{f.name}</td>
                <td className="px-4 py-2.5">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                    f.type === "GYM"  ? "bg-orange-100 text-orange-800" :
                    f.type === "YOGA" ? "bg-violet-100 text-violet-800" :
                                        "bg-green-100 text-green-800"
                  }`}>
                    {f.type === "GYM" ? "Gym" : f.type === "YOGA" ? "Yoga" : "Club"}
                  </span>
                </td>
                <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                  {f.ownerPhone ?? <span className="text-gray-400 italic">—</span>}
                </td>
                <td className="px-4 py-2.5 font-semibold text-primary">{f.baseCreditCost} Cr</td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground">{f.city}</td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground truncate max-w-[200px]">{f.address}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FacilityDrillDownPanel({ facilityId }: { facilityId: string }) {
  const { data, isLoading, isError } = useQuery<FacilityDrillDown>({
    queryKey: ["facility-drill", facilityId],
    queryFn: async () => {
      const r = await fetch(`${BASE()}api/admin-panel/facility-drill/${facilityId}`, { credentials: "include" });
      if (!r.ok) throw new Error("Failed");
      return r.json();
    },
  });

  if (isLoading)
    return <div className="py-4 text-center text-xs text-muted-foreground">Loading details…</div>;
  if (isError || !data)
    return <div className="py-4 text-center text-xs text-red-500">Failed to load details</div>;

  const fmt = (d: string) => {
    const dt = new Date(d);
    return dt.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: true });
  };

  return (
    <div className="mt-3 border-t border-gray-200 pt-3 space-y-4">
      {/* Summary row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-center">
          <div className="text-lg font-bold text-orange-700">{data.totalBooked}</div>
          <div className="text-xs text-orange-600 mt-0.5">Total Booked</div>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
          <div className="text-lg font-bold text-green-700">{data.totalAttended}</div>
          <div className="text-xs text-green-600 mt-0.5">Attended</div>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-center">
          <div className="text-lg font-bold text-red-700">{data.totalCancelled}</div>
          <div className="text-xs text-red-600 mt-0.5">Cancelled</div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-center">
          <div className="text-lg font-bold text-amber-700 flex items-center justify-center gap-1">
            <Coins className="w-4 h-4" />{data.totalCreditsEarned}
          </div>
          <div className="text-xs text-amber-600 mt-0.5">Credits Earned</div>
        </div>
      </div>

      {/* Partner meta */}
      <div className="text-xs text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
        <span><span className="font-medium">Address:</span> {data.address}</span>
        {data.ownerPhone && <span><span className="font-medium">Owner:</span> {data.ownerPhone}</span>}
        <span><span className="font-medium">Base cost:</span> {data.baseCreditCost} Cr/slot</span>
      </div>

      {/* Slot breakdown table */}
      {data.slots.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 text-gray-600 uppercase tracking-wide">
              <tr>
                <th className="px-3 py-2 text-left">Slot</th>
                <th className="px-3 py-2 text-left">Time</th>
                <th className="px-3 py-2 text-center">Cap</th>
                <th className="px-3 py-2 text-center">Booked</th>
                <th className="px-3 py-2 text-center">Attended</th>
                <th className="px-3 py-2 text-center">Cancelled</th>
                <th className="px-3 py-2 text-right">Credits Earned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.slots.map((s, i) => (
                <tr key={s.slotId} className="bg-white hover:bg-gray-50">
                  <td className="px-3 py-2 text-muted-foreground">#{i + 1}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <div>{fmt(s.startTime)}</div>
                    <div className="text-gray-400">→ {fmt(s.endTime)}</div>
                  </td>
                  <td className="px-3 py-2 text-center text-muted-foreground">{s.totalCapacity}</td>
                  <td className="px-3 py-2 text-center">
                    <span className={`font-semibold ${s.booked > 0 ? "text-orange-700" : "text-gray-400"}`}>{s.booked}</span>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <span className={`font-semibold ${s.attended > 0 ? "text-green-700" : "text-gray-400"}`}>{s.attended}</span>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <span className={`font-semibold ${s.cancelled > 0 ? "text-red-600" : "text-gray-400"}`}>{s.cancelled}</span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    {s.creditsEarned > 0
                      ? <span className="font-bold text-amber-700">{s.creditsEarned} Cr</span>
                      : <span className="text-gray-400">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-gray-50 border-t border-gray-200 font-semibold">
              <tr>
                <td colSpan={3} className="px-3 py-2 text-xs text-muted-foreground">
                  {data.totalSlots} slot{data.totalSlots !== 1 ? "s" : ""}
                </td>
                <td className="px-3 py-2 text-center text-xs text-orange-700">{data.totalBooked}</td>
                <td className="px-3 py-2 text-center text-xs text-green-700">{data.totalAttended}</td>
                <td className="px-3 py-2 text-center text-xs text-red-600">{data.totalCancelled}</td>
                <td className="px-3 py-2 text-right text-xs text-amber-700">{data.totalCreditsEarned} Cr</td>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <div className="text-center py-4 text-xs text-muted-foreground">No slots created yet</div>
      )}
    </div>
  );
}

function BookingAnalyticsTab() {
  const { data, isLoading, isError } = useBookingAnalytics();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (isLoading) return <div className="text-center py-12 text-muted-foreground">Loading analytics…</div>;
  if (isError)
    return (
      <div className="flex items-center gap-3 p-4 bg-destructive/10 text-destructive rounded-lg">
        <AlertCircle className="w-5 h-5" />
        <span>Failed to load booking analytics</span>
      </div>
    );

  const sorted = [...(data ?? [])].sort((a, b) => b.totalBooked - a.totalBooked);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Partner-wise slot utilization — sorted by total bookings (trending first). Click any card to drill down.
      </p>
      <div className="space-y-3">
        {sorted.map((g) => {
          const pct = Math.round(g.occupancyRate * 100);
          const isOpen = expandedId === g.facilityId;
          return (
            <Card
              key={g.facilityId}
              className={`border transition-all cursor-pointer ${isOpen ? "border-orange-400 shadow-md" : "border-gray-300 hover:border-gray-400"}`}
              onClick={() => setExpandedId(isOpen ? null : g.facilityId)}
            >
              <CardContent className="pt-4 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <div className="font-semibold">{g.facilityName}</div>
                    <div className="text-xs text-muted-foreground">
                      {g.facilityType === "GYM" ? "Gym" : g.facilityType === "YOGA" ? "Yoga" : "Club"} · {g.city}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex gap-3 text-xs font-medium">
                      <span className="text-orange-700 font-bold">{g.totalBooked} booked</span>
                      <span className="text-green-700">{g.totalAttended} attended</span>
                      <span className="text-red-600">{g.totalCancelled} cancelled</span>
                    </div>
                    <span className="text-gray-400 ml-1">
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Occupancy ({g.totalBooked}/{g.totalSlots} slots)</span>
                    <span className="font-semibold">{pct}%</span>
                  </div>
                  <Progress value={pct} className="h-2" />
                </div>
                {isOpen && <FacilityDrillDownPanel facilityId={g.facilityId} />}
              </CardContent>
            </Card>
          );
        })}
        {sorted.length === 0 && (
          <div className="text-center py-12 text-muted-foreground text-sm">No facility data yet</div>
        )}
      </div>
    </div>
  );
}

// ── Ledger drill-down panel ───────────────────────────────────────────────────
const LEDGER_COLORS: Record<string, string> = {
  TOPUP:   "bg-blue-50 text-blue-800 border-blue-200",
  BOOKING: "bg-orange-50 text-orange-800 border-orange-200",
  REFUND:  "bg-red-50 text-red-700 border-red-200",
  BONUS:   "bg-amber-50 text-amber-800 border-amber-200",
};

function LedgerDrillPanel({ type, label }: { type: string; label: string }) {
  const { data, isLoading, isError } = useLedgerEntries(type, true);
  const fmt = (d: string) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit", hour12: true });

  return (
    <div className="border-t border-gray-200 pt-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">{label} — Recent 50 transactions</p>
        {data && <span className="text-xs text-muted-foreground">{data.length} entr{data.length === 1 ? "y" : "ies"}</span>}
      </div>
      {isLoading && <div className="text-center py-6 text-xs text-muted-foreground">Loading…</div>}
      {isError  && <div className="text-center py-4 text-xs text-red-500">Failed to load entries</div>}
      {data && data.length === 0 && (
        <div className="text-center py-6 text-xs text-muted-foreground">No {label.toLowerCase()} transactions yet</div>
      )}
      {data && data.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 text-gray-600 uppercase tracking-wide">
              <tr>
                <th className="px-3 py-2 text-left">User</th>
                <th className="px-3 py-2 text-left">Phone</th>
                <th className="px-3 py-2 text-right">Amount</th>
                <th className="px-3 py-2 text-right">Balance After</th>
                <th className="px-3 py-2 text-left">Note</th>
                <th className="px-3 py-2 text-left">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.map((e) => (
                <tr key={e.id} className="bg-white hover:bg-gray-50">
                  <td className="px-3 py-2 font-medium">{e.userName ?? <span className="text-gray-400 italic">Unknown</span>}</td>
                  <td className="px-3 py-2 font-mono text-muted-foreground">{e.userPhone ?? "—"}</td>
                  <td className="px-3 py-2 text-right">
                    <span className={`px-1.5 py-0.5 rounded border text-xs font-semibold ${LEDGER_COLORS[e.type] ?? "bg-gray-100 text-gray-700 border-gray-200"}`}>
                      {e.amount > 0 ? "+" : ""}{e.amount.toLocaleString("en-IN")} Cr
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{e.balanceAfter.toLocaleString("en-IN")} Cr</td>
                  <td className="px-3 py-2 text-muted-foreground max-w-[180px] truncate">{e.description || "—"}</td>
                  <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{fmt(e.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function WalletDrillPanel() {
  const { data, isLoading, isError } = useTopWallets(true);
  const fmt = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" });

  return (
    <div className="border-t border-gray-200 pt-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Unrealized Float — Top Wallets by Balance</p>
        {data && <span className="text-xs text-muted-foreground">{data.length} wallets</span>}
      </div>
      {isLoading && <div className="text-center py-6 text-xs text-muted-foreground">Loading…</div>}
      {isError  && <div className="text-center py-4 text-xs text-red-500">Failed to load wallets</div>}
      {data && data.length === 0 && (
        <div className="text-center py-6 text-xs text-muted-foreground">No wallets found</div>
      )}
      {data && data.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 text-gray-600 uppercase tracking-wide">
              <tr>
                <th className="px-3 py-2 text-left">User</th>
                <th className="px-3 py-2 text-left">Phone</th>
                <th className="px-3 py-2 text-right">Balance</th>
                <th className="px-3 py-2 text-right">Bonus</th>
                <th className="px-3 py-2 text-right">Total Float</th>
                <th className="px-3 py-2 text-left">Last Activity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.map((w, i) => (
                <tr key={w.userId} className="bg-white hover:bg-gray-50">
                  <td className="px-3 py-2 font-medium">
                    {i === 0 && <span className="mr-1">🏆</span>}
                    {w.userName ?? <span className="text-gray-400 italic">Unknown</span>}
                  </td>
                  <td className="px-3 py-2 font-mono text-muted-foreground">{w.userPhone ?? "—"}</td>
                  <td className="px-3 py-2 text-right font-semibold text-primary tabular-nums">{w.balance.toLocaleString("en-IN")} Cr</td>
                  <td className="px-3 py-2 text-right font-semibold text-amber-600 tabular-nums">{w.bonusBalance.toLocaleString("en-IN")} Cr</td>
                  <td className="px-3 py-2 text-right font-bold tabular-nums">{(w.balance + w.bonusBalance).toLocaleString("en-IN")} Cr</td>
                  <td className="px-3 py-2 text-muted-foreground">{fmt(w.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

type FinDrillKey = "topup" | "realized" | "float" | "refund" | "bonus" | "gmv" | null;

function FinancialReportTab({ onNavigate, isSuperAdmin }: { onNavigate: (tab: TabId) => void; isSuperAdmin: boolean }) {
  const { data, isLoading, isError, refetch } = useFinancialReport();
  const [expanded, setExpanded] = useState<FinDrillKey>(null);
  const qc = useQueryClient();

  const fullReset = useMutation({
    mutationFn: async () => {
      const r = await fetch(`${BASE()}api/admin-panel/full-reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({ error: "Failed" }));
        throw new Error((err as { error?: string }).error ?? "Failed");
      }
      return r.json();
    },
    onSuccess: () => {
      refetch();
      qc.invalidateQueries({ queryKey: ["admin-users"] });
      qc.invalidateQueries({ queryKey: ["financial-report"] });
    },
  });

  const toggle = (key: FinDrillKey) => setExpanded((prev) => (prev === key ? null : key));

  const unrealized = data ? data.creditsSold - data.creditsRealized : 0;
  const realizationPct =
    data && data.creditsSold > 0 ? Math.round((data.creditsRealized / data.creditsSold) * 100) : 0;

  if (isError)
    return (
      <div className="flex items-center gap-3 p-4 bg-destructive/10 text-destructive rounded-lg">
        <AlertCircle className="w-5 h-5" />
        <span>Failed to load financial report</span>
      </div>
    );

  const fmt = (n: number) => n.toLocaleString("en-IN");

  const cellCls = (key: FinDrillKey) =>
    `flex-1 text-center rounded-lg p-4 cursor-pointer transition-all border-2 ${
      expanded === key
        ? "border-gray-700 bg-white shadow-md"
        : "border-transparent bg-gray-100 hover:border-gray-400 hover:bg-white hover:shadow-sm"
    }`;

  return (
    <div className="space-y-6">
      {/* ── Super Admin: Full Reset ── */}
      {isSuperAdmin && (
        <div className="flex items-center justify-between p-3 bg-red-50 border border-red-200 rounded-lg">
          <div>
            <p className="text-sm font-semibold text-red-800">Full Financial Reset</p>
            <p className="text-xs text-red-600">Clears ALL ledger entries and resets every wallet to zero. Irreversible.</p>
          </div>
          <button
            disabled={fullReset.isPending}
            onClick={() => {
              if (window.confirm("FULL RESET: This will permanently delete ALL credit ledger entries and set ALL wallet balances to zero.\n\nThis cannot be undone. Are you absolutely sure?")) {
                fullReset.mutate();
              }
            }}
            className="flex items-center gap-1.5 px-4 py-2 bg-red-600 text-white text-xs font-bold rounded hover:bg-red-700 disabled:opacity-50 shrink-0 ml-4"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {fullReset.isPending ? "Resetting…" : "Reset to Zero"}
          </button>
        </div>
      )}

      {/* ── Big summary card — each column is clickable ── */}
      <Card className="border-2 border-gray-400 bg-gray-50">
        <CardContent className="pt-6 space-y-4">
          <div className="flex gap-3 flex-wrap">
            {/* Credits Sold */}
            <div className={cellCls("topup")} onClick={() => toggle("topup")}>
              <div className="text-2xl font-bold">{isLoading ? "—" : fmt(data?.creditsSold ?? 0)}</div>
              <div className="text-xs text-muted-foreground mt-1">Credits Sold (Top-up)</div>
              {expanded === "topup"
                ? <div className="text-xs text-gray-500 mt-1">▲ collapse</div>
                : <div className="text-xs text-gray-400 mt-1">click for ledger →</div>}
            </div>
            {/* Credits Realized */}
            <div className={cellCls("realized")} onClick={() => toggle("realized")}>
              <div className="text-2xl font-bold text-green-700">{isLoading ? "—" : fmt(data?.creditsRealized ?? 0)}</div>
              <div className="text-xs text-muted-foreground mt-1">Credits Realized</div>
              {expanded === "realized"
                ? <div className="text-xs text-gray-500 mt-1">▲ collapse</div>
                : <div className="text-xs text-gray-400 mt-1">click for bookings →</div>}
            </div>
            {/* Unrealized Float */}
            <div className={cellCls("float")} onClick={() => toggle("float")}>
              <div className="text-2xl font-bold text-amber-700">{isLoading ? "—" : fmt(unrealized)}</div>
              <div className="text-xs text-muted-foreground mt-1">Unrealized Float</div>
              {expanded === "float"
                ? <div className="text-xs text-gray-500 mt-1">▲ collapse</div>
                : <div className="text-xs text-gray-400 mt-1">click for top wallets →</div>}
            </div>
          </div>
          {/* Realization rate */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Realization rate</span>
              <span className="font-semibold">{realizationPct}%</span>
            </div>
            <Progress value={realizationPct} className="h-2" />
          </div>
          {/* Inline drill panels inside the big card */}
          {expanded === "topup"    && <LedgerDrillPanel type="TOPUP"   label="Credits Sold" />}
          {expanded === "realized" && <LedgerDrillPanel type="BOOKING" label="Credits Realized" />}
          {expanded === "float"    && <WalletDrillPanel />}
        </CardContent>
      </Card>

      {/* ── 4 smaller stat cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          icon={RotateCcw}
          label="Credits Refunded"
          value={isLoading ? "—" : fmt(data?.creditsRefunded ?? 0)}
          sub="from cancellations"
          accent="#9E9E9E"
          onClick={() => toggle("refund")}
        />
        <StatCard
          icon={Gift}
          label="Bonus Credits"
          value={isLoading ? "—" : fmt(data?.creditsBonus ?? 0)}
          sub="welcome & promo"
          accent="#9E9E9E"
          onClick={() => toggle("bonus")}
        />
        <StatCard
          icon={IndianRupee}
          label="Gross GMV (₹)"
          value={isLoading ? "—" : `₹${fmt(data?.totalRevenue ?? 0)}`}
          sub="1 credit = ₹10"
          accent="#9E9E9E"
          onClick={() => toggle("gmv")}
        />
        <StatCard
          icon={Users}
          label="Total Users"
          value={isLoading ? "—" : (data?.totalUsers ?? 0)}
          sub="cumulative accounts"
          accent="#9E9E9E"
          onClick={() => onNavigate("users")}
        />
      </div>

      {/* Drill-down panels for the 4 stat cards */}
      {expanded === "refund" && (
        <Card className="border border-red-200 bg-red-50/40">
          <CardContent className="pt-4">
            <LedgerDrillPanel type="REFUND" label="Credits Refunded" />
          </CardContent>
        </Card>
      )}
      {expanded === "bonus" && (
        <Card className="border border-amber-200 bg-amber-50/40">
          <CardContent className="pt-4">
            <LedgerDrillPanel type="BONUS" label="Bonus Credits" />
          </CardContent>
        </Card>
      )}
      {expanded === "gmv" && (
        <Card className="border border-gray-300 bg-gray-50">
          <CardContent className="pt-4">
            <LedgerDrillPanel type="TOPUP" label="Gross GMV — Top-up Transactions" />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function OverviewTab({ onNavigate }: { onNavigate: (tab: TabId) => void }) {
  const { data, isLoading, isError } = usePlatformStats();
  const { data: referrals } = useAdminGetReferrals();

  const totalReferrals   = referrals?.length ?? 0;
  const awardedReferrals = referrals?.filter((r) => r.rewardStatus === "AWARDED").length ?? 0;
  const referralCredits  = awardedReferrals * 20;

  const unrealized = data ? data.creditsSold - data.creditsRealized : 0;
  const realizationPct =
    data && data.creditsSold > 0 ? Math.round((data.creditsRealized / data.creditsSold) * 100) : 0;

  return (
    <div className="space-y-8">
      {isError && (
        <div className="flex items-center gap-3 p-4 bg-destructive/10 text-destructive rounded-lg">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>Unable to load platform stats.</span>
        </div>
      )}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <BarChart3 className="w-5 h-5" />Credits Sold vs. Realized
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card
            className="border-2 border-gray-500 bg-gray-100 cursor-pointer hover:shadow-md hover:scale-[1.01] transition-all"
            onClick={() => onNavigate("finance")}
            title="View full Financial Report"
          >
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">Credits Sold</span>
                <span className="text-2xl font-bold">{isLoading ? "—" : (data?.creditsSold ?? 0).toLocaleString("en-IN")}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">Credits Realized</span>
                <span className="text-2xl font-bold text-green-700">{isLoading ? "—" : (data?.creditsRealized ?? 0).toLocaleString("en-IN")}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">Unrealized Float</span>
                <span className="text-2xl font-bold text-amber-700">{isLoading ? "—" : unrealized.toLocaleString("en-IN")}</span>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Realization rate</span>
                  <span className="font-semibold">{realizationPct}% &nbsp;·&nbsp; click for full report →</span>
                </div>
                <Progress value={realizationPct} className="h-2" />
              </div>
            </CardContent>
          </Card>
          <div className="grid grid-cols-2 gap-4 content-start">
            <StatCard icon={RotateCcw}   label="Refunded"       value={isLoading ? "—" : (data?.creditsRefunded ?? 0).toLocaleString("en-IN")} sub="from cancellations" accent="#9E9E9E" onClick={() => onNavigate("finance")} />
            <StatCard icon={Gift}        label="Bonus Credits"   value={isLoading ? "—" : (data?.creditsBonus ?? 0).toLocaleString("en-IN")}    sub="promo & welcome"    accent="#9E9E9E" onClick={() => onNavigate("finance")} />
            <StatCard icon={TrendingUp}  label="Conversion"      value={isLoading ? "—" : `${Math.round((data?.conversionRate ?? 0) * 100)}%`}  sub="sold → realized"    accent="#9E9E9E" onClick={() => onNavigate("finance")} />
            <StatCard icon={IndianRupee} label="Gross GMV (₹)"   value={isLoading ? "—" : `₹${(data?.grossGmvInr ?? 0).toLocaleString("en-IN")}`} sub="1 credit = ₹10"  accent="#9E9E9E" onClick={() => onNavigate("finance")} />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2"><BarChart3 className="w-5 h-5" />Operational Health</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard icon={Users}     label="Registered Users"  value={isLoading ? "—" : (data?.activeUsers ?? 0)}      sub="cumulative accounts"  accent="#616161" onClick={() => onNavigate("users")} />
          <StatCard icon={Calendar}  label="Total Bookings"    value={isLoading ? "—" : (data?.totalBookings ?? 0)}    sub="all time"             accent="#616161" onClick={() => onNavigate("analytics")} />
          <StatCard icon={Building2} label="Listed Facilities" value={isLoading ? "—" : (data?.totalFacilities ?? 0)} sub="gyms & yoga studios"  accent="#616161" onClick={() => onNavigate("facilities")} />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <UserCheck className="w-5 h-5" />Reference Points
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard icon={UserCheck}    label="Total Referrals"     value={totalReferrals}   sub="invite chain"           accent="#616161" />
          <StatCard icon={UserCheck}    label="Rewards Awarded"     value={awardedReferrals} sub="both sides credited"    accent="#616161" />
          <StatCard icon={Coins}        label="Credits Via Referral" value={`${referralCredits} Cr`} sub="₹10 per credit"  accent="#616161" />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Phase 1 Pilot Checklist</h2>
        <Card className="border border-gray-400">
          <CardContent className="pt-4 space-y-3">
            {[
              { done: true,  label: "Credit wallet (buy & spend Bharat Credits)" },
              { done: true,  label: "Facility search with Haversine proximity (5 km radius)" },
              { done: true,  label: "Atomic booking with SQL row locks (no double-book)" },
              { done: true,  label: "Cancel + refund flow" },
              { done: true,  label: "Rotating mock TOTP check-in QR (30 s window)" },
              { done: true,  label: "Partner earnings & payout dashboard" },
              { done: true,  label: "In-app partner notification inbox" },
              { done: true,  label: "RBAC with Super Admin & role assignment" },
              { done: true,  label: "Referral program with device fingerprint fraud prevention" },
              { done: false, label: "Payment gateway integration (Razorpay / Cashfree)" },
              { done: false, label: "Real OTP via SMS (Twilio / MSG91)" },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3 text-sm">
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${item.done ? "bg-green-600 text-white" : "bg-gray-300 text-gray-600"}`}>
                  {item.done ? "✓" : "○"}
                </span>
                <span className={item.done ? "text-foreground" : "text-muted-foreground"}>{item.label}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const TABS = [
  { id: "overview",    label: "Overview",           icon: BarChart3   },
  { id: "users",       label: "User Registry",      icon: Users       },
  { id: "facilities",  label: "Partner Registry",   icon: Dumbbell    },
  { id: "analytics",   label: "Partner Analytics",  icon: Calendar    },
  { id: "finance",     label: "Financial Report",   icon: IndianRupee },
] as const;

type TabId = typeof TABS[number]["id"];

export default function AdminPanelPage() {
  const { data } = useGetMe();
  const isSuperAdmin = (data as { user?: { isSuperAdmin?: boolean } } | undefined)?.user?.isSuperAdmin ?? false;
  const [activeTab, setActiveTab] = useState<TabId>("overview");

  return (
    <div className="container max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Control Tower</h1>
          <p className="text-muted-foreground mt-1">
            Platform-wide visibility — RKS GYM Pilot
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isSuperAdmin && (
            <Badge className="bg-gray-700 text-white text-xs">
              <ShieldCheck className="w-3 h-3 mr-1" />
              Super Admin
            </Badge>
          )}
          <Badge variant="outline" className="text-xs border-gray-400 text-gray-700">
            Phase 1 · Live
          </Badge>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 overflow-x-auto border-b border-gray-300 pb-0">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
              activeTab === id
                ? "border-gray-700 text-gray-900"
                : "border-transparent text-muted-foreground hover:text-gray-700"
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div>
        {activeTab === "overview"   && <OverviewTab onNavigate={setActiveTab} />}
        {activeTab === "users"      && <UserRegistryTab isSuperAdmin={isSuperAdmin} />}
        {activeTab === "facilities" && <FacilityRegistryTab />}
        {activeTab === "analytics"  && <BookingAnalyticsTab />}
        {activeTab === "finance"    && <FinancialReportTab onNavigate={setActiveTab} isSuperAdmin={isSuperAdmin} />}
      </div>
    </div>
  );
}
