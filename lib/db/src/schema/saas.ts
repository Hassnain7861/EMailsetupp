import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";

export const saasUserRoleEnum = ["platform_admin", "tenant_owner"] as const;
export type SaasUserRole = (typeof saasUserRoleEnum)[number];

export const saasUserStatusEnum = ["pending_activation", "active", "suspended"] as const;
export type SaasUserStatus = (typeof saasUserStatusEnum)[number];

export const signupRequestStatusEnum = ["pending", "approved", "rejected"] as const;

/** Platform operator or tenant owner (single login per tenant) */
export const saasUsersTable = pgTable("saas_users", {
  id: serial("id").primaryKey(),
  /** Null only for platform_admin */
  tenantId: integer("tenant_id").references(() => tenantsTable.id),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<SaasUserRole>().notNull(),
  status: text("status").$type<SaasUserStatus>().notNull().default("pending_activation"),
  fullName: text("full_name"),
  activationToken: text("activation_token"),
  activationExpiresAt: timestamp("activation_expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const saasSessionsTable = pgTable("saas_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => saasUsersTable.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const signupRequestsTable = pgTable("signup_requests", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  fullName: text("full_name").notNull(),
  companyName: text("company_name").notNull(),
  status: text("status").$type<(typeof signupRequestStatusEnum)[number]>().notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
