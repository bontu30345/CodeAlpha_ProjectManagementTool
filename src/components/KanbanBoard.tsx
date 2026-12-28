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
  const [modalFocus, setModalFocus] = useState<"assignee" | "dueDate" | "column" | undefined>();
  const [liveComment, setLiveComment] = useState<{ taskId: string; comment: Comment } | null>(null);
  const [liveCommentDeleted, setLiveCommentDeleted] = useState<{ taskId: string; commentId: string } | null>(null);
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
    onCardDeleted: (e) => {
      const taskId = e.payload.taskId as string;
      setBoard((b) => ({ ...b, columns: b.columns.map((column) => ({ ...column, tasks: column.tasks.filter((task) => task.id !== taskId) })) }));
      if (openId === taskId) setOpenId(null);
    },
    onCommentAdded: (e) => { const c = e.payload.comment as Comment | undefined; if (c && c.author.id !== userId) { bump(e.payload.taskId); setLiveComment({ taskId: e.payload.taskId, comment: c }); } },
    onCommentDeleted: (e) => {
      const taskId = e.payload.taskId as string;
      const commentId = e.payload.commentId as string;
      if (e.payload.deletedBy !== userId) setBoard((b) => mapTasks(b, (t) => (t.id === taskId ? { ...t, _count: { comments: Math.max(0, (t._count?.comments ?? 0) - 1) } } : t)));
      setLiveCommentDeleted({ taskId, commentId });
    },
    onCardUpdated: scheduleRefresh,
    onBoardUpdated: scheduleRefresh,
    onResync: scheduleRefresh,
  });

  async function renameColumn(columnId: string, name: string) {
    try { await api(`/api/columns/${columnId}`, { method: "PATCH", body: JSON.stringify({ name }) }); await refresh(); }
    catch (e) { toast({ message: e instanceof Error ? e.message : "Couldn't rename list" }); }
  }
  async function archiveColumn(columnId: string) {
    try {
      await api(`/api/columns/${columnId}`, { method: "DELETE" });
      await refresh();
      toast({
        message: "List archived.",
        type: "success",
        actionLabel: "Undo",
        onAction: () => { void (async () => {
          try { await api(`/api/columns/${columnId}`, { method: "PATCH", body: JSON.stringify({ archived: false }) }); await refresh(); }
          catch (e) { toast({ message: e instanceof Error ? e.message : "Couldn't restore list", type: "error" }); }
        })(); },
      });
    }
    catch (e) { toast({ message: e instanceof Error ? e.message : "Couldn't archive list" }); }
  }
  async function addList(name: string) {
    try { await api(`/api/projects/${initial.id}/columns`, { method: "POST", body: JSON.stringify({ name }) }); await refresh(); }
    catch (e) { toast({ message: e instanceof Error ? e.message : "Couldn't add list" }); }
  }

  async function move(taskId: string, toColumnId: string, dropOnTaskId: string | null) {
    const prev = boardRef.current;
    const task = prev.columns.flatMap((c) => c.tasks).find((t) => t.id === taskId);
    const target = prev.columns.find((c) => c.id === toColumnId);
    if (!task || !target) return false;
    const afterTaskId = afterIdFor(target, taskId, dropOnTaskId);
    const next = moveLocal(prev.columns, taskId, toColumnId, afterTaskId);
    if (!next) return false;
    setBoard({ ...prev, columns: next }); // optimistic
    inflight.current++;
    let success = false;
    try {
      const r = await api<Moved>(`/api/tasks/${taskId}/move`, { method: "PATCH", body: JSON.stringify({ columnId: toColumnId, afterTaskId, expectedVersion: task.version }) });
      setBoard((b) => mapTasks(b, (t) => (t.id === r.id ? { ...t, columnId: r.columnId, position: r.position, version: r.version } : t)));
      success = true;
    } catch (e) {
      setBoard(prev); // rollback
      if (e instanceof ApiClientError && e.status === 409) { inflight.current--; toast({ message: `${e.message} Your change was undone.`, actionLabel: "Refresh board", onAction: refresh }); return false; }
      toast({ message: e instanceof Error ? `Couldn't move the card. ${e.message}` : "Couldn't move the card." });
    }
    inflight.current = Math.max(0, inflight.current - 1);
    return success;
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

  async function duplicateTask(task: Task) {
    try {
      const copy = await api<Task>("/api/tasks", { method: "POST", body: JSON.stringify({ columnId: task.columnId, title: `${task.title} (copy)`.slice(0, 200), description: task.description, assigneeId: task.assignee?.id ?? null }) });
      if (task.dueDate) {
        const updated = await api<Partial<Task>>(`/api/tasks/${copy.id}`, { method: "PATCH", body: JSON.stringify({ dueDate: task.dueDate }) });
        Object.assign(copy, updated);
      }
      setBoard((b) => ({ ...b, columns: b.columns.map((c) => (c.id === copy.columnId ? { ...c, tasks: [...c.tasks, { ...copy, _count: { comments: 0 } }] } : c)) }));
      toast({ message: "Card duplicated" });
    } catch (e) { toast({ message: e instanceof Error ? e.message : "Couldn't duplicate card" }); }
  }

  async function deleteTask(taskId: string) {
    if (!window.confirm("Delete this card and its comments?")) return;
    try {
      await api(`/api/tasks/${taskId}`, { method: "DELETE" });
      setBoard((b) => ({ ...b, columns: b.columns.map((column) => ({ ...column, tasks: column.tasks.filter((task) => task.id !== taskId) })) }));
    } catch (e) { toast({ message: e instanceof Error ? e.message : "Couldn't delete card" }); }
  }

  async function renameTask(taskId: string, title: string) {
    try {
      await api(`/api/tasks/${taskId}`, { method: "PATCH", body: JSON.stringify({ title }) });
      setBoard((b) => mapTasks(b, (t) => (t.id === taskId ? { ...t, title } : t)));
      toast({ message: "Card renamed", type: "success" });
      return true;
    } catch (e) { toast({ message: e instanceof Error ? e.message : "Couldn't rename card", type: "error" }); return false; }
  }

  function openTaskFocus(taskId: string, focus: "assignee" | "dueDate" | "column") {
    setModalFocus(focus);
    setOpenId(taskId);
  }

  function commentDeleted(taskId: string) {
    setBoard((b) => mapTasks(b, (t) => (t.id === taskId ? { ...t, _count: { comments: Math.max(0, (t._count?.comments ?? 0) - 1) } } : t)));
  }

  const openTask = openId ? board.columns.flatMap((c) => c.tasks).find((t) => t.id === openId) : undefined;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="mb-3 text-xs text-slate-400" aria-live="polite">
        {status === "live" ? "Live updates on" : status === "connecting" ? "Connecting..." : "Live updates off (re-syncs every 30s)"}
      </p>
      <div className="flex min-h-0 flex-1 items-start snap-x snap-mandatory gap-4 overflow-x-auto pb-4">
        {board.columns.map((c) => (
          <div key={c.id} className="w-[85vw] shrink-0 snap-start sm:w-[300px]">
          <BoardColumn column={c} columns={board.columns} slug={initial.slug} onOpen={setOpenId} onOpenFocus={openTaskFocus} onRenameTask={renameTask} onMoveTask={(id, colId) => move(id, colId, null)} onDeleteTask={deleteTask} onDuplicateTask={duplicateTask} openTaskId={openId} onDragStart={(id) => (dragId.current = id)} onDragEnd={() => { dragId.current = null; }} onCreate={create} onRename={renameColumn} onArchive={archiveColumn}
            onDropTask={(colId, onTask) => { const id = dragId.current; dragId.current = null; if (id && id !== onTask) void move(id, colId, onTask); }} />
          </div>
        ))}
        <AddList onAdd={addList} />
      </div>
      {openTask && (
        <TaskDetailModal key={openTask.id} task={openTask} columns={board.columns} members={board.members} userId={userId} myRole={board.myRole} liveComment={liveComment} liveCommentDeleted={liveCommentDeleted} initialFocus={modalFocus} onClose={() => { setOpenId(null); setModalFocus(undefined); }}
          onUpdated={(u) => setBoard((b) => mapTasks(b, (t) => (t.id === u.id ? { ...t, ...u, _count: t._count } : t)))}
          onDeleted={(id) => setBoard((b) => ({ ...b, columns: b.columns.map((c) => ({ ...c, tasks: c.tasks.filter((t) => t.id !== id) })) }))}
          onMove={(id, colId) => move(id, colId, null)} onCommentAdded={bump} onCommentDeleted={commentDeleted} />
      )}
    </div>
  );
}

function AddList({ onAdd }: { onAdd: (name: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  if (!open) return <button onClick={() => setOpen(true)} className="h-12 w-[85vw] shrink-0 snap-start rounded-xl bg-[#1b2337] px-4 text-left text-sm text-slate-300 sm:w-[300px]">+ Add another list</button>;
  return <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) void onAdd(name.trim()).then(() => { setName(""); setOpen(false); }); }} className="w-[85vw] shrink-0 rounded-xl bg-[#1b2337] p-3 sm:w-[300px]">
    <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }} className="h-11 w-full rounded-md bg-[#0d121a] px-3 text-base text-white" placeholder="List name" />
    <div className="mt-2 flex gap-2"><button className="rounded-md bg-[#71e5aa] px-3 py-2 text-sm font-bold text-[#071019]">Add list</button><button type="button" onClick={() => setOpen(false)} className="text-sm text-slate-400">Cancel</button></div>
  </form>;
}
