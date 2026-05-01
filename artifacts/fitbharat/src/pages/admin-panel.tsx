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
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useGetMe } from "@workspace/api-client-react";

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

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
}) {
  return (
    <Card className="border-2" style={{ borderColor: accent ?? "#9E9E9E" }}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
        <Icon className="w-4 h-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold">{value}</div>
        {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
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

function UserRegistryTab({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const qc = useQueryClient();
  const { data, isLoading, isError } = useUserRegistry();
  const [changingId, setChangingId] = useState<string | null>(null);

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
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {data?.length ?? 0} registered accounts
          {isSuperAdmin && " · Role changes enabled"}
        </p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-gray-300">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-gray-700 text-xs uppercase tracking-wide">
            <tr>
              <th className="px-4 py-2 text-left">Name</th>
              <th className="px-4 py-2 text-left">Phone</th>
              <th className="px-4 py-2 text-left">Role</th>
              <th className="px-4 py-2 text-left">Joined</th>
              {isSuperAdmin && <th className="px-4 py-2 text-left">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {(data ?? []).map((u) => (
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
                <td className="px-4 py-2.5 text-xs text-muted-foreground">
                  {new Date(u.createdAt).toLocaleDateString("en-IN")}
                </td>
                {isSuperAdmin && (
                  <td className="px-4 py-2.5">
                    {u.isSuperAdmin ? (
                      <span className="text-xs text-muted-foreground italic">protected</span>
                    ) : changingId === u.id ? (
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
                          ✕
                        </button>
                      </div>
                    ) : (
                      <button
                        className="text-xs font-medium text-gray-600 hover:text-primary flex items-center gap-1"
                        onClick={() => setChangingId(u.id)}
                      >
                        <UserCog className="w-3.5 h-3.5" />
                        Change
                        <ChevronDown className="w-3 h-3" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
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

function FinancialReportTab() {
  const { data, isLoading, isError } = useFinancialReport();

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

  return (
    <div className="space-y-6">
      {/* Credits Sold vs Realized */}
      <Card className="border-2 border-gray-400 bg-gray-50">
        <CardContent className="pt-6 space-y-4">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold">{isLoading ? "—" : fmt(data?.creditsSold ?? 0)}</div>
              <div className="text-xs text-muted-foreground mt-1">Credits Sold (Top-up)</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-green-700">{isLoading ? "—" : fmt(data?.creditsRealized ?? 0)}</div>
              <div className="text-xs text-muted-foreground mt-1">Credits Realized</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-amber-700">{isLoading ? "—" : fmt(unrealized)}</div>
              <div className="text-xs text-muted-foreground mt-1">Unrealized Float</div>
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Realization rate</span>
              <span className="font-semibold">{realizationPct}%</span>
            </div>
            <Progress value={realizationPct} className="h-2" />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={RotateCcw}   label="Credits Refunded"  value={isLoading ? "—" : fmt(data?.creditsRefunded ?? 0)}   sub="from cancellations" accent="#9E9E9E" />
        <StatCard icon={Gift}        label="Bonus Credits"     value={isLoading ? "—" : fmt(data?.creditsBonus ?? 0)}       sub="welcome & promo"     accent="#9E9E9E" />
        <StatCard icon={IndianRupee} label="Gross GMV (₹)"    value={isLoading ? "—" : `₹${fmt(data?.totalRevenue ?? 0)}`} sub="1 credit = ₹1"      accent="#9E9E9E" />
        <StatCard icon={Users}       label="Total Users"       value={isLoading ? "—" : (data?.totalUsers ?? 0)}            sub="cumulative"          accent="#9E9E9E" />
      </div>
    </div>
  );
}

function OverviewTab() {
  const { data, isLoading, isError } = usePlatformStats();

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
          <Card className="border-2 border-gray-500 bg-gray-100">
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
                  <span className="font-semibold">{realizationPct}%</span>
                </div>
                <Progress value={realizationPct} className="h-2" />
              </div>
            </CardContent>
          </Card>
          <div className="grid grid-cols-2 gap-4 content-start">
            <StatCard icon={RotateCcw} label="Refunded"       value={isLoading ? "—" : (data?.creditsRefunded ?? 0).toLocaleString("en-IN")} sub="from cancellations" accent="#9E9E9E" />
            <StatCard icon={Gift}      label="Bonus Credits"  value={isLoading ? "—" : (data?.creditsBonus ?? 0).toLocaleString("en-IN")}    sub="promo & welcome"    accent="#9E9E9E" />
            <StatCard icon={TrendingUp}  label="Conversion"   value={isLoading ? "—" : `${Math.round((data?.conversionRate ?? 0) * 100)}%`}  sub="sold → realized"    accent="#9E9E9E" />
            <StatCard icon={IndianRupee} label="Gross GMV (₹)"value={isLoading ? "—" : `₹${(data?.creditsSold ?? 0).toLocaleString("en-IN")}`} sub="1 credit = ₹1"   accent="#9E9E9E" />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2"><BarChart3 className="w-5 h-5" />Operational Health</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard icon={Users}    label="Registered Users"  value={isLoading ? "—" : (data?.activeUsers ?? 0)}      sub="cumulative accounts"    accent="#616161" />
          <StatCard icon={Calendar} label="Total Bookings"    value={isLoading ? "—" : (data?.totalBookings ?? 0)}    sub="all time"               accent="#616161" />
          <StatCard icon={Building2} label="Listed Facilities" value={isLoading ? "—" : (data?.totalFacilities ?? 0)} sub="gyms & yoga studios"    accent="#616161" />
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
        {activeTab === "overview"   && <OverviewTab />}
        {activeTab === "users"      && <UserRegistryTab isSuperAdmin={isSuperAdmin} />}
        {activeTab === "facilities" && <FacilityRegistryTab />}
        {activeTab === "analytics"  && <BookingAnalyticsTab />}
        {activeTab === "finance"    && <FinancialReportTab />}
      </div>
    </div>
  );
}
