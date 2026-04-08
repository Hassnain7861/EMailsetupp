import { pgTable, serial, text, integer, timestamp, jsonb, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tenantsTable } from "./tenants";

export const leadStatusEnum = ["pending", "sent", "opened", "clicked", "failed"] as const;
export type LeadStatus = typeof leadStatusEnum[number];

export const leadsTable = pgTable(
  "leads",
  {
    id: serial("id").primaryKey(),
    tenantId: integer("tenant_id")
      .notNull()
      .references(() => tenantsTable.id),
    email: text("email").notNull(),
    name: text("name").notNull(),
    customFields: jsonb("custom_fields").$type<Record<string, string>>().notNull().default({}),
    status: text("status").$type<LeadStatus>().notNull().default("pending"),
    campaignId: integer("campaign_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("leads_tenant_email_uidx").on(t.tenantId, t.email)],
);

export const insertLeadSchema = createInsertSchema(leadsTable).omit({ id: true, status: true, createdAt: true });
export type InsertLead = z.infer<typeof insertLeadSchema>;
export type Lead = typeof leadsTable.$inferSelect;
