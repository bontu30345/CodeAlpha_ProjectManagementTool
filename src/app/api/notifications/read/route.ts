import { prisma } from "@/lib/prisma";
import { err, handler, ok, requireUser } from "@/lib/api";

export const PATCH = handler(async (req) => {
  const userId = await requireUser();
  const body = await req.json().catch(() => { throw err(400, "BAD_JSON", "Malformed JSON"); });
  if (body?.all === true) {
    await prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
    return ok({ updated: true });
  }
  if (!Array.isArray(body?.ids) || body.ids.some((id: unknown) => typeof id !== "string")) {
    throw err(422, "VALIDATION_ERROR", "Provide ids or all");
  }
  await prisma.notification.updateMany({ where: { userId, id: { in: body.ids } }, data: { readAt: new Date() } });
  return ok({ updated: true });
});
