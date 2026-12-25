export const DEFAULT_PROJECT_COLUMNS = ["Backlog", "In Progress", "Review", "Done"] as const;

export function defaultProjectWorkflowSentence() {
  return `Your board starts with ${DEFAULT_PROJECT_COLUMNS.join(" → ")}. You can rename, add or archive lists anytime.`;
}
