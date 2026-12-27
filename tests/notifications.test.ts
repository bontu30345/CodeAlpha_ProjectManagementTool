import { describe, expect, it } from "vitest";
import { pickRecipients, visibleNotificationsToUser } from "../src/lib/notifications";

describe("notification recipients", () => {
  it("assigns TASK_ASSIGNED only to the new assignee and never the actor", () => {
    expect(pickRecipients({ kind: "TASK_ASSIGNED", actorId: "alice", assigneeId: "bob" })).toEqual(["bob"]);
    expect(pickRecipients({ kind: "TASK_ASSIGNED", actorId: "alice", assigneeId: "alice" })).toEqual([]);
  });
  it("adds only the added project user", () => {
    expect(pickRecipients({ kind: "ADDED_TO_PROJECT", actorId: "alice", addedUserId: "bob" })).toEqual(["bob"]);
  });
  it("deduplicates assignee and commenters and excludes actor", () => {
    expect(pickRecipients({ kind: "COMMENT_ADDED", actorId: "a", assigneeId: "b", priorCommenterIds: ["b", "c", "a"] })).toEqual(["b", "c"]);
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
