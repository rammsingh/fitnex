import { Router, type IRouter } from "express";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import { db, facilitiesTable, slotsTable } from "@workspace/db";
import {
  SearchFacilitiesQueryParams,
  SearchFacilitiesResponse,
  GetFacilityResponse,
  GetFeaturedFacilitiesResponse,
  GetFacilityStatsResponse,
} from "@workspace/api-zod";
import { haversineKm } from "../lib/distance";

const router: IRouter = Router();

function facilityToDto(f: typeof facilitiesTable.$inferSelect, distanceKm: number | null = null) {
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
    distanceKm,
  };
}

router.get("/facilities/search", async (req, res): Promise<void> => {
  const parsed = SearchFacilitiesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { lat, lon, radiusKm = 5, type, name } = parsed.data;

  const all = type
    ? await db.select().from(facilitiesTable).where(eq(facilitiesTable.type, type))
    : await db.select().from(facilitiesTable);

  const nameFilter = name ? name.toLowerCase() : null;

  const enriched = all
    .map((f) => ({ f, distanceKm: haversineKm(lat, lon, f.latitude, f.longitude) }))
    .filter((x) => x.distanceKm <= radiusKm)
    .filter((x) => !nameFilter || x.f.name.toLowerCase().includes(nameFilter))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .map(({ f, distanceKm }) => facilityToDto(f, Math.round(distanceKm * 100) / 100));

  res.json(SearchFacilitiesResponse.parse(enriched));
});

router.get("/facilities/featured", async (_req, res): Promise<void> => {
  const all = await db.select().from(facilitiesTable);
  const featured = all
    .slice()
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 6)
    .map((f) => facilityToDto(f));
  res.json(GetFeaturedFacilitiesResponse.parse(featured));
});

router.get("/facilities/stats", async (_req, res): Promise<void> => {
  const all = await db.select().from(facilitiesTable);
  const totalFacilities = all.length;
  const totalGyms = all.filter((f) => f.type === "GYM").length;
  const totalYoga = all.filter((f) => f.type === "YOGA").length;
  const cities = Array.from(new Set(all.map((f) => f.city))).sort();

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const slotsRows = await db
    .select({
      total: sql<number>`coalesce(sum(${slotsTable.totalCapacity} - ${slotsTable.currentOccupancy}), 0)`.mapWith(Number),
    })
    .from(slotsTable)
    .where(and(gte(slotsTable.startTime, startOfDay), lte(slotsTable.startTime, endOfDay)));

  const slotsAvailableToday = Number(slotsRows[0]?.total ?? 0);

  res.json(
    GetFacilityStatsResponse.parse({
      totalFacilities,
      totalGyms,
      totalYoga,
      slotsAvailableToday,
      cities,
    }),
  );
});

router.get("/facilities/:id", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!id) {
    res.status(400).json({ error: "Missing facility id" });
    return;
  }
  const [facility] = await db.select().from(facilitiesTable).where(eq(facilitiesTable.id, id));
  if (!facility) {
    res.status(404).json({ error: "Facility not found" });
    return;
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfWindow = new Date();
  endOfWindow.setDate(endOfWindow.getDate() + 2);
  endOfWindow.setHours(23, 59, 59, 999);

  const slots = await db
    .select()
    .from(slotsTable)
    .where(
      and(
        eq(slotsTable.facilityId, id),
        gte(slotsTable.startTime, startOfDay),
        lte(slotsTable.startTime, endOfWindow),
      ),
    )
    .orderBy(slotsTable.startTime);

  res.json(
    GetFacilityResponse.parse({
      facility: facilityToDto(facility),
      slots,
    }),
  );
});

export default router;
