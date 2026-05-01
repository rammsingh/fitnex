import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useRequestOtp, useVerifyOtp, useGetReferralByCode } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Loader2, ArrowRight, Gift } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const DEVICE_KEY = "fb_device_id";
const REF_KEY = "fb_referral_code";

function getOrCreateDeviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = `web-${crypto.randomUUID()}`;
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export default function Login() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [step, setStep] = useState<"PHONE" | "OTP">("PHONE");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [fullName, setFullName] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [referralCode, setReferralCode] = useState<string>("");
  const [referrerName, setReferrerName] = useState<string | null>(null);
  const [loginCoords, setLoginCoords] = useState<{ lat: number; lon: number } | null>(null);

  const requestOtp = useRequestOtp();
  const verifyOtp = useVerifyOtp();

  // Silently capture geolocation on mount — no prompt blocking, no error surfaced
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setLoginCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => { /* permission denied or unavailable — ignored silently */ },
      { timeout: 8000, maximumAge: 60_000 },
    );
  }, []);

  // Pre-fetch referral code from URL on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const refCode = params.get("ref") || localStorage.getItem(REF_KEY) || "";
    if (refCode) {
      setReferralCode(refCode.toUpperCase());
      localStorage.setItem(REF_KEY, refCode.toUpperCase());
    }
  }, []);

  // Fetch referrer name when we have a code
  const referralQuery = useGetReferralByCode(
    referralCode,
    { query: { enabled: referralCode.length >= 6, queryKey: ["referral", referralCode] } },
  );

  useEffect(() => {
    if (referralQuery.data?.referrerName) {
      setReferrerName(referralQuery.data.referrerName);
    } else if (referralQuery.isError) {
      setReferrerName(null);
    }
  }, [referralQuery.data, referralQuery.isError]);

  const handleRequestOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (phone.length < 10) return;

    requestOtp.mutate({ data: { phone } }, {
      onSuccess: (data) => {
        setDevOtp(data.devOtp);
        setStep("OTP");
      },
      onError: (error: any) => {
        toast({
          title: "Failed to request OTP",
          description: error.message || "Please try again",
          variant: "destructive",
        });
      },
    });
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) return;

    const deviceId = getOrCreateDeviceId();

    verifyOtp.mutate(
      {
        data: {
          phone,
          otp,
          fullName:     fullName || undefined,
          deviceId,
          referralCode: referralCode || undefined,
          lat:          loginCoords?.lat,
          lon:          loginCoords?.lon,
        },
      },
      {
        onSuccess: () => {
          localStorage.removeItem(REF_KEY);
          setLocation("/");
        },
        onError: (error: any) => {
          toast({
            title: "Verification failed",
            description: error.message || "Invalid OTP",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row w-full bg-background">
      <div className="hidden lg:flex flex-1 bg-primary items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] mix-blend-overlay"></div>
        <div className="relative z-10 max-w-lg text-primary-foreground">
          <h1 className="text-6xl font-bold tracking-tighter mb-6">FitBharat</h1>
          <p className="text-2xl font-medium opacity-90 leading-tight">
            One pass.<br />Every gym &amp; yoga studio in your city.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md space-y-8">
          <div className="lg:hidden flex items-center gap-2 mb-12">
            <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-2xl">
              F
            </div>
            <span className="font-bold text-2xl tracking-tight">FitBharat</span>
          </div>

          {/* Referral banner */}
          {referralCode && referrerName && (
            <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-lg p-3 text-sm text-green-800">
              <Gift className="w-5 h-5 flex-shrink-0 text-green-600" />
              <span>
                <strong>{referrerName}</strong> invited you! Sign up and both of you get{" "}
                <strong>10 Bharat Credits (₹100)</strong>.
              </span>
            </div>
          )}

          <Card className="border-none shadow-xl bg-card/50 backdrop-blur-xl">
            <CardHeader className="space-y-3 pb-8">
              <CardTitle className="text-3xl font-bold">
                {step === "PHONE" ? "Get Started" : "Verify OTP"}
              </CardTitle>
              <CardDescription className="text-base">
                {step === "PHONE"
                  ? "Enter your phone number to sign in or create an account."
                  : `We sent a code to ${phone}`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {step === "PHONE" ? (
                <form onSubmit={handleRequestOtp} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone Number</Label>
                    <Input
                      id="phone"
                      type="tel"
                      placeholder="e.g. 9876543210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="text-lg h-12"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="refCode">Referral Code (optional)</Label>
                    <Input
                      id="refCode"
                      type="text"
                      placeholder="e.g. ABCD1234"
                      value={referralCode}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase();
                        setReferralCode(val);
                        setReferrerName(null);
                        if (val) localStorage.setItem(REF_KEY, val);
                      }}
                      className="text-lg h-12 tracking-widest font-mono"
                      maxLength={8}
                    />
                    {referralCode.length >= 6 && referralQuery.isSuccess && referrerName && (
                      <p className="text-xs text-green-600 font-medium">
                        Valid code from {referrerName}. You'll each get 10 credits!
                      </p>
                    )}
                    {referralCode.length >= 6 && referralQuery.isError && (
                      <p className="text-xs text-red-500">Code not found — double check it.</p>
                    )}
                  </div>
                  <Button
                    type="submit"
                    className="w-full h-12 text-lg font-semibold"
                    disabled={requestOtp.isPending || phone.length < 10}
                  >
                    {requestOtp.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "Continue"}
                    {!requestOtp.isPending && <ArrowRight className="w-5 h-5 ml-2" />}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="otp">6-Digit Code</Label>
                    <Input
                      id="otp"
                      type="text"
                      maxLength={6}
                      placeholder="123456"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      className="text-lg h-12 tracking-widest"
                      required
                    />
                    {devOtp && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Dev hint: Use code <span className="font-mono font-bold text-primary">{devOtp}</span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="fullName">Full Name (if new user)</Label>
                    <Input
                      id="fullName"
                      type="text"
                      placeholder="Jane Doe"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="text-lg h-12"
                    />
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-12 text-lg font-semibold"
                    disabled={verifyOtp.isPending || otp.length < 6}
                  >
                    {verifyOtp.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "Verify & Login"}
                  </Button>

                  <div className="text-center">
                    <Button
                      variant="link"
                      type="button"
                      onClick={() => setStep("PHONE")}
                      className="text-muted-foreground"
                    >
                      Change phone number
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Powered By */}
          <div className="flex items-center justify-center gap-2 pt-4 text-[11px] text-muted-foreground">
            <span className="opacity-60">Powered by</span>
            <img src="/rks-logo.png" alt="RKS Global" className="h-4 w-4 object-contain opacity-70" />
            <span className="font-semibold text-foreground/60">RKS Global AI Consulting Pvt. Ltd.</span>
          </div>
          <div className="text-center text-[10px] text-muted-foreground opacity-50 -mt-1">
            Greater Noida, Uttar Pradesh
          </div>
        </div>
      </div>
    </div>
  );
}
