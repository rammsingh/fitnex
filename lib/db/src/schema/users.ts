import { pgTable, text, uuid, timestamp, boolean } from "drizzle-orm/pg-core";

export const usersTable = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  phone: text("phone").notNull().unique(),
  fullName: text("full_name").notNull(),
  role: text("role").notNull().default("USER"), // USER | PARTNER | ADMIN | MARKETING
  isSuperAdmin: boolean("is_super_admin").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  // Device locking
  deviceId: text("device_id"),
  // Referral
  referralCode: text("referral_code").unique(),
  referredById: uuid("referred_by_id"),
});

export type User = typeof usersTable.$inferSelect;
