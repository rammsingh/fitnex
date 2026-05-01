import { and, eq, gte, lte, ne, sql } from "drizzle-orm";
import { db, bookingsTable, slotsTable, facilitiesTable, notificationsTable } from "@workspace/db";
import { createBookingReminder } from "../lib/notify";
import { logger } from "../lib/logger";

const INTERVAL_MS = 5 * 60 * 1000; // every 5 minutes

async function sendReminders() {
  try {
    const now   = new Date();
    const lo    = new Date(now.getTime() + 55 * 60 * 1000); // 55 min from now
    const hi    = new Date(now.getTime() + 65 * 60 * 1000); // 65 min from now

    // Find active bookings whose slot starts in the 55-65 min window
    const upcoming = await db
      .select({
        bookingId:      bookingsTable.id,
        userId:         bookingsTable.userId,
        creditsCharged: bookingsTable.creditsCharged,
        startTime:      slotsTable.startTime,
        facilityName:   facilitiesTable.name,
      })
      .from(bookingsTable)
      .innerJoin(slotsTable,      eq(slotsTable.id,      bookingsTable.slotId))
      .innerJoin(facilitiesTable, eq(facilitiesTable.id, slotsTable.facilityId))
      .where(
        and(
          ne(bookingsTable.status, "CANCELLED"),
          gte(slotsTable.startTime, lo),
          lte(slotsTable.startTime, hi),
        ),
      );

    if (upcoming.length === 0) return;

    // Find which bookings already have a reminder sent
    const bookingIds = upcoming.map((r) => r.bookingId);
    const existing = await db
      .select({ metadata: notificationsTable.metadata })
      .from(notificationsTable)
      .where(eq(notificationsTable.type, "BOOKING_REMINDER"));

    const alreadyNotified = new Set(
      existing
        .map((r) => (r.metadata as Record<string, string>)?.bookingId)
        .filter(Boolean),
    );

    const toNotify = upcoming.filter((r) => !alreadyNotified.has(r.bookingId));

    await Promise.allSettled(
      toNotify.map((r) =>
        createBookingReminder({
          userId:         r.userId,
          bookingId:      r.bookingId,
          facilityName:   r.facilityName,
          startTime:      r.startTime,
          creditsCharged: r.creditsCharged,
        }),
      ),
    );

    if (toNotify.length > 0) {
      logger.info({ count: toNotify.length }, "Sent booking reminders");
    }
  } catch (err) {
    logger.error({ err }, "bookingReminderCron error");
  }
}

export function startBookingReminderCron() {
  // Run once immediately, then every 5 min
  void sendReminders();
  setInterval(() => { void sendReminders(); }, INTERVAL_MS);
  logger.info("Booking reminder cron started (every 5 min)");
}
