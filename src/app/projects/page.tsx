import { redirect } from "next/navigation";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import ProjectsDashboard from "@/components/ProjectsDashboard";
import type { Metadata } from "next";
import { isDone } from "@/lib/task-state";

export const metadata: Metadata = { title: "Projects | CodeAlpha" };

export const dynamic = "force-dynamic";

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ drawer?: string; invite?: string; tab?: string; create?: string }> }) {
  const userId = await currentUserId();
  if (!userId) redirect("/login");
  const { drawer, invite, tab, create } = await searchParams;

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true } });
  if (!user) redirect("/login");

  const projects = await prisma.project.findMany({
    where: { members: { some: { userId } } },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      createdAt: true,
      updatedAt: true,
      members: {
        select: {
          role: true,
          userId: true,
          user: { select: { id: true, name: true, email: true } },
        },
      },
      columns: { where: { archivedAt: null }, select: { id: true, name: true, position: true } },
    },
  });

  const projectIds = projects.map((project) => project.id);
  const tasks = projectIds.length
    ? await prisma.taskCard.findMany({ where: { column: { projectId: { in: projectIds } } }, select: { id: true, columnId: true, assigneeId: true, completedAt: true } })
    : [];
  const columnProject = new Map(projects.flatMap((project) => project.columns.map((column) => [column.id, project.id] as const)));
  const projectCardCounts = new Map(projectIds.map((id) => [id, { total: 0, assigned: 0, done: 0 }]));
  for (const task of tasks) {
    const projectId = columnProject.get(task.columnId);
    if (!projectId) continue;
    const project = projects.find((item) => item.id === projectId)!;
    const column = project.columns.find((item) => item.id === task.columnId);
    const counts = projectCardCounts.get(projectId)!;
    counts.total++;
    if (task.assigneeId === userId && !isDone(task, column ? { id: column.id, position: column.position, archivedAt: null } : undefined, project.columns.map((item) => ({ id: item.id, position: item.position, archivedAt: null })))) counts.assigned++;
    if (isDone(task, column ? { id: column.id, position: column.position, archivedAt: null } : undefined, project.columns.map((item) => ({ id: item.id, position: item.position, archivedAt: null })))) counts.done++;
  }

  return (
    <ProjectsDashboard
      user={user}
      projects={projects.map((project) => ({
        id: project.id,
        slug: project.slug,
        name: project.name,
        description: project.description,
        createdAt: project.createdAt.toISOString(),
        updatedAt: project.updatedAt.toISOString(),
        role: project.members.find((member) => member.userId === userId)?.role ?? "MEMBER",
        members: project.members.map((member) => ({ id: member.user.id, name: member.user.name, email: member.user.email, role: member.role })),
        cardCount: projectCardCounts.get(project.id)?.total ?? 0,
        assignedCount: projectCardCounts.get(project.id)?.assigned ?? 0,
        progress: (projectCardCounts.get(project.id)?.total ?? 0) > 0
          ? (projectCardCounts.get(project.id)?.done ?? 0) / (projectCardCounts.get(project.id)?.total ?? 1)
          : 0,
      }))}
      initialDrawerId={drawer}
      initialInvite={invite === "1"}
      initialTab={tab === "settings" ? "settings" : "members"}
      initialCreate={create === "1"}
    />
  );
}
