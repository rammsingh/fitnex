/**
 * OSM Data Sync & Query Routes
 *
 * GET  /api/osm/facilities            – query by pincode, type, city
 * GET  /api/osm/facilities/nearby     – geo-radius search
 * POST /api/sync-data                 – trigger full OSM ingestion (admin)
 * POST /api/facility/update-owner     – manually set owner_name / phone
 */

import { Router, type IRouter } from "express";
import { eq, sql, and, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { db, osmLocationsTable } from "@workspace/db";
import { requireRole } from "../middlewares/session";
import { triggerOsmSync } from "../services/osmIngestion";

const router: IRouter = Router();

// ─── GET /api/osm/facilities ─────────────────────────────────────────────────
// Query params: pincode, type (GYM|YOGA|CLUB|ALL), city, verified, limit

const FacilitiesQuerySchema = z.object({
  pincode:  z.string().optional(),
  type:     z.enum(["GYM", "YOGA", "CLUB", "ALL"]).default("ALL"),
  city:     z.string().optional(),
  verified: z.coerce.boolean().optional(),
  limit:    z.coerce.number().int().min(1).max(200).default(50),
  offset:   z.coerce.number().int().min(0).default(0),
});

router.get("/osm/facilities", async (req, res): Promise<void> => {
  const parsed = FacilitiesQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { pincode, type, city, verified, limit, offset } = parsed.data;

  const conditions = [];
  if (pincode)             conditions.push(eq(osmLocationsTable.pincode, pincode));
  if (type !== "ALL")      conditions.push(eq(osmLocationsTable.type, type));
  if (city)                conditions.push(sql`LOWER(${osmLocationsTable.city}) = LOWER(${city})`);
  if (verified !== undefined) conditions.push(eq(osmLocationsTable.verified, verified));

  try {
    const rows = await db
      .select({
        id:        osmLocationsTable.id,
        name:      osmLocationsTable.name,
        type:      osmLocationsTable.type,
        city:      osmLocationsTable.city,
        region:    osmLocationsTable.region,
        address:   osmLocationsTable.address,
        pincode:   osmLocationsTable.pincode,
        phone:     osmLocationsTable.phone,
        website:   osmLocationsTable.website,
        ownerName: osmLocationsTable.ownerName,
        source:    osmLocationsTable.source,
        verified:  osmLocationsTable.verified,
        lat:       osmLocationsTable.latitude,
        lng:       osmLocationsTable.longitude,
      })
      .from(osmLocationsTable)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(osmLocationsTable.name)
      .limit(limit)
      .offset(offset);

    const privileged = Boolean(req.user && (req.user.isSuperAdmin || req.user.role === "ADMIN" || req.user.role === "MARKETING"));
    const sanitized = privileged
      ? rows
      : rows.map((r) => ({ ...r, phone: null, ownerName: null }));

    res.json({ total: sanitized.length, offset, results: sanitized });
  } catch (err) {
    req.log.error({ err }, "osm/facilities query error");
    res.status(500).json({ error: "Failed to query facilities" });
  }
});

// ─── GET /api/osm/facilities/nearby ─────────────────────────────────────────
// Query params: lat (required), lng (required), radius (km, default 5), type, limit

const NearbyQuerySchema = z.object({
  lat:    z.coerce.number(),
  lng:    z.coerce.number(),
  radius: z.coerce.number().positive().max(50).default(5),
  type:   z.enum(["GYM", "YOGA", "CLUB", "ALL"]).default("ALL"),
  limit:  z.coerce.number().int().min(1).max(100).default(30),
});

router.get("/osm/facilities/nearby", async (req, res): Promise<void> => {
  const parsed = NearbyQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { lat, lng, radius, type, limit } = parsed.data;

  const distanceExpr = sql<number>`
    6371.0 * 2 * ASIN(
      SQRT(
        POWER(SIN(RADIANS(${osmLocationsTable.latitude} - ${lat}) / 2), 2)
        + COS(RADIANS(${lat}))
          * COS(RADIANS(${osmLocationsTable.latitude}))
          * POWER(SIN(RADIANS(${osmLocationsTable.longitude} - ${lng}) / 2), 2)
      )
    )
  `;

  const typeCondition =
    type === "ALL" ? sql`1=1` : sql`${osmLocationsTable.type} = ${type}`;

  try {
    const results = await db
      .select({
        id:        osmLocationsTable.id,
        name:      osmLocationsTable.name,
        type:      osmLocationsTable.type,
        city:      osmLocationsTable.city,
        region:    osmLocationsTable.region,
        address:   osmLocationsTable.address,
        pincode:   osmLocationsTable.pincode,
        phone:     osmLocationsTable.phone,
        ownerName: osmLocationsTable.ownerName,
        verified:  osmLocationsTable.verified,
        lat:       osmLocationsTable.latitude,
        lng:       osmLocationsTable.longitude,
        distanceKm: distanceExpr,
      })
      .from(osmLocationsTable)
      .where(sql`${distanceExpr} <= ${radius} AND ${typeCondition}`)
      .orderBy(distanceExpr)
      .limit(limit);

    res.json({ total: results.length, radiusKm: radius, results });
  } catch (err) {
    req.log.error({ err }, "osm/facilities/nearby query error");
    res.status(500).json({ error: "Failed to query nearby facilities" });
  }
});

// ─── POST /api/sync-data ─────────────────────────────────────────────────────
// Admin-only: trigger a full OSM ingestion run in the background

router.post("/sync-data", requireRole(["ADMIN"]), async (req, res): Promise<void> => {
  res.json({ ok: true, message: "OSM data sync started in background" });

  // Fire and forget — logs go to server stdout
  triggerOsmSync().catch((err) => {
    req.log.error({ err }, "Background OSM sync failed");
  });
});

// ─── POST /api/facility/update-owner ────────────────────────────────────────
// Update owner_name (and optionally phone) on an osm_locations record.

const UpdateOwnerSchema = z.object({
  id:        z.coerce.number().int(),
  ownerName: z.string().min(1),
  phone:     z.string().optional(),
});

router.post("/facility/update-owner", requireRole(["ADMIN", "MARKETING"]), async (req, res): Promise<void> => {
  const parsed = UpdateOwnerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { id, ownerName, phone } = parsed.data;

  try {
    const updateFields: Partial<typeof osmLocationsTable.$inferInsert> = {
      ownerName,
      updatedAt: new Date(),
    };

    // Only overwrite phone if a new value was explicitly passed
    if (phone !== undefined) updateFields.phone = phone;

    const [updated] = await db
      .update(osmLocationsTable)
      .set(updateFields)
      .where(eq(osmLocationsTable.id, id))
      .returning({ id: osmLocationsTable.id, name: osmLocationsTable.name, ownerName: osmLocationsTable.ownerName, phone: osmLocationsTable.phone });

    if (!updated) {
      res.status(404).json({ error: "Facility not found" });
      return;
    }

    res.json({ ok: true, updated });
  } catch (err) {
    req.log.error({ err }, "facility/update-owner error");
    res.status(500).json({ error: "Failed to update owner" });
  }
});

// ─── POST /api/facility/mark-verified ───────────────────────────────────────
// Admin: toggle verified flag

const VerifySchema = z.object({
  id:       z.coerce.number().int(),
  verified: z.boolean().default(true),
});

router.post("/facility/mark-verified", requireRole(["ADMIN"]), async (req, res): Promise<void> => {
  const parsed = VerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { id, verified } = parsed.data;

  try {
    const [updated] = await db
      .update(osmLocationsTable)
      .set({ verified, updatedAt: new Date() })
      .where(eq(osmLocationsTable.id, id))
      .returning({ id: osmLocationsTable.id, name: osmLocationsTable.name, verified: osmLocationsTable.verified });

    if (!updated) {
      res.status(404).json({ error: "Facility not found" });
      return;
    }

    res.json({ ok: true, updated });
  } catch (err) {
    req.log.error({ err }, "facility/mark-verified error");
    res.status(500).json({ error: "Failed to update verified flag" });
  }
});

// ─── GET /api/osm/cities ─────────────────────────────────────────────────────
// Returns distinct city names with facility count, sorted by count desc

router.get("/osm/cities", async (_req, res): Promise<void> => {
  try {
    const cities = await db
      .select({
        city:  osmLocationsTable.city,
        count: sql<number>`COUNT(*)`,
      })
      .from(osmLocationsTable)
      .where(sql`${osmLocationsTable.city} <> ''`)
      .groupBy(osmLocationsTable.city)
      .orderBy(sql`COUNT(*) DESC`, osmLocationsTable.city);

    res.json(cities);
  } catch (err) {
    res.status(500).json({ error: "Cities query failed" });
  }
});

// ─── GET /api/osm/stats ─────────────────────────────────────────────────────
// Pincode-level breakdown of facilities

router.get("/osm/stats", async (_req, res): Promise<void> => {
  try {
    const byRegion = await db
      .select({
        region:   osmLocationsTable.region,
        type:     osmLocationsTable.type,
        count:    sql<number>`COUNT(*)`,
        withPhone: sql<number>`SUM(CASE WHEN ${osmLocationsTable.phone} <> '' THEN 1 ELSE 0 END)`,
        withPincode: sql<number>`COUNT(${osmLocationsTable.pincode})`,
        verified: sql<number>`SUM(CASE WHEN ${osmLocationsTable.verified} THEN 1 ELSE 0 END)`,
      })
      .from(osmLocationsTable)
      .groupBy(osmLocationsTable.region, osmLocationsTable.type)
      .orderBy(osmLocationsTable.region, osmLocationsTable.type);

    const total = byRegion.reduce((s, r) => s + Number(r.count), 0);
    res.json({ total, breakdown: byRegion });
  } catch (err) {
    res.status(500).json({ error: "Stats query failed" });
  }
});

export default router;
