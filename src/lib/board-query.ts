import { prisma } from "./prisma";
import type { Board } from "@/types/board";
import { TASKS_PER_COLUMN } from "./board-limits";
/** Server-side initial read; null for missing project OR non-member (caller renders 404). */
export async function loadBoard(projectId: string, userId: string): Promise<Board | null> {
  const m = await prisma.projectMember.findUnique({ where: { projectId_userId: { projectId, userId } }, select: { role: true } });
  if (!m) return null;
  const p = await prisma.project.findUnique({ where: { id: projectId }, select: { id: true, slug: true, name: true, description: true, members: { orderBy: { id: "asc" }, select: { role: true, user: { select: { id: true, name: true } } } }, columns: {
    where: { archivedAt: null }, orderBy: { position: "asc" },
    select: { id: true, name: true, position: true, _count: { select: { tasks: true } }, tasks: { orderBy: { position: "asc" }, take: TASKS_PER_COLUMN,
      select: { id: true, columnId: true, title: true, description: true, position: true, version: true, createdAt: true, dueDate: true, completedAt: true,
        assignee: { select: { id: true, name: true } }, _count: { select: { comments: true } } } } } } } });
  return p ? {
    ...p,
    columns: p.columns.map((column) => ({
      ...column,
      taskCount: column._count.tasks,
      tasks: column.tasks.map((task) => ({
        ...task,
        createdAt: task.createdAt.toISOString(),
        dueDate: task.dueDate?.toISOString() ?? null,
        completedAt: task.completedAt?.toISOString() ?? null,
      })),
    })),
    members: p.members.map((member) => ({ id: member.user.id, name: member.user.name, role: member.role })),
    myRole: m.role,
  } : null;
}
