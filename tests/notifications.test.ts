import { describe, expect, it } from "vitest";
import { pickRecipients } from "../src/lib/notifications";

describe("notification recipients", () => {
  it("deduplicates assignee and commenters and excludes actor", () => {
    expect(pickRecipients({ actorId: "a", assigneeId: "b", priorCommenterIds: ["b", "c", "a"] })).toEqual(["b", "c"]);
  });
});
