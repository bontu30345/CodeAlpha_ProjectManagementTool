import { prisma } from "@/lib/prisma";
import { handler, ok, err, requireUser, requireRole } from "@/lib/api";
import { createTaskSchema } from "@/lib/validators-resources";
import { readJson, TASK_SELECT } from "@/lib/route-helpers";
import { GAP } from "@/lib/ordering";
import { emit } from "@/lib/events";
import { notificationTimeBucket, sendTaskEmail, sendTaskNotification } from "@/lib/task-notifications";

export const POST = handler(async (req) => {
  const userId = await requireUser();
  const body = createTaskSchema.parse(await readJson(req));
  const column = await prisma.boardColumn.findUnique({ where: { id: body.columnId }, select: { projectId: true } });
  if (!column) throw err(404, "NOT_FOUND", "Not found");
  const projectId = column.projectId; // derived from DB, never from the client
  await requireRole(projectId, userId, "task:write");

  const task = await prisma.$transaction(async (tx) => {
    const col = await tx.boardColumn.findUnique({ where: { id: body.columnId }, select: { archivedAt: true } });
    if (!col) throw err(404, "NOT_FOUND", "Not found");
    if (col.archivedAt) throw err(409, "COLUMN_ARCHIVED", "That column was archived. Refresh the board.");
    if (body.assigneeId) {
      const m = await tx.projectMember.findUnique({ where: { projectId_userId: { projectId, userId: body.assigneeId } }, select: { id: true } });
      if (!m) throw err(422, "ASSIGNEE_NOT_MEMBER", "Assignee must be a member of this project");
    }
    const last = await tx.taskCard.findFirst({ where: { columnId: body.columnId }, orderBy: { position: "desc" }, select: { position: true } });
    return tx.taskCard.create({
      data: { columnId: body.columnId, title: body.title, description: body.description, assigneeId: body.assigneeId ?? null, position: (last?.position ?? 0) + GAP },
      select: TASK_SELECT,
    });
  });
  if (body.assigneeId && body.assigneeId !== userId) {
    const notification = await sendTaskNotification({
      recipientId: body.assigneeId, actorId: userId, projectId, taskId: task.id, type: "TASK_ASSIGNED",
      message: `You were assigned to ${task.title}`,
      fingerprint: `assignment:${task.id}:none:${body.assigneeId}:${notificationTimeBucket()}`,
      emailSubject: `New task assigned: ${task.title}`,
    });
    if (notification) void sendTaskEmail(notification, `New task assigned: ${task.title}`).catch((error) => console.error("Resend email failed", error));
  }
  void emit(projectId, "card:created", { task, by: userId });
  return ok(task, 201);
});
