import { prisma } from "@/lib/prisma";
import { handler, ok, err, requireUser, requireRole } from "@/lib/api";
import { updateTaskSchema } from "@/lib/validators-resources";
import { parseId, readJson, isPrismaCode, TASK_SELECT } from "@/lib/route-helpers";
import { emit, emitToUser } from "@/lib/events";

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
      const existing = await tx.taskCard.findUnique({ where: { id: taskId }, select: { assigneeId: true, title: true } });
      const task = await tx.taskCard.update({ where: { id: taskId }, data: { title: body.title, description: body.description, assigneeId: body.assigneeId }, select: TASK_SELECT });
      if (body.assigneeId !== undefined && body.assigneeId !== existing?.assigneeId && body.assigneeId && body.assigneeId !== userId) {
        const notification = await tx.notification.create({
          data: { userId: body.assigneeId, actorId: userId, projectId, taskId, type: "TASK_ASSIGNED", message: `You were assigned to ${task.title}` },
        });
        void emitToUser(body.assigneeId, "notification:created", notification);
      }
      return task;
    });
    void emit(projectId, "card:updated", { taskId, task });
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
  void emit(projectId, "card:deleted", { taskId });
  return ok({ deleted: true });
});
