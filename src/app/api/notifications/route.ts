import { prisma } from "@/lib/prisma";
import { handler, ok, requireUser } from "@/lib/api";
import { visibleNotificationsToUser } from "@/lib/notifications";

export const GET = handler(async (req) => {
  const userId = await requireUser();
  const url = new URL(req.url);
  const cursor = url.searchParams.get("cursor");
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 20) || 20, 1), 50);
  const rows = await prisma.notification.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit);
  const itemsVisible = visibleNotificationsToUser(items, userId);
  // Preserve the API's unread total for this session (including items beyond the page).
  const unreadTotal = await prisma.notification.count({ where: { userId, actorId: { not: userId }, readAt: null } });
  return ok({ items: itemsVisible, unreadCount: unreadTotal, nextCursor: hasMore ? items[items.length - 1]?.id ?? null : null });
});
