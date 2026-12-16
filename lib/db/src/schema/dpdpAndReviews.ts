import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { facilitiesTable } from "./facilities";
import { bookingsTable } from "./bookings";

export const consentRecordsTable = pgTable(
  "consent_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    purpose: text("purpose").notNull(), // ESSENTIAL_SERVICE | LOCATION_DISCOVERY | MARKETING_OPTIONAL | AGE_ELIGIBILITY_DECLARATION
    consentGranted: boolean("consent_granted").notNull(),
    noticeVersion: text("notice_version").notNull().default("v1.0-draft"),
    source: text("source").notNull().default("web_ui"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_consent_user").on(t.userId)],
);

export const privacyRequestsTable = pgTable(
  "privacy_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    requestNumber: text("request_number").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    requestType: text("request_type").notNull(), // DATA_EXPORT | DATA_CORRECTION | ACCOUNT_DELETION | GRIEVANCE
    details: text("details").notNull(),
    status: text("status").notNull().default("SUBMITTED"), // SUBMITTED | IN_REVIEW | COMPLETED | REJECTED
    resolutionNote: text("resolution_note"),
    reviewerId: uuid("reviewer_id").references(() => usersTable.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_privacy_req_user").on(t.userId)],
);

export const dataBreachIncidentsTable = pgTable("data_breach_incidents", {
  id: uuid("id").primaryKey().defaultRandom(),
  incidentNumber: text("incident_number").notNull().unique(),
  title: text("title").notNull(),
  severity: text("severity").notNull().default("MEDIUM"), // LOW | MEDIUM | HIGH | CRITICAL
  classification: text("classification").notNull(),
  affectedRecordsCount: integer("affected_records_count").notNull().default(0),
  status: text("status").notNull().default("DETECTED"), // DETECTED | ASSESSING | CONTAINED | NOTIFYING_USERS | REPORTED_TO_DPB | CLOSED
  escalationNote: text("escalation_note"),
  dpbNotifiedAt: timestamp("dpb_notified_at", { withTimezone: true }),
  usersNotifiedAt: timestamp("users_notified_at", { withTimezone: true }),
  reportedById: uuid("reported_by_id").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const facilityReviewsTable = pgTable(
  "facility_reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    facilityId: uuid("facility_id")
      .notNull()
      .references(() => facilitiesTable.id, { onDelete: "cascade" }),
    bookingId: uuid("booking_id")
      .notNull()
      .unique()
      .references(() => bookingsTable.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull(),
    status: text("status").notNull().default("PUBLISHED"), // PUBLISHED | FLAGGED | REMOVED
    moderationNote: text("moderation_note"),
    moderatedById: uuid("moderated_by_id").references(() => usersTable.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_facility_reviews_fac").on(t.facilityId)],
);
