import { redirect } from "next/navigation";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import ProjectsDashboard from "@/components/ProjectsDashboard";
import type { Metadata } from "next";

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
      columns: { where: { archivedAt: null }, select: { id: true, position: true } },
    },
  });

  const projectIds = projects.map((project) => project.id);
  const cardGroups = projectIds.length
    ? await prisma.taskCard.groupBy({
        by: ["columnId", "assigneeId"],
        where: { column: { projectId: { in: projectIds } } },
        _count: { _all: true },
      })
    : [];

  const columnProject = new Map(projects.flatMap((project) => project.columns.map((column) => [column.id, project.id] as const)));
  const projectCardCounts = new Map(projectIds.map((id) => [id, { total: 0, assigned: 0, last: 0 }]));
  for (const group of cardGroups) {
    const projectId = columnProject.get(group.columnId);
    if (!projectId) continue;
    const counts = projectCardCounts.get(projectId)!;
    counts.total += group._count._all;
    if (group.assigneeId === userId) counts.assigned += group._count._all;
  }
  for (const project of projects) {
    const lastColumn = [...project.columns].sort((a, b) => b.position - a.position)[0];
    if (lastColumn) {
      const counts = projectCardCounts.get(project.id)!;
      counts.last = cardGroups
        .filter((group) => group.columnId === lastColumn.id)
        .reduce((sum, group) => sum + group._count._all, 0);
      counts.assigned = cardGroups
        .filter((group) => group.assigneeId === userId && columnProject.get(group.columnId) === project.id && group.columnId !== lastColumn.id)
        .reduce((sum, group) => sum + group._count._all, 0);
    }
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
          ? (projectCardCounts.get(project.id)?.last ?? 0) / (projectCardCounts.get(project.id)?.total ?? 1)
          : 0,
      }))}
      initialDrawerId={drawer}
      initialInvite={invite === "1"}
      initialTab={tab === "settings" ? "settings" : "members"}
      initialCreate={create === "1"}
    />
  );
}
