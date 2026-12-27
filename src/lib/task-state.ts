type DoneTask = { columnId: string; completedAt?: string | Date | null };
type DoneColumn = { id: string; position: number; archivedAt?: string | Date | null };

export function isDone(task: DoneTask, column: DoneColumn | undefined, columns: DoneColumn[]) {
  const active = columns.filter((item) => !item.archivedAt).sort((a, b) => a.position - b.position);
  const last = active.at(-1);
  return Boolean(task.completedAt) || Boolean(column && last && column.id === last.id);
}
