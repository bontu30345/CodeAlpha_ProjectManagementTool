import { prisma } from "@/lib/prisma";
import { handler, ok, err, requireUser, requireRole, rateLimit } from "@/lib/api";
import { addMemberSchema } from "@/lib/validators-resources";
import { parseId, readJson, isPrismaCode } from "@/lib/route-helpers";
import { z } from "zod";
import { emitToUser } from "@/lib/events";

const MEMBER_SELECT = { role: true, user: { select: { id: true, name: true, email: true } } } as const;

export const GET = handler(async (_req, { params }) => {
  const userId = await requireUser();
  const projectId = parseId((await params).projectId, "project id");
  await requireRole(projectId, userId, "project:read");
  return ok(await prisma.projectMember.findMany({ where: { projectId }, orderBy: { id: "asc" }, take: 200, select: MEMBER_SELECT }));
});

export const POST = handler(async (req, { params }) => {
  const userId = await requireUser();
  const projectId = parseId((await params).projectId, "project id");
  await requireRole(projectId, userId, "member:manage");
  rateLimit(`members:add:${userId}`, 30); // limits email enumeration
  const { email, role } = addMemberSchema.parse(await readJson(req));
  const target = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!target) throw err(404, "USER_NOT_FOUND", "No account exists for that email");
  try {
    const result = await prisma.$transaction(async (tx) => {
      const member = await tx.projectMember.create({ data: { projectId, userId: target.id, role }, select: MEMBER_SELECT });
      const project = await tx.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true } });
      await tx.notification.create({ data: { userId: target.id, actorId: userId, projectId, type: "ADDED_TO_PROJECT", message: `You were added to ${project.name}` } });
      return member;
    });
    const project = await prisma.project.findUnique({ where: { id: projectId }, select: { name: true } });
    void emitToUser(target.id, "notification:created", { message: `You were added to ${project?.name ?? "a project"}`, projectId });
    return ok(result, 201);
  } catch (e) { if (isPrismaCode(e, "P2002")) throw err(409, "ALREADY_MEMBER", "That user is already a member"); throw e; }
});

export const PATCH = handler(async (req, { params }) => {
  const actorId = await requireUser();
  const projectId = parseId((await params).projectId, "project id");
  await requireRole(projectId, actorId, "member:manage");
  const body = z.object({ userId: z.string().cuid(), role: z.enum(["OWNER", "MEMBER"]) }).parse(await readJson(req));
  try {
    await prisma.$transaction(async (tx) => {
      const target = await tx.projectMember.findUnique({ where: { projectId_userId: { projectId, userId: body.userId } }, select: { id: true, role: true } });
      if (!target) throw err(404, "NOT_FOUND", "Member not found");
      if (target.role === "OWNER" && body.role !== "OWNER") {
        const ownerCount = await tx.projectMember.count({ where: { projectId, role: "OWNER" } });
        if (ownerCount <= 1) throw err(409, "LAST_OWNER", "A project must keep at least one owner");
      }
      await tx.projectMember.update({ where: { id: target.id }, data: { role: body.role } });
    }, { isolationLevel: "Serializable" });
  } catch (e) { if (isPrismaCode(e, "P2034")) throw err(409, "CONFLICT", "Concurrent change, please retry"); throw e; }
  return ok({ updated: true });
});

/** DELETE ?userId=<id>. Owners remove anyone; any member may remove themselves. */
export const DELETE = handler(async (req, { params }) => {
  const actorId = await requireUser();
  const projectId = parseId((await params).projectId, "project id");
  const targetId = parseId(new URL(req.url).searchParams.get("userId"), "userId");
  await requireRole(projectId, actorId, actorId === targetId ? "project:read" : "member:manage");
  try {
    await prisma.$transaction(async (tx) => {
      const target = await tx.projectMember.findUnique({ where: { projectId_userId: { projectId, userId: targetId } }, select: { id: true, role: true } });
      if (!target) throw err(404, "NOT_FOUND", "Member not found");
      if (target.role === "OWNER" && (await tx.projectMember.count({ where: { projectId, role: "OWNER" } })) <= 1)
        throw err(409, "LAST_OWNER", "A project must keep at least one owner");
      await tx.taskCard.updateMany({ where: { assigneeId: targetId, column: { projectId } }, data: { assigneeId: null } });
      await tx.projectMember.delete({ where: { id: target.id } });
    }, { isolationLevel: "Serializable" });
  } catch (e) { if (isPrismaCode(e, "P2034")) throw err(409, "CONFLICT", "Concurrent change, please retry"); throw e; }
  return ok({ removed: true });
});
