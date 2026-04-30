import { eq } from "drizzle-orm";
import { db, notificationsTable, facilitiesTable, slotsTable } from "@workspace/db";

type NotifType =
  | "BOOKING_NEW"
  | "BOOKING_CANCELLED"
  | "PAYOUT_REQUESTED"
  | "PAYOUT_PAID";

interface CreateNotifOpts {
  userId: string;
  type: NotifType;
  title: string;
  body: string;
  metadata?: Record<string, string | number>;
}

export async function createNotification(opts: CreateNotifOpts) {
  await db.insert(notificationsTable).values({
    userId: opts.userId,
    type: opts.type,
    title: opts.title,
    body: opts.body,
    metadata: opts.metadata ?? {},
  });
}

/** Notify the owner of the facility that a slot belongs to. No-op if facility has no owner. */
export async function notifyFacilityOwnerForBooking(
  slotId: string,
  type: "BOOKING_NEW" | "BOOKING_CANCELLED",
  extra: { bookerName?: string; creditsCharged: number; startTime: Date },
) {
  const [row] = await db
    .select({ ownerId: facilitiesTable.ownerId, facilityName: facilitiesTable.name })
    .from(slotsTable)
    .innerJoin(facilitiesTable, eq(facilitiesTable.id, slotsTable.facilityId))
    .where(eq(slotsTable.id, slotId));

  if (!row?.ownerId) return;

  const when = extra.startTime.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });

  if (type === "BOOKING_NEW") {
    await createNotification({
      userId: row.ownerId,
      type,
      title: `New booking at ${row.facilityName}`,
      body: `${extra.bookerName ?? "A user"} booked a slot on ${when} (${extra.creditsCharged} credits).`,
      metadata: { slotId, creditsCharged: extra.creditsCharged },
    });
  } else {
    await createNotification({
      userId: row.ownerId,
      type,
      title: `Booking cancelled at ${row.facilityName}`,
      body: `A booking for the ${when} session was cancelled. Credits refunded.`,
      metadata: { slotId },
    });
  }
}
