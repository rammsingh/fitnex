import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useRequestOtp, useVerifyOtp, useGetReferralByCode, useDeviceLogin } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, ArrowRight, Gift, MapPin, LocateFixed, CheckCircle2, Smartphone } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const DEVICE_KEY   = "fb_device_id";
const REF_KEY      = "fb_referral_code";
const REMEMBER_KEY = "fb_remember_device";

type Step = "PHONE" | "OTP_LOGIN" | "OTP_REGISTER";

interface RememberedDevice { phone: string; deviceId: string; name?: string }

function getOrCreateDeviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = `web-${crypto.randomUUID()}`;
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export default function Login() {
  const [, setLocation]       = useLocation();
  const queryClient           = useQueryClient();
  const { toast }             = useToast();

  const [step, setStep]       = useState<Step>("PHONE");
  const [phone, setPhone]     = useState("");
  const [otp, setOtp]         = useState("");
  const [devOtp, setDevOtp]   = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(true);

  // Remembered device (loaded once from localStorage)
  const [remembered, setRemembered]         = useState<RememberedDevice | null>(null);
  const [autoLogging,  setAutoLogging]      = useState(false);

  // Registration-only fields
  const [fullName,     setFullName]     = useState("");
  const [city,         setCity]         = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [referrerName, setReferrerName] = useState<string | null>(null);
  const [coords,       setCoords]       = useState<{ lat: number; lon: number } | null>(null);
  const [locating,     setLocating]     = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [adultConfirmed, setAdultConfirmed] = useState(true);
  const [oauthStatus, setOauthStatus] = useState<{ googleConfigured: boolean; appleConfigured: boolean }>({
    googleConfigured: false,
    appleConfigured: false,
  });
  const [deviceConflict, setDeviceConflict] = useState<string | null>(null);
  const [transferringDevice, setTransferringDevice] = useState(false);

  useEffect(() => {
    fetch("/api/auth/providers")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) setOauthStatus(d); })
      .catch(() => {});
  }, []);

  const otpInputRef = useRef<HTMLInputElement>(null);

  const requestOtp  = useRequestOtp();
  const verifyOtp   = useVerifyOtp();
  const deviceLogin = useDeviceLogin();

  // Load remembered device on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(REMEMBER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as RememberedDevice;
        if (parsed.phone && parsed.deviceId) setRemembered(parsed);
      }
    } catch { /* ignore corrupt data */ }
  }, []);

  // Pre-fill referral code from URL / localStorage
  useEffect(() => {
    const params  = new URLSearchParams(window.location.search);
    const refCode = params.get("ref") || localStorage.getItem(REF_KEY) || "";
    if (refCode) {
      setReferralCode(refCode.toUpperCase());
      localStorage.setItem(REF_KEY, refCode.toUpperCase());
    }
  }, []);

  function handleDeviceLogin() {
    if (!remembered) return;
    setAutoLogging(true);
    deviceLogin.mutate(
      { data: { phone: remembered.phone, deviceId: remembered.deviceId } },
      {
        onSuccess: async () => { await queryClient.invalidateQueries(); setLocation("/"); },
        onError:   () => {
          setAutoLogging(false);
          localStorage.removeItem(REMEMBER_KEY);
          setRemembered(null);
          toast({ title: "Device not recognised", description: "Please log in with your OTP.", variant: "destructive" });
        },
      },
    );
  }

  function forgetDevice() {
    localStorage.removeItem(REMEMBER_KEY);
    setRemembered(null);
  }

  // Validate referral code live
  const referralQuery = useGetReferralByCode(
    referralCode,
    { query: { enabled: referralCode.length >= 6, queryKey: ["referral", referralCode] } },
  );
  useEffect(() => {
    if (referralQuery.data?.referrerName) setReferrerName(referralQuery.data.referrerName);
    else if (referralQuery.isError) setReferrerName(null);
  }, [referralQuery.data, referralQuery.isError]);

  // Focus OTP input when step changes
  useEffect(() => {
    if (step !== "PHONE") setTimeout(() => otpInputRef.current?.focus(), 100);
  }, [step]);

  const handleRequestOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (phone.length < 10) return;

    requestOtp.mutate(
      { data: { phone } },
      {
        onSuccess: (data) => {
          setDevOtp(data.devOtp ?? null);
          setStep(data.isNewUser ? "OTP_REGISTER" : "OTP_LOGIN");
        },
        onError: (error: unknown) => {
          toast({
            title:       "Could not send OTP",
            description: (error as Error).message || "Please try again",
            variant:     "destructive",
          });
        },
      },
    );
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) return;
    if (step === "OTP_REGISTER" && !fullName.trim()) {
      toast({ title: "Please enter your full name", variant: "destructive" });
      return;
    }

    verifyOtp.mutate(
      {
        data: {
          phone,
          otp,
          fullName:     fullName.trim() || undefined,
          deviceId:     getOrCreateDeviceId(),
          referralCode: referralCode || undefined,
          lat:          coords?.lat,
          lon:          coords?.lon,
        },
      },
      {
        onSuccess: async (data) => {
          localStorage.removeItem(REF_KEY);
          if (step === "OTP_REGISTER" && marketingOptIn) {
            fetch("/api/privacy/consent", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ purpose: "MARKETING_OPTIONAL", consentGranted: true, source: "registration" }),
            }).catch(() => {});
          }
          if (step === "OTP_REGISTER" && adultConfirmed) {
            fetch("/api/privacy/consent", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ purpose: "AGE_ELIGIBILITY_DECLARATION", consentGranted: true, source: "registration" }),
            }).catch(() => {});
          }
          if (rememberMe) {
            const deviceId = getOrCreateDeviceId();
            const entry: RememberedDevice = {
              phone:    phone,
              deviceId: deviceId,
              name:     (data as { user?: { fullName?: string } }).user?.fullName ?? undefined,
            };
            localStorage.setItem(REMEMBER_KEY, JSON.stringify(entry));
          } else {
            localStorage.removeItem(REMEMBER_KEY);
          }
          await queryClient.invalidateQueries();
          setLocation("/");
        },
        onError: (error: unknown) => {
          const msg = (error as Error).message || "Invalid OTP";
          if (/already active on|different device|DEVICE_CONFLICT/i.test(msg)) {
            setDeviceConflict(msg);
          }
          toast({
            title:       "Verification failed",
            description: msg === "Invalid OTP" && devOtp ? `Invalid OTP. Use the dev hint: ${devOtp}` : msg,
            variant:     "destructive",
          });
        },
      },
    );
  };

  const handleConfirmDeviceSwitch = async () => {
    if (!phone || otp.length < 6) return;
    setTransferringDevice(true);
    try {
      const r = await fetch("/api/auth/device/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ phone, otp, deviceId: getOrCreateDeviceId() }),
      });
      const d = await r.json();
      if (!r.ok) {
        toast({ title: "Device Switch Failed", description: d.error, variant: "destructive" });
        return;
      }
      setDeviceConflict(null);
      toast({ title: "Device Switched Successfully", description: "Previous device session has been signed out." });
      await queryClient.invalidateQueries();
      setLocation("/");
    } finally {
      setTransferringDevice(false);
    }
  };

  const handleLocate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lon } = pos.coords;
        setCoords({ lat, lon });
        setLocating(false);
        try {
          const r = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`,
            { headers: { "Accept-Language": "en" } },
          );
          const d = await r.json() as { address?: { city?: string; town?: string; state_district?: string } };
          const detected = d.address?.city || d.address?.town || d.address?.state_district || "";
          if (detected && !city) setCity(detected);
        } catch { /* ignore */ }
      },
      () => {
        setLocating(false);
        toast({ title: "Could not detect location", description: "Please type your city manually." });
      },
      { timeout: 10_000 },
    );
  };

  const isRegister = step === "OTP_REGISTER";

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row w-full bg-background">

      {/* Left hero */}
      <div className="hidden lg:flex flex-1 bg-primary items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] mix-blend-overlay" />
        {/* Decorative circles */}
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-white/5 rounded-full" />
        <div className="absolute -bottom-32 -left-16 w-96 h-96 bg-white/5 rounded-full" />

        <div className="relative z-10 max-w-md text-primary-foreground">
          <h1 className="text-6xl font-bold tracking-tighter mb-4">Fitnex</h1>
          <p className="text-2xl font-medium opacity-90 leading-snug mb-8">
            One Pass. Every Fitness Experience in your city.
          </p>

          {/* Activity pills */}
          <div className="flex flex-wrap gap-2 mb-10">
            {[
              { emoji: "🏋️", label: "Gym" },
              { emoji: "🧘", label: "Yoga" },
              { emoji: "⚽", label: "Football" },
              { emoji: "🏏", label: "Cricket" },
              { emoji: "🥊", label: "Boxing" },
              { emoji: "🏊", label: "Swimming" },
              { emoji: "🎾", label: "Badminton" },
              { emoji: "🏃", label: "CrossFit" },
            ].map(({ emoji, label }) => (
              <span key={label} className="flex items-center gap-1.5 bg-white/15 backdrop-blur-sm text-white text-sm font-medium px-3 py-1.5 rounded-full border border-white/20">
                <span>{emoji}</span>{label}
              </span>
            ))}
          </div>

          {/* RKS Global branding */}
          <div className="flex items-center gap-3 border-t border-white/20 pt-6">
            <img src="/rks-logo.png" alt="RKS Global" className="h-8 w-8 object-contain bg-white/10 rounded-full p-1" />
            <div>
              <p className="text-xs font-bold text-white/90 leading-tight">RKS Global</p>
              <p className="text-[11px] text-white/60 leading-tight">RKS Global AI Consulting Pvt. Ltd.</p>
              <p className="text-[10px] text-white/50 leading-tight">Greater Noida, Uttar Pradesh</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md space-y-6">

          {/* Mobile hero — only shown on small screens */}
          <div className="lg:hidden">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-2xl shrink-0">F</div>
              <span className="font-bold text-2xl tracking-tight">Fitnex</span>
            </div>
            <p className="text-sm text-muted-foreground mb-3">One Pass. Every Fitness Experience in your city.</p>
            <div className="flex gap-1.5 flex-wrap mb-2">
              {["🏋️ Gym","🧘 Yoga","⚽ Football","🏏 Cricket","🥊 Boxing","🏊 Swimming"].map((a) => (
                <span key={a} className="text-xs bg-orange-50 text-orange-700 border border-orange-200 px-2 py-0.5 rounded-full font-medium">{a}</span>
              ))}
            </div>
          </div>

          {/* Remembered device — quick-login card */}
          {step === "PHONE" && remembered && (
            <Card className="border-primary/40 bg-primary/5">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Smartphone className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">
                      {remembered.name ?? remembered.phone}
                    </p>
                    <p className="text-xs text-muted-foreground">{remembered.phone} · remembered device</p>
                  </div>
                </div>
                <div className="flex gap-2 mt-3">
                  <Button
                    className="flex-1"
                    onClick={handleDeviceLogin}
                    disabled={autoLogging}
                  >
                    {autoLogging
                      ? <Loader2 className="w-4 h-4 animate-spin" />
                      : "Continue without OTP"}
                  </Button>
                  <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={forgetDevice}>
                    Not you?
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Referral invite banner (only when referred via URL on phone step) */}
          {step === "PHONE" && referralCode && referrerName && (
            <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl p-3 text-sm text-green-800">
              <Gift className="w-5 h-5 shrink-0 text-green-600" />
              <span><strong>{referrerName}</strong> invited you! Sign up and both of you earn <strong>10 Bharat Credits</strong>.</span>
            </div>
          )}

          <Card className="border-none shadow-xl bg-card/50 backdrop-blur-xl">
            <CardHeader className="space-y-2 pb-6">
              <CardTitle className="text-3xl font-bold">
                {step === "PHONE"     ? "Get Started"
                  : isRegister       ? "Create Account"
                  : "Welcome Back"}
              </CardTitle>
              <CardDescription className="text-base">
                {step === "PHONE"
                  ? "Enter your mobile number to sign in or create a new account."
                  : isRegister
                  ? `We sent a code to ${phone}. Fill in your details to get started.`
                  : `Enter the 6-digit code we sent to ${phone}.`}
              </CardDescription>
            </CardHeader>

            <CardContent>

              {/* ── PHONE STEP ─────────────────────────────────────────── */}
              {step === "PHONE" && (
                <form onSubmit={handleRequestOtp} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="phone">Mobile Number</Label>
                    <Input
                      id="phone"
                      type="tel"
                      inputMode="numeric"
                      placeholder="e.g. 9876543210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      className="text-lg h-12"
                      autoFocus
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full h-12 text-lg font-semibold"
                    disabled={requestOtp.isPending || phone.length < 10}
                  >
                    {requestOtp.isPending
                      ? <Loader2 className="w-5 h-5 animate-spin" />
                      : <><span>Continue</span><ArrowRight className="w-5 h-5 ml-2" /></>}
                  </Button>

                  <div className="relative py-2">
                    <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        toast({
                          title: oauthStatus.googleConfigured ? "Google OIDC Ready" : "Google Sign-In Setup Pending",
                          description: oauthStatus.googleConfigured
                            ? "Google Identity Services ready."
                            : "Owner action needed: set GOOGLE_OAUTH_CLIENT_ID in environment.",
                        })
                      }
                    >
                      Google {oauthStatus.googleConfigured ? "" : "(Setup)"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        toast({
                          title: oauthStatus.appleConfigured ? "Apple Sign-In Ready" : "Apple Sign-In Setup Pending",
                          description: oauthStatus.appleConfigured
                            ? "Apple JS SDK ready."
                            : "Owner action needed: set APPLE_CLIENT_ID in environment.",
                        })
                      }
                    >
                      Apple {oauthStatus.appleConfigured ? "" : "(Setup)"}
                    </Button>
                  </div>
                </form>
              )}

              {deviceConflict && (
                <div className="mt-4 p-3.5 rounded-xl border border-amber-300 bg-amber-50 space-y-2 text-xs text-amber-950">
                  <div className="font-bold">Active Device Conflict Detected</div>
                  <p>{deviceConflict}</p>
                  <Button
                    type="button"
                    size="sm"
                    disabled={transferringDevice || otp.length < 6}
                    onClick={handleConfirmDeviceSwitch}
                  >
                    {transferringDevice && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
                    Switch to This Device (Sign Out Old Device)
                  </Button>
                </div>
              )}

              {/* ── OTP LOGIN (returning user — OTP only) ──────────────── */}
              {step === "OTP_LOGIN" && (
                <form onSubmit={handleVerifyOtp} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="otp">6-Digit Code</Label>
                    <Input
                      id="otp"
                      ref={otpInputRef}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="······"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      className="text-3xl h-14 tracking-[0.5em] text-center font-mono"
                      required
                    />
                    {devOtp && (
                      <p className="text-xs text-muted-foreground">
                        Dev hint: <span className="font-mono font-bold text-primary">{devOtp}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="remember-login"
                      checked={rememberMe}
                      onCheckedChange={(v) => setRememberMe(!!v)}
                    />
                    <label htmlFor="remember-login" className="text-sm text-muted-foreground cursor-pointer select-none">
                      Remember this device (skip OTP next time)
                    </label>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-12 text-lg font-semibold"
                    disabled={verifyOtp.isPending || otp.length < 6}
                  >
                    {verifyOtp.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "Verify & Login"}
                  </Button>
                  <div className="text-center">
                    <button type="button" onClick={() => { setStep("PHONE"); setOtp(""); }} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                      ← Change number
                    </button>
                  </div>
                </form>
              )}

              {/* ── OTP REGISTER (new user — full form) ────────────────── */}
              {step === "OTP_REGISTER" && (
                <form onSubmit={handleVerifyOtp} className="space-y-4">

                  {/* OTP */}
                  <div className="space-y-2">
                    <Label htmlFor="otp">Verification Code</Label>
                    <Input
                      id="otp"
                      ref={otpInputRef}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="······"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      className="text-3xl h-14 tracking-[0.5em] text-center font-mono"
                      required
                    />
                    {devOtp && (
                      <p className="text-xs text-muted-foreground">
                        Dev hint: <span className="font-mono font-bold text-primary">{devOtp}</span>
                      </p>
                    )}
                  </div>

                  {/* Full Name */}
                  <div className="space-y-2">
                    <Label htmlFor="fullName">
                      Full Name <span className="text-destructive text-xs">*</span>
                    </Label>
                    <Input
                      id="fullName"
                      type="text"
                      placeholder="Rahul Sharma"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="h-11"
                      required
                    />
                  </div>

                  {/* City + detect location */}
                  <div className="space-y-2">
                    <Label htmlFor="city">Your City</Label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          id="city"
                          type="text"
                          placeholder="e.g. Delhi, Bengaluru…"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="h-11 pl-9"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className={`h-11 w-11 shrink-0 ${coords ? "border-green-500 text-green-600" : ""}`}
                        onClick={handleLocate}
                        disabled={locating}
                        title="Detect my location"
                      >
                        {locating
                          ? <Loader2 className="w-4 h-4 animate-spin" />
                          : coords
                          ? <CheckCircle2 className="w-4 h-4" />
                          : <LocateFixed className="w-4 h-4" />}
                      </Button>
                    </div>
                    {coords && (
                      <p className="text-xs text-green-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Location captured — we'll show gyms near you.
                      </p>
                    )}
                  </div>

                  {/* Referral / Promo Code */}
                  <div className="space-y-2">
                    <Label htmlFor="refCode">
                      Referral / Promo Code <span className="text-muted-foreground text-xs">(optional)</span>
                    </Label>
                    <Input
                      id="refCode"
                      type="text"
                      placeholder="e.g. ABCD1234"
                      value={referralCode}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
                        setReferralCode(val);
                        setReferrerName(null);
                        if (val) localStorage.setItem(REF_KEY, val);
                      }}
                      className="h-11 tracking-widest font-mono"
                      maxLength={8}
                    />
                    {referralCode.length >= 6 && referralQuery.isSuccess && referrerName && (
                      <p className="text-xs text-green-600 font-medium flex items-center gap-1">
                        <Gift className="w-3 h-3" /> Valid! You and {referrerName} will each earn 10 credits.
                      </p>
                    )}
                    {referralCode.length >= 6 && referralQuery.isError && (
                      <p className="text-xs text-red-500">Code not found — double-check it.</p>
                    )}
                  </div>

                  <div className="space-y-2 rounded-lg border p-3 bg-muted/20 text-xs">
                    <div className="flex items-start gap-2">
                      <Checkbox
                        id="adult-register"
                        checked={adultConfirmed}
                        onCheckedChange={(v) => setAdultConfirmed(!!v)}
                      />
                      <label htmlFor="adult-register" className="cursor-pointer select-none leading-tight">
                        I confirm I am 18+ years old (required unless verifiable parental consent is provided under DPDP Rules).
                      </label>
                    </div>
                    <div className="flex items-start gap-2">
                      <Checkbox
                        id="marketing-optin-register"
                        checked={marketingOptIn}
                        onCheckedChange={(v) => setMarketingOptIn(!!v)}
                      />
                      <label htmlFor="marketing-optin-register" className="text-muted-foreground cursor-pointer select-none leading-tight">
                        [Optional] Send me fitness offers, slot discounts & gym updates (unchecked by default; never required for Fitnex access).
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="remember-register"
                      checked={rememberMe}
                      onCheckedChange={(v) => setRememberMe(!!v)}
                    />
                    <label htmlFor="remember-register" className="text-sm text-muted-foreground cursor-pointer select-none">
                      Remember this device (skip OTP next time)
                    </label>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-12 text-lg font-semibold"
                    disabled={verifyOtp.isPending || otp.length < 6 || !fullName.trim()}
                  >
                    {verifyOtp.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "Create Account & Login"}
                  </Button>

                  <div className="text-center">
                    <button type="button" onClick={() => { setStep("PHONE"); setOtp(""); }} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                      ← Change number
                    </button>
                  </div>
                </form>
              )}

            </CardContent>
          </Card>

          {/* Step progress dots */}
          <div className="flex items-center justify-center gap-2">
            <div className={`w-2 h-2 rounded-full transition-colors ${step === "PHONE" ? "bg-primary" : "bg-primary/40"}`} />
            <div className={`w-2 h-2 rounded-full transition-colors ${step !== "PHONE" ? "bg-primary" : "bg-primary/30"}`} />
          </div>

          {/* Powered by — RKS Global */}
          <div className="flex flex-col items-center gap-1 pt-1">
            <div className="flex items-center gap-2">
              <img src="/rks-logo.png" alt="RKS Global" className="h-5 w-5 object-contain opacity-80" />
              <span className="text-xs font-bold text-foreground/70">RKS Global</span>
            </div>
            <p className="text-[10px] text-muted-foreground text-center leading-tight">
              RKS Global AI Consulting Pvt. Ltd. · Greater Noida, Uttar Pradesh
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
