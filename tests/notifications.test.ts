import { describe, expect, it } from "vitest";
import { pickRecipients, visibleNotificationsToUser } from "../src/lib/notifications";

describe("notification recipients", () => {
  it("deduplicates assignee and commenters and excludes actor", () => {
    expect(pickRecipients({ actorId: "a", assigneeId: "b", priorCommenterIds: ["b", "c", "a"] })).toEqual(["b", "c"]);
  });

  it("never exposes A notifications to B", () => {
    const rows = [
      { id: "1", userId: "a", actorId: "b" },
      { id: "2", userId: "b", actorId: "a" },
    ];
    expect(visibleNotificationsToUser(rows, "b").map((row) => row.id)).toEqual(["2"]);
  });

  it("never returns an actor's own notification as visible", () => {
    expect(visibleNotificationsToUser([{ id: "1", userId: "a", actorId: "a" }], "a")).toEqual([]);
  });
});
