import app from "./app";
import { logger } from "./lib/logger";
import {
  ensureSaasSchemaReady,
  seedDevTenantOwner,
  seedPlatformAdmin,
} from "./seed";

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
