import { Router, type IRouter, type Request } from "express";
import { and, desc, eq, gte, ilike, inArray, sql } from "drizzle-orm";
import {
  aiUsageLogsTable,
  bookingsTable,
  campaignApprovalsTable,
  customerSegmentsTable,
  db,
  facilitiesTable,
  leadsTable,
  marketingCampaignsTable,
  marketingConfigTable,
  marketingEventsTable,
  marketingRecommendationsTable,
  notificationsTable,
  promoCodesTable,
  referralsTable,
  slotsTable,
  usersTable,
} from "@workspace/db";
import { z } from "zod";
import { requireAdmin, requireAuth, requireRole } from "../middlewares/session";
import {
  checkAiBudgetAndStop,
  getOrCreateMarketingConfig,
  recordAiUsage,
  runContentGenerationAgent,
} from "../services/aiEngine";

const router: IRouter = Router();
const isAdminOrMarketing = requireRole(["ADMIN", "MARKETING"]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getParam(req: Request, key = "id"): string {
  const v = req.params[key];
  return Array.isArray(v) ? v[0] : v;
}

const DEFAULT_PROMO_CODES = [
  { code: "FITBHARAT50", discountType: "FLAT", discountValue: 50, maxUses: 500, usedCount: 134, status: "ACTIVE" },
  { code: "WELCOME20", discountType: "PERCENT", discountValue: 20, maxUses: 1000, usedCount: 312, status: "ACTIVE" },
  { code: "YOGA10", discountType: "FLAT", discountValue: 10, maxUses: 200, usedCount: 200, status: "EXPIRED" },
];

const DEFAULT_SEGMENTS = [
  { name: "New Registrations (7d)", description: "Opted-in members registered in the last 7 days", ruleType: "NEW_REGISTRATIONS" },
  { name: "Registered, Never Booked", description: "Opted-in members with 0 completed bookings", ruleType: "REGISTERED_NO_BOOKING" },
  { name: "First-Time Bookers", description: "Members with exactly 1 booking", ruleType: "FIRST_TIME_BOOKERS" },
  { name: "Repeat Loyal Customers", description: "Members with 2+ bookings", ruleType: "REPEAT_CUSTOMERS" },
  { name: "Inactive >= 20 Days (Win-Back)", description: "Previous bookers with no bookings in 20+ days", ruleType: "INACTIVE_20_DAYS" },
  { name: "Referral-Active Champions", description: "Members who successfully referred >= 1 friend", ruleType: "REFERRAL_ACTIVE" },
  { name: "Yoga Enthusiasts", description: "Members who previously booked Yoga sessions", ruleType: "YOGA_INTERESTED" },
  { name: "Gym Regulars", description: "Members who previously booked Gym sessions", ruleType: "GYM_INTERESTED" },
];

async function evaluateSegmentUsers(ruleType: string, ruleConfig: Record<string, unknown> = {}) {
  // Always enforce explicit marketing_opt_in = true (consent-first)
  const optedInUsers = await db
    .select({
      id: usersTable.id,
      fullName: usersTable.fullName,
      role: usersTable.role,
      createdAt: usersTable.createdAt,
      preferredLanguage: usersTable.preferredLanguage,
    })
    .from(usersTable)
    .where(and(eq(usersTable.marketingOptIn, true), eq(usersTable.role, "USER")));

  const bookings = await db
    .select({
      userId: bookingsTable.userId,
      createdAt: bookingsTable.createdAt,
      facilityType: facilitiesTable.type,
    })
    .from(bookingsTable)
    .innerJoin(slotsTable, eq(bookingsTable.slotId, slotsTable.id))
    .innerJoin(facilitiesTable, eq(slotsTable.facilityId, facilitiesTable.id));

  const refs = await db.select({ referrerId: referralsTable.referrerId }).from(referralsTable);
  const now = Date.now();

  const bookingsByUser = new Map<string, typeof bookings>();
  for (const b of bookings) {
    const arr = bookingsByUser.get(b.userId) ?? [];
    arr.push(b);
    bookingsByUser.set(b.userId, arr);
  }
  const refSet = new Set(refs.map((r) => r.referrerId));

  return optedInUsers.filter((u) => {
    const ub = bookingsByUser.get(u.id) ?? [];
    const lastBookAt = ub.reduce((max, b) => Math.max(max, b.createdAt.getTime()), 0);
    switch (ruleType) {
      case "NEW_REGISTRATIONS":
        return now - u.createdAt.getTime() <= 7 * 86400 * 1000;
      case "REGISTERED_NO_BOOKING":
        return ub.length === 0;
      case "FIRST_TIME_BOOKERS":
        return ub.length === 1;
      case "REPEAT_CUSTOMERS":
        return ub.length >= 2;
      case "INACTIVE_20_DAYS":
        return ub.length > 0 && now - lastBookAt >= 20 * 86400 * 1000;
      case "REFERRAL_ACTIVE":
        return refSet.has(u.id);
      case "YOGA_INTERESTED":
        return ub.some((b) => b.facilityType === "YOGA");
      case "GYM_INTERESTED":
        return ub.some((b) => b.facilityType === "GYM");
      case "LOCATION_CITY": {
        const city = typeof ruleConfig.city === "string" ? ruleConfig.city.toLowerCase() : "";
        return city ? true : ub.length >= 0;
      }
      default:
        return true;
    }
  });
}

// ── User Consent & Language Preferences ──────────────────────────────────────
const PreferencesSchema = z.object({
  email: z.string().email().nullable().optional(),
  marketingOptIn: z.boolean().optional(),
  preferredLanguage: z.enum(["en", "hi", "hinglish"]).optional(),
});

router.patch("/me/preferences", requireAuth, async (req, res): Promise<void> => {
  const parsed = PreferencesSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [updated] = await db
    .update(usersTable)
    .set({
      ...(parsed.data.email !== undefined ? { email: parsed.data.email } : {}),
      ...(parsed.data.marketingOptIn !== undefined ? { marketingOptIn: parsed.data.marketingOptIn } : {}),
      ...(parsed.data.preferredLanguage !== undefined ? { preferredLanguage: parsed.data.preferredLanguage } : {}),
    })
    .where(eq(usersTable.id, req.user!.id))
    .returning({
      id: usersTable.id,
      email: usersTable.email,
      marketingOptIn: usersTable.marketingOptIn,
      preferredLanguage: usersTable.preferredLanguage,
    });
  res.json(updated);
});

// ── Marketing Budget, Safety & Config ────────────────────────────────────────
router.get("/growth/config", isAdminOrMarketing, async (_req, res): Promise<void> => {
  const cfg = await getOrCreateMarketingConfig();
  const integrations = {
    openaiConfigured: Boolean(process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY),
    smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
    whatsappConfigured: Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_ID),
    metaConfigured: Boolean(process.env.META_ACCESS_TOKEN && process.env.META_PAGE_ID),
    googleAdsConfigured: Boolean(process.env.GOOGLE_ADS_API_KEY),
  };
  res.json({ config: cfg, integrations });
});

