import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  doublePrecision,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { facilitiesTable } from "./facilities";
import { bookingsTable } from "./bookings";
import { leadsTable } from "./leads";

export const marketingConfigTable = pgTable("marketing_config", {
  id: text("id").primaryKey().default("default"),
  aiEnabled: boolean("ai_enabled").notNull().default(true),
  humanApprovalRequired: boolean("human_approval_required").notNull().default(true),
  emergencyStop: boolean("emergency_stop").notNull().default(false),
  monthlyAiBudgetInr: integer("monthly_ai_budget_inr").notNull().default(5000),
  maxCampaignBudgetInr: integer("max_campaign_budget_inr").notNull().default(25000),
  spendMonthKey: text("spend_month_key").notNull().default("2026-12"),
  monthSpentInr: doublePrecision("month_spent_inr").notNull().default(0),
  brandVoice: text("brand_voice").notNull().default("Energetic, trustworthy Indian fitness pass"),
  updatedById: uuid("updated_by_id").references(() => usersTable.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const promoCodesTable = pgTable("promo_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  discountType: text("discount_type").notNull(), // FLAT | PERCENT
  discountValue: integer("discount_value").notNull(),
  maxUses: integer("max_uses").notNull().default(500),
  usedCount: integer("used_count").notNull().default(0),
  minCredits: integer("min_credits").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  status: text("status").notNull().default("ACTIVE"), // ACTIVE | PAUSED | EXPIRED
  createdById: uuid("created_by_id").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const customerSegmentsTable = pgTable("customer_segments", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  ruleType: text("rule_type").notNull(),
  ruleConfig: jsonb("rule_config").$type<Record<string, unknown>>().default({}),
  estimatedCount: integer("estimated_count").notNull().default(0),
  lastEvaluatedAt: timestamp("last_evaluated_at", { withTimezone: true }),
  createdById: uuid("created_by_id").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const marketingCampaignsTable = pgTable(
  "marketing_campaigns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    objective: text("objective").notNull(),
    channel: text("channel").notNull(), // IN_APP | EMAIL | WHATSAPP | INSTAGRAM | FACEBOOK | GOOGLE_ADS | FLYER
    language: text("language").notNull().default("en"), // en | hi | hinglish
    segmentId: uuid("segment_id").references(() => customerSegmentsTable.id, { onDelete: "set null" }),
    facilityId: uuid("facility_id").references(() => facilitiesTable.id, { onDelete: "set null" }),
    utmSource: text("utm_source").notNull().default("fitnex"),
    utmMedium: text("utm_medium").notNull(),
    utmCampaign: text("utm_campaign").notNull().unique(),
    contentHeadline: text("content_headline").notNull(),
    contentBody: text("content_body").notNull(),
    contentCta: text("content_cta").notNull().default("Book Now on Fitnex"),
    variantsJson: jsonb("variants_json").$type<string[]>().default([]),
    budgetLimitInr: integer("budget_limit_inr").notNull().default(0),
    spentInr: doublePrecision("spent_inr").notNull().default(0),
    status: text("status").notNull().default("DRAFT"), // DRAFT | PENDING_APPROVAL | APPROVED | SCHEDULED | PUBLISHED | BLOCKED_MISSING_INTEGRATION | PAUSED | REJECTED
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    blockedReason: text("blocked_reason"),
    approvalRequired: boolean("approval_required").notNull().default(true),
    approvedById: uuid("approved_by_id").references(() => usersTable.id, { onDelete: "set null" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),
    createdById: uuid("created_by_id").references(() => usersTable.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_marketing_campaigns_status").on(t.status)],
);

export const marketingRecommendationsTable = pgTable(
  "marketing_recommendations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    agentName: text("agent_name").notNull(),
    category: text("category").notNull(),
    businessReason: text("business_reason").notNull(),
    targetAudience: text("target_audience").notNull(),
    expectedOutcome: text("expected_outcome").notNull(),
    estimatedCostInr: integer("estimated_cost_inr").notNull().default(0),
    confidenceScore: doublePrecision("confidence_score").notNull().default(0.75),
    suggestedSteps: jsonb("suggested_steps").$type<string[]>().default([]),
    payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().default({}),
    status: text("status").notNull().default("NEW"), // NEW | APPROVED | APPLIED | DISMISSED
    reviewedById: uuid("reviewed_by_id").references(() => usersTable.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_marketing_recs_status").on(t.status)],
);

export const campaignApprovalsTable = pgTable("campaign_approvals", {
  id: uuid("id").primaryKey().defaultRandom(),
  entityType: text("entity_type").notNull(), // CAMPAIGN | BUDGET_INCREASE | PROMO_OFFER | EXTERNAL_PUBLISH | RECOMMENDATION
  entityId: text("entity_id").notNull(),
  requestedById: uuid("requested_by_id").references(() => usersTable.id, { onDelete: "set null" }),
  status: text("status").notNull().default("PENDING"), // PENDING | APPROVED | REJECTED
  reviewerId: uuid("reviewer_id").references(() => usersTable.id, { onDelete: "set null" }),
  reviewNote: text("review_note"),
  estimatedCostInr: integer("estimated_cost_inr").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
});

export const marketingEventsTable = pgTable(
  "marketing_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campaignId: uuid("campaign_id").references(() => marketingCampaignsTable.id, { onDelete: "set null" }),
    userId: uuid("user_id").references(() => usersTable.id, { onDelete: "set null" }),
    bookingId: uuid("booking_id").references(() => bookingsTable.id, { onDelete: "set null" }),
    leadId: uuid("lead_id").references(() => leadsTable.id, { onDelete: "set null" }),
    eventType: text("event_type").notNull(),
    utmSource: text("utm_source"),
    utmCampaign: text("utm_campaign"),
    revenueInr: integer("revenue_inr").notNull().default(0),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_marketing_events_campaign").on(t.campaignId),
    index("idx_marketing_events_type").on(t.eventType),
  ],
);

export const aiUsageLogsTable = pgTable("ai_usage_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentName: text("agent_name").notNull(),
  taskType: text("task_type").notNull(),
  provider: text("provider").notNull(), // openai | deterministic_mock
  model: text("model").notNull(),
  promptTokens: integer("prompt_tokens").notNull().default(0),
  completionTokens: integer("completion_tokens").notNull().default(0),
  estimatedCostInr: doublePrecision("estimated_cost_inr").notNull().default(0),
  status: text("status").notNull(), // SUCCESS | BLOCKED_BUDGET | BLOCKED_EMERGENCY_STOP | FAILED
  durationMs: integer("duration_ms").notNull().default(0),
  actorId: uuid("actor_id").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
