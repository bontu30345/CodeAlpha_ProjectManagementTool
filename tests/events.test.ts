import { describe, expect, it, vi } from "vitest";
import { emit } from "../src/lib/events";

describe("socket emit failure", () => {
  it("swallows a socket server outage and resolves", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("socket down"); }));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(emit("project-1", "card:updated", { taskId: "task-1" })).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
    vi.unstubAllGlobals();
  });
});