const UpdateConfigSchema = z.object({
  aiEnabled: z.boolean().optional(),
  humanApprovalRequired: z.boolean().optional(),
  emergencyStop: z.boolean().optional(),
  monthlyAiBudgetInr: z.number().int().min(0).max(500000).optional(),
  maxCampaignBudgetInr: z.number().int().min(0).max(2000000).optional(),
  brandVoice: z.string().min(4).max(300).optional(),
});

router.put("/growth/config", requireAdmin, async (req, res): Promise<void> => {
  const parsed = UpdateConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await getOrCreateMarketingConfig();
  const [updated] = await db
    .update(marketingConfigTable)
    .set({ ...parsed.data, updatedById: req.user!.id, updatedAt: new Date() })
    .where(eq(marketingConfigTable.id, "default"))
    .returning();
  res.json(updated);
});

// ── DB-Backed Promo Codes (Replaces Client-Only Mock) ────────────────────────
router.get("/growth/promo-codes", isAdminOrMarketing, async (_req, res): Promise<void> => {
  await db
    .insert(promoCodesTable)
    .values(DEFAULT_PROMO_CODES)
    .onConflictDoNothing({ target: promoCodesTable.code });
  const rows = await db.select().from(promoCodesTable).orderBy(desc(promoCodesTable.createdAt));
  res.json(rows);
});

const CreatePromoSchema = z.object({
  code: z.string().min(3).max(24).regex(/^[A-Z0-9_-]+$/),
  discountType: z.enum(["FLAT", "PERCENT"]),
  discountValue: z.number().int().positive(),
  maxUses: z.number().int().positive().max(100000).default(500),
  minCredits: z.number().int().min(0).default(0),
});

