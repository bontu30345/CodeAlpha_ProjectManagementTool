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

const suite = testUrl ? describe : describe.skip;
suite("parallel project creation", () => {
  let userId = "";
  const slugs: string[] = [];
  beforeAll(async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const user = await prisma.user.create({ data: { email: `project-${suffix}@test.local`, name: "Project User", passwordHash: "test" } });
    userId = state.userId = user.id;
  });
  afterAll(async () => {
    await prisma.project.deleteMany({ where: { slug: { startsWith: "parallel-project" } } });
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
    await prisma.$disconnect();
  });

  it("allows concurrent same-name creates with unique slugs", async () => {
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
