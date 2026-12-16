import { Router, type IRouter, type Request } from "express";
import { and, desc, eq, sql } from "drizzle-orm";
import {
  bookingsTable,
  consentRecordsTable,
  creditLedgerTable,
  dataBreachIncidentsTable,
  db,
  facilitiesTable,
  facilityReviewsTable,
  privacyRequestsTable,
  slotsTable,
  supportTicketsTable,
  usersTable,
  walletsTable,
} from "@workspace/db";
import { z } from "zod";
import { requireAdmin, requireAuth } from "../middlewares/session";

const router: IRouter = Router();
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getParam(req: Request, key = "id"): string {
  const v = req.params[key];
  return Array.isArray(v) ? v[0] : v;
}

// ── Privacy & DPDP Dashboard Summary ─────────────────────────────────────────
router.get("/privacy/summary", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const [[userRow], consents, requests] = await Promise.all([
    db
      .select({
        id: usersTable.id,
        fullName: usersTable.fullName,
        phone: usersTable.phone,
        email: usersTable.email,
        marketingOptIn: usersTable.marketingOptIn,
        preferredLanguage: usersTable.preferredLanguage,
        createdAt: usersTable.createdAt,
      })
      .from(usersTable)
      .where(eq(usersTable.id, userId)),
    db
      .select()
      .from(consentRecordsTable)
      .where(eq(consentRecordsTable.userId, userId))
      .orderBy(desc(consentRecordsTable.createdAt))
      .limit(30),
    db
      .select()
      .from(privacyRequestsTable)
      .where(eq(privacyRequestsTable.userId, userId))
      .orderBy(desc(privacyRequestsTable.createdAt))
      .limit(20),
  ]);

  res.json({
    profile: userRow,
    consents,
    requests,
    noticeVersion: "v1.0-draft",
    retentionNotice:
      "Financial ledger, tax/GST invoice, and payout settlement records are preserved under statutory retention even upon account anonymisation requests.",
  });
});

// ── Record / Withdraw Granular Consent ───────────────────────────────────────
const ConsentSchema = z.object({
  purpose: z.enum(["ESSENTIAL_SERVICE", "LOCATION_DISCOVERY", "MARKETING_OPTIONAL", "AGE_ELIGIBILITY_DECLARATION"]),
  consentGranted: z.boolean(),
  noticeVersion: z.string().default("v1.0-draft"),
  source: z.string().default("privacy_dashboard"),
});

router.post("/privacy/consent", requireAuth, async (req, res): Promise<void> => {
  const parsed = ConsentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const userId = req.user!.id;
  const [record] = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(consentRecordsTable)
      .values({
        userId,
        purpose: parsed.data.purpose,
        consentGranted: parsed.data.consentGranted,
        noticeVersion: parsed.data.noticeVersion,
        source: parsed.data.source,
      })
      .returning();

    if (parsed.data.purpose === "MARKETING_OPTIONAL") {
      await tx
        .update(usersTable)
        .set({ marketingOptIn: parsed.data.consentGranted })
        .where(eq(usersTable.id, userId));
    }

    return [row];
  });

  res.status(201).json(record);
});

// ── Data Principal Access / Export Bundle ────────────────────────────────────
router.get("/privacy/export", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const [[profile], [wallet], bookings, ledger, consents, tickets] = await Promise.all([
    db
      .select({
        id: usersTable.id,
        fullName: usersTable.fullName,
        phone: usersTable.phone,
        email: usersTable.email,
        role: usersTable.role,
        referralCode: usersTable.referralCode,
        marketingOptIn: usersTable.marketingOptIn,
        preferredLanguage: usersTable.preferredLanguage,
        createdAt: usersTable.createdAt,
      })
      .from(usersTable)
      .where(eq(usersTable.id, userId)),
    db.select().from(walletsTable).where(eq(walletsTable.userId, userId)),
    db.select().from(bookingsTable).where(eq(bookingsTable.userId, userId)),
    db.select().from(creditLedgerTable).where(eq(creditLedgerTable.userId, userId)),
    db.select().from(consentRecordsTable).where(eq(consentRecordsTable.userId, userId)),
    db
      .select({
        ticketNumber: supportTicketsTable.ticketNumber,
        subject: supportTicketsTable.subject,
        status: supportTicketsTable.status,
        createdAt: supportTicketsTable.createdAt,
      })
      .from(supportTicketsTable)
      .where(eq(supportTicketsTable.requesterId, userId)),
  ]);

  res.json({
    exportedAt: new Date().toISOString(),
    notice: "DPDP Data Principal Access Export (Personal & Service Records)",
    profile,
    wallet: wallet ?? null,
    bookings,
    creditLedger: ledger,
    consents,
    supportTickets: tickets,
  });
});

