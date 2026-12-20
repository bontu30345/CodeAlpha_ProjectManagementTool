"use client";
import { useState, type FormEvent } from "react";
import type { Column } from "@/types/board";
import TaskCard from "./TaskCard";
import { btnCls, inputCls } from "./ui";
type Props = { column: Column; onOpen: (id: string) => void; onDragStart: (id: string) => void;
  onDropTask: (columnId: string, dropOnTaskId: string | null) => void; onCreate: (columnId: string, title: string) => Promise<boolean> };
export default function BoardColumn({ column, onOpen, onDragStart, onDropTask, onCreate }: Props) {
  const [over, setOver] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  async function add(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    if (await onCreate(column.id, title.trim())) setTitle("");
    setBusy(false);
  }
  return (
    <section aria-label={column.name}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onDropTask(column.id, null); }}
      className={`flex max-h-[calc(100vh-8rem)] flex-col rounded-lg border bg-[#161d2e] p-3 ${over ? "border-teal-300" : "border-[#242d44]"}`}>
      <h2 className="mb-3 flex items-center justify-between text-sm font-medium text-slate-200">{column.name}<span className="text-xs text-slate-500">{column.tasks.length}</span></h2>
      <ul className="flex min-h-[2rem] flex-1 flex-col gap-2 overflow-y-auto">
        {column.tasks.map((t) => <TaskCard key={t.id} task={t} onOpen={onOpen} onDragStart={onDragStart} onDropOn={(id) => onDropTask(column.id, id)} />)}
      </ul>
      <form onSubmit={add} className="mt-3 flex gap-2">
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="Add a card" aria-label={`Add a card to ${column.name}`} className={inputCls} />
        <button disabled={busy || !title.trim()} className={`${btnCls} shrink-0`}>Add</button>
      </form>
    </section>
  );
}
