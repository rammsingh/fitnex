import { Router, type IRouter } from "express";
import { eq, sum, count } from "drizzle-orm";
import { db, creditLedgerTable, bookingsTable, facilitiesTable, usersTable } from "@workspace/db";
import { requireAuth } from "../middlewares/session";

const router: IRouter = Router();

router.get("/admin-panel/platform-stats", requireAuth, async (_req, res): Promise<void> => {
  const [ledger, bookingCount, facilityCount, userCount] = await Promise.all([
    db.select({ type: creditLedgerTable.type, total: sum(creditLedgerTable.amount) })
      .from(creditLedgerTable)
      .groupBy(creditLedgerTable.type),
    db.select({ value: count() }).from(bookingsTable),
    db.select({ value: count() }).from(facilitiesTable),
    db.select({ value: count() }).from(usersTable),
  ]);

  const byType = Object.fromEntries(
    ledger.map((r) => [r.type, Math.abs(Number(r.total ?? 0))]),
  );

  const creditsSold = byType["TOPUP"] ?? 0;
  const creditsRealized = byType["BOOKING"] ?? 0;
  const creditsRefunded = byType["REFUND"] ?? 0;
  const creditsBonus = byType["BONUS"] ?? 0;

  res.json({
    creditsSold,
    creditsRealized,
    creditsRefunded,
    creditsBonus,
    activeUsers: Number(userCount[0]?.value ?? 0),
    totalBookings: Number(bookingCount[0]?.value ?? 0),
    totalFacilities: Number(facilityCount[0]?.value ?? 0),
    conversionRate: creditsSold > 0 ? Math.round((creditsRealized / creditsSold) * 100) / 100 : 0,
    grossGmvInr: creditsSold * 10, // ₹10 = 1 Credit
  });
});

export default router;
