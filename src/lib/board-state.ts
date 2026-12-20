import type { Column } from "@/types/board";
/** Pure optimistic move. Returns null if the task, column or anchor can't be found. */
export function moveLocal(cols: Column[], taskId: string, toColumnId: string, afterTaskId: string | null): Column[] | null {
  const task = cols.flatMap((c) => c.tasks).find((t) => t.id === taskId);
  if (!task) return null;
  const next = cols.map((c) => ({ ...c, tasks: c.tasks.filter((t) => t.id !== taskId) }));
  const target = next.find((c) => c.id === toColumnId);
  if (!target) return null;
  let idx = 0;
  if (afterTaskId) {
    const i = target.tasks.findIndex((t) => t.id === afterTaskId);
    if (i < 0) return null;
    idx = i + 1;
  }
  target.tasks.splice(idx, 0, { ...task, columnId: toColumnId });
  return next;
}
/** Card to place after, given the card being dropped on (null = dropped on column body => append). */
export function afterIdFor(col: Column, draggedId: string, dropOnTaskId: string | null): string | null {
  const sibs = col.tasks.filter((t) => t.id !== draggedId);
  if (dropOnTaskId === null) return sibs.at(-1)?.id ?? null;
  const i = sibs.findIndex((t) => t.id === dropOnTaskId);
  return i < 0 ? sibs.at(-1)?.id ?? null : sibs[i - 1]?.id ?? null;
}
