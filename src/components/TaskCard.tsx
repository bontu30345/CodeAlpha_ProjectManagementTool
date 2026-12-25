"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlignLeft, CalendarDays, Check, Copy, ExternalLink, MessageSquare, MoveRight, Pencil, Trash2, Type, UserPlus } from "lucide-react";
import type { Task } from "@/types/board";
export default function TaskCard({ task, columnName, onOpen, onDragStart, onDropOn, onDelete, onDuplicate, selected }: { task: Task; columnName?: string; onOpen: (id: string) => void; onDragStart: (id: string) => void; onDropOn: (id: string) => void; onDelete?: (id: string) => void; onDuplicate?: (task: Task) => void; selected?: boolean }) {
  const [menu, setMenu] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) setMenu(false);
    };
    const closeEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setMenu(false); };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => { document.removeEventListener("pointerdown", closeOutside); document.removeEventListener("keydown", closeEscape); };
  }, [menu]);
  const openMenu = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const width = 224;
      const estimatedHeight = 390;
      const left = Math.min(window.innerWidth - width - 8, Math.max(8, rect.right - width));
      const top = rect.bottom + estimatedHeight + 8 > window.innerHeight ? Math.max(8, rect.top - estimatedHeight) : rect.bottom + 4;
      setPosition({ top, left });
    }
    setMenu((v) => !v);
  };
  const initials = task.assignee?.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "";
  const due = task.dueDate ? new Date(task.dueDate) : null;
  const dueState = task.completedAt ? "done" : due && due.getTime() < Date.now() ? "overdue" : due && due.getTime() - Date.now() <= 86_400_000 ? "soon" : "due";
  const dueLabel = due ? due.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : null;
  const isDone = Boolean(task.completedAt) || columnName?.trim().toLowerCase() === "done";
  const act = (action: () => void) => { setMenu(false); action(); };
  const menuItems = (
    <>
      <button type="button" onClick={() => act(() => onOpen(task.id))} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left hover:bg-[#27304a]"><ExternalLink size={16} />Open card / View details</button>
      <button type="button" onClick={() => act(() => onOpen(task.id))} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left hover:bg-[#27304a]"><Pencil size={16} />Edit card</button>
      <button type="button" onClick={() => act(() => onOpen(task.id))} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left hover:bg-[#27304a]"><Type size={16} />Rename</button>
      <div className="my-1 border-t border-[#313b54]" />
      <button type="button" onClick={() => act(() => onOpen(task.id))} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left hover:bg-[#27304a]"><UserPlus size={16} />Add / assign members</button>
      <button type="button" onClick={() => act(() => onOpen(task.id))} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left hover:bg-[#27304a]"><CalendarDays size={16} />Set due date</button>
      <button type="button" onClick={() => act(() => onOpen(task.id))} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left hover:bg-[#27304a]"><MoveRight size={16} />Move card</button>
      <div className="my-1 border-t border-[#313b54]" />
      <button type="button" onClick={() => act(() => onDuplicate?.(task))} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left hover:bg-[#27304a]"><Copy size={16} />Duplicate card</button>
      <button type="button" onClick={() => act(() => void navigator.clipboard?.writeText(`${window.location.href.split("?")[0]}?card=${task.id}`))} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left hover:bg-[#27304a]"><ExternalLink size={16} />Copy link</button>
      <div className="my-1 border-t border-[#313b54]" />
      <button type="button" onClick={() => act(() => onDelete?.(task.id))} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-rose-300 hover:bg-[#27304a]"><Trash2 size={16} />Delete card</button>
    </>
  );
  return (
    <li draggable
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", task.id); onDragStart(task.id); }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onDropOn(task.id); }}
      className="group relative cursor-grab rounded-lg border border-[#313b54] bg-[#202840] shadow-sm active:cursor-grabbing">
      <button ref={triggerRef} type="button" aria-label={`Actions for ${task.title}`} aria-haspopup="menu" aria-expanded={menu} onClick={(e) => { e.stopPropagation(); openMenu(); }} className={`absolute right-1 top-1 z-10 flex h-11 w-11 items-center justify-center rounded-md text-lg text-slate-300 hover:bg-[#313b54] ${menu || selected ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus:opacity-100"}`}>•••</button>
      {menu && typeof document !== "undefined" && createPortal(<div ref={menuRef} role="menu" style={{ position: "fixed", top: position.top, left: position.left, width: 224 }} className="z-[100] max-h-[calc(100vh-16px)] overflow-y-auto rounded-lg border border-[#313b54] bg-[#101624] p-1 text-sm shadow-xl">{menuItems}</div>, document.body)}
      <button onClick={() => onOpen(task.id)} className="block w-full p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-200">
        <span className={`flex items-start gap-1.5 break-words text-[15px] font-medium leading-snug ${isDone ? "text-slate-500" : "text-slate-100"}`}>
          {isDone && <Check size={16} className="mt-0.5 shrink-0 text-[#71e5aa]" aria-label="Done" />}
          <span>{task.title}</span>
        </span>
        {dueLabel && <span className={`mt-2 inline-block rounded px-2 py-0.5 text-xs ${dueState === "done" ? "bg-emerald-900 text-emerald-300" : dueState === "overdue" ? "bg-rose-900 text-rose-200" : dueState === "soon" ? "bg-amber-900 text-amber-200" : "bg-[#303a55] text-slate-300"}`}>{dueLabel}</span>}
        {(task.description || (task._count?.comments ?? 0) > 0) && (
          <span className="mt-3 flex items-center gap-3 text-xs text-slate-400">
            {task.description && <span title="Has description" className="flex items-center"><AlignLeft size={15} aria-label="Description" /></span>}
            {(task._count?.comments ?? 0) > 0 && <span className="flex items-center gap-1 rounded px-1.5 py-0.5 bg-[#2b3552]" title={`${task._count?.comments} comments`}><MessageSquare size={14} />{task._count?.comments}</span>}
          </span>
        )}
        {task.assignee && (
          <span className="mt-3 flex justify-end" title={task.assignee.name}>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#71e5aa] text-[11px] font-bold text-[#0b1220]" aria-label={`Assigned to ${task.assignee.name}`}>{initials}</span>
          </span>
        )}
      </button>
    </li>
  );
}
