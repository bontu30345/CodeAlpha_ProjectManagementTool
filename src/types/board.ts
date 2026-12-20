export type Task = { id: string; columnId: string; title: string; description: string; position: number; version: number;
  assignee: { id: string; name: string } | null; _count?: { comments: number } };
export type Column = { id: string; name: string; position: number; tasks: Task[] };
export type Board = { id: string; name: string; columns: Column[]; myRole: "OWNER" | "MEMBER" };
export type Comment = { id: string; body: string; createdAt: string; author: { id: string; name: string } };
