import { Router, type Request } from "express";
import { db } from "@workspace/db";
import { campaignsTable, leadsTable, sendersTable, trackingEventsTable, sendLogsTable } from "@workspace/db";
import { eq, and, count, sql } from "drizzle-orm";

const router = Router();

function tid(req: Request): number {
  return req.saasUser!.tenantId!;
}

/** Rate as percentage 0–100 (one decimal place), clamped so UI never exceeds 100%. */
function pctRate(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  const pct = (numerator / denominator) * 100;
  const clamped = Math.min(100, Math.max(0, pct));
  return Math.round(clamped * 10) / 10;
}

router.get("/analytics/summary", async (req, res) => {
  try {
    const tenantId = tid(req);
    const [campaignCount] = await db
      .select({ count: count() })
      .from(campaignsTable)
      .where(eq(campaignsTable.tenantId, tenantId));
    const [leadCount] = await db
      .select({ count: count() })
      .from(leadsTable)
      .where(eq(leadsTable.tenantId, tenantId));
    const [senderCount] = await db
      .select({ count: count() })
      .from(sendersTable)
      .where(and(eq(sendersTable.isActive, true), eq(sendersTable.tenantId, tenantId)));

    const [openCount] = await db
      .select({ count: count() })
      .from(trackingEventsTable)
      .where(and(eq(trackingEventsTable.type, "opened"), eq(trackingEventsTable.tenantId, tenantId)));
    const [clickCount] = await db
      .select({ count: count() })
      .from(trackingEventsTable)
      .where(and(eq(trackingEventsTable.type, "clicked"), eq(trackingEventsTable.tenantId, tenantId)));
    const [sentCount] = await db
      .select({ count: count() })
      .from(trackingEventsTable)
      .where(and(eq(trackingEventsTable.type, "sent"), eq(trackingEventsTable.tenantId, tenantId)));

    const totalSent = Number(sentCount?.count ?? 0);
    const totalOpens = Number(openCount?.count ?? 0);
    const totalClicks = Number(clickCount?.count ?? 0);

    const avgOpenRate = pctRate(totalOpens, totalSent);
    const avgClickRate = pctRate(totalClicks, totalSent);

    res.json({
      totalCampaigns: Number(campaignCount?.count ?? 0),
      totalLeads: Number(leadCount?.count ?? 0),
      totalSent,
      totalOpens,
      totalClicks,
      avgOpenRate,
      avgClickRate,
      activeSenders: Number(senderCount?.count ?? 0),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get analytics summary");
    res.status(500).json({ error: "Failed to get analytics summary" });
  }
});

router.get("/analytics/campaigns/:id", async (req, res) => {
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
    const openRate = pctRate(opens, campaign.sent);
    const clickRate = pctRate(clicks, campaign.sent);

    const sendLog = await db
      .select()
      .from(sendLogsTable)
      .where(and(eq(sendLogsTable.campaignId, id), eq(sendLogsTable.tenantId, tenantId)))
      .orderBy(sendLogsTable.sentAt);

    res.json({
      campaignId: id,
      name: campaign.name,
      sent: campaign.sent,
      opens,
      clicks,
      failed: campaign.failed,
      openRate,
      clickRate,
      sendLog: sendLog.map((log) => ({
        id: log.id,
        leadEmail: log.leadEmail,
        senderEmail: log.senderEmail,
        templateId: log.templateId,
        templateName: log.templateName,
        status: log.status,
        errorMessage: log.errorMessage,
        sentAt: log.sentAt,
      })),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get campaign analytics");
    res.status(500).json({ error: "Failed to get campaign analytics" });
  }
});

router.get("/analytics/recent-activity", async (req, res) => {
  try {
    const tenantId = tid(req);
    const events = await db
      .select({
        id: trackingEventsTable.id,
        type: trackingEventsTable.type,
        leadEmail: leadsTable.email,
        campaignName: campaignsTable.name,
        metadata: trackingEventsTable.metadata,
        createdAt: trackingEventsTable.createdAt,
      })
      .from(trackingEventsTable)
      .leftJoin(leadsTable, eq(trackingEventsTable.leadId, leadsTable.id))
      .leftJoin(campaignsTable, eq(trackingEventsTable.campaignId, campaignsTable.id))
      .where(eq(trackingEventsTable.tenantId, tenantId))
      .orderBy(sql`${trackingEventsTable.createdAt} DESC`)
      .limit(50);

    res.json(
      events.map((e) => ({
        ...e,
        leadEmail: e.leadEmail ?? "unknown",
        campaignName: e.campaignName ?? "Unknown",
      })),
    );
  } catch (err) {
    req.log.error({ err }, "Failed to get recent activity");
    res.status(500).json({ error: "Failed to get recent activity" });
  }
});

export default router;
