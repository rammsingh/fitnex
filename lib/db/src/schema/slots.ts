import { pgTable, uuid, integer, timestamp, text, boolean } from "drizzle-orm/pg-core";
import { facilitiesTable } from "./facilities";

export const slotsTable = pgTable("slots", {
  id: uuid("id").primaryKey().defaultRandom(),
  facilityId: uuid("facility_id").notNull().references(() => facilitiesTable.id, { onDelete: "cascade" }),
  startTime: timestamp("start_time", { withTimezone: true }).notNull(),
  endTime: timestamp("end_time", { withTimezone: true }).notNull(),
  totalCapacity: integer("total_capacity").notNull(),
  currentOccupancy: integer("current_occupancy").notNull().default(0),
  creditCost: integer("credit_cost").notNull(),
  activityName: text("activity_name"),
  isPeakHour: boolean("is_peak_hour").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Slot = typeof slotsTable.$inferSelect;
