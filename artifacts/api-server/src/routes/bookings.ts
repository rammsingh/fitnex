import { Router, type IRouter } from "express";
import { eq, and, desc, gte, sql } from "drizzle-orm";
import {
  db,
  bookingsTable,
  slotsTable,
  facilitiesTable,
  walletsTable,
  creditLedgerTable,
} from "@workspace/db";
import {
  ReserveBookingBody,
  ReserveBookingResponse,
  ListBookingsQueryParams,
  ListBookingsResponse,
  GetBookingResponse,
  CancelBookingResponse,
  GetCheckinCodeResponse,
  GetBookingSummaryResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/session";
import { notifyFacilityOwnerForBooking } from "../lib/notify";
import crypto from "crypto";

const router: IRouter = Router();

function facilityDto(f: typeof facilitiesTable.$inferSelect) {
  return {
    id: f.id,
    name: f.name,
    type: f.type,
    address: f.address,
    city: f.city,
    latitude: f.latitude,
    longitude: f.longitude,
    baseCreditCost: f.baseCreditCost,
    rating: f.rating,
    amenities: f.amenities,
    imageUrl: f.imageUrl,
    distanceKm: null,
  };
}

router.post("/bookings/reserve", requireAuth, async (req, res): Promise<void> => {
  const parsed = ReserveBookingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const userId = req.user!.id;
  const { slotId } = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      // Lock the slot
      const [slot] = await tx.select().from(slotsTable).where(eq(slotsTable.id, slotId)).for("update");
      if (!slot) throw new Error("Slot not found");
      if (slot.currentOccupancy >= slot.totalCapacity) throw new Error("Slot is full");
      if (new Date(slot.endTime) < new Date()) throw new Error("Slot has already ended");

      // Prevent double-booking the same slot
      const existing = await tx
        .select()
        .from(bookingsTable)
        .where(
          and(
            eq(bookingsTable.userId, userId),
            eq(bookingsTable.slotId, slotId),
            eq(bookingsTable.status, "BOOKED"),
          ),
        );
      if (existing.length > 0) throw new Error("You already booked this slot");

      // Lock + check wallet
      const [wallet] = await tx
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, userId))
        .for("update");
      const totalAvailable = (wallet?.balance ?? 0) + (wallet?.bonusBalance ?? 0);
      if (totalAvailable < slot.creditCost) throw new Error("Insufficient Bharat Credits");

      // Deduct: from bonus first, then balance
      let cost = slot.creditCost;
      let newBonus = wallet?.bonusBalance ?? 0;
      let newBalance = wallet?.balance ?? 0;
      const fromBonus = Math.min(newBonus, cost);
      newBonus -= fromBonus;
      cost -= fromBonus;
      newBalance -= cost;

      if (wallet) {
        await tx
          .update(walletsTable)
          .set({ balance: newBalance, bonusBalance: newBonus })
          .where(eq(walletsTable.userId, userId));
      } else {
        await tx
          .insert(walletsTable)
          .values({ userId, balance: newBalance, bonusBalance: newBonus });
      }

      // Increment occupancy
      await tx
        .update(slotsTable)
        .set({ currentOccupancy: slot.currentOccupancy + 1 })
        .where(eq(slotsTable.id, slotId));

      // Create booking
      const [booking] = await tx
        .insert(bookingsTable)
        .values({ userId, slotId, status: "BOOKED", creditsCharged: slot.creditCost })
        .returning();

      // Ledger
      const totalAfter = newBalance + newBonus;
      await tx.insert(creditLedgerTable).values({
        userId,
        amount: -slot.creditCost,
        type: "BOOKING",
        balanceAfter: totalAfter,
        description: `Booked slot ${new Date(slot.startTime).toISOString()}`,
        refId: booking.id,
        counterparty: "PARTNER_ESCROW",
      });

      return booking;
    });

    // Fire-and-forget: notify the facility owner of the new booking
    notifyFacilityOwnerForBooking(result.slotId, "BOOKING_NEW", {
      bookerName: req.user!.fullName,
      creditsCharged: result.creditsCharged,
      startTime: new Date(result.createdAt),
    }).catch(() => {});

    res.json(
      ReserveBookingResponse.parse({
        id: result.id,
        userId: result.userId,
        slotId: result.slotId,
        status: result.status,
        creditsCharged: result.creditsCharged,
        createdAt: result.createdAt,
      }),
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Booking failed";
    req.log.warn({ err: message }, "Booking reservation failed");
    res.status(400).json({ error: message });
  }
});

