import { Router } from "express";
import { db } from "@workspace/db";
import { trackingEventsTable, leadsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
const router = Router();

const TRACKING_PIXEL = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64",
);

router.get("/track/open/:trackingId", async (req, res) => {
  try {
    const { trackingId } = req.params;

    const [event] = await db
      .select()
      .from(trackingEventsTable)
      .where(
        and(
          eq(trackingEventsTable.trackingId, trackingId),
          eq(trackingEventsTable.type, "sent"),
        ),
      );

    if (event) {
      const openTrackingId = `open_${trackingId}`;
      const [existing] = await db
        .select()
        .from(trackingEventsTable)
        .where(eq(trackingEventsTable.trackingId, openTrackingId));

      if (!existing) {
        await db.insert(trackingEventsTable).values({
          tenantId: event.tenantId,
          trackingId: openTrackingId,
          type: "opened",
          leadId: event.leadId,
          campaignId: event.campaignId,
        });

        const [lead] = await db
          .select()
          .from(leadsTable)
          .where(and(eq(leadsTable.id, event.leadId), eq(leadsTable.tenantId, event.tenantId)));

        if (lead && lead.status !== "clicked") {
          await db
            .update(leadsTable)
            .set({ status: "opened" })
            .where(and(eq(leadsTable.id, event.leadId), eq(leadsTable.tenantId, event.tenantId)));
        }
      }
    }

    res.set({
      "Content-Type": "image/gif",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      Pragma: "no-cache",
      Expires: "0",
    });
    res.send(TRACKING_PIXEL);
  } catch (err) {
    req.log?.error?.({ err }, "Tracking pixel error");
    res.set("Content-Type", "image/gif");
    res.send(TRACKING_PIXEL);
  }
});

router.get("/track/click/:trackingId", async (req, res) => {
  try {
    const { trackingId } = req.params;
    const { url } = req.query;

    const [event] = await db
      .select()
      .from(trackingEventsTable)
      .where(
        and(
          eq(trackingEventsTable.trackingId, trackingId),
          eq(trackingEventsTable.type, "sent"),
        ),
      );

    if (event) {
      const clickTrackingId = `click_${trackingId}_${Date.now()}`;
      await db.insert(trackingEventsTable).values({
        tenantId: event.tenantId,
        trackingId: clickTrackingId,
        type: "clicked",
        leadId: event.leadId,
        campaignId: event.campaignId,
        metadata: { url: url as string },
      });

      await db
        .update(leadsTable)
        .set({ status: "clicked" })
        .where(and(eq(leadsTable.id, event.leadId), eq(leadsTable.tenantId, event.tenantId)));
    }

    if (url && typeof url === "string") {
      res.redirect(url);
    } else {
      res.status(400).send("Missing URL");
    }
  } catch (err) {
    req.log?.error?.({ err }, "Click tracking error");
    const { url } = req.query;
    if (url && typeof url === "string") {
      res.redirect(url);
    } else {
      res.status(400).send("Missing URL");
    }
  }
});

export default router;
