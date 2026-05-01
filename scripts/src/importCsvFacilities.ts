import { createReadStream } from "fs";
import { resolve } from "path";
import { parse } from "csv-parse";
import { db } from "@workspace/db";
import { osmLocationsTable } from "@workspace/db/schema";
import { sql } from "drizzle-orm";

const CSV_PATH = resolve(process.cwd(), "../attached_assets/gym_yoga_club_10k_data_1777646716218.csv");
const BATCH_SIZE = 200;

function inferRegion(city: string): string {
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

function mapType(raw: string): string {
  switch (raw.toLowerCase().trim()) {
    case "gym":  return "GYM";
    case "yoga": return "YOGA";
    case "club": return "CLUB";
    default:     return raw.toUpperCase();
  }
}

function hashId(name: string, lat: number, lon: number): number {
  const str = `${name}|${lat.toFixed(7)}|${lon.toFixed(7)}`;
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(h, 33) ^ str.charCodeAt(i)) | 0;
  }
  return Math.abs(h) + 5_000_000_000;
}

interface CsvRow {
  name: string;
  address: string;
  city: string;
  pincode: string;
  phone: string;
  owner_name: string;
  latitude: string;
  longitude: string;
  facility_type: string;
  source: string;
}

async function upsertBatch(rows: typeof osmLocationsTable.$inferInsert[]) {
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

async function main() {
  console.log(`Reading CSV: ${CSV_PATH}`);

  const rows: typeof osmLocationsTable.$inferInsert[] = [];
  let total = 0;
  let batches = 0;

  const parser = createReadStream(CSV_PATH).pipe(
    parse({ columns: true, skip_empty_lines: true, trim: true })
  );

  for await (const raw of parser) {
    const row = raw as CsvRow;
    const lat = parseFloat(row.latitude);
    const lon = parseFloat(row.longitude);

    if (isNaN(lat) || isNaN(lon)) continue;

    rows.push({
      id:        hashId(row.name, lat, lon),
      name:      row.name,
      type:      mapType(row.facility_type),
      city:      row.city,
      region:    inferRegion(row.city),
      address:   row.address,
      pincode:   row.pincode || null,
      phone:     row.phone,
      ownerName: row.owner_name || null,
      source:    row.source || "CSV",
      latitude:  lat,
      longitude: lon,
    });

    if (rows.length >= BATCH_SIZE) {
      await upsertBatch(rows);
      batches++;
      total += rows.length;
      process.stdout.write(`\r  Inserted ${total} rows (${batches} batches)...`);
      rows.length = 0;
    }
  }

  if (rows.length > 0) {
    await upsertBatch(rows);
    total += rows.length;
    batches++;
  }

  console.log(`\n✓ Done — ${total} rows upserted across ${batches} batches.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