async function loadBookingWithFacility(userId: string, bookingId?: string) {
  const conditions = bookingId
    ? and(eq(bookingsTable.userId, userId), eq(bookingsTable.id, bookingId))
    : eq(bookingsTable.userId, userId);

  return db
    .select({
      booking: bookingsTable,
      slot: slotsTable,
      facility: facilitiesTable,
    })
    .from(bookingsTable)
    .innerJoin(slotsTable, eq(slotsTable.id, bookingsTable.slotId))
    .innerJoin(facilitiesTable, eq(facilitiesTable.id, slotsTable.facilityId))
    .where(conditions)
    .orderBy(desc(bookingsTable.createdAt));
}

function bookingWithFacilityDto(row: {
  booking: typeof bookingsTable.$inferSelect;
  slot: typeof slotsTable.$inferSelect;
  facility: typeof facilitiesTable.$inferSelect;
}) {
  return {
    id: row.booking.id,
    userId: row.booking.userId,
    slotId: row.booking.slotId,
    status: row.booking.status,
    creditsCharged: row.booking.creditsCharged,
    createdAt: row.booking.createdAt,
    slot: row.slot,
    facility: facilityDto(row.facility),
  };
}

router.get("/bookings/summary", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  try {
    const rows = await loadBookingWithFacility(userId);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    let upcoming = 0;
    let attended = 0;
    let cancelled = 0;
    let creditsSpentThisMonth = 0;
    let nextBookingRow: typeof rows[number] | undefined;

    for (const row of rows) {
      if (row.booking.status === "BOOKED" && new Date(row.slot.startTime) >= now) {
        upcoming += 1;
        if (!nextBookingRow || new Date(row.slot.startTime) < new Date(nextBookingRow.slot.startTime)) {
          nextBookingRow = row;
        }
      }
      if (row.booking.status === "ATTENDED") attended += 1;
      if (row.booking.status === "CANCELLED") cancelled += 1;

      if (row.booking.status !== "CANCELLED" && new Date(row.booking.createdAt) >= monthStart) {
        creditsSpentThisMonth += row.booking.creditsCharged;
      }
    }

    res.json(
      GetBookingSummaryResponse.parse({
        upcomingCount: upcoming,
        attendedCount: attended,
        cancelledCount: cancelled,
        creditsSpentThisMonth,
        nextBooking: nextBookingRow ? bookingWithFacilityDto(nextBookingRow) : null,
      }),
    );
  } catch (err) {
    req.log.error({ err }, "bookings/summary error");
    res.status(500).json({ error: "Failed to load booking summary" });
  }
});

router.get("/bookings", requireAuth, async (req, res): Promise<void> => {
  const parsed = ListBookingsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const userId = req.user!.id;
  const status = parsed.data.status ?? "ALL";

  try {
    const rows = await loadBookingWithFacility(userId);
    const filtered =
      status === "ALL" ? rows : rows.filter((r) => r.booking.status === status);

    res.json(ListBookingsResponse.parse(filtered.map(bookingWithFacilityDto)));
  } catch (err) {
    req.log.error({ err }, "bookings list error");
    res.status(500).json({ error: "Failed to load bookings" });
  }
});

router.get("/bookings/:id", requireAuth, async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!id) {
    res.status(400).json({ error: "Missing booking id" });
    return;
  }
  const userId = req.user!.id;
  try {
    const rows = await loadBookingWithFacility(userId, id);
    const row = rows[0];
    if (!row) {
      res.status(404).json({ error: "Booking not found" });
      return;
    }
    res.json(GetBookingResponse.parse(bookingWithFacilityDto(row)));
  } catch (err) {
    req.log.error({ err }, "booking detail error");
    res.status(500).json({ error: "Failed to load booking" });
  }
});

