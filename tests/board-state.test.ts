import { describe, it, expect } from "vitest";
import { moveLocal, afterIdFor, updateTaskAssignee, applyUniqueEvents } from "../src/lib/board-state";
const t = (id: string, columnId: string) => ({ id, columnId, title: id, description: "", position: 0, version: 0, assignee: null });
const cols = () => [{ id: "A", name: "A", position: 1, tasks: [t("1", "A"), t("2", "A")] }, { id: "B", name: "B", position: 2, tasks: [t("3", "B")] }];
describe("board-state", () => {
  it("moves across columns after anchor", () => { const r = moveLocal(cols(), "1", "B", "3")!; expect(r[1].tasks.map((x) => x.id)).toEqual(["3", "1"]); expect(r[0].tasks.map((x) => x.id)).toEqual(["2"]); });
  it("moves to top with null anchor", () => expect(moveLocal(cols(), "2", "B", null)![1].tasks[0].id).toBe("2"));
  it("rejects missing anchor", () => expect(moveLocal(cols(), "1", "B", "nope")).toBeNull());
  it("afterIdFor", () => { const c = cols()[0]; expect(afterIdFor(c, "1", "2")).toBeNull(); expect(afterIdFor(c, "2", null)).toBe("1"); expect(afterIdFor(cols()[1], "1", null)).toBe("3"); });
  it("updates assignee", () => {
    const updated = updateTaskAssignee(cols(), "1", { id: "u", name: "User" });
    expect(updated[0].tasks[0].assignee?.name).toBe("User");
  });
  it("deduplicates events", () => {
    expect(applyUniqueEvents([{ id: "1" }], [{ id: "1" }, { id: "2" }])).toEqual([{ id: "1" }, { id: "2" }]);
  });
});
