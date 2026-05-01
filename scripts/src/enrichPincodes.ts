/**
 * enrichPincodes.ts
 *
 * Fills in pincode + city for osm_locations records that are missing them.
 * Uses Nominatim (1 req/s rate limit) — this is slow by design.
 *
 * Run:  pnpm --filter @workspace/scripts run enrich:pincodes
 *
 * It is safe to interrupt and re-run — skips records that already have a pincode.
 */

import { db, osmLocationsTable } from "@workspace/db";
import { sql, isNull, or, eq } from "drizzle-orm";

const NOMINATIM  = "https://nominatim.openstreetmap.org/reverse";
const USER_AGENT = "FitBharat/2.0 (fitbharat@rks.gym)";
const BATCH_SIZE = 50;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function reverseGeocode(lat: number, lon: number) {
  try {
    const url = `${NOMINATIM}?lat=${lat}&lon=${lon}&format=json&zoom=18&addressdetails=1`;
    const resp = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
    if (!resp.ok) return null;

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
    return null;
  }
}

async function main() {
  console.log("=== FitBharat Pincode Enricher ===");

  // Count records still needing enrichment
  const [{ count }] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(osmLocationsTable)
    .where(isNull(osmLocationsTable.pincode));

  console.log(`Records missing pincode: ${count}`);
  if (Number(count) === 0) {
    console.log("✓ All records already have pincodes.");
    process.exit(0);
  }

  let processed = 0;
  let enriched  = 0;
  let offset    = 0;

  while (true) {
    const rows = await db
      .select({
        id:        osmLocationsTable.id,
        name:      osmLocationsTable.name,
        city:      osmLocationsTable.city,
        address:   osmLocationsTable.address,
        latitude:  osmLocationsTable.latitude,
        longitude: osmLocationsTable.longitude,
      })
      .from(osmLocationsTable)
      .where(isNull(osmLocationsTable.pincode))
      .limit(BATCH_SIZE)
      .offset(offset);

    if (rows.length === 0) break;

    for (const row of rows) {
      processed++;

      // Nominatim rate limit: 1 req/s
      await sleep(1100);

      const geo = await reverseGeocode(row.latitude, row.longitude);
      if (!geo) {
        console.log(`  [${processed}] ${row.name} — geocode failed, skipping`);
        continue;
      }

      await db
        .update(osmLocationsTable)
        .set({
          pincode:  geo.pincode,
          city:     geo.city || row.city || "",
          address:  row.address === "India" || row.address === "" ? geo.address : row.address,
          updatedAt: new Date(),
        })
        .where(eq(osmLocationsTable.id, row.id));

      enriched++;
      if (processed % 10 === 0) {
        console.log(`  [${processed}] ${row.name} → pincode: ${geo.pincode ?? "N/A"}, city: ${geo.city}`);
      }
    }

    offset += BATCH_SIZE;
  }

  console.log(`\n✓ Done. Processed: ${processed}, enriched with pincode: ${enriched}`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Enrichment failed:", err);
  process.exit(1);
});
