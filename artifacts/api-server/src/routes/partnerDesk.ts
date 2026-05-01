import { Router, type IRouter } from "express";
import { eq, and, inArray, count } from "drizzle-orm";
import crypto from "crypto";
import {
  db,
  slotsTable,
  bookingsTable,
  facilitiesTable,
} from "@workspace/db";
import { requireAuth } from "../middlewares/session";

const router: IRouter = Router();

const TOTP_STEP = 30; // seconds
const SECRET_KEY = process.env.SESSION_SECRET ?? "fitbharat-dev-secret";

function computeCounter(ts: Date = new Date()) {
  return Math.floor(ts.getTime() / 1000 / TOTP_STEP);
}

function totp(bookingId: string, counter: number) {
  // Must match the algorithm in routes/bookings.ts
  const hmac = crypto.createHmac("sha1", SECRET_KEY).update(`${bookingId}:${counter}`).digest("hex");
  return (parseInt(hmac.slice(0, 6), 16) % 1_000_000).toString().padStart(6, "0");
}

// ── Attendance summary for a facility ──────────────────────────────────────
router.get(
  "/admin/facilities/:id/attendance",
  requireAuth,
  async (req, res): Promise<void> => {
    const facilityId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const userId = req.user!.id;

    try {
      const [facility] = await db
        .select({ id: facilitiesTable.id })
        .from(facilitiesTable)
        .where(and(eq(facilitiesTable.id, facilityId), eq(facilitiesTable.ownerId, userId)));

      if (!facility) {
        res.status(404).json({ error: "Facility not found or not yours" });
        return;
      }

      const slots = await db
        .select({
          id: slotsTable.id,
          startTime: slotsTable.startTime,
          endTime: slotsTable.endTime,
          totalCapacity: slotsTable.totalCapacity,
          currentOccupancy: slotsTable.currentOccupancy,
          creditCost: slotsTable.creditCost,
          activityName: slotsTable.activityName,
          isPeakHour: slotsTable.isPeakHour,
        })
        .from(slotsTable)
        .where(eq(slotsTable.facilityId, facilityId))
        .orderBy(slotsTable.startTime);

      if (slots.length === 0) {
        res.json({ slots: [] });
        return;
      }

      const slotIds = slots.map((s) => s.id);

      const bookingCounts = await db
        .select({
          slotId: bookingsTable.slotId,
          status: bookingsTable.status,
          cnt: count(),
        })
        .from(bookingsTable)
        .where(and(inArray(bookingsTable.slotId, slotIds)))
        .groupBy(bookingsTable.slotId, bookingsTable.status);

      const bySlot: Record<string, Record<string, number>> = {};
      for (const row of bookingCounts) {
        bySlot[row.slotId] ??= {};
        bySlot[row.slotId][row.status] = Number(row.cnt);
      }

      const result = slots.map((s) => {
        const counts = bySlot[s.id] ?? {};
        return {
          ...s,
          bookedCount:   counts["BOOKED"]    ?? 0,
          attendedCount: counts["ATTENDED"]  ?? 0,
          cancelledCount:counts["CANCELLED"] ?? 0,
        };
      });

      res.json({ slots: result });
    } catch (err) {
      req.log.error({ err }, "attendance fetch error");
      res.status(500).json({ error: "Failed to load attendance data" });
    }
  },
);

// ── Bulk slot create for a facility (full-week) ────────────────────────────
router.post(
  "/admin/facilities/:id/bulk-slots",
  requireAuth,
  async (req, res): Promise<void> => {
    const facilityId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const userId = req.user!.id;

    try {
      const [facility] = await db
        .select({ id: facilitiesTable.id, baseCreditCost: facilitiesTable.baseCreditCost })
        .from(facilitiesTable)
        .where(and(eq(facilitiesTable.id, facilityId), eq(facilitiesTable.ownerId, userId)));

      if (!facility) {
        res.status(404).json({ error: "Facility not found or not yours" });
        return;
      }

      const { slots } = req.body as {
        slots: Array<{
          startTime: string;
          endTime: string;
          totalCapacity: number;
          creditCost: number;
          activityName?: string;
          isPeakHour?: boolean;
        }>;
      };

      if (!Array.isArray(slots) || slots.length === 0) {
        res.status(400).json({ error: "slots array is required" });
        return;
      }
      if (slots.length > 200) {
        res.status(400).json({ error: "Max 200 slots per bulk upload" });
        return;
      }

      const rows = slots.map((s) => ({
        facilityId,
        startTime: new Date(s.startTime),
        endTime: new Date(s.endTime),
        totalCapacity: Math.max(1, s.totalCapacity),
        creditCost: Math.max(1, s.creditCost),
        activityName: s.activityName ?? null,
        isPeakHour: s.isPeakHour ?? false,
      }));

      const created = await db.insert(slotsTable).values(rows).returning({ id: slotsTable.id });
      res.json({ created: created.length });
    } catch (err) {
      req.log.error({ err }, "bulk-slots insert error");
      res.status(500).json({ error: "Failed to create slots" });
    }
  },
);

// ── QR / code scan validation → mark ATTENDED ─────────────────────────────
router.post(
  "/admin/checkin/scan",
  requireAuth,
  async (req, res): Promise<void> => {
    const { bookingId, code } = req.body as { bookingId?: string; code?: string };

    if (!bookingId || !code) {
      res.status(400).json({ error: "bookingId and code are required" });
      return;
    }

    const userId = req.user!.id;

    try {
    // Load booking + slot + facility
    const [row] = await db
      .select({
        bookingId:    bookingsTable.id,
        status:       bookingsTable.status,
        slotId:       bookingsTable.slotId,
        creditsCharged: bookingsTable.creditsCharged,
        facilityId:   slotsTable.facilityId,
        ownerId:      facilitiesTable.ownerId,
        startTime:    slotsTable.startTime,
      })
      .from(bookingsTable)
      .innerJoin(slotsTable, eq(slotsTable.id, bookingsTable.slotId))
      .innerJoin(facilitiesTable, eq(facilitiesTable.id, slotsTable.facilityId))
      .where(
        and(
          eq(bookingsTable.id, bookingId),
          eq(facilitiesTable.ownerId, userId),
        ),
      );

    if (!row) {
      res.status(404).json({ valid: false, error: "Booking not found or not at your facility" });
      return;
    }
    if (row.status === "ATTENDED") {
      res.status(409).json({ valid: false, error: "Member already checked in" });
      return;
    }
    if (row.status === "CANCELLED") {
      res.status(400).json({ valid: false, error: "Booking is cancelled" });
      return;
    }

    // Validate TOTP — accept current ±1 window (max 90 s grace)
    const now = new Date();
    const counter = computeCounter(now);
    const validCodes = [
      totp(bookingId, counter - 1),
      totp(bookingId, counter),
      totp(bookingId, counter + 1),
    ];
    if (!validCodes.includes(code)) {
      res.status(400).json({ valid: false, error: "Invalid or expired check-in code" });
      return;
    }

    // Mark ATTENDED — credits were already deducted at booking time.
    // Setting status = ATTENDED realizes them in the vendor's earnings dashboard.
    await db
      .update(bookingsTable)
      .set({ status: "ATTENDED" })
      .where(eq(bookingsTable.id, bookingId));

    res.json({
      valid: true,
      bookingId,
      message: "Check-in successful — member marked ATTENDED",
    });
    } catch (err) {
      req.log.error({ err }, "checkin/scan error");
      res.status(500).json({ valid: false, error: "Check-in failed — please retry" });
    }
  },
);

export default router;
