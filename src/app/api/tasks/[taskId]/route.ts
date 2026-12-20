import { prisma } from "@/lib/prisma";
import { handler, ok, err, requireUser, requireRole } from "@/lib/api";
import { updateTaskSchema } from "@/lib/validators-resources";
import { parseId, readJson, isPrismaCode, TASK_SELECT } from "@/lib/route-helpers";

async function projectIdOf(taskId: string): Promise<string> {
  const t = await prisma.taskCard.findUnique({ where: { id: taskId }, select: { column: { select: { projectId: true } } } });
  if (!t) throw err(404, "NOT_FOUND", "Not found");
  return t.column.projectId;
}

export const PATCH = handler(async (req, { params }) => {
  const userId = await requireUser();
  const taskId = parseId((await params).taskId, "task id");
  const body = updateTaskSchema.parse(await readJson(req));
  const projectId = await projectIdOf(taskId);
  await requireRole(projectId, userId, "task:write");
  try {
    const task = await prisma.$transaction(async (tx) => {
      if (body.assigneeId) {
        const m = await tx.projectMember.findUnique({ where: { projectId_userId: { projectId, userId: body.assigneeId } }, select: { id: true } });
        if (!m) throw err(422, "ASSIGNEE_NOT_MEMBER", "Assignee must be a member of this project");
      }
      return tx.taskCard.update({ where: { id: taskId }, data: { title: body.title, description: body.description, assigneeId: body.assigneeId }, select: TASK_SELECT });
    });
    return ok(task);
  } catch (e) {
    if (isPrismaCode(e, "P2025")) throw err(404, "NOT_FOUND", "Not found");
    throw e;
  }
});

export const DELETE = handler(async (_req, { params }) => {
  const userId = await requireUser();
  const taskId = parseId((await params).taskId, "task id");
  const projectId = await projectIdOf(taskId);
  await requireRole(projectId, userId, "task:write");
  try { await prisma.taskCard.delete({ where: { id: taskId } }); } // comments cascade
  catch (e) { if (isPrismaCode(e, "P2025")) throw err(404, "NOT_FOUND", "Not found"); throw e; }
  return ok({ deleted: true });
});
