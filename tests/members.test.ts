import { describe, expect, it } from "vitest";
import { canDemoteOrRemove } from "../src/lib/members";

describe("member role changes", () => {
  it("allows a member to be demoted or removed", () => {
    expect(canDemoteOrRemove([{ id: "m", role: "MEMBER" }, { id: "o", role: "OWNER" }], "m")).toBe(true);
  });
  it("refuses the last owner", () => {
    expect(canDemoteOrRemove([{ id: "o", role: "OWNER" }], "o")).toBe(false);
  });
  it("allows one owner when another owner remains", () => {
    expect(canDemoteOrRemove([{ id: "o1", role: "OWNER" }, { id: "o2", role: "OWNER" }], "o1")).toBe(true);
  });
});
