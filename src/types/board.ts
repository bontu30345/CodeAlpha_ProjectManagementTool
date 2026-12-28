export type Task = { id: string; columnId: string; title: string; description: string; position: number; version: number; createdAt?: string; dueDate?: string | null; completedAt?: string | null;
  assignee: { id: string; name: string } | null; assignees?: { id: string; name: string }[]; _count?: { comments: number } };
export type Column = { id: string; name: string; position: number; taskCount?: number; tasks: Task[] };
export type Board = { id: string; slug?: string; name: string; description?: string; columns: Column[]; myRole: "OWNER" | "MEMBER"; members?: { id: string; name: string; role: "OWNER" | "MEMBER" }[] };
export type Comment = { id: string; body: string; createdAt: string; author: { id: string; name: string } };
