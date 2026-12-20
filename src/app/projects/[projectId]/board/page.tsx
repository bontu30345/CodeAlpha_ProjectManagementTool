import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUserId } from "@/lib/auth";
import { loadBoard } from "@/lib/board-query";
import { idParam } from "@/lib/validators";
import KanbanBoard from "@/components/KanbanBoard";
import LogoutButton from "@/components/LogoutButton";
export const dynamic = "force-dynamic";
export default async function BoardPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const userId = await currentUserId();
  if (!userId) redirect("/login");
  if (!idParam.safeParse(projectId).success) notFound();
  const board = await loadBoard(projectId, userId);
  if (!board) notFound(); // non-member and missing project look identical
  return (
    <main className="flex min-h-screen flex-col px-4 py-6">
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Link href="/projects" className="text-sm text-slate-400 hover:text-slate-200">Projects</Link><h1 className="text-xl font-semibold text-slate-100">{board.name}</h1></div>
        <div className="flex items-center gap-3">
          <Link href={`/projects?drawer=${projectId}`} aria-label="Project settings" className="text-slate-400 hover:text-[#71e5aa]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6" /></svg>
          </Link>
          <LogoutButton />
        </div>
      </header>
      <KanbanBoard initial={board} userId={userId} />
    </main>
  );
}
