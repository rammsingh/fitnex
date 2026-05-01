import { pgTable, bigint, text, real, timestamp, index } from "drizzle-orm/pg-core";

export const osmLocationsTable = pgTable(
  "osm_locations",
  {
    id:        bigint("id", { mode: "number" }).primaryKey(),
    name:      text("name").notNull(),
    type:      text("type").notNull(),
    city:      text("city").notNull().default(""),
    region:    text("region").notNull(),
    address:   text("address").notNull().default(""),
    phone:     text("phone").notNull().default(""),
    website:   text("website").notNull().default(""),
    latitude:  real("latitude").notNull(),
    longitude: real("longitude").notNull(),
    seededAt:  timestamp("seeded_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("osm_lat_lon_idx").on(t.latitude, t.longitude),
    index("osm_region_idx").on(t.region),
    index("osm_type_idx").on(t.type),
  ],
);

export type OsmLocation = typeof osmLocationsTable.$inferSelect;
