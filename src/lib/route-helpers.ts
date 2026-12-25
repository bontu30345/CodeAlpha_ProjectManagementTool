import { idParam } from "./validators";
import { err } from "./api";
export function parseId(v: unknown, label = "id"): string {
  const r = idParam.safeParse(v);
  if (!r.success) throw err(400, "BAD_ID", `Malformed ${label}`);
  return r.data;
}
export async function readJson(req: Request): Promise<unknown> {
  try { return await req.json(); } catch { throw err(400, "BAD_JSON", "Malformed JSON"); }
}
export const isPrismaCode = (e: unknown, code: string) => (e as any)?.code === code;
export const TASK_SELECT = {
  id: true, columnId: true, title: true, description: true, position: true, version: true, createdAt: true, dueDate: true, completedAt: true,
  assignee: { select: { id: true, name: true } },
} as const;
