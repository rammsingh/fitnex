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
  const res = await fetch(url, { headers: { "Accept-Language": "en", "User-Agent": "Fitnex/1.0" } });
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
const DEFAULT_EMAIL_SUBJECT = "Turn Your Gym's Idle Hours into Additional Revenue with FitNex";
const DEFAULT_EMAIL_BODY = `Hi {ownerName},

Greetings from RKS Global AI Consulting Pvt. Ltd.!

We are introducing FitNex – One Pass. Every Fitness Experience, a fitness aggregator platform that helps gyms, yoga studios and fitness centres attract more customers and generate additional revenue from their underutilized capacity.

Have you ever considered earning from the hours when your gym is relatively empty?

Most gyms experience peak demand during morning and evening hours, while afternoons and other off-peak periods often remain underutilized.

With FitNex, you can turn these idle hours into an additional revenue opportunity!

How FitNex helps your fitness business:

1. Monetize Your Idle Gym Hours
- List your available slots on an hourly basis.
- Make your gym available during less busy hours, such as afternoons.
- Reach people who prefer flexible workout timings, including work-from-home professionals and homemakers.

2. You Control Your Pricing
- Decide your own hourly slot prices.
- Offer attractive off-peak pricing to encourage more bookings.
- Control slot availability, capacity and timings.
- Keep your regular membership pricing and business operations under your control.

3. Reach New Customers
- Get visibility among people searching for gyms and fitness facilities nearby.
- Attract customers who may not want a full-time membership.
- Introduce your facility to potential long-term members.

4. Beyond Gyms
FitNex also supports yoga studios and other fitness businesses, helping them utilize available capacity and reach new customers.

5. Future Membership Opportunities
You can also explore additional membership-based business opportunities through our separate membership plans, with commercial terms discussed individually.

Why let your gym remain underutilized for several hours when those hours could generate additional revenue?

Join FitNex and make your available fitness slots work for your business.

If you are interested, simply reply to this email with "Interested". Our team will connect with you personally to explain the platform, partnership model, commercial benefits and onboarding process.

We look forward to partnering with you!

Best regards,

The FitNex Partnership Team
RKS Global AI Consulting Pvt. Ltd.
Website: https://fitnex.co.in/
Email: {companyEmail}
Phone/WhatsApp: {contactNumber}

FitNex – One Pass. Every Fitness Experience.`;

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
          const url = window.prompt("Enter URL (e.g. https://fitnex.co.in):");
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
                      {dataSource === "local_db" ? "⚡ Fitnex Database" : "🌐 Live OpenStreetMap"}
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

interface OutreachTarget {
  key: string;
  osmId?: number;
  leadId?: string | null;
  name: string;
  type: string;
  address: string;
  city: string;
  pincode: string;
  phone: string;
  email: string;
  website?: string;
  ownerName: string;
  lat?: number;
  lng?: number;
}

function normalizeWaPhone(raw?: string | null): string {
  if (!raw) return "";
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("0") && d.length === 11) d = d.slice(1);
  if (d.length === 10) return `91${d}`;
  if (d.length >= 11 && d.length <= 14) return d;
  return "";
}

const DEFAULT_WA_TEMPLATES: Record<"en" | "hinglish" | "hi", string> = {
  en: `Hello {ownerName} ji! 👋

Greetings from *FitNex – RKS Global AI Consulting Pvt. Ltd.*

We have an exciting opportunity for gyms, yoga studios and fitness centres to generate additional income from their unused capacity.

🏋️ *Is your gym relatively empty during afternoon hours?*

Most gyms are busy in the morning and evening, but several hours during the day remain underutilized.

With *FitNex*, you can:

✅ List your available gym slots on an hourly basis.

✅ Decide your own slot timings, capacity and pricing.

✅ Offer attractive afternoon prices to attract work-from-home professionals, homemakers and flexible-timing fitness enthusiasts.

✅ Get discovered by customers searching for nearby gyms and fitness centres.

✅ Convert first-time visitors into potential long-term members.

*Your gym, your timings, your pricing!*

You can also explore separate membership-based partnership opportunities.

Why leave your available slots unused when they could generate additional revenue?

Interested in joining FitNex?

Just reply *INTERESTED* and our team will personally connect with you to explain the partnership model and benefits.

🌐 https://fitnex.co.in/

*FitNex – One Pass. Every Fitness Experience.*

RKS Global AI Consulting Pvt. Ltd.`,
  hinglish: `Hello {ownerName} ji! 👋

*Your Idle Gym Hours Can Become Your Additional Revenue Stream!*
सुबह और शाम के अलावा दोपहर के खाली समय को भी कमाई का अवसर बनाइए।

Greetings from *FitNex – RKS Global AI Consulting Pvt. Ltd.*

🏋️ *Kya aapke gym ke afternoon ya off-peak hours khali rehte hain?*

*FitNex* ke saath aap apne unused gym slots se extra income kama sakte hain:

✅ *1. Hourly Slot Booking:* Apne khali afternoon & off-peak hours ko hourly slots mein list karein.
✅ *2. Full Owner Control:* Slot timing, capacity aur hourly pricing aap khud set aur control karte hain — aapki regular membership par koi asar nahi.
✅ *3. Off-Peak Revenue Opportunity:* Work-from-home professionals aur flexible users se extra कमाई karein.
✅ *4. New Customer Acquisition:* Naye local log aapka gym try karte hain aur long-term members ban sakte hain.
✅ *5. Gym, Yoga & Fitness Centres:* Gyms, yoga studios aur sabhi fitness centres ke liye easy partnership.

*Your gym, your timings, your pricing!*

Join karne ke liye bas *INTERESTED* reply karein — humari team aapko call karke pura model explain karegi.

🌐 https://fitnex.co.in/
*FitNex – One Pass. Every Fitness Experience.*`,
  hi: `नमस्ते {ownerName} जी! 👋

*सुबह और शाम के अलावा दोपहर के खाली समय को भी कमाई का अवसर बनाइए!*
*(Your Idle Gym Hours Can Become Your Additional Revenue Stream!)*

*FitNex – RKS Global AI Consulting Pvt. Ltd.* की ओर से सादर नमस्कार।

🏋️ क्या सुबह और शाम की भीड़ के बाद दोपहर के घंटों में आपका जिम खाली रहता है?

*FitNex* के साथ जुड़कर अपने जिम, योग स्टूडियो या फिटनेस सेंटर के खाली समय से अतिरिक्त कमाई करें:

✅ *1. Hourly Slot Booking:* अपने उपलब्ध समय को घंटे (Hourly Slot) के हिसाब से लिस्ट करें।
✅ *2. पूरा नियंत्रण आपके पास:* स्लॉट का समय, क्षमता (Capacity) और कीमत (Pricing) आप खुद तय करते हैं।
✅ *3. Off-Peak Hours से अतिरिक्त कमाई:* दोपहर के खाली समय में नए ग्राहकों से अतिरिक्त आय कमाएं।
✅ *4. नए ग्राहक (New Customer Acquisition):* आस-पास के नए लोग आपका जिम अनुभव कर सकते हैं और नियमित मेंबर बन सकते हैं।
✅ *5. Gym, Yoga और सभी Fitness Centres के लिए पार्टनरशिप:* अलग मेंबरशिप प्लान और कमर्शियल अवसर भी उपलब्ध।

जुड़ने के लिए बस *INTERESTED* लिखकर रिप्लाई करें — हमारी टीम आपसे संपर्क करके पूरी जानकारी देगी।

🌐 https://fitnex.co.in/
*FitNex – One Pass. Every Fitness Experience.*`,
};

