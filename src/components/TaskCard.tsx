"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlignLeft, CalendarDays, Check, Copy, ExternalLink, MessageSquare, MoveRight, Pencil, Trash2, UserPlus } from "lucide-react";
import type { Column, Task } from "@/types/board";
import { useToast } from "./Toast";
import { isDone as taskIsDone } from "@/lib/task-state";

type Props = {
  task: Task; columnName?: string; columns?: Column[]; slug?: string; onOpen: (id: string) => void;
  onOpenFocus?: (id: string, focus: "assignee" | "dueDate" | "column") => void;
  onDragStart: (id: string) => void; onDropOn: (id: string) => void; onDelete?: (id: string) => void;
  onDuplicate?: (task: Task) => void; onRenameTask?: (taskId: string, title: string) => Promise<boolean>;
  onMove?: (taskId: string, columnId: string) => Promise<boolean>; selected?: boolean;
};

export default function TaskCard({ task, columnName, columns = [], slug, onOpen, onOpenFocus, onDragStart, onDropOn, onDelete, onDuplicate, onRenameTask, onMove, selected }: Props) {
  const toast = useToast();
  const [menu, setMenu] = useState(false);
  const [moving, setMoving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => setTitle(task.title), [task.title]);
  useEffect(() => {
    if (!menu) return;
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) setMenu(false);
    };
    const closeEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setMenu(false); };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => { document.removeEventListener("pointerdown", closeOutside); document.removeEventListener("keydown", closeEscape); };
  }, [menu]);

  const openMenu = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const width = 224;
      const height = 8 * 44;
      const left = Math.min(window.innerWidth - width - 8, Math.max(8, rect.right - width));
      const roomBelow = window.innerHeight - rect.bottom;
      const top = roomBelow >= height || rect.top < height ? rect.bottom + 4 : Math.max(8, rect.top - height);
      setPosition({ top, left });
    }
    setMoving(false);
    setMenu((v) => !v);
  };
  const act = (action: () => void) => { setMenu(false); setMoving(false); action(); };
  const column = columns.find((item) => item.id === task.columnId);
  const isDone = taskIsDone(task, column ? { id: column.id, position: column.position, archivedAt: null } : undefined, columns.map((item) => ({ id: item.id, position: item.position, archivedAt: null })));
  const due = task.dueDate ? new Date(task.dueDate) : null;
  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const dueUtc = due ? Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate()) : null;
  const days = dueUtc === null ? null : (dueUtc - todayUtc) / 86_400_000;
  const dueState = isDone ? "done" : days !== null && days < 0 ? "overdue" : days !== null && days <= 1 ? "soon" : "due";
  const dueLabel = due ? due.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : null;
  const assignees = task.assignees?.length ? task.assignees : task.assignee ? [task.assignee] : [];
  const visibleAssignees = assignees.slice(0, 3);
  const extraAssignees = Math.max(0, assignees.length - visibleAssignees.length);
  const commentCount = task._count?.comments ?? 0;
  const hasMetadata = Boolean(dueLabel || task.description || commentCount > 0 || isDone || assignees.length);
  const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";

  async function submitRename() {
    const next = title.trim();
    if (!next) { setTitle(task.title); setRenaming(false); return; }
    if (await onRenameTask?.(task.id, next)) setRenaming(false);
  }

  const menuStyle = typeof window !== "undefined" && window.innerWidth < 640
    ? { position: "fixed" as const, left: 0, right: 0, bottom: 0 }
    : { position: "fixed" as const, top: position.top, left: position.left, width: 224 };

  const menuItems = moving ? (
    <>
      <button type="button" onClick={() => setMoving(false)} className="flex min-h-11 w-full items-center gap-2 rounded px-3 text-left hover:bg-[#27304a] sm:min-h-9">← Columns</button>
      {columns.map((column) => (
        <button key={column.id} type="button" onClick={() => act(() => { void onMove?.(task.id, column.id); })} className={`flex min-h-11 w-full items-center rounded px-3 text-left hover:bg-[#27304a] sm:min-h-9 ${column.id === task.columnId ? "text-[#71e5aa]" : ""}`}>{column.name}</button>
      ))}
    </>
  ) : (
    <>
      <button type="button" onClick={() => act(() => onOpen(task.id))} className="flex min-h-11 w-full items-center gap-2 rounded px-3 text-left hover:bg-[#27304a] sm:min-h-9"><ExternalLink size={16}/>Open card</button>
      <button type="button" onClick={() => act(() => setRenaming(true))} className="flex min-h-11 w-full items-center gap-2 rounded px-3 text-left hover:bg-[#27304a] sm:min-h-9"><Pencil size={16}/>Rename</button>
      <button type="button" onClick={() => act(() => onOpenFocus ? onOpenFocus(task.id, "assignee") : onOpen(task.id))} className="flex min-h-11 w-full items-center gap-2 rounded px-3 text-left hover:bg-[#27304a] sm:min-h-9"><UserPlus size={16}/>Assign members</button>
      <button type="button" onClick={() => act(() => onOpenFocus ? onOpenFocus(task.id, "dueDate") : onOpen(task.id))} className="flex min-h-11 w-full items-center gap-2 rounded px-3 text-left hover:bg-[#27304a] sm:min-h-9"><CalendarDays size={16}/>Set due date</button>
      <button type="button" onClick={() => setMoving(true)} className="flex min-h-11 w-full items-center gap-2 rounded px-3 text-left hover:bg-[#27304a] sm:min-h-9"><MoveRight size={16}/>Move card</button>
      <button type="button" onClick={() => act(() => {
        const path = `/projects/${slug ?? ""}/board?card=${encodeURIComponent(task.id)}`;
        void navigator.clipboard.writeText(`${window.location.origin}${path}`).then(() => toast({ message: "Link copied", type: "success" })).catch(() => toast({ message: "Couldn't copy link", type: "error" }));
      })} className="flex min-h-11 w-full items-center gap-2 rounded px-3 text-left hover:bg-[#27304a] sm:min-h-9"><Copy size={16}/>Copy link</button>
      {onDuplicate && <button type="button" onClick={() => act(() => onDuplicate(task))} className="flex min-h-11 w-full items-center gap-2 rounded px-3 text-left hover:bg-[#27304a] sm:min-h-9"><Copy size={16}/>Duplicate card</button>}
      {onDelete && <button type="button" onClick={() => act(() => { if (window.confirm("Delete this card and its comments?")) onDelete(task.id); })} className="flex min-h-11 w-full items-center gap-2 rounded px-3 text-left text-rose-300 hover:bg-[#27304a] sm:min-h-9"><Trash2 size={16}/>Delete card</button>}
    </>
  );

  return (
    <li draggable
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", task.id); setDragging(true); onDragStart(task.id); }}
      onDragEnd={() => setDragging(false)}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onDropOn(task.id); }}
      className={`task-card group relative cursor-grab rounded-lg border border-[#313b54] bg-[#202840] shadow-sm transition-[background-color,transform,opacity] duration-150 hover:bg-[#29334d] active:cursor-grabbing ${dragging ? "task-card-dragging opacity-60" : ""}`}>
      <button ref={triggerRef} type="button" aria-label={`Actions for ${task.title}`} aria-haspopup="menu" aria-expanded={menu} onClick={(e) => { e.stopPropagation(); openMenu(); }} className={`absolute right-1 top-1 z-10 flex h-7 w-7 items-center justify-center rounded-md text-sm text-slate-300 hover:bg-[#313b54] ${menu || selected ? "opacity-100" : "opacity-70 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"}`}>•••</button>
      {menu && typeof document !== "undefined" && createPortal(
        <div ref={menuRef} role="menu" aria-label={`Actions for ${task.title}`} style={menuStyle} onKeyDown={(e) => {
          const buttons = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
          const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); buttons[(i + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus(); }
        }} className="z-[100] max-h-[calc(100vh-16px)] overflow-y-auto rounded-t-xl border border-[#313b54] bg-[#101624] p-1 text-sm shadow-xl sm:rounded-lg">
          {menuItems}
        </div>, document.body)}
      {renaming ? (
        <form onSubmit={(e) => { e.preventDefault(); void submitRename(); }} className="p-3 pr-9">
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => void submitRename()} onKeyDown={(e) => { if (e.key === "Escape") { setTitle(task.title); setRenaming(false); } }} maxLength={200} className="h-9 w-full rounded bg-[#0d121a] px-2 text-sm text-white" aria-label="Card title" />
        </form>
      ) : (
        <button onClick={() => onOpen(task.id)} className="block w-full rounded-lg p-3 pr-9 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#71e5aa] focus-visible:ring-offset-2 focus-visible:ring-offset-[#161d2e]">
          <span className={`block min-w-0 break-words [overflow-wrap:anywhere] line-clamp-3 text-[15px] font-medium leading-snug ${isDone ? "text-slate-500" : "text-slate-100"}`}>{task.title}</span>
          {hasMetadata && (
            <span className="mt-2 flex min-w-0 items-center justify-between gap-2">
              <span className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-slate-400">
                {dueLabel && <span className={`inline-flex rounded px-1.5 py-0.5 ${dueState === "done" ? "bg-emerald-900/80 text-emerald-300" : dueState === "overdue" ? "bg-rose-900/80 text-rose-200" : dueState === "soon" ? "bg-amber-900/80 text-amber-200" : "bg-[#303a55] text-slate-300"}`}>{dueLabel}</span>}
                {task.description && <span title="Has description"><AlignLeft size={15} aria-label="Description" /></span>}
                {commentCount > 0 && <span className="flex items-center gap-1" title={`${commentCount} comments`}><MessageSquare size={14}/>{commentCount}</span>}
                {isDone && <span className="text-[#71e5aa]" title="Done"><Check size={16} aria-label="Done"/></span>}
              </span>
              {assignees.length > 0 && <span className="flex shrink-0 -space-x-1.5">
                {visibleAssignees.map((assignee) => <span key={assignee.id} title={`Assigned to ${assignee.name}`} aria-label={`Assigned to ${assignee.name}`} className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#202840] bg-[#71e5aa] text-[11px] font-bold leading-none text-[#0b1220]">{initials(assignee.name)}</span>)}
                {extraAssignees > 0 && <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#202840] bg-[#303a55] text-[10px] font-bold text-slate-200">+{extraAssignees}</span>}
              </span>}
            </span>
          )}
        </button>
      )}
    </li>
  );
}
