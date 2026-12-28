"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api } from "@/lib/client-api";
import type { Column, Comment, Task } from "@/types/board";
import { useToast } from "./Toast";
import { isDone as taskIsDone } from "@/lib/task-state";
import { dueDateAtNoon } from "@/lib/due-date";
import { btnCls, ghostCls, inputCls } from "./ui";
import { relativeTime } from "@/lib/relative-time";
import { addCommentIfMissing } from "@/lib/comments";
import { X } from "lucide-react";
type Page = { items: Comment[]; nextCursor: string | null };
type Props = { task: Task; columns: Column[]; members?: { id: string; name: string; role: "OWNER" | "MEMBER" }[]; userId: string; myRole: "OWNER" | "MEMBER"; liveComment: { taskId: string; comment: Comment } | null; liveCommentDeleted?: { taskId: string; commentId: string } | null; initialFocus?: "assignee" | "dueDate" | "column"; onClose: () => void;
  onUpdated: (t: Task) => void; onDeleted: (id: string) => void; onMove: (taskId: string, columnId: string) => Promise<boolean>; onCommentAdded: (taskId: string) => void; onCommentDeleted?: (taskId: string) => void };
export default function TaskDetailModal({ task, columns, members = [], userId, myRole, liveComment, liveCommentDeleted, initialFocus, onClose, onUpdated, onDeleted, onMove, onCommentAdded, onCommentDeleted }: Props) {
  const toast = useToast();
  const [title, setTitle] = useState(task.title);
  const [desc, setDesc] = useState(task.description);
  const [assigneeId, setAssigneeId] = useState(task.assignee?.id ?? "");
  const [dueDate, setDueDate] = useState(task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : "");
  const initialColumn = columns.find((column) => column.id === task.columnId);
  const [completed, setCompleted] = useState(taskIsDone(task, initialColumn ? { id: initialColumn.id, position: initialColumn.position, archivedAt: null } : undefined, columns.map((column) => ({ id: column.id, position: column.position, archivedAt: null }))));
  const [comments, setComments] = useState<Comment[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [columnId, setColumnId] = useState(task.columnId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // How the card looked when it was opened or last saved
  const [original, setOriginal] = useState({ title, desc, dueDate, completed });
  const titleRef = useRef<HTMLInputElement>(null);
  const assigneeRef = useRef<HTMLSelectElement>(null);
  const dueDateRef = useRef<HTMLInputElement>(null);
  const columnRef = useRef<HTMLSelectElement>(null);
  const fail = (e: unknown) => toast({ message: e instanceof Error ? e.message : "Something went wrong", type: "error" });

  useEffect(() => {
    const target = initialFocus === "assignee" ? assigneeRef.current : initialFocus === "dueDate" ? dueDateRef.current : initialFocus === "column" ? columnRef.current : titleRef.current;
    target?.focus();
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [onClose, initialFocus]);
  useEffect(() => setColumnId(task.columnId), [task.columnId]);
  useEffect(() => {
    let live = true; setLoading(true);
    api<Page>(`/api/tasks/${task.id}/comments?limit=20`).then((r) => { if (live) { setComments(r.items); setCursor(r.nextCursor); } }).catch(fail).finally(() => live && setLoading(false));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id]);
  useEffect(() => { // live comments from teammates; de-duplicated by id
    if (liveComment?.taskId === task.id) setComments((c) => addCommentIfMissing(c, liveComment.comment));
  }, [liveComment, task.id]);
  useEffect(() => {
    if (liveCommentDeleted?.taskId === task.id) setComments((list) => list.filter((comment) => comment.id !== liveCommentDeleted.commentId));
  }, [liveCommentDeleted, task.id]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!title.trim()) return toast({ message: "Title can't be empty.", type: "error" });
    setBusy(true);
    try {
      // Send only what you changed, so a teammate's edits are not overwritten
      const changes: Record<string, unknown> = {};
      if (title.trim() !== original.title) changes.title = title.trim();
      if (desc !== original.desc) changes.description = desc;
      if (dueDate !== original.dueDate) changes.dueDate = dueDate ? dueDateAtNoon(dueDate).toISOString() : null;
      if (completed !== original.completed) changes.completed = completed;
      if (Object.keys(changes).length === 0) { toast({ message: "Nothing to save.", type: "success" }); return; }
      const r = await api<Partial<Task>>(`/api/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify(changes) });
      onUpdated({ ...task, ...r });
      setOriginal({ title: title.trim(), desc, dueDate, completed });
      toast({ message: "Changes saved.", type: "success" });
    }
    catch (err) { fail(err); }
    finally { setBusy(false); }
  }
  async function changeAssignee(nextId: string) {
    const previousId = assigneeId;
    const previousAssignee = task.assignee;
    const nextAssignee = nextId ? members.find((member) => member.id === nextId) ?? null : null;
    setAssigneeId(nextId);
    onUpdated({ ...task, assignee: nextAssignee });
    try {
      await api(`/api/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify({ assigneeId: nextId || null }) });
    } catch (err) {
      setAssigneeId(previousId);
      onUpdated({ ...task, assignee: previousAssignee });
      fail(err);
    }
  }
  async function remove() {
    try { await api(`/api/tasks/${task.id}`, { method: "DELETE" }); onDeleted(task.id); onClose(); } catch (err) { fail(err); }
  }
  async function changeColumn(nextId: string) {
    const previousId = columnId;
    setColumnId(nextId);
    const moved = await onMove(task.id, nextId);
    if (!moved) { setColumnId(previousId); return; }
    const targetDone = taskIsDone({ ...task, columnId: nextId, completedAt: null }, columns.find((column) => column.id === nextId) ? { id: nextId, position: columns.find((column) => column.id === nextId)!.position, archivedAt: null } : undefined, columns.map((column) => ({ id: column.id, position: column.position, archivedAt: null })));
    if (targetDone !== completed) {
      setCompleted(targetDone);
      try {
        await api(`/api/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify({ completed: targetDone }) });
        setOriginal((o) => ({ ...o, completed: targetDone }));
        onUpdated({ ...task, completedAt: targetDone ? new Date().toISOString() : null });
      } catch (err) { setCompleted(!targetDone); fail(err); }
    }
  }
  async function addComment(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try {
      const c = await api<Comment>(`/api/tasks/${task.id}/comments`, { method: "POST", body: JSON.stringify({ body: body.trim() }) });
      setComments((l) => addCommentIfMissing(l, c)); setBody(""); onCommentAdded(task.id);
    } catch (err) { fail(err); }
    setBusy(false);
  }
  async function more() {
    if (!cursor) return;
    try { const r = await api<Page>(`/api/tasks/${task.id}/comments?limit=20&cursor=${encodeURIComponent(cursor)}`); setComments((l) => [...l, ...r.items.filter((i) => !l.some((x) => x.id === i.id))]); setCursor(r.nextCursor); }
    catch (err) { fail(err); }
  }
  async function deleteComment(commentId: string) {
    try {
      await api(`/api/tasks/${task.id}/comments/${commentId}`, { method: "DELETE" });
      setComments((list) => list.filter((comment) => comment.id !== commentId));
      onCommentDeleted?.(task.id);
      toast({ message: "Comment deleted" });
    } catch (err) { fail(err); }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Card details" className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-xl border border-[#2a3550] bg-[#161d2e] sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-[#2a3550] px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-200">Card details</h2>
          <button type="button" onClick={onClose} aria-label="Close card" className="flex h-11 w-11 items-center justify-center text-slate-400 hover:text-white"><X size={20} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <form id="task-save" onSubmit={save} className="space-y-3">
          <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} aria-label="Title" className={`${inputCls} text-base font-medium`} />
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={5000} rows={4} placeholder="Add a description" aria-label="Description" className={inputCls} />
          {task.createdAt && <p className="text-xs text-slate-400" title={new Date(task.createdAt).toLocaleString()}>Created {relativeTime(task.createdAt)}</p>}
          <div className="flex gap-3">
            <label className="flex-1 text-sm text-slate-300">Due date<input ref={dueDateRef} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={`${inputCls} mt-1`} /></label>
            <label className="flex items-center gap-2 pt-6 text-sm text-slate-300"><input type="checkbox" checked={completed} onChange={(e) => setCompleted(e.target.checked)} />Done</label>
          </div>
          <label className="block text-sm text-slate-300" htmlFor="assignee">Assignee
            <select ref={assigneeRef} id="assignee" value={assigneeId} onChange={(e) => void changeAssignee(e.target.value)} className={`${inputCls} mt-1`}>
              <option value="">Unassigned</option>
              {members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
            </select>
          </label>
          <label className="block text-sm text-slate-300" htmlFor="col">Column
            <select ref={columnRef} id="col" value={columnId} onChange={(e) => void changeColumn(e.target.value)} className={`${inputCls} mt-1 text-slate-300`}>{columns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </label>
        </form>
        <h3 className="mb-2 mt-6 text-sm font-medium text-slate-200">Comments</h3>
        <form onSubmit={addComment} className="mb-4 flex gap-2">
          <input value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} placeholder="Write a comment" aria-label="Comment" className={inputCls} />
          <button disabled={busy || !body.trim()} className={`${btnCls} shrink-0`}>Post</button>
        </form>
        {loading ? <p className="text-sm text-slate-500">Loading comments…</p> : comments.length === 0 ? <p className="text-sm text-slate-500">No comments yet. Start the conversation above.</p> : (
          <ul className="space-y-3">
            {comments.map((c) => (
              <li key={c.id} className="rounded-md bg-[#1c2540] p-3">
                <p className="text-xs text-slate-400">{c.author.name} · <time title={new Date(c.createdAt).toLocaleString()}>{relativeTime(c.createdAt)}</time></p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-100">{c.body}</p>
                {(c.author.id === userId || myRole === "OWNER") && <button type="button" onClick={() => void deleteComment(c.id)} className="mt-2 text-xs text-rose-300">Delete comment</button>}
              </li>
            ))}
          </ul>
        )}
        {cursor && <button onClick={more} className={`${ghostCls} mt-3`}>Load older comments</button>}
        </div>
        <footer className="flex shrink-0 items-center gap-2 border-t border-[#2a3550] bg-[#161d2e] px-5 py-3">
          {confirmDelete ? (
            <div className="mr-auto flex items-center gap-2">
              <span className="text-xs text-rose-300">Delete this card and comments?</span>
              <button type="button" onClick={() => void remove()} className="text-sm text-rose-300">Confirm</button>
              <button type="button" onClick={() => setConfirmDelete(false)} className="text-sm text-slate-400">Cancel</button>
            </div>
          ) : <button type="button" onClick={() => setConfirmDelete(true)} className="mr-auto text-sm text-rose-300">Delete card</button>}
          <button type="button" onClick={onClose} className={ghostCls}>Close</button>
          <button type="submit" form="task-save" disabled={busy} className={btnCls}>{busy ? "Saving..." : "Save changes"}</button>
        </footer>
      </div>
    </div>
  );
}