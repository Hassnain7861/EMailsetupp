import { Router, type Request } from "express";
import { db } from "@workspace/db";
import { leadsTable, trackingEventsTable, campaignsTable } from "@workspace/db";
import { eq, and, sql, ilike, or } from "drizzle-orm";

const router = Router();

function tid(req: Request): number {
  return req.saasUser!.tenantId!;
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

router.get("/leads", async (req, res) => {
  try {
    const tenantId = tid(req);
    const { campaignId, status, search } = req.query;

    const conditions = [eq(leadsTable.tenantId, tenantId)];
    if (campaignId) conditions.push(eq(leadsTable.campaignId, parseInt(campaignId as string)));
    if (status) conditions.push(eq(leadsTable.status, status as any));
    if (search) {
      conditions.push(
        or(
          ilike(leadsTable.email, `%${search}%`),
          ilike(leadsTable.name, `%${search}%`),
        )!,
      );
    }

    const leads = await db
      .select()
      .from(leadsTable)
      .where(and(...conditions))
      .orderBy(leadsTable.createdAt);

    res.json(leads);
  } catch (err) {
    req.log.error({ err }, "Failed to get leads");
    res.status(500).json({ error: "Failed to get leads" });
  }
});

router.post("/leads", async (req, res) => {
  try {
    const tenantId = tid(req);
    const { email, name, customFields = {} } = req.body;
    if (!email || !name) {
      return res.status(400).json({ error: "email and name are required" });
    }
    const [lead] = await db
      .insert(leadsTable)
      .values({ tenantId, email, name, customFields })
      .returning();
    res.status(201).json(lead);
  } catch (err) {
    req.log.error({ err }, "Failed to create lead");
    res.status(500).json({ error: "Failed to create lead" });
  }
});

router.post("/leads/import", async (req, res) => {
  try {
    const tenantId = tid(req);
    const { csvText, campaignId } = req.body;
    if (!csvText) return res.status(400).json({ error: "csvText is required" });

    const lines = csvText.trim().split("\n").filter(Boolean);
    if (lines.length < 2) {
      return res.json({ imported: 0, skipped: 0, errors: ["CSV must have at least a header row and one data row"] });
    }

    const headers = parseCSVLine(lines[0]).map((h: string) => h.toLowerCase());
    const emailIdx = headers.indexOf("email");
    const nameIdx = headers.indexOf("name");

    if (emailIdx === -1) {
      return res.json({ imported: 0, skipped: 0, errors: ["CSV must have an 'email' column"] });
    }

    const errors: string[] = [];
    let imported = 0;
    let skipped = 0;

    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]);
      const email = values[emailIdx];
      if (!email || !email.includes("@")) {
        errors.push(`Row ${i + 1}: invalid email "${email}"`);
        skipped++;
        continue;
      }

      const name = nameIdx !== -1 ? values[nameIdx] : email.split("@")[0];
      const customFields: Record<string, string> = {};
      headers.forEach((h: string, idx: number) => {
        if (h !== "email" && h !== "name" && values[idx]) {
          customFields[h] = values[idx];
        }
      });

      try {
        const inserted = await db
          .insert(leadsTable)
          .values({
            tenantId,
            email,
            name: name || email.split("@")[0],
            customFields,
            campaignId: campaignId || null,
          })
          .onConflictDoNothing({ target: [leadsTable.tenantId, leadsTable.email] })
          .returning({ id: leadsTable.id });
        if (inserted.length) imported++;
        else skipped++;
      } catch {
        skipped++;
      }
    }

    res.json({ imported, skipped, errors });
  } catch (err) {
    req.log.error({ err }, "Failed to import leads");
    res.status(500).json({ error: "Failed to import leads" });
  }
});

router.get("/leads/:id", async (req, res) => {
  try {
    const tenantId = tid(req);
    const id = parseInt(req.params.id);
    const [lead] = await db
      .select()
      .from(leadsTable)
      .where(and(eq(leadsTable.id, id), eq(leadsTable.tenantId, tenantId)));
    if (!lead) return res.status(404).json({ error: "Lead not found" });

    const rawActivity = await db
      .select({
        id: trackingEventsTable.id,
        type: trackingEventsTable.type,
        leadEmail: sql<string>`${lead.email}`,
        campaignName: campaignsTable.name,
        metadata: trackingEventsTable.metadata,
        createdAt: trackingEventsTable.createdAt,
      })
      .from(trackingEventsTable)
      .leftJoin(campaignsTable, eq(trackingEventsTable.campaignId, campaignsTable.id))
      .where(and(eq(trackingEventsTable.leadId, id), eq(trackingEventsTable.tenantId, tenantId)))
      .orderBy(trackingEventsTable.createdAt);

    const activity = rawActivity.map((a) => ({ ...a, campaignName: a.campaignName ?? "Unknown" }));

    res.json({ ...lead, activity });
  } catch (err) {
    req.log.error({ err }, "Failed to get lead");
    res.status(500).json({ error: "Failed to get lead" });
  }
});

router.delete("/leads/:id", async (req, res) => {
  try {
    const tenantId = tid(req);
    const id = parseInt(req.params.id);
    await db
      .delete(leadsTable)
      .where(and(eq(leadsTable.id, id), eq(leadsTable.tenantId, tenantId)));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete lead");
    res.status(500).json({ error: "Failed to delete lead" });
  }
});

export default router;