const DEFAULT_EMAIL_TEMPLATES: Record<"en" | "hinglish" | "hi", { subject: string; body: string }> = {
  en: { subject: DEFAULT_EMAIL_SUBJECT, body: DEFAULT_EMAIL_BODY },
  hinglish: {
    subject: "Apne Gym ke Khali Afternoon Hours se Extra Income Kamaiye – FitNex",
    body: `Hi {ownerName},

Your Idle Gym Hours Can Become Your Additional Revenue Stream!
सुबह और शाम के अलावा दोपहर के खाली समय को भी कमाई का अवसर बनाइए।

Greetings from RKS Global AI Consulting Pvt. Ltd.!

FitNex – One Pass. Every Fitness Experience gyms, yoga studios aur fitness centres ko apne khali afternoon aur off-peak hours se extra revenue kamane mein madad karta hai.

1. Hourly Slot Booking: Apne available slots ko hourly basis par list karein.
2. Owner Controls Pricing & Availability: Slot price, timing aur capacity puri tarah aapke control mein rehti hai.
3. Off-Peak Revenue Opportunity: Morning-evening ke alawa afternoon ke idle hours se additional income kamaiye.
4. New Customer Acquisition: Flexible pass users aapke facility ko discover karte hain aur long-term member ban sakte hain.
5. Gym, Yoga & Fitness Centres Partnership: Separate membership plans ke commercial benefits bhi discuss kiye ja sakte hain.

Interested hain? Bas "Interested" reply karein aur humari team aapse personally connect karegi.

Best regards,
The FitNex Partnership Team
RKS Global AI Consulting Pvt. Ltd.
Website: https://fitnex.co.in/
Email: {companyEmail}
Phone/WhatsApp: {contactNumber}`,
  },
  hi: {
    subject: "सुबह-शाम के अलावा दोपहर के खाली समय से अतिरिक्त कमाई करें – FitNex",
    body: `नमस्ते {ownerName} जी,

सुबह और शाम के अलावा दोपहर के खाली समय को भी कमाई का अवसर बनाइए!
(Your Idle Gym Hours Can Become Your Additional Revenue Stream!)

RKS Global AI Consulting Pvt. Ltd. की ओर से नमस्कार।

FitNex का उद्देश्य सिर्फ नए मेंबर लाना ही नहीं, बल्कि सुबह और शाम की व्यस्तता के बाद दोपहर के खाली पड़े जिम समय को भी आपके लिए कमाई का एक नया स्रोत बनाना है।

FitNex से आपके फिटनेस बिज़नेस को लाभ:

1. Hourly Slot Booking: अपने खाली समय (जैसे दोपहर) को घंटे के स्लॉट के रूप में लिस्ट करें।
2. कीमत और समय पर पूरा नियंत्रण: हर स्लॉट का किराया, समय और क्षमता (Capacity) आप खुद तय करते हैं।
3. Off-Peak Hours से अतिरिक्त आय: बिना नियमित मेंबरशिप को प्रभावित किए खाली समय से अतिरिक्त कमाई करें।
4. नए ग्राहकों तक पहुंच: आस-पास के ग्राहक आपका जिम आसानी से खोज और बुक कर सकते हैं।
5. Gym, Yoga और अन्य Fitness Centres के लिए पार्टनरशिप: अलग मेंबरशिप प्लान और कमर्शियल अवसर व्यक्तिगत रूप से साझा किए जाएंगे।

यदि आप जुड़ने में रुचि रखते हैं, तो इस ईमेल पर "Interested" लिखकर जवाब दें।

सादर,
The FitNex Partnership Team
RKS Global AI Consulting Pvt. Ltd.
Website: https://fitnex.co.in/
Email: {companyEmail}
Phone/WhatsApp: {contactNumber}`,
  },
};

