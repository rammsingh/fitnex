import { pgTable, uuid, integer, timestamp } from "drizzle-orm/pg-core";
import { facilitiesTable } from "./facilities";

export const slotsTable = pgTable("slots", {
  id: uuid("id").primaryKey().defaultRandom(),
  facilityId: uuid("facility_id").notNull().references(() => facilitiesTable.id, { onDelete: "cascade" }),
  startTime: timestamp("start_time", { withTimezone: true }).notNull(),
  endTime: timestamp("end_time", { withTimezone: true }).notNull(),
  totalCapacity: integer("total_capacity").notNull(),
  currentOccupancy: integer("current_occupancy").notNull().default(0),
  creditCost: integer("credit_cost").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Slot = typeof slotsTable.$inferSelect;