router.post("/growth/promo-codes", isAdminOrMarketing, async (req, res): Promise<void> => {
  const parsed = CreatePromoSchema.safeParse({
    ...req.body,
    code: typeof req.body?.code === "string" ? req.body.code.toUpperCase().trim() : req.body?.code,
  });
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [existing] = await db.select().from(promoCodesTable).where(eq(promoCodesTable.code, parsed.data.code));
  if (existing) {
    res.status(409).json({ error: `Promo code ${parsed.data.code} already exists.` });
    return;
  }

  const [created] = await db
    .insert(promoCodesTable)
    .values({ ...parsed.data, status: "ACTIVE", createdById: req.user!.id })
    .returning();
  res.status(201).json(created);
});

router.patch("/growth/promo-codes/:id", isAdminOrMarketing, async (req, res): Promise<void> => {
  const id = getParam(req);
  if (!UUID_RE.test(id)) {
    res.status(404).json({ error: "Promo code not found" });
    return;
  }
  const status = z.enum(["ACTIVE", "PAUSED", "EXPIRED"]).safeParse(req.body?.status);
  if (!status.success) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }
  const [updated] = await db
    .update(promoCodesTable)
    .set({ status: status.data })
    .where(eq(promoCodesTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Promo code not found" });
    return;
  }
  res.json(updated);
});

