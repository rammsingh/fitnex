import { Router, type IRouter } from "express";
import { eq, and, desc, inArray } from "drizzle-orm";
import {
  db,
  facilitiesTable,
  slotsTable,
  bookingsTable,
  payoutsTable,
  usersTable,
} from "@workspace/db";
import {
  GetOwnerEarningsResponse,
  ListPayoutsResponse,
  RequestPayoutBody,
  RequestPayoutResponse,
  MarkPayoutPaidResponse,
} from "@workspace/api-zod";
import { requireAuth, requireAdmin, requireRole } from "../middlewares/session";
import { createNotification } from "../lib/notify";
import { calcAvailableForPayout } from "../utils/settlementEngine";

const router: IRouter = Router();
const requirePartner = requireRole(["PARTNER", "ADMIN"]);

function monthKey(d: Date) {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function computeEarnings(userId: string) {
  const facilities = await db
    .select()
    .from(facilitiesTable)
    .where(eq(facilitiesTable.ownerId, userId));

  const facilityIds = facilities.map((f) => f.id);

  let bookings: Array<{
    facilityId: string;
    creditsCharged: number;
    createdAt: Date;
  }> = [];

  if (facilityIds.length > 0) {
    // Only ATTENDED bookings are realized and eligible for partner payout;
    // BOOKED reservations remain in escrow until check-in and can still be cancelled.
    const rows = await db
      .select({
        facilityId: slotsTable.facilityId,
        creditsCharged: bookingsTable.creditsCharged,
        createdAt: bookingsTable.createdAt,
      })
      .from(bookingsTable)
      .innerJoin(slotsTable, eq(slotsTable.id, bookingsTable.slotId))
      .where(
        and(
          inArray(slotsTable.facilityId, facilityIds),
          eq(bookingsTable.status, "ATTENDED"),
        ),
      );
    bookings = rows;
  }

  const now = new Date();
  const thisMonth = monthKey(now);

  const perFacility = facilities.map((f) => {
    const fb = bookings.filter((b) => b.facilityId === f.id);
    const totalCredits = fb.reduce((s, b) => s + b.creditsCharged, 0);
    const thisMonthCredits = fb
      .filter((b) => monthKey(new Date(b.createdAt)) === thisMonth)
      .reduce((s, b) => s + b.creditsCharged, 0);
    return {
      facilityId: f.id,
      facilityName: f.name,
      facilityType: f.type as "GYM" | "YOGA" | "CLUB",
      totalCredits,
      thisMonthCredits,
      bookingsCount: fb.length,
    };
  });

  // Monthly trend over the past 6 months (oldest -> newest)
  const monthlyMap = new Map<string, { credits: number; bookings: number }>();
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    monthlyMap.set(monthKey(d), { credits: 0, bookings: 0 });
  }
  for (const b of bookings) {
    const k = monthKey(new Date(b.createdAt));
    const cur = monthlyMap.get(k);
    if (cur) {
      cur.credits += b.creditsCharged;
      cur.bookings += 1;
    }
  }
  const monthly = Array.from(monthlyMap.entries()).map(([month, v]) => ({
    month,
    credits: v.credits,
    bookings: v.bookings,
  }));

  const totalCredits = perFacility.reduce((s, f) => s + f.totalCredits, 0);
  const thisMonthCredits = perFacility.reduce((s, f) => s + f.thisMonthCredits, 0);
  const lifetimeBookings = bookings.length;

  // Deduct 25% platform commission + 18% GST on commission, then paid & pending payouts
  const payouts = await db.select().from(payoutsTable).where(eq(payoutsTable.ownerId, userId));
  const paidOutCredits = payouts.filter((p) => p.status === "PAID").reduce((s, p) => s + p.amountCredits, 0);
  const pendingPayoutCredits = payouts.filter((p) => p.status === "PENDING").reduce((s, p) => s + p.amountCredits, 0);
  const availableForPayout = calcAvailableForPayout(totalCredits, paidOutCredits, pendingPayoutCredits);

  return {
    totalCredits,
    thisMonthCredits,
    lifetimeBookings,
    availableForPayout,
    paidOutCredits,
    pendingPayoutCredits,
    perFacility,
    monthly,
  };
}

router.get("/admin/earnings", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const summary = await computeEarnings(userId);
  res.json(GetOwnerEarningsResponse.parse(summary));
});

