import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import AdminSupportDesk from "@/components/admin-support-desk";
import AdminPrivacyTab from "@/components/admin-privacy-tab";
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
  FileDown,
  Receipt,
  Scale,
  ArrowRightLeft,
  Percent,
  LifeBuoy,
  Lock,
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
                <Fragment key={u.id}>
                  <tr className="bg-white hover:bg-gray-50">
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
                </Fragment>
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

// ─── Financial Audit Tab ─────────────────────────────────────────────────────

type AuditSummary = {
  totalTopupCredits: number; totalTopupInr: number;
  totalBookingCredits: number; totalRefundCredits: number;
  totalBonusCredits: number; totalReferralCredits: number;
  netRealizedCredits: number; netRealizedInr: number;
  userFloat: number; userFloatInr: number;
  pendingPayoutsCredits: number; pendingPayoutsInr: number;
  paidOutCredits: number; paidOutInr: number;
  platformCommissionCredits: number; platformCommissionInr: number;
  platformGstCredits: number; platformGstInr: number;
  platformNetRevenueCredits: number; platformNetRevenueInr: number;
  commissionRate: number; gstRate: number;
};

type PartnerSettlement = {
  userId: string; fullName: string; phone: string;
  facilityCount: number; bookingCount: number;
  grossCredits: number; grossInr: number;
  commissionCredits: number; commissionInr: number;
  gstCredits: number; gstInr: number;
  netPayableCredits: number; netPayableInr: number;
  paidOutCredits: number; paidOutInr: number;
  pendingCredits: number; pendingInr: number;
  availableForPayout: number;
};

type AuditLedgerEntry = {
  id: string; createdAt: string; type: string; description: string;
  amount: number; amountInr: number; debitAccount: string; creditAccount: string;
  refId: string | null; userId: string; userName: string; userPhone: string; balanceAfter: number;
};

type ReferralBreakdown = {
  referrerId: string; referrerName: string; referrerPhone: string; referralCode: string | null;
  referreeCount: number; awardedCount: number; creditsIssued: number;
  referrees: { name: string; phone: string; status: string; date: string }[];
};

const LEDGER_TYPE_COLOR: Record<string, string> = {
  TOPUP:          "bg-green-100 text-green-800",
  BOOKING:        "bg-blue-100 text-blue-800",
  REFUND:         "bg-amber-100 text-amber-800",
  BONUS:          "bg-purple-100 text-purple-800",
  REFERRAL_BONUS: "bg-pink-100 text-pink-800",
};

function fmt(n: number) { return `₹${n.toLocaleString("en-IN")}`; }
function fmtCr(n: number) { return `${n.toLocaleString("en-IN")} Cr`; }

type PayDialog = { open: boolean; partner: PartnerSettlement | null; amount: string; error: string };

