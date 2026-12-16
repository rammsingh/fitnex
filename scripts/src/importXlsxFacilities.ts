import { existsSync } from "fs";
import { resolve } from "path";
import { readSheet } from "read-excel-file/node";
import { osmLocationsTable } from "@workspace/db/schema";
import {
  BATCH_SIZE,
  RawFacilityRow,
  toOsmLocationRow,
  upsertBatch,
} from "./facilityImportHelper";

const DATA_XLSX_PATH = resolve(process.cwd(), "../data/india_gym_dataset_10k.xlsx");
const ASSET_XLSX_PATH = resolve(process.cwd(), "../attached_assets/india_gym_dataset_10k_1777646589319.xlsx");
const XLSX_PATH = existsSync(DATA_XLSX_PATH) ? DATA_XLSX_PATH : ASSET_XLSX_PATH;

async function main() {
  console.log(`Reading XLSX: ${XLSX_PATH}`);
  const sheetRows = await readSheet(XLSX_PATH);
  if (sheetRows.length < 2) {
    console.log("No data rows found in XLSX.");
    process.exit(0);
  }

  const headers = sheetRows[0].map((cell) => String(cell ?? "").trim());
  const batch: typeof osmLocationsTable.$inferInsert[] = [];
  let total = 0;
  let batches = 0;

  for (let i = 1; i < sheetRows.length; i++) {
    const values = sheetRows[i];
    const record: Record<string, string | number> = {};
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (!key) continue;
      const val = values[c];
      if (val !== null && val !== undefined) {
        record[key] = typeof val === "number" ? val : String(val);
      }
    }

    const mapped = toOsmLocationRow(record as RawFacilityRow, "XLSX");
    if (!mapped) continue;

    batch.push(mapped);

    if (batch.length >= BATCH_SIZE) {
      await upsertBatch(batch);
      batches++;
      total += batch.length;
      process.stdout.write(`\r  Inserted ${total} rows (${batches} batches)...`);
      batch.length = 0;
    }
  }

  if (batch.length > 0) {
    await upsertBatch(batch);
    total += batch.length;
    batches++;
  }

  console.log(`\n✓ Done — ${total} XLSX rows upserted across ${batches} batches.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
