/**
 * osmIngestion.ts
 *
 * In-process OSM ingestion used by POST /api/sync-data and the weekly cron.
 * Same logic as scripts/src/syncOsmData.ts but runs inside the API server.
 */

import { db, osmLocationsTable } from "@workspace/db";
import { sql } from "drizzle-orm";
import { logger } from "../lib/logger";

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

interface OsmElement {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchWithRetry(url: string, opts: RequestInit = {}, retries = 3): Promise<Response> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const resp = await fetch(url, opts);
      if (resp.ok || resp.status < 500) return resp;
    } catch {
      // swallow, retry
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

async function reverseGeocode(lat: number, lon: number) {
  try {
    const url = `${NOMINATIM}?lat=${lat}&lon=${lon}&format=json&zoom=18&addressdetails=1`;
    const resp = await fetchWithRetry(url, { headers: { "User-Agent": USER_AGENT } });
    if (!resp.ok) return { pincode: null, city: "", address: "" };

    const data = (await resp.json()) as {
      address?: {
        postcode?: string; city?: string; town?: string;
        village?: string; county?: string; state?: string;
        road?: string; suburb?: string; neighbourhood?: string;
      };
      display_name?: string;
    };

    const addr    = data.address ?? {};
    const pincode = addr.postcode?.replace(/\s+/g, "") ?? null;
    const city    = addr.city ?? addr.town ?? addr.village ?? addr.county ?? addr.state ?? "";
    const road    = [addr.neighbourhood, addr.suburb, addr.road].filter(Boolean).join(", ");
    const address = road || data.display_name?.split(",").slice(0, 3).join(", ") || city || "India";
    return { pincode, city, address };
  } catch {
    return { pincode: null, city: "", address: "" };
  }
}

async function googlePlacesPhone(name: string, lat: number, lon: number): Promise<string | null> {
  if (!PLACES_KEY) return null;
  try {
    const findUrl =
      `${GPLACES}/findplacefromtext/json` +
      `?input=${encodeURIComponent(name)}&inputtype=textquery` +
      `&locationbias=point:${lat},${lon}&fields=place_id&key=${PLACES_KEY}`;

    const findResp = await fetchWithRetry(findUrl);
    if (!findResp.ok) return null;

    const findData = (await findResp.json()) as { candidates?: { place_id: string }[] };
    const placeId  = findData.candidates?.[0]?.place_id;
    if (!placeId) return null;

    const detailUrl =
      `${GPLACES}/details/json?place_id=${placeId}&fields=formatted_phone_number&key=${PLACES_KEY}`;
    const detailResp = await fetchWithRetry(detailUrl);
    if (!detailResp.ok) return null;

    const detailData = (await detailResp.json()) as { result?: { formatted_phone_number?: string } };
    return detailData.result?.formatted_phone_number ?? null;
  } catch {
    return null;
  }
}

function buildQuery(bounds: string) {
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

async function syncRegion(region: string, bounds: string): Promise<number> {
  logger.info({ region }, "OSM sync: fetching Overpass");

  const params = new URLSearchParams({ data: buildQuery(bounds) });
  const resp   = await fetchWithRetry(`${OVERPASS}?${params.toString()}`, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
  });

  if (!resp.ok) {
    logger.error({ region, status: resp.status }, "Overpass fetch failed");
    return 0;
  }

  const json     = (await resp.json()) as { elements: OsmElement[] };
  const elements = json.elements ?? [];
  logger.info({ region, count: elements.length }, "OSM elements received");

  const seenIds = new Set<number>();
  const rows: (typeof osmLocationsTable.$inferInsert)[] = [];

  for (const el of elements) {
    const tags    = el.tags ?? {};
    const rawName = tags.name ?? tags["name:en"] ?? "";
    if (!rawName.trim()) continue;

    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (!lat || !lon) continue;

    if (seenIds.has(el.id)) continue;
    seenIds.add(el.id);

    const tagCity    = tags["addr:city"] ?? tags["addr:town"] ?? tags["addr:state"] ?? "";
    const tagPincode = tags["addr:postcode"] ?? null;
    const tagAddrParts = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
    const tagAddr    = tagAddrParts || tags["addr:full"] || "";

    let city    = tagCity;
    let address = tagAddr;
    let pincode: string | null = tagPincode;

    if (!pincode || !city) {
      await sleep(1100);
      const geo = await reverseGeocode(lat, lon);
      pincode ??= geo.pincode;
      if (!city) city = geo.city;
      if (!address) address = geo.address;
    }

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
    logger.info({ region }, "OSM sync: no named results");
    return 0;
  }

  const BATCH   = 100;
  let   upserted = 0;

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
        },
      });
    upserted += batch.length;
  }

  logger.info({ region, upserted }, "OSM sync: region complete");
  return upserted;
}

/**
 * Trigger a full sync across all three NCR regions.
 * Safe to call from background (fire-and-forget).
 */
export async function triggerOsmSync(): Promise<{ total: number }> {
  logger.info("OSM sync: starting full run");
  let total = 0;

  for (const [region, bounds] of Object.entries(REGIONS)) {
    try {
      const count = await syncRegion(region, bounds);
      total += count;
    } catch (err) {
      logger.error({ err, region }, "OSM sync: region failed");
    }
    await sleep(3000);
  }

  logger.info({ total }, "OSM sync: all regions done");
  return { total };
}
