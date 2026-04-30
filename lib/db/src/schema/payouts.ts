import { pgTable, uuid, integer, text, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const payoutsTable = pgTable("payouts", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  amountCredits: integer("amount_credits").notNull(),
  status: text("status").notNull().default("PENDING"), // PENDING | PAID | FAILED
  reference: text("reference"), // mock UTR / bank ref once paid
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
});

export type Payout = typeof payoutsTable.$inferSelect;
