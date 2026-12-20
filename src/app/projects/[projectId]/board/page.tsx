import { notFound, redirect } from "next/navigation";
import { currentUserId } from "@/lib/auth";
import { loadBoard } from "@/lib/board-query";
import { idParam } from "@/lib/validators";
import KanbanBoard from "@/components/KanbanBoard";
import AppHeader from "@/components/AppHeader";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
export const dynamic = "force-dynamic";
export default async function BoardPage({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ task?: string }> }) {
  const { projectId } = await params;
  const { task } = await searchParams;
  const userId = await currentUserId();
  if (!userId) redirect("/login");
  if (!idParam.safeParse(projectId).success) notFound();
  const board = await loadBoard(projectId, userId);
  if (!board) notFound(); // non-member and missing project look identical
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
  if (!user) redirect("/login");
  return (
    <main className="flex min-h-dvh flex-col bg-[#06090e]">
      <AppHeader user={user} breadcrumb={board.name} />
      <div className="px-4 py-6">
      <div className="mb-3 flex justify-end"><Link href={`/projects?drawer=${projectId}`} className="rounded-md border border-[#2a3550] px-3 py-2 text-sm text-slate-300">Members</Link></div>
      <KanbanBoard initial={board} userId={userId} initialOpenId={task} />
      </div>
    </main>
  );
}
