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
  QrCode,
  User as UserIcon,
  Layers,
  LifeBuoy,
  Sparkles,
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

const ROLE_ALLOWED_MODULES: Record<string, ModuleId[]> = {
  USER:      ["user"],
  PARTNER:   ["user", "partner"],
  ADMIN:     ["user", "partner", "admin", "marketing"],
  MARKETING: ["user", "marketing"],
};

type NavLink = {
  href:   string;
  label:  string;
  module: ModuleId;
  match:  (p: string) => boolean;
  roles:  string[];
};

// Each link is scoped to ONE module — the nav only shows links for the active module
const ALL_NAV_LINKS: NavLink[] = [
  { href: "/",          label: "Discover",      module: "user",      match: (p) => p === "/" || p.startsWith("/facility"), roles: ["USER", "PARTNER", "ADMIN", "MARKETING"] },
  { href: "/bookings",  label: "Bookings",       module: "user",      match: (p) => p.startsWith("/bookings"),              roles: ["USER", "PARTNER", "ADMIN", "MARKETING"] },
  { href: "/wallet",    label: "Wallet",         module: "user",      match: (p) => p === "/wallet",                        roles: ["USER", "PARTNER", "ADMIN", "MARKETING"] },
  { href: "/support",   label: "Support",        module: "user",      match: (p) => p === "/support",                       roles: ["USER", "PARTNER", "ADMIN", "MARKETING"] },
  { href: "/profile",   label: "My Profile",     module: "user",      match: (p) => p === "/profile",                      roles: ["USER", "PARTNER", "ADMIN", "MARKETING"] },
  { href: "/partner",   label: "Partner Desk",   module: "partner",   match: (p) => p.startsWith("/partner"),              roles: ["PARTNER", "ADMIN"] },
  { href: "/admin",     label: "Partner Hub",    module: "partner",   match: (p) => p.startsWith("/admin") && !p.startsWith("/admin-panel"), roles: ["PARTNER", "ADMIN"] },
  { href: "/support?audience=PARTNER", label: "Support", module: "partner", match: (p) => p.startsWith("/support"), roles: ["PARTNER", "ADMIN"] },
  { href: "/admin-panel", label: "Control Tower", module: "admin",    match: (p) => p.startsWith("/admin-panel"),           roles: ["ADMIN"] },
  { href: "/growth",    label: "AI Growth Engine", module: "admin",   match: (p) => p.startsWith("/growth"),                roles: ["ADMIN"] },
  { href: "/marketing", label: "Marketing Hub",  module: "marketing", match: (p) => p.startsWith("/marketing"),            roles: ["MARKETING", "ADMIN"] },
  { href: "/growth",    label: "AI Command",     module: "marketing", match: (p) => p.startsWith("/growth"),                roles: ["MARKETING", "ADMIN"] },
];

type MobileLink = {
  href:   string;
  Icon:   React.ElementType;
  label:  string;
  module: ModuleId;
  match:  (p: string) => boolean;
  roles:  string[];
};

const MOBILE_NAV_LINKS: MobileLink[] = [
  { href: "/",           Icon: MapPin,      label: "Discover", module: "user",      match: (p) => p === "/" || p.startsWith("/facility"), roles: ["USER", "PARTNER", "ADMIN", "MARKETING"] },
  { href: "/bookings",   Icon: Calendar,    label: "Bookings", module: "user",      match: (p) => p.startsWith("/bookings"),              roles: ["USER", "PARTNER", "ADMIN", "MARKETING"] },
  { href: "/wallet",     Icon: WalletIcon,  label: "Wallet",   module: "user",      match: (p) => p === "/wallet",                        roles: ["USER", "PARTNER", "ADMIN", "MARKETING"] },
  { href: "/support",    Icon: LifeBuoy,    label: "Support",  module: "user",      match: (p) => p === "/support",                       roles: ["USER", "PARTNER", "ADMIN", "MARKETING"] },
  { href: "/profile",    Icon: UserIcon,    label: "Profile",  module: "user",      match: (p) => p === "/profile",                       roles: ["USER", "PARTNER", "ADMIN", "MARKETING"] },
  { href: "/partner",    Icon: QrCode,      label: "Desk",     module: "partner",   match: (p) => p.startsWith("/partner"),               roles: ["PARTNER", "ADMIN"] },
  { href: "/admin",      Icon: Building2,   label: "Hub",      module: "partner",   match: (p) => p.startsWith("/admin") && !p.startsWith("/admin-panel"), roles: ["PARTNER", "ADMIN"] },
  { href: "/support?audience=PARTNER", Icon: LifeBuoy, label: "Help", module: "partner", match: (p) => p.startsWith("/support"), roles: ["PARTNER", "ADMIN"] },
  { href: "/admin-panel",Icon: ShieldCheck, label: "Tower",    module: "admin",     match: (p) => p.startsWith("/admin-panel"),           roles: ["ADMIN"] },
  { href: "/growth",     Icon: Sparkles,    label: "AI Hub",   module: "admin",     match: (p) => p.startsWith("/growth"),                roles: ["ADMIN"] },
  { href: "/marketing",  Icon: Megaphone,   label: "Mktg",     module: "marketing", match: (p) => p.startsWith("/marketing"),             roles: ["MARKETING", "ADMIN"] },
  { href: "/growth",     Icon: Sparkles,    label: "AI Hub",   module: "marketing", match: (p) => p.startsWith("/growth"),                roles: ["MARKETING", "ADMIN"] },
];

