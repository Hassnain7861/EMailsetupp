import { pgTable, serial, text, integer, boolean, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tenantsTable } from "./tenants";

export const sendersTable = pgTable(
  "senders",
  {
    id: serial("id").primaryKey(),
    tenantId: integer("tenant_id")
      .notNull()
      .references(() => tenantsTable.id),
    name: text("name").notNull(),
    email: text("email").notNull(),
  appPassword: text("app_password").notNull(),
  dailyLimit: integer("daily_limit").notNull().default(30),
  sentToday: integer("sent_today").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("senders_tenant_email_uidx").on(t.tenantId, t.email)],
);

export const insertSenderSchema = createInsertSchema(sendersTable).omit({ id: true, sentToday: true, createdAt: true });
export type InsertSender = z.infer<typeof insertSenderSchema>;
export type Sender = typeof sendersTable.$inferSelect;
