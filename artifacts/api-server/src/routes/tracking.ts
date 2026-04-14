import { Router } from "express";
import { db } from "@workspace/db";
import { trackingEventsTable, leadsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { checkRateLimit } from "../lib/rate-limiter";

const router = Router();

const TRACKING_PIXEL = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64",
);

/** Allow at most 5 open-tracking hits per trackingId per hour (bot/spam guard). */
const OPEN_LIMIT = 5;
const OPEN_WINDOW_MS = 60 * 60 * 1000;

/** Allow at most 20 click-tracking hits per trackingId per hour. */
const CLICK_LIMIT = 20;
const CLICK_WINDOW_MS = 60 * 60 * 1000;

/** Validate that a URL is safe to redirect to (http/https only). */
function isSafeUrl(raw: unknown): raw is string {
  if (!raw || typeof raw !== "string") return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

router.get("/track/open/:trackingId", async (req, res) => {
  const sendPixel = () => {
    res.set({
      "Content-Type": "image/gif",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      Pragma: "no-cache",
      Expires: "0",
    });
    res.send(TRACKING_PIXEL);
  };

  try {
    const { trackingId } = req.params;

    // Rate-limit per trackingId to prevent event spam
    if (!checkRateLimit(`open:${trackingId}`, OPEN_LIMIT, OPEN_WINDOW_MS)) {
      return sendPixel();
    }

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

    sendPixel();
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

    // Validate redirect URL before doing anything else — prevents open redirect
    if (!isSafeUrl(url)) {
      res.status(400).send("Invalid or missing URL");
      return;
    }

    // Rate-limit per trackingId
    if (!checkRateLimit(`click:${trackingId}`, CLICK_LIMIT, CLICK_WINDOW_MS)) {
      res.redirect(url);
      return;
    }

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

    res.redirect(url);
  } catch (err) {
    req.log?.error?.({ err }, "Click tracking error");
    const { url } = req.query;
    if (isSafeUrl(url)) {
      res.redirect(url);
    } else {
      res.status(400).send("Invalid or missing URL");
    }
  }
});

export default router;