// ── Submit Data Principal Rights Request / Grievance ─────────────────────────
const PrivacyReqSchema = z.object({
  requestType: z.enum(["DATA_EXPORT", "DATA_CORRECTION", "ACCOUNT_DELETION", "GRIEVANCE"]),
  details: z.string().min(6).max(2000),
});

router.post("/privacy/requests", requireAuth, async (req, res): Promise<void> => {
  const parsed = PrivacyReqSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const reqNum = `PRV-${Date.now().toString(36).toUpperCase()}`;
  const [created] = await db
    .insert(privacyRequestsTable)
    .values({
      requestNumber: reqNum,
      userId: req.user!.id,
      requestType: parsed.data.requestType,
      details: parsed.data.details.trim(),
      status: "SUBMITTED",
    })
    .returning();
  res.status(201).json(created);
});

// ── Admin: List & Resolve Privacy Requests + Breach Incidents ────────────────
router.get("/privacy/admin/overview", requireAdmin, async (_req, res): Promise<void> => {
  const [requests, breaches] = await Promise.all([
    db.select().from(privacyRequestsTable).orderBy(desc(privacyRequestsTable.createdAt)).limit(50),
    db.select().from(dataBreachIncidentsTable).orderBy(desc(dataBreachIncidentsTable.createdAt)).limit(50),
  ]);
  res.json({ requests, breaches });
});

