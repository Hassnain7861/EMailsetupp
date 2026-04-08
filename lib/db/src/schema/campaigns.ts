import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tenantsTable } from "./tenants";

export const campaignStatusEnum = ["draft", "sending", "completed", "paused", "failed"] as const;
export type CampaignStatus = typeof campaignStatusEnum[number];

export const campaignsTable = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id")
    .notNull()
    .references(() => tenantsTable.id),
  name: text("name").notNull(),
  subject: text("subject").notNull(),
  status: text("status").$type<CampaignStatus>().notNull().default("draft"),
  templateId: integer("template_id"),
  totalLeads: integer("total_leads").notNull().default(0),
  sent: integer("sent").notNull().default(0),
  failed: integer("failed").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const insertCampaignSchema = createInsertSchema(campaignsTable).omit({ id: true, status: true, totalLeads: true, sent: true, failed: true, createdAt: true, completedAt: true });
export type InsertCampaign = z.infer<typeof insertCampaignSchema>;
export type Campaign = typeof campaignsTable.$inferSelect;
