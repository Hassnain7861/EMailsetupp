import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

/** One row per customer account — data for campaigns/leads/etc. is scoped by tenantId */
export const tenantsTable = pgTable("tenants", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  /** Public origin of the API for tracking pixels/links, e.g. https://api.yourdomain.com */
  publicBaseUrl: text("public_base_url").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Tenant = typeof tenantsTable.$inferSelect;
