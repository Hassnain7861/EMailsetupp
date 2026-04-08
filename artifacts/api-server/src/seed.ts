import { db } from "@workspace/db";
import { saasSessionsTable, saasUsersTable, tenantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword, verifyPassword } from "./lib/password";
import { logger } from "./lib/logger";

const DEV_DEFAULT_ADMIN_EMAIL = "admin@bulkmailer.local";
const DEV_DEFAULT_ADMIN_PASSWORD = "BulkMailer!Admin2026";
const DEV_DEFAULT_OWNER_EMAIL = "owner@bulkmailer.local";
const DEV_DEFAULT_OWNER_PASSWORD = "BulkMailer!Owner2026";
const DEV_DEFAULT_TENANT_NAME = "Demo Workspace";
const DEV_DEFAULT_PUBLIC_BASE_URL = "http://localhost:3000";

/** Fails fast at startup if SaaS tables are missing (common cause of 500 on login). */
export async function ensureSaasSchemaReady(): Promise<void> {
  try {
    await db.select().from(saasUsersTable).limit(1);
    await db.select().from(saasSessionsTable).limit(1);
  } catch (e) {
    logger.error(
      { err: e },
      "SaaS tables missing or database unreachable. With DATABASE_URL set, run: pnpm --filter @workspace/db push",
    );
    throw e;
  }
}

/**
 * Ensures a platform admin row exists for the configured email.
 * - Prefer SAAS_ADMIN_EMAIL + SAAS_ADMIN_PASSWORD when both are set.
 * - Otherwise, when dev defaults are allowed, uses the built-in dev email/password.
 * - Inserts if missing. If the row already exists, updates the password hash when:
 *   - NODE_ENV is not production, dev defaults apply, and the stored hash does not
 *     match the built-in password (fixes stale DB rows), or
 *   - SAAS_SYNC_ADMIN_PASSWORD=1 (matches env-configured password).
 */
export async function seedPlatformAdmin(): Promise<void> {
  const isProd = process.env.NODE_ENV === "production";
  const disabled = process.env.SAAS_DISABLE_DEV_DEFAULTS === "1";
  const allowDefaultInProd = process.env.SAAS_ALLOW_DEFAULT_ADMIN === "1";

  const emailFromEnv = process.env.SAAS_ADMIN_EMAIL?.trim().toLowerCase();
  const passwordFromEnv = process.env.SAAS_ADMIN_PASSWORD;

  const useBuiltInDevCredentials =
    !disabled &&
    !emailFromEnv &&
    !passwordFromEnv &&
    (!isProd || allowDefaultInProd);

  let email: string | undefined;
  let password: string | undefined;

  if (emailFromEnv && passwordFromEnv) {
    email = emailFromEnv;
    password = passwordFromEnv;
  } else if (useBuiltInDevCredentials) {
    email = DEV_DEFAULT_ADMIN_EMAIL;
    password = DEV_DEFAULT_ADMIN_PASSWORD;
  } else {
    if (isProd) {
      logger.warn(
        "No platform admin seeded: set SAAS_ADMIN_EMAIL and SAAS_ADMIN_PASSWORD, or set SAAS_ALLOW_DEFAULT_ADMIN=1 with care.",
      );
    }
    return;
  }

  try {
    const [existing] = await db
      .select()
      .from(saasUsersTable)
      .where(eq(saasUsersTable.email, email!));

    if (existing) {
      const syncFromEnv = process.env.SAAS_SYNC_ADMIN_PASSWORD === "1";
      const syncDevBuiltIn =
        !isProd &&
        !disabled &&
        email === DEV_DEFAULT_ADMIN_EMAIL &&
        !emailFromEnv &&
        !passwordFromEnv;
      if (
        password &&
        (syncFromEnv || syncDevBuiltIn) &&
        !verifyPassword(password, existing.passwordHash)
      ) {
        await db
          .update(saasUsersTable)
          .set({ passwordHash: hashPassword(password) })
          .where(eq(saasUsersTable.id, existing.id));
        logger.info(
          { email },
          syncFromEnv
            ? "Updated platform admin password (SAAS_SYNC_ADMIN_PASSWORD=1)"
            : "Updated dev default admin password — stored hash did not match",
        );
      }
      return;
    }

    await db.insert(saasUsersTable).values({
      email,
      passwordHash: hashPassword(password),
      role: "platform_admin",
      status: "active",
      tenantId: null,
      fullName: "Platform Admin",
    });

    if (email === DEV_DEFAULT_ADMIN_EMAIL && !emailFromEnv) {
      logger.info(
        { email: DEV_DEFAULT_ADMIN_EMAIL },
        "Seeded default platform admin (set SAAS_DISABLE_DEV_DEFAULTS=1 in production to skip)",
      );
    } else {
      logger.info({ email }, "Seeded platform admin");
    }
  } catch (e) {
    logger.error(
      { err: e },
      "Could not seed platform admin — check DATABASE_URL and that saas_users exists (run Drizzle push)",
    );
    throw e;
  }
}

