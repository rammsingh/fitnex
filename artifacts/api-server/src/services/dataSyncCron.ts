/**
 * dataSyncCron.ts
 *
 * Schedules a weekly sync of OSM gym / yoga / club data.
 * Runs every Sunday at 02:00 IST (20:30 UTC Saturday).
 */

import cron from "node-cron";
import { logger } from "../lib/logger";
import { triggerOsmSync } from "./osmIngestion";

// "30 20 * * 0" = 20:30 UTC every Sunday  (02:00 IST Monday)
const WEEKLY_SCHEDULE = "30 20 * * 0";

export function startDataSyncCron(): void {
  if (!cron.validate(WEEKLY_SCHEDULE)) {
    logger.error("dataSyncCron: invalid cron expression, skipping");
    return;
  }

  cron.schedule(WEEKLY_SCHEDULE, async () => {
    logger.info("dataSyncCron: weekly OSM sync triggered");
    try {
      const { total } = await triggerOsmSync();
      logger.info({ total }, "dataSyncCron: weekly sync complete");
    } catch (err) {
      logger.error({ err }, "dataSyncCron: weekly sync error");
    }
  });

  logger.info({ schedule: WEEKLY_SCHEDULE }, "dataSyncCron: registered weekly OSM sync");
}
