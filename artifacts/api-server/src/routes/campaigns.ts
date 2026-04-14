import { Router, type Request } from "express";
import { db } from "@workspace/db";
import {
  campaignsTable,
  leadsTable,
  sendersTable,
  templatesTable,
  trackingEventsTable,
  sendLogsTable,
  tenantsTable,
} from "@workspace/db";
import { eq, and, sql, count, inArray } from "drizzle-orm";
import nodemailer from "nodemailer";
import { decryptSecret } from "../lib/crypto";
import { v4 as uuidv4 } from "uuid";
import { requestPublicBaseUrl, resolvePublicBaseUrl } from "../lib/public-url";

const router = Router();

function tid(req: Request): number {
  return req.saasUser!.tenantId!;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function personalizeTemplate(
  template: string,
  lead: { name: string; email: string; customFields: Record<string, string> },
): string {
  let result = template;
  result = result.replace(/\{\{name\}\}/gi, escapeHtml(lead.name));
  result = result.replace(/\{\{email\}\}/gi, escapeHtml(lead.email));
  for (const [key, value] of Object.entries(lead.customFields)) {
    result = result.replace(
      new RegExp(`\\{\\{${escapeRegExp(key)}\\}\\}`, "gi"),
      escapeHtml(String(value ?? "")),
    );
  }
  return result;
}

function injectTracking(html: string, trackingId: string, baseUrl: string): string {
  const normalizedBase = baseUrl.replace(/\/+$/, "");

  const pixelUrl = `${normalizedBase}/api/track/open/${trackingId}`;
  const pixel = `<img src="${pixelUrl}" width="1" height="1" alt="" border="0" style="height:1px!important;width:1px!important;border:0!important;margin:0!important;padding:0!important" />`;

  const tracked = html.replace(
    /(<a\s[^>]*?)href\s*=\s*(["'])(.*?)\2/gi,
    (_match, before, quote, url) => {
      if (/^(mailto:|tel:|#|javascript:)/i.test(url.trim())) {
        return `${before}href=${quote}${url}${quote}`;
      }
      const clickUrl = `${normalizedBase}/api/track/click/${trackingId}?url=${encodeURIComponent(url)}`;
      return `${before}href=${quote}${clickUrl}${quote}`;
    },
  );

  if (/<\/body>/i.test(tracked)) {
    return tracked.replace(/<\/body>/i, `${pixel}</body>`);
  }
  return tracked + pixel;
}

router.get("/campaigns", async (req, res) => {
  try {
    const tenantId = tid(req);
    const campaigns = await db
      .select()
      .from(campaignsTable)
      .where(eq(campaignsTable.tenantId, tenantId))
      .orderBy(campaignsTable.createdAt);
    res.json(campaigns);
  } catch (err) {
    req.log.error({ err }, "Failed to get campaigns");
    res.status(500).json({ error: "Failed to get campaigns" });
  }
});

router.post("/campaigns", async (req, res) => {
  try {
    const tenantId = tid(req);
    const { name, subject, templateId } = req.body;
    if (!name || !subject) {
      return res.status(400).json({ error: "name and subject are required" });
    }
    const [campaign] = await db
      .insert(campaignsTable)
      .values({ tenantId, name, subject, templateId: templateId || null })
      .returning();
    res.status(201).json(campaign);
  } catch (err) {
    req.log.error({ err }, "Failed to create campaign");
    res.status(500).json({ error: "Failed to create campaign" });
  }
});

router.get("/campaigns/:id", async (req, res) => {
  try {
    const tenantId = tid(req);
    const id = parseInt(req.params.id);
    const [campaign] = await db
      .select()
      .from(campaignsTable)
      .where(and(eq(campaignsTable.id, id), eq(campaignsTable.tenantId, tenantId)));
    if (!campaign) return res.status(404).json({ error: "Campaign not found" });

    const [openCount] = await db
      .select({ count: count() })
      .from(trackingEventsTable)
      .where(
        and(
          eq(trackingEventsTable.campaignId, id),
          eq(trackingEventsTable.type, "opened"),
          eq(trackingEventsTable.tenantId, tenantId),
        ),
      );
    const [clickCount] = await db
      .select({ count: count() })
      .from(trackingEventsTable)
      .where(
        and(
          eq(trackingEventsTable.campaignId, id),
          eq(trackingEventsTable.type, "clicked"),
          eq(trackingEventsTable.tenantId, tenantId),
        ),
      );

    const opens = Number(openCount?.count ?? 0);
    const clicks = Number(clickCount?.count ?? 0);
    const openRate = campaign.sent > 0 ? (opens / campaign.sent) * 100 : 0;
    const clickRate = campaign.sent > 0 ? (clicks / campaign.sent) * 100 : 0;

    res.json({
      ...campaign,
      opens,
      clicks,
      openRate: Math.round(openRate * 10) / 10,
      clickRate: Math.round(clickRate * 10) / 10,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get campaign");
    res.status(500).json({ error: "Failed to get campaign" });
  }
});

router.post("/campaigns/:id/send", async (req, res) => {
  try {
    const tenantId = tid(req);
    const campaignId = parseInt(req.params.id);
    let { templateIds, templateId, leadIds, delayMs = 2000 } = req.body;

    if (!templateIds || templateIds.length === 0) {
      if (templateId) {
        templateIds = [templateId];
      } else {
        return res.status(400).json({ error: "templateIds is required" });
      }
    }

    const [campaign] = await db
      .select()
      .from(campaignsTable)
      .where(and(eq(campaignsTable.id, campaignId), eq(campaignsTable.tenantId, tenantId)));
    if (!campaign) return res.status(404).json({ error: "Campaign not found" });

    const templates = await db
      .select()
      .from(templatesTable)
      .where(and(inArray(templatesTable.id, templateIds), eq(templatesTable.tenantId, tenantId)));
    if (templates.length === 0) return res.status(404).json({ error: "No templates found" });
    if (templates.length !== templateIds.length) {
      return res.status(400).json({ error: "One or more templates are invalid for this account" });
    }

    const leadConds = [eq(leadsTable.tenantId, tenantId)];
    if (leadIds && leadIds.length > 0) {
      leadConds.push(inArray(leadsTable.id, leadIds));
    } else {
      leadConds.push(eq(leadsTable.status, "pending"));
    }

    const leads = await db.select().from(leadsTable).where(and(...leadConds));

    if (leads.length === 0) {
      return res.json({ queued: 0, message: "No leads to send to" });
    }

    const senders = await db
      .select()
      .from(sendersTable)
      .where(and(eq(sendersTable.isActive, true), eq(sendersTable.tenantId, tenantId)));
    if (senders.length === 0) {
      return res.status(400).json({ error: "No active sender accounts configured" });
    }

    const [tenantRow] = await db.select().from(tenantsTable).where(eq(tenantsTable.id, tenantId));
    const baseUrl = resolvePublicBaseUrl(
      tenantRow?.publicBaseUrl,
      requestPublicBaseUrl(req),
    );

    await db
      .update(campaignsTable)
      .set({ status: "sending", totalLeads: leads.length })
      .where(and(eq(campaignsTable.id, campaignId), eq(campaignsTable.tenantId, tenantId)));

    res.json({
      queued: leads.length,
      message: `Sending campaign to ${leads.length} leads using ${templates.length} template(s) and ${senders.length} sender(s)`,
    });

    setImmediate(async () => {
      try {
        let senderIndex = 0;
        let templateIndex = 0;
        let sendCount = 0;
        let failCount = 0;
        const senderSendCounts: Record<number, number> = {};
        for (const sender of senders) {
          senderSendCounts[sender.id] = sender.sentToday;
        }

        for (const lead of leads) {
          const template = templates[templateIndex % templates.length];
          templateIndex++;

          let attempts = 0;
          let sender = senders[senderIndex % senders.length];
          while ((senderSendCounts[sender.id] || 0) >= sender.dailyLimit && attempts < senders.length) {
            senderIndex++;
            attempts++;
            sender = senders[senderIndex % senders.length];
          }
          if (attempts >= senders.length) {
            req.log.warn("All senders have hit their daily limit");
            break;
          }

          const trackingId = uuidv4();
          const personalizedSubject = personalizeTemplate(template.subject, {
            name: lead.name,
            email: lead.email,
            customFields: lead.customFields as Record<string, string>,
          });
          let personalizedBody = personalizeTemplate(template.bodyHtml, {
            name: lead.name,
            email: lead.email,
            customFields: lead.customFields as Record<string, string>,
          });
          personalizedBody = injectTracking(personalizedBody, trackingId, baseUrl);

          try {
            const transporter = nodemailer.createTransport({
              service: "gmail",
              auth: { user: sender.email, pass: decryptSecret(sender.appPassword) },
            });

            await transporter.sendMail({
              from: `"${sender.name}" <${sender.email}>`,
              to: lead.email,
              subject: personalizedSubject,
              html: personalizedBody,
            });

            senderSendCounts[sender.id] = (senderSendCounts[sender.id] || 0) + 1;
            sendCount++;

            await db.insert(trackingEventsTable).values({
              tenantId,
              trackingId,
              type: "sent",
              leadId: lead.id,
              campaignId,
            });

            await db.insert(sendLogsTable).values({
              tenantId,
              campaignId,
              leadId: lead.id,
              leadEmail: lead.email,
              senderId: sender.id,
              senderEmail: sender.email,
              templateId: template.id,
              templateName: template.name,
              status: "success",
            });

            await db
              .update(leadsTable)
              .set({ status: "sent", campaignId })
              .where(and(eq(leadsTable.id, lead.id), eq(leadsTable.tenantId, tenantId)));
            await db
              .update(sendersTable)
              .set({ sentToday: sql`${sendersTable.sentToday} + 1` })
              .where(and(eq(sendersTable.id, sender.id), eq(sendersTable.tenantId, tenantId)));
          } catch (err: any) {
            failCount++;
            req.log.error({ err, leadEmail: lead.email }, "Failed to send email");

            await db.insert(sendLogsTable).values({
              tenantId,
              campaignId,
              leadId: lead.id,
              leadEmail: lead.email,
              senderId: sender.id,
              senderEmail: sender.email,
              templateId: template.id,
              templateName: template.name,
              status: "failed",
              errorMessage: err.message,
            });

            await db
              .update(leadsTable)
              .set({ status: "failed" })
              .where(and(eq(leadsTable.id, lead.id), eq(leadsTable.tenantId, tenantId)));
          }

          await db
            .update(campaignsTable)
            .set({ sent: sendCount, failed: failCount })
            .where(and(eq(campaignsTable.id, campaignId), eq(campaignsTable.tenantId, tenantId)));

          if (leads.indexOf(lead) < leads.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, delayMs));
          }
        }

        await db
          .update(campaignsTable)
          .set({
            status: "completed",
            sent: sendCount,
            failed: failCount,
            completedAt: new Date(),
          })
          .where(and(eq(campaignsTable.id, campaignId), eq(campaignsTable.tenantId, tenantId)));
      } catch (err) {
        req.log.error({ err }, "Unhandled error in campaign send background task");
        await db
          .update(campaignsTable)
          .set({ status: "completed" })
          .where(and(eq(campaignsTable.id, campaignId), eq(campaignsTable.tenantId, tenantId)));
      }
    });
  } catch (err) {
    req.log.error({ err }, "Failed to initiate campaign send");
    res.status(500).json({ error: "Failed to send campaign" });
  }
});

export default router;
