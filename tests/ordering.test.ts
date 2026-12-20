import { describe, it, expect } from "vitest";
import { positionBetween, rebalance, GAP } from "../src/lib/ordering";
describe("ordering", () => {
  it("empty list", () => expect(positionBetween(null, null)).toBe(GAP));
  it("top / bottom", () => { expect(positionBetween(null, 10)).toBeLessThan(10); expect(positionBetween(10, null)).toBeGreaterThan(10); });
  it("between", () => expect(positionBetween(1, 3)).toBe(2));
  it("signals rebalance when gap exhausted", () => expect(positionBetween(1, 1 + 1e-9)).toBeNull());
  it("rebalance preserves order", () => { const m = rebalance(["a", "b", "c"]); expect(m.get("a")!).toBeLessThan(m.get("b")!); expect(m.get("b")!).toBeLessThan(m.get("c")!); });
});
