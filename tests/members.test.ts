import { describe, expect, it } from "vitest";
import { isProjectMember } from "../src/lib/members";

describe("project membership", () => {
  it("accepts only a user in the project's member ids", () => {
    expect(isProjectMember(["alice", "bob"], "bob")).toBe(true);
    expect(isProjectMember(["alice", "bob"], "mallory")).toBe(false);
  });
});