// ── Dynamic Customer Segmentation (Consent-Enforced) ─────────────────────────
router.get("/growth/segments", isAdminOrMarketing, async (_req, res): Promise<void> => {
  const existing = await db.select().from(customerSegmentsTable);
  if (existing.length === 0) {
    await db.insert(customerSegmentsTable).values(DEFAULT_SEGMENTS);
  }
  const segments = await db.select().from(customerSegmentsTable).orderBy(customerSegmentsTable.createdAt);

  const enriched = await Promise.all(
    segments.map(async (seg) => {
      const matched = await evaluateSegmentUsers(seg.ruleType, seg.ruleConfig ?? {});
      if (matched.length !== seg.estimatedCount) {
        await db
          .update(customerSegmentsTable)
          .set({ estimatedCount: matched.length, lastEvaluatedAt: new Date() })
          .where(eq(customerSegmentsTable.id, seg.id));
      }
      return {
        ...seg,
        estimatedCount: matched.length,
      };
    }),
  );

  const [optOutRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(usersTable)
    .where(eq(usersTable.marketingOptIn, false));

  res.json({ segments: enriched, optedOutCount: Number(optOutRow?.count ?? 0) });
});

const CreateSegmentSchema = z.object({
  name: z.string().min(3).max(80),
  description: z.string().min(4).max(240),
  ruleType: z.enum([
    "NEW_REGISTRATIONS",
    "REGISTERED_NO_BOOKING",
    "FIRST_TIME_BOOKERS",
    "REPEAT_CUSTOMERS",
    "INACTIVE_20_DAYS",
    "REFERRAL_ACTIVE",
    "YOGA_INTERESTED",
    "GYM_INTERESTED",
    "LOCATION_CITY",
    "CUSTOM",
  ]),
  ruleConfig: z.record(z.unknown()).optional(),
});

router.post("/growth/segments", isAdminOrMarketing, async (req, res): Promise<void> => {
  const parsed = CreateSegmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const matched = await evaluateSegmentUsers(parsed.data.ruleType, parsed.data.ruleConfig ?? {});
  const [created] = await db
    .insert(customerSegmentsTable)
    .values({
      name: parsed.data.name,
      description: parsed.data.description,
      ruleType: parsed.data.ruleType,
      ruleConfig: parsed.data.ruleConfig ?? {},
      estimatedCount: matched.length,
      lastEvaluatedAt: new Date(),
      createdById: req.user!.id,
    })
    .returning();
  res.status(201).json(created);
});

// ── AI Marketing Manager: Multi-Agent Intelligence Run ───────────────────────
router.post("/growth/recommendations/run", isAdminOrMarketing, async (req, res): Promise<void> => {
  const guard = await checkAiBudgetAndStop("MarketingStrategyAgent", "strategy_scan", 0.1, req.user!.id);
  if (!guard.allowed) {
    res.status(402).json({ error: guard.reason });
    return;
  }
  const started = Date.now();

  const [noBookUsers, inactiveUsers, upcomingSlots, leads, lowConvCampaigns, facilities] = await Promise.all([
    evaluateSegmentUsers("REGISTERED_NO_BOOKING"),
    evaluateSegmentUsers("INACTIVE_20_DAYS"),
    db
      .select({
        slotId: slotsTable.id,
        facilityId: facilitiesTable.id,
        facilityName: facilitiesTable.name,
        city: facilitiesTable.city,
        capacity: slotsTable.totalCapacity,
        bookedCount: slotsTable.currentOccupancy,
        creditCost: slotsTable.creditCost,
        startTime: slotsTable.startTime,
      })
      .from(slotsTable)
      .innerJoin(facilitiesTable, eq(slotsTable.facilityId, facilitiesTable.id))
      .where(gte(slotsTable.startTime, new Date())),
    db.select().from(leadsTable).where(eq(leadsTable.status, "DISCOVERED")),
    db.select().from(marketingCampaignsTable).where(eq(marketingCampaignsTable.status, "PUBLISHED")),
    db.select().from(facilitiesTable).orderBy(desc(facilitiesTable.createdAt)).limit(5),
  ]);

  const underutilized = upcomingSlots.filter((s) => s.capacity > 0 && s.bookedCount / s.capacity < 0.4);
  const newRecs: Array<{
    agentName: string;
    category: string;
    businessReason: string;
    targetAudience: string;
    expectedOutcome: string;
    estimatedCostInr: number;
    confidenceScore: number;
    suggestedSteps: string[];
    payloadJson: Record<string, unknown>;
  }> = [];

  if (inactiveUsers.length > 0 || noBookUsers.length > 0) {
    newRecs.push({
      agentName: "CustomerRetentionAgent",
      category: "RETENTION",
      businessReason: `${inactiveUsers.length} opted-in customer(s) inactive 20+ days and ${noBookUsers.length} registered member(s) have not booked yet.`,
      targetAudience: "Opted-in inactive & first-booking prospects",
      expectedOutcome: "Re-engage dormant accounts with personalized slot availability notifications (requires human approval).",
      estimatedCostInr: 0,
      confidenceScore: 0.84,
      suggestedSteps: [
        "Review inactive/never-booked segment members",
        "Generate Hindi/Hinglish/English win-back message",
        "Submit in-app notification campaign for human approval",
      ],
      payloadJson: { inactiveCount: inactiveUsers.length, neverBookedCount: noBookUsers.length },
    });
  }

  if (underutilized.length > 0) {
    const sample = underutilized[0];
    newRecs.push({
      agentName: "OfferRecommendationAgent",
      category: "PARTNER_CAPACITY",
      businessReason: `${sample.facilityName} (${sample.city}) and ${underutilized.length} upcoming slot(s) currently have <40% occupancy (${sample.bookedCount}/${sample.capacity}).`,
      targetAudience: `Nearby members in ${sample.city}`,
      expectedOutcome: "Shift off-peak utilization upward without overriding partner-set base slot prices.",
      estimatedCostInr: 250,
      confidenceScore: 0.79,
      suggestedSteps: [
        `Share optional off-peak promo suggestion with ${sample.facilityName} owner`,
        "Create localized IN_APP discovery highlight upon partner consent",
        "Track UTM booking attribution post-campaign",
      ],
      payloadJson: { facilityId: sample.facilityId, underutilizedSlotCount: underutilized.length },
    });
  }

  if (leads.length > 0) {
    newRecs.push({
      agentName: "PartnerAcquisitionAgent",
      category: "PARTNER_ACQUISITION",
      businessReason: `${leads.length} discovered gym/studio lead(s) are awaiting personalized partner outreach.`,
      targetAudience: "Verified gym/yoga prospects in Leads CRM",
      expectedOutcome: "Convert high-fit city leads to partner registrations via tailored zero-upfront-cost pitch.",
      estimatedCostInr: 0,
      confidenceScore: 0.81,
      suggestedSteps: [
        "Review top leads with contact email/phone",
        "Generate tailored revenue-from-empty-slots pitch",
        "Send individual outreach (no unsolicited bulk spam)",
      ],
      payloadJson: { discoveredLeadCount: leads.length },
    });
  }

  if (facilities.length > 0) {
    const latest = facilities[0];
    newRecs.push({
      agentName: "TrendResearchAgent",
      category: "LOCAL_LAUNCH",
      businessReason: `Promote onboarded partner "${latest.name}" (${latest.type} · ${latest.city}) to build initial booking momentum.`,
      targetAudience: `${latest.city} fitness seekers`,
      expectedOutcome: "Generate local awareness bundle (Instagram reel script, WhatsApp draft, in-app alert).",
      estimatedCostInr: 150,
      confidenceScore: 0.77,
      suggestedSteps: [
        "Generate Hinglish + English launch kit in AI Content Studio",
        "Review creative copy and submit for Admin approval",
      ],
      payloadJson: { facilityId: latest.id, facilityName: latest.name, city: latest.city },
    });
  }

  if (lowConvCampaigns.length > 0) {
    newRecs.push({
      agentName: "CampaignOptimizationAgent",
      category: "FUNNEL_OPTIMIZATION",
      businessReason: `Review ${lowConvCampaigns.length} live campaign funnel(s) to compare click-to-booking drop-offs.`,
      targetAudience: "Active campaign audiences",
      expectedOutcome: "Identify low-CTR/low-booking creatives and revise offer or CTA.",
      estimatedCostInr: 0,
      confidenceScore: 0.74,
      suggestedSteps: ["Compare UTM click vs booking events", "A/B test shorter Hinglish CTA"],
      payloadJson: { activeCampaigns: lowConvCampaigns.length },
    });
  }

  const inserted =
    newRecs.length > 0 ? await db.insert(marketingRecommendationsTable).values(newRecs).returning() : [];

  await recordAiUsage({
    agentName: "MarketingStrategyAgent",
    taskType: "full_growth_analysis",
    provider: "deterministic_mock",
    model: "fitnex-growth-analyzer-v1",
    promptTokens: 0,
    completionTokens: 0,
    estimatedCostInr: 0,
    durationMs: Date.now() - started,
    actorId: req.user!.id,
  });

  res.status(201).json({ generatedCount: inserted.length, recommendations: inserted });
});

router.get("/growth/recommendations", isAdminOrMarketing, async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(marketingRecommendationsTable)
    .orderBy(desc(marketingRecommendationsTable.createdAt))
    .limit(50);
  res.json(rows);
});

