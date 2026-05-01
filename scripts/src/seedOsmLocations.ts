import { db, osmLocationsTable } from "@workspace/db";

const OVERPASS = "https://overpass-api.de/api/interpreter";

interface OsmElement {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const REGIONS: Record<string, string> = {
  Delhi_NCR:    "28.40,76.80,28.88,77.55",
  Mumbai_NCR:   "18.89,72.75,19.30,73.15",
  Bengaluru:    "12.83,77.40,13.15,77.85",
};

function buildQuery(bounds: string): string {
  return `
[out:json][timeout:60];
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

function classify(tags: Record<string, string>): "GYM" | "YOGA" | "CLUB" {
  const sport   = tags.sport   ?? "";
  const leisure = tags.leisure ?? "";
  if (sport === "yoga" || leisure === "yoga_studio") return "YOGA";
  if (leisure === "sports_centre" || leisure === "health_club") return "CLUB";
  return "GYM";
}

async function fetchRegion(region: string, bounds: string): Promise<number> {
  console.log(`\n[${region}] Fetching from Overpass…`);
  const query = buildQuery(bounds);

  const params = new URLSearchParams({ data: query });
  const resp = await fetch(`${OVERPASS}?${params.toString()}`, {
    method:  "GET",
    headers: {
      "Accept":     "application/json",
      "User-Agent": "FitBharat/1.0 (fitbharat@rks.gym)",
    },
  });

  if (!resp.ok) {
    console.error(`[${region}] Overpass error: ${resp.status}`);
    return 0;
  }

  const json = (await resp.json()) as { elements: OsmElement[] };
  const elements = json.elements ?? [];
  console.log(`[${region}] Raw elements: ${elements.length}`);

  const rows: (typeof osmLocationsTable.$inferInsert)[] = [];
  const seenIds = new Set<number>();

  for (const el of elements) {
    const tags = el.tags ?? {};
    const name = tags.name ?? tags["name:en"] ?? "";
    if (!name.trim()) continue;

    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (!lat || !lon) continue;

    if (seenIds.has(el.id)) continue;
    seenIds.add(el.id);

    const addrParts = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
    const city = tags["addr:city"] ?? tags["addr:town"] ?? tags["addr:state"] ?? "";
    const address = addrParts || tags["addr:full"] || city || "India";

    rows.push({
      id:        el.id,
      name:      name.trim(),
      type:      classify(tags),
      city,
      region,
      address,
      phone:     tags.phone ?? tags["contact:phone"] ?? "",
      website:   tags.website ?? tags["contact:website"] ?? tags.url ?? "",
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

  // Upsert in batches of 200
  const BATCH = 200;
  let upserted = 0;
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    await db
      .insert(osmLocationsTable)
      .values(batch)
      .onConflictDoUpdate({
        target: osmLocationsTable.id,
        set: {
          name:      osmLocationsTable.name,
          type:      osmLocationsTable.type,
          city:      osmLocationsTable.city,
          region:    osmLocationsTable.region,
          address:   osmLocationsTable.address,
          phone:     osmLocationsTable.phone,
          website:   osmLocationsTable.website,
          latitude:  osmLocationsTable.latitude,
          longitude: osmLocationsTable.longitude,
          updatedAt: new Date(),
        },
      });
    upserted += batch.length;
  }

  console.log(`[${region}] Upserted ${upserted} locations.`);
  return upserted;
}

async function main() {
  console.log("=== FitBharat OSM Location Seeder ===");
  console.log("Regions:", Object.keys(REGIONS).join(", "));

  let total = 0;
  for (const [region, bounds] of Object.entries(REGIONS)) {
    const count = await fetchRegion(region, bounds);
    total += count;
    // Polite delay between requests
    await new Promise((r) => setTimeout(r, 2000));
  }

  console.log(`\n✓ Done. Total upserted: ${total}`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Seeder failed:", err);
  process.exit(1);
});
