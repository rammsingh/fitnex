import { useState, useCallback, useEffect, useRef } from "react";
import type React from "react";
import {
  Copy, Check, Plus, Tag, Megaphone, Percent, Users, BarChart2,
  Mail, Building2, MapPin, Search, UserPlus, CheckCircle2, Loader2,
  Globe, Phone, Telescope, AlertCircle, ChevronDown, ChevronUp,
  Send, UserCheck, Sparkles, RefreshCw, MessageSquare, Instagram,
  Smartphone, AtSign, Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { useGetLeads, useCreateLead, useInviteLead, useAdminGetReferrals } from "@workspace/api-client-react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { getGetLeadsQueryKey } from "@workspace/api-client-react";

/* ── Promo Code types ──────────────────────────────────────────────── */
interface PromoCode {
  code: string;
  discount: number;
  type: "PERCENT" | "FLAT";
  maxUses: number;
  used: number;
  expiresIn: string;
  status: "ACTIVE" | "PAUSED" | "EXPIRED";
}

const SEED_CODES: PromoCode[] = [
  { code: "FITBHARAT50", discount: 50, type: "FLAT",    maxUses: 500,  used: 134, expiresIn: "30 days", status: "ACTIVE"  },
  { code: "WELCOME20",   discount: 20, type: "PERCENT", maxUses: 1000, used: 312, expiresIn: "60 days", status: "ACTIVE"  },
  { code: "YOGA10",      discount: 10, type: "FLAT",    maxUses: 200,  used: 200, expiresIn: "—",       status: "EXPIRED" },
  { code: "SUMMER25",    discount: 25, type: "PERCENT", maxUses: 300,  used: 88,  expiresIn: "15 days", status: "PAUSED"  },
];

const STATUS_BADGE: Record<string, string> = {
  ACTIVE:  "bg-green-100 text-green-800 border-green-300",
  PAUSED:  "bg-yellow-100 text-yellow-800 border-yellow-300",
  EXPIRED: "bg-gray-200 text-gray-600 border-gray-300",
};

const LEAD_STATUS_CONFIG: Record<string, { label: string; cls: string; icon: React.ElementType }> = {
  DISCOVERED: { label: "Discovered",  cls: "bg-blue-100 text-blue-800",   icon: Search },
  INVITED:    { label: "Invited",      cls: "bg-yellow-100 text-yellow-800", icon: Mail },
  REGISTERED: { label: "Registered",  cls: "bg-green-100 text-green-800", icon: CheckCircle2 },
};

const FACILITY_TYPE_LABELS: Record<string, string> = {
  GYM:  "Gym",
  YOGA: "Yoga Studio",
  CLUB: "Club",
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="p-1.5 rounded hover:bg-yellow-200 transition-colors"
    >
      {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
    </button>
  );
}

function generateCode(prefix: string, discount: number, type: string) {
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const tag = type === "PERCENT" ? `${discount}PCT` : `${discount}CR`;
  return `${prefix.toUpperCase()}${tag}${suffix}`;
}

/* ── OSM / Overpass discovery ──────────────────────────────────────── */
interface OsmElement {
  id: number;
  type: "node" | "way" | "relation";
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface DiscoveredPlace {
  osmId: number;
  name: string;
  type: "GYM" | "YOGA" | "CLUB";
  address: string;
  city: string;
  phone: string;
  website: string;
  lat: number;
  lon: number;
  distanceKm?: number;
}

const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const OVERPASS  = "https://overpass-api.de/api/interpreter";

async function geocodePincode(pincode: string): Promise<{ lat: number; lon: number; city: string } | null> {
  const url = `${NOMINATIM}?q=${encodeURIComponent(pincode + ", India")}&format=json&limit=1&addressdetails=1`;
  const res = await fetch(url, { headers: { "Accept-Language": "en", "User-Agent": "FitBharat/1.0" } });
  const data: Array<{ lat: string; lon: string; address?: { city?: string; town?: string; village?: string; county?: string } }> = await res.json();
  if (!data.length) return null;
  const { lat, lon, address } = data[0];
  const city = address?.city ?? address?.town ?? address?.village ?? address?.county ?? "";
  return { lat: parseFloat(lat), lon: parseFloat(lon), city };
}

function buildOverpassQuery(lat: number, lon: number, typeFilter: string, radius = 5000) {
  const r = radius;
  const around = `(around:${r},${lat},${lon})`;
  const parts: string[] = [];

  const wantGym  = typeFilter === "ALL" || typeFilter === "GYM";
  const wantYoga = typeFilter === "ALL" || typeFilter === "YOGA";
  const wantClub = typeFilter === "ALL" || typeFilter === "CLUB";

  if (wantGym) {
    parts.push(`node["amenity"="gym"]${around}`, `way["amenity"="gym"]${around}`);
    parts.push(`node["leisure"="fitness_centre"]${around}`, `way["leisure"="fitness_centre"]${around}`);
  }
  if (wantYoga) {
    parts.push(`node["sport"="yoga"]${around}`, `way["sport"="yoga"]${around}`);
    parts.push(`node["leisure"="yoga_studio"]${around}`, `way["leisure"="yoga_studio"]${around}`);
  }
  if (wantClub) {
    parts.push(`node["leisure"="sports_centre"]${around}`, `way["leisure"="sports_centre"]${around}`);
    parts.push(`node["leisure"="health_club"]${around}`,   `way["leisure"="health_club"]${around}`);
  }
  return `[out:json][timeout:30];(${parts.join(";")};);out center body;`;
}

function classifyOsmElement(el: OsmElement): "GYM" | "YOGA" | "CLUB" {
  const tags = el.tags ?? {};
  const sport   = tags.sport ?? "";
  const leisure = tags.leisure ?? "";
  if (sport === "yoga" || leisure === "yoga_studio") return "YOGA";
  if (leisure === "sports_centre" || leisure === "health_club") return "CLUB";
  return "GYM";
}

function osmToPlace(el: OsmElement): DiscoveredPlace | null {
  const tags = el.tags ?? {};
  const name = tags.name ?? tags["name:en"] ?? "";
  if (!name) return null;
  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  if (!lat || !lon) return null;

  const addrParts = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
  const city = tags["addr:city"] ?? tags["addr:town"] ?? tags["addr:state"] ?? "";
  const address = addrParts || tags["addr:full"] || city || "India";

  return {
    osmId:   el.id,
    name,
    type:    classifyOsmElement(el),
    address,
    city,
    phone:   tags.phone ?? tags["contact:phone"] ?? "",
    website: tags.website ?? tags["contact:website"] ?? tags.url ?? "",
    lat,
    lon,
  };
}

// Query our pre-seeded local database via the backend API
async function queryLocalDB(
  lat: number,
  lon: number,
  type: string,
  radius = 5,
): Promise<DiscoveredPlace[]> {
  const params = new URLSearchParams({
    lat:    String(lat),
    lon:    String(lon),
    radius: String(radius),
    type,
    limit:  "80",
  });
  const base = import.meta.env.BASE_URL;
  const r = await fetch(`${base}api/discover/near?${params.toString()}`);
  if (!r.ok) return [];
  const data: {
    total: number;
    source: string;
    results: {
      id: number; name: string; type: string; city: string;
      region: string; address: string; phone: string; website: string;
      latitude: number; longitude: number; distanceKm: number;
    }[];
  } = await r.json();
  return data.results.map((row) => ({
    osmId:      row.id,
    name:       row.name,
    type:       row.type as "GYM" | "YOGA" | "CLUB",
    city:       row.city,
    address:    row.address,
    phone:      row.phone,
    website:    row.website,
    lat:        row.latitude,
    lon:        row.longitude,
    distanceKm: row.distanceKm,
  }));
}

// Query our database by city name directly (no geocoding needed)
async function queryLocalByCity(
  city: string,
  type: string,
): Promise<DiscoveredPlace[]> {
  const params = new URLSearchParams({ city, type, limit: "150" });
  const base = import.meta.env.BASE_URL;
  const r = await fetch(`${base}api/osm/facilities?${params.toString()}`);
  if (!r.ok) return [];
  const json: {
    total: number;
    offset: number;
    results: {
      id: number; name: string; type: string; city: string;
      pincode: string | null; address: string; phone: string;
      website: string; lat: number; lng: number;
    }[];
  } = await r.json();
  return (json.results ?? []).map((row) => ({
    osmId:   row.id,
    name:    row.name,
    type:    row.type as "GYM" | "YOGA" | "CLUB",
    city:    row.city,
    address: row.address,
    phone:   row.phone,
    website: row.website ?? "",
    lat:     row.lat,
    lon:     row.lng,
  }));
}

/* ── Email defaults ─────────────────────────────────────────────────── */
const DEFAULT_EMAIL_SUBJECT = "Boost your gym's reach with RKS Gym (FitBharat) 🚀";
const DEFAULT_EMAIL_BODY = `Hi {ownerName},

I hope you're having a high-energy week!

We're reaching out from RKS Global AI Consulting regarding our platform, RKS Gym (FitBharat) — an enterprise-scale fitness aggregator connecting premium fitness centers with active enthusiasts across Delhi NCR, Mumbai, and Bengaluru.

📍 <b>Increased Footfall:</b> We direct users looking for gyms near them straight to your doorstep.
💳 <b>Seamless Payments:</b> Credit-based payout logic ensures you get paid accurately and on time.
🤖 <b>AI-Driven Visibility:</b> Your facility stands out to the right demographic.

Are you open to a brief <b>5-minute chat</b> next week to discuss how we can drive more members to your club?

Best regards,
<b>The FitBharat Team</b>
RKS Global AI Consulting Pvt Ltd`;

/* ── Rich Text Toolbar ──────────────────────────────────────────────── */
function RichTextToolbar({ textareaRef, onChange }: {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onChange: (val: string) => void;
}) {
  const wrap = (open: string, close: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const selected = value.slice(s, e) || "text";
    const newVal = value.slice(0, s) + open + selected + close + value.slice(e);
    onChange(newVal);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(s + open.length, s + open.length + selected.length);
    }, 0);
  };
  const insert = (text: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const s = el.selectionStart;
    const newVal = el.value.slice(0, s) + text + el.value.slice(s);
    onChange(newVal);
    setTimeout(() => { el.focus(); el.setSelectionRange(s + text.length, s + text.length); }, 0);
  };
  return (
    <div className="flex items-center gap-0.5 px-2 py-1.5 border border-b-0 border-input rounded-t-md bg-muted/40 flex-wrap">
      <button type="button" title="Bold" onClick={() => wrap("<b>", "</b>")}
        className="px-2 py-1 rounded text-xs font-bold hover:bg-accent hover:text-accent-foreground transition-colors min-w-[28px]">B</button>
      <button type="button" title="Italic" onClick={() => wrap("<i>", "</i>")}
        className="px-2 py-1 rounded text-xs italic hover:bg-accent hover:text-accent-foreground transition-colors min-w-[28px]">I</button>
      <button type="button" title="Underline" onClick={() => wrap("<u>", "</u>")}
        className="px-2 py-1 rounded text-xs underline hover:bg-accent hover:text-accent-foreground transition-colors min-w-[28px]">U</button>
      <div className="w-px h-3.5 bg-border mx-1" />
      <button type="button" title="Bullet point" onClick={() => insert("\n• ")}
        className="px-2 py-1 rounded text-xs hover:bg-accent hover:text-accent-foreground transition-colors">• List</button>
      <button type="button" title="Line break" onClick={() => insert("\n")}
        className="px-2 py-1 rounded text-xs hover:bg-accent hover:text-accent-foreground transition-colors">↵ Break</button>
      <div className="w-px h-3.5 bg-border mx-1" />
      <button type="button" title="Insert link"
        onClick={() => {
          const url = window.prompt("Enter URL (e.g. https://fitbharat.in):");
          if (url) wrap(`<a href="${url}">`, "</a>");
        }}
        className="px-2 py-1 rounded text-xs hover:bg-accent hover:text-accent-foreground transition-colors">🔗 Link</button>
      <div className="w-px h-3.5 bg-border mx-1" />
      <button type="button" title="Reset to default template"
        onClick={() => onChange(DEFAULT_EMAIL_BODY)}
        className="px-2 py-1 rounded text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors">↺ Reset</button>
    </div>
  );
}