// Per-module header styling — user module uses clean white/neutral
const MODULE_HEADER: Record<ModuleId, { headerBg: string; headerBorder: string; accent: string; badge: string }> = {
  user:      { headerBg: "bg-white",                 headerBorder: "border-gray-200",   accent: "text-primary",       badge: "bg-orange-50 text-orange-700 border-orange-200" },
  partner:   { headerBg: "bg-orange-50",             headerBorder: "border-orange-300", accent: "text-orange-600",    badge: "bg-orange-100 text-orange-800 border-orange-300" },
  admin:     { headerBg: "bg-gray-100",              headerBorder: "border-gray-400",   accent: "text-gray-800",      badge: "bg-gray-200 text-gray-800 border-gray-400" },
  marketing: { headerBg: "bg-yellow-50",             headerBorder: "border-yellow-400", accent: "text-yellow-700",    badge: "bg-yellow-100 text-yellow-800 border-yellow-400" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { data } = useGetMe();
  const logout = useLogout();
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const mod = getModuleForPath(location);
  const header = MODULE_HEADER[mod.id];
  const userRole: string = (data as { user?: { role?: string } } | undefined)?.user?.role ?? "USER";
  const isSuperAdmin: boolean = (data as { user?: { isSuperAdmin?: boolean } } | undefined)?.user?.isSuperAdmin ?? false;
  const userName: string = (data as { user?: { fullName?: string } } | undefined)?.user?.fullName ?? "";
  const userPhone: string = (data as { user?: { phone?: string } } | undefined)?.user?.phone ?? "";

  const allowedModules = isSuperAdmin
    ? MODULE_NAV_ORDER
    : (ROLE_ALLOWED_MODULES[userRole] ?? ["user"]);

  // Only show nav links scoped to the active module + allowed by role
  const visibleNavLinks = ALL_NAV_LINKS.filter(
    (l) => l.module === mod.id && (isSuperAdmin || l.roles.includes(userRole)),
  );

  const visibleMobileNav = MOBILE_NAV_LINKS.filter(
    (l) => l.module === mod.id && (isSuperAdmin || l.roles.includes(userRole)),
  );

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => setLocation("/login"),
    });
  };

  const multiModule = allowedModules.length > 1;

  return (
    <div className="min-h-[100dvh] flex flex-col w-full bg-gray-50">

      {/* ── Main header ── */}
      <header className={`sticky top-0 z-50 w-full border-b shadow-sm ${header.headerBg} ${header.headerBorder}`}>
        <div className="container max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">

          {/* Logo + module badge */}
          <div className="flex items-center gap-3 shrink-0">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-base shrink-0">
                F
              </div>
              <span className="font-bold text-base tracking-tight hidden sm:block">Fitnex</span>
            </Link>
            {/* Module badge — only when not in user module */}
            {mod.id !== "user" && (
              <span className={`hidden sm:inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider ${header.badge}`}>
                {mod.id === "partner" && <Building2 className="w-3 h-3" />}
                {mod.id === "admin" && <ShieldCheck className="w-3 h-3" />}
                {mod.id === "marketing" && <Megaphone className="w-3 h-3" />}
                {mod.id === "partner" ? "Partner" : mod.id === "admin" ? "Admin" : "Marketing"}
              </span>
            )}
            {isSuperAdmin && (
              <span className="hidden lg:inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border border-red-200 bg-red-50 text-red-700 uppercase tracking-wider">
                Super Admin
              </span>
            )}
          </div>

          {/* Desktop nav — scoped to active module */}
          <nav className="hidden md:flex items-center gap-1 flex-1 justify-center">
            {visibleNavLinks.map(({ href, label, match }) => (
              <Link
                key={href}
                href={href}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  match(location)
                    ? `${header.accent} bg-primary/8 font-semibold`
                    : "text-muted-foreground hover:text-foreground hover:bg-black/5"
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-2 shrink-0">
            {/* User chip — only user module, desktop */}
            {userName && mod.id === "user" && (
              <Link href="/profile">
                <div className="hidden lg:flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 transition-colors px-2.5 py-1 rounded-full text-xs font-medium text-gray-700 cursor-pointer">
                  <UserIcon className="w-3 h-3 shrink-0" />
                  <span className="truncate max-w-[100px]">{userName || userPhone}</span>
                </div>
              </Link>
            )}

            {/* Credit balance */}
            {data?.wallet && (
              <Link href="/wallet">
                <div className="flex items-center gap-1 bg-primary/10 text-primary px-2.5 py-1 rounded-full font-bold text-sm hover:bg-primary/20 transition-colors">
                  <WalletIcon className="w-3.5 h-3.5" />
                  <span>{data.wallet.totalBalance}</span>
                  <span className="text-xs font-normal opacity-70">Cr</span>
                </div>
              </Link>
            )}

            {/* Module switcher — only when user has multiple modules */}
            {multiModule && (
              <div className="relative">
                <button
                  onClick={() => setSwitcherOpen((v) => !v)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors hover:bg-black/5 ${header.badge}`}
                  title="Switch module"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span className="hidden sm:block">Switch</span>
                  <ChevronDown className="w-3 h-3 opacity-70" />
                </button>

                {switcherOpen && (
                  <div
                    className="absolute right-0 top-full mt-2 w-52 rounded-xl border border-gray-200 shadow-xl z-50 overflow-hidden bg-white"
                    onMouseLeave={() => setSwitcherOpen(false)}
                  >
                    <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground border-b bg-gray-50">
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
                            className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors hover:bg-gray-50 ${isActive ? "bg-gray-50" : ""}`}
                          >
                            <span className={`w-2 h-2 rounded-full shrink-0 ${colors.dot}`} />
                            <Icon className="w-4 h-4 shrink-0 text-gray-500" />
                            <div className="min-w-0">
                              <div className={`text-xs font-semibold truncate ${isActive ? "text-primary" : "text-gray-800"}`}>
                                {m.label.replace(" MODULE", "").replace(" CONTROL PANEL", "")}
                              </div>
                              <div className="text-[10px] text-muted-foreground truncate leading-tight">
                                {m.hint.split("·")[0].trim()}
                              </div>
                            </div>
                            {isActive && <span className="ml-auto text-[9px] bg-primary/10 text-primary px-1.5 py-0.5 rounded font-bold">Active</span>}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <NotificationBell />

            <Button variant="ghost" size="icon" onClick={handleLogout} className="hidden md:flex w-8 h-8 text-muted-foreground hover:text-foreground">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Module hint strip — non-user modules only, desktop */}
        {mod.id !== "user" && (
          <div className={`hidden md:block border-t ${header.headerBorder} px-4 py-1 text-center text-[11px] font-medium ${header.accent} opacity-80 bg-black/3`}>
            {mod.hint}
          </div>
        )}
      </header>

      <main className="flex-1 flex flex-col w-full">
        {children}
      </main>

      {/* ── Footer ── */}
      <footer className="hidden md:flex items-center justify-center gap-2 py-2.5 border-t text-[11px] text-muted-foreground bg-white">
        <span className="opacity-50">Powered by</span>
        <img src="/rks-logo.png" alt="RKS Global" className="h-5 w-5 object-contain opacity-80" />
        <span className="font-bold text-foreground/70">RKS Global</span>
        <span className="opacity-30">·</span>
        <span className="opacity-60">RKS Global AI Consulting Pvt. Ltd.</span>
        <span className="opacity-30">·</span>
        <span className="opacity-50">Greater Noida, Uttar Pradesh</span>
      </footer>

      {/* ── Mobile bottom nav — scoped to active module ── */}
      <nav className="md:hidden sticky bottom-0 z-50 bg-white border-t border-gray-200 shadow-[0_-2px_8px_rgba(0,0,0,0.06)] pb-safe">
        <div className="flex items-center justify-around h-14 px-2">
          {visibleMobileNav.slice(0, 5).map(({ href, Icon, label, match }) => {
            const active = match(location);
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-0.5 text-[10px] font-medium px-3 py-1 rounded-lg transition-colors ${
                  active ? "text-primary" : "text-gray-400"
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? "text-primary" : "text-gray-400"}`} />
                {label}
              </Link>
            );
          })}
          {/* Multi-module: show switcher as last item */}
          {multiModule && (
            <button
              onClick={() => setSwitcherOpen((v) => !v)}
              className="flex flex-col items-center gap-0.5 text-[10px] font-medium px-3 py-1 rounded-lg text-gray-400 transition-colors"
            >
              <Layers className="w-5 h-5" />
              Switch
            </button>
          )}
        </div>
        {/* Mobile module switcher panel */}
        {switcherOpen && multiModule && (
          <div className="absolute bottom-14 left-0 right-0 bg-white border border-gray-200 rounded-t-2xl shadow-2xl z-50 p-3">
            <div className="text-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground pb-2 border-b mb-2">
              Switch Module
            </div>
            <div className="grid grid-cols-2 gap-2">
              {allowedModules.map((id) => {
                const m = MODULES[id];
                const Icon = MODULE_ICONS[id];
                const isActive = mod.id === id;
                return (
                  <Link
                    key={id}
                    href={MODULE_ROUTES[id]}
                    onClick={() => setSwitcherOpen(false)}
                  >
                    <div className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-colors ${isActive ? "border-primary/30 bg-primary/5" : "border-gray-200 hover:bg-gray-50"}`}>
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-primary" : "text-gray-500"}`} />
                      <span className={`text-xs font-semibold ${isActive ? "text-primary" : "text-gray-700"}`}>
                        {m.label.replace(" MODULE", "").replace(" CONTROL PANEL", "")}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </nav>
    </div>
  );
}
