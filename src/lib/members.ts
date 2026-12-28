export type MemberLike = { id: string; role: "OWNER" | "MEMBER" };

export function canDemoteOrRemove(members: MemberLike[], targetId: string): boolean {
  const target = members.find((member) => member.id === targetId);
  if (!target) return false;
  if (target.role !== "OWNER") return true;
  return members.filter((member) => member.role === "OWNER").length > 1;
}

export function isProjectMember(memberIds: string[], userId: string): boolean {
  return memberIds.includes(userId);
}
