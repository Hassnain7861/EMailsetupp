import { Router } from "express";
import { db } from "@workspace/db";
import {
  saasUsersTable,
  signupRequestsTable,
  tenantsTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { hashPassword, verifyPassword } from "../lib/password";
import { hashSessionToken } from "../middleware/auth";
import {
  clearSessionCookie,
  createSession,
  loadSessionUser,
  setSessionCookie,
} from "../middleware/auth";
import { rateLimitMiddleware } from "../lib/rate-limiter";

const router = Router();

// 10 attempts per IP per 15 minutes for login/signup
const authRateLimit = rateLimitMiddleware(10, 15 * 60 * 1000, "auth");

router.post("/auth/signup", authRateLimit, async (req, res) => {
  try {
    const { email, password, fullName, companyName } = req.body ?? {};
    if (!email || !password || !fullName || !companyName) {
      return res.status(400).json({
        error: "email, password, fullName, and companyName are required",
      });
    }
    const em = String(email).trim().toLowerCase();
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }

    const [existingUser] = await db
      .select()
      .from(saasUsersTable)
      .where(eq(saasUsersTable.email, em));
    if (existingUser) {
      return res.status(409).json({ error: "An account with this email already exists" });
    }

    const [pending] = await db
      .select()
      .from(signupRequestsTable)
      .where(
        and(eq(signupRequestsTable.email, em), eq(signupRequestsTable.status, "pending")),
      );
    if (pending) {
      return res.status(409).json({ error: "A signup request is already pending for this email" });
    }

    await db.insert(signupRequestsTable).values({
      email: em,
      passwordHash: hashPassword(String(password)),
      fullName: String(fullName).trim(),
      companyName: String(companyName).trim(),
      status: "pending",
    });

    res.status(201).json({
      message:
        "Signup received. A platform administrator must approve your account before you can activate it.",
    });
  } catch (err) {
    req.log.error({ err }, "Signup failed");
    res.status(500).json({ error: "Signup failed" });
  }
});

router.post("/auth/login", authRateLimit, async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      return res.status(400).json({ error: "email and password are required" });
    }
    const em = String(email).trim().toLowerCase();
    const [user] = await db.select().from(saasUsersTable).where(eq(saasUsersTable.email, em));
    if (!user || !verifyPassword(String(password), user.passwordHash)) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    if (user.status === "pending_activation") {
      return res.status(403).json({
        error: "Account pending activation. Check your email for the activation link.",
      });
    }
    if (user.status !== "active") {
      return res.status(403).json({ error: "Account is not active" });
    }

    const token = await createSession(user.id);
    clearSessionCookie(res);
    setSessionCookie(res, token, 14 * 24 * 60 * 60 * 1000);

    res.json({
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId,
        fullName: user.fullName,
      },
    });
  } catch (err) {
    req.log.error({ err }, "Login failed");
    const expose =
      process.env.NODE_ENV !== "production" && err instanceof Error
        ? err.message
        : undefined;
    res.status(500).json({ error: expose ?? "Login failed" });
  }
});

router.post("/auth/logout", async (req, res) => {
  res.set("Cache-Control", "no-store");
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get("/auth/me", async (req, res) => {
  res.set("Cache-Control", "no-store");
  await loadSessionUser(req);
  const u = req.saasUser;
  if (!u) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  let tenant: {
    id: number;
    name: string;
    publicBaseUrl: string;
  } | null = null;
  if (u.tenantId != null) {
    const [t] = await db
      .select()
      .from(tenantsTable)
      .where(eq(tenantsTable.id, u.tenantId));
    if (t) {
      tenant = {
        id: t.id,
        name: t.name,
        publicBaseUrl: t.publicBaseUrl,
      };
    }
  }

  res.json({
    user: {
      id: u.id,
      email: u.email,
      role: u.role,
      tenantId: u.tenantId,
      fullName: u.fullName,
      status: u.status,
    },
    tenant,
  });
});

router.get("/auth/activate", async (req, res) => {
  try {
    const token = req.query.token;
    if (!token || typeof token !== "string") {
      return res.status(400).json({ error: "token query parameter is required" });
    }

    // Tokens are stored as SHA-256 hashes — hash the incoming token before lookup
    const tokenHash = hashSessionToken(token);
    const [user] = await db
      .select()
      .from(saasUsersTable)
      .where(eq(saasUsersTable.activationToken, tokenHash));

    if (!user || user.role !== "tenant_owner") {
      return res.status(400).json({ error: "Invalid or expired activation link" });
    }
    if (user.activationExpiresAt && user.activationExpiresAt < new Date()) {
      return res.status(400).json({ error: "Activation link has expired" });
    }
    if (user.status === "active") {
      return res.json({ message: "Account is already active", alreadyActive: true });
    }

    await db
      .update(saasUsersTable)
      .set({
        status: "active",
        activationToken: null,
        activationExpiresAt: null,
      })
      .where(eq(saasUsersTable.id, user.id));

    res.json({ message: "Your account is now active. You can sign in." });
  } catch (err) {
    req.log.error({ err }, "Activation failed");
    res.status(500).json({ error: "Activation failed" });
  }
});

export default router;