router.patch("/growth/recommendations/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = getParam(req);
  if (!UUID_RE.test(id)) {
    res.status(404).json({ error: "Recommendation not found" });
    return;
  }
  const status = z.enum(["APPROVED", "APPLIED", "DISMISSED"]).safeParse(req.body?.status);
  if (!status.success) {
    res.status(400).json({ error: "Invalid recommendation status" });
    return;
  }
  const [updated] = await db
    .update(marketingRecommendationsTable)
    .set({ status: status.data, reviewedById: req.user!.id, reviewedAt: new Date() })
    .where(eq(marketingRecommendationsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Recommendation not found" });
    return;
  }
  res.json(updated);
});

// ── Multi-Language, Multi-Format Content Generation ──────────────────────────
const GenerateContentSchema = z.object({
  format: z.enum([
    "instagram_post",
    "instagram_story",
    "reels_script",
    "youtube_shorts",
    "facebook",
    "whatsapp",
    "email",
    "google_ad",
    "meta_ad",
    "customer_flyer",
    "partner_flyer",
    "banner",
    "festival_campaign",
    "gym_launch",
    "referral_campaign",
  ]),
  language: z.enum(["en", "hi", "hinglish"]).default("en"),
  gymName: z.string().min(1).max(120),
  city: z.string().min(1).max(80),
  goal: z.string().min(2).max(200),
  offer: z.string().max(160).optional(),
  targetAudience: z.string().min(2).max(160).default("Fitness enthusiasts"),
  tone: z.enum(["energetic", "friendly", "urgent", "premium", "humorous"]).default("energetic"),
  creativeDirection: z.string().max(300).optional(),
});

router.post("/growth/content/generate", isAdminOrMarketing, async (req, res): Promise<void> => {
  const parsed = GenerateContentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const result = await runContentGenerationAgent({
      ...parsed.data,
      actorId: req.user!.id,
    });
    res.json(result);
  } catch (err) {
    res.status(402).json({ error: err instanceof Error ? err.message : "AI generation blocked" });
  }
});

// ── Campaign Planner, Approval Queue & Orchestration ─────────────────────────
router.get("/growth/campaigns", isAdminOrMarketing, async (_req, res): Promise<void> => {
  const rows = await db.select().from(marketingCampaignsTable).orderBy(desc(marketingCampaignsTable.createdAt));
  res.json(rows);
});

