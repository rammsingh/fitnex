import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { db, osmLocationsTable } from "@workspace/db";
import { requireRole } from "../middlewares/session";
import { sendPromoEmail } from "../lib/email";

const router: IRouter = Router();

/**
 * GET /api/discover/near
 * Query params:
 *   lat      – center latitude  (required)
 *   lon      – center longitude (required)
 *   radius   – search radius in km (default: 5)
 *   type     – ALL | GYM | YOGA | CLUB (default: ALL)
 *   limit    – max results (default: 50)
 *
 * Returns locations from our pre-seeded osm_locations table
 * sorted by distance using the Haversine formula in PostgreSQL.
 */
router.get("/discover/near", async (req, res): Promise<void> => {
  const lat    = parseFloat(req.query.lat    as string);
  const lon    = parseFloat(req.query.lon    as string);
  const radius = parseFloat(req.query.radius as string) || 5;
  const type   = (req.query.type as string ?? "ALL").toUpperCase();
  const limit  = Math.min(parseInt(req.query.limit as string, 10) || 50, 100);

  if (isNaN(lat) || isNaN(lon)) {
    res.status(400).json({ error: "lat and lon are required numeric parameters" });
    return;
  }

  try {
    // Haversine formula using PostgreSQL trig functions
    // distance_km = 2 * R * asin( sqrt( sin²(Δφ/2) + cos(φ1)·cos(φ2)·sin²(Δλ/2) ) )
    // R = 6371 km
    const distanceExpr = sql<number>`
      6371.0 * 2 * ASIN(
        SQRT(
          POWER(SIN(RADIANS(${osmLocationsTable.latitude} - ${lat}) / 2), 2)
          + COS(RADIANS(${lat}))
            * COS(RADIANS(${osmLocationsTable.latitude}))
            * POWER(SIN(RADIANS(${osmLocationsTable.longitude} - ${lon}) / 2), 2)
        )
      )
    `;

    const typeCondition = type === "ALL"
      ? sql`1=1`
      : sql`${osmLocationsTable.type} = ${type}`;

    const results = await db
      .select({
        id:          osmLocationsTable.id,
        name:        osmLocationsTable.name,
        type:        osmLocationsTable.type,
        city:        osmLocationsTable.city,
        region:      osmLocationsTable.region,
        address:     osmLocationsTable.address,
        phone:       osmLocationsTable.phone,
        website:     osmLocationsTable.website,
        latitude:    osmLocationsTable.latitude,
        longitude:   osmLocationsTable.longitude,
        distanceKm:  distanceExpr,
      })
      .from(osmLocationsTable)
      .where(sql`${distanceExpr} <= ${radius} AND ${typeCondition}`)
      .orderBy(distanceExpr)
      .limit(limit);

    const isPrivileged = Boolean(
      req.user?.isSuperAdmin || req.user?.role === "ADMIN" || req.user?.role === "MARKETING",
    );
    const sanitized = results.map((r) => ({
      ...r,
      phone: isPrivileged ? r.phone : null,
    }));

    res.json({
      total:  sanitized.length,
      source: "local_db",
      results: sanitized,
    });
  } catch (err) {
    req.log.error({ err }, "discover/near db error");
    res.status(500).json({ error: "Failed to query nearby locations" });
  }
});

/**
 * POST /api/discover/promo-email
 * Send a single promotional email to a gym owner.
 * Body: { to, facilityName, facilityAddress?, ownerName?, city? }
 */
router.post("/discover/promo-email", requireRole(["ADMIN", "MARKETING"]), async (req, res): Promise<void> => {
  const { to, facilityName, facilityAddress, ownerName, city, subject, body } = req.body ?? {};

  if (!to || !facilityName) {
    res.status(400).json({ error: "to and facilityName are required" });
    return;
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(String(to))) {
    res.status(400).json({ error: "Invalid email address" });
    return;
  }

  try {
    await sendPromoEmail({
      to, facilityName, facilityAddress, ownerName, city,
      customSubject: subject ?? undefined,
      customBody: body ?? undefined,
    });
    res.json({ ok: true, sent: 1, to });
  } catch (err) {
    req.log.error({ err }, "promo-email send error");
    res.status(500).json({ error: "Failed to send email" });
  }
});

/**
 * POST /api/discover/promo-bulk-email
 * Send promotional emails to multiple gym owners in one request.
 * Body: { items: Array<{ to, facilityName, facilityAddress?, ownerName?, city? }> }
 */
router.post("/discover/promo-bulk-email", requireRole(["ADMIN", "MARKETING"]), async (req, res): Promise<void> => {
  const items: Array<{ to: string; facilityName: string; facilityAddress?: string; ownerName?: string; city?: string; body?: string }> =
    req.body?.items ?? [];
  const sharedSubject: string | undefined = req.body?.subject ?? undefined;
  const sharedBody: string | undefined = req.body?.body ?? undefined;

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: "items array is required and must not be empty" });
    return;
  }
  if (items.length > 50) {
    res.status(400).json({ error: "Maximum 50 emails per bulk send" });
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const results: { to: string; facilityName: string; ok: boolean; error?: string }[] = [];

  for (const item of items) {
    if (!item.to || !item.facilityName) {
      results.push({ to: item.to ?? "", facilityName: item.facilityName ?? "", ok: false, error: "Missing to or facilityName" });
      continue;
    }
    if (!emailRegex.test(item.to)) {
      results.push({ to: item.to, facilityName: item.facilityName, ok: false, error: "Invalid email" });
      continue;
    }
    try {
      await sendPromoEmail({
        to:              item.to,
        facilityName:    item.facilityName,
        facilityAddress: item.facilityAddress,
        ownerName:       item.ownerName,
        city:            item.city,
        customSubject:   sharedSubject,
        customBody:      item.body ?? sharedBody,
      });
      results.push({ to: item.to, facilityName: item.facilityName, ok: true });
    } catch {
      results.push({ to: item.to, facilityName: item.facilityName, ok: false, error: "Send failed" });
    }
    // Small delay between sends
    await new Promise((r) => setTimeout(r, 100));
  }

  const sent = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok).length;
  const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
  res.json({ sent, failed, smtpConfigured, results });
});

/**
 * GET /api/discover/stats
 * Returns count of seeded locations per region.
 */
router.get("/discover/stats", async (_req, res): Promise<void> => {
  const stats = await db
    .select({
      region: osmLocationsTable.region,
      type:   osmLocationsTable.type,
      count:  sql<number>`COUNT(*)`,
    })
    .from(osmLocationsTable)
    .groupBy(osmLocationsTable.region, osmLocationsTable.type)
    .orderBy(osmLocationsTable.region, osmLocationsTable.type);

  const totalCount = stats.reduce((sum, r) => sum + Number(r.count), 0);

  res.json({ total: totalCount, breakdown: stats });
});

export default router;
