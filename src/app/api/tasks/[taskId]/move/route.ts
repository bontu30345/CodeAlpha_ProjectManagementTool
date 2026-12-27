import { prisma } from "@/lib/prisma";
import { moveSchema, idParam } from "@/lib/validators";
import { handler, ok, err, requireUser, requireRole } from "@/lib/api";
import { positionBetween, rebalance } from "@/lib/ordering";
import { emit } from "@/lib/events";

export const PATCH = handler(async (req, { params }) => {
  const userId = await requireUser();
  const taskId = idParam.safeParse((await params).taskId);
  if (!taskId.success) throw err(400, "BAD_ID", "Malformed task id");
  const body = moveSchema.parse(await req.json().catch(() => { throw err(400, "BAD_JSON", "Malformed JSON"); }));

  // projectId is derived from the DB, never from the client.
  const task = await prisma.taskCard.findUnique({ where: { id: taskId.data }, select: { id: true, version: true, column: { select: { projectId: true } } } });
  if (!task) throw err(404, "NOT_FOUND", "Not found");
  const projectId = task.column.projectId;
  await requireRole(projectId, userId, "task:write");

  const result = await prisma.$transaction(async (tx) => {
    const target = await tx.boardColumn.findUnique({ where: { id: body.columnId }, select: { projectId: true, archivedAt: true } });
    if (!target || target.projectId !== projectId) throw err(404, "COLUMN_NOT_FOUND", "Target column not found");
    if (target.archivedAt) throw err(409, "COLUMN_ARCHIVED", "That column was archived. Refresh the board.");
    const activeColumns = await tx.boardColumn.findMany({ where: { projectId, archivedAt: null }, orderBy: { position: "asc" }, select: { id: true } });
    const doneColumnId = activeColumns.at(-1)?.id;
    const completedAt = body.columnId === doneColumnId ? new Date() : null;

    // Siblings in the target column, excluding the moving card.
    const sibs = await tx.taskCard.findMany({ where: { columnId: body.columnId, id: { not: task.id } }, orderBy: { position: "asc" }, select: { id: true, position: true } });
    let idx = 0;
    if (body.afterTaskId) {
      const i = sibs.findIndex((s) => s.id === body.afterTaskId);
      if (i < 0) throw err(409, "ANCHOR_MOVED", "Neighbouring card changed. Refresh the board.");
      idx = i + 1;
    }
    let pos = positionBetween(sibs[idx - 1]?.position ?? null, sibs[idx]?.position ?? null);
    if (pos === null) { // gaps exhausted: re-space siblings inside the same transaction
      const order = sibs.map((s) => s.id); order.splice(idx, 0, task.id);
      const map = rebalance(order);
      for (const s of sibs) await tx.taskCard.update({ where: { id: s.id }, data: { position: map.get(s.id)! } });
      pos = map.get(task.id)!;
    }
    // Optimistic concurrency: a concurrent move bumped `version` => 409, client refetches.
    const upd = await tx.taskCard.updateMany({ where: { id: task.id, version: body.expectedVersion }, data: { columnId: body.columnId, position: pos, completedAt, version: { increment: 1 } } });
    if (upd.count === 0) throw err(409, "STALE_VERSION", "Someone else moved this card. Board refreshed.");
    return { id: task.id, columnId: body.columnId, position: pos, version: body.expectedVersion + 1 };
  });

  void emit(projectId, "card:moved", { ...result, by: userId }); // after commit, never awaited for correctness
  return ok(result);
});
