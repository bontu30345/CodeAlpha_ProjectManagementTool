import { prisma } from "@/lib/prisma";
import { handler, ok, err, requireUser, requireRole } from "@/lib/api";
import { updateProjectSchema } from "@/lib/validators-resources";
import { parseId, readJson, isPrismaCode, TASK_SELECT } from "@/lib/route-helpers";
import { TASKS_PER_COLUMN } from "@/lib/board-limits";

export const GET = handler(async (_req, { params }) => {
  const userId = await requireUser();
  const projectId = parseId((await params).projectId, "project id");
  const role = await requireRole(projectId, userId, "project:read"); // 404 for non-members
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true, slug: true, name: true, description: true, createdAt: true,
      members: { orderBy: { id: "asc" }, select: { role: true, user: { select: { id: true, name: true } } } },
      columns: {
        where: { archivedAt: null }, orderBy: { position: "asc" },
        select: {
          id: true, name: true, position: true,
          tasks: { orderBy: { position: "asc" }, take: TASKS_PER_COLUMN, select: { ...TASK_SELECT, _count: { select: { comments: true } } } },
          _count: { select: { tasks: true } },
        },
      },
    },
  });
  if (!project) throw err(404, "NOT_FOUND", "Not found");
  return ok({
    ...project,
    columns: project.columns.map((column) => ({ ...column, taskCount: column._count.tasks })),
    members: project.members.map((member) => ({ id: member.user.id, name: member.user.name, role: member.role })),
    myRole: role,
  });
});

export const PATCH = handler(async (req, { params }) => {
  const userId = await requireUser();
  const projectId = parseId((await params).projectId, "project id");
  const data = updateProjectSchema.parse(await readJson(req));
  await requireRole(projectId, userId, "member:manage"); // owner-only (permissions.ts has no rename action)
  try {
    return ok(await prisma.project.update({ where: { id: projectId }, data, select: { id: true, name: true, description: true, createdAt: true, updatedAt: true } }));
  } catch (e) { if (isPrismaCode(e, "P2025")) throw err(404, "NOT_FOUND", "Not found"); throw e; }
});

export const DELETE = handler(async (_req, { params }) => {
  const userId = await requireUser();
  const projectId = parseId((await params).projectId, "project id");
  await requireRole(projectId, userId, "project:delete");
  try {
    await prisma.project.delete({ where: { id: projectId } });
    return ok({ deleted: true });
  } catch (e) {
    if (isPrismaCode(e, "P2025")) throw err(404, "NOT_FOUND", "Not found");
    throw e;
  }
});