/* ── Pincode Discover Component ────────────────────────────────────── */
interface PincodeDiscoverProps {
  existingLeads: { name: string }[];
  onAddLead: (prefill: Partial<LeadPrefill>) => void;
}

interface LeadPrefill {
  name: string;
  type: "GYM" | "YOGA" | "CLUB";
  address: string;
  city: string;
  pincode: string;
  contactPhone: string;
}

function PincodeDiscover({ existingLeads, onAddLead }: PincodeDiscoverProps) {
  const [pincode,      setPincode]      = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [typeFilter,   setTypeFilter]   = useState("ALL");
  const [loading,      setLoading]      = useState(false);
  const [error,        setError]        = useState("");
  const [places,       setPlaces]       = useState<DiscoveredPlace[]>([]);
  const [searchLabel,  setSearchLabel]  = useState("");
  const [searched,     setSearched]     = useState(false);
  const [collapsed,    setCollapsed]    = useState(false);
  const [addedIds,      setAddedIds]      = useState<Set<number>>(new Set());
  const [dataSource,    setDataSource]    = useState<"local_db" | "overpass" | null>(null);

  // ── Cities list from DB ──────────────────────────────────────────────
  const { data: cities = [] } = useQuery<{ city: string; count: number }[]>({
    queryKey:  ["osm-cities"],
    queryFn:   () =>
      fetch(`${import.meta.env.BASE_URL}api/osm/cities`, { credentials: "include" })
        .then((r) => {
          if (!r.ok) throw new Error(`${r.status}`);
          return r.json() as Promise<{ city: string; count: number }[]>;
        }),
    staleTime: 5 * 60 * 1000, // cache 5 min
  });

  // ── Promo email (single) ────────────────────────────────────────────
  const [emailModal,    setEmailModal]    = useState<{ open: boolean; place: DiscoveredPlace | null }>({ open: false, place: null });
  const [emailInput,    setEmailInput]    = useState("");
  const [ownerInput,    setOwnerInput]    = useState("");
  const [emailSubject,  setEmailSubject]  = useState(DEFAULT_EMAIL_SUBJECT);
  const [emailBody,     setEmailBody]     = useState(DEFAULT_EMAIL_BODY);
  const emailBodyRef                      = useRef<HTMLTextAreaElement>(null);
  const [emailSending,  setEmailSending]  = useState(false);
  const [emailSentIds,  setEmailSentIds]  = useState<Set<number>>(new Set());

  // ── Promo email (bulk) ──────────────────────────────────────────────
  const [bulkOpen,      setBulkOpen]      = useState(false);
  const [bulkEmails,    setBulkEmails]    = useState<Record<number, string>>({});
  const [bulkOwners,    setBulkOwners]    = useState<Record<number, string>>({});
  const [bulkSending,   setBulkSending]   = useState(false);
  const [bulkDone,      setBulkDone]      = useState<{ ok: Set<number>; failed: Set<number> } | null>(null);
  const [bulkSubject,   setBulkSubject]   = useState(DEFAULT_EMAIL_SUBJECT);
  const [bulkBody,      setBulkBody]      = useState(DEFAULT_EMAIL_BODY);
  const bulkBodyRef                       = useRef<HTMLTextAreaElement>(null);
  const [selectedBulk,  setSelectedBulk]  = useState<Set<number>>(new Set());

  const existingNames = new Set(existingLeads.map((l) => l.name.toLowerCase()));

  const canSearch = pincode.length === 6 || selectedCity !== "";

  const handleSearch = useCallback(async () => {
    if (!canSearch) { setError("Enter a pincode or select a city"); return; }
    setLoading(true); setError(""); setPlaces([]); setSearched(false); setDataSource(null);

    try {
      // ── Mode A: city-only search (instant, DB only) ─────────────────
      if (pincode.length !== 6 && selectedCity) {
        const results = await queryLocalByCity(selectedCity, typeFilter);
        setPlaces(results);
        setSearchLabel(selectedCity);
        setDataSource("local_db");
        setSearched(true);
        return;
      }

      // ── Mode B: pincode search ───────────────────────────────────────
      const geo = await geocodePincode(pincode);
      if (!geo) { setError("Pincode not found. Try a different pincode."); setLoading(false); return; }

      // 1. Try local DB first (fast, no external API call)
      const localResults = await queryLocalDB(geo.lat, geo.lon, typeFilter, 5);
      if (localResults.length > 0) {
        const seen = new Set<string>();
        const deduped: DiscoveredPlace[] = [];
        for (const p of localResults) {
          const key = p.name.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          if (!p.city) p.city = geo.city;
          deduped.push(p);
        }
        setPlaces(deduped);
        setSearchLabel(pincode);
        setDataSource("local_db");
        setSearched(true);
        return;
      }

      // 2. Fallback: live Overpass query for unknown pincodes
      const query = buildOverpassQuery(geo.lat, geo.lon, typeFilter);
      const resp  = await fetch(OVERPASS, {
        method:  "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body:    `data=${encodeURIComponent(query)}`,
      });
      const json: { elements: OsmElement[] } = await resp.json();

      const results: DiscoveredPlace[] = [];
      const seen = new Set<string>();
      for (const el of json.elements) {
        const place = osmToPlace(el);
        if (!place) continue;
        const key = place.name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        if (!place.city) place.city = geo.city;
        results.push(place);
      }
      setPlaces(results);
      setSearchLabel(pincode);
      setDataSource("overpass");
      setSearched(true);
    } catch {
      setError("Search failed — please check your network and try again.");
    } finally {
      setLoading(false);
    }
  }, [pincode, selectedCity, typeFilter, canSearch]);

  const handleAdd = (p: DiscoveredPlace) => {
    onAddLead({ name: p.name, type: p.type, address: p.address, city: p.city || selectedCity, pincode: pincode || "", contactPhone: p.phone });
    setAddedIds((s) => new Set([...s, p.osmId]));
  };

  const openEmailModal = (place: DiscoveredPlace) => {
    setEmailModal({ open: true, place });
    setEmailInput("");
    setOwnerInput("");
    setEmailSubject(DEFAULT_EMAIL_SUBJECT);
    setEmailBody(DEFAULT_EMAIL_BODY);
  };

  const openBulkEmail = () => {
    setSelectedBulk(new Set(places.map((p) => p.osmId)));
    setBulkSubject(DEFAULT_EMAIL_SUBJECT);
    setBulkBody(DEFAULT_EMAIL_BODY);
    setBulkDone(null);
    setBulkOpen(true);
  };

  const handleSendSingle = async () => {
    const place = emailModal.place;
    if (!place || !emailInput.trim()) return;
    setEmailSending(true);
    try {
      const base = import.meta.env.BASE_URL;
      const resolvedBody = emailBody.replace(/\{ownerName\}/g, ownerInput.trim() || "Gym Manager");
      const r = await fetch(`${base}api/discover/promo-email`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: emailInput.trim(),
          facilityName: place.name,
          facilityAddress: place.address,
          ownerName: ownerInput.trim() || undefined,
          city: place.city,
          subject: emailSubject.trim() || DEFAULT_EMAIL_SUBJECT,
          body: resolvedBody,
        }),
      });
      if (r.ok) {
        setEmailSentIds((s) => new Set([...s, place.osmId]));
        setEmailModal({ open: false, place: null });
      }
    } finally {
      setEmailSending(false);
    }
  };

  const handleSendBulk = async () => {
    const items = places
      .filter((p) => selectedBulk.has(p.osmId) && bulkEmails[p.osmId]?.trim())
      .map((p) => {
        const owner = bulkOwners[p.osmId]?.trim() || "";
        const resolvedBody = bulkBody.replace(/\{ownerName\}/g, owner || "Gym Manager");
        return {
          to: bulkEmails[p.osmId].trim(),
          facilityName: p.name,
          facilityAddress: p.address,
          ownerName: owner || undefined,
          city: p.city,
          body: resolvedBody,
        };
      });
    if (!items.length) return;
    setBulkSending(true);
    setBulkDone(null);
    try {
      const base = import.meta.env.BASE_URL;
      const r = await fetch(`${base}api/discover/promo-bulk-email`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          subject: bulkSubject.trim() || DEFAULT_EMAIL_SUBJECT,
          body: bulkBody,
        }),
      });
      const data: { sent: number; failed: number; results: Array<{ facilityName: string; ok: boolean }> } = await r.json();
      const okSet    = new Set<number>();
      const failSet  = new Set<number>();
      for (const res of data.results) {
        const match = places.find((p) => p.name === res.facilityName);
        if (match) (res.ok ? okSet : failSet).add(match.osmId);
      }
      setBulkDone({ ok: okSet, failed: failSet });
      setEmailSentIds((s) => new Set([...s, ...okSet]));
    } finally {
      setBulkSending(false);
    }
  };

  return (
    <Card className="border-2 border-yellow-400 bg-yellow-50/60">
      <CardHeader className="pb-3 pt-4 px-5">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Telescope className="w-5 h-5 text-yellow-600" />
            Discover Gyms, Yoga & Clubs
            <span className="text-xs font-normal text-muted-foreground ml-1">powered by OpenStreetMap</span>
          </CardTitle>
          <button onClick={() => setCollapsed((c) => !c)} className="text-muted-foreground hover:text-foreground transition-colors">
            {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </CardHeader>

      {!collapsed && (
        <CardContent className="px-5 pb-5 space-y-4">
          {/* Input row */}
          <div className="flex flex-wrap gap-2 items-end">
            {/* Pincode */}
            <div className="space-y-1 min-w-[130px] flex-1">
              <label className="text-xs font-medium text-muted-foreground">Pincode</label>
              <div className="relative">
                <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  value={pincode}
                  onChange={(e) => { setPincode(e.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  placeholder="e.g. 560001"
                  className="pl-7 h-9 text-sm font-mono"
                  maxLength={6}
                />
              </div>
            </div>

            {/* OR divider */}
            <div className="flex items-center pb-1 text-xs text-muted-foreground font-medium select-none">or</div>

            {/* City dropdown */}
            <div className="space-y-1 min-w-[150px] flex-1">
              <label className="text-xs font-medium text-muted-foreground">
                City {cities.length > 0 ? `(${cities.length})` : ""}
              </label>
              <Select
                value={selectedCity || "__all__"}
                onValueChange={(v) => { setSelectedCity(v === "__all__" ? "" : v); setError(""); }}
              >
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Select city…" />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  <SelectItem value="__all__">Select city…</SelectItem>
                  {cities.map((c) => (
                    <SelectItem key={c.city} value={c.city}>
                      {c.city} ({c.count})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Facility Type */}
            <div className="space-y-1 min-w-[130px]">
              <label className="text-xs font-medium text-muted-foreground">Facility Type</label>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Types</SelectItem>
                  <SelectItem value="GYM">Gym</SelectItem>
                  <SelectItem value="YOGA">Yoga Studio</SelectItem>
                  <SelectItem value="CLUB">Club</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              onClick={handleSearch}
              disabled={loading || !canSearch}
              className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950 h-9"
            >
              {loading
                ? <><Loader2 className="w-4 h-4 animate-spin mr-1.5" />Searching…</>
                : <><Search className="w-4 h-4 mr-1.5" />Search</>
              }
            </Button>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Results */}
          {searched && !loading && (
            <div className="space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <p className="text-sm font-medium text-muted-foreground">
                  {places.length === 0
                    ? `No fitness facilities found ${searchLabel ? `in ${searchLabel}` : "for your search"}.`
                    : `Found ${places.length} facilit${places.length === 1 ? "y" : "ies"} ${searchLabel ? `in ${searchLabel}` : ""}`}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  {dataSource && places.length > 0 && (
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      dataSource === "local_db"
                        ? "bg-green-100 text-green-800"
                        : "bg-blue-100 text-blue-800"
                    }`}>
                      {dataSource === "local_db" ? "⚡ FitBharat Database" : "🌐 Live OpenStreetMap"}
                    </span>
                  )}
                  {places.length > 1 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={openBulkEmail}
                      className="border-orange-400 text-orange-800 hover:bg-orange-50 text-xs h-7 px-2"
                    >
                      <Send className="w-3 h-3 mr-1" /> Bulk Email ({places.length})
                    </Button>
                  )}
                </div>
              </div>

              {places.map((p) => {
                const alreadyLead = existingNames.has(p.name.toLowerCase());
                const justAdded   = addedIds.has(p.osmId);
                const typeLabel   = FACILITY_TYPE_LABELS[p.type] ?? p.type;
                return (
                  <div
                    key={p.osmId}
                    className="flex items-center gap-3 flex-wrap bg-white border border-yellow-200 rounded-lg px-4 py-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm">{p.name}</span>
                        <span className="text-xs px-1.5 py-0.5 rounded bg-yellow-100 text-yellow-800 font-medium">{typeLabel}</span>
                        {p.distanceKm !== undefined && (
                          <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 font-medium">
                            {p.distanceKm < 1 ? `${Math.round(p.distanceKm * 1000)} m` : `${p.distanceKm.toFixed(1)} km`}
                          </span>
                        )}
                        {alreadyLead && (
                          <span className="text-xs px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-medium">Already tracked</span>
                        )}
                      </div>
                      {p.address && (
                        <div className="flex items-center gap-1 mt-0.5 text-xs text-muted-foreground">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">{p.address}{p.city ? `, ${p.city}` : ""}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                        {p.phone && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Phone className="w-3 h-3" />{p.phone}
                          </span>
                        )}
                        {p.website && (
                          <a href={p.website} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-1 text-xs text-blue-600 hover:underline truncate max-w-[160px]">
                            <Globe className="w-3 h-3 shrink-0" />{p.website.replace(/^https?:\/\//, "")}
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                      {emailSentIds.has(p.osmId) ? (
                        <Badge variant="outline" className="text-xs border-emerald-300 text-emerald-700 bg-emerald-50">
                          <CheckCircle2 className="w-3 h-3 mr-1" /> Email Sent
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEmailModal(p)}
                          className="border-yellow-400 text-yellow-800 hover:bg-yellow-100"
                        >
                          <Mail className="w-3.5 h-3.5 mr-1" /> Send Email
                        </Button>
                      )}
                      {alreadyLead || justAdded ? (
                        <Badge variant="outline" className="text-xs border-green-300 text-green-700 bg-green-50">
                          <Check className="w-3 h-3 mr-1" /> In leads
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => handleAdd(p)}
                          className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950"
                        >
                          <UserPlus className="w-3.5 h-3.5 mr-1" /> Add as Lead
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!searched && !loading && (
            <p className="text-xs text-muted-foreground">
              Enter a 6-digit pincode <strong>or</strong> select a city from the dropdown to discover gyms, yoga studios, and clubs.
              City search returns instant results from our database of 11,000+ facilities.
              Pincode search first checks our database, then falls back to live OpenStreetMap data.
            </p>
          )}
        </CardContent>
      )}

      {/* ── Single Email Modal ─────────────────────────────────────── */}
      <Dialog open={emailModal.open} onOpenChange={(v) => setEmailModal((m) => ({ ...m, open: v }))}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-yellow-600" />
              Send Promo Email
            </DialogTitle>
          </DialogHeader>
          {emailModal.place && (
            <div className="space-y-4 py-1">
              {/* Facility info */}
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2 space-y-0.5">
                <p className="font-semibold text-sm">{emailModal.place.name}</p>
                {emailModal.place.address && (
                  <p className="text-xs text-muted-foreground">{emailModal.place.address}{emailModal.place.city ? `, ${emailModal.place.city}` : ""}</p>
                )}
              </div>

              {/* Recipient row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="owner-name" className="text-xs text-muted-foreground">Owner / Manager Name (optional)</Label>
                  <Input
                    id="owner-name"
                    placeholder="e.g. Rahul Sharma"
                    value={ownerInput}
                    onChange={(e) => setOwnerInput(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="email-addr" className="text-xs text-muted-foreground">Email Address *</Label>
                  <Input
                    id="email-addr"
                    type="email"
                    placeholder="owner@gymname.com"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                  />
                </div>
              </div>

              <Separator />

              {/* Email Subject */}
              <div className="space-y-1">
                <Label htmlFor="email-subject" className="text-xs font-medium">Email Subject *</Label>
                <Input
                  id="email-subject"
                  placeholder="Subject line…"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                />
              </div>

              {/* Email Body */}
              <div className="space-y-1">
                <Label htmlFor="email-body" className="text-xs font-medium">Email Content</Label>
                <p className="text-[11px] text-muted-foreground">
                  Use <code className="bg-muted px-1 rounded font-mono">{"{ownerName}"}</code> as a placeholder — replaced with the manager name on send.
                  Supports HTML tags: <code className="bg-muted px-1 rounded font-mono">&lt;b&gt;</code> <code className="bg-muted px-1 rounded font-mono">&lt;i&gt;</code> <code className="bg-muted px-1 rounded font-mono">&lt;a href="…"&gt;</code>
                </p>
                <RichTextToolbar textareaRef={emailBodyRef} onChange={setEmailBody} />
                <Textarea
                  id="email-body"
                  ref={emailBodyRef}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  rows={12}
                  className="rounded-t-none font-mono text-xs resize-y leading-relaxed"
                  placeholder="Write your email content here…"
                />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 pt-2">
            <Button variant="outline" onClick={() => setEmailModal({ open: false, place: null })}>Cancel</Button>
            <Button
              disabled={!emailInput.trim() || emailSending}
              onClick={handleSendSingle}
              className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950"
            >
              {emailSending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Send className="w-4 h-4 mr-1" />}
              {emailSending ? "Sending…" : "Send Email"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Bulk Email Modal ───────────────────────────────────────── */}
      <Dialog open={bulkOpen} onOpenChange={(v) => { setBulkOpen(v); if (!v) setBulkDone(null); }}>
        <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="w-4 h-4 text-orange-600" />
              Bulk Promo Email
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-1">
            {/* Shared Subject */}
            <div className="space-y-1">
              <Label htmlFor="bulk-subject" className="text-xs font-medium">Email Subject (shared for all)</Label>
              <Input
                id="bulk-subject"
                placeholder="Subject line…"
                value={bulkSubject}
                onChange={(e) => setBulkSubject(e.target.value)}
              />
            </div>

            {/* Shared Body */}
            <div className="space-y-1">
              <Label htmlFor="bulk-body" className="text-xs font-medium">Email Content (shared for all)</Label>
              <p className="text-[11px] text-muted-foreground">
                Use <code className="bg-muted px-1 rounded font-mono">{"{ownerName}"}</code> as a placeholder — replaced per recipient.
                Supports HTML: <code className="bg-muted px-1 rounded font-mono">&lt;b&gt;</code> <code className="bg-muted px-1 rounded font-mono">&lt;i&gt;</code> <code className="bg-muted px-1 rounded font-mono">&lt;a href="…"&gt;</code>
              </p>
              <RichTextToolbar textareaRef={bulkBodyRef} onChange={setBulkBody} />
              <Textarea
                id="bulk-body"
                ref={bulkBodyRef}
                value={bulkBody}
                onChange={(e) => setBulkBody(e.target.value)}
                rows={9}
                className="rounded-t-none font-mono text-xs resize-y leading-relaxed"
                placeholder="Write your email content here…"
              />
            </div>

            <Separator />

            {/* Partner selection header */}
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">
                Select Partners to Contact
                <span className="ml-2 text-foreground font-semibold">
                  {selectedBulk.size} / {places.length} selected
                </span>
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs px-2"
                  onClick={() => setSelectedBulk(new Set(places.map((p) => p.osmId)))}
                >
                  Select All
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs px-2"
                  onClick={() => setSelectedBulk(new Set())}
                >
                  Deselect All
                </Button>
              </div>
            </div>

            {/* Partner rows */}
            <div className="space-y-1.5">
              {places.map((p) => {
                const sentOk   = bulkDone?.ok.has(p.osmId) || emailSentIds.has(p.osmId);
                const sentFail = bulkDone?.failed.has(p.osmId);
                const isSelected = selectedBulk.has(p.osmId);
                return (
                  <div key={p.osmId} className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-colors ${
                    sentOk    ? "bg-emerald-50 border-emerald-200" :
                    sentFail  ? "bg-red-50 border-red-200" :
                    isSelected ? "bg-orange-50/60 border-orange-200" :
                                 "bg-white border-gray-200 opacity-50"
                  }`}>
                    {/* Checkbox */}
                    {!sentOk && !sentFail && (
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={(checked) =>
                          setSelectedBulk((s) => {
                            const n = new Set(s);
                            if (checked) n.add(p.osmId); else n.delete(p.osmId);
                            return n;
                          })
                        }
                        className="shrink-0"
                      />
                    )}
                    {(sentOk || sentFail) && (
                      <div className="w-4 h-4 shrink-0" />
                    )}

                    {/* Facility name + address */}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-xs truncate">{p.name}</p>
                      {p.address && <p className="text-[11px] text-muted-foreground truncate">{p.address}{p.city ? `, ${p.city}` : ""}</p>}
                    </div>

                    {/* Status / inputs */}
                    {sentOk ? (
                      <Badge variant="outline" className="text-xs border-emerald-300 text-emerald-700 bg-emerald-50 shrink-0">
                        <CheckCircle2 className="w-3 h-3 mr-1" /> Sent
                      </Badge>
                    ) : sentFail ? (
                      <Badge variant="outline" className="text-xs border-red-300 text-red-700 bg-red-50 shrink-0">Failed</Badge>
                    ) : (
                      <>
                        <Input
                          className="h-7 text-xs w-32"
                          placeholder="Owner name"
                          value={bulkOwners[p.osmId] ?? ""}
                          onChange={(e) => setBulkOwners((s) => ({ ...s, [p.osmId]: e.target.value }))}
                          disabled={!isSelected}
                        />
                        <Input
                          className="h-7 text-xs w-44"
                          type="email"
                          placeholder="email@gym.com"
                          value={bulkEmails[p.osmId] ?? ""}
                          onChange={(e) => setBulkEmails((s) => ({ ...s, [p.osmId]: e.target.value }))}
                          disabled={!isSelected}
                        />
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {bulkDone && (
              <div className="text-sm text-center font-medium text-emerald-700 py-1">
                {bulkDone.ok.size} email{bulkDone.ok.size !== 1 ? "s" : ""} sent successfully
                {bulkDone.failed.size > 0 ? `, ${bulkDone.failed.size} failed` : ""}
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button variant="outline" onClick={() => { setBulkOpen(false); setBulkDone(null); }}>
              {bulkDone ? "Close" : "Cancel"}
            </Button>
            {!bulkDone && (
              <Button
                disabled={bulkSending || !places.some((p) => selectedBulk.has(p.osmId) && bulkEmails[p.osmId]?.trim())}
                onClick={handleSendBulk}
                className="bg-orange-500 hover:bg-orange-600 text-white"
              >
                {bulkSending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Send className="w-4 h-4 mr-1" />}
                {bulkSending
                  ? "Sending…"
                  : `Send to ${selectedBulk.size} Partner${selectedBulk.size !== 1 ? "s" : ""}`}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/* ── Add Lead Dialog ───────────────────────────────────────────────── */
const EMPTY_FORM = { name: "", type: "GYM" as "GYM" | "YOGA" | "CLUB", address: "", city: "", pincode: "", contactName: "", contactEmail: "", contactPhone: "" };

function AddLeadDialog({ open, onClose, prefill }: { open: boolean; onClose: () => void; prefill?: Partial<typeof EMPTY_FORM> }) {
  const qc = useQueryClient();
  const createLead = useCreateLead();
  const [form, setForm] = useState({ ...EMPTY_FORM, ...prefill });
  const [done, setDone] = useState(false);

  // Sync prefill when dialog opens with new data
  useEffect(() => { if (open) setForm({ ...EMPTY_FORM, ...prefill }); }, [open, prefill]);

  const handleSubmit = () => {
    createLead.mutate(
      { data: { name: form.name, type: form.type, address: form.address, city: form.city, pincode: form.pincode, contactName: form.contactName || undefined, contactEmail: form.contactEmail || undefined, contactPhone: form.contactPhone || undefined } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetLeadsQueryKey() });
          setDone(true);
          setTimeout(() => { setDone(false); onClose(); setForm(EMPTY_FORM); }, 1200);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Add New Lead</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1">
              <Label>Facility Name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Gold's Gym Koramangala" />
            </div>
            <div className="space-y-1">
              <Label>Type *</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as "GYM" | "YOGA" | "CLUB" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="GYM">Gym</SelectItem>
                  <SelectItem value="YOGA">Yoga Studio</SelectItem>
                  <SelectItem value="CLUB">Club</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Pin Code *</Label>
              <Input value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} placeholder="560001" maxLength={6} />
            </div>
            <div className="space-y-1">
              <Label>City *</Label>
              <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Bengaluru" />
            </div>
            <div className="space-y-1">
              <Label>Contact Name</Label>
              <Input value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} placeholder="Owner / Manager" />
            </div>
            <div className="col-span-2 space-y-1">
              <Label>Address *</Label>
              <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Full street address" />
            </div>
            <div className="space-y-1">
              <Label>Contact Email</Label>
              <Input type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} placeholder="owner@gym.com" />
            </div>
            <div className="space-y-1">
              <Label>Contact Phone</Label>
              <Input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} placeholder="9876543210" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            disabled={!form.name || !form.address || !form.city || !form.pincode || createLead.isPending}
            className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950"
          >
            {done ? <><Check className="w-4 h-4 mr-1" /> Added!</> : createLead.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Plus className="w-4 h-4 mr-1" /> Add Lead</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Lead Discovery Tab ─────────────────────────────────────────────── */
function LeadDiscovery() {
  const [pincode, setPincode]         = useState("");
  const [typeFilter, setTypeFilter]   = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [addOpen, setAddOpen]         = useState(false);
  const [prefill, setPrefill]         = useState<Partial<typeof EMPTY_FORM> | undefined>(undefined);
  const [invitingId, setInvitingId]   = useState<string | null>(null);
  const [invitedIds, setInvitedIds]   = useState<Set<string>>(new Set());
  const qc = useQueryClient();

  const handleDiscoverAdd = useCallback((p: Partial<LeadPrefill>) => {
    setPrefill({ name: p.name ?? "", type: p.type ?? "GYM", address: p.address ?? "", city: p.city ?? "", pincode: p.pincode ?? "", contactPhone: p.contactPhone ?? "" });
    setAddOpen(true);
  }, []);

  const inviteLead = useInviteLead();

  const leadsParams = {
    pincode: pincode || undefined,
    type: typeFilter !== "ALL" ? typeFilter as "GYM" | "YOGA" | "CLUB" : undefined,
    status: statusFilter !== "ALL" ? statusFilter as "DISCOVERED" | "INVITED" | "REGISTERED" : undefined,
  };
  const { data: leads = [], isLoading } = useGetLeads(
    leadsParams,
    { query: { queryKey: getGetLeadsQueryKey(leadsParams), refetchOnWindowFocus: false } }
  );

  const handleInvite = (id: string) => {
    setInvitingId(id);
    inviteLead.mutate(
      { id },
      {
        onSuccess: () => {
          setInvitedIds((s) => new Set([...s, id]));
          qc.invalidateQueries({ queryKey: getGetLeadsQueryKey() });
        },
        onSettled: () => setInvitingId(null),
      }
    );
  };

  const statusCounts = {
    total:      leads.length,
    discovered: leads.filter((l) => l.status === "DISCOVERED").length,
    invited:    leads.filter((l) => l.status === "INVITED").length,
    registered: leads.filter((l) => l.status === "REGISTERED").length,
  };

  return (
    <div className="space-y-6">
      <AddLeadDialog
        open={addOpen}
        prefill={prefill}
        onClose={() => { setAddOpen(false); setPrefill(undefined); }}
      />

      {/* Pincode discovery */}
      <PincodeDiscover existingLeads={leads} onAddLead={handleDiscoverAdd} />

      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Total Leads",  value: statusCounts.total,      cls: "border-yellow-300 bg-yellow-50", icon: Building2 },
          { label: "Discovered",   value: statusCounts.discovered,  cls: "border-blue-200 bg-blue-50",    icon: Search },
          { label: "Invited",      value: statusCounts.invited,     cls: "border-orange-200 bg-orange-50",icon: Mail },
          { label: "Registered",   value: statusCounts.registered,  cls: "border-green-200 bg-green-50",  icon: CheckCircle2 },
        ].map(({ label, value, cls, icon: Icon }) => (
          <Card key={label} className={`border-2 ${cls}`}>
            <CardHeader className="flex flex-row items-center justify-between pb-1 pt-3 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground">{label}</CardTitle>
              <Icon className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="text-2xl font-bold">{value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Search filters */}
      <div className="flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[140px] space-y-1">
          <Label className="text-xs">Pin Code</Label>
          <div className="relative">
            <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="e.g. 560001"
              className="pl-7 h-9 text-sm"
            />
          </div>
        </div>
        <div className="min-w-[130px] space-y-1">
          <Label className="text-xs">Facility Type</Label>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Types</SelectItem>
              <SelectItem value="GYM">Gym</SelectItem>
              <SelectItem value="YOGA">Yoga Studio</SelectItem>
              <SelectItem value="CLUB">Club</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-[140px] space-y-1">
          <Label className="text-xs">Status</Label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="DISCOVERED">Discovered</SelectItem>
              <SelectItem value="INVITED">Invited</SelectItem>
              <SelectItem value="REGISTERED">Registered</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button
          onClick={() => { setPrefill(undefined); setAddOpen(true); }}
          className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950 h-9"
        >
          <UserPlus className="w-4 h-4 mr-1.5" />
          Add Lead
        </Button>
      </div>

      {/* Leads list */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin mr-2" />
          Loading leads…
        </div>
      ) : leads.length === 0 ? (
        <Card className="border border-dashed border-yellow-400 bg-yellow-50/50">
          <CardContent className="py-12 text-center text-muted-foreground">
            <Building2 className="w-10 h-10 mx-auto mb-3 text-yellow-400" />
            <p className="font-medium">No leads found</p>
            <p className="text-sm mt-1">Add a facility lead or adjust your filters.</p>
            <Button onClick={() => { setPrefill(undefined); setAddOpen(true); }} className="mt-4 bg-yellow-500 hover:bg-yellow-600 text-yellow-950" size="sm">
              <Plus className="w-4 h-4 mr-1" /> Add First Lead
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {leads.map((lead) => {
            const cfg = LEAD_STATUS_CONFIG[lead.status];
            const StatusIcon = cfg.icon;
            const alreadyInvited = invitedIds.has(lead.id) || lead.status === "INVITED" || lead.status === "REGISTERED";
            return (
              <Card key={lead.id} className="border border-yellow-200 hover:border-yellow-400 transition-colors">
                <CardContent className="py-3 px-4">
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm truncate">{lead.name}</span>
                        <span className="text-xs px-1.5 py-0.5 rounded bg-yellow-100 text-yellow-800 font-medium">
                          {FACILITY_TYPE_LABELS[lead.type] ?? lead.type}
                        </span>
                        <span className={`text-xs px-1.5 py-0.5 rounded flex items-center gap-1 font-medium ${cfg.cls}`}>
                          <StatusIcon className="w-3 h-3" />
                          {cfg.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 mt-0.5 text-xs text-muted-foreground">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{lead.address}, {lead.city}</span>
                        <span className="shrink-0 font-mono">· {lead.pincode}</span>
                      </div>
                      {lead.contactEmail && (
                        <div className="flex items-center gap-1 mt-0.5 text-xs text-muted-foreground">
                          <Mail className="w-3 h-3 shrink-0" />
                          <span>{lead.contactEmail}</span>
                        </div>
                      )}
                    </div>

                    {lead.status === "REGISTERED" ? (
                      <Badge className="bg-green-100 text-green-800 border-green-300 shrink-0" variant="outline">
                        <CheckCircle2 className="w-3 h-3 mr-1" /> Registered
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant={alreadyInvited ? "outline" : "default"}
                        disabled={alreadyInvited || invitingId === lead.id || !lead.contactEmail}
                        onClick={() => handleInvite(lead.id)}
                        className={alreadyInvited ? "text-muted-foreground" : "bg-yellow-500 hover:bg-yellow-600 text-yellow-950"}
                        title={!lead.contactEmail ? "Add contact email to send invite" : ""}
                      >
                        {invitingId === lead.id
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : alreadyInvited
                            ? <><Check className="w-3.5 h-3.5 mr-1" />Invited</>
                            : <><Mail className="w-3.5 h-3.5 mr-1" />Send Invite</>
                        }
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Promo Codes Tab ────────────────────────────────────────────────── */
function PromoCodes() {
  const [codes, setCodes] = useState<PromoCode[]>(SEED_CODES);
  const [prefix, setPrefix] = useState("FITBHARAT");
  const [discount, setDiscount] = useState("50");
  const [discountType, setDiscountType] = useState<"FLAT" | "PERCENT">("FLAT");
  const [maxUses, setMaxUses] = useState("100");
  const [generating, setGenerating] = useState(false);
  const [lastGenerated, setLastGenerated] = useState("");

  const handleGenerate = () => {
    setGenerating(true);
    setTimeout(() => {
      const code = generateCode(prefix, Number(discount), discountType);
      setCodes((c) => [{
        code, discount: Number(discount), type: discountType,
        maxUses: Number(maxUses), used: 0, expiresIn: "30 days", status: "ACTIVE",
      }, ...c]);
      setLastGenerated(code);
      setGenerating(false);
    }, 600);
  };

  const totalActiveUses = codes.filter((c) => c.status === "ACTIVE").reduce((a, c) => a + c.used, 0);
  const activeCodes     = codes.filter((c) => c.status === "ACTIVE").length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { icon: Tag,       label: "Active Codes",      value: activeCodes },
          { icon: Users,     label: "Total Redemptions", value: totalActiveUses },
          { icon: Percent,   label: "Avg Discount",      value: "32 Cr" },
          { icon: BarChart2, label: "Promo GMV",         value: `₹${(totalActiveUses * 38).toLocaleString("en-IN")}` },
        ].map(({ icon: Icon, label, value }) => (
          <Card key={label} className="border-2 border-yellow-300 bg-yellow-50">
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-xs font-medium text-muted-foreground">{label}</CardTitle>
              <Icon className="w-4 h-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-yellow-600" />
          Code Generator
        </h2>
        <Card className="border-2 border-yellow-400">
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Prefix</label>
                <Input value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="FITBHARAT" className="uppercase" maxLength={12} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Type</label>
                <Select value={discountType} onValueChange={(v) => setDiscountType(v as "FLAT" | "PERCENT")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FLAT">Flat (Credits)</SelectItem>
                    <SelectItem value="PERCENT">Percent (%)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">
                  Discount {discountType === "FLAT" ? "(credits)" : "(%)"}
                </label>
                <Input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} min={1} max={discountType === "PERCENT" ? 100 : 500} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Max Redemptions</label>
                <Input type="number" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} min={1} max={10000} />
              </div>
            </div>
            <div className="flex items-center gap-4 mt-4">
              <Button onClick={handleGenerate} disabled={generating || !prefix.trim()} className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950">
                <Plus className="w-4 h-4 mr-2" />
                {generating ? "Generating…" : "Generate Code"}
              </Button>
              {lastGenerated && (
                <div className="flex items-center gap-2 bg-yellow-100 border border-yellow-300 rounded-lg px-4 py-2">
                  <span className="font-mono font-bold text-yellow-900 text-sm">{lastGenerated}</span>
                  <CopyButton text={lastGenerated} />
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Tag className="w-5 h-5 text-yellow-600" />
          All Promo Codes
        </h2>
        <div className="space-y-2">
          {codes.map((c) => {
            const usePct = c.maxUses > 0 ? Math.min(100, Math.round((c.used / c.maxUses) * 100)) : 0;
            return (
              <Card key={c.code} className="border border-yellow-200">
                <CardContent className="pt-4 pb-3">
                  <div className="flex items-center gap-4 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-base">{c.code}</span>
                      <CopyButton text={c.code} />
                    </div>
                    <Badge className={`text-xs border ${STATUS_BADGE[c.status]}`} variant="outline">{c.status}</Badge>
                    <span className="text-sm text-muted-foreground">{c.type === "FLAT" ? `${c.discount} Cr off` : `${c.discount}% off`}</span>
                    <span className="text-sm text-muted-foreground ml-auto">{c.used} / {c.maxUses} uses</span>
                    <span className="text-xs text-muted-foreground hidden md:block">Expires: {c.expiresIn}</span>
                  </div>
                  <div className="mt-2 w-full bg-yellow-100 rounded-full h-1.5">
                    <div className="h-1.5 rounded-full bg-yellow-500 transition-all" style={{ width: `${usePct}%` }} />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Broadcast Notification */}
      <BroadcastNotification />
    </div>
  );
}

/* ── Broadcast Notification card (used inside PromoCodes tab) ─────── */
function BroadcastNotification() {
  const [title,   setTitle]   = useState("");
  const [body,    setBody]    = useState("");
  const [sending, setSending] = useState(false);
  const [result,  setResult]  = useState<{ sent: number; total: number } | null>(null);
  const [error,   setError]   = useState("");

  async function handleSend() {
    if (!title.trim() || !body.trim()) { setError("Please fill in both title and message."); return; }
    setSending(true);
    setResult(null);
    setError("");
    try {
      const base = import.meta.env.BASE_URL;
      const res  = await fetch(`${base}api/notifications/broadcast`, {
        method:      "POST",
        headers:     { "Content-Type": "application/json" },
        credentials: "include",
        body:        JSON.stringify({ title: title.trim(), body: body.trim() }),
      });
      if (!res.ok) { const d = await res.json() as { error?: string }; setError(d.error ?? "Failed"); return; }
      const data = await res.json() as { sent: number; total: number };
      setResult(data);
      setTitle("");
      setBody("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Card className="border-orange-200 bg-orange-50/40">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <span className="text-lg">🎁</span>
          Broadcast Promo Notification
        </CardTitle>
        <p className="text-xs text-muted-foreground">Send a promotional notification to all FitBharat users instantly.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {result && (
          <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Sent to {result.sent} of {result.total} users successfully!
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}
        <div className="space-y-1">
          <Label className="text-xs">Notification Title</Label>
          <Input
            placeholder="e.g. 🔥 50% off this weekend only!"
            value={title}
            onChange={(e) => { setTitle(e.target.value); setError(""); }}
            maxLength={120}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Message</Label>
          <textarea
            className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            placeholder="Book any gym this weekend and get 10 bonus Bharat Credits — limited slots!"
            value={body}
            onChange={(e) => { setBody(e.target.value); setError(""); }}
            maxLength={500}
          />
          <p className="text-[10px] text-muted-foreground text-right">{body.length}/500</p>
        </div>
        <Button
          onClick={() => void handleSend()}
          disabled={sending || !title.trim() || !body.trim()}
          className="bg-orange-500 hover:bg-orange-600 text-white"
        >
          {sending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending…</> : <><Send className="w-4 h-4 mr-2" /> Send to All Users</>}
        </Button>
      </CardContent>
    </Card>
  );
}

/* ── Referrals Sub-tab ─────────────────────────────────────────────── */

function ReferralsTab() {
  const { data, isLoading, isError } = useAdminGetReferrals();

  if (isLoading) return <div className="text-center py-12 text-muted-foreground">Loading referrals…</div>;
  if (isError)
    return (
      <div className="flex items-center gap-3 p-4 bg-destructive/10 text-destructive rounded-lg">
        <AlertCircle className="w-5 h-5" />
        <span>Failed to load referral data</span>
      </div>
    );

  const statusColor: Record<string, string> = {
    AWARDED: "bg-green-100 text-green-700",
    PENDING: "bg-yellow-100 text-yellow-700",
    FAILED:  "bg-red-100 text-red-700",
  };

  const total     = data?.length ?? 0;
  const awarded   = data?.filter((r) => r.rewardStatus === "AWARDED").length ?? 0;
  const credits   = awarded * 20;

  return (
    <div className="space-y-4">
      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card className="bg-yellow-50 border-yellow-200">
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Referrals</p>
            <p className="text-3xl font-bold mt-1">{total}</p>
          </CardContent>
        </Card>
        <Card className="bg-yellow-50 border-yellow-200">
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Awarded</p>
            <p className="text-3xl font-bold mt-1 text-green-700">{awarded}</p>
          </CardContent>
        </Card>
        <Card className="bg-yellow-50 border-yellow-200">
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Credits Distributed</p>
            <p className="text-3xl font-bold mt-1">
              {credits}
              <span className="text-sm font-normal text-muted-foreground ml-1">Cr</span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Referral chain table */}
      {!data || data.length === 0 ? (
        <div className="text-center py-16 bg-yellow-50 rounded-lg border border-yellow-200">
          <UserCheck className="w-10 h-10 text-yellow-400 mx-auto mb-3" />
          <p className="font-medium text-gray-700">No referrals yet</p>
          <p className="text-sm text-muted-foreground mt-1">
            Referral activity will appear here once users start sharing their invite links.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-yellow-200">
          <table className="w-full text-sm">
            <thead className="bg-yellow-100 text-yellow-900 text-xs uppercase tracking-wide">
              <tr>
                <th className="px-4 py-2 text-left">Referrer</th>
                <th className="px-4 py-2 text-left">New User</th>
                <th className="px-4 py-2 text-left">Status</th>
                <th className="px-4 py-2 text-left">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-yellow-100">
              {data.map((r) => (
                <tr key={r.id} className="bg-white hover:bg-yellow-50">
                  <td className="px-4 py-2.5">
                    <div className="font-medium">{r.referrerName}</div>
                    <div className="text-xs font-mono text-muted-foreground">{r.referrerPhone}</div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium">{r.newUserName}</div>
                    <div className="text-xs font-mono text-muted-foreground">{r.newUserPhone}</div>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${statusColor[r.rewardStatus] ?? "bg-gray-100 text-gray-700"}`}>
                      {r.rewardStatus}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">
                    {new Date(r.createdAt).toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ── Main Page ──────────────────────────────────────────────────────── */
/* ── AI Content Studio Tab ──────────────────────────────────────────── */

const CHANNELS = [
  { id: "whatsapp",      label: "WhatsApp",      Icon: MessageSquare },
  { id: "instagram",     label: "Instagram",     Icon: Instagram     },
  { id: "sms",           label: "SMS",           Icon: Smartphone    },
  { id: "email_subject", label: "Email Subject", Icon: AtSign        },
  { id: "google_ad",     label: "Google Ad",     Icon: Zap           },
  { id: "offer_banner",  label: "Banner/Poster", Icon: Megaphone     },
] as const;

const TONES = [
  { id: "energetic", label: "⚡ Energetic" },
  { id: "friendly",  label: "😊 Friendly"  },
  { id: "urgent",    label: "🔥 Urgent"    },
  { id: "premium",   label: "✨ Premium"   },
  { id: "humorous",  label: "😄 Humorous"  },
] as const;

function AiStudio() {
  const [gymName, setGymName]         = useState("");
  const [city, setCity]               = useState("");
  const [goal, setGoal]               = useState("attract new members");
  const [channel, setChannel]         = useState<string>("whatsapp");
  const [tone, setTone]               = useState<string>("energetic");
  const [offer, setOffer]             = useState("");
  const [audience, setAudience]       = useState("fitness enthusiasts");
  const [generating, setGenerating]   = useState(false);
  const [output, setOutput]           = useState("");
  const [copied, setCopied]           = useState(false);
  const [error, setError]             = useState("");
  const outputRef = useRef<HTMLDivElement>(null);

  async function generate() {
    if (!gymName.trim()) { setError("Please enter your gym/studio name"); return; }
    setGenerating(true);
    setOutput("");
    setError("");

    try {
      const res = await fetch("/api/ai/marketing-content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gymName: gymName.trim(), city: city.trim() || "your city", goal, channel, tone, offer: offer.trim(), targetAudience: audience.trim() }),
      });

      if (!res.ok || !res.body) {
        setError("Failed to generate content. Please try again.");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const json = JSON.parse(line.slice(6)) as { content?: string; done?: boolean; error?: string };
            if (json.error) { setError(json.error); break; }
            if (json.content) setOutput((p) => p + json.content);
          } catch { /* skip malformed lines */ }
        }
      }
    } catch {
      setError("Network error. Please check your connection.");
    } finally {
      setGenerating(false);
    }
  }

  function copyOutput() {
    navigator.clipboard.writeText(output).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <Card className="border-purple-200 bg-gradient-to-r from-purple-50 to-pink-50">
        <CardContent className="pt-5 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <h2 className="font-bold text-lg">AI Content Studio</h2>
              <p className="text-sm text-muted-foreground">Generate marketing copy for your gym in seconds — powered by AI</p>
            </div>
            <Badge className="ml-auto bg-purple-100 text-purple-800 border-purple-300 text-xs border">Beta</Badge>
          </div>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-5">
        {/* Form */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Campaign Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Gym / Studio Name *</Label>
              <Input
                value={gymName}
                onChange={(e) => setGymName(e.target.value)}
                placeholder="e.g. Power Health GYM & WELLNESS Centre"
                className="mt-1"
              />
            </div>

            <div>
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">City</Label>
              <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Greater Noida" className="mt-1" />
            </div>

            <div>
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Campaign Goal</Label>
              <Select value={goal} onValueChange={setGoal}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["attract new members","promote a special offer","increase class bookings","drive trial visits","announce new equipment","build brand awareness","re-engage inactive members"].map((g) => (
                    <SelectItem key={g} value={g}>{g.charAt(0).toUpperCase() + g.slice(1)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Special Offer (optional)</Label>
              <Input value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="e.g. First month at ₹999 only" className="mt-1" />
            </div>

            <div>
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Target Audience</Label>
              <Input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="e.g. working professionals, students" className="mt-1" />
            </div>

            {/* Channel */}
            <div>
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Channel</Label>
              <div className="grid grid-cols-3 gap-2 mt-2">
                {CHANNELS.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    onClick={() => setChannel(id)}
                    className={`flex flex-col items-center gap-1 p-2 rounded-lg border text-xs font-medium transition-all ${
                      channel === id
                        ? "bg-purple-100 border-purple-400 text-purple-800"
                        : "border-gray-200 hover:border-purple-300 text-muted-foreground"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tone */}
            <div>
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tone</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {TONES.map(({ id, label }) => (
                  <button
                    key={id}
                    onClick={() => setTone(id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                      tone === id
                        ? "bg-purple-600 text-white border-purple-600"
                        : "border-gray-200 hover:border-purple-300 text-muted-foreground"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {error && <p className="text-xs text-red-500 bg-red-50 border border-red-200 rounded px-3 py-2">{error}</p>}

            <Button
              className="w-full bg-purple-600 hover:bg-purple-700 text-white"
              onClick={() => void generate()}
              disabled={generating}
            >
              {generating ? (
                <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Generating…</>
              ) : (
                <><Sparkles className="w-4 h-4 mr-2" /> Generate 3 Variations</>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Output */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">Generated Content</CardTitle>
              {output && (
                <div className="flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => void generate()} disabled={generating}>
                    <RefreshCw className="w-3.5 h-3.5 mr-1" /> Regenerate
                  </Button>
                  <Button size="sm" variant="outline" onClick={copyOutput}>
                    {copied ? <><Check className="w-3.5 h-3.5 mr-1 text-green-600" /> Copied!</> : <><Copy className="w-3.5 h-3.5 mr-1" /> Copy All</>}
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div
              ref={outputRef}
              className={`min-h-[340px] rounded-lg border p-4 text-sm whitespace-pre-wrap font-mono leading-relaxed transition-colors ${
                output ? "bg-white border-purple-200" : "bg-gray-50 border-dashed text-muted-foreground flex items-center justify-center"
              }`}
            >
              {output || (
                <div className="text-center w-full py-10">
                  <Sparkles className="w-8 h-8 text-purple-300 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Fill in the details and click<br /><strong>Generate 3 Variations</strong></p>
                </div>
              )}
              {generating && <span className="inline-block w-2 h-4 bg-purple-500 animate-pulse ml-0.5 rounded-sm" />}
            </div>
            {output && (
              <p className="text-xs text-muted-foreground mt-3">
                AI-generated content — review before publishing. Best for inspiration and drafts.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

type MarketingTab = "leads" | "promo" | "referrals" | "ai";

export default function MarketingPage() {
  const [tab, setTab] = useState<MarketingTab>("leads");

  return (
    <div className="container max-w-5xl mx-auto px-4 py-6 pb-24 md:pb-6 space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Marketing Hub</h1>
          <p className="text-muted-foreground mt-1">Partner acquisition, promo codes, AI content, and campaign tools</p>
        </div>
        <Badge variant="outline" className="text-xs border-yellow-500 text-yellow-800">Phase 1 Pilot</Badge>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-1 bg-yellow-100 rounded-lg p-1 w-fit flex-wrap">
        {([
          { id: "leads",     label: "Lead Discovery", icon: Building2  },
          { id: "promo",     label: "Promo Codes",    icon: Tag        },
          { id: "referrals", label: "Referrals",      icon: UserCheck  },
          { id: "ai",        label: "AI Studio",      icon: Sparkles   },
        ] as { id: MarketingTab; label: string; icon: React.ElementType }[]).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              tab === id
                ? id === "ai"
                  ? "bg-purple-600 shadow-sm text-white"
                  : "bg-white shadow-sm text-yellow-900"
                : id === "ai"
                  ? "text-purple-700 hover:bg-yellow-200"
                  : "text-yellow-700 hover:bg-yellow-200"
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === "leads"     && <LeadDiscovery />}
      {tab === "promo"     && <PromoCodes />}
      {tab === "referrals" && <ReferralsTab />}
      {tab === "ai"        && <AiStudio />}
    </div>
  );
}
