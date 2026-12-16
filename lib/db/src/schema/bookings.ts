import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { slotsTable } from "./slots";

export const bookingsTable = pgTable("bookings", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  slotId: uuid("slot_id").notNull().references(() => slotsTable.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("BOOKED"), // BOOKED | ATTENDED | CANCELLED
  creditsCharged: integer("credits_charged").notNull(),
  paidCreditsUsed: integer("paid_credits_used").notNull().default(0),
  bonusCreditsUsed: integer("bonus_credits_used").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Booking = typeof bookingsTable.$inferSelect;
