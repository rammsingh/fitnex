/**
 * syncOsmData.ts
 *
 * Full data ingestion pipeline:
 *   1. Fetch from Overpass API (OpenStreetMap)
 *   2. Reverse-geocode with Nominatim  → pincode / city / address
 *   3. Enrich with Google Places API  → phone  (requires GOOGLE_PLACES_API_KEY)
 *   4. UPSERT into osm_locations
 *
 * Run:  pnpm --filter @workspace/scripts run sync:osm
 */

import { db, osmLocationsTable } from "@workspace/db";
import { sql } from "drizzle-orm";

// ─── Config ──────────────────────────────────────────────────────────────────

const OVERPASS   = "https://overpass-api.de/api/interpreter";
const NOMINATIM  = "https://nominatim.openstreetmap.org/reverse";
const GPLACES    = "https://maps.googleapis.com/maps/api/place";
const PLACES_KEY = process.env.GOOGLE_PLACES_API_KEY ?? "";
const USER_AGENT = "FitBharat/2.0 (fitbharat@rks.gym)";

const REGIONS: Record<string, string> = {
  Delhi_NCR:  "28.30,76.80,28.90,77.60",
  Mumbai_NCR: "18.80,72.70,19.40,73.30",
  Bengaluru:  "12.80,77.30,13.20,77.80",
  Patna:      "25.50,85.00,25.75,85.35",
  Bihar:      "24.30,83.30,27.50,88.30",
};

// ─── Types ───────────────────────────────────────────────────────────────────

interface OsmElement {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface NominatimResult {
  address?: {
    postcode?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    road?: string;
    suburb?: string;
    neighbourhood?: string;
  };
  display_name?: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchWithRetry(url: string, opts: RequestInit = {}, retries = 3): Promise<Response> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const resp = await fetch(url, opts);
      if (resp.ok || resp.status < 500) return resp;
      console.warn(`  [retry ${attempt}/${retries}] HTTP ${resp.status} — ${url}`);
    } catch (err) {
      console.warn(`  [retry ${attempt}/${retries}] network error — ${(err as Error).message}`);
    }
    if (attempt < retries) await sleep(1000 * attempt);
  }
  throw new Error(`Failed to fetch after ${retries} attempts: ${url}`);
}

function classify(tags: Record<string, string>): "GYM" | "YOGA" | "CLUB" {
  const sport   = tags.sport   ?? "";
  const leisure = tags.leisure ?? "";
  if (sport === "yoga" || leisure === "yoga_studio") return "YOGA";
  if (leisure === "sports_centre" || leisure === "health_club") return "CLUB";
  return "GYM";
}

// ─── Nominatim reverse geocode ───────────────────────────────────────────────

