import { pgTable, text, uuid, timestamp, boolean, doublePrecision } from "drizzle-orm/pg-core";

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
  // Location tracking
  lastLoginLat: doublePrecision("last_login_lat"),
  lastLoginLon: doublePrecision("last_login_lon"),
  lastLoginAt:  timestamp("last_login_at", { withTimezone: true }),
  // Profile & Communication Consent
  email: text("email"),
  marketingOptIn: boolean("marketing_opt_in").notNull().default(true),
  preferredLanguage: text("preferred_language").notNull().default("en"),
});

export type User = typeof usersTable.$inferSelect;
