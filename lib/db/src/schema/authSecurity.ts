import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const userAuthIdentitiesTable = pgTable(
  "user_auth_identities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(), // PHONE_OTP | GOOGLE | APPLE
    providerSubject: text("provider_subject").notNull(),
    email: text("email"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uniq_auth_provider_subject").on(t.provider, t.providerSubject),
    index("idx_auth_identities_user").on(t.userId),
  ],
);

export const registeredDevicesTable = pgTable(
  "registered_devices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    deviceKeyHash: text("device_key_hash").notNull(),
    deviceLabel: text("device_label").notNull(),
    deviceType: text("device_type").notNull(), // DESKTOP | MOBILE | TABLET | IOS | ANDROID
    osName: text("os_name").notNull(),
    browserApp: text("browser_app").notNull(),
    userAgentSummary: text("user_agent_summary").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    revokedReason: text("revoked_reason"),
    lastIpPrefix: text("last_ip_prefix"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }).notNull().defaultNow(),
    registeredAt: timestamp("registered_at", { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    index("idx_registered_devices_user").on(t.userId),
    index("idx_registered_devices_hash").on(t.deviceKeyHash),
  ],
);

export const authSecurityEventsTable = pgTable(
  "auth_security_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => usersTable.id, { onDelete: "set null" }),
    eventType: text("event_type").notNull(), // DEVICE_REGISTERED | DEVICE_CHANGED | BLOCKED_CONCURRENT_DEVICE | OAUTH_LINKED | OAUTH_LOGIN | SESSION_ROTATED | LOGOUT | SUSPICIOUS_ATTEMPT
    provider: text("provider").notNull(), // PHONE_OTP | GOOGLE | APPLE
    deviceId: uuid("device_id"),
    ipPrefix: text("ip_prefix"),
    userAgent: text("user_agent"),
    status: text("status").notNull().default("ALLOW"), // ALLOW | BLOCKED | REVIEW
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_auth_security_events_user").on(t.userId)],
);
