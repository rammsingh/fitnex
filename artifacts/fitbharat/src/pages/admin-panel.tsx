import { useQuery } from "@tanstack/react-query";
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
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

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

function usePlatformStats() {
  return useQuery<PlatformStats>({
    queryKey: ["platform-stats"],
    queryFn: async () => {
      const res = await fetch(`${import.meta.env.BASE_URL}api/admin-panel/platform-stats`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load stats");
      return res.json();
    },
    refetchInterval: 30_000,
  });
}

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

export default function AdminPanelPage() {
  const { data, isLoading, isError } = usePlatformStats();

  const unrealized = data ? data.creditsSold - data.creditsRealized : 0;
  const realizationPct = data && data.creditsSold > 0
    ? Math.round((data.creditsRealized / data.creditsSold) * 100)
    : 0;

  return (
    <div className="container max-w-5xl mx-auto px-4 py-6 space-y-8">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Platform Overview</h1>
          <p className="text-muted-foreground mt-1">
            Enterprise credit analytics and operational health — RKS GYM Pilot
          </p>
        </div>
        <Badge variant="outline" className="text-xs border-gray-400 text-gray-700">
          Phase 1 Pilot · Live
        </Badge>
      </div>

      {isError && (
        <div className="flex items-center gap-3 p-4 bg-destructive/10 text-destructive rounded-lg">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>Unable to load platform stats. Check your connection.</span>
        </div>
      )}

      {/* ── Credits Sold vs Realized ── */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <BarChart3 className="w-5 h-5" />
          Credits Sold vs. Realized
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="border-2 border-gray-500 bg-gray-100">
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">Credits Sold (Top-up)</span>
                <span className="text-2xl font-bold">
                  {isLoading ? "—" : (data?.creditsSold ?? 0).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">Credits Realized (Bookings)</span>
                <span className="text-2xl font-bold text-green-700">
                  {isLoading ? "—" : (data?.creditsRealized ?? 0).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">Unrealized Float</span>
                <span className="text-2xl font-bold text-amber-700">
                  {isLoading ? "—" : unrealized.toLocaleString("en-IN")}
                </span>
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
            <StatCard
              icon={RotateCcw}
              label="Credits Refunded"
              value={isLoading ? "—" : (data?.creditsRefunded ?? 0).toLocaleString("en-IN")}
              sub="from cancellations"
              accent="#9E9E9E"
            />
            <StatCard
              icon={Gift}
              label="Bonus Credits"
              value={isLoading ? "—" : (data?.creditsBonus ?? 0).toLocaleString("en-IN")}
              sub="welcome & promo"
              accent="#9E9E9E"
            />
            <StatCard
              icon={TrendingUp}
              label="Conversion Rate"
              value={isLoading ? "—" : `${Math.round((data?.conversionRate ?? 0) * 100)}%`}
              sub="sold → realized"
              accent="#9E9E9E"
            />
            <StatCard
              icon={IndianRupee}
              label="Gross GMV (₹)"
              value={isLoading ? "—" : `₹${(data?.creditsSold ?? 0).toLocaleString("en-IN")}`}
              sub="1 credit = ₹1"
              accent="#9E9E9E"
            />
          </div>
        </div>
      </section>

      {/* ── Operational Stats ── */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <BarChart3 className="w-5 h-5" />
          Operational Health
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard
            icon={Users}
            label="Registered Users"
            value={isLoading ? "—" : (data?.activeUsers ?? 0)}
            sub="cumulative accounts"
            accent="#616161"
          />
          <StatCard
            icon={Calendar}
            label="Total Bookings"
            value={isLoading ? "—" : (data?.totalBookings ?? 0)}
            sub="all time"
            accent="#616161"
          />
          <StatCard
            icon={Building2}
            label="Listed Facilities"
            value={isLoading ? "—" : (data?.totalFacilities ?? 0)}
            sub="gyms & yoga studios"
            accent="#616161"
          />
        </div>
      </section>

      {/* ── Phase 1 pilot checklist ── */}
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
              { done: false, label: "Payment gateway integration (Razorpay / Cashfree)" },
              { done: false, label: "Multi-day slot calendar view" },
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
