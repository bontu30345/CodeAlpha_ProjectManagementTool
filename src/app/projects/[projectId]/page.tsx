import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const project = await prisma.project.findFirst({ where: { OR: [{ id: projectId }, { slug: projectId }] }, select: { slug: true } });
  redirect(project ? `/projects/${project.slug}/board` : `/projects/${projectId}/board`);
}
