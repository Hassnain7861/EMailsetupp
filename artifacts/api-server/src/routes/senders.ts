import { Router, type Request } from "express";
import { db } from "@workspace/db";
import { sendersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import nodemailer from "nodemailer";
import { encryptSecret, decryptSecret } from "../lib/crypto";

const router = Router();

function normalizeDailyLimit(raw: unknown): number {
  if (raw === undefined || raw === null || raw === "") {
    return 30;
  }
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) {
    return 30;
  }
  return Math.trunc(n);
}

function isPgUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

function tenantId(req: Request): number {
  return req.saasUser!.tenantId!;
}

router.get("/senders", async (req, res) => {
  try {
    const tid = tenantId(req);
    const senders = await db
      .select()
      .from(sendersTable)
      .where(eq(sendersTable.tenantId, tid))
      .orderBy(sendersTable.createdAt);
    res.json(senders.map((s) => ({ ...s, appPassword: undefined })));
  } catch (err) {
    req.log.error({ err }, "Failed to get senders");
    res.status(500).json({ error: "Failed to get senders" });
  }
});

router.post("/senders", async (req, res) => {
  try {
    const tid = tenantId(req);
    const { name, email, appPassword } = req.body ?? {};
    const dailyLimit = normalizeDailyLimit(req.body?.dailyLimit);
    if (!name || !email || !appPassword) {
      return res.status(400).json({ error: "name, email, and appPassword are required" });
    }
    if (dailyLimit < 1 || dailyLimit > 2000) {
      return res.status(400).json({ error: "dailyLimit must be between 1 and 2000" });
    }
    const [sender] = await db
      .insert(sendersTable)
      .values({
        tenantId: tid,
        name: String(name).trim(),
        email: String(email).trim(),
        appPassword: encryptSecret(String(appPassword)),
        dailyLimit,
      })
      .returning();
    res.status(201).json({ ...sender, appPassword: undefined });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return res.status(409).json({ error: "A sender with this email already exists" });
    }
    req.log.error({ err }, "Failed to create sender");
    res.status(500).json({ error: "Failed to create sender" });
  }
});

router.post("/senders/bulk", async (req, res) => {
  try {
    const tid = tenantId(req);
    const { senders } = req.body ?? {};
    if (!Array.isArray(senders) || senders.length === 0) {
      return res.status(400).json({ error: "senders array is required and must not be empty" });
    }
    if (senders.length > 50) {
      return res.status(400).json({ error: "Maximum 50 senders per bulk request" });
    }

    const results: { email: string; success: boolean; error?: string }[] = [];

    for (const s of senders) {
      const { name, email, appPassword } = s ?? {};
      const dailyLimit = normalizeDailyLimit(s?.dailyLimit);
      if (!name || !email || !appPassword) {
        results.push({ email: email || "unknown", success: false, error: "name, email, and appPassword are required" });
        continue;
      }
      if (dailyLimit < 1 || dailyLimit > 2000) {
        results.push({ email, success: false, error: "dailyLimit must be between 1 and 2000" });
        continue;
      }
      try {
        await db
          .insert(sendersTable)
          .values({
            tenantId: tid,
            name: String(name).trim(),
            email: String(email).trim(),
            appPassword: encryptSecret(String(appPassword)),
            dailyLimit,
          });
        results.push({ email, success: true });
      } catch (err) {
        if (isPgUniqueViolation(err)) {
          results.push({ email, success: false, error: "Duplicate email" });
        } else {
          results.push({ email, success: false, error: "Database error" });
        }
      }
    }

    const added = results.filter((r) => r.success).length;
    const failed = results.filter((r) => !r.success).length;
    res.status(201).json({ added, failed, results });
  } catch (err) {
    req.log.error({ err }, "Failed to bulk add senders");
    res.status(500).json({ error: "Failed to bulk add senders" });
  }
});

router.delete("/senders/:id", async (req, res) => {
  try {
    const tid = tenantId(req);
    const id = parseInt(req.params.id);
    await db
      .delete(sendersTable)
      .where(and(eq(sendersTable.id, id), eq(sendersTable.tenantId, tid)));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete sender");
    res.status(500).json({ error: "Failed to delete sender" });
  }
});

router.post("/senders/reset-daily", async (req, res) => {
  try {
    const tid = tenantId(req);
    await db
      .update(sendersTable)
      .set({ sentToday: 0 })
      .where(eq(sendersTable.tenantId, tid));
    res.json({ message: "Daily send counts reset for all senders" });
  } catch (err) {
    req.log.error({ err }, "Failed to reset daily counts");
    res.status(500).json({ error: "Failed to reset daily counts" });
  }
});

router.post("/senders/:id/test", async (req, res) => {
  try {
    const tid = tenantId(req);
    const id = parseInt(req.params.id);
    const [sender] = await db
      .select()
      .from(sendersTable)
      .where(and(eq(sendersTable.id, id), eq(sendersTable.tenantId, tid)));
    if (!sender) return res.status(404).json({ error: "Sender not found" });

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: sender.email, pass: decryptSecret(sender.appPassword) },
    });

    await transporter.verify();
    res.json({ success: true, message: `SMTP connection verified for ${sender.email}` });
  } catch (err: any) {
    res.json({ success: false, message: err.message || "Connection failed" });
  }
});

export default router;
