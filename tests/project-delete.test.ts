import { describe, expect, it } from "vitest";
import { isDeleteConfirmed } from "../src/lib/project-delete";

describe("isDeleteConfirmed", () => {
  it("rejects empty and wrong case text", () => {
    expect(isDeleteConfirmed("", "Launch")).toBe(false);
    expect(isDeleteConfirmed("launch", "Launch")).toBe(false);
  });

  it("trims surrounding whitespace", () => {
    expect(isDeleteConfirmed("  Launch  ", "Launch")).toBe(true);
  });

  it("requires an exact case-sensitive match", () => {
    expect(isDeleteConfirmed("Launch extra", "Launch")).toBe(false);
    expect(isDeleteConfirmed("Launch", "Launch")).toBe(true);
  });
});
