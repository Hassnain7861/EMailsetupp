import { Router } from "express";
import { db } from "@workspace/db";
import {
  signupRequestsTable,
  saasUsersTable,
  tenantsTable,
} from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { hashPassword } from "../lib/password";
import { randomToken } from "../lib/password";
import { normalizePublicBaseUrl, requestPublicBaseUrl } from "../lib/public-url";
import { requirePlatformAdmin, hashSessionToken } from "../middleware/auth";

const router = Router();

router.get("/admin/signups", requirePlatformAdmin, async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(signupRequestsTable)
      .where(eq(signupRequestsTable.status, "pending"))
      .orderBy(desc(signupRequestsTable.createdAt));
    res.json(rows);
  } catch (err) {
    req.log.error({ err }, "Failed to list signups");
    res.status(500).json({ error: "Failed to list signups" });
  }
});

router.post("/admin/signups/:id/approve", requirePlatformAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [reqRow] = await db
      .select()
      .from(signupRequestsTable)
      .where(and(eq(signupRequestsTable.id, id), eq(signupRequestsTable.status, "pending")));

    if (!reqRow) {
      return res.status(404).json({ error: "Pending signup not found" });
    }

    let publicBase: string;
    try {
      publicBase = normalizePublicBaseUrl(
        (req.body?.publicBaseUrl as string) || requestPublicBaseUrl(req),
      );
    } catch (e: unknown) {
      return res.status(400).json({
        error: e instanceof Error ? e.message : "Invalid publicBaseUrl",
      });
    }

    const activationTokenRaw = randomToken(24);
    const activationToken = hashSessionToken(activationTokenRaw); // store hash, send raw in URL
    const activationExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const [tenant] = await db
      .insert(tenantsTable)
      .values({
        name: reqRow.companyName,
        publicBaseUrl: publicBase,
      })
      .returning();

    if (!tenant) {
      return res.status(500).json({ error: "Failed to create tenant" });
    }

    await db.insert(saasUsersTable).values({
      tenantId: tenant.id,
      email: reqRow.email,
      passwordHash: reqRow.passwordHash,
      role: "tenant_owner",
      status: "pending_activation",
      fullName: reqRow.fullName,
      activationToken,
      activationExpiresAt,
    });

    await db
      .update(signupRequestsTable)
      .set({ status: "approved" })
      .where(eq(signupRequestsTable.id, id));

    const appOrigin =
      process.env.APP_PUBLIC_WEB_ORIGIN?.replace(/\/+$/, "") ||
      "http://localhost:5173";
    const activationUrl = `${appOrigin}${process.env.BASE_PATH === "/" ? "" : process.env.BASE_PATH || ""}/activate?token=${activationTokenRaw}`;

    const apiActivate = `${publicBase}/api/auth/activate?token=${activationTokenRaw}`;

    res.json({
      message: "Tenant created. User must open the activation link to enable login.",
      tenantId: tenant.id,
      activationUrl,
      apiActivateUrl: apiActivate,
      note: "Email tracking uses the tenant public base URL. Set APP_PUBLIC_URL on the API so defaults are correct.",
    });
  } catch (err) {
    req.log.error({ err }, "Approve failed");
    res.status(500).json({ error: "Failed to approve signup" });
  }
});

router.post("/admin/signups/:id/reject", requirePlatformAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [updated] = await db
      .update(signupRequestsTable)
      .set({ status: "rejected" })
      .where(and(eq(signupRequestsTable.id, id), eq(signupRequestsTable.status, "pending")))
      .returning();
    if (!updated) {
      return res.status(404).json({ error: "Pending signup not found" });
    }
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Reject failed");
    res.status(500).json({ error: "Failed to reject signup" });
  }
});

router.get("/admin/users", requirePlatformAdmin, async (req, res) => {
  try {
    const users = await db
      .select({
        id: saasUsersTable.id,
        email: saasUsersTable.email,
        fullName: saasUsersTable.fullName,
        role: saasUsersTable.role,
        status: saasUsersTable.status,
        tenantId: saasUsersTable.tenantId,
        activationToken: saasUsersTable.activationToken,
        activationExpiresAt: saasUsersTable.activationExpiresAt,
        createdAt: saasUsersTable.createdAt,
      })
      .from(saasUsersTable)
      .orderBy(desc(saasUsersTable.createdAt));

    const appOrigin =
      process.env.APP_PUBLIC_WEB_ORIGIN?.replace(/\/+$/, "") ||
      "http://localhost:5173";
    const basePath =
      process.env.BASE_PATH === "/" ? "" : process.env.BASE_PATH || "";

    const enriched = users.map((u) => ({
      ...u,
      activationUrl:
        u.status === "pending_activation" && u.activationToken
          ? `${appOrigin}${basePath}/activate?token=${u.activationToken}`
          : null,
      activationToken: undefined,
    }));

    res.json(enriched);
  } catch (err) {
    req.log.error({ err }, "Failed to list users");
    res.status(500).json({ error: "Failed to list users" });
  }
});

router.post("/admin/users", requirePlatformAdmin, async (req, res) => {
  try {
    const { email, password, fullName, companyName } = req.body ?? {};
    if (!email || !password || !fullName || !companyName) {
      return res
        .status(400)
        .json({ error: "email, password, fullName, and companyName are required" });
    }
    const em = String(email).trim().toLowerCase();
    if (String(password).length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }

    const [existing] = await db
      .select()
      .from(saasUsersTable)
      .where(eq(saasUsersTable.email, em));
    if (existing) {
      return res.status(409).json({ error: "A user with this email already exists" });
    }

    let publicBase: string;
    try {
      publicBase = normalizePublicBaseUrl(
        (req.body?.publicBaseUrl as string) || requestPublicBaseUrl(req),
      );
    } catch (e: unknown) {
      return res.status(400).json({
        error: e instanceof Error ? e.message : "Invalid publicBaseUrl",
      });
    }

    const activationTokenRaw = randomToken(24);
    const activationToken = hashSessionToken(activationTokenRaw); // store hash, send raw in URL
    const activationExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const [tenant] = await db
      .insert(tenantsTable)
      .values({ name: String(companyName).trim(), publicBaseUrl: publicBase })
      .returning();

    if (!tenant) {
      return res.status(500).json({ error: "Failed to create tenant" });
    }

    await db.insert(saasUsersTable).values({
      tenantId: tenant.id,
      email: em,
      passwordHash: hashPassword(String(password)),
      role: "tenant_owner",
      status: "pending_activation",
      fullName: String(fullName).trim(),
      activationToken,
      activationExpiresAt,
    });

    const appOrigin =
      process.env.APP_PUBLIC_WEB_ORIGIN?.replace(/\/+$/, "") ||
      "http://localhost:5173";
    const activationUrl = `${appOrigin}${process.env.BASE_PATH === "/" ? "" : process.env.BASE_PATH || ""}/activate?token=${activationTokenRaw}`;

    res.status(201).json({
      message: "User registered. Share the activation link to enable login.",
      tenantId: tenant.id,
      activationUrl,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to register user");
    res.status(500).json({ error: "Failed to register user" });
  }
});

export default router;
