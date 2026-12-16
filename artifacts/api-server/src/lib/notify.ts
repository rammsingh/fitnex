import { eq, inArray } from "drizzle-orm";
import { db, notificationsTable, facilitiesTable, slotsTable, usersTable } from "@workspace/db";

export type NotifType =
  | "BOOKING_NEW"
  | "BOOKING_CANCELLED"
  | "PAYOUT_REQUESTED"
  | "PAYOUT_PAID"
  | "PARTNER_REQUEST"
  | "BOOKING_REMINDER"
  | "PROMO_OFFER"
  | "SUPPORT_CREATED"
  | "SUPPORT_REPLY"
  | "SUPPORT_STATUS"
  | "SUPPORT_ESCALATED";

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

/**
 * Notify all ADMIN and MARKETING users that a new partner has registered.
 * Fire-and-forget — caller should not await.
 */
export async function notifyAdminsAndMarketing(opts: {
  facilityName: string;
  ownerName: string;
  phone: string;
  city?: string;
  type?: string;
}) {
  const admins = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(inArray(usersTable.role, ["ADMIN", "MARKETING"]));

  if (admins.length === 0) return;

  const typeLabel = opts.type ?? "Gym";
  const cityPart  = opts.city ? ` in ${opts.city}` : "";

  await Promise.allSettled(
    admins.map((a) =>
      createNotification({
        userId: a.id,
        type:   "PARTNER_REQUEST",
        title:  `New partner request — ${opts.facilityName}`,
        body:   `${opts.ownerName} (${opts.phone}) submitted a ${typeLabel} registration${cityPart}. Review and onboard.`,
        metadata: { phone: opts.phone, facilityName: opts.facilityName },
      }),
    ),
  );
}

/**
 * Create a BOOKING_REMINDER notification for a user.
 */
export async function createBookingReminder(opts: {
  userId: string;
  bookingId: string;
  facilityName: string;
  startTime: Date;
  creditsCharged: number;
}) {
  const when = opts.startTime.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });

  await createNotification({
    userId: opts.userId,
    type:   "BOOKING_REMINDER",
    title:  `Reminder: ${opts.facilityName} in 1 hour`,
    body:   `Your session at ${opts.facilityName} starts at ${when}. Get ready — don't forget your water bottle!`,
    metadata: { bookingId: opts.bookingId, creditsCharged: opts.creditsCharged },
  });
}

/**
 * Notify all ADMIN users about a newly created or escalated support ticket.
 */
export async function notifyAdminsForSupport(opts: {
  ticketId: string;
  ticketNumber: string;
  subject: string;
  priority: string;
  escalated?: boolean;
}) {
  const admins = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.role, "ADMIN"));

  if (admins.length === 0) return;

  await Promise.allSettled(
    admins.map((a) =>
      createNotification({
        userId: a.id,
        type: opts.escalated ? "SUPPORT_ESCALATED" : "SUPPORT_CREATED",
        title: opts.escalated
          ? `ESCALATED Ticket ${opts.ticketNumber}`
          : `New ${opts.priority} Support Ticket ${opts.ticketNumber}`,
        body: opts.subject,
        metadata: { ticketId: opts.ticketId, ticketNumber: opts.ticketNumber },
      }),
    ),
  );
}
