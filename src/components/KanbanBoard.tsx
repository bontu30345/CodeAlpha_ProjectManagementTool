"use client";
import { useCallback, useRef, useState } from "react";
import { api, ApiClientError } from "@/lib/client-api";
import { afterIdFor, moveLocal } from "@/lib/board-state";
import { useProjectSocket } from "@/hooks/useProjectSocket";
import type { Board, Comment, Task } from "@/types/board";
import BoardColumn from "./BoardColumn";
import TaskDetailModal from "./TaskDetailModal";
import { useToast } from "./Toast";

type Moved = { id: string; columnId: string; position: number; version: number };
const mapTasks = (b: Board, fn: (t: Task) => Task): Board => ({ ...b, columns: b.columns.map((c) => ({ ...c, tasks: c.tasks.map(fn) })) });

export default function KanbanBoard({ initial, userId, initialOpenId }: { initial: Board; userId: string; initialOpenId?: string }) {
  const toast = useToast();
  const [board, setBoard] = useState(initial);
  const boardRef = useRef(board); boardRef.current = board;
  const [openId, setOpenId] = useState<string | null>(initialOpenId ?? null);
  const [liveComment, setLiveComment] = useState<{ taskId: string; comment: Comment } | null>(null);
  const dragId = useRef<string | null>(null);
  const inflight = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    if (inflight.current > 0) return; // never overwrite an optimistic move in progress
    try { setBoard(await api<Board>(`/api/projects/${initial.id}`)); }
    catch (e) { if (!(e instanceof ApiClientError && e.status === 0)) toast({ message: e instanceof Error ? e.message : "Couldn't refresh the board" }); }
  }, [initial.id, toast]);
  const scheduleRefresh = useCallback(() => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(refresh, 200); }, [refresh]);

  const bump = (taskId: string) => setBoard((b) => mapTasks(b, (t) => (t.id === taskId ? { ...t, _count: { comments: (t._count?.comments ?? 0) + 1 } } : t)));
  const status = useProjectSocket(initial.id, {
    onCardCreated: (e) => e.payload.by !== userId && scheduleRefresh(),
    onCardMoved: (e) => e.payload.by !== userId && scheduleRefresh(),
    onCommentAdded: (e) => { const c = e.payload.comment as Comment | undefined; if (c && c.author.id !== userId) { bump(e.payload.taskId); setLiveComment({ taskId: e.payload.taskId, comment: c }); } },
    onResync: scheduleRefresh,
  });

  async function move(taskId: string, toColumnId: string, dropOnTaskId: string | null) {
    const prev = boardRef.current;
    const task = prev.columns.flatMap((c) => c.tasks).find((t) => t.id === taskId);
    const target = prev.columns.find((c) => c.id === toColumnId);
    if (!task || !target) return;
    const afterTaskId = afterIdFor(target, taskId, dropOnTaskId);
    const next = moveLocal(prev.columns, taskId, toColumnId, afterTaskId);
    if (!next) return;
    setBoard({ ...prev, columns: next }); // optimistic
    inflight.current++;
    try {
      const r = await api<Moved>(`/api/tasks/${taskId}/move`, { method: "PATCH", body: JSON.stringify({ columnId: toColumnId, afterTaskId, expectedVersion: task.version }) });
      setBoard((b) => mapTasks(b, (t) => (t.id === r.id ? { ...t, columnId: r.columnId, position: r.position, version: r.version } : t)));
    } catch (e) {
      setBoard(prev); // rollback
      if (e instanceof ApiClientError && e.status === 409) { inflight.current--; toast({ message: `${e.message} Your change was undone.`, actionLabel: "Refresh board", onAction: refresh }); return; }
      toast({ message: e instanceof Error ? `Couldn't move the card. ${e.message}` : "Couldn't move the card." });
    }
    inflight.current = Math.max(0, inflight.current - 1);
  }

  async function create(columnId: string, title: string) {
    try {
      const t = await api<Task>("/api/tasks", { method: "POST", body: JSON.stringify({ columnId, title }) });
      setBoard((b) => ({ ...b, columns: b.columns.map((c) => (c.id === columnId && !c.tasks.some((x) => x.id === t.id) ? { ...c, tasks: [...c.tasks, { ...t, _count: { comments: 0 } }] } : c)) }));
      return true;
    } catch (e) {
      const gone = e instanceof ApiClientError && (e.status === 404 || e.status === 409);
      toast({ message: e instanceof Error ? e.message : "Couldn't add the card", ...(gone ? { actionLabel: "Refresh board", onAction: refresh } : {}) });
      return false;
    }
  }

  const openTask = openId ? board.columns.flatMap((c) => c.tasks).find((t) => t.id === openId) : undefined;
  return (
    <>
      <p className="mb-3 text-xs text-slate-500" aria-live="polite">
        {status === "live" ? "Live: teammates' changes appear automatically." : status === "connecting" ? "Connecting to live updates…" : "Live updates are off. The board re-syncs every 30 seconds."}
      </p>
      <div className="grid flex-1 auto-cols-[85%] grid-flow-col items-start gap-4 overflow-x-auto pb-4 sm:auto-cols-[300px]">
        {board.columns.map((c) => (
          <BoardColumn key={c.id} column={c} onOpen={setOpenId} onDragStart={(id) => (dragId.current = id)} onCreate={create}
            onDropTask={(colId, onTask) => { const id = dragId.current; dragId.current = null; if (id && id !== onTask) void move(id, colId, onTask); }} />
        ))}
      </div>
      {openTask && (
        <TaskDetailModal key={openTask.id} task={openTask} columns={board.columns} members={board.members} userId={userId} myRole={board.myRole} liveComment={liveComment} onClose={() => setOpenId(null)}
          onUpdated={(u) => setBoard((b) => mapTasks(b, (t) => (t.id === u.id ? { ...t, ...u, _count: t._count } : t)))}
          onDeleted={(id) => setBoard((b) => ({ ...b, columns: b.columns.map((c) => ({ ...c, tasks: c.tasks.filter((t) => t.id !== id) })) }))}
          onMove={(id, colId) => void move(id, colId, null)} onCommentAdded={bump} />
      )}
    </>
  );
}