/**
 * Ensures a default tenant owner exists in development so the full dashboard is usable
 * without first going through the signup/approval/activation flow.
 */
export async function seedDevTenantOwner(): Promise<void> {
  const isProd = process.env.NODE_ENV === "production";
  const disabled = process.env.SAAS_DISABLE_DEV_DEFAULTS === "1";

  if (isProd || disabled) {
    return;
  }

  try {
    let [tenant] = await db
      .select()
      .from(tenantsTable)
      .where(eq(tenantsTable.name, DEV_DEFAULT_TENANT_NAME));

    if (!tenant) {
      const [created] = await db
        .insert(tenantsTable)
        .values({
          name: DEV_DEFAULT_TENANT_NAME,
          publicBaseUrl: DEV_DEFAULT_PUBLIC_BASE_URL,
        })
        .returning();
      tenant = created;
      logger.info(
        { tenant: DEV_DEFAULT_TENANT_NAME },
        "Seeded default demo tenant for workspace access",
      );
    }

    const [existing] = await db
      .select()
      .from(saasUsersTable)
      .where(eq(saasUsersTable.email, DEV_DEFAULT_OWNER_EMAIL));

    if (existing) {
      if (
        existing.tenantId !== tenant.id ||
        existing.role !== "tenant_owner" ||
        existing.status !== "active" ||
        !verifyPassword(DEV_DEFAULT_OWNER_PASSWORD, existing.passwordHash)
      ) {
        await db
          .update(saasUsersTable)
          .set({
            tenantId: tenant.id,
            role: "tenant_owner",
            status: "active",
            fullName: "Demo Workspace Owner",
            passwordHash: hashPassword(DEV_DEFAULT_OWNER_PASSWORD),
            activationToken: null,
            activationExpiresAt: null,
          })
          .where(eq(saasUsersTable.id, existing.id));
        logger.info(
          { email: DEV_DEFAULT_OWNER_EMAIL },
          "Updated default demo tenant owner credentials",
        );
      }
      return;
    }

    await db.insert(saasUsersTable).values({
      email: DEV_DEFAULT_OWNER_EMAIL,
      passwordHash: hashPassword(DEV_DEFAULT_OWNER_PASSWORD),
      role: "tenant_owner",
      status: "active",
      tenantId: tenant.id,
      fullName: "Demo Workspace Owner",
      activationToken: null,
      activationExpiresAt: null,
    });

    logger.info(
      { email: DEV_DEFAULT_OWNER_EMAIL, tenant: DEV_DEFAULT_TENANT_NAME },
      "Seeded default demo tenant owner",
    );
  } catch (e) {
    logger.error(
      { err: e },
      "Could not seed default demo tenant owner",
    );
    throw e;
  }
}