const CreateCampaignSchema = z.object({
  name: z.string().min(3).max(120),
  objective: z.string().min(3).max(240),
  channel: z.enum(["IN_APP", "EMAIL", "WHATSAPP", "INSTAGRAM", "FACEBOOK", "GOOGLE_ADS", "FLYER"]),
  language: z.enum(["en", "hi", "hinglish"]).default("en"),
  segmentId: z.string().uuid().optional(),
  facilityId: z.string().uuid().optional(),
  utmCampaign: z.string().min(3).max(80).regex(/^[a-z0-9_-]+$/i),
  contentHeadline: z.string().min(3).max(200),
  contentBody: z.string().min(8).max(2000),
  contentCta: z.string().min(2).max(100).default("Book Session on Fitnex"),
  variantsJson: z.array(z.string()).optional(),
  budgetLimitInr: z.number().int().min(0).default(0),
});

router.post("/growth/campaigns", isAdminOrMarketing, async (req, res): Promise<void> => {
  const parsed = CreateCampaignSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const cfg = await getOrCreateMarketingConfig();
  if (parsed.data.budgetLimitInr > cfg.maxCampaignBudgetInr) {
    res.status(400).json({ error: `Campaign budget exceeds configured cap (₹${cfg.maxCampaignBudgetInr}).` });
    return;
  }

  // Duplicate campaign prevention
  const [dup] = await db
    .select({ id: marketingCampaignsTable.id })
    .from(marketingCampaignsTable)
    .where(eq(marketingCampaignsTable.utmCampaign, parsed.data.utmCampaign.toLowerCase()));
  if (dup) {
    res.status(409).json({ error: `Campaign with UTM slug "${parsed.data.utmCampaign}" already exists.` });
    return;
  }

  const [created] = await db.transaction(async (tx) => {
    const [camp] = await tx
      .insert(marketingCampaignsTable)
      .values({
        name: parsed.data.name,
        objective: parsed.data.objective,
        channel: parsed.data.channel,
        language: parsed.data.language,
        segmentId: parsed.data.segmentId ?? null,
        facilityId: parsed.data.facilityId ?? null,
        utmSource: "fitnex",
        utmMedium: parsed.data.channel.toLowerCase(),
        utmCampaign: parsed.data.utmCampaign.toLowerCase(),
        contentHeadline: parsed.data.contentHeadline,
        contentBody: parsed.data.contentBody,
        contentCta: parsed.data.contentCta,
        variantsJson: parsed.data.variantsJson ?? [],
        budgetLimitInr: parsed.data.budgetLimitInr,
        status: cfg.humanApprovalRequired ? "PENDING_APPROVAL" : "APPROVED",
        approvalRequired: cfg.humanApprovalRequired,
        createdById: req.user!.id,
      })
      .returning();

    if (cfg.humanApprovalRequired) {
      await tx.insert(campaignApprovalsTable).values({
        entityType: "CAMPAIGN",
        entityId: camp.id,
        requestedById: req.user!.id,
        status: "PENDING",
        estimatedCostInr: parsed.data.budgetLimitInr,
      });
    }

    return [camp];
  });

  res.status(201).json(created);
});

router.get("/growth/approvals", isAdminOrMarketing, async (_req, res): Promise<void> => {
  const rows = await db.select().from(campaignApprovalsTable).orderBy(desc(campaignApprovalsTable.createdAt));
  res.json(rows);
});

const DecideApprovalSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().max(500).optional(),
});

router.post("/growth/approvals/:id/decide", requireAdmin, async (req, res): Promise<void> => {
  const id = getParam(req);
  if (!UUID_RE.test(id)) {
    res.status(404).json({ error: "Approval record not found" });
    return;
  }
  const parsed = DecideApprovalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [approval] = await db.select().from(campaignApprovalsTable).where(eq(campaignApprovalsTable.id, id));
  if (!approval) {
    res.status(404).json({ error: "Approval record not found" });
    return;
  }

  const now = new Date();
  const updated = await db.transaction(async (tx) => {
    const [appRow] = await tx
      .update(campaignApprovalsTable)
      .set({
        status: parsed.data.decision,
        reviewerId: req.user!.id,
        reviewNote: parsed.data.reviewNote ?? null,
        reviewedAt: now,
      })
      .where(eq(campaignApprovalsTable.id, id))
      .returning();

    if (approval.entityType === "CAMPAIGN" && UUID_RE.test(approval.entityId)) {
      await tx
        .update(marketingCampaignsTable)
        .set({
          status: parsed.data.decision,
          approvedById: parsed.data.decision === "APPROVED" ? req.user!.id : null,
          approvedAt: parsed.data.decision === "APPROVED" ? now : null,
          rejectionReason: parsed.data.decision === "REJECTED" ? parsed.data.reviewNote ?? "Rejected by admin" : null,
          updatedAt: now,
        })
        .where(eq(marketingCampaignsTable.id, approval.entityId));
    }

    return appRow;
  });

  res.json(updated);
});

