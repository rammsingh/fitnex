import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const creditLedgerTable = pgTable("credit_ledger", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(), // signed: positive for credit, negative for debit
  type: text("type").notNull(), // TOPUP | BOOKING | REFUND | BONUS | REFERRAL_BONUS
  balanceAfter: integer("balance_after").notNull(),
  description: text("description").notNull().default(""),
  refId: text("ref_id"), // bookingId or payoutId for reconciliation
  counterparty: text("counterparty").notNull().default("USER_WALLET"), // double-entry: debit/credit account name
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CreditLedgerEntry = typeof creditLedgerTable.$inferSelect;
