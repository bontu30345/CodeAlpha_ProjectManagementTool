import { describe, it, expect } from "vitest";
import { can } from "../src/lib/permissions";
describe("permissions", () => {
  it("non-members denied everything", () => { expect(can(null, "project:read")).toBe(false); expect(can(undefined, "task:write")).toBe(false); });
  it("members can work but not manage", () => { expect(can("MEMBER", "task:write")).toBe(true); expect(can("MEMBER", "member:manage")).toBe(false); expect(can("MEMBER", "project:delete")).toBe(false); });
  it("owners can do all", () => expect(can("OWNER", "project:delete")).toBe(true));
});
