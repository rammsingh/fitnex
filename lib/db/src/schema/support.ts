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
import { creditLedgerTable } from "./creditLedger";
import { payoutsTable } from "./payouts";

export const supportCategoriesTable = pgTable("support_categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  audience: text("audience").notNull(), // CUSTOMER | PARTNER
  label: text("label").notNull(),
  department: text("department").notNull(), // OPERATIONS | FINANCE | TRUST_SAFETY | TECH | PARTNER_OPS
  defaultPriority: text("default_priority").notNull().default("NORMAL"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const supportTicketsTable = pgTable(
  "support_tickets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketNumber: text("ticket_number").notNull().unique(),
    requesterId: uuid("requester_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    requesterRole: text("requester_role").notNull(), // CUSTOMER | PARTNER
    categoryCode: text("category_code")
      .notNull()
      .references(() => supportCategoriesTable.code),
    department: text("department").notNull().default("OPERATIONS"),
    subject: text("subject").notNull(),
    description: text("description").notNull(),
    priority: text("priority").notNull().default("NORMAL"), // LOW | NORMAL | HIGH | URGENT
    status: text("status").notNull().default("OPEN"), // OPEN | ASSIGNED | IN_PROGRESS | WAITING_ON_REQUESTER | ESCALATED | RESOLVED | CLOSED
    assignedToId: uuid("assigned_to_id").references(() => usersTable.id, { onDelete: "set null" }),
    facilityId: uuid("facility_id").references(() => facilitiesTable.id, { onDelete: "set null" }),
    bookingId: uuid("booking_id").references(() => bookingsTable.id, { onDelete: "set null" }),
    ledgerEntryId: uuid("ledger_entry_id").references(() => creditLedgerTable.id, { onDelete: "set null" }),
    payoutId: uuid("payout_id").references(() => payoutsTable.id, { onDelete: "set null" }),
    paymentReference: text("payment_reference"),
    resolutionSummary: text("resolution_summary"),
    escalatedAt: timestamp("escalated_at", { withTimezone: true }),
    escalationReason: text("escalation_reason"),
    firstRespondedAt: timestamp("first_responded_at", { withTimezone: true }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    reopenCount: integer("reopen_count").notNull().default(0),
    aiSuggestedCategory: text("ai_suggested_category"),
    aiSuggestedPriority: text("ai_suggested_priority"),
    aiSentiment: text("ai_sentiment"),
    aiUrgencyScore: doublePrecision("ai_urgency_score"),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_support_tickets_requester").on(t.requesterId),
    index("idx_support_tickets_status").on(t.status),
    index("idx_support_tickets_priority").on(t.priority),
    index("idx_support_tickets_assigned").on(t.assignedToId),
    index("idx_support_tickets_created").on(t.createdAt),
  ],
);

export const supportMessagesTable = pgTable(
  "support_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => supportTicketsTable.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    senderRole: text("sender_role").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_support_messages_ticket").on(t.ticketId)],
);

export const supportInternalNotesTable = pgTable(
  "support_internal_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => supportTicketsTable.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    note: text("note").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_support_internal_notes_ticket").on(t.ticketId)],
);

export const supportAttachmentsTable = pgTable(
  "support_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => supportTicketsTable.id, { onDelete: "cascade" }),
    messageId: uuid("message_id"),
    uploaderId: uuid("uploader_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    originalFilename: text("original_filename").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    storageKey: text("storage_key").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_support_attachments_ticket").on(t.ticketId)],
);

export const supportAssignmentsTable = pgTable(
  "support_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => supportTicketsTable.id, { onDelete: "cascade" }),
    assignedToId: uuid("assigned_to_id").references(() => usersTable.id, { onDelete: "set null" }),
    assignedById: uuid("assigned_by_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    department: text("department").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_support_assignments_ticket").on(t.ticketId)],
);

export const supportStatusHistoryTable = pgTable(
  "support_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => supportTicketsTable.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    actorRole: text("actor_role").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status").notNull(),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_support_status_history_ticket").on(t.ticketId)],
);

export const supportSatisfactionTable = pgTable("support_satisfaction", {
  id: uuid("id").primaryKey().defaultRandom(),
  ticketId: uuid("ticket_id")
    .notNull()
    .unique()
    .references(() => supportTicketsTable.id, { onDelete: "cascade" }),
  raterId: uuid("rater_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const supportAuditLogsTable = pgTable(
  "support_audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: uuid("ticket_id").references(() => supportTicketsTable.id, { onDelete: "set null" }),
    actorId: uuid("actor_id").references(() => usersTable.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_support_audit_ticket").on(t.ticketId)],
);

export const supportSlaConfigsTable = pgTable("support_sla_configs", {
  id: uuid("id").primaryKey().defaultRandom(),
  priority: text("priority").notNull().unique(), // LOW | NORMAL | HIGH | URGENT
  firstResponseMinutes: integer("first_response_minutes"),
  resolutionMinutes: integer("resolution_minutes"),
  updatedById: uuid("updated_by_id").references(() => usersTable.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
