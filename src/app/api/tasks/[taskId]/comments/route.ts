import { prisma } from "@/lib/prisma";
import { commentSchema, idParam } from "@/lib/validators";
import { handler, ok, err, requireUser, requireRole } from "@/lib/api";
import { emit } from "@/lib/events";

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
  const { body } = commentSchema.parse(await req.json().catch(() => { throw err(400, "BAD_JSON", "Malformed JSON"); }));
  const c = await prisma.taskComment.create({ data: { taskId, authorId: userId, body }, select: { id: true, body: true, createdAt: true, author: { select: { id: true, name: true } } } });
  void emit(projectId, "comment:added", { taskId, comment: c });
  return ok(c, 201);
});
