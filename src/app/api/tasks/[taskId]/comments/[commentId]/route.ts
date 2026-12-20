import { prisma } from "@/lib/prisma";
import { err, handler, ok, requireRole, requireUser } from "@/lib/api";
import { parseId, isPrismaCode } from "@/lib/route-helpers";
import { emit } from "@/lib/events";

export const DELETE = handler(async (_req, { params }) => {
  const userId = await requireUser();
  const { taskId, commentId } = await params;
  const parsedTaskId = parseId(taskId, "task id");
  const parsedCommentId = parseId(commentId, "comment id");
  const comment = await prisma.taskComment.findUnique({ where: { id: parsedCommentId }, select: { authorId: true, task: { select: { column: { select: { projectId: true } } } } } });
  if (!comment || comment.task.column.projectId === undefined) throw err(404, "NOT_FOUND", "Not found");
  const projectId = comment.task.column.projectId;
  const role = await requireRole(projectId, userId, "project:read");
  if (comment.authorId !== userId && role !== "OWNER") throw err(403, "FORBIDDEN", "You cannot delete this comment");
  try { await prisma.taskComment.deleteMany({ where: { id: parsedCommentId, taskId: parsedTaskId } }); }
  catch (e) { if (isPrismaCode(e, "P2025")) throw err(404, "NOT_FOUND", "Not found"); throw e; }
  void emit(projectId, "comment:deleted", { taskId: parsedTaskId, commentId: parsedCommentId });
  return ok({ deleted: true });
});
