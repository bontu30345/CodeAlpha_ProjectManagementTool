import { prisma } from "@/lib/prisma";
import { handler, ok, err, requireUser, requireRole } from "@/lib/api";
import { updateTaskSchema } from "@/lib/validators-resources";
import { parseId, readJson, isPrismaCode, TASK_SELECT } from "@/lib/route-helpers";
import { emit } from "@/lib/events";
import { notificationTimeBucket, sendTaskEmail, sendTaskNotification } from "@/lib/task-notifications";
import { isProjectMember } from "@/lib/members";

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
    const result = await prisma.$transaction(async (tx) => {
      if (body.assigneeId) {
        const m = await tx.projectMember.findUnique({ where: { projectId_userId: { projectId, userId: body.assigneeId } }, select: { userId: true } });
        if (!isProjectMember(m ? [m.userId] : [], body.assigneeId)) throw err(422, "ASSIGNEE_NOT_MEMBER", "Assignee must be a member of this project");
      }
      const existing = await tx.taskCard.findUnique({ where: { id: taskId }, select: { assigneeId: true, title: true, dueDate: true } });
      const task = await tx.taskCard.update({
        where: { id: taskId },
        data: {
          title: body.title,
          description: body.description,
          assigneeId: body.assigneeId,
          dueDate: body.dueDate === undefined ? undefined : body.dueDate ? new Date(body.dueDate) : null,
          completedAt: body.completed === undefined ? undefined : body.completed ? new Date() : null,
        },
        select: TASK_SELECT,
      });
      const nextDue = body.dueDate === undefined ? existing?.dueDate?.toISOString() ?? null : body.dueDate ? new Date(body.dueDate).toISOString() : null;
      const previousDue = existing?.dueDate?.toISOString() ?? null;
      const previousAssigneeId = existing?.assigneeId ?? null;
      const assigneeChanged = body.assigneeId !== undefined && body.assigneeId !== previousAssigneeId;
      const recipientId = body.assigneeId ?? null;
      return { task, previousAssigneeId, dueChanged: body.dueDate !== undefined && nextDue !== previousDue, assigneeChanged, recipientId };
    });
    const { task, dueChanged, assigneeChanged, recipientId } = result;
    if (assigneeChanged && recipientId && recipientId !== userId) {
      const reassigned = Boolean(result.previousAssigneeId);
      const notification = await sendTaskNotification({
        recipientId, actorId: userId, projectId, taskId, type: reassigned ? "TASK_REASSIGNED" : "TASK_ASSIGNED",
        message: reassigned ? `You were reassigned to ${task.title}` : `You were assigned to ${task.title}`,
        fingerprint: `assignment:${taskId}:${result.previousAssigneeId ?? "none"}:${recipientId}:${notificationTimeBucket()}`,
        emailSubject: `${reassigned ? "Task reassigned" : "New task assigned"}: ${task.title}`,
      });
      if (notification) void sendTaskEmail(notification, `${reassigned ? "Task reassigned" : "New task assigned"}: ${task.title}`).catch((error) => console.error("Resend email failed", error));
    } else if (assigneeChanged && result.previousAssigneeId && !recipientId) {
      const prior = await prisma.notification.findMany({
        where: { taskId, userId: result.previousAssigneeId, fingerprint: { startsWith: `assignment:${taskId}:` } },
        select: { id: true, fingerprint: true },
      });
      await Promise.all(prior.map((notification) => prisma.notification.update({
        where: { id: notification.id },
        data: { fingerprint: `${notification.fingerprint}:unassigned:${notificationTimeBucket()}` },
      })));
    }
    if (dueChanged && recipientId && recipientId !== userId) {
      const notification = await sendTaskNotification({
        recipientId, actorId: userId, projectId, taskId, type: "TASK_DUE_CHANGED",
        message: `The due date changed for ${task.title}`,
        fingerprint: `due:${taskId}:${body.dueDate ?? "none"}:${notificationTimeBucket()}`,
        emailSubject: `Due date updated: ${task.title}`,
      });
      if (notification) void sendTaskEmail(notification, `Due date updated: ${task.title}`).catch((error) => console.error("Resend email failed", error));
    }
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
