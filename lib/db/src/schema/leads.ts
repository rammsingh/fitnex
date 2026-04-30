import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";

export const leadsTable = pgTable("leads", {
  id:           uuid("id").primaryKey().defaultRandom(),
  name:         text("name").notNull(),
  type:         text("type").notNull(),         // GYM | YOGA | CLUB
  address:      text("address").notNull(),
  city:         text("city").notNull(),
  pincode:      text("pincode").notNull(),
  contactName:  text("contact_name"),
  contactEmail: text("contact_email"),
  contactPhone: text("contact_phone"),
  status:       text("status").notNull().default("DISCOVERED"), // DISCOVERED | INVITED | REGISTERED
  invitedAt:    timestamp("invited_at"),
  registeredAt: timestamp("registered_at"),
  createdBy:    text("created_by"),
  createdAt:    timestamp("created_at").defaultNow().notNull(),
});

export type Lead = typeof leadsTable.$inferSelect;
