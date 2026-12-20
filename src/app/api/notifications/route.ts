import { prisma } from "@/lib/prisma";
import { err, handler, ok, requireUser } from "@/lib/api";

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
  const unreadCount = await prisma.notification.count({ where: { userId, readAt: null } });
  return ok({ items, unreadCount, nextCursor: hasMore ? items[items.length - 1]?.id ?? null : null });
});
