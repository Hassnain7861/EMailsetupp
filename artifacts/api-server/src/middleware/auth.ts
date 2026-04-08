import { createHash } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { db } from "@workspace/db";
import { saasSessionsTable, saasUsersTable, tenantsTable } from "@workspace/db";
import { eq, and, gt } from "drizzle-orm";
import { randomToken } from "../lib/password";

const COOKIE = "bm_session";

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionCookieName(): string {
  return COOKIE;
}

export async function loadSessionUser(req: Request): Promise<void> {
  const raw = req.cookies?.[COOKIE];
  if (!raw || typeof raw !== "string") return;

  const tokenHash = hashSessionToken(raw);
  const [row] = await db
    .select({
      user: saasUsersTable,
    })
    .from(saasSessionsTable)
    .innerJoin(saasUsersTable, eq(saasSessionsTable.userId, saasUsersTable.id))
    .where(
      and(
        eq(saasSessionsTable.tokenHash, tokenHash),
        gt(saasSessionsTable.expiresAt, new Date()),
      ),
    )
    .limit(1);

  if (!row) return;

  req.saasUser = {
    id: row.user.id,
    email: row.user.email,
    role: row.user.role,
    status: row.user.status,
    tenantId: row.user.tenantId,
    fullName: row.user.fullName,
  };
}

export function requireSession(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  void loadSessionUser(req).then(() => {
    if (!req.saasUser) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    next();
  });
}

export function requireTenantOwner(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  void loadSessionUser(req).then(async () => {
    const u = req.saasUser;
    if (!u) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    if (u.status !== "active") {
      res.status(403).json({ error: "Account not active. Complete activation first." });
      return;
    }
    if (u.role === "platform_admin" && u.tenantId == null) {
      const [firstTenant] = await db.select().from(tenantsTable).limit(1);
      if (firstTenant) {
        req.saasUser!.tenantId = firstTenant.id;
      } else {
        res.status(403).json({ error: "No tenant exists yet. Create one from the admin panel first." });
        return;
      }
    }
    if (u.tenantId == null) {
      res.status(403).json({ error: "Tenant account required" });
      return;
    }
    next();
  });
}

export function requirePlatformAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  void loadSessionUser(req).then(() => {
    const u = req.saasUser;
    if (!u) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    if (u.role !== "platform_admin") {
      res.status(403).json({ error: "Admin only" });
      return;
    }
    if (u.status !== "active") {
      res.status(403).json({ error: "Account not active" });
      return;
    }
    next();
  });
}

export function setSessionCookie(res: Response, token: string, maxAgeMs: number): void {
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: maxAgeMs,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(COOKIE, { path: "/" });
}

export async function createSession(userId: number): Promise<string> {
  const raw = randomToken(32);
  const tokenHash = hashSessionToken(raw);
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  await db.insert(saasSessionsTable).values({
    userId,
    tokenHash,
    expiresAt,
  });
  return raw;
}
