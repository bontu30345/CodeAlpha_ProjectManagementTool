import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { err, handler, ok, requireRole, requireUser } from "@/lib/api";
import { parseId, readJson, isPrismaCode } from "@/lib/route-helpers";
import { emit } from "@/lib/events";

const schema = z.object({ name: z.string().trim().min(1).max(100).optional(), archived: z.boolean().optional() }).refine((v) => v.name !== undefined || v.archived !== undefined);

export const PATCH = handler(async (req, { params }) => {
  const userId = await requireUser();
  const columnId = parseId((await params).columnId, "column id");
  const column = await prisma.boardColumn.findUnique({ where: { id: columnId }, select: { projectId: true } });
  if (!column) throw err(404, "NOT_FOUND", "Not found");
  await requireRole(column.projectId, userId, "task:write");
  const body = schema.parse(await readJson(req));
  try {
    const updated = await prisma.boardColumn.update({ where: { id: columnId }, data: { name: body.name, archivedAt: body.archived ? new Date() : body.archived === false ? null : undefined } });
    void emit(column.projectId, "board:updated", { columnId });
    return ok(updated);
  } catch (e) { if (isPrismaCode(e, "P2025")) throw err(404, "NOT_FOUND", "Not found"); throw e; }
});

export const DELETE = handler(async (_req, { params }) => {
  const userId = await requireUser();
  const columnId = parseId((await params).columnId, "column id");
  const column = await prisma.boardColumn.findUnique({ where: { id: columnId }, select: { projectId: true } });
  if (!column) throw err(404, "NOT_FOUND", "Not found");
  await requireRole(column.projectId, userId, "task:write");
  await prisma.boardColumn.update({ where: { id: columnId }, data: { archivedAt: new Date() } });
  void emit(column.projectId, "board:updated", { columnId });
  return ok({ archived: true });
});
