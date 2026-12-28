import { describe, expect, it } from "vitest";

describe("date-only due dates", () => {
  it("displays the picked UTC calendar day", () => {
    const picked = "2026-12-26";
    const stored = new Date(`${picked}T12:00:00.000Z`);
    expect(stored.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" })).toBe("Dec 26");
  });
});
