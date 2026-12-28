import { describe, expect, it } from "vitest";
import { addCommentIfMissing, CommentInputError, normalizeCommentBody } from "../src/lib/comments";

describe("comment input", () => {
  it("trims valid comment text", () => {
    expect(normalizeCommentBody("  hello  ")).toBe("hello");
  });
  it("rejects whitespace and overlong comments", () => {
    expect(() => normalizeCommentBody("   ")).toThrow(CommentInputError);
    expect(() => normalizeCommentBody("x".repeat(2001))).toThrow(CommentInputError);
  });
  it("deduplicates live comments by id", () => {
    const comment = { id: "c1", body: "hello" };
    expect(addCommentIfMissing([], comment)).toEqual([comment]);
    expect(addCommentIfMissing([comment], comment)).toEqual([comment]);
  });
});