async function reverseGeocode(lat: number, lon: number): Promise<{ pincode: string | null; city: string; address: string }> {
  try {
    const url = `${NOMINATIM}?lat=${lat}&lon=${lon}&format=json&zoom=18&addressdetails=1`;
    const resp = await fetchWithRetry(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
    if (!resp.ok) return { pincode: null, city: "", address: "" };

    const data = (await resp.json()) as NominatimResult;
    const addr = data.address ?? {};
    const pincode = addr.postcode?.replace(/\s+/g, "") ?? null;
    const city = addr.city ?? addr.town ?? addr.village ?? addr.county ?? addr.state ?? "";
    const road = [addr.neighbourhood, addr.suburb, addr.road].filter(Boolean).join(", ");
    const address = road || data.display_name?.split(",").slice(0, 3).join(", ") || city || "India";

    return { pincode, city, address };
  } catch {
    return { pincode: null, city: "", address: "" };
  }
}

// ─── Google Places phone enrichment ──────────────────────────────────────────

async function googlePlacesPhone(name: string, lat: number, lon: number): Promise<string | null> {
  if (!PLACES_KEY) return null;

  try {
    // 1. Find Place — get place_id
    const findUrl =
      `${GPLACES}/findplacefromtext/json` +
      `?input=${encodeURIComponent(name)}` +
      `&inputtype=textquery` +
      `&locationbias=point:${lat},${lon}` +
      `&fields=place_id` +
      `&key=${PLACES_KEY}`;

    const findResp = await fetchWithRetry(findUrl);
    if (!findResp.ok) return null;

    const findData = (await findResp.json()) as { candidates?: { place_id: string }[] };
    const placeId = findData.candidates?.[0]?.place_id;
    if (!placeId) return null;

    // 2. Place Details — get formatted_phone_number
    const detailUrl =
      `${GPLACES}/details/json` +
      `?place_id=${placeId}` +
      `&fields=formatted_phone_number` +
      `&key=${PLACES_KEY}`;

    const detailResp = await fetchWithRetry(detailUrl);
    if (!detailResp.ok) return null;

    const detailData = (await detailResp.json()) as { result?: { formatted_phone_number?: string } };
    return detailData.result?.formatted_phone_number ?? null;
  } catch {
    return null;
  }
}

// ─── Overpass fetch ───────────────────────────────────────────────────────────

function buildQuery(bounds: string): string {
  return `
[out:json][timeout:90];
(
  node["leisure"="fitness_centre"](${bounds});
  way["leisure"="fitness_centre"](${bounds});
  node["leisure"="yoga_studio"](${bounds});
  way["leisure"="yoga_studio"](${bounds});
  node["amenity"="gym"](${bounds});
  way["amenity"="gym"](${bounds});
  node["sport"="yoga"](${bounds});
  way["sport"="yoga"](${bounds});
  node["leisure"="sports_centre"](${bounds});
  way["leisure"="sports_centre"](${bounds});
  node["leisure"="health_club"](${bounds});
  way["leisure"="health_club"](${bounds});
);
out center body;
  `.trim();
}

// ─── Region sync ─────────────────────────────────────────────────────────────

async function syncRegion(region: string, bounds: string): Promise<number> {
  console.log(`\n[${region}] Fetching Overpass…`);

  const params = new URLSearchParams({ data: buildQuery(bounds) });
  const resp = await fetchWithRetry(`${OVERPASS}?${params.toString()}`, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
  });
  if (!resp.ok) {
    console.error(`[${region}] Overpass HTTP ${resp.status}`);
    return 0;
  }

  const json = (await resp.json()) as { elements: OsmElement[] };
  const elements = json.elements ?? [];
  console.log(`[${region}] Raw elements: ${elements.length}`);

  const seenIds = new Set<number>();
  const rows: (typeof osmLocationsTable.$inferInsert)[] = [];

  for (const el of elements) {
    const tags = el.tags ?? {};
    const rawName = tags.name ?? tags["name:en"] ?? "";
    if (!rawName.trim()) continue;

    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (!lat || !lon) continue;

    if (seenIds.has(el.id)) continue;
    seenIds.add(el.id);

    // Prefer tags data for city/address; fill gaps with Nominatim
    const tagCity    = tags["addr:city"] ?? tags["addr:town"] ?? tags["addr:state"] ?? "";
    const tagPincode = tags["addr:postcode"] ?? null;
    const tagAddrParts = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
    const tagAddr    = tagAddrParts || tags["addr:full"] || "";

    let city    = tagCity;
    let address = tagAddr;
    let pincode = tagPincode;

    // If essential fields are missing, call Nominatim (rate-limited: 1 req/s)
    if (!pincode || !city) {
      await sleep(1100);
      const geo = await reverseGeocode(lat, lon);
      pincode ??= geo.pincode;
      if (!city) city = geo.city;
      if (!address) address = geo.address;
    }

    // Phone: use OSM tags first, then Google Places if available
    let phone = tags.phone ?? tags["contact:phone"] ?? "";
    if (!phone && PLACES_KEY) {
      await sleep(200);
      const gPhone = await googlePlacesPhone(rawName.trim(), lat, lon);
      if (gPhone) phone = gPhone;
    }

    rows.push({
      id:        el.id,
      name:      rawName.trim(),
      type:      classify(tags),
      city:      city || region,
      region,
      address:   address || city || "India",
      pincode:   pincode ?? null,
      phone,
      website:   tags.website ?? tags["contact:website"] ?? tags.url ?? "",
      source:    "osm",
      verified:  false,
      latitude:  lat,
      longitude: lon,
      seededAt:  new Date(),
      updatedAt: new Date(),
    });
  }

  if (!rows.length) {
    console.log(`[${region}] No named results.`);
    return 0;
  }

  // Upsert in batches of 100 (smaller due to extra enrichment data)
  const BATCH = 100;
  let upserted = 0;
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    await db
      .insert(osmLocationsTable)
      .values(batch)
      .onConflictDoUpdate({
        target: osmLocationsTable.id,
        set: {
          name:      sql`EXCLUDED.name`,
          type:      sql`EXCLUDED.type`,
          city:      sql`EXCLUDED.city`,
          region:    sql`EXCLUDED.region`,
          address:   sql`EXCLUDED.address`,
          pincode:   sql`COALESCE(EXCLUDED.pincode, osm_locations.pincode)`,
          phone:     sql`CASE WHEN EXCLUDED.phone <> '' THEN EXCLUDED.phone ELSE osm_locations.phone END`,
          website:   sql`EXCLUDED.website`,
          source:    sql`EXCLUDED.source`,
          latitude:  sql`EXCLUDED.latitude`,
          longitude: sql`EXCLUDED.longitude`,
          updatedAt: sql`NOW()`,
          // Never overwrite ownerName or verified if already set
        },
      });
    upserted += batch.length;
    console.log(`[${region}] Upserted batch ${Math.ceil(i / BATCH) + 1} — ${upserted}/${rows.length}`);
  }

  return upserted;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log("=== FitBharat OSM Data Sync ===");
  console.log(`Regions: ${Object.keys(REGIONS).join(", ")}`);
  console.log(`Google Places enrichment: ${PLACES_KEY ? "ENABLED" : "DISABLED (set GOOGLE_PLACES_API_KEY to enable)"}`);

  let total = 0;
  for (const [region, bounds] of Object.entries(REGIONS)) {
    try {
      const count = await syncRegion(region, bounds);
      total += count;
    } catch (err) {
      console.error(`[${region}] Failed:`, err);
    }
    await sleep(3000);
  }

  console.log(`\n✓ Sync complete. Total upserted: ${total}`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Sync failed:", err);
  process.exit(1);
});
