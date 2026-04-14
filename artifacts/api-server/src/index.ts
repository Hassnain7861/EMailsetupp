import app from "./app";
import { logger } from "./lib/logger";
import {
  ensureSaasSchemaReady,
  seedDevTenantOwner,
  seedPlatformAdmin,
} from "./seed";

// In production, require explicit admin credentials (no dev defaults)
if (process.env.NODE_ENV === "production") {
  const missingAdminCreds =
    !process.env.SAAS_ADMIN_EMAIL?.trim() || !process.env.SAAS_ADMIN_PASSWORD?.trim();
  const allowDefault = process.env.SAAS_ALLOW_DEFAULT_ADMIN === "1";
  if (missingAdminCreds && !allowDefault) {
    throw new Error(
      "Production requires SAAS_ADMIN_EMAIL and SAAS_ADMIN_PASSWORD to be set. " +
      "Set SAAS_ALLOW_DEFAULT_ADMIN=1 only if you explicitly accept using dev defaults.",
    );
  }
}

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function main(): Promise<void> {
  await ensureSaasSchemaReady();
  await seedPlatformAdmin();
  await seedDevTenantOwner();
  logger.info("SaaS seed check completed");

  app.listen(port, () => {
    logger.info({ port }, "Server listening");
  });
}

main().catch((err) => {
  logger.error({ err }, "Server failed to start (seed or listen)");
  process.exit(1);
});
