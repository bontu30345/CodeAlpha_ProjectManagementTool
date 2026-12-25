import { z } from "zod";
const id = z.string().cuid();
export const createTaskSchema = z.object({
  columnId: id,
  title: z.string().trim().min(1, "Title can't be empty").max(200),
  description: z.string().max(5000).default(""),
  assigneeId: id.nullable().optional(),
});
export const updateTaskSchema = z.object({
  title: z.string().trim().min(1, "Title can't be empty").max(200).optional(),
  description: z.string().max(5000).optional(),
  assigneeId: id.nullable().optional(),
  dueDate: z.string().datetime({ offset: true }).nullable().optional(),
  completed: z.boolean().optional(),
}).refine((v) => Object.values(v).some((x) => x !== undefined), { message: "Provide at least one field to update" });
export const updateProjectSchema = z.object({
  name: z.string().trim().min(1, "Name can't be empty").max(100).optional(),
  description: z.string().trim().max(2000).optional(),
}).refine((v) => v.name !== undefined || v.description !== undefined, { message: "Provide a field to update" });
export const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  role: z.enum(["OWNER", "MEMBER"]).default("MEMBER"),
});