router.post("/growth/campaigns/:id/publish", isAdminOrMarketing, async (req, res): Promise<void> => {
  const id = getParam(req);
  if (!UUID_RE.test(id)) {
    res.status(404).json({ error: "Campaign not found" });
    return;
  }
  const [camp] = await db.select().from(marketingCampaignsTable).where(eq(marketingCampaignsTable.id, id));
  if (!camp) {
    res.status(404).json({ error: "Campaign not found" });
    return;
  }

  const cfg = await getOrCreateMarketingConfig();
  if (cfg.emergencyStop) {
    res.status(403).json({ error: "Emergency Stop is active. External & bulk publishing disabled." });
    return;
  }
  if (camp.approvalRequired && camp.status !== "APPROVED") {
    res.status(403).json({ error: `Campaign requires Admin approval before publishing (current status: ${camp.status}).` });
    return;
  }

  // External channels MUST NEVER be faked when credentials are not configured
  const missingIntegrationMap: Record<string, string | null> = {
    IN_APP: null,
    FLYER: null,
    EMAIL: process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS ? null : "Missing SMTP_HOST / SMTP_USER / SMTP_PASS",
    WHATSAPP: process.env.WHATSAPP_API_TOKEN ? null : "Missing official WhatsApp Business API credentials (WHATSAPP_API_TOKEN)",
    INSTAGRAM: process.env.META_ACCESS_TOKEN ? null : "Missing official Meta Graph API credentials (META_ACCESS_TOKEN)",
    FACEBOOK: process.env.META_ACCESS_TOKEN ? null : "Missing official Meta Graph API credentials (META_ACCESS_TOKEN)",
    GOOGLE_ADS: process.env.GOOGLE_ADS_API_KEY ? null : "Missing official Google Ads API credentials (GOOGLE_ADS_API_KEY)",
  };

  const blocker = missingIntegrationMap[camp.channel] ?? "Integration not configured";
  if (blocker) {
    const [blocked] = await db
      .update(marketingCampaignsTable)
      .set({
        status: "BLOCKED_MISSING_INTEGRATION",
        blockedReason: `${blocker}. Download creative & UTM link for manual publishing.`,
        updatedAt: new Date(),
      })
      .where(eq(marketingCampaignsTable.id, camp.id))
      .returning();
    res.status(200).json({ published: false, blocked: true, campaign: blocked });
    return;
  }

  // Deliver IN_APP notifications ONLY to consented segment members (never opt-out users!)
  let deliveredCount = 0;
  if (camp.channel === "IN_APP") {
    let targetUsers: Array<{ id: string }> = [];
    if (camp.segmentId) {
      const [seg] = await db.select().from(customerSegmentsTable).where(eq(customerSegmentsTable.id, camp.segmentId));
      if (seg) targetUsers = await evaluateSegmentUsers(seg.ruleType, seg.ruleConfig ?? {});
    } else {
      targetUsers = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(and(eq(usersTable.marketingOptIn, true), eq(usersTable.role, "USER")));
    }

    if (targetUsers.length > 0) {
      await db.insert(notificationsTable).values(
        targetUsers.map((u) => ({
          userId: u.id,
          type: "PROMO_OFFER",
          title: camp.contentHeadline,
          body: camp.contentBody,
          metadata: { campaignId: camp.id, utmCampaign: camp.utmCampaign },
        })),
      );
      await db.insert(marketingEventsTable).values(
        targetUsers.map((u) => ({
          campaignId: camp.id,
          userId: u.id,
          eventType: "IMPRESSION",
          utmSource: camp.utmSource,
          utmCampaign: camp.utmCampaign,
        })),
      );
      deliveredCount = targetUsers.length;
    }
  }

  const [updated] = await db
    .update(marketingCampaignsTable)
    .set({
      status: "PUBLISHED",
      publishedAt: new Date(),
      blockedReason: null,
      updatedAt: new Date(),
    })
    .where(eq(marketingCampaignsTable.id, camp.id))
    .returning();

  res.json({ published: true, blocked: false, deliveredCount, campaign: updated });
});

