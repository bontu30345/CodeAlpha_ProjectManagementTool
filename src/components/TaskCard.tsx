"use client";
import type { Task } from "@/types/board";
export default function TaskCard({ task, onOpen, onDragStart, onDropOn }: { task: Task; onOpen: (id: string) => void; onDragStart: (id: string) => void; onDropOn: (id: string) => void }) {
  return (
    <li draggable
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", task.id); onDragStart(task.id); }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onDropOn(task.id); }}
      className="cursor-grab rounded-md border border-[#2a3550] bg-[#1c2540] active:cursor-grabbing">
      <button onClick={() => onOpen(task.id)} className="block w-full p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-200">
        <span className="block break-words text-sm text-slate-100">{task.title}</span>
        {(task.assignee || (task._count?.comments ?? 0) > 0) && (
          <span className="mt-2 flex items-center justify-between text-xs text-slate-400">
            {task.assignee ? <span className="flex items-center gap-1.5" title={task.assignee.name}><span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#71e5aa] text-[10px] font-bold text-[#0b1220]" aria-hidden="true">{task.assignee.name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase()}</span><span>{task.assignee.name}</span></span> : <span />}
            {(task._count?.comments ?? 0) > 0 && <span>{task._count!.comments} comment{task._count!.comments === 1 ? "" : "s"}</span>}
          </span>
        )}
      </button>
    </li>
  );
}
