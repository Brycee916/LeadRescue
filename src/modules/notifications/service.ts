import type { PGlite } from "@electric-sql/pglite";
import { withUserRls } from "@/modules/db/pglite";

export interface NotificationItem {
  id: string;
  eventType: string;
  summary: string;
  href: string;
  createdAt: string;
  unread: boolean;
}

export async function getNotificationsForUser(
  userId: string,
  businessId: string,
  pgOverride?: PGlite
): Promise<{ items: NotificationItem[]; unreadCount: number }> {
  return withUserRls(
    userId,
    async (tx) => {
      const memRes = await tx.query<{ notifications_read_at: string | null }>(
        `SELECT notifications_read_at FROM public.business_memberships
         WHERE business_id = $1 AND user_id = $2 LIMIT 1;`,
        [businessId, userId]
      );
      const lastReadMs = memRes.rows[0]?.notifications_read_at
        ? new Date(memRes.rows[0].notifications_read_at).getTime()
        : 0;

      const eventsRes = await tx.query<{
        id: string;
        entity_type: string;
        entity_id: string;
        event_type: string;
        summary: string;
        created_at: string;
      }>(
        `SELECT id, entity_type, entity_id, event_type, summary, created_at
         FROM public.activity_events
         WHERE business_id = $1
         ORDER BY created_at DESC
         LIMIT 20;`,
        [businessId]
      );

      const items: NotificationItem[] = eventsRes.rows.map((ev) => {
        let href = "/app";
        if (ev.entity_type === "lead") href = `/app/leads/${ev.entity_id}`;
        else if (ev.entity_type === "conversation") href = `/app/conversations?id=${ev.entity_id}`;
        else if (ev.entity_type === "call") href = "/app/calls";
        else if (ev.entity_type === "team" || ev.entity_type === "business") href = "/app/settings";

        const createdMs = new Date(ev.created_at).getTime();
        return {
          id: ev.id,
          eventType: ev.event_type,
          summary: ev.summary,
          href,
          createdAt: ev.created_at,
          unread: createdMs > lastReadMs,
        };
      });

      const unreadCount = items.filter((i) => i.unread).length;
      return { items, unreadCount };
    },
    pgOverride
  );
}

export async function markNotificationsRead(
  userId: string,
  businessId: string,
  pgOverride?: PGlite
) {
  return withUserRls(
    userId,
    async (tx) => {
      const nowIso = new Date().toISOString();
      await tx.query(
        `UPDATE public.business_memberships
         SET notifications_read_at = $1
         WHERE business_id = $2 AND user_id = $3;`,
        [nowIso, businessId, userId]
      );
      return { readAt: nowIso };
    },
    pgOverride
  );
}