// ── Measured Attribution & AI Telemetry Analytics ────────────────────────────
router.post("/growth/events", requireAuth, async (req, res): Promise<void> => {
  const schema = z.object({
    campaignId: z.string().uuid().optional(),
    utmCampaign: z.string().optional(),
    utmSource: z.string().optional(),
    eventType: z.enum([
      "IMPRESSION",
      "CLICK",
      "QR_SCAN",
      "REGISTRATION",
      "OTP_VERIFIED",
      "FIRST_BOOKING",
      "REPEAT_BOOKING",
      "REFERRAL_CONVERSION",
      "PARTNER_ONBOARDED",
    ]),
    revenueInr: z.number().int().min(0).default(0),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [created] = await db
    .insert(marketingEventsTable)
    .values({
      ...parsed.data,
      userId: req.user!.id,
    })
    .returning();
  res.status(201).json(created);
});

router.get("/growth/analytics", isAdminOrMarketing, async (_req, res): Promise<void> => {
  const [events, campaigns, usageLogs, usersCount, bookingsCount, leadsCount] = await Promise.all([
    db.select().from(marketingEventsTable),
    db.select().from(marketingCampaignsTable),
    db.select().from(aiUsageLogsTable).orderBy(desc(aiUsageLogsTable.createdAt)).limit(50),
    db.select({ c: sql<number>`count(*)::int` }).from(usersTable).where(eq(usersTable.role, "USER")),
    db.select({ c: sql<number>`count(*)::int` }).from(bookingsTable),
    db.select({ status: leadsTable.status, c: sql<number>`count(*)::int` }).from(leadsTable).groupBy(leadsTable.status),
  ]);

  const byEventType: Record<string, number> = {};
  let totalAttributedRevenueInr = 0;
  for (const e of events) {
    byEventType[e.eventType] = (byEventType[e.eventType] ?? 0) + 1;
    totalAttributedRevenueInr += e.revenueInr;
  }

  const totalCampaignSpendInr = campaigns.reduce((s, c) => s + c.spentInr, 0);
  const totalAiSpendInr = usageLogs.reduce((s, u) => s + u.estimatedCostInr, 0);
  const conversions =
    (byEventType.FIRST_BOOKING ?? 0) + (byEventType.REPEAT_BOOKING ?? 0);

  res.json({
    measured: {
      totalCustomers: Number(usersCount[0]?.c ?? 0),
      totalPlatformBookings: Number(bookingsCount[0]?.c ?? 0),
      leadPipeline: leadsCount,
      byEventType,
      totalAttributedRevenueInr,
      totalCampaignSpendInr: Number(totalCampaignSpendInr.toFixed(2)),
      totalAiSpendInr: Number(totalAiSpendInr.toFixed(4)),
      measuredCacInr:
        (byEventType.REGISTRATION ?? 0) > 0
          ? Number((totalCampaignSpendInr / (byEventType.REGISTRATION ?? 1)).toFixed(2))
          : null,
      costPerBookingInr:
        conversions > 0 ? Number((totalCampaignSpendInr / conversions).toFixed(2)) : null,
      roas:
        totalCampaignSpendInr > 0
          ? Number((totalAttributedRevenueInr / totalCampaignSpendInr).toFixed(2))
          : null,
    },
    usageLogs,
  });
});

// ── Personalized Partner Lead Sales Pitch ────────────────────────────────────
router.post("/growth/leads/:id/pitch", isAdminOrMarketing, async (req, res): Promise<void> => {
  const id = getParam(req);
  if (!UUID_RE.test(id)) {
    res.status(404).json({ error: "Lead not found" });
    return;
  }
  const [lead] = await db.select().from(leadsTable).where(eq(leadsTable.id, id));
  if (!lead) {
    res.status(404).json({ error: "Lead not found" });
    return;
  }

  const pitch = await runContentGenerationAgent({
    format: "partner_flyer",
    language: (req.body?.language as "en" | "hi" | "hinglish") ?? "en",
    gymName: lead.name,
    city: lead.city,
    goal: `Monetize empty off-peak ${lead.type} slots via zero-upfront Bharat Credits`,
    targetAudience: `${lead.contactName || lead.name} (Gym Partner Prospect)`,
    tone: "friendly",
    actorId: req.user!.id,
  });

  res.json({ lead, pitch, outreachNote: "Review before sending individually; bulk unsolicited outreach is disabled." });
});

export default router;
