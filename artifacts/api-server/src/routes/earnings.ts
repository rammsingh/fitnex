import { Router, type IRouter } from "express";
import { eq, and, desc, ne, inArray } from "drizzle-orm";
import {
  db,
  facilitiesTable,
  slotsTable,
  bookingsTable,
  payoutsTable,
} from "@workspace/db";
import {
  GetOwnerEarningsResponse,
  ListPayoutsResponse,
  RequestPayoutBody,
  RequestPayoutResponse,
  MarkPayoutPaidResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/session";
import { createNotification } from "../lib/notify";

const router: IRouter = Router();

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
          ne(bookingsTable.status, "CANCELLED"),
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
      facilityType: f.type as "GYM" | "YOGA",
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

  // Subtract paid + pending payouts to get available
  const payouts = await db.select().from(payoutsTable).where(eq(payoutsTable.ownerId, userId));
  const paidOutCredits = payouts.filter((p) => p.status === "PAID").reduce((s, p) => s + p.amountCredits, 0);
  const pendingPayoutCredits = payouts.filter((p) => p.status === "PENDING").reduce((s, p) => s + p.amountCredits, 0);
  const availableForPayout = Math.max(0, totalCredits - paidOutCredits - pendingPayoutCredits);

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

router.post("/admin/payouts", requireAuth, async (req, res): Promise<void> => {
  const parsed = RequestPayoutBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const userId = req.user!.id;
  const summary = await computeEarnings(userId);
  if (parsed.data.amountCredits > summary.availableForPayout) {
    res.status(400).json({
      error: `Only ${summary.availableForPayout} credits are available for payout`,
    });
    return;
  }

  const [payout] = await db
    .insert(payoutsTable)
    .values({
      ownerId: userId,
      amountCredits: parsed.data.amountCredits,
      status: "PENDING",
    })
    .returning();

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

router.post("/admin/payouts/:id/mark-paid", requireAuth, async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!id) {
    res.status(400).json({ error: "Missing payout id" });
    return;
  }
  const userId = req.user!.id;
  const [payout] = await db
    .select()
    .from(payoutsTable)
    .where(and(eq(payoutsTable.id, id), eq(payoutsTable.ownerId, userId)));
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
    .where(eq(payoutsTable.id, id))
    .returning();

  // Notify the partner that their payout was settled
  createNotification({
    userId,
    type: "PAYOUT_PAID",
    title: "Payout settled",
    body: `₹${updated.amountCredits.toLocaleString("en-IN")} has been credited to your account (ref: ${reference}).`,
    metadata: { payoutId: updated.id, amountCredits: updated.amountCredits, reference },
  }).catch(() => {});

  res.json(MarkPayoutPaidResponse.parse(payoutDto(updated)));
});

export default router;
