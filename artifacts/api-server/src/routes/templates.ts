import { Router, type Request } from "express";
import { db } from "@workspace/db";
import { templatesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router = Router();

function tid(req: Request): number {
  return req.saasUser!.tenantId!;
}

function extractVariables(text: string): string[] {
  const matches = text.match(/\{\{(\w+)\}\}/g) || [];
  return [...new Set(matches.map((m) => m.replace(/\{\{|\}\}/g, "")))];
}

router.get("/templates", async (req, res) => {
  try {
    const tenantId = tid(req);
    const templates = await db
      .select()
      .from(templatesTable)
      .where(eq(templatesTable.tenantId, tenantId))
      .orderBy(templatesTable.createdAt);
    res.json(templates);
  } catch (err) {
    req.log.error({ err }, "Failed to get templates");
    res.status(500).json({ error: "Failed to get templates" });
  }
});

router.post("/templates", async (req, res) => {
  try {
    const tenantId = tid(req);
    const { name, subject, bodyHtml } = req.body;
    if (!name || !subject || !bodyHtml) {
      return res.status(400).json({ error: "name, subject, and bodyHtml are required" });
    }
    const variables = extractVariables(`${subject} ${bodyHtml}`);
    const [template] = await db
      .insert(templatesTable)
      .values({ tenantId, name, subject, bodyHtml, variables })
      .returning();
    res.status(201).json(template);
  } catch (err) {
    req.log.error({ err }, "Failed to create template");
    res.status(500).json({ error: "Failed to create template" });
  }
});

router.get("/templates/:id", async (req, res) => {
  try {
    const tenantId = tid(req);
    const id = parseInt(req.params.id);
    const [template] = await db
      .select()
      .from(templatesTable)
      .where(and(eq(templatesTable.id, id), eq(templatesTable.tenantId, tenantId)));
    if (!template) return res.status(404).json({ error: "Template not found" });
    res.json(template);
  } catch (err) {
    req.log.error({ err }, "Failed to get template");
    res.status(500).json({ error: "Failed to get template" });
  }
});

router.put("/templates/:id", async (req, res) => {
  try {
    const tenantId = tid(req);
    const id = parseInt(req.params.id);
    const { name, subject, bodyHtml } = req.body;
    const variables = extractVariables(`${subject || ""} ${bodyHtml || ""}`);
    const [template] = await db
      .update(templatesTable)
      .set({ name, subject, bodyHtml, variables, updatedAt: new Date() })
      .where(and(eq(templatesTable.id, id), eq(templatesTable.tenantId, tenantId)))
      .returning();
    if (!template) return res.status(404).json({ error: "Template not found" });
    res.json(template);
  } catch (err) {
    req.log.error({ err }, "Failed to update template");
    res.status(500).json({ error: "Failed to update template" });
  }
});

router.delete("/templates/:id", async (req, res) => {
  try {
    const tenantId = tid(req);
    const id = parseInt(req.params.id);
    await db
      .delete(templatesTable)
      .where(and(eq(templatesTable.id, id), eq(templatesTable.tenantId, tenantId)));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete template");
    res.status(500).json({ error: "Failed to delete template" });
  }
});

export default router;
