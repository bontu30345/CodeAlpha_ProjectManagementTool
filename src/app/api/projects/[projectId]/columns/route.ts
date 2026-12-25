import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { err, handler, ok, requireRole, requireUser } from "@/lib/api";
import { parseId, readJson } from "@/lib/route-helpers";
import { emit } from "@/lib/events";

const schema = z.object({ name: z.string().trim().min(1).max(100) });

export const POST = handler(async (req, { params }) => {
  const userId = await requireUser();
  const projectId = parseId((await params).projectId, "project id");
  await requireRole(projectId, userId, "task:write");
  const { name } = schema.parse(await readJson(req));
  const column = await prisma.$transaction(async (tx) => {
    const last = await tx.boardColumn.aggregate({ where: { projectId, archivedAt: null }, _max: { position: true } });
    return tx.boardColumn.create({ data: { projectId, name, position: (last._max.position ?? 0) + 1024 } });
  });
  void emit(projectId, "board:updated", { columnId: column.id });
  return ok(column, 201);
});
