import { Router } from "express";
import { db } from "@workspace/db";
import { tenantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  normalizePublicBaseUrl,
  requestPublicBaseUrl,
  resolvePublicBaseUrl,
} from "../lib/public-url";
import { requireTenantOwner } from "../middleware/auth";

const router = Router();

router.get("/tenant/settings", requireTenantOwner, async (req, res) => {
  try {
    const tid = req.saasUser!.tenantId!;
    const [t] = await db.select().from(tenantsTable).where(eq(tenantsTable.id, tid));
    if (!t) return res.status(404).json({ error: "Tenant not found" });
    const detectedBase = requestPublicBaseUrl(req);
    const effectiveBase = resolvePublicBaseUrl(t.publicBaseUrl, detectedBase);
    res.json({
      name: t.name,
      publicBaseUrl: effectiveBase,
      trackingNote:
        effectiveBase === detectedBase
          ? "Tracking URL auto-detected from the current API origin. Set a public HTTPS domain here later for production if needed."
          : "This URL must point to this API server (where /api/track/* is served). Use your public HTTPS domain in production.",
    });
  } catch (err) {
    req.log.error({ err }, "tenant settings get");
    res.status(500).json({ error: "Failed to load settings" });
  }
});

router.patch("/tenant/settings", requireTenantOwner, async (req, res) => {
  try {
    const tid = req.saasUser!.tenantId!;
    const { publicBaseUrl } = req.body ?? {};
    let normalized: string;
    if (!publicBaseUrl || typeof publicBaseUrl !== "string" || publicBaseUrl.trim() === "") {
      normalized = requestPublicBaseUrl(req);
    } else {
      try {
        normalized = normalizePublicBaseUrl(publicBaseUrl);
      } catch (e: unknown) {
        return res.status(400).json({
          error: e instanceof Error ? e.message : "Invalid URL",
        });
      }
    }
    const [t] = await db
      .update(tenantsTable)
      .set({ publicBaseUrl: normalized })
      .where(eq(tenantsTable.id, tid))
      .returning();
    if (!t) return res.status(404).json({ error: "Tenant not found" });
    res.json({
      name: t.name,
      publicBaseUrl: t.publicBaseUrl,
    });
  } catch (err) {
    req.log.error({ err }, "tenant settings patch");
    res.status(500).json({ error: "Failed to update settings" });
  }
});

export default router;