router.post("/bookings/:id/cancel", requireAuth, async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!id) {
    res.status(400).json({ error: "Missing booking id" });
    return;
  }
  const userId = req.user!.id;

  try {
    const updated = await db.transaction(async (tx) => {
      const [booking] = await tx
        .select()
        .from(bookingsTable)
        .where(and(eq(bookingsTable.id, id), eq(bookingsTable.userId, userId)))
        .for("update");
      if (!booking) throw new Error("Booking not found");
      if (booking.status !== "BOOKED") throw new Error("Booking cannot be cancelled");

      const [slot] = await tx.select().from(slotsTable).where(eq(slotsTable.id, booking.slotId)).for("update");
      if (!slot) throw new Error("Slot not found");

      // Refund credits to balance
      const [wallet] = await tx
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, userId))
        .for("update");
      const newBalance = (wallet?.balance ?? 0) + booking.creditsCharged;
      if (wallet) {
        await tx
          .update(walletsTable)
          .set({ balance: newBalance })
          .where(eq(walletsTable.userId, userId));
      } else {
        await tx
          .insert(walletsTable)
          .values({ userId, balance: booking.creditsCharged, bonusBalance: 0 });
      }

      // Decrement occupancy (never below 0)
      const newOccupancy = Math.max(0, slot.currentOccupancy - 1);
      await tx
        .update(slotsTable)
        .set({ currentOccupancy: newOccupancy })
        .where(eq(slotsTable.id, slot.id));

      // Update booking status
      await tx
        .update(bookingsTable)
        .set({ status: "CANCELLED" })
        .where(eq(bookingsTable.id, id));

      const totalAfter = newBalance + (wallet?.bonusBalance ?? 0);
      await tx.insert(creditLedgerTable).values({
        userId,
        amount: booking.creditsCharged,
        type: "REFUND",
        balanceAfter: totalAfter,
        description: `Cancelled booking ${id.slice(0, 8)}`,
        refId: id,
        counterparty: "PARTNER_ESCROW",
      });

      return id;
    });

    const rows = await loadBookingWithFacility(userId, updated);
    const row = rows[0];
    if (!row) {
      res.status(404).json({ error: "Booking not found" });
      return;
    }

    // Fire-and-forget: notify facility owner of cancellation
    notifyFacilityOwnerForBooking(row.slot.id, "BOOKING_CANCELLED", {
      creditsCharged: row.booking.creditsCharged,
      startTime: new Date(row.slot.startTime),
    }).catch(() => {});

    res.json(CancelBookingResponse.parse(bookingWithFacilityDto(row)));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Cancel failed";
    req.log.warn({ err: message }, "Cancel failed");
    res.status(400).json({ error: message });
  }
});

router.get("/bookings/:id/checkin", requireAuth, async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!id) {
    res.status(400).json({ error: "Missing booking id" });
    return;
  }
  const userId = req.user!.id;
  try {
    const rows = await loadBookingWithFacility(userId, id);
    const row = rows[0];
    if (!row) {
      res.status(404).json({ error: "Booking not found" });
      return;
    }

    // TOTP-style 30s rotating code derived from SESSION_SECRET
    const period = 30;
    const now = Math.floor(Date.now() / 1000);
    const counter = Math.floor(now / period);
    const secret = process.env.SESSION_SECRET;
    if (!secret) {
      req.log.error("SESSION_SECRET env var is not set — checkin codes are insecure");
    }
    const hmac = crypto.createHmac("sha1", secret ?? "fitbharat-dev-secret-DO-NOT-USE-IN-PROD").update(`${id}:${counter}`).digest("hex");
    const code = (parseInt(hmac.slice(0, 6), 16) % 1000000).toString().padStart(6, "0");
    const rotatesIn = period - (now % period);
    const expiresAt = new Date((now + rotatesIn) * 1000);

    res.json(
      GetCheckinCodeResponse.parse({
        code,
        expiresAt,
        rotatesInSeconds: rotatesIn,
        bookingId: row.booking.id,
        facilityName: row.facility.name,
      }),
    );
  } catch (err) {
    req.log.error({ err }, "booking checkin error");
    res.status(500).json({ error: "Failed to generate check-in code" });
  }
});

export default router;
