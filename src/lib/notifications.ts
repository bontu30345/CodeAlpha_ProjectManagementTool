export function pickRecipients(input: {
  actorId: string;
  assigneeId?: string | null;
  priorCommenterIds?: string[];
}): string[] {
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
