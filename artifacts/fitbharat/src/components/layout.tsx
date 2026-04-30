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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import NotificationBell from "@/components/notification-bell";
import { getModuleForPath, MODULE_NAV_ORDER, MODULES, MODULE_COLORS } from "@/lib/modules";
import type { ModuleId } from "@/lib/modules";
import { useState } from "react";

const MODULE_ROUTES: Record<ModuleId, string> = {
  user:      "/",
  vendor:    "/admin",
  admin:     "/admin-panel",
  marketing: "/marketing",
};

const MODULE_ICONS: Record<ModuleId, React.ElementType> = {
  user:      MapPin,
  vendor:    Building2,
  admin:     ShieldCheck,
  marketing: Megaphone,
};

const NAV_LINKS = [
  { href: "/",         label: "Discover",    match: (p: string) => p === "/" || p.startsWith("/facility") },
  { href: "/bookings", label: "Bookings",    match: (p: string) => p.startsWith("/bookings") },
  { href: "/wallet",   label: "Wallet",      match: (p: string) => p === "/wallet" },
  { href: "/vendor",   label: "Vendor Desk", match: (p: string) => p.startsWith("/vendor") },
  { href: "/admin",    label: "Partner",     match: (p: string) => p.startsWith("/admin") && !p.startsWith("/admin-panel") },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { data } = useGetMe();
  const logout = useLogout();
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const mod = getModuleForPath(location);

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
        </div>
        <div className="hidden md:flex items-center gap-1.5 font-normal normal-case tracking-normal text-[11px] opacity-80">
          <Info className="w-3 h-3 shrink-0" />
          <span>{mod.hint}</span>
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

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
            {NAV_LINKS.map(({ href, label, match }) => (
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

          {/* Right side: wallet + module switcher + bell + logout */}
          <div className="flex items-center gap-2">
            {data?.wallet && (
              <Link href="/wallet">
                <div className="flex items-center gap-1.5 bg-primary/10 text-primary px-2.5 py-1 rounded-full font-bold text-sm">
                  <WalletIcon className="w-3.5 h-3.5" />
                  <span>{data.wallet.totalBalance} Cr</span>
                </div>
              </Link>
            )}

            {/* Module switcher (Super-Admin toggle) */}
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
                  className="absolute right-0 top-full mt-1.5 w-52 rounded-xl border shadow-xl z-50 overflow-hidden"
                  style={{ backgroundColor: mod.bg }}
                  onMouseLeave={() => setSwitcherOpen(false)}
                >
                  <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground border-b">
                    Switch Module
                  </div>
                  {MODULE_NAV_ORDER.map((id) => {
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

      {/* ── Mobile bottom nav ── */}
      <nav
        className="md:hidden sticky bottom-0 z-50 border-t-2 pb-safe"
        style={{ backgroundColor: mod.bannerBg + "ee", borderColor: mod.bannerBg }}
      >
        <div className="flex items-center justify-around h-14 px-2">
          {[
            { href: "/",         Icon: MapPin,     label: "Discover",  match: (p: string) => p === "/" || p.startsWith("/facility") },
            { href: "/bookings", Icon: Calendar,   label: "Bookings",  match: (p: string) => p.startsWith("/bookings") },
            { href: "/wallet",   Icon: WalletIcon, label: "Wallet",    match: (p: string) => p === "/wallet" },
            { href: "/vendor",   Icon: QrCode,     label: "Vendor",    match: (p: string) => p.startsWith("/vendor") },
            { href: "/admin",    Icon: Building2,  label: "Partner",   match: (p: string) => p.startsWith("/admin") && !p.startsWith("/admin-panel") },
          ].map(({ href, Icon, label, match }) => {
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
