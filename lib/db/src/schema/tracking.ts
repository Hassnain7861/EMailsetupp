import { pgTable, serial, text, integer, timestamp, jsonb, index } from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";

export const trackingEventTypeEnum = ["sent", "opened", "clicked"] as const;
export type TrackingEventType = typeof trackingEventTypeEnum[number];

export const trackingEventsTable = pgTable(
  "tracking_events",
  {
    id: serial("id").primaryKey(),
    tenantId: integer("tenant_id")
      .notNull()
      .references(() => tenantsTable.id),
    trackingId: text("tracking_id").notNull().unique(),
    type: text("type").$type<TrackingEventType>().notNull(),
    leadId: integer("lead_id").notNull(),
    campaignId: integer("campaign_id").notNull(),
    metadata: jsonb("metadata").$type<Record<string, string>>(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("tracking_events_tenant_type_idx").on(t.tenantId, t.type),
    index("tracking_events_campaign_idx").on(t.campaignId),
    index("tracking_events_lead_idx").on(t.leadId),
  ],
);

export const sendLogsTable = pgTable("send_logs", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id")
    .notNull()
    .references(() => tenantsTable.id),
  campaignId: integer("campaign_id").notNull(),
  leadId: integer("lead_id").notNull(),
  leadEmail: text("lead_email").notNull(),
  senderId: integer("sender_id").notNull(),
  senderEmail: text("sender_email").notNull(),
  templateId: integer("template_id"),
  templateName: text("template_name"),
  status: text("status").$type<"success" | "failed">().notNull(),
  errorMessage: text("error_message"),
  sentAt: timestamp("sent_at").notNull().defaultNow(),
});

export type TrackingEvent = typeof trackingEventsTable.$inferSelect;
export type SendLog = typeof sendLogsTable.$inferSelect;
