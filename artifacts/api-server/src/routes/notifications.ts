import { Router, type IRouter } from "express";
import { eq, and, isNull, desc, count } from "drizzle-orm";
import { db, notificationsTable } from "@workspace/db";
import {
  ListNotificationsQueryParams,
  ListNotificationsResponse,
  GetUnreadCountResponse,
  MarkAllReadResponse,
  MarkNotificationReadResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/session";

const router: IRouter = Router();

function notifDto(n: typeof notificationsTable.$inferSelect) {
  return {
    id: n.id,
    userId: n.userId,
    type: n.type,
    title: n.title,
    body: n.body,
    readAt: n.readAt,
    createdAt: n.createdAt,
  };
}

router.get("/admin/notifications", requireAuth, async (req, res): Promise<void> => {
  const parsed = ListNotificationsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const userId = req.user!.id;
  const unreadOnly = parsed.data.unreadOnly ?? false;

  const rows = await db
    .select()
    .from(notificationsTable)
    .where(
      unreadOnly
        ? and(eq(notificationsTable.userId, userId), isNull(notificationsTable.readAt))
        : eq(notificationsTable.userId, userId),
    )
    .orderBy(desc(notificationsTable.createdAt));

  res.json(ListNotificationsResponse.parse(rows.map(notifDto)));
});

router.get("/admin/notifications/unread-count", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const [row] = await db
    .select({ value: count() })
    .from(notificationsTable)
    .where(and(eq(notificationsTable.userId, userId), isNull(notificationsTable.readAt)));

  res.json(GetUnreadCountResponse.parse({ count: row?.value ?? 0 }));
});

router.post("/admin/notifications/read-all", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  await db
    .update(notificationsTable)
    .set({ readAt: new Date() })
    .where(and(eq(notificationsTable.userId, userId), isNull(notificationsTable.readAt)));

  res.json(MarkAllReadResponse.parse({ ok: true }));
});

router.post("/admin/notifications/:id/read", requireAuth, async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!id) {
    res.status(400).json({ error: "Missing notification id" });
    return;
  }
  const userId = req.user!.id;
  const [existing] = await db
    .select()
    .from(notificationsTable)
    .where(and(eq(notificationsTable.id, id), eq(notificationsTable.userId, userId)));
  if (!existing) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const [updated] = await db
    .update(notificationsTable)
    .set({ readAt: new Date() })
    .where(eq(notificationsTable.id, id))
    .returning();

  res.json(MarkNotificationReadResponse.parse(notifDto(updated)));
});

export default router;
