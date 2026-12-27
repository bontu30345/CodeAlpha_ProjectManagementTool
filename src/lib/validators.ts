import { z } from "zod";
const id = z.string().cuid();
export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  name: z.string().trim().min(1).max(80),
  password: z.string().min(10).max(128),
});
export const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(128) });
export const createProjectSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(2000).default(""),
});
export const moveSchema = z.object({
  columnId: id,
  afterTaskId: id.nullable(),          // null = top of column
  expectedVersion: z.number().int().min(0),
});
export const commentSchema = z.object({ body: z.string().trim().min(1, "Comment can't be empty").max(2000, "Comment can't exceed 2000 characters") });
export const idParam = id;
