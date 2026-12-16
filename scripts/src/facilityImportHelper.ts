import { db } from "@workspace/db";
import { osmLocationsTable } from "@workspace/db/schema";
import { sql } from "drizzle-orm";

export const BATCH_SIZE = 200;

export interface RawFacilityRow {
  name?: string;
  address?: string;
  city?: string;
  pincode?: string;
  phone?: string;
  owner_name?: string;
  latitude?: string | number;
  longitude?: string | number;
  facility_type?: string;
  source?: string;
}

/**
 * Map a city name to one of the five Fitnex pilot regions.
 */
export function inferRegion(city: string): string {
  const c = city.toLowerCase().trim();
  const delhiNcr = ["delhi", "new delhi", "noida", "greater noida", "gurgaon", "gurugram", "faridabad", "ghaziabad", "meerut"];
  const mumbaiNcr = ["mumbai", "navi mumbai", "thane", "dombivli", "kalyan", "pune"];
  const bengaluru  = ["bengaluru", "bangalore", "whitefield", "electronic city", "sarjapur", "koramangala", "indiranagar"];
  const bihar      = ["patna", "muzaffarpur", "gaya", "bhagalpur", "purnia", "darbhanga", "munger", "deoghar", "ara", "begusarai"];

  if (delhiNcr.includes(c))  return "Delhi_NCR";
  if (mumbaiNcr.includes(c)) return "Mumbai_NCR";
  if (bengaluru.includes(c)) return "Bengaluru";
  if (bihar.includes(c))     return "Bihar";
  return "Other_India";
}

/**
 * Normalize raw facility type strings to GYM / YOGA / CLUB.
 */
export function mapType(raw: string): string {
  switch (raw.toLowerCase().trim()) {
    case "gym":  return "GYM";
    case "yoga": return "YOGA";
    case "club": return "CLUB";
    default:     return raw.toUpperCase() || "GYM";
  }
}

/**
 * Compute a deterministic synthetic bigint primary key for non-OSM facility records.
 */
export function hashId(name: string, lat: number, lon: number): number {
  const str = `${name}|${lat.toFixed(7)}|${lon.toFixed(7)}`;
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(h, 33) ^ str.charCodeAt(i)) | 0;
  }
  return Math.abs(h) + 5_000_000_000;
}

/**
 * Convert a parsed CSV/XLSX row into an osm_locations insert record, or null if coords are invalid.
 */
export function toOsmLocationRow(
  raw: RawFacilityRow,
  defaultSource: string,
): typeof osmLocationsTable.$inferInsert | null {
  const name = String(raw.name ?? "").trim();
  const lat = typeof raw.latitude === "number" ? raw.latitude : parseFloat(String(raw.latitude ?? ""));
  const lon = typeof raw.longitude === "number" ? raw.longitude : parseFloat(String(raw.longitude ?? ""));

  if (!name || Number.isNaN(lat) || Number.isNaN(lon)) return null;

  const city = String(raw.city ?? "").trim();
  return {
    id:        hashId(name, lat, lon),
    name,
    type:      mapType(String(raw.facility_type ?? "gym")),
    city,
    region:    inferRegion(city),
    address:   String(raw.address ?? "").trim(),
    pincode:   String(raw.pincode ?? "").trim() || null,
    phone:     String(raw.phone ?? "").trim(),
    ownerName: String(raw.owner_name ?? "").trim() || null,
    source:    String(raw.source ?? "").trim() || defaultSource,
    latitude:  lat,
    longitude: lon,
  };
}

/**
 * Upsert a batch of facility records into osm_locations (idempotent on name + lat + lon).
 */
export async function upsertBatch(rows: typeof osmLocationsTable.$inferInsert[]): Promise<void> {
  await db
    .insert(osmLocationsTable)
    .values(rows)
    .onConflictDoUpdate({
      target: [osmLocationsTable.name, osmLocationsTable.latitude, osmLocationsTable.longitude],
      set: {
        address:   sql`excluded.address`,
        city:      sql`excluded.city`,
        region:    sql`excluded.region`,
        pincode:   sql`excluded.pincode`,
        phone:     sql`excluded.phone`,
        ownerName: sql`excluded.owner_name`,
        source:    sql`excluded.source`,
        type:      sql`excluded.type`,
        updatedAt: sql`now()`,
      },
    });
}
