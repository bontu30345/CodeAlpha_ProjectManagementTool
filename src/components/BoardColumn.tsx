"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { MoreHorizontal } from "lucide-react";
import type { Column } from "@/types/board";
import TaskCard from "./TaskCard";
import { btnCls, inputCls } from "./ui";
import { TASKS_PER_COLUMN } from "@/lib/board-limits";
type Props = { column: Column; onOpen: (id: string) => void; onDeleteTask?: (id: string) => void; onDragStart: (id: string) => void;
  onDropTask: (columnId: string, dropOnTaskId: string | null) => void; onCreate: (columnId: string, title: string) => Promise<boolean>;
  onRename: (columnId: string, name: string) => void; onArchive: (columnId: string) => void; onDuplicateTask?: (task: import("@/types/board").Task) => void; openTaskId?: string | null;
  slug?: string; columns?: Column[]; onOpenFocus?: (id: string, focus: "assignee" | "dueDate" | "column") => void; onRenameTask?: (taskId: string, title: string) => Promise<boolean>; onMoveTask?: (taskId: string, columnId: string) => Promise<boolean>; onDragEnd?: () => void };
export default function BoardColumn({ column, onOpen, onDeleteTask, onDragStart, onDropTask, onCreate, onRename, onArchive, onDuplicateTask, openTaskId, slug, columns = [], onOpenFocus, onRenameTask, onMoveTask, onDragEnd }: Props) {
  const [over, setOver] = useState(false);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (adding) inputRef.current?.focus(); }, [adding]);
  async function add(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    if (await onCreate(column.id, title.trim())) setTitle("");
    setBusy(false);
    inputRef.current?.focus();
  }
  return (
    <section aria-label={column.name}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }} onDragEnd={() => { setOver(false); onDragEnd?.(); }}
      onDrop={(e) => { e.preventDefault(); setOver(false); onDropTask(column.id, null); }}
      className={`flex h-fit max-h-[calc(100dvh-14rem)] flex-col self-start rounded-xl border bg-[#161d2e] p-3 ${over ? "border-2 border-[#71e5aa] bg-[#1b2830]" : "border-[#242d44]"}`}>
      <h2 className="mb-3 flex items-center justify-between text-sm font-medium text-slate-200">
        <span>{column.name}<span className="ml-2 rounded-full bg-[#27304a] px-2 py-0.5 text-xs text-slate-400">{column.tasks.length}</span></span>
        <div className="relative">
          <button aria-label={`Column menu for ${column.name}`} onClick={() => setMenu((v) => !v)} className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-[#27304a]"><MoreHorizontal size={18} /></button>
          {menu && <div className="absolute right-0 z-20 w-36 rounded-lg border border-[#313b54] bg-[#101624] p-1 text-sm shadow-xl">
            <button onClick={() => { const name = window.prompt("Column name", column.name)?.trim(); if (name) onRename(column.id, name); setMenu(false); }} className="w-full rounded px-3 py-2 text-left hover:bg-[#27304a]">Rename</button>
            <button onClick={() => {
              if (window.confirm(`Archive "${column.name}" and hide its cards?`)) onArchive(column.id);
              setMenu(false);
            }} className="w-full rounded px-3 py-2 text-left text-rose-300 hover:bg-[#27304a]">Archive</button>
          </div>}
        </div>
      </h2>
      {typeof column.taskCount === "number" && column.taskCount > TASKS_PER_COLUMN && (
        <p className="mb-3 text-xs text-amber-300">Showing the first 200 cards</p>
      )}
      <ul className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain" onDragOver={(e) => e.preventDefault()}>
        {column.tasks.map((t) => <TaskCard key={t.id} task={t} columnName={column.name} columns={columns} slug={slug} onOpen={onOpen} onOpenFocus={onOpenFocus} onRenameTask={onRenameTask} onMove={onMoveTask} onDelete={onDeleteTask} onDuplicate={onDuplicateTask} selected={openTaskId === t.id} onDragStart={onDragStart} onDropOn={(id) => onDropTask(column.id, id)} />)}
        {column.tasks.length === 0 && <li className="min-h-[3rem] rounded-lg border border-dashed border-[#45516d] px-3 py-3 text-center text-sm text-slate-400">Drop cards here</li>}
      </ul>
      {adding ? (
        <form onSubmit={add} className="mt-2">
          <input ref={inputRef} value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { setAdding(false); setTitle(""); } }} maxLength={200} placeholder="Card title" aria-label={`Add a card to ${column.name}`} className={`${inputCls} h-9 text-sm`} />
          <div className="mt-2 flex items-center gap-2">
            <button disabled={busy || !title.trim()} className={`${btnCls} h-9 px-3 py-1.5 text-sm`}>Add card</button>
            <button type="button" aria-label="Close add card form" onClick={() => { setAdding(false); setTitle(""); }} className="flex h-9 w-9 items-center justify-center rounded-md text-lg text-slate-400 hover:bg-[#27304a] hover:text-white">×</button>
          </div>
        </form>
      ) : <button onClick={() => setAdding(true)} className="mt-2 min-h-9 text-left text-sm text-slate-400 hover:text-slate-100">+ Add a card</button>}
    </section>
  );
}
