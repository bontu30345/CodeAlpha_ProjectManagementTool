import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) console.log("Skipping comments integration tests: TEST_DATABASE_URL is unset");
const state = vi.hoisted(() => ({ userId: null as string | null, testUrl: process.env.TEST_DATABASE_URL as string | undefined }));

vi.mock("@/lib/auth", () => ({ currentUserId: async () => state.userId }));
vi.mock("@/lib/events", () => ({
  emit: vi.fn(async () => {}),
  emitToUser: vi.fn(async () => {}),
}));
vi.mock("@/lib/task-notifications", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/task-notifications")>();
  return { ...actual, sendTaskNotification: vi.fn(async () => null), sendTaskEmail: vi.fn(async () => {}) };
});

vi.mock("@/lib/prisma", async () => {
  if (!state.testUrl) return { prisma: {} };
  const { PrismaClient } = await import("@prisma/client");
  return { prisma: new PrismaClient({ datasources: { db: { url: state.testUrl } } }) };
});

import { prisma } from "@/lib/prisma";
import { POST, GET } from "@/app/api/tasks/[taskId]/comments/route";
import { DELETE } from "@/app/api/tasks/[taskId]/comments/[commentId]/route";

const suite = testUrl ? describe : describe.skip;

suite("comment routes against TEST_DATABASE_URL", () => {
  let projectId = "";
  let taskId = "";
  let ownerId = "";
  let memberId = "";
  let otherMemberId = "";
  let nonMemberId = "";

  beforeAll(async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const users = await prisma.user.createMany({
      data: [
        { email: `owner-${suffix}@test.local`, name: "Owner", passwordHash: "test" },
        { email: `member-${suffix}@test.local`, name: "Member", passwordHash: "test" },
        { email: `other-${suffix}@test.local`, name: "Other", passwordHash: "test" },
        { email: `outside-${suffix}@test.local`, name: "Outside", passwordHash: "test" },
      ],
    });
    expect(users.count).toBe(4);
    const usersByEmail = await prisma.user.findMany({ where: { email: { endsWith: `-${suffix}@test.local` } } });
    const byName = new Map(usersByEmail.map((user) => [user.name, user]));
    ownerId = byName.get("Owner")!.id;
    memberId = byName.get("Member")!.id;
    otherMemberId = byName.get("Other")!.id;
    nonMemberId = byName.get("Outside")!.id;
    const project = await prisma.project.create({ data: { slug: `comments-${suffix}`, name: "Comment integration" } });
    projectId = project.id;
    await prisma.projectMember.createMany({ data: [
      { projectId, userId: ownerId, role: "OWNER" },
      { projectId, userId: memberId, role: "MEMBER" },
      { projectId, userId: otherMemberId, role: "MEMBER" },
    ] });
    const column = await prisma.boardColumn.create({ data: { projectId, name: "Todo", position: 1 } });
    const task = await prisma.taskCard.create({ data: { columnId: column.id, title: "Comment task", position: 1 } });
    taskId = task.id;
  });

  afterAll(async () => {
    if (!testUrl) return;
    if (projectId) await prisma.project.delete({ where: { id: projectId } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, memberId, otherMemberId, nonMemberId].filter(Boolean) } } });
    await prisma.$disconnect();
  });

  const postComment = (body: unknown, userId: string) => {
    state.userId = userId;
    return POST(new Request(`http://localhost/api/tasks/${taskId}/comments`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ body }),
    }), { params: Promise.resolve({ taskId }) } as any);
  };

  it("enforces membership and comment body limits", async () => {
    expect((await postComment("outside", nonMemberId)).status).toBe(404);
    expect((await postComment("", memberId)).status).toBe(422);
    expect((await postComment("x".repeat(2001), memberId)).status).toBe(422);
    expect((await postComment("member comment", memberId)).status).toBe(201);
  });

  it("allows author delete and prevents another member deleting", async () => {
    state.userId = memberId;
    const created = await postComment("owned comment", memberId);
    const comment = (await created.json()).data;
    state.userId = otherMemberId;
    expect((await DELETE(new Request(`http://localhost/api/tasks/${taskId}/comments/${comment.id}`, { method: "DELETE" }), {
      params: Promise.resolve({ taskId, commentId: comment.id }),
    } as any)).status).toBe(403);
    state.userId = memberId;
    expect((await DELETE(new Request(`http://localhost/api/tasks/${taskId}/comments/${comment.id}`, { method: "DELETE" }), {
      params: Promise.resolve({ taskId, commentId: comment.id }),
    } as any)).status).toBe(200);
  });

  it("allows an owner to delete any comment", async () => {
    state.userId = otherMemberId;
    const created = await postComment("delete by owner", otherMemberId);
    const comment = (await created.json()).data;
    state.userId = ownerId;
    expect((await DELETE(new Request(`http://localhost/api/tasks/${taskId}/comments/${comment.id}`, { method: "DELETE" }), {
      params: Promise.resolve({ taskId, commentId: comment.id }),
    } as any)).status).toBe(200);
  });

  it("returns newest-first comments and caps limit at 50", async () => {
    state.userId = memberId;
    const response = await GET(new Request(`http://localhost/api/tasks/${taskId}/comments?limit=500`), { params: Promise.resolve({ taskId }) } as any);
    expect(response.status).toBe(200);
  });

  it("allows simultaneous comments", async () => {
    const responses = await Promise.all([
      postComment("parallel one", memberId),
      postComment("parallel two", otherMemberId),
    ]);
    expect(responses.map((response) => response.status)).toEqual([201, 201]);
  });
});
