import { prisma } from "@/lib/prisma";
import { idParam } from "@/lib/validators";
import { handler, ok, err, requireUser, requireRole } from "@/lib/api";
import { emit, emitToUser } from "@/lib/events";
import { pickRecipients } from "@/lib/notifications";
import { mentionedMemberIds, sendTaskEmail, sendTaskNotification } from "@/lib/task-notifications";
import { CommentInputError, normalizeCommentBody } from "@/lib/comments";

async function projectOf(taskId: string) {
  const t = await prisma.taskCard.findUnique({ where: { id: taskId }, select: { column: { select: { projectId: true } } } });
  if (!t) throw err(404, "NOT_FOUND", "Not found");
  return t.column.projectId;
}
const tid = async (p: any) => { const r = idParam.safeParse((await p).taskId); if (!r.success) throw err(400, "BAD_ID", "Malformed task id"); return r.data; };

export const GET = handler(async (req, { params }) => {
  const userId = await requireUser(); const taskId = await tid(params);
  await requireRole(await projectOf(taskId), userId, "project:read");
  const u = new URL(req.url);
  const limit = Math.min(Math.max(Number(u.searchParams.get("limit") ?? 20) || 20, 1), 50);
  const cursor = u.searchParams.get("cursor");
  const rows = await prisma.taskComment.findMany({
    where: { taskId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: { id: true, body: true, createdAt: true, author: { select: { id: true, name: true } } }, // no hashes/emails
  });
  const next = rows.length > limit ? rows[limit - 1].id : null;
  return ok({ items: rows.slice(0, limit), nextCursor: next });
});

export const POST = handler(async (req, { params }) => {
  const userId = await requireUser(); const taskId = await tid(params);
  const projectId = await projectOf(taskId);
  await requireRole(projectId, userId, "comment:write");
  const input = await req.json().catch(() => { throw err(400, "BAD_JSON", "Malformed JSON"); }) as { body?: unknown };
  let body: string;
  try { body = normalizeCommentBody(input?.body); }
  catch (e) {
    if (e instanceof CommentInputError) throw err(422, e.code, e.message);
    throw e;
  }
  const { c, notifications, mentionIds, taskTitle } = await prisma.$transaction(async (tx) => {
    const c = await tx.taskComment.create({ data: { taskId, authorId: userId, body }, select: { id: true, body: true, createdAt: true, author: { select: { id: true, name: true } } } });
    const task = await tx.taskCard.findUnique({ where: { id: taskId }, select: { title: true, assigneeId: true } });
    const prior = await tx.taskComment.findMany({ where: { taskId, authorId: { not: userId } }, distinct: ["authorId"], select: { authorId: true } });
    const members = await tx.projectMember.findMany({ where: { projectId }, select: { userId: true, user: { select: { id: true, name: true, email: true } } } });
    const mentionIds = mentionedMemberIds(body, members.map((member) => ({ id: member.user.id, name: member.user.name, email: member.user.email })).filter((member) => member.id !== userId));
    const recipients = pickRecipients({ kind: "COMMENT_ADDED", actorId: userId, assigneeId: task?.assigneeId, priorCommenterIds: prior.map((row) => row.authorId) }).filter((recipientId) => !mentionIds.includes(recipientId));
    const notifications = await Promise.all(recipients.map((recipientId) =>
      tx.notification.create({ data: { userId: recipientId, actorId: userId, projectId, taskId, type: "COMMENT_ADDED", message: `${c.author.name} commented on ${task?.title ?? "a task"}` } }),
    ));
    return { c, notifications, mentionIds, taskTitle: task?.title ?? "a task" };
  });
  for (const notification of notifications) void emitToUser(notification.userId, "notification:created", notification);
  for (const recipientId of mentionIds) {
    const notification = await sendTaskNotification({
      recipientId, actorId: userId, projectId, taskId, type: "TASK_MENTIONED",
      message: `${c.author.name} mentioned you in a comment`,
      fingerprint: `mention:${taskId}:${c.id}:${recipientId}`,
      emailSubject: `${c.author.name} mentioned you in ${taskTitle}`,
    });
    if (notification) void sendTaskEmail(notification, `${c.author.name} mentioned you in ${taskTitle}`).catch((error) => console.error("Resend email failed", error));
  }
  void emit(projectId, "comment:added", { taskId, comment: c });
  return ok(c, 201);
});
