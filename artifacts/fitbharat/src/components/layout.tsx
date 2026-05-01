import { Link, useLocation } from "wouter";
import { useGetMe, useLogout } from "@workspace/api-client-react";
import {
  LogOut,
  MapPin,
  Wallet as WalletIcon,
  Calendar,
  Building2,
  ShieldCheck,
  Megaphone,
  ChevronDown,
  Info,
  QrCode,
  User as UserIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import NotificationBell from "@/components/notification-bell";
import { getModuleForPath, MODULE_NAV_ORDER, MODULES, MODULE_COLORS } from "@/lib/modules";
import type { ModuleId } from "@/lib/modules";
import { useState } from "react";

const MODULE_ROUTES: Record<ModuleId, string> = {
  user:      "/",
  partner:   "/admin",
  admin:     "/admin-panel",
  marketing: "/marketing",
};

const MODULE_ICONS: Record<ModuleId, React.ElementType> = {
  user:      MapPin,
  partner:   Building2,
  admin:     ShieldCheck,
  marketing: Megaphone,
};

// Which modules each role can access
const ROLE_ALLOWED_MODULES: Record<string, ModuleId[]> = {
  USER:      ["user"],
  PARTNER:   ["user", "partner"],
  ADMIN:     ["user", "partner", "admin", "marketing"],
  MARKETING: ["user", "marketing"],
};

type NavLink = {
  href: string;
  label: string;
  match: (p: string) => boolean;
  roles: string[];     // which roles can see this link
};

const ALL_NAV_LINKS: NavLink[] = [
  {
    href:  "/",
    label: "Discover",
    match: (p) => p === "/" || p.startsWith("/facility"),
    roles: ["USER", "PARTNER", "ADMIN", "MARKETING"],
  },
  {
    href:  "/bookings",
    label: "Bookings",
    match: (p) => p.startsWith("/bookings"),
    roles: ["USER", "PARTNER", "ADMIN", "MARKETING"],
  },
  {
    href:  "/wallet",
    label: "Wallet",
    match: (p) => p === "/wallet",
    roles: ["USER", "PARTNER", "ADMIN", "MARKETING"],
  },
  {
    href:  "/partner",
    label: "Partner Desk",
    match: (p) => p.startsWith("/partner"),
    roles: ["PARTNER", "ADMIN"],
  },
  {
    href:  "/admin",
    label: "Partner Hub",
    match: (p) => p.startsWith("/admin") && !p.startsWith("/admin-panel"),
    roles: ["PARTNER", "ADMIN"],
  },
  {
    href:  "/admin-panel",
    label: "Control Tower",
    match: (p) => p.startsWith("/admin-panel"),
    roles: ["ADMIN"],
  },
  {
    href:  "/marketing",
    label: "Marketing",
    match: (p) => p.startsWith("/marketing"),
    roles: ["MARKETING", "ADMIN"],
  },
  {
    href:  "/profile",
    label: "My Profile",
    match: (p) => p === "/profile",
    roles: ["USER", "PARTNER", "ADMIN", "MARKETING"],
  },
];

const MOBILE_NAV_LINKS = [
  { href: "/",           Icon: MapPin,      label: "Discover", match: (p: string) => p === "/" || p.startsWith("/facility"), roles: ["USER", "PARTNER", "ADMIN", "MARKETING"] },
  { href: "/bookings",   Icon: Calendar,    label: "Bookings", match: (p: string) => p.startsWith("/bookings"),              roles: ["USER", "PARTNER", "ADMIN", "MARKETING"] },
  { href: "/wallet",     Icon: WalletIcon,  label: "Wallet",   match: (p: string) => p === "/wallet",                       roles: ["USER", "PARTNER", "ADMIN", "MARKETING"] },
  { href: "/partner",    Icon: QrCode,      label: "Desk",     match: (p: string) => p.startsWith("/partner"),              roles: ["PARTNER", "ADMIN"] },
  { href: "/admin",      Icon: Building2,   label: "Hub",      match: (p: string) => p.startsWith("/admin") && !p.startsWith("/admin-panel"), roles: ["PARTNER", "ADMIN"] },
  { href: "/admin-panel",Icon: ShieldCheck, label: "Tower",    match: (p: string) => p.startsWith("/admin-panel"),          roles: ["ADMIN"] },
  { href: "/marketing",  Icon: Megaphone,   label: "Mktg",     match: (p: string) => p.startsWith("/marketing"),           roles: ["MARKETING", "ADMIN"] },
  { href: "/profile",    Icon: UserIcon,    label: "Profile",  match: (p: string) => p === "/profile",                      roles: ["USER", "PARTNER", "ADMIN", "MARKETING"] },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { data } = useGetMe();
  const logout = useLogout();
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const mod = getModuleForPath(location);
  const userRole: string = (data as { user?: { role?: string } } | undefined)?.user?.role ?? "USER";
  const isSuperAdmin: boolean = (data as { user?: { isSuperAdmin?: boolean } } | undefined)?.user?.isSuperAdmin ?? false;
  const userName: string = (data as { user?: { fullName?: string } } | undefined)?.user?.fullName ?? "";
  const userPhone: string = (data as { user?: { phone?: string } } | undefined)?.user?.phone ?? "";

  const allowedModules = isSuperAdmin
    ? MODULE_NAV_ORDER
    : (ROLE_ALLOWED_MODULES[userRole] ?? ["user"]);

  const visibleNavLinks = ALL_NAV_LINKS.filter(
    (l) => isSuperAdmin || l.roles.includes(userRole),
  );

  const visibleMobileNav = MOBILE_NAV_LINKS.filter(
    (l) => isSuperAdmin || l.roles.includes(userRole),
  );

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => setLocation("/login"),
    });
  };

  return (
    <div
      className="min-h-[100dvh] flex flex-col w-full transition-colors duration-300"
      style={{ backgroundColor: mod.bg }}
    >
      {/* ── Sticky module banner (sub-header) ── */}
      <div
        className="sticky top-0 z-[60] w-full py-1.5 px-4 flex items-center justify-between text-xs font-semibold tracking-widest uppercase shadow-sm"
        style={{ backgroundColor: mod.bannerBg, color: mod.bannerText }}
      >
        <div className="flex items-center gap-2">
          {(() => {
            const Icon = MODULE_ICONS[mod.id];
            return <Icon className="w-3.5 h-3.5 shrink-0" />;
          })()}
          <span>{mod.label}</span>
          {isSuperAdmin && (
            <span className="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider bg-black/20 normal-case">
              SUPER ADMIN
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {/* Name + Phone in banner — Admin / Partner / Marketing panels only */}
          {(mod.id === "admin" || mod.id === "partner" || mod.id === "marketing") && userName && (
            <div className="flex items-center gap-1.5 font-semibold normal-case tracking-normal text-[11px] bg-black/15 px-2.5 py-0.5 rounded-full">
              <UserIcon className="w-3 h-3 shrink-0" />
              <span className="truncate max-w-[100px]">{userName}</span>
              <span className="opacity-50">|</span>
              <span className="font-mono">{userPhone}</span>
            </div>
          )}
          <div className="hidden md:flex items-center gap-1.5 font-normal normal-case tracking-normal text-[11px] opacity-80">
            <Info className="w-3 h-3 shrink-0" />
            <span>{mod.hint}</span>
          </div>
        </div>
      </div>

      {/* ── Main header / navbar ── */}
      <header
        className={`sticky top-7 z-50 w-full border-b-2 ${mod.accentClass} backdrop-blur-md`}
        style={{ backgroundColor: `${mod.bg}dd` }}
      >
        <div className="container max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-lg">
              F
            </div>
            <span className="font-bold text-lg tracking-tight hidden sm:block">FitBharat</span>
          </Link>

          {/* Desktop nav — role-filtered */}
          <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
            {visibleNavLinks.map(({ href, label, match }) => (
              <Link
                key={href}
                href={href}
                className={`transition-colors hover:text-primary pb-0.5 border-b-2 ${
                  match(location)
                    ? "text-primary border-primary"
                    : "text-muted-foreground border-transparent"
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-2">
            {/* Welcome identity chip — User module only (other panels show it in top banner) */}
            {userName && mod.id === "user" && (
              <div className="hidden lg:flex items-center gap-1.5 bg-black/5 px-2.5 py-1 rounded-full text-xs font-medium text-muted-foreground max-w-[180px]">
                <UserIcon className="w-3 h-3 shrink-0" />
                <span className="truncate">{userName}</span>
                <span className="opacity-50">|</span>
                <span className="font-mono">{userPhone}</span>
              </div>
            )}

            {data?.wallet && (
              <Link href="/wallet">
                <div className="flex items-center gap-1.5 bg-primary/10 text-primary px-2.5 py-1 rounded-full font-bold text-sm">
                  <WalletIcon className="w-3.5 h-3.5" />
                  <span>{data.wallet.totalBalance} Cr</span>
                </div>
              </Link>
            )}

            {/* Module switcher — role-filtered */}
            <div className="relative">
              <button
                onClick={() => setSwitcherOpen((v) => !v)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors hover:bg-black/5"
                style={{ borderColor: mod.bannerBg, color: mod.bannerText, backgroundColor: `${mod.bannerBg}55` }}
                title="Switch module"
              >
                {(() => {
                  const Icon = MODULE_ICONS[mod.id];
                  return <Icon className="w-3.5 h-3.5" />;
                })()}
                <span className="hidden sm:block">{mod.label.split(" ")[0]}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>

              {switcherOpen && (
                <div
                  className="absolute right-0 top-full mt-1.5 w-56 rounded-xl border shadow-xl z-50 overflow-hidden"
                  style={{ backgroundColor: mod.bg }}
                  onMouseLeave={() => setSwitcherOpen(false)}
                >
                  <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground border-b">
                    Switch Module
                  </div>
                  {allowedModules.map((id) => {
                    const m = MODULES[id];
                    const Icon = MODULE_ICONS[id];
                    const colors = MODULE_COLORS[id];
                    const isActive = mod.id === id;
                    return (
                      <Link
                        key={id}
                        href={MODULE_ROUTES[id]}
                        onClick={() => setSwitcherOpen(false)}
                      >
                        <div
                          className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors hover:opacity-80 ${
                            isActive ? "opacity-100" : "opacity-70"
                          }`}
                          style={{ backgroundColor: isActive ? m.bannerBg + "66" : "transparent" }}
                        >
                          <span className={`w-2 h-2 rounded-full shrink-0 ${colors.dot}`} />
                          <Icon className="w-4 h-4 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{m.label}</div>
                            <div className="text-[10px] text-muted-foreground truncate leading-tight">
                              {m.hint.split("·")[0].trim()}
                            </div>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <NotificationBell />

            <Button variant="ghost" size="icon" onClick={handleLogout} className="hidden md:flex w-8 h-8">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Welcome strip (mobile) — User module only; Admin/Partner/Marketing show in top banner */}
        {userName && mod.id === "user" && (
          <div className="lg:hidden px-4 pb-2 text-[11px] text-muted-foreground flex items-center gap-1">
            <UserIcon className="w-3 h-3 shrink-0" />
            <span className="font-medium truncate">{userName}</span>
            <span className="opacity-40 mx-1">|</span>
            <span className="font-mono">{userPhone}</span>
          </div>
        )}
      </header>

      {/* ── Module hint strip (mobile) ── */}
      <div
        className="md:hidden px-4 py-1.5 text-[11px] text-center font-medium"
        style={{ backgroundColor: mod.bannerBg + "88", color: mod.bannerText }}
      >
        {mod.hint}
      </div>

      <main className="flex-1 flex flex-col w-full">
        {children}
      </main>

      {/* ── Powered By footer ── */}
      <footer className="hidden md:flex items-center justify-center gap-2.5 py-2 border-t text-[11px] text-muted-foreground bg-background/80 backdrop-blur-sm">
        <span className="opacity-60">Powered by</span>
        <img src="/rks-logo.png" alt="RKS Global" className="h-5 w-5 object-contain opacity-80" />
        <span className="font-semibold text-foreground/70">RKS Global AI Consulting Pvt. Ltd.</span>
        <span className="opacity-40">·</span>
        <span className="opacity-60">Greater Noida, Uttar Pradesh</span>
      </footer>

      {/* ── Mobile bottom nav — role-filtered ── */}
      <nav
        className="md:hidden sticky bottom-0 z-50 border-t-2 pb-safe"
        style={{ backgroundColor: mod.bannerBg + "ee", borderColor: mod.bannerBg }}
      >
        <div className="flex items-center justify-around h-14 px-2">
          {visibleMobileNav.slice(0, 5).map(({ href, Icon, label, match }) => {
            const active = match(location);
            return (
              <Link
                key={href}
                href={href}
                className="flex flex-col items-center gap-0.5 text-[10px] font-medium px-2 py-1 rounded-lg transition-colors"
                style={{ color: active ? mod.bannerText : `${mod.bannerText}99` }}
              >
                <Icon className="w-5 h-5" />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
