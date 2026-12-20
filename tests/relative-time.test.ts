import { describe, expect, it } from "vitest";
import { relativeTime } from "../src/lib/relative-time";

describe("relativeTime", () => {
  const now = new Date("2025-01-01T12:00:00Z");
  it("formats minutes and hours", () => {
    expect(relativeTime("2025-01-01T11:55:00Z", now)).toBe("5m ago");
    expect(relativeTime("2025-01-01T10:00:00Z", now)).toBe("2h ago");
  });
});
