import { describe, expect, it } from "vitest";
import { mentionedMemberIds, taskEmailHtml } from "../src/lib/task-notifications";

describe("task notification helpers", () => {
  it("matches mentions to project members without notifying the author", () => {
    const members = [
      { id: "alice", name: "Alice Example", email: "alice@example.com" },
      { id: "bob", name: "Bob Example", email: "bob@example.com" },
    ];
    expect(mentionedMemberIds("Please review this @alice and @bob.example", members)).toEqual(["alice", "bob"]);
  });

  it("renders branded task email with task and project context", () => {
    const html = taskEmailHtml({
      taskTitle: "<Launch>",
      projectName: "Platform",
      actorName: "Alice",
      dueDate: "Jan 2, 2027",
      link: "https://example.com/projects/platform/board?task=123",
      message: "You were assigned",
    });
    expect(html).toContain("CodeAlpha");
    expect(html).toContain("&lt;Launch&gt;");
    expect(html).toContain("Jan 2, 2027");
    expect(html).toContain("View task");
  });
});