function payoutDto(p: typeof payoutsTable.$inferSelect) {
  return {
    id: p.id,
    amountCredits: p.amountCredits,
    status: p.status,
    reference: p.reference,
    requestedAt: p.requestedAt,
    paidAt: p.paidAt,
  };
}

router.get("/admin/payouts", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const rows = await db
    .select()
    .from(payoutsTable)
    .where(eq(payoutsTable.ownerId, userId))
    .orderBy(desc(payoutsTable.requestedAt));
  res.json(ListPayoutsResponse.parse(rows.map(payoutDto)));
});

router.post("/admin/payouts", requireAuth, requirePartner, async (req, res): Promise<void> => {
  const parsed = RequestPayoutBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const userId = req.user!.id;

  const outcome = await db.transaction(async (tx) => {
    // Serialize concurrent payout requests per owner
    await tx.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.id, userId)).for("update");

    const facilities = await tx.select({ id: facilitiesTable.id }).from(facilitiesTable).where(eq(facilitiesTable.ownerId, userId));
    const facilityIds = facilities.map((f) => f.id);
    let realizedCredits = 0;
    if (facilityIds.length > 0) {
      const attended = await tx
        .select({ creditsCharged: bookingsTable.creditsCharged })
        .from(bookingsTable)
        .innerJoin(slotsTable, eq(slotsTable.id, bookingsTable.slotId))
        .where(and(inArray(slotsTable.facilityId, facilityIds), eq(bookingsTable.status, "ATTENDED")));
      realizedCredits = attended.reduce((s, r) => s + r.creditsCharged, 0);
    }

    const payouts = await tx.select().from(payoutsTable).where(eq(payoutsTable.ownerId, userId));
    const paidOut = payouts.filter((p) => p.status === "PAID").reduce((s, p) => s + p.amountCredits, 0);
    const pending = payouts.filter((p) => p.status === "PENDING").reduce((s, p) => s + p.amountCredits, 0);
    const availableForPayout = calcAvailableForPayout(realizedCredits, paidOut, pending);

    if (parsed.data.amountCredits > availableForPayout) {
      return { ok: false as const, availableForPayout };
    }

    const [created] = await tx
      .insert(payoutsTable)
      .values({
        ownerId: userId,
        amountCredits: parsed.data.amountCredits,
        status: "PENDING",
      })
      .returning();

    return { ok: true as const, payout: created };
  });

  if (!outcome.ok) {
    res.status(400).json({
      error: `Only ${outcome.availableForPayout} credits are available for payout`,
    });
    return;
  }
  const payout = outcome.payout;

  // Notify the partner that their payout is pending
  createNotification({
    userId,
    type: "PAYOUT_REQUESTED",
    title: "Payout request received",
    body: `Your payout of ₹${parsed.data.amountCredits.toLocaleString("en-IN")} is pending settlement (2–3 business days).`,
    metadata: { payoutId: payout.id, amountCredits: payout.amountCredits },
  }).catch(() => {});

  res.json(RequestPayoutResponse.parse(payoutDto(payout)));
});

router.post("/admin/payouts/:id/mark-paid", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!id) {
    res.status(400).json({ error: "Missing payout id" });
    return;
  }
  const [payout] = await db
    .select()
    .from(payoutsTable)
    .where(eq(payoutsTable.id, id));
  if (!payout) {
    res.status(404).json({ error: "Payout not found" });
    return;
  }
  if (payout.status !== "PENDING") {
    res.status(400).json({ error: "Payout is not pending" });
    return;
  }

  const reference = `UTR${Date.now().toString().slice(-10)}`;
  const [updated] = await db
    .update(payoutsTable)
    .set({ status: "PAID", paidAt: new Date(), reference })
    .where(and(eq(payoutsTable.id, id), eq(payoutsTable.status, "PENDING")))
    .returning();
  if (!updated) {
    res.status(409).json({ error: "Payout already settled or not pending" });
    return;
  }

  // Notify the partner that their payout was settled
  createNotification({
    userId: payout.ownerId,
    type: "PAYOUT_PAID",
    title: "Payout settled",
    body: `₹${updated.amountCredits.toLocaleString("en-IN")} has been credited to your account (ref: ${reference}).`,
    metadata: { payoutId: updated.id, amountCredits: updated.amountCredits, reference },
  }).catch(() => {});

  res.json(MarkPayoutPaidResponse.parse(payoutDto(updated)));
});

export default router;
