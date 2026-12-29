import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const root = process.cwd();

describe("Phase C hardening", () => {
  it("gates board metadata by membership", () => {
    const source = readFileSync(`${root}/src/app/projects/[projectId]/board/page.tsx`, "utf8");
    expect(source).toContain("members: { some: { userId } }");
    expect(source).toContain('title: "Project | CodeAlpha"');
  });

  it("requires archive confirmation and offers undo", () => {
    const column = readFileSync(`${root}/src/components/BoardColumn.tsx`, "utf8");
    const board = readFileSync(`${root}/src/components/KanbanBoard.tsx`, "utf8");
    expect(column).toContain("window.confirm");
    expect(board).toContain('actionLabel: "Undo"');
    expect(board).toContain("JSON.stringify({ archived: false })");
  });

  it("restores owner-only project deletion UI and API", () => {
    const dashboard = readFileSync(`${root}/src/components/ProjectsDashboard.tsx`, "utf8");
    const route = readFileSync(`${root}/src/app/api/projects/[projectId]/route.ts`, "utf8");
    expect(dashboard).toContain("deleteProject");
    expect(dashboard).toContain("Danger zone");
    expect(dashboard).toContain("Delete project");
    expect(route).toMatch(/export const DELETE/);
    expect(route).toContain('"project:delete"');
  });

  it("protected routes use requireUser and requireRole and do not return passwordHash", () => {
    const paths = [
      "src/app/api/projects/[projectId]/route.ts",
      "src/app/api/projects/[projectId]/members/route.ts",
      "src/app/api/projects/[projectId]/columns/route.ts",
      "src/app/api/tasks/route.ts",
      "src/app/api/tasks/[taskId]/route.ts",
      "src/app/api/tasks/[taskId]/move/route.ts",
      "src/app/api/tasks/[taskId]/comments/route.ts",
      "src/app/api/tasks/[taskId]/comments/[commentId]/route.ts",
      "src/app/api/columns/[columnId]/route.ts",
    ];
    for (const path of paths) {
      const source = readFileSync(`${root}/${path}`, "utf8");
      expect(source).toContain("requireUser");
      expect(source).toContain("requireRole");
      expect(source).not.toContain("passwordHash");
    }
    for (const path of ["src/app/api/notifications/route.ts", "src/app/api/notifications/read/route.ts"]) {
      const source = readFileSync(`${root}/${path}`, "utf8");
      expect(source).toContain("requireUser");
      expect(source).not.toContain("passwordHash");
    }
  });
});
