import { useState } from "react";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetOwnerEarnings,
  useListPayouts,
  useRequestPayout,
  useMarkPayoutPaid,
  useGetMe,
  getGetOwnerEarningsQueryKey,
  getListPayoutsQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Banknote,
  TrendingUp,
  Wallet as WalletIcon,
  Loader2,
  ArrowDownToLine,
  CheckCircle2,
  Clock,
  IndianRupee,
  Percent,
} from "lucide-react";

const COMMISSION_RATE = 0.25;
const GST_RATE        = 0.18;
const INR_PER_CREDIT  = 10;

function calcSettlement(grossCredits: number) {
  const commission  = Math.floor(grossCredits * COMMISSION_RATE);
  const gst         = Math.floor(commission * GST_RATE);
  const netCredits  = grossCredits - commission - gst;
  return { commission, gst, netCredits };
}

function formatCredits(n: number) {
  return n.toLocaleString("en-IN");
}

function formatINR(credits: number) {
  // ₹10 = 1 credit
  return `₹${(credits * 10).toLocaleString("en-IN")}`;
}

function MonthlyBars({
  data,
}: {
  data: Array<{ month: string; credits: number }>;
}) {
  const max = Math.max(1, ...data.map((d) => d.credits));
  return (
    <div className="flex items-end gap-2 h-32">
      {data.map((d) => {
        const heightPct = (d.credits / max) * 100;
        const [, mm] = d.month.split("-");
        const monthNames = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        return (
          <div key={d.month} className="flex-1 flex flex-col items-center gap-1">
            <div className="w-full flex-1 flex items-end">
              <div
                className="w-full rounded-t-md bg-primary/80 hover:bg-primary transition-colors min-h-[2px]"
                style={{ height: `${heightPct}%` }}
                title={`${formatCredits(d.credits)} credits`}
              />
            </div>
            <div className="text-[10px] font-medium text-muted-foreground">
              {monthNames[Number(mm)]}
            </div>
            <div className="text-[10px] text-foreground tabular-nums">
              {d.credits >= 1000 ? `${(d.credits / 1000).toFixed(1)}k` : d.credits}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function RequestPayoutDialog({ available }: { available: number }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(available));
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const requestPayout = useRequestPayout();

  const submit = () => {
    const n = Math.floor(Number(amount) || 0);
    requestPayout.mutate(
      { data: { amountCredits: n } },
      {
        onSuccess: () => {
          toast({
            title: "Payout requested",
            description: `${formatINR(n)} will be settled within 2-3 business days.`,
          });
          queryClient.invalidateQueries({ queryKey: getGetOwnerEarningsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListPayoutsQueryKey() });
          setOpen(false);
        },
        onError: (err: any) => {
          toast({
            title: "Could not request payout",
            description: err?.message ?? "Please try a smaller amount",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) setAmount(String(available));
      }}
    >
      <DialogTrigger asChild>
        <Button disabled={available <= 0}>
          <ArrowDownToLine className="w-4 h-4 mr-2" />
          Request Payout
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request a payout</DialogTitle>
          <DialogDescription>
            Move credits from your earnings into your bank account. 1 credit = ₹10.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="rounded-lg bg-muted/50 p-3 text-sm flex items-center justify-between">
            <span className="text-muted-foreground">Available</span>
            <span className="font-bold">{formatINR(available)}</span>
          </div>
          <div>
            <Label>Amount (credits)</Label>
            <Input
              type="number"
              min={1}
              max={available}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">
              You'll receive {formatINR(Math.floor(Number(amount) || 0))}.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={submit}
            disabled={
              requestPayout.isPending ||
              Number(amount) < 1 ||
              Number(amount) > available
            }
          >
            {requestPayout.isPending ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : null}
            Confirm
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function EarningsTab() {
  const earningsQuery = useGetOwnerEarnings();
  const payoutsQuery = useListPayouts();
  const { data: me } = useGetMe();
  const isAdminUser = me?.user?.role === "ADMIN" || me?.user?.isSuperAdmin;
  const queryClient = useQueryClient();
  const markPaid = useMarkPayoutPaid();
  const { toast } = useToast();

  if (earningsQuery.isLoading) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <Loader2 className="w-6 h-6 animate-spin inline mr-2" />
        Loading earnings…
      </div>
    );
  }

  const e = earningsQuery.data;
  if (!e) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        No earnings data yet.
      </div>
    );
  }

  const payouts = payoutsQuery.data ?? [];

  const handleMarkPaid = (id: string) => {
    markPaid.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Payout marked as paid" });
          queryClient.invalidateQueries({ queryKey: getGetOwnerEarningsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListPayoutsQueryKey() });
        },
        onError: (err: any) => {
          toast({
            title: "Could not mark paid",
            description: err?.message,
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Available for Payout (Net)
            </CardTitle>
            <WalletIcon className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{formatINR(e.availableForPayout)}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {formatCredits(e.availableForPayout)} credits (after 25% fee + GST)
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Lifetime Earnings
            </CardTitle>
            <TrendingUp className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatINR(e.totalCredits)}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {e.lifetimeBookings} bookings
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              This Month
            </CardTitle>
            <IndianRupee className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatINR(e.thisMonthCredits)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Paid Out
            </CardTitle>
            <Banknote className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatINR(e.paidOutCredits)}</div>
            {e.pendingPayoutCredits > 0 && (
              <div className="text-xs text-amber-600 mt-1">
                {formatINR(e.pendingPayoutCredits)} pending
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Commission & GST Breakdown */}
      {(() => {
        const s = calcSettlement(e.totalCredits);
        return (
          <Card className="border-orange-200 bg-orange-50/40">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Percent className="w-4 h-4 text-orange-700" />
                Settlement Breakdown — Your Net Payable
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Gross Credits Earned</p>
                  <p className="text-xl font-bold">{formatINR(e.totalCredits)}</p>
                  <p className="text-xs text-muted-foreground">{formatCredits(e.totalCredits)} Cr</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Platform Commission (25%)</p>
                  <p className="text-xl font-bold text-red-600">−{formatINR(s.commission)}</p>
                  <p className="text-xs text-muted-foreground">{formatCredits(s.commission)} Cr deducted</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">GST on Commission (18%)</p>
                  <p className="text-xl font-bold text-red-500">−{formatINR(s.gst)}</p>
                  <p className="text-xs text-muted-foreground">{formatCredits(s.gst)} Cr to govt</p>
                </div>
                <div className="space-y-1 rounded-lg bg-green-50 border border-green-200 p-3">
                  <p className="text-xs text-muted-foreground font-medium">Net Payable to You</p>
                  <p className="text-xl font-bold text-green-700">{formatINR(s.netCredits)}</p>
                  <p className="text-xs text-muted-foreground">{formatCredits(s.netCredits)} Cr net</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-3 border-t pt-3">
                Formula: Net = Gross − (25% Commission + 18% GST on Commission). Payout amounts reflect net credits × ₹{INR_PER_CREDIT}.
              </p>
            </CardContent>
          </Card>
        );
      })()}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Earnings trend</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Last 6 months of credit revenue
            </p>
          </div>
          <RequestPayoutDialog available={e.availableForPayout} />
        </CardHeader>
        <CardContent>
          <MonthlyBars data={e.monthly} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Per-facility earnings</CardTitle>
        </CardHeader>
        <CardContent>
          {e.perFacility.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              Register a facility to start earning.
            </p>
          ) : (
            <div className="divide-y">
              {e.perFacility
                .slice()
                .sort((a, b) => b.totalCredits - a.totalCredits)
                .map((f) => (
                  <div
                    key={f.facilityId}
                    className="flex items-center justify-between py-3 gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium truncate">{f.facilityName}</span>
                        <Badge variant={f.facilityType === "GYM" ? "default" : "secondary"}>
                          {f.facilityType}
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {f.bookingsCount} {f.bookingsCount === 1 ? "booking" : "bookings"} · {formatINR(f.thisMonthCredits)} this month
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-bold">{formatINR(f.totalCredits)}</div>
                      <div className="text-[10px] text-muted-foreground">lifetime</div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payout history</CardTitle>
        </CardHeader>
        <CardContent>
          {payoutsQuery.isLoading ? (
            <div className="py-4 text-center text-muted-foreground text-sm">
              <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
              Loading…
            </div>
          ) : payouts.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              No payouts yet. Request your first payout once you have earnings.
            </p>
          ) : (
            <div className="divide-y">
              {payouts.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-3 gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        p.status === "PAID"
                          ? "bg-green-100 text-green-700"
                          : p.status === "PENDING"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {p.status === "PAID" ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <Clock className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-medium">{formatINR(p.amountCredits)}</div>
                      <div className="text-xs text-muted-foreground">
                        Requested {format(new Date(p.requestedAt), "dd MMM yyyy, h:mm a")}
                        {p.reference ? ` · ${p.reference}` : ""}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant={
                        p.status === "PAID"
                          ? "default"
                          : p.status === "PENDING"
                          ? "secondary"
                          : "destructive"
                      }
                    >
                      {p.status}
                    </Badge>
                    {p.status === "PENDING" && isAdminUser && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleMarkPaid(p.id)}
                        disabled={markPaid.isPending}
                        title="Admin: mark this payout as settled"
                      >
                        Mark paid
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
