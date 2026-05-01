import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const referralsTable = pgTable("referrals", {
  id: uuid("id").primaryKey().defaultRandom(),
  referrerId: uuid("referrer_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  newUserId: uuid("new_user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  rewardStatus: text("reward_status").notNull().default("PENDING"), // PENDING | AWARDED | FAILED
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Referral = typeof referralsTable.$inferSelect;
