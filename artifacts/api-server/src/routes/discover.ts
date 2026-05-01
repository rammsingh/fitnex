import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { db, osmLocationsTable } from "@workspace/db";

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

  res.json({
    total:  results.length,
    source: "local_db",
    results,
  });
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
