import { pgTable, text, uuid, integer, doublePrecision, timestamp } from "drizzle-orm/pg-core";

export const facilitiesTable = pgTable("facilities", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  type: text("type").notNull(), // 'GYM' | 'YOGA'
  address: text("address").notNull(),
  city: text("city").notNull(),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  baseCreditCost: integer("base_credit_cost").notNull(),
  rating: doublePrecision("rating").notNull().default(4.5),
  amenities: text("amenities").array().notNull().default([]),
  imageUrl: text("image_url").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Facility = typeof facilitiesTable.$inferSelect;