/* ── Lead Discovery Tab ─────────────────────────────────────────────── */
function LeadDiscovery() {
  const [listMode, setListMode]                   = useState<"ALL_DB" | "CRM_LEADS" | "ONBOARDED_PARTNERS">("ALL_DB");
  const [pincode, setPincode]                     = useState("");
  const [searchQ, setSearchQ]                     = useState("");
  const [typeFilter, setTypeFilter]               = useState<string>("ALL");
  const [statusFilter, setStatusFilter]           = useState<string>("ALL");
  const [partnerStatusFilter, setPartnerStatusFilter] = useState<"ALL" | "NEW_PROSPECT" | "LEAD" | "ONBOARDED_PARTNER">("ALL");
  const [dbPage, setDbPage]                       = useState(0);
  const DB_PAGE_SIZE = 50;
  const [addOpen, setAddOpen]         = useState(false);
  const [prefill, setPrefill]         = useState<Partial<typeof EMPTY_FORM> | undefined>(undefined);
  const [invitingId, setInvitingId]   = useState<string | null>(null);
  const [invitedIds, setInvitedIds]   = useState<Set<string>>(new Set());
  const [selectedMap, setSelectedMap] = useState<Record<string, OutreachTarget>>({});

  // Multi-select Email Outreach Dialog state
  const [multiEmailOpen, setMultiEmailOpen]         = useState(false);
  const [multiEmails, setMultiEmails]               = useState<Record<string, string>>({});
  const [multiOwners, setMultiOwners]               = useState<Record<string, string>>({});
  const [multiWebsites, setMultiWebsites]           = useState<Record<string, string>>({});
  const [enrichingKeys, setEnrichingKeys]           = useState<Set<string>>(new Set());
  const [enrichNote, setEnrichNote]                 = useState<string | null>(null);
  const [savingContacts, setSavingContacts]         = useState(false);
  const [multiEmailLang, setMultiEmailLang]         = useState<"en" | "hinglish" | "hi">("en");
  const [multiSubject, setMultiSubject]             = useState(DEFAULT_EMAIL_SUBJECT);
  const [multiBody, setMultiBody]                   = useState(DEFAULT_EMAIL_BODY);
  const [companyEmail, setCompanyEmail]             = useState("sales@rksglobal.co.in");
  const [contactNumber, setContactNumber]           = useState("+91-XXXXXXXXXX");
  const [multiSending, setMultiSending]             = useState(false);
  const [multiEmailStatus, setMultiEmailStatus]     = useState<{ sent: number; failed: number; smtpConfigured?: boolean; error?: string } | null>(null);

  // Multi-select WhatsApp Outreach Dialog state
  const [waOpen, setWaOpen]                         = useState(false);
  const [waPhones, setWaPhones]                     = useState<Record<string, string>>({});
  const [waLang, setWaLang]                         = useState<"en" | "hinglish" | "hi">("en");
  const [waMessage, setWaMessage]                   = useState(DEFAULT_WA_TEMPLATES.en);
  const [waLaunchedKeys, setWaLaunchedKeys]         = useState<Set<string>>(new Set());
  const qc = useQueryClient();

  const toggleSelectTarget = (target: OutreachTarget) => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[target.key]) delete next[target.key];
      else next[target.key] = target;
      return next;
    });
  };

  const selectedTargets = Object.values(selectedMap);

  const openMultiEmailFor = (targets: OutreachTarget[]) => {
    if (targets.length === 0) return;
    const emails: Record<string, string> = {};
    const owners: Record<string, string> = {};
    const sites: Record<string, string> = {};
    const mapPatch: Record<string, OutreachTarget> = {};
    for (const t of targets) {
      mapPatch[t.key] = t;
      emails[t.key] = t.email || "";
      owners[t.key] = t.ownerName || "";
      sites[t.key]  = t.website || "";
    }
    setSelectedMap((prev) => ({ ...prev, ...mapPatch }));
    setMultiEmails((prev) => ({ ...emails, ...prev }));
    setMultiOwners((prev) => ({ ...owners, ...prev }));
    setMultiWebsites((prev) => ({ ...sites, ...prev }));
    setEnrichNote(null);
    setMultiSubject(DEFAULT_EMAIL_SUBJECT);
    setMultiBody(DEFAULT_EMAIL_BODY);
    setMultiEmailStatus(null);
    setMultiEmailOpen(true);
  };

  const handleSaveContactsToDb = async (quiet = false): Promise<number> => {
    const items = selectedTargets
      .filter((t) => (t.osmId !== undefined || t.leadId) && (
        (multiEmails[t.key] ?? "").trim() ||
        (multiOwners[t.key] ?? "").trim() ||
        (multiWebsites[t.key] ?? "").trim()
      ))
      .map((t) => {
        const emailVal = (multiEmails[t.key] ?? "").trim();
        const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal) ? emailVal : undefined;
        return {
          osmId:     t.osmId,
          leadId:    t.leadId || undefined,
          email:     validEmail,
          ownerName: (multiOwners[t.key] ?? "").trim() || undefined,
          website:   (multiWebsites[t.key] ?? "").trim() || undefined,
        };
      })
      .filter((x) => x.email || x.ownerName || x.website);

    if (items.length === 0) {
      if (!quiet) setEnrichNote("Enter a valid Email ID, Website, or Owner Name before saving to database.");
      return 0;
    }

    setSavingContacts(true);
    try {
      const r = await fetch("/api/osm/save-contacts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const d = await r.json();
      if (r.ok) {
        qc.invalidateQueries({ queryKey: ["osm-directory"] });
        qc.invalidateQueries({ queryKey: getGetLeadsQueryKey() });
        if (!quiet) setEnrichNote(`Saved ${d.savedCount ?? items.length} contact record(s) to PostgreSQL for future campaigns.`);
        return d.savedCount ?? items.length;
      }
      if (!quiet) setEnrichNote(d.error || "Failed to save contact details.");
      return 0;
    } catch {
      if (!quiet) setEnrichNote("Network error while saving contacts.");
      return 0;
    } finally {
      setSavingContacts(false);
    }
  };

  const handleEnrichContacts = async (targets: OutreachTarget[]) => {
    if (targets.length === 0) return;
    setEnrichNote(null);
    setEnrichingKeys((prev) => new Set([...prev, ...targets.map((t) => t.key)]));
    let foundEmails = 0;
    let foundSites = 0;
    let googlePlacesConfigured = true;
    try {
      for (const t of targets) {
        const resp = await fetch("/api/osm/enrich-contact", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            osmId:   t.osmId,
            leadId:  t.leadId || undefined,
            name:    t.name,
            city:    t.city,
            pincode: t.pincode,
            website: (multiWebsites[t.key] ?? t.website ?? "").trim() || undefined,
            lat:     t.lat,
            lng:     t.lng,
          }),
        });
        if (!resp.ok) continue;
        const data = await resp.json();
        if (data.googlePlacesConfigured === false) googlePlacesConfigured = false;
        if (data.email) {
          foundEmails++;
          setMultiEmails((prev) => ({ ...prev, [t.key]: data.email }));
        }
        if (data.website) {
          foundSites++;
          setMultiWebsites((prev) => ({ ...prev, [t.key]: data.website }));
        }
      }
      qc.invalidateQueries({ queryKey: ["osm-directory"] });
      qc.invalidateQueries({ queryKey: getGetLeadsQueryKey() });
      const parts = [
        `Checked ${targets.length} gym(s): found ${foundEmails} public email(s) & ${foundSites} website(s).`,
      ];
      if (!googlePlacesConfigured) {
        parts.push("Tip: Google Places API key is not configured yet — use the \"Google\" link beside any gym or paste its website URL and click \"Scan Site\" to extract & save its email.");
      }
      setEnrichNote(parts.join(" "));
    } catch {
      setEnrichNote("Lookup encountered a network issue. Use the Google search link beside each gym to look up its official email.");
    } finally {
      setEnrichingKeys((prev) => {
        const next = new Set(prev);
        targets.forEach((t) => next.delete(t.key));
        return next;
      });
    }
  };

  const openWhatsAppFor = (targets: OutreachTarget[]) => {
    if (targets.length === 0) return;
    const phones: Record<string, string> = {};
    const mapPatch: Record<string, OutreachTarget> = {};
    for (const t of targets) {
      mapPatch[t.key] = t;
      phones[t.key] = t.phone || "";
    }
    setSelectedMap((prev) => ({ ...prev, ...mapPatch }));
    setWaPhones((prev) => ({ ...phones, ...prev }));
    setWaLaunchedKeys(new Set());
    setWaOpen(true);
  };

  const handleSendMultiEmail = async () => {
    const items = selectedTargets
      .filter((t) => (multiEmails[t.key] ?? t.email ?? "").trim())
      .map((t) => {
        const owner = (multiOwners[t.key] ?? t.ownerName ?? "").trim();
        return {
          to: (multiEmails[t.key] ?? t.email).trim(),
          facilityName: t.name,
          facilityAddress: t.address,
          ownerName: owner || undefined,
          city: t.city,
          body: multiBody
            .replace(/\{ownerName\}/g, owner || "Gym Partner")
            .replace(/\{facilityName\}/g, t.name)
            .replace(/\{city\}/g, t.city)
            .replace(/\{companyEmail\}/g, companyEmail.trim() || "sales@rksglobal.co.in")
            .replace(/\{contactNumber\}/g, contactNumber.trim() || "Reply via email"),
        };
      });
    if (items.length === 0) {
      setMultiEmailStatus({ sent: 0, failed: 0, error: "Enter at least one valid recipient email address below." });
      return;
    }
    setMultiSending(true);
    setMultiEmailStatus(null);
    try {
      await handleSaveContactsToDb(true);
      const r = await fetch("/api/discover/promo-bulk-email", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          subject: multiSubject.trim() || DEFAULT_EMAIL_SUBJECT,
          body: multiBody,
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        setMultiEmailStatus({ sent: 0, failed: items.length, error: data.error || "Email send failed" });
        return;
      }
      setMultiEmailStatus({ sent: data.sent ?? 0, failed: data.failed ?? 0, smtpConfigured: data.smtpConfigured });
    } catch {
      setMultiEmailStatus({ sent: 0, failed: items.length, error: "Network error while sending marketing emails." });
    } finally {
      setMultiSending(false);
    }
  };

  const { data: dbDirectory, isLoading: dbLoading } = useQuery<{
    total: number;
    totalCount: number;
    offset: number;
    summaryCounts?: {
      onboardedPartners: number;
      crmLeads: number;
    };
    results: Array<{
      id: string;
      name: string;
      type: string;
      city: string;
      region: string;
      address: string | null;
      pincode: string | null;
      phone: string | null;
      email?: string | null;
      website?: string | null;
      ownerName: string | null;
      source: string | null;
      verified: boolean;
      lat?: number;
      lng?: number;
      relationshipStatus?: "ONBOARDED_PARTNER" | "LEAD" | "NEW_PROSPECT";
      onboardedFacilityId?: string | null;
      leadId?: string | null;
      leadStatus?: "DISCOVERED" | "INVITED" | "REGISTERED" | null;
      leadEmail?: string | null;
    }>;
  }>({
    queryKey: ["osm-directory", searchQ, pincode, typeFilter, partnerStatusFilter, dbPage],
    enabled: listMode === "ALL_DB",
    queryFn: async () => {
      const p = new URLSearchParams();
      if (pincode.trim()) p.set("pincode", pincode.trim());
      if (searchQ.trim()) p.set("q", searchQ.trim());
      if (typeFilter !== "ALL") p.set("type", typeFilter);
      if (partnerStatusFilter !== "ALL") p.set("partnerStatus", partnerStatusFilter);
      p.set("limit", String(DB_PAGE_SIZE));
      p.set("offset", String(dbPage * DB_PAGE_SIZE));
      const r = await fetch(`/api/osm/facilities?${p.toString()}`, { credentials: "include" });
      if (!r.ok) throw new Error("Failed to load database facilities");
      return r.json();
    },
  });

  const { data: partnersDirectory, isLoading: partnersLoading } = useQuery<{
    total: number;
    results: Array<{
      id: string;
      name: string;
      type: string;
      address: string;
      city: string;
      baseCreditCost: number;
      rating: number;
      ownerName: string | null;
      ownerPhone: string | null;
      ownerEmail: string | null;
    }>;
  }>({
    queryKey: ["osm-partners", searchQ, typeFilter],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (searchQ.trim()) p.set("q", searchQ.trim());
      if (typeFilter !== "ALL") p.set("type", typeFilter);
      const r = await fetch(`/api/osm/partners?${p.toString()}`, { credentials: "include" });
      if (!r.ok) return { total: 0, results: [] };
      return r.json();
    },
  });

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

      {/* Search filters & Dataset view switch */}
      <div className="flex flex-wrap gap-3 items-end">
        <div className="space-y-1 flex flex-col">
          <Label className="text-xs">View Dataset</Label>
          <div className="inline-flex flex-wrap rounded-lg border border-yellow-300 bg-yellow-50/70 p-0.5 min-h-9 w-fit">
            <button
              type="button"
              onClick={() => { setListMode("ALL_DB"); setDbPage(0); }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${listMode === "ALL_DB" ? "bg-yellow-500 text-yellow-950" : "text-muted-foreground hover:text-foreground"}`}
            >
              All Database ({(dbDirectory?.totalCount ?? 20252).toLocaleString("en-IN")})
            </button>
            <button
              type="button"
              onClick={() => setListMode("CRM_LEADS")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${listMode === "CRM_LEADS" ? "bg-yellow-500 text-yellow-950" : "text-muted-foreground hover:text-foreground"}`}
            >
              CRM Leads ({leads.length})
            </button>
            <button
              type="button"
              onClick={() => setListMode("ONBOARDED_PARTNERS")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${listMode === "ONBOARDED_PARTNERS" ? "bg-emerald-600 text-white" : "text-emerald-800 hover:bg-emerald-100/60"}`}
            >
              Active Partners ({partnersDirectory?.total ?? dbDirectory?.summaryCounts?.onboardedPartners ?? 0})
            </button>
          </div>
        </div>
        {(listMode === "ALL_DB" || listMode === "ONBOARDED_PARTNERS") && (
          <div className="flex-1 min-w-[170px] space-y-1">
            <Label className="text-xs">Search Name / City / Address</Label>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                value={searchQ}
                onChange={(e) => { setSearchQ(e.target.value); setDbPage(0); }}
                placeholder="e.g. Noida, Gold Gym..."
                className="pl-7 h-9 text-sm"
              />
            </div>
          </div>
        )}
        {listMode !== "ONBOARDED_PARTNERS" && (
          <div className="flex-1 min-w-[140px] space-y-1">
            <Label className="text-xs">Pin Code</Label>
            <div className="relative">
              <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                value={pincode}
                onChange={(e) => { setPincode(e.target.value.replace(/\D/g, "").slice(0, 6)); setDbPage(0); }}
                placeholder="e.g. 560001"
                className="pl-7 h-9 text-sm"
              />
            </div>
          </div>
        )}
        <div className="min-w-[130px] space-y-1">
          <Label className="text-xs">Facility Type</Label>
          <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setDbPage(0); }}>
            <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Types</SelectItem>
              <SelectItem value="GYM">Gym</SelectItem>
              <SelectItem value="YOGA">Yoga Studio</SelectItem>
              <SelectItem value="CLUB">Club</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {listMode === "ALL_DB" && (
          <div className="min-w-[175px] space-y-1">
            <Label className="text-xs">Relationship Status</Label>
            <Select
              value={partnerStatusFilter}
              onValueChange={(v) => {
                setPartnerStatusFilter(v as "ALL" | "NEW_PROSPECT" | "LEAD" | "ONBOARDED_PARTNER");
                setDbPage(0);
              }}
            >
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All (New + Leads + Partners)</SelectItem>
                <SelectItem value="NEW_PROSPECT">✨ New Partner Prospect</SelectItem>
                <SelectItem value="LEAD">🏷️ CRM Lead (Tracked)</SelectItem>
                <SelectItem value="ONBOARDED_PARTNER">✅ Onboarded Partner</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        {listMode === "CRM_LEADS" && (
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
        )}
        <Button
          onClick={() => { setPrefill(undefined); setAddOpen(true); }}
          className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950 h-9"
        >
          <UserPlus className="w-4 h-4 mr-1.5" />
          Add Lead
        </Button>
      </div>

      {/* Clear Relationship Identification Legend */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-yellow-200 bg-yellow-50/50 px-3 py-2 text-xs">
        <span className="font-semibold text-yellow-950 mr-1">How to identify:</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 px-2.5 py-0.5 font-medium">
          <Sparkles className="w-3 h-3" /> New Partner Prospect (Not pitched / not in CRM)
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-0.5 font-medium">
          <Tag className="w-3 h-3" /> Lead (Discovered / Invited / Registered in CRM)
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 font-medium">
          <CheckCircle2 className="w-3 h-3" /> Onboarded Partner (Already live &amp; working with FitNex)
        </span>
      </div>

      {/* Directory or CRM Leads List */}
      {listMode === "ALL_DB" ? (
        dbLoading ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin mr-2" />
            Loading database facilities…
          </div>
        ) : (dbDirectory?.results?.length ?? 0) === 0 ? (
          <Card className="border border-dashed border-yellow-400 bg-yellow-50/50">
            <CardContent className="py-12 text-center text-muted-foreground">
              <Building2 className="w-10 h-10 mx-auto mb-3 text-yellow-400" />
              <p className="font-medium">No matching directory entries found</p>
              <p className="text-sm mt-1">
                {partnerStatusFilter === "ONBOARDED_PARTNER"
                  ? "None of the raw CSV/XLSX/OSM rows match a registered facility directly. Switch to Active Partners to view all live onboarded gyms."
                  : "Adjust your search, pincode, or facility type filters."}
              </p>
              {partnerStatusFilter === "ONBOARDED_PARTNER" && (
                <Button
                  size="sm"
                  onClick={() => setListMode("ONBOARDED_PARTNERS")}
                  className="mt-4 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <UserCheck className="w-4 h-4 mr-1.5" />
                  View Active Partners ({partnersDirectory?.total ?? dbDirectory?.summaryCounts?.onboardedPartners ?? 0})
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-2 flex-wrap">
                <span>
                  Showing <strong>{dbPage * DB_PAGE_SIZE + 1}</strong>–<strong>{dbPage * DB_PAGE_SIZE + (dbDirectory?.results.length ?? 0)}</strong> of{" "}
                  <strong>{(dbDirectory?.totalCount ?? 0).toLocaleString("en-IN")}</strong> facilities (CSV + XLSX + OSM)
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs border-yellow-300"
                  onClick={() => {
                    const pageRows = dbDirectory?.results ?? [];
                    const allPageSelected = pageRows.length > 0 && pageRows.every((r) => Boolean(selectedMap[`db:${r.id}`]));
                    setSelectedMap((prev) => {
                      const next = { ...prev };
                      for (const r of pageRows) {
                        const k = `db:${r.id}`;
                        if (allPageSelected) delete next[k];
                        else next[k] = {
                          key: k,
                          osmId: Number(r.id),
                          leadId: r.leadId || null,
                          name: r.name,
                          type: r.type,
                          address: r.address || r.city,
                          city: r.city,
                          pincode: r.pincode || "",
                          phone: r.phone || "",
                          email: r.email || r.leadEmail || "",
                          website: r.website || "",
                          ownerName: r.ownerName || "",
                          lat: r.lat,
                          lng: r.lng,
                        };
                      }
                      return next;
                    });
                  }}
                >
                  {(dbDirectory?.results ?? []).length > 0 && (dbDirectory?.results ?? []).every((r) => Boolean(selectedMap[`db:${r.id}`]))
                    ? "Deselect Page"
                    : `Select Page (${dbDirectory?.results.length ?? 0})`}
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  disabled={dbPage === 0}
                  onClick={() => setDbPage((p) => Math.max(0, p - 1))}
                >
                  Previous
                </Button>
                <span className="font-mono">
                  Page {dbPage + 1} / {Math.max(1, Math.ceil((dbDirectory?.totalCount ?? 0) / DB_PAGE_SIZE))}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  disabled={(dbPage + 1) * DB_PAGE_SIZE >= (dbDirectory?.totalCount ?? 0)}
                  onClick={() => setDbPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>

            {selectedTargets.length > 0 && (
              <div className="sticky top-2 z-20 flex items-center justify-between flex-wrap gap-2 rounded-xl border-2 border-yellow-400 bg-yellow-50 px-4 py-2.5 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-semibold text-yellow-950">
                  <Badge className="bg-yellow-500 text-yellow-950 hover:bg-yellow-500">
                    {selectedTargets.length} Selected
                  </Badge>
                  <span>Ready for bulk outreach</span>
                  <button
                    type="button"
                    onClick={() => setSelectedMap({})}
                    className="underline text-muted-foreground hover:text-foreground ml-1"
                  >
                    Clear
                  </button>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    size="sm"
                    onClick={() => openMultiEmailFor(selectedTargets)}
                    className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950 h-8 text-xs font-semibold"
                  >
                    <Mail className="w-3.5 h-3.5 mr-1.5" />
                    Send Marketing Email ({selectedTargets.length})
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => openWhatsAppFor(selectedTargets)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 text-xs font-semibold"
                  >
                    <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
                    Send WhatsApp ({selectedTargets.length})
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              {dbDirectory!.results.map((item) => {
                const relStatus = item.relationshipStatus
                  ?? (leads.some((l) => l.name.toLowerCase() === item.name.toLowerCase() && l.city.toLowerCase() === item.city.toLowerCase())
                    ? "LEAD"
                    : "NEW_PROSPECT");
                const isPartner = relStatus === "ONBOARDED_PARTNER";
                const isLead    = relStatus === "LEAD";
                const leadStageCfg = item.leadStatus ? LEAD_STATUS_CONFIG[item.leadStatus] : null;
                const rowTarget: OutreachTarget = {
                  key: `db:${item.id}`,
                  osmId: Number(item.id),
                  leadId: item.leadId || null,
                  name: item.name,
                  type: item.type,
                  address: item.address || item.city,
                  city: item.city,
                  pincode: item.pincode || "",
                  phone: item.phone || "",
                  email: item.email || item.leadEmail || "",
                  website: item.website || "",
                  ownerName: item.ownerName || "",
                  lat: item.lat,
                  lng: item.lng,
                };
                const isSelected = Boolean(selectedMap[rowTarget.key]);
                return (
                  <Card
                    key={item.id}
                    className={`border transition-colors ${
                      isSelected
                        ? "border-yellow-500 bg-yellow-50/40"
                        : isPartner
                          ? "border-emerald-300 bg-emerald-50/30 hover:border-emerald-400"
                          : isLead
                            ? "border-blue-300 bg-blue-50/20 hover:border-blue-400"
                            : "border-yellow-200 hover:border-yellow-400"
                    }`}
                  >
                    <CardContent className="py-3 px-4">
                      <div className="flex items-center gap-3 flex-wrap">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleSelectTarget(rowTarget)}
                          aria-label={`Select ${item.name}`}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm truncate">{item.name}</span>
                            <span className="text-xs px-1.5 py-0.5 rounded bg-yellow-100 text-yellow-800 font-medium">
                              {FACILITY_TYPE_LABELS[item.type] ?? item.type}
                            </span>
                            {isPartner ? (
                              <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-semibold">
                                <CheckCircle2 className="w-3 h-3" /> Onboarded Partner
                              </span>
                            ) : isLead ? (
                              <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border font-semibold ${leadStageCfg?.cls ?? "bg-blue-100 text-blue-800"} border-blue-300`}>
                                <Tag className="w-3 h-3" /> Lead{leadStageCfg ? ` · ${leadStageCfg.label}` : ""}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium">
                                <Sparkles className="w-3 h-3" /> New Partner Prospect
                              </span>
                            )}
                            {item.source && (
                              <span className="text-xs px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                                {item.source}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 mt-0.5 text-xs text-muted-foreground">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate">{item.address || item.city}, {item.city}</span>
                            {item.pincode && <span className="shrink-0 font-mono">· {item.pincode}</span>}
                          </div>
                          {(item.phone || item.ownerName || item.email || item.leadEmail || item.website) && (
                            <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground flex-wrap">
                              {item.ownerName && <span>Contact: {item.ownerName}</span>}
                              {item.phone && (
                                <span className="flex items-center gap-1">
                                  <Phone className="w-3 h-3" /> {item.phone}
                                </span>
                              )}
                              {(item.email || item.leadEmail) && (
                                <span className="flex items-center gap-1 text-emerald-700 font-medium">
                                  <Mail className="w-3 h-3" /> {item.email || item.leadEmail}
                                </span>
                              )}
                              {item.website && (
                                <a href={/^https?:\/\//i.test(item.website) ? item.website : `https://${item.website}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 underline hover:text-foreground">
                                  <Globe className="w-3 h-3" /> Website
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openMultiEmailFor([rowTarget])}
                            className="border-yellow-300 text-yellow-900 hover:bg-yellow-50 h-8 text-xs px-2.5"
                          >
                            <Mail className="w-3.5 h-3.5 mr-1" /> Email
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openWhatsAppFor([rowTarget])}
                            className="border-emerald-300 text-emerald-800 hover:bg-emerald-50 h-8 text-xs px-2.5"
                          >
                            <MessageSquare className="w-3.5 h-3.5 mr-1" /> WhatsApp
                          </Button>
                          {isPartner ? (
                            item.onboardedFacilityId ? (
                              <a
                                href={`/facility/${item.onboardedFacilityId}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-400 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-semibold h-8 px-2.5 text-xs transition-colors"
                              >
                                <UserCheck className="w-3.5 h-3.5" /> Active Partner
                              </a>
                            ) : (
                              <Badge variant="outline" className="text-xs border-emerald-400 text-emerald-800 bg-emerald-100 h-8 px-2.5">
                                <UserCheck className="w-3 h-3 mr-1" /> Active Partner
                              </Badge>
                            )
                          ) : isLead ? (
                            <Badge variant="outline" className="text-xs border-blue-300 text-blue-800 bg-blue-50 h-8 px-2.5">
                              <Check className="w-3 h-3 mr-1" /> In Leads ({item.leadStatus ?? "Tracked"})
                            </Badge>
                          ) : (
                            <Button
                              size="sm"
                              onClick={() =>
                                handleDiscoverAdd({
                                  name: item.name,
                                  type: (item.type === "YOGA" || item.type === "CLUB" ? item.type : "GYM") as "GYM" | "YOGA" | "CLUB",
                                  address: item.address || item.city,
                                  city: item.city,
                                  pincode: item.pincode || "",
                                  contactPhone: item.phone || "",
                                })
                              }
                              className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950 h-8 text-xs px-2.5"
                            >
                              <UserPlus className="w-3.5 h-3.5 mr-1" /> Add Lead
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )
      ) : listMode === "ONBOARDED_PARTNERS" ? (
        partnersLoading ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin mr-2" />
            Loading onboarded partners…
          </div>
        ) : (partnersDirectory?.results?.length ?? 0) === 0 ? (
          <Card className="border border-dashed border-emerald-300 bg-emerald-50/40">
            <CardContent className="py-12 text-center text-muted-foreground">
              <UserCheck className="w-10 h-10 mx-auto mb-3 text-emerald-500" />
              <p className="font-medium">No onboarded partners match your search</p>
              <p className="text-sm mt-1">Clear your search filter or register a partner facility.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2 text-xs text-muted-foreground">
              <span>
                Showing <strong>{partnersDirectory!.results.length}</strong> live onboarded FitNex partner facilities
              </span>
            </div>

            {selectedTargets.length > 0 && (
              <div className="sticky top-2 z-20 flex items-center justify-between flex-wrap gap-2 rounded-xl border-2 border-yellow-400 bg-yellow-50 px-4 py-2.5 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-semibold text-yellow-950">
                  <Badge className="bg-yellow-500 text-yellow-950 hover:bg-yellow-500">
                    {selectedTargets.length} Selected
                  </Badge>
                  <span>Ready for outreach / partner communication</span>
                  <button
                    type="button"
                    onClick={() => setSelectedMap({})}
                    className="underline text-muted-foreground hover:text-foreground ml-1"
                  >
                    Clear
                  </button>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    size="sm"
                    onClick={() => openMultiEmailFor(selectedTargets)}
                    className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950 h-8 text-xs font-semibold"
                  >
                    <Mail className="w-3.5 h-3.5 mr-1.5" />
                    Send Email ({selectedTargets.length})
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => openWhatsAppFor(selectedTargets)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 text-xs font-semibold"
                  >
                    <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
                    Send WhatsApp ({selectedTargets.length})
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              {partnersDirectory!.results.map((partner) => {
                const partnerTarget: OutreachTarget = {
                  key: `partner:${partner.id}`,
                  name: partner.name,
                  type: partner.type,
                  address: partner.address,
                  city: partner.city,
                  pincode: "",
                  phone: partner.ownerPhone || "",
                  email: partner.ownerEmail || "",
                  ownerName: partner.ownerName || "",
                };
                const isSelected = Boolean(selectedMap[partnerTarget.key]);
                return (
                  <Card
                    key={partner.id}
                    className={`border transition-colors ${isSelected ? "border-emerald-600 bg-emerald-50/50" : "border-emerald-300 bg-emerald-50/20 hover:border-emerald-400"}`}
                  >
                    <CardContent className="py-3 px-4">
                      <div className="flex items-center gap-3 flex-wrap">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleSelectTarget(partnerTarget)}
                          aria-label={`Select ${partner.name}`}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm truncate">{partner.name}</span>
                            <span className="text-xs px-1.5 py-0.5 rounded bg-yellow-100 text-yellow-800 font-medium">
                              {FACILITY_TYPE_LABELS[partner.type] ?? partner.type}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-semibold">
                              <CheckCircle2 className="w-3 h-3" /> Active Onboarded Partner
                            </span>
                            <span className="text-xs px-2 py-0.5 rounded bg-white border border-emerald-200 text-emerald-900 font-medium">
                              {partner.baseCreditCost} Cr/hr · ★ {partner.rating.toFixed(1)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 mt-0.5 text-xs text-muted-foreground">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate">{partner.address}, {partner.city}</span>
                          </div>
                          {(partner.ownerName || partner.ownerPhone || partner.ownerEmail) && (
                            <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground flex-wrap">
                              {partner.ownerName && <span>Owner: {partner.ownerName}</span>}
                              {partner.ownerPhone && (
                                <span className="flex items-center gap-1">
                                  <Phone className="w-3 h-3" /> {partner.ownerPhone}
                                </span>
                              )}
                              {partner.ownerEmail && (
                                <span className="flex items-center gap-1">
                                  <Mail className="w-3 h-3" /> {partner.ownerEmail}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openMultiEmailFor([partnerTarget])}
                            className="border-yellow-300 text-yellow-900 hover:bg-yellow-50 h-8 text-xs px-2.5"
                          >
                            <Mail className="w-3.5 h-3.5 mr-1" /> Email
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openWhatsAppFor([partnerTarget])}
                            className="border-emerald-300 text-emerald-800 hover:bg-emerald-50 h-8 text-xs px-2.5"
                          >
                            <MessageSquare className="w-3.5 h-3.5 mr-1" /> WhatsApp
                          </Button>
                          <a
                            href={`/facility/${partner.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-400 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-semibold h-8 px-2.5 text-xs transition-colors"
                          >
                            <Building2 className="w-3.5 h-3.5" /> View Live
                          </a>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )
      ) : isLoading ? (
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
        <div className="space-y-3">
          {selectedTargets.length > 0 && (
            <div className="sticky top-2 z-20 flex items-center justify-between flex-wrap gap-2 rounded-xl border-2 border-yellow-400 bg-yellow-50 px-4 py-2.5 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold text-yellow-950">
                <Badge className="bg-yellow-500 text-yellow-950 hover:bg-yellow-500">
                  {selectedTargets.length} Selected
                </Badge>
                <span>Ready for outreach</span>
                <button
                  type="button"
                  onClick={() => setSelectedMap({})}
                  className="underline text-muted-foreground hover:text-foreground ml-1"
                >
                  Clear
                </button>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  size="sm"
                  onClick={() => openMultiEmailFor(selectedTargets)}
                  className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950 h-8 text-xs font-semibold"
                >
                  <Mail className="w-3.5 h-3.5 mr-1.5" />
                  Send Marketing Email ({selectedTargets.length})
                </Button>
                <Button
                  size="sm"
                  onClick={() => openWhatsAppFor(selectedTargets)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 text-xs font-semibold"
                >
                  <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
                  Send WhatsApp ({selectedTargets.length})
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-2">
          {leads.map((lead) => {
            const cfg = LEAD_STATUS_CONFIG[lead.status];
            const StatusIcon = cfg.icon;
            const alreadyInvited = invitedIds.has(lead.id) || lead.status === "INVITED" || lead.status === "REGISTERED";
            const matchedPartner = (partnersDirectory?.results ?? []).find(
              (p) => p.name.trim().toLowerCase() === lead.name.trim().toLowerCase() &&
                p.city.trim().toLowerCase() === lead.city.trim().toLowerCase(),
            );
            const leadTarget: OutreachTarget = {
              key: `lead:${lead.id}`,
              leadId: lead.id,
              name: lead.name,
              type: lead.type,
              address: lead.address,
              city: lead.city,
              pincode: lead.pincode,
              phone: lead.contactPhone || "",
              email: lead.contactEmail || "",
              ownerName: lead.contactName || "",
            };
            const isSelected = Boolean(selectedMap[leadTarget.key]);
            return (
              <Card key={lead.id} className={`border transition-colors ${isSelected ? "border-yellow-500 bg-yellow-50/40" : "border-yellow-200 hover:border-yellow-400"}`}>
                <CardContent className="py-3 px-4">
                  <div className="flex items-center gap-3 flex-wrap">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleSelectTarget(leadTarget)}
                      aria-label={`Select ${lead.name}`}
                    />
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
                        {(matchedPartner || lead.status === "REGISTERED") && (
                          <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> Active Partner
                          </span>
                        )}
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

                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openWhatsAppFor([leadTarget])}
                        className="border-emerald-300 text-emerald-800 hover:bg-emerald-50 h-8 text-xs px-2.5"
                      >
                        <MessageSquare className="w-3.5 h-3.5 mr-1" /> WhatsApp
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openMultiEmailFor([leadTarget])}
                        className="border-yellow-300 text-yellow-900 hover:bg-yellow-50 h-8 text-xs px-2.5"
                      >
                        <Mail className="w-3.5 h-3.5 mr-1" /> Promo Email
                      </Button>
                      {lead.status === "REGISTERED" ? (
                        <Badge className="bg-green-100 text-green-800 border-green-300 shrink-0 h-8 px-2.5" variant="outline">
                          <CheckCircle2 className="w-3 h-3 mr-1" /> Registered
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant={alreadyInvited ? "outline" : "default"}
                          disabled={alreadyInvited || invitingId === lead.id || !lead.contactEmail}
                          onClick={() => handleInvite(lead.id)}
                          className={alreadyInvited ? "text-muted-foreground h-8 text-xs" : "bg-yellow-500 hover:bg-yellow-600 text-yellow-950 h-8 text-xs"}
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
                  </div>
                </CardContent>
              </Card>
            );
          })}
          </div>
        </div>
      )}

      {/* Multi-Select Marketing Email Dialog */}
      <Dialog open={multiEmailOpen} onOpenChange={setMultiEmailOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-yellow-600" />
              Send Marketing Email ({selectedTargets.length} Selected)
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <Label className="text-xs">Language Preset:</Label>
              {(["en", "hinglish", "hi"] as const).map((lang) => (
                <Button
                  key={lang}
                  type="button"
                  size="sm"
                  variant={multiEmailLang === lang ? "default" : "outline"}
                  className="h-7 text-xs"
                  onClick={() => {
                    setMultiEmailLang(lang);
                    setMultiSubject(DEFAULT_EMAIL_TEMPLATES[lang].subject);
                    setMultiBody(DEFAULT_EMAIL_TEMPLATES[lang].body);
                  }}
                >
                  {lang === "en" ? "English" : lang === "hinglish" ? "Hinglish" : "Hindi"}
                </Button>
              ))}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Email Subject</Label>
              <Input value={multiSubject} onChange={(e) => setMultiSubject(e.target.value)} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Your Company Email ({"{companyEmail}"})</Label>
                <Input value={companyEmail} onChange={(e) => setCompanyEmail(e.target.value)} placeholder="sales@fitnex.co.in" className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Your Phone / WhatsApp ({"{contactNumber}"})</Label>
                <Input value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} placeholder="+91 98XXXXXXXX" className="h-8 text-xs" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Message Body (supports {"{ownerName}"}, {"{facilityName}"}, {"{city}"}, {"{companyEmail}"}, {"{contactNumber}"})</Label>
              <Textarea rows={10} value={multiBody} onChange={(e) => setMultiBody(e.target.value)} className="text-xs" />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <Label className="text-xs">Selected Recipients (Find from OSM/Website/Google &amp; save permanently)</Label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={enrichingKeys.size > 0 || selectedTargets.length === 0}
                    onClick={() => handleEnrichContacts(selectedTargets.filter((t) => !(multiEmails[t.key] ?? "").trim()))}
                    className="h-7 text-xs border-indigo-300 text-indigo-800 hover:bg-indigo-50"
                  >
                    {enrichingKeys.size > 0
                      ? <Loader2 className="w-3 h-3 animate-spin mr-1" />
                      : <Globe className="w-3 h-3 mr-1" />}
                    Auto-Find Public Contacts
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={savingContacts || selectedTargets.length === 0}
                    onClick={() => handleSaveContactsToDb(false)}
                    className="h-7 text-xs border-emerald-300 text-emerald-800 hover:bg-emerald-50"
                  >
                    {savingContacts ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Check className="w-3 h-3 mr-1" />}
                    Save Emails to DB
                  </Button>
                </div>
              </div>
              {enrichNote && (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-[11px] text-indigo-950">
                  {enrichNote}
                </div>
              )}
              <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                {selectedTargets.map((t) => {
                  const isRowEnriching = enrichingKeys.has(t.key);
                  const gSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(`"${t.name}" ${t.city} email contact`.trim())}`;
                  const gMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${t.name} ${t.city} ${t.pincode}`.trim())}`;
                  const curEmail = (multiEmails[t.key] ?? "").trim();
                  const mailtoHref = curEmail
                    ? `mailto:${encodeURIComponent(curEmail)}?subject=${encodeURIComponent(multiSubject.trim() || DEFAULT_EMAIL_SUBJECT)}&body=${encodeURIComponent(
                        multiBody
                          .replace(/\{ownerName\}/g, (multiOwners[t.key] ?? t.ownerName ?? "").trim() || "Gym Partner")
                          .replace(/\{facilityName\}/g, t.name)
                          .replace(/\{city\}/g, t.city)
                          .replace(/\{companyEmail\}/g, companyEmail.trim() || "sales@rksglobal.co.in")
                          .replace(/\{contactNumber\}/g, contactNumber.trim() || "Reply via email"),
                      )}`
                    : null;
                  return (
                    <div key={t.key} className="space-y-2 border rounded-lg p-2.5 bg-muted/20 text-xs">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{t.name}</div>
                          <div className="text-[11px] text-muted-foreground truncate">{t.city} {t.pincode ? `· ${t.pincode}` : ""}</div>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <a
                            href={gSearchUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 px-2 py-1 text-[11px] font-medium"
                          >
                            <Search className="w-3 h-3" /> Find on Google
                          </a>
                          <a
                            href={gMapsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-2 py-1 text-[11px] font-medium"
                          >
                            <MapPin className="w-3 h-3" /> Google Maps
                          </a>
                          {mailtoHref && (
                            <a
                              href={mailtoHref}
                              className="inline-flex items-center gap-1 rounded border border-yellow-300 bg-yellow-50 hover:bg-yellow-100 text-yellow-900 px-2 py-1 text-[11px] font-medium"
                              title="Open in your Gmail / Mail app"
                            >
                              <Mail className="w-3 h-3" /> Mail App
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                        <Input
                          className="md:col-span-3 h-8 text-xs"
                          placeholder="Owner name"
                          value={multiOwners[t.key] ?? ""}
                          onChange={(e) => setMultiOwners((p) => ({ ...p, [t.key]: e.target.value }))}
                        />
                        <Input
                          className="md:col-span-4 h-8 text-xs"
                          type="email"
                          placeholder="partner@gym.com"
                          value={multiEmails[t.key] ?? ""}
                          onChange={(e) => setMultiEmails((p) => ({ ...p, [t.key]: e.target.value }))}
                        />
                        <div className="md:col-span-5 flex items-center gap-1">
                          <Input
                            className="h-8 text-xs"
                            placeholder="Website URL (optional, to scan email)"
                            value={multiWebsites[t.key] ?? ""}
                            onChange={(e) => setMultiWebsites((p) => ({ ...p, [t.key]: e.target.value }))}
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isRowEnriching}
                            onClick={() => handleEnrichContacts([t])}
                            className="h-8 px-2 text-[11px] shrink-0"
                            title="Scan OpenStreetMap / Website for public email"
                          >
                            {isRowEnriching ? <Loader2 className="w-3 h-3 animate-spin" /> : <Globe className="w-3 h-3" />}
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            {multiEmailStatus && (
              <div className={`rounded-lg border p-3 text-xs ${multiEmailStatus.error ? "border-red-300 bg-red-50 text-red-700" : multiEmailStatus.smtpConfigured === false ? "border-amber-300 bg-amber-50 text-amber-950" : "border-green-300 bg-green-50 text-green-800"}`}>
                {multiEmailStatus.error
                  ? multiEmailStatus.error
                  : multiEmailStatus.smtpConfigured === false
                    ? `Emails saved to database (${multiEmailStatus.sent} queued), but server SMTP (SMTP_HOST/SMTP_USER/SMTP_PASS) is not configured in .env yet — click "Mail App" beside any recipient above to send immediately via Gmail/Outlook, or configure SMTP to send bulk emails directly.`
                    : `Marketing emails sent: ${multiEmailStatus.sent} delivered, ${multiEmailStatus.failed} failed.`}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMultiEmailOpen(false)}>Close</Button>
            <Button
              onClick={handleSendMultiEmail}
              disabled={multiSending}
              className="bg-yellow-500 hover:bg-yellow-600 text-yellow-950"
            >
              {multiSending ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Send className="w-4 h-4 mr-1.5" />}
              Send Marketing Emails
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Multi-Select WhatsApp Marketing Dialog */}
      <Dialog open={waOpen} onOpenChange={setWaOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-emerald-600" />
              WhatsApp Marketing Outreach ({selectedTargets.length} Selected)
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <strong>Integration Status:</strong> Automated WhatsApp Business API bulk send requires `WHATSAPP_API_TOKEN` + `WHATSAPP_PHONE_ID`. Until configured, launch personalized 1-on-1 messages directly via <strong>WhatsApp Web / App (`wa.me`)</strong> or copy below.
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Label className="text-xs">Language Preset:</Label>
              {(["en", "hinglish", "hi"] as const).map((lang) => (
                <Button
                  key={lang}
                  type="button"
                  size="sm"
                  variant={waLang === lang ? "default" : "outline"}
                  className="h-7 text-xs"
                  onClick={() => { setWaLang(lang); setWaMessage(DEFAULT_WA_TEMPLATES[lang]); }}
                >
                  {lang === "en" ? "English" : lang === "hinglish" ? "Hinglish" : "Hindi"}
                </Button>
              ))}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">WhatsApp Message Template ({"{ownerName}"}, {"{facilityName}"}, {"{city}"})</Label>
              <Textarea rows={10} value={waMessage} onChange={(e) => setWaMessage(e.target.value)} className="text-xs" />
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {selectedTargets.map((t) => {
                const rawPhone = waPhones[t.key] ?? t.phone ?? "";
                const waDigits = normalizeWaPhone(rawPhone);
                const personalized = waMessage
                  .replace(/\{ownerName\}/g, t.ownerName || t.name)
                  .replace(/\{facilityName\}/g, t.name)
                  .replace(/\{city\}/g, t.city || "your city");
                const waHref = waDigits
                  ? `https://wa.me/${waDigits}?text=${encodeURIComponent(personalized)}`
                  : null;
                const launched = waLaunchedKeys.has(t.key);
                return (
                  <div key={t.key} className="flex items-center justify-between gap-2 flex-wrap border rounded-lg p-2.5 bg-muted/20 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold truncate">{t.name}</div>
                      <div className="text-[11px] text-muted-foreground">{t.city}</div>
                    </div>
                    <Input
                      className="w-36 h-8 text-xs font-mono"
                      placeholder="10-digit mobile"
                      value={rawPhone}
                      onChange={(e) => setWaPhones((p) => ({ ...p, [t.key]: e.target.value }))}
                    />
                    <CopyButton text={personalized} />
                    {waHref ? (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setWaLaunchedKeys((s) => new Set([...s, t.key]))}
                        className={`inline-flex items-center gap-1 rounded-md px-3 h-8 font-semibold transition-colors ${launched ? "bg-emerald-100 text-emerald-800 border border-emerald-300" : "bg-emerald-600 text-white hover:bg-emerald-700"}`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        {launched ? "Opened" : "Send WhatsApp"}
                      </a>
                    ) : (
                      <Badge variant="outline" className="text-[11px] h-8 px-2.5 text-muted-foreground">
                        Add phone
                      </Badge>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWaOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
        <p className="text-xs text-muted-foreground">Send a promotional notification to all Fitnex users instantly.</p>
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
