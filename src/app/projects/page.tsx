import { redirect } from "next/navigation";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import ProjectsDashboard from "@/components/ProjectsDashboard";

export const dynamic = "force-dynamic";

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ drawer?: string }> }) {
  const userId = await currentUserId();
  if (!userId) redirect("/login");
  const { drawer } = await searchParams;

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true } });
  if (!user) redirect("/login");

  const projects = await prisma.project.findMany({
    where: { members: { some: { userId } } },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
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
    },
  });

  return (
    <ProjectsDashboard
      user={user}
      projects={projects.map((project) => ({
        id: project.id,
        name: project.name,
        description: project.description,
        createdAt: project.createdAt.toISOString(),
        updatedAt: project.updatedAt.toISOString(),
        role: project.members.find((member) => member.userId === userId)?.role ?? "MEMBER",
        members: project.members.map((member) => ({ id: member.user.id, name: member.user.name, email: member.user.email, role: member.role })),
      }))}
      initialDrawerId={drawer}
    />
  );
}
