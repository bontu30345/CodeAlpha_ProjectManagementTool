import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) console.log("Skipping project integration tests: TEST_DATABASE_URL is unset");
const state = vi.hoisted(() => ({ userId: null as string | null, testUrl: process.env.TEST_DATABASE_URL as string | undefined }));
vi.mock("@/lib/auth", () => ({ currentUserId: async () => state.userId }));
vi.mock("@/lib/prisma", async () => {
  if (!state.testUrl) return { prisma: {} };
  const { PrismaClient } = await import("@prisma/client");
  return { prisma: new PrismaClient({ datasources: { db: { url: state.testUrl } } }) };
});

import { prisma } from "@/lib/prisma";
import { POST } from "@/app/api/projects/route";
import { DELETE as deleteProject } from "@/app/api/projects/[projectId]/route";

const suite = testUrl ? describe : describe.skip;
suite("parallel project creation", () => {
  let userId = "";
  const slugs: string[] = [];
  beforeAll(async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const user = await prisma.user.create({ data: { email: `project-${suffix}@test.local`, name: "Project User", passwordHash: "test" } });
    userId = state.userId = user.id;
  });

  const deleteSuite = testUrl ? describe : describe.skip;
  deleteSuite("owner project deletion", () => {
    let ownerId = "", memberId = "", outsiderId = "";
    let projectId = "", otherProjectId = "", columnId = "", taskId = "", commentId = "", notificationId = "";
    beforeAll(async () => {
      const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const users = await prisma.user.createMany({ data: [
        { email: `delete-owner-${suffix}@test.local`, name: "Delete Owner", passwordHash: "test" },
        { email: `delete-member-${suffix}@test.local`, name: "Delete Member", passwordHash: "test" },
        { email: `delete-outsider-${suffix}@test.local`, name: "Delete Outsider", passwordHash: "test" },
      ] });
      expect(users.count).toBe(3);
      const usersByEmail = await prisma.user.findMany({ where: { email: { endsWith: `-${suffix}@test.local` } } });
      const byName = new Map(usersByEmail.map((user) => [user.name, user]));
      ownerId = byName.get("Delete Owner")!.id;
      memberId = byName.get("Delete Member")!.id;
      outsiderId = byName.get("Delete Outsider")!.id;

      const project = await prisma.project.create({ data: { name: "Delete Me", slug: `delete-me-${suffix}`, description: "" } });
      projectId = project.id;
      await prisma.projectMember.createMany({ data: [
        { projectId, userId: ownerId, role: "OWNER" },
        { projectId, userId: memberId, role: "MEMBER" },
      ] });
      const column = await prisma.boardColumn.create({ data: { projectId, name: "Todo", position: 1 } });
      columnId = column.id;
      const task = await prisma.taskCard.create({ data: { columnId, title: "Delete card", position: 1 } });
      taskId = task.id;
      const comment = await prisma.taskComment.create({ data: { taskId, authorId: ownerId, body: "Delete comment" } });
      commentId = comment.id;
      const notification = await prisma.notification.create({ data: { userId: memberId, actorId: ownerId, projectId, taskId, type: "COMMENT_ADDED", message: "Delete notification" } });
      notificationId = notification.id;

      const other = await prisma.project.create({ data: { name: "Untouched", slug: `untouched-${suffix}`, description: "" } });
      otherProjectId = other.id;
    });

    afterAll(async () => {
      await prisma.project.deleteMany({ where: { id: { in: [projectId, otherProjectId].filter(Boolean) } } });
      await prisma.user.deleteMany({ where: { id: { in: [ownerId, memberId, outsiderId].filter(Boolean) } } });
    });

    it("deletes only for the owner and cascades all project data", async () => {
      state.userId = null;
      expect((await deleteProject(new Request(`http://localhost/api/projects/${projectId}`, { method: "DELETE" }), { params: Promise.resolve({ projectId }) } as any)).status).toBe(401);

      state.userId = memberId;
      expect((await deleteProject(new Request(`http://localhost/api/projects/${projectId}`, { method: "DELETE" }), { params: Promise.resolve({ projectId }) } as any)).status).toBe(403);
      expect(await prisma.project.findUnique({ where: { id: projectId } })).not.toBeNull();

      state.userId = outsiderId;
      expect((await deleteProject(new Request(`http://localhost/api/projects/${projectId}`, { method: "DELETE" }), { params: Promise.resolve({ projectId }) } as any)).status).toBe(404);

      state.userId = ownerId;
      const response = await deleteProject(new Request(`http://localhost/api/projects/${projectId}`, { method: "DELETE" }), { params: Promise.resolve({ projectId }) } as any);
      expect(response.status).toBe(200);
      expect((await response.json()).data).toEqual({ deleted: true });

      expect(await prisma.project.findUnique({ where: { id: projectId } })).toBeNull();
      expect(await prisma.projectMember.count({ where: { projectId } })).toBe(0);
      expect(await prisma.boardColumn.count({ where: { id: columnId } })).toBe(0);
      expect(await prisma.taskCard.count({ where: { id: taskId } })).toBe(0);
      expect(await prisma.taskComment.count({ where: { id: commentId } })).toBe(0);
      expect(await prisma.notification.count({ where: { id: notificationId } })).toBe(0);
      expect(await prisma.project.findUnique({ where: { id: otherProjectId } })).not.toBeNull();

      expect((await deleteProject(new Request(`http://localhost/api/projects/${projectId}`, { method: "DELETE" }), { params: Promise.resolve({ projectId }) } as any)).status).toBe(404);
    });
  });
  afterAll(async () => {
    await prisma.project.deleteMany({ where: { slug: { startsWith: "parallel-project" } } });
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
    await prisma.$disconnect();
  });

  it("allows concurrent same-name creates with unique slugs", async () => {
    state.userId = userId;
    const responses = await Promise.all([
      POST(new Request("http://localhost/api/projects", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Parallel Project", description: "" }) }), {} as any),
      POST(new Request("http://localhost/api/projects", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Parallel Project", description: "" }) }), {} as any),
    ]);
    expect(responses.map((response) => response.status)).toEqual([201, 201]);
    const projects = await prisma.project.findMany({ where: { slug: { startsWith: "parallel-project" } }, select: { slug: true } });
    slugs.push(...projects.map((project) => project.slug));
    expect(new Set(slugs).size).toBe(2);
  });
});
