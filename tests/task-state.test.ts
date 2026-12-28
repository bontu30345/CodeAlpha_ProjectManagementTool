import { describe, expect, it } from "vitest";
import { isDone } from "@/lib/task-state";

describe("isDone", () => {
  const columns = [{ id: "todo", position: 1 }, { id: "done", position: 2 }];

  it("uses the last non-archived column rather than a display name", () => {
    expect(isDone({ columnId: "done", completedAt: null }, columns[1], columns)).toBe(true);
    expect(isDone({ columnId: "todo", completedAt: null }, columns[0], columns)).toBe(false);
  });

  it("keeps completedAt as an explicit done signal", () => {
    expect(isDone({ columnId: "todo", completedAt: new Date("2026-12-26T12:00:00Z") }, columns[0], columns)).toBe(true);
  });
});
