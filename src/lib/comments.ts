export function normalizeCommentBody(value: unknown): string {
  if (typeof value !== "string") throw new CommentInputError("COMMENT_REQUIRED", "Comment text is required");
  const body = value.trim();
  if (!body) throw new CommentInputError("COMMENT_REQUIRED", "Comment can't be empty");
  if (body.length > 2000) throw new CommentInputError("COMMENT_TOO_LONG", "Comment can't exceed 2000 characters");
  return body;
}

export class CommentInputError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

export function addCommentIfMissing<T extends { id: string }>(comments: T[], comment: T): T[] {
  return comments.some((item) => item.id === comment.id) ? comments : [comment, ...comments];
}
