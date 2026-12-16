import { Router, type IRouter } from "express";
import { eq, and, gte, ne, count } from "drizzle-orm";
import {
  db,
  facilitiesTable,
  slotsTable,
  bookingsTable,
} from "@workspace/db";
import {
  CreateFacilityBody,
  CreateSlotBody,
  ListMyFacilitiesResponse,
  CreateFacilityResponse,
  ListFacilitySlotsResponse,
  CreateSlotResponse,
  DeleteSlotResponse,
} from "@workspace/api-zod";
import { requireAuth, requireRole } from "../middlewares/session";

const router: IRouter = Router();
const requirePartner = requireRole(["PARTNER", "ADMIN"]);

router.get("/admin/facilities", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const facilities = await db
    .select()
    .from(facilitiesTable)
    .where(eq(facilitiesTable.ownerId, userId));

  const now = new Date();
  const enriched = await Promise.all(
    facilities.map(async (f) => {
      const allSlots = await db.select().from(slotsTable).where(eq(slotsTable.facilityId, f.id));
      const upcoming = allSlots.filter((s) => new Date(s.startTime) > now);

      const [bookingCountRow] = await db
        .select({ value: count() })
        .from(bookingsTable)
        .innerJoin(slotsTable, eq(slotsTable.id, bookingsTable.slotId))
        .where(
          and(eq(slotsTable.facilityId, f.id), ne(bookingsTable.status, "CANCELLED")),
        );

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
        slotsCount: allSlots.length,
        upcomingSlotsCount: upcoming.length,
        bookingsCount: bookingCountRow?.value ?? 0,
      };
    }),
  );

  res.json(ListMyFacilitiesResponse.parse(enriched));
});

router.post("/admin/facilities", requireAuth, requirePartner, async (req, res): Promise<void> => {
  const parsed = CreateFacilityBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const userId = req.user!.id;

  const [facility] = await db
    .insert(facilitiesTable)
    .values({
      ...parsed.data,
      ownerId: userId,
    })
    .returning();

  res.json(
    CreateFacilityResponse.parse({
      id: facility.id,
      name: facility.name,
      type: facility.type,
      address: facility.address,
      city: facility.city,
      latitude: facility.latitude,
      longitude: facility.longitude,
      baseCreditCost: facility.baseCreditCost,
      rating: facility.rating,
      amenities: facility.amenities,
      imageUrl: facility.imageUrl,
      slotsCount: 0,
      upcomingSlotsCount: 0,
      bookingsCount: 0,
    }),
  );
});

async function assertOwnsFacility(facilityId: string, userId: string) {
  const [f] = await db.select().from(facilitiesTable).where(eq(facilitiesTable.id, facilityId));
  if (!f) return { ok: false as const, status: 404, error: "Facility not found" };
  if (f.ownerId !== userId) return { ok: false as const, status: 403, error: "Not your facility" };
  return { ok: true as const, facility: f };
}

router.get("/admin/facilities/:id/slots", requireAuth, async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!id) {
    res.status(400).json({ error: "Missing facility id" });
    return;
  }
  const userId = req.user!.id;
  const check = await assertOwnsFacility(id, userId);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  const slots = await db.select().from(slotsTable).where(eq(slotsTable.facilityId, id));
  res.json(ListFacilitySlotsResponse.parse(slots));
});

router.post("/admin/facilities/:id/slots", requireAuth, requirePartner, async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!id) {
    res.status(400).json({ error: "Missing facility id" });
    return;
  }
  const userId = req.user!.id;
  const check = await assertOwnsFacility(id, userId);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }
  const parsed = CreateSlotBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { startTime, endTime, totalCapacity, creditCost } = parsed.data;
  if (new Date(endTime) <= new Date(startTime)) {
    res.status(400).json({ error: "End time must be after start time" });
    return;
  }

  const [slot] = await db
    .insert(slotsTable)
    .values({
      facilityId: id,
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      totalCapacity,
      creditCost,
      currentOccupancy: 0,
    })
    .returning();

  res.json(CreateSlotResponse.parse(slot));
});

router.delete("/admin/slots/:id", requireAuth, requirePartner, async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!id) {
    res.status(400).json({ error: "Missing slot id" });
    return;
  }
  const userId = req.user!.id;

  const [slot] = await db.select().from(slotsTable).where(eq(slotsTable.id, id));
  if (!slot) {
    res.status(404).json({ error: "Slot not found" });
    return;
  }
  const check = await assertOwnsFacility(slot.facilityId, userId);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  // Block delete if there are active bookings
  const [activeRow] = await db
    .select({ value: count() })
    .from(bookingsTable)
    .where(and(eq(bookingsTable.slotId, id), eq(bookingsTable.status, "BOOKED")));

  if ((activeRow?.value ?? 0) > 0) {
    res.status(400).json({ error: "Cannot delete a slot with active bookings" });
    return;
  }

  await db.delete(slotsTable).where(eq(slotsTable.id, id));
  res.json(DeleteSlotResponse.parse({ ok: true }));
});

export default router;
