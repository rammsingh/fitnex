import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { notifyAdminsAndMarketing } from "../lib/notify";
import { db, leadsTable } from "@workspace/db";
import { requireRole } from "../middlewares/session";
import { sendInviteEmail, sendSalesAlert } from "../lib/email";
import { z } from "zod";

const router: IRouter = Router();

const isAdminOrMarketing = requireRole(["ADMIN", "MARKETING"]);

// ── List / filter leads ──────────────────────────────────────────────────────
router.get("/leads", isAdminOrMarketing, async (req, res): Promise<void> => {
  const { pincode, type, status } = req.query as Record<string, string | undefined>;

  let rows = await db.select().from(leadsTable).orderBy(leadsTable.createdAt);

  if (pincode) rows = rows.filter((r) => r.pincode === pincode);
  if (type)    rows = rows.filter((r) => r.type === type);
  if (status)  rows = rows.filter((r) => r.status === status);

  res.json(rows);
});

// ── Create a lead ────────────────────────────────────────────────────────────
const CreateLeadSchema = z.object({
  name:         z.string().min(1),
  type:         z.enum(["GYM", "YOGA", "CLUB"]),
  address:      z.string().min(1),
  city:         z.string().min(1),
  pincode:      z.string().min(1),
  contactName:  z.string().optional(),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().optional(),
});

router.post("/leads", isAdminOrMarketing, async (req, res): Promise<void> => {
  const parsed = CreateLeadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [lead] = await db
    .insert(leadsTable)
    .values({
      ...parsed.data,
      createdBy: req.user?.id,
    })
    .returning();

  res.status(201).json(lead);
});

// ── Send marketing invite email to a lead ────────────────────────────────────
router.post("/leads/:id/invite", isAdminOrMarketing, async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!id) {
    res.status(400).json({ error: "Missing lead id" });
    return;
  }

  const [lead] = await db.select().from(leadsTable).where(eq(leadsTable.id, id));
  if (!lead) {
    res.status(404).json({ error: "Lead not found" });
    return;
  }

  if (!lead.contactEmail) {
    res.status(400).json({ error: "Lead has no contact email — add an email address before sending an invite" });
    return;
  }

  await sendInviteEmail({
    id:           lead.id,
    name:         lead.name,
    type:         lead.type,
    address:      lead.address,
    city:         lead.city,
    pincode:      lead.pincode,
    contactName:  lead.contactName,
    contactEmail: lead.contactEmail,
    contactPhone: lead.contactPhone,
  });

  const [updated] = await db
    .update(leadsTable)
    .set({ status: "INVITED", invitedAt: new Date() })
    .where(eq(leadsTable.id, id))
    .returning();

  res.json(updated);
});

// ── Public partner self-registration (no auth) ───────────────────────────────
const PartnerRegisterSchema = z.object({
  facilityName: z.string().min(1),
  ownerName:    z.string().min(1),
  email:        z.string().email(),
  phone:        z.string().min(1),
  type:         z.enum(["GYM", "YOGA", "CLUB"]),
  address:      z.string().min(1),
  city:         z.string().min(1),
  pincode:      z.string().min(1),
  refLeadId:    z.string().uuid().optional(),
});

router.post("/partner-register", async (req, res): Promise<void> => {
  const parsed = PartnerRegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { facilityName, ownerName, email, phone, type, address, city, pincode, refLeadId } = parsed.data;

  await sendSalesAlert({ facilityName, ownerName, email, phone, type, address, city, pincode, refLeadId });

  // Fire-and-forget: notify all Admin/Marketing users of new partner request
  notifyAdminsAndMarketing({ facilityName, ownerName, phone, city, type }).catch(() => {});

  if (refLeadId) {
    const refId = Array.isArray(refLeadId) ? refLeadId[0] : refLeadId;
    await db
      .update(leadsTable)
      .set({ status: "REGISTERED", registeredAt: new Date() })
      .where(eq(leadsTable.id, refId));
  }

  res.json({ ok: true });
});

export default router;
