import "@workspace/db";
import app from "./app";
import { logger } from "./lib/logger";
import { startDataSyncCron } from "./services/dataSyncCron";
import { startBookingReminderCron } from "./services/bookingReminderCron";

if (process.env["NODE_ENV"] === "production" && (!process.env["SESSION_SECRET"] || process.env["SESSION_SECRET"].length < 32)) {
  throw new Error("SESSION_SECRET (>= 32 chars) is required in production.");
}

const rawPort = process.env["PORT"] ?? "8081";

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  startDataSyncCron();
  startBookingReminderCron();
});
