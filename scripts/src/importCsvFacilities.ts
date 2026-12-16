import { createReadStream, existsSync } from "fs";
import { resolve } from "path";
import { parse } from "csv-parse";
import { osmLocationsTable } from "@workspace/db/schema";
import {
  BATCH_SIZE,
  RawFacilityRow,
  toOsmLocationRow,
  upsertBatch,
} from "./facilityImportHelper";

const DATA_CSV_PATH = resolve(process.cwd(), "../data/gym_yoga_club_10k_data.csv");
const ASSET_CSV_PATH = resolve(process.cwd(), "../attached_assets/gym_yoga_club_10k_data_1777646716218.csv");
const CSV_PATH = existsSync(DATA_CSV_PATH) ? DATA_CSV_PATH : ASSET_CSV_PATH;

async function main() {
  console.log(`Reading CSV: ${CSV_PATH}`);

  const rows: typeof osmLocationsTable.$inferInsert[] = [];
  let total = 0;
  let batches = 0;

  const parser = createReadStream(CSV_PATH).pipe(
    parse({ columns: true, skip_empty_lines: true, trim: true })
  );

  for await (const raw of parser) {
    const mapped = toOsmLocationRow(raw as RawFacilityRow, "CSV");
    if (!mapped) continue;

    rows.push(mapped);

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

  console.log(`\n✓ Done — ${total} CSV rows upserted across ${batches} batches.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
