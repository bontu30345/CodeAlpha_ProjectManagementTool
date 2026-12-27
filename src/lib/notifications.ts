export function pickRecipients(input: {
  actorId: string;
  assigneeId?: string | null;
  priorCommenterIds?: string[];
  kind?: "TASK_ASSIGNED" | "COMMENT_ADDED" | "ADDED_TO_PROJECT";
  addedUserId?: string | null;
}): string[] {
  if (input.kind === "TASK_ASSIGNED") {
    return input.assigneeId && input.assigneeId !== input.actorId ? [input.assigneeId] : [];
  }
  if (input.kind === "ADDED_TO_PROJECT") {
    return input.addedUserId && input.addedUserId !== input.actorId ? [input.addedUserId] : [];
  }
  const ids = new Set<string>();
  if (input.assigneeId) ids.add(input.assigneeId);
  for (const id of input.priorCommenterIds ?? []) ids.add(id);
  ids.delete(input.actorId);
  return [...ids];
}

export function visibleNotificationsToUser<T extends { userId: string; actorId?: string | null }>(
  rows: T[],
  userId: string,
) {
  return rows.filter((row) => row.userId === userId && row.actorId !== userId);
}
