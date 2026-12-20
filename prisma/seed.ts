import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";
const prisma = new PrismaClient();
async function main() {
  const pw = await hashPassword("demo-password-1");
  const [a, b] = await Promise.all(["alice", "bob"].map((n) =>
    prisma.user.upsert({ where: { email: `${n}@demo.dev` }, update: {}, create: { email: `${n}@demo.dev`, name: n, passwordHash: pw } })));
  const p = await prisma.project.create({ data: { name: "Demo Launch" } });
  await prisma.projectMember.createMany({ data: [{ projectId: p.id, userId: a.id, role: "OWNER" }, { projectId: p.id, userId: b.id, role: "MEMBER" }] });
  const cols = await Promise.all(["Backlog", "In Progress", "Review", "Done"].map((name, i) => prisma.boardColumn.create({ data: { projectId: p.id, name, position: (i + 1) * 1024 } })));
  await prisma.taskCard.createMany({ data: [
    { columnId: cols[0].id, title: "Write landing copy", position: 1024, assigneeId: b.id },
    { columnId: cols[0].id, title: "Set up CI", position: 2048 },
    { columnId: cols[1].id, title: "Build Kanban board", position: 1024, assigneeId: a.id } ] });
}
main().finally(() => prisma.$disconnect());
