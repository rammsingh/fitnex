export type ModuleId = "user" | "partner" | "admin" | "marketing";

export interface ModuleConfig {
  id: ModuleId;
  label: string;
  hint: string;
  bg: string;
  bannerBg: string;
  bannerText: string;
  accentClass: string;
  routes: string[];
}

export const MODULES: Record<ModuleId, ModuleConfig> = {
  user: {
    id: "user",
    label: "USER MODULE",
    hint: "Discover gyms nearby · Book sessions · Manage your wallet",
    bg: "#F0F2F5",
    bannerBg: "#87CEFA",
    bannerText: "#0D47A1",
    accentClass: "border-sky-400",
    routes: ["/", "/facility", "/bookings", "/wallet"],
  },
  partner: {
    id: "partner",
    label: "PARTNER CONTROL PANEL",
    hint: "Manage facilities · Scan check-ins · Track earnings & payouts",
    bg: "#FFF3E0",
    bannerBg: "#FFCC80",
    bannerText: "#E65100",
    accentClass: "border-orange-400",
    routes: ["/partner", "/admin"],
  },
  admin: {
    id: "admin",
    label: "ADMIN MODULE",
    hint: "Platform overview · Credits sold vs. realized · User analytics",
    bg: "#D3D3D3",
    bannerBg: "#BDBDBD",
    bannerText: "#212121",
    accentClass: "border-gray-500",
    routes: ["/admin-panel"],
  },
  marketing: {
    id: "marketing",
    label: "MARKETING MODULE",
    hint: "Promo codes · Campaigns · Referral tracking",
    bg: "#FFFFE0",
    bannerBg: "#FFF59D",
    bannerText: "#F57F17",
    accentClass: "border-yellow-400",
    routes: ["/marketing"],
  },
};

export function getModuleForPath(path: string): ModuleConfig {
  if (path.startsWith("/admin-panel")) return MODULES.admin;
  if (path.startsWith("/marketing") || path.startsWith("/growth")) return MODULES.marketing;
  if (path.startsWith("/partner") || path.startsWith("/admin")) return MODULES.partner;
  return MODULES.user;
}

export const MODULE_NAV_ORDER: ModuleId[] = ["user", "partner", "admin", "marketing"];

export const MODULE_COLORS: Record<ModuleId, { badge: string; dot: string }> = {
  user:      { badge: "bg-sky-100 text-sky-800 border-sky-300",        dot: "bg-sky-500" },
  partner:   { badge: "bg-orange-100 text-orange-800 border-orange-300", dot: "bg-orange-500" },
  admin:     { badge: "bg-gray-200 text-gray-800 border-gray-400",       dot: "bg-gray-600" },
  marketing: { badge: "bg-yellow-100 text-yellow-800 border-yellow-400", dot: "bg-yellow-500" },
};
