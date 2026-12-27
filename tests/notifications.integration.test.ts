import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) console.log("Skipping notification integration tests: TEST_DATABASE_URL is unset");
const state = vi.hoisted(() => ({ userId: null as string | null, testUrl: process.env.TEST_DATABASE_URL as string | undefined }));
vi.mock("@/lib/auth", () => ({ currentUserId: async () => state.userId }));
vi.mock("@/lib/events", () => ({ emit: vi.fn(async () => {}), emitToUser: vi.fn(async () => {}) }));
vi.mock("@/lib/task-notifications", () => ({ sendTaskNotification: vi.fn(async () => {}), mentionedMemberIds: () => [] }));
vi.mock("@/lib/prisma", async () => {
  if (!state.testUrl) return { prisma: {} };
  const { PrismaClient } = await import("@prisma/client");
  return { prisma: new PrismaClient({ datasources: { db: { url: state.testUrl } } }) };
});

import { prisma } from "@/lib/prisma";
import { PATCH as updateTask } from "@/app/api/tasks/[taskId]/route";
import { POST as addComment } from "@/app/api/tasks/[taskId]/comments/route";

const suite = testUrl ? describe : describe.skip;
suite("notification recipient integration", () => {
  let projectId = "", taskId = "", alice = "", bob = "", third = "";
  beforeAll(async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    await prisma.user.createMany({ data: [
      { email: `alice-${suffix}@test.local`, name: "Alice", passwordHash: "test" },
      { email: `bob-${suffix}@test.local`, name: "Bob", passwordHash: "test" },
      { email: `third-${suffix}@test.local`, name: "Third", passwordHash: "test" },
    ] });
    const users = await prisma.user.findMany({ where: { email: { endsWith: `-${suffix}@test.local` } } });
    const map = new Map(users.map((u) => [u.name, u]));
    alice = map.get("Alice")!.id; bob = map.get("Bob")!.id; third = map.get("Third")!.id;
    const project = await prisma.project.create({ data: { slug: `notify-${suffix}`, name: "Notification test" } });
    projectId = project.id;
    await prisma.projectMember.createMany({ data: [alice, bob, third].map((userId) => ({ projectId, userId, role: userId === alice ? "OWNER" as const : "MEMBER" as const })) });
    const column = await prisma.boardColumn.create({ data: { projectId, name: "Todo", position: 1 } });
    taskId = (await prisma.taskCard.create({ data: { columnId: column.id, title: "Notify", position: 1 } })).id;
  });
  afterAll(async () => {
    if (projectId) await prisma.project.delete({ where: { id: projectId } });
    await prisma.user.deleteMany({ where: { id: { in: [alice, bob, third].filter(Boolean) } } });
    await prisma.$disconnect();
  });

  it("targets assignment and comment notifications by recipient", async () => {
    state.userId = alice;
    await updateTask(new Request(`http://localhost/api/tasks/${taskId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ assigneeId: bob }) }), { params: Promise.resolve({ taskId }) } as any);
    expect(await prisma.notification.count({ where: { userId: bob, readAt: null } })).toBe(1);
    expect(await prisma.notification.count({ where: { userId: alice, readAt: null } })).toBe(0);
    expect(await prisma.notification.count({ where: { userId: third, readAt: null } })).toBe(0);

    await prisma.taskComment.create({ data: { taskId, authorId: alice, body: "Alice prior comment" } });
    state.userId = bob;
    await addComment(new Request(`http://localhost/api/tasks/${taskId}/comments`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ body: "Bob comments" }) }), { params: Promise.resolve({ taskId }) } as any);
    expect(await prisma.notification.count({ where: { userId: alice, readAt: null } })).toBe(1);
    expect(await prisma.notification.count({ where: { userId: bob, readAt: null } })).toBe(1);
  });
});