router.patch("/privacy/admin/requests/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = getParam(req);
  if (!UUID_RE.test(id)) {
    res.status(404).json({ error: "Privacy request not found" });
    return;
  }
  const schema = z.object({
    status: z.enum(["IN_REVIEW", "COMPLETED", "REJECTED"]),
    resolutionNote: z.string().min(3).max(1000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [updated] = await db
    .update(privacyRequestsTable)
    .set({
      status: parsed.data.status,
      resolutionNote: parsed.data.resolutionNote.trim(),
      reviewerId: req.user!.id,
      reviewedAt: new Date(),
    })
    .where(eq(privacyRequestsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Privacy request not found" });
    return;
  }
  res.json(updated);
});

const BreachSchema = z.object({
  title: z.string().min(4).max(200),
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  classification: z.string().min(3).max(120),
  affectedRecordsCount: z.number().int().min(0).default(0),
  escalationNote: z.string().max(1500).optional(),
});

router.post("/privacy/admin/breaches", requireAdmin, async (req, res): Promise<void> => {
  const parsed = BreachSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const incNum = `SEC-${Date.now().toString(36).toUpperCase()}`;
  const [created] = await db
    .insert(dataBreachIncidentsTable)
    .values({
      incidentNumber: incNum,
      title: parsed.data.title.trim(),
      severity: parsed.data.severity,
      classification: parsed.data.classification.trim(),
      affectedRecordsCount: parsed.data.affectedRecordsCount,
      escalationNote: parsed.data.escalationNote?.trim() || null,
      reportedById: req.user!.id,
    })
    .returning();
  res.status(201).json(created);
});

router.patch("/privacy/admin/breaches/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = getParam(req);
  if (!UUID_RE.test(id)) {
    res.status(404).json({ error: "Incident not found" });
    return;
  }
  const schema = z.object({
    status: z.enum(["DETECTED", "ASSESSING", "CONTAINED", "NOTIFYING_USERS", "REPORTED_TO_DPB", "CLOSED"]),
    escalationNote: z.string().max(1500).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const now = new Date();
  const [updated] = await db
    .update(dataBreachIncidentsTable)
    .set({
      status: parsed.data.status,
      ...(parsed.data.escalationNote ? { escalationNote: parsed.data.escalationNote } : {}),
      ...(parsed.data.status === "NOTIFYING_USERS" ? { usersNotifiedAt: now } : {}),
      ...(parsed.data.status === "REPORTED_TO_DPB" ? { dpbNotifiedAt: now } : {}),
      updatedAt: now,
    })
    .where(eq(dataBreachIncidentsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Incident not found" });
    return;
  }
  res.json(updated);
});

// ── Verified Booking Reviews (Strictly ATTENDED bookings only) ───────────────
router.get("/facilities/:id/reviews", async (req, res): Promise<void> => {
  const facilityId = getParam(req);
  if (!UUID_RE.test(facilityId)) {
    res.status(404).json({ error: "Facility not found" });
    return;
  }

  const rows = await db
    .select({
      id: facilityReviewsTable.id,
      rating: facilityReviewsTable.rating,
      comment: facilityReviewsTable.comment,
      createdAt: facilityReviewsTable.createdAt,
      reviewerName: usersTable.fullName,
    })
    .from(facilityReviewsTable)
    .innerJoin(usersTable, eq(facilityReviewsTable.userId, usersTable.id))
    .where(and(eq(facilityReviewsTable.facilityId, facilityId), eq(facilityReviewsTable.status, "PUBLISHED")))
    .orderBy(desc(facilityReviewsTable.createdAt));

  let eligibleBookingIds: string[] = [];
  if (req.user) {
    const attended = await db
      .select({ id: bookingsTable.id })
      .from(bookingsTable)
      .innerJoin(slotsTable, eq(bookingsTable.slotId, slotsTable.id))
      .where(
        and(
          eq(bookingsTable.userId, req.user.id),
          eq(slotsTable.facilityId, facilityId),
          eq(bookingsTable.status, "ATTENDED"),
        ),
      );
    const alreadyReviewed = await db
      .select({ bookingId: facilityReviewsTable.bookingId })
      .from(facilityReviewsTable)
      .where(eq(facilityReviewsTable.userId, req.user.id));
    const revSet = new Set(alreadyReviewed.map((r) => r.bookingId));
    eligibleBookingIds = attended.map((b) => b.id).filter((id) => !revSet.has(id));
  }

  res.json({ reviews: rows, eligibleBookingIds });
});

router.post("/facilities/:id/reviews", requireAuth, async (req, res): Promise<void> => {
  const facilityId = getParam(req);
  if (!UUID_RE.test(facilityId)) {
    res.status(404).json({ error: "Facility not found" });
    return;
  }
  const schema = z.object({
    bookingId: z.string().uuid(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().min(4).max(1000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  // Verify user actually attended this booking at this facility (fake review guard!)
  const [booking] = await db
    .select({
      id: bookingsTable.id,
      userId: bookingsTable.userId,
      status: bookingsTable.status,
      facilityId: slotsTable.facilityId,
    })
    .from(bookingsTable)
    .innerJoin(slotsTable, eq(bookingsTable.slotId, slotsTable.id))
    .where(eq(bookingsTable.id, parsed.data.bookingId));

  if (!booking || booking.userId !== req.user!.id || booking.facilityId !== facilityId) {
    res.status(403).json({ error: "Reviews require a verified booking belonging to your account." });
    return;
  }
  if (booking.status !== "ATTENDED") {
    res.status(403).json({ error: "You can submit a review only after attending your session via QR check-in." });
    return;
  }

  const [dup] = await db
    .select({ id: facilityReviewsTable.id })
    .from(facilityReviewsTable)
    .where(eq(facilityReviewsTable.bookingId, booking.id));
  if (dup) {
    res.status(409).json({ error: "You have already reviewed this session." });
    return;
  }

  const [created] = await db.transaction(async (tx) => {
    const [rev] = await tx
      .insert(facilityReviewsTable)
      .values({
        facilityId,
        bookingId: booking.id,
        userId: req.user!.id,
        rating: parsed.data.rating,
        comment: parsed.data.comment.trim(),
      })
      .returning();

    const [avgRow] = await tx
      .select({ avg: sql<number>`round(avg(${facilityReviewsTable.rating})::numeric, 1)::float` })
      .from(facilityReviewsTable)
      .where(and(eq(facilityReviewsTable.facilityId, facilityId), eq(facilityReviewsTable.status, "PUBLISHED")));

    if (avgRow?.avg) {
      await tx.update(facilitiesTable).set({ rating: avgRow.avg }).where(eq(facilitiesTable.id, facilityId));
    }

    return [rev];
  });

  res.status(201).json(created);
});

router.patch("/admin/reviews/:id/moderate", requireAdmin, async (req, res): Promise<void> => {
  const id = getParam(req);
  if (!UUID_RE.test(id)) {
    res.status(404).json({ error: "Review not found" });
    return;
  }
  const schema = z.object({
    status: z.enum(["PUBLISHED", "FLAGGED", "REMOVED"]),
    moderationNote: z.string().max(400).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [updated] = await db
    .update(facilityReviewsTable)
    .set({
      status: parsed.data.status,
      moderationNote: parsed.data.moderationNote ?? null,
      moderatedById: req.user!.id,
    })
    .where(eq(facilityReviewsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Review not found" });
    return;
  }
  res.json(updated);
});

export default router;
