import { useState } from "react";
import { useGetWallet, useGetLedger, useTopupWallet, useGetMyReferrals, getGetMeQueryKey, getGetWalletQueryKey, getGetLedgerQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Wallet as WalletIcon, Plus, ArrowUpRight, ArrowDownRight, Gift, Loader2, Copy, Share2, Users } from "lucide-react";
import { format, parseISO } from "date-fns";

const PRESET_AMOUNTS = [100, 250, 500, 1000];
const MAX_TOPUP_INR = 40_000;

export default function WalletPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [customAmount, setCustomAmount] = useState("");
  
  const { data: wallet, isLoading: isLoadingWallet } = useGetWallet();
  const { data: ledger, isLoading: isLoadingLedger } = useGetLedger();
  const { data: referralStats } = useGetMyReferrals();
  const topup = useTopupWallet();

  const handleTopup = (amount: number) => {
    if (amount <= 0 || isNaN(amount)) return;
    if (amount < 10) { toast({ title: "Minimum ₹10", description: "Please enter at least ₹10 to top up.", variant: "destructive" }); return; }
    if (amount > MAX_TOPUP_INR) { toast({ title: "Maximum ₹40,000", description: "Top-up is limited to ₹40,000 per transaction.", variant: "destructive" }); return; }
    const credits = Math.floor(amount / 10);
    topup.mutate({ data: { amountInr: amount } }, {
      onSuccess: () => {
        toast({
          title: "Wallet Topped Up",
          description: `₹${amount} added → ${credits} Bharat Credit${credits !== 1 ? "s" : ""}.`,
        });
        setCustomAmount("");
        queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetLedgerQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      },
      onError: (err: any) => {
        toast({
          title: "Top up failed",
          description: err.message,
          variant: "destructive"
        });
      }
    });
  };

  const getLedgerIcon = (type: string) => {
    switch (type) {
      case "TOPUP": return <Plus className="w-4 h-4" />;
      case "BOOKING": return <ArrowDownRight className="w-4 h-4" />;
      case "REFUND": return <ArrowUpRight className="w-4 h-4" />;
      case "BONUS": return <Gift className="w-4 h-4" />;
      case "REFERRAL_BONUS": return <Users className="w-4 h-4" />;
      default: return <WalletIcon className="w-4 h-4" />;
    }
  };

  const getLedgerColor = (type: string) => {
    switch (type) {
      case "TOPUP": return "text-green-500 bg-green-500/10";
      case "BOOKING": return "text-destructive bg-destructive/10";
      case "REFUND": return "text-primary bg-primary/10";
      case "BONUS": return "text-accent bg-accent/10";
      case "REFERRAL_BONUS": return "text-emerald-600 bg-emerald-500/10";
      default: return "text-muted-foreground bg-muted";
    }
  };

  const getReferralLink = () => {
    const code = referralStats?.referralCode ?? "";
    return `${window.location.origin}/?ref=${code}`;
  };

  const copyReferralLink = async () => {
    const link = getReferralLink();
    await navigator.clipboard.writeText(link);
    toast({ title: "Copied!", description: "Referral link copied to clipboard." });
  };

  const shareViaSms = () => {
    const code = referralStats?.referralCode ?? "";
    const link = getReferralLink();
    const msg = `Join me on FitBharat! Use my code ${code} to get 10 Bharat Credits (₹100 value) for your gym sessions: ${link}`;
    window.open(`sms:?body=${encodeURIComponent(msg)}`, "_self");
  };

  if (isLoadingWallet) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container max-w-3xl mx-auto px-4 py-8 pb-24 md:pb-8 flex-1">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
          <WalletIcon className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Bharat Wallet</h1>
          <p className="text-muted-foreground">Manage your fitness credits</p>
        </div>
      </div>

      <div className="grid md:grid-cols-5 gap-8">
        {/* Topup Section */}
        <div className="md:col-span-2 space-y-6">
          <Card className="bg-primary text-primary-foreground border-none overflow-hidden relative">
            <div className="absolute -right-12 -top-12 w-40 h-40 bg-white/10 rounded-full blur-2xl"></div>
            <div className="absolute -left-12 -bottom-12 w-32 h-32 bg-black/10 rounded-full blur-2xl"></div>
            <CardContent className="p-8 relative z-10">
              <p className="font-medium opacity-80 mb-2 uppercase tracking-wider text-sm">Total Balance</p>
              <div className="flex items-baseline gap-2 mb-6">
                <span className="text-5xl font-bold tracking-tighter">{wallet?.totalBalance}</span>
                <span className="text-xl font-medium opacity-80">Cr</span>
              </div>
              
              <div className="space-y-2 pt-4 border-t border-white/20">
                <div className="flex justify-between text-sm">
                  <span className="opacity-80">Purchased</span>
                  <span className="font-bold">{wallet?.balance} Cr</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="opacity-80 flex items-center gap-1">
                    <Gift className="w-3 h-3" /> Bonus
                  </span>
                  <span className="font-bold">{wallet?.bonusBalance} Cr</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Top Up</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 gap-3">
                {PRESET_AMOUNTS.map(amount => (
                  <Button 
                    key={amount} 
                    variant="outline" 
                    className="font-bold border-2 hover:border-primary hover:text-primary flex flex-col h-auto py-2"
                    onClick={() => handleTopup(amount)}
                    disabled={topup.isPending}
                  >
                    <span>+₹{amount}</span>
                    <span className="text-xs font-normal text-muted-foreground">{Math.floor(amount / 10)} Credits</span>
                  </Button>
                ))}
              </div>
              
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">₹</span>
                  <Input 
                    type="number" 
                    placeholder="Min ₹10 · Max ₹40,000"
                    min={10}
                    max={MAX_TOPUP_INR}
                    value={customAmount}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "" || Number(val) >= 0) setCustomAmount(val);
                    }}
                    className="pl-8 font-bold"
                  />
                </div>
                <Button 
                  onClick={() => handleTopup(Number(customAmount))}
                  disabled={
                    !customAmount ||
                    Number(customAmount) < 10 ||
                    Number(customAmount) > MAX_TOPUP_INR ||
                    Number(customAmount) <= 0 ||
                    topup.isPending
                  }
                  className="font-bold w-24"
                >
                  {topup.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add"}
                </Button>
              </div>
              {customAmount && Number(customAmount) > MAX_TOPUP_INR && (
                <p className="text-xs text-center text-destructive font-medium">
                  Maximum top-up is ₹40,000 per transaction
                </p>
              )}
              {customAmount && Number(customAmount) >= 10 && Number(customAmount) <= MAX_TOPUP_INR && (
                <p className="text-xs text-center text-primary font-medium">
                  ₹{customAmount} = {Math.floor(Number(customAmount) / 10)} Bharat Credits
                </p>
              )}
              <p className="text-xs text-muted-foreground text-center">₹10 = 1 Bharat Credit · Max ₹40,000 per top-up</p>
            </CardContent>
          </Card>
        </div>

        {/* Invite Friends Card */}
        <div className="md:col-span-2">
          <Card className="bg-gradient-to-br from-emerald-500 to-green-600 text-white border-none shadow-lg">
            <CardHeader className="pb-2">
              <CardTitle className="text-white flex items-center gap-2">
                <Users className="w-5 h-5" /> Invite Friends
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-white/90 text-sm leading-relaxed">
                Share your code and both you and your friend get <strong>10 Bharat Credits (₹100 value)</strong> when they sign up!
              </p>

              {referralStats && (
                <div className="bg-white/20 rounded-lg p-3 flex flex-col gap-1">
                  <p className="text-xs text-white/70 uppercase tracking-wide">Your Code</p>
                  <p className="text-2xl font-bold font-mono tracking-widest">{referralStats.referralCode}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  className="bg-white/20 border-white/30 text-white hover:bg-white/30 font-bold"
                  onClick={copyReferralLink}
                >
                  <Copy className="w-4 h-4 mr-2" /> Copy Link
                </Button>
                <Button
                  variant="outline"
                  className="bg-white/20 border-white/30 text-white hover:bg-white/30 font-bold"
                  onClick={shareViaSms}
                >
                  <Share2 className="w-4 h-4 mr-2" /> Send SMS
                </Button>
              </div>

              {referralStats && referralStats.totalReferrals > 0 && (
                <div className="bg-white/10 rounded-lg p-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-white/80">Friends Invited</span>
                    <span className="font-bold">{referralStats.totalReferrals}</span>
                  </div>
                  <div className="flex justify-between text-sm mt-1">
                    <span className="text-white/80">Credits Earned</span>
                    <span className="font-bold">+{referralStats.creditsEarned} Cr</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Ledger Section */}
        <div className="md:col-span-3">
          <Card className="h-full border-none shadow-none bg-transparent">
            <CardHeader className="px-0 pt-0">
              <CardTitle>Transaction History</CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              {isLoadingLedger ? (
                <div className="space-y-4">
                  {[1,2,3,4].map(i => (
                    <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />
                  ))}
                </div>
              ) : ledger?.length === 0 ? (
                <div className="text-center p-8 bg-muted/30 rounded-xl">
                  <WalletIcon className="w-8 h-8 text-muted-foreground mx-auto mb-3 opacity-50" />
                  <p className="font-medium">No transactions yet</p>
                  <p className="text-sm text-muted-foreground mt-1">Top up your wallet to get started</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {ledger?.map((entry) => {
                    const entryType = entry.type as string;
                    const isPositive = entryType === "TOPUP" || entryType === "REFUND" || entryType === "BONUS" || entryType === "REFERRAL_BONUS";
                    return (
                      <div key={entry.id} className="flex items-center justify-between p-4 rounded-xl border bg-card hover:bg-muted/50 transition-colors">
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${getLedgerColor(entryType)}`}>
                            {getLedgerIcon(entryType)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-bold">{entryType.replace(/_/g, " ").charAt(0) + entryType.replace(/_/g, " ").slice(1).toLowerCase()}</p>
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {format(parseISO(entry.createdAt), "MMM d, h:mm a")}
                              {entry.description && <span className="ml-2 opacity-80">• {entry.description}</span>}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`font-bold text-lg ${isPositive ? 'text-green-600 dark:text-green-400' : 'text-foreground'}`}>
                            {isPositive ? '+' : '-'}{entry.amount} <span className="text-xs font-normal opacity-70">Cr</span>
                          </p>
                          <p className="text-xs text-muted-foreground font-medium">Bal: {entry.balanceAfter}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