function FinancialAuditTab() {
  const [ledgerPage, setLedgerPage] = useState(1);
  const [showReferrees, setShowReferrees] = useState<string | null>(null);
  const [payDialog, setPayDialog] = useState<PayDialog>({ open: false, partner: null, amount: "", error: "" });
  const queryClient = useQueryClient();

  const settlePartnerMutation = useMutation({
    mutationFn: (body: { partnerUserId: string; amountCredits: number }) =>
      fetch("/api/audit/settle-partner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "Failed to settle payout");
        return data;
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["audit-settlements"] });
      queryClient.invalidateQueries({ queryKey: ["audit-summary"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
      setPayDialog({ open: false, partner: null, amount: "", error: "" });
    },
    onError: (err: Error) => {
      setPayDialog((d) => ({ ...d, error: err.message }));
    },
  });

  function openPayDialog(s: PartnerSettlement) {
    setPayDialog({ open: true, partner: s, amount: String(s.pendingCredits), error: "" });
  }
  function closePayDialog() {
    if (settlePartnerMutation.isPending) return;
    setPayDialog({ open: false, partner: null, amount: "", error: "" });
  }
  function submitPay() {
    if (!payDialog.partner) return;
    const credits = parseInt(payDialog.amount, 10);
    if (!credits || credits < 1) {
      setPayDialog((d) => ({ ...d, error: "Enter a valid credit amount (≥ 1)" }));
      return;
    }
    settlePartnerMutation.mutate({ partnerUserId: payDialog.partner.userId, amountCredits: credits });
  }

  const { data: summary, isLoading: summaryLoading } = useQuery<AuditSummary>({
    queryKey: ["audit-summary"],
    queryFn: () => fetch("/api/audit/summary").then((r) => r.json()),
  });

  const { data: settlements, isLoading: settlementsLoading } = useQuery<PartnerSettlement[]>({
    queryKey: ["audit-settlements"],
    queryFn: () => fetch("/api/audit/partner-settlements").then((r) => r.json()),
  });

  const { data: ledger, isLoading: ledgerLoading } = useQuery<{ total: number; page: number; limit: number; entries: AuditLedgerEntry[] }>({
    queryKey: ["audit-ledger", ledgerPage],
    queryFn: () => fetch(`/api/audit/ledger?page=${ledgerPage}&limit=20`).then((r) => r.json()),
  });

  const { data: referrals, isLoading: referralsLoading } = useQuery<ReferralBreakdown[]>({
    queryKey: ["audit-referrals"],
    queryFn: () => fetch("/api/audit/referral-breakdown").then((r) => r.json()),
  });

  const totalLedgerPages = ledger ? Math.ceil(ledger.total / ledger.limit) : 1;

  return (
    <div className="space-y-8">
      {/* Header + Export */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Receipt className="w-5 h-5 text-gray-700" />
            Financial Audit & Settlement Engine
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Commission: 25% platform fee · GST: 18% on commission · ₹10 = 1 Bharat Credit
          </p>
        </div>
        <a
          href="/api/audit/export.csv"
          download
          className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-lg text-sm font-medium hover:bg-gray-700 transition-colors"
        >
          <FileDown className="w-4 h-4" />
          Export Audit CSV
        </a>
      </div>

      {/* Summary Cards */}
      {summaryLoading ? (
        <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" />Loading summary…</div>
      ) : summary ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="border-green-200 bg-green-50">
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground">Total GMV (User Payments)</p>
                <p className="text-2xl font-bold text-green-700">{fmt(summary.totalTopupInr)}</p>
                <p className="text-xs text-muted-foreground">{fmtCr(summary.totalTopupCredits)} purchased</p>
              </CardContent>
            </Card>
            <Card className="border-blue-200 bg-blue-50">
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground">Credits Realized (Bookings)</p>
                <p className="text-2xl font-bold text-blue-700">{fmt(summary.netRealizedInr)}</p>
                <p className="text-xs text-muted-foreground">{fmtCr(summary.netRealizedCredits)} net (−refunds)</p>
              </CardContent>
            </Card>
            <Card className="border-amber-200 bg-amber-50">
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground">User Float (Unspent)</p>
                <p className="text-2xl font-bold text-amber-700">{fmt(summary.userFloatInr)}</p>
                <p className="text-xs text-muted-foreground">{fmtCr(summary.userFloat)} held in wallets</p>
              </CardContent>
            </Card>
            <Card className="border-purple-200 bg-purple-50">
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground">Platform Net Revenue</p>
                <p className="text-2xl font-bold text-purple-700">{fmt(summary.platformNetRevenueInr)}</p>
                <p className="text-xs text-muted-foreground">After 25% commission – GST</p>
              </CardContent>
            </Card>
          </div>

          {/* Commission Breakdown Panel */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Percent className="w-4 h-4" /> Commission & Tax Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Gross Realized</p>
                  <p className="text-3xl font-bold">{fmt(summary.netRealizedInr)}</p>
                  <p className="text-sm text-muted-foreground">{fmtCr(summary.netRealizedCredits)}</p>
                </div>
                <div className="space-y-2 border-l pl-6">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Platform Commission (25%)</span>
                    <span className="font-semibold text-red-600">−{fmt(summary.platformCommissionInr)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">GST on Commission (18%)</span>
                    <span className="font-semibold text-red-600">−{fmt(summary.platformGstInr)}</span>
                  </div>
                  <div className="border-t pt-2 flex justify-between text-sm font-bold">
                    <span>Net to Partners</span>
                    <span className="text-green-700">{fmt(summary.netRealizedInr - summary.platformCommissionInr - summary.platformGstInr)}</span>
                  </div>
                </div>
                <div className="space-y-2 border-l pl-6">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Pending Payouts</span>
                    <span className="font-semibold text-amber-600">{fmt(summary.pendingPayoutsInr)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Paid Out</span>
                    <span className="font-semibold text-green-600">{fmt(summary.paidOutInr)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Bonus Credits Issued</span>
                    <span className="font-semibold text-purple-600">{fmtCr(summary.totalBonusCredits + summary.totalReferralCredits)}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}

      {/* Pay Partner Dialog */}
      {payDialog.open && payDialog.partner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-green-600" />
                Pay Partner
              </h3>
              <button onClick={closePayDialog} className="text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-muted/40 rounded-lg p-3 space-y-1 text-sm">
              <p className="font-semibold text-base">{payDialog.partner.fullName}</p>
              <p className="text-muted-foreground">{payDialog.partner.phone}</p>
              <div className="flex items-center justify-between pt-1 border-t mt-2">
                <span className="text-muted-foreground">Pending payable</span>
                <span className="font-bold text-amber-600">{fmt(payDialog.partner.pendingInr)} ({payDialog.partner.pendingCredits} Cr)</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Credits to pay</label>
              <Input
                type="number"
                min={1}
                max={payDialog.partner.pendingCredits}
                value={payDialog.amount}
                onChange={(e) => setPayDialog((d) => ({ ...d, amount: e.target.value, error: "" }))}
                placeholder="Enter credits"
                disabled={settlePartnerMutation.isPending}
              />
              {payDialog.amount && parseInt(payDialog.amount, 10) > 0 && (
                <p className="text-xs text-muted-foreground">
                  = {fmt(parseInt(payDialog.amount, 10) * 10)} (₹10 per credit) — will be deducted from your wallet
                </p>
              )}
              {payDialog.error && (
                <p className="text-xs text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />{payDialog.error}
                </p>
              )}
            </div>

            <div className="flex gap-3 pt-1">
              <Button
                variant="outline"
                className="flex-1"
                onClick={closePayDialog}
                disabled={settlePartnerMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                onClick={submitPay}
                disabled={settlePartnerMutation.isPending || !payDialog.amount}
              >
                {settlePartnerMutation.isPending ? (
                  <><Loader2 className="w-4 h-4 animate-spin mr-1" />Paying…</>
                ) : (
                  <><Check className="w-4 h-4 mr-1" />Confirm Pay</>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Partner Settlement Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Scale className="w-4 h-4" /> Partner Settlements
            <span className="ml-auto text-xs text-muted-foreground font-normal">Net = Gross − 25% Commission − 18% GST on Commission</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {settlementsLoading ? (
            <div className="p-4 flex items-center gap-2 text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" />Loading settlements…</div>
          ) : settlements && settlements.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="px-4 py-3 text-left font-semibold">Partner</th>
                    <th className="px-4 py-3 text-center font-semibold">Facilities</th>
                    <th className="px-4 py-3 text-center font-semibold">Bookings</th>
                    <th className="px-4 py-3 text-right font-semibold text-gray-700">Gross (₹)</th>
                    <th className="px-4 py-3 text-right font-semibold text-red-600">Commission 25%</th>
                    <th className="px-4 py-3 text-right font-semibold text-red-500">GST 18%</th>
                    <th className="px-4 py-3 text-right font-semibold text-green-700">Net Payable (₹)</th>
                    <th className="px-4 py-3 text-right font-semibold">Paid Out</th>
                    <th className="px-4 py-3 text-right font-semibold text-amber-600">Pending</th>
                    <th className="px-4 py-3 text-center font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {settlements.map((s) => (
                    <tr key={s.userId} className="border-b hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <p className="font-medium">{s.fullName}</p>
                        <p className="text-muted-foreground">{s.phone}</p>
                      </td>
                      <td className="px-4 py-3 text-center">{s.facilityCount}</td>
                      <td className="px-4 py-3 text-center">{s.bookingCount}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">{fmt(s.grossInr)}</td>
                      <td className="px-4 py-3 text-right text-red-600 tabular-nums">−{fmt(s.commissionInr)}</td>
                      <td className="px-4 py-3 text-right text-red-500 tabular-nums">−{fmt(s.gstInr)}</td>
                      <td className="px-4 py-3 text-right font-bold text-green-700 tabular-nums">{fmt(s.netPayableInr)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{fmt(s.paidOutInr)}</td>
                      <td className="px-4 py-3 text-right text-amber-600 tabular-nums">{fmt(s.pendingInr)}</td>
                      <td className="px-4 py-3 text-center">
                        {s.pendingCredits > 0 ? (
                          <button
                            onClick={() => openPayDialog(s)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-semibold transition-colors"
                          >
                            <IndianRupee className="w-3 h-3" />Pay
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-green-50 text-green-700 rounded-lg text-xs font-semibold">
                            <Check className="w-3 h-3" />Settled
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t bg-muted/40 font-bold text-xs">
                    <td className="px-4 py-3" colSpan={3}>TOTALS</td>
                    <td className="px-4 py-3 text-right tabular-nums">{fmt(settlements.reduce((s, r) => s + r.grossInr, 0))}</td>
                    <td className="px-4 py-3 text-right text-red-600 tabular-nums">−{fmt(settlements.reduce((s, r) => s + r.commissionInr, 0))}</td>
                    <td className="px-4 py-3 text-right text-red-500 tabular-nums">−{fmt(settlements.reduce((s, r) => s + r.gstInr, 0))}</td>
                    <td className="px-4 py-3 text-right text-green-700 tabular-nums">{fmt(settlements.reduce((s, r) => s + r.netPayableInr, 0))}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{fmt(settlements.reduce((s, r) => s + r.paidOutInr, 0))}</td>
                    <td className="px-4 py-3 text-right text-amber-600 tabular-nums">{fmt(settlements.reduce((s, r) => s + r.pendingInr, 0))}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <p className="p-6 text-sm text-muted-foreground text-center">No partner settlements yet.</p>
          )}
        </CardContent>
      </Card>

      {/* Referral Breakdown */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Gift className="w-4 h-4" /> Referral Earnings Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {referralsLoading ? (
            <div className="p-4 flex items-center gap-2 text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" />Loading referrals…</div>
          ) : referrals && referrals.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="px-4 py-3 text-left font-semibold">Referrer</th>
                    <th className="px-4 py-3 text-left font-semibold">Referral Code</th>
                    <th className="px-4 py-3 text-center font-semibold">Referrees</th>
                    <th className="px-4 py-3 text-center font-semibold">Awarded</th>
                    <th className="px-4 py-3 text-right font-semibold">Credits Issued</th>
                    <th className="px-4 py-3 text-right font-semibold">INR Equivalent</th>
                    <th className="px-4 py-3 text-center font-semibold">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {referrals.map((r) => (
                    <>
                      <tr key={r.referrerId} className="border-b hover:bg-muted/20">
                        <td className="px-4 py-3">
                          <p className="font-medium">{r.referrerName}</p>
                          <p className="text-muted-foreground">{r.referrerPhone}</p>
                        </td>
                        <td className="px-4 py-3">
                          <code className="bg-muted px-1.5 py-0.5 rounded text-xs">{r.referralCode ?? "—"}</code>
                        </td>
                        <td className="px-4 py-3 text-center">{r.referreeCount}</td>
                        <td className="px-4 py-3 text-center text-green-700 font-semibold">{r.awardedCount}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{fmtCr(r.creditsIssued)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{fmt(r.creditsIssued * 10)}</td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => setShowReferrees(showReferrees === r.referrerId ? null : r.referrerId)}
                            className="text-blue-600 hover:underline"
                          >
                            {showReferrees === r.referrerId ? "Hide" : "Show"}
                          </button>
                        </td>
                      </tr>
                      {showReferrees === r.referrerId && r.referrees.map((re, i) => (
                        <tr key={i} className="bg-muted/20 text-xs border-b">
                          <td className="px-8 py-2 text-muted-foreground" colSpan={2}>↳ {re.name} · {re.phone}</td>
                          <td colSpan={2} className="px-4 py-2">
                            <Badge variant="outline" className={re.status === "AWARDED" ? "border-green-400 text-green-700" : "border-amber-400 text-amber-700"}>
                              {re.status}
                            </Badge>
                          </td>
                          <td colSpan={3} className="px-4 py-2 text-muted-foreground">{new Date(re.date).toLocaleDateString("en-IN")}</td>
                        </tr>
                      ))}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-6 text-sm text-muted-foreground text-center">No referrals recorded yet.</p>
          )}
        </CardContent>
      </Card>

      {/* Full Double-Entry Ledger */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4" /> Transaction Ledger (Double-Entry)
            {ledger && <span className="ml-auto text-xs text-muted-foreground font-normal">{ledger.total.toLocaleString("en-IN")} total entries</span>}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {ledgerLoading ? (
            <div className="p-4 flex items-center gap-2 text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" />Loading ledger…</div>
          ) : ledger && ledger.entries.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b bg-muted/30">
                      <th className="px-4 py-3 text-left font-semibold">Date</th>
                      <th className="px-4 py-3 text-left font-semibold">Type</th>
                      <th className="px-4 py-3 text-left font-semibold">User</th>
                      <th className="px-4 py-3 text-left font-semibold">Description</th>
                      <th className="px-4 py-3 text-right font-semibold">Amount</th>
                      <th className="px-4 py-3 text-left font-semibold">Debit Account</th>
                      <th className="px-4 py-3 text-left font-semibold">Credit Account</th>
                      <th className="px-4 py-3 text-left font-semibold">Ref ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.entries.map((e) => (
                      <tr key={e.id} className="border-b hover:bg-muted/20">
                        <td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">
                          {new Date(e.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" })}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${LEDGER_TYPE_COLOR[e.type] ?? "bg-gray-100 text-gray-700"}`}>
                            {e.type}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="font-medium">{e.userName}</p>
                          <p className="text-muted-foreground">{e.userPhone}</p>
                        </td>
                        <td className="px-4 py-2.5 max-w-[180px] truncate text-muted-foreground">{e.description}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-semibold">
                          {fmtCr(e.amount)}
                          <p className="text-muted-foreground font-normal">{fmt(e.amountInr)}</p>
                        </td>
                        <td className="px-4 py-2.5 text-orange-700 font-mono text-[10px]">{e.debitAccount}</td>
                        <td className="px-4 py-2.5 text-green-700 font-mono text-[10px]">{e.creditAccount}</td>
                        <td className="px-4 py-2.5 text-muted-foreground font-mono text-[10px] max-w-[80px] truncate">{e.refId ? e.refId.slice(0, 8) + "…" : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* Pagination */}
              <div className="flex items-center justify-between px-4 py-3 border-t">
                <p className="text-xs text-muted-foreground">
                  Page {ledger.page} of {totalLedgerPages} ({ledger.total.toLocaleString()} entries)
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
                    disabled={ledgerPage <= 1}
                    className="px-3 py-1.5 text-xs border rounded disabled:opacity-40 hover:bg-muted"
                  >← Prev</button>
                  <button
                    onClick={() => setLedgerPage((p) => Math.min(totalLedgerPages, p + 1))}
                    disabled={ledgerPage >= totalLedgerPages}
                    className="px-3 py-1.5 text-xs border rounded disabled:opacity-40 hover:bg-muted"
                  >Next →</button>
                </div>
              </div>
            </>
          ) : (
            <p className="p-6 text-sm text-muted-foreground text-center">No ledger entries yet.</p>
          )}
        </CardContent>
      </Card>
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
  { id: "audit",       label: "Financial Audit",    icon: Receipt     },
  { id: "support",     label: "Support Desk",       icon: LifeBuoy    },
  { id: "privacy",     label: "Privacy & Breaches", icon: Lock        },
] as const;

type TabId = typeof TABS[number]["id"];

export default function AdminPanelPage() {
  const { data } = useGetMe();
  const isSuperAdmin = (data as { user?: { isSuperAdmin?: boolean } } | undefined)?.user?.isSuperAdmin ?? false;
  const [activeTab, setActiveTab] = useState<TabId>("overview");

  return (
    <div className="container max-w-5xl mx-auto px-4 py-6 pb-24 md:pb-6 space-y-6">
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
        {activeTab === "audit"      && <FinancialAuditTab />}
        {activeTab === "support"    && <AdminSupportDesk />}
        {activeTab === "privacy"    && <AdminPrivacyTab />}
      </div>
    </div>
  );
}
