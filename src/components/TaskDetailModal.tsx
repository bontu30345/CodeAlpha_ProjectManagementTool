"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api } from "@/lib/client-api";
import type { Column, Comment, Task } from "@/types/board";
import { useToast } from "./Toast";
import { btnCls, ghostCls, inputCls } from "./ui";
import { relativeTime } from "@/lib/relative-time";
type Page = { items: Comment[]; nextCursor: string | null };
type Props = { task: Task; columns: Column[]; members?: { id: string; name: string; role: "OWNER" | "MEMBER" }[]; userId: string; myRole: "OWNER" | "MEMBER"; liveComment: { taskId: string; comment: Comment } | null; onClose: () => void;
  onUpdated: (t: Task) => void; onDeleted: (id: string) => void; onMove: (taskId: string, columnId: string) => void; onCommentAdded: (taskId: string) => void };
export default function TaskDetailModal({ task, columns, members = [], userId, myRole, liveComment, onClose, onUpdated, onDeleted, onMove, onCommentAdded }: Props) {
  const toast = useToast();
  const [title, setTitle] = useState(task.title);
  const [desc, setDesc] = useState(task.description);
  const [assigneeId, setAssigneeId] = useState(task.assignee?.id ?? "");
  const [comments, setComments] = useState<Comment[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const fail = (e: unknown) => toast({ message: e instanceof Error ? e.message : "Something went wrong" });

  useEffect(() => { titleRef.current?.focus(); const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  useEffect(() => {
    let live = true; setLoading(true);
    api<Page>(`/api/tasks/${task.id}/comments?limit=20`).then((r) => { if (live) { setComments(r.items); setCursor(r.nextCursor); } }).catch(fail).finally(() => live && setLoading(false));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id]);
  useEffect(() => { // live comments from teammates; de-duplicated by id
    if (liveComment?.taskId === task.id) setComments((c) => (c.some((x) => x.id === liveComment.comment.id) ? c : [liveComment.comment, ...c]));
  }, [liveComment, task.id]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return toast({ message: "Title can't be empty." });
    setBusy(true);
    try {
      const r = await api<Partial<Task>>(`/api/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify({ title: title.trim(), description: desc, assigneeId: assigneeId || null }) });
      onUpdated({ ...task, ...r, assignee: r.assignee ?? (assigneeId ? members.find((m) => m.id === assigneeId) ?? null : null) });
    }
    catch (err) { fail(err); }
    setBusy(false);
  }
  async function remove() {
    if (!window.confirm("Delete this card and its comments?")) return;
    try { await api(`/api/tasks/${task.id}`, { method: "DELETE" }); onDeleted(task.id); onClose(); } catch (err) { fail(err); }
  }
  async function addComment(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try {
      const c = await api<Comment>(`/api/tasks/${task.id}/comments`, { method: "POST", body: JSON.stringify({ body: body.trim() }) });
      setComments((l) => (l.some((x) => x.id === c.id) ? l : [c, ...l])); setBody(""); onCommentAdded(task.id);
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
      toast({ message: "Comment deleted" });
    } catch (err) { fail(err); }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Card details" className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-xl border border-[#2a3550] bg-[#161d2e] p-5 sm:rounded-xl">
        <form onSubmit={save} className="space-y-3">
          <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} aria-label="Title" className={`${inputCls} text-base font-medium`} />
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={5000} rows={4} placeholder="Add a description" aria-label="Description" className={inputCls} />
          <label className="block text-sm text-slate-300" htmlFor="assignee">Assignee
            <select id="assignee" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className={`${inputCls} mt-1`}>
              <option value="">Unassigned</option>
              {members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-sm text-slate-400" htmlFor="col">Column</label>
            <select id="col" value={task.columnId} onChange={(e) => onMove(task.id, e.target.value)} className={`${inputCls} w-auto`}>{columns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <span className="flex-1" />
            <button type="button" onClick={remove} className={`${ghostCls} text-rose-300`}>Delete card</button>
            <button type="button" onClick={onClose} className={ghostCls}>Close</button>
            <button disabled={busy} className={btnCls}>Save changes</button>
          </div>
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
    </div>
  );
}
