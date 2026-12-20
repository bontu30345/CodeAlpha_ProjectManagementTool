export type Role = "OWNER" | "MEMBER";
export type Action = "project:read" | "project:delete" | "member:manage" | "task:write" | "comment:write";

const MATRIX: Record<Role, ReadonlySet<Action>> = {
  OWNER: new Set<Action>(["project:read", "project:delete", "member:manage", "task:write", "comment:write"]),
  MEMBER: new Set<Action>(["project:read", "task:write", "comment:write"]),
};

/** `role` is null/undefined for non-members: always denied. */
export function can(role: Role | null | undefined, action: Action): boolean {
  return !!role && MATRIX[role].has(action);
}
