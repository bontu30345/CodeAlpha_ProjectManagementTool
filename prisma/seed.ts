import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";

const prisma = new PrismaClient();

async function main() {
  const pw = await hashPassword("demo-password-1");
  const alice = await prisma.user.upsert({ where: { email: "alice@demo.dev" }, update: { passwordHash: pw }, create: { email: "alice@demo.dev", name: "Alice Demo", passwordHash: pw } });
  const bob = await prisma.user.upsert({ where: { email: "bob@demo.dev" }, update: { passwordHash: pw }, create: { email: "bob@demo.dev", name: "Bob Demo", passwordHash: pw } });

  await prisma.project.deleteMany({ where: { slug: "demo-launch" } });
  const project = await prisma.project.create({
    data: {
      name: "Demo Launch",
      slug: "demo-launch",
      description: "A seed project for trying the collaborative board.",
      members: {
        create: [
          { userId: alice.id, role: "OWNER" },
          { userId: bob.id, role: "MEMBER" },
        ],
      },
    },
  });
  const columns = await Promise.all(["Backlog", "In Progress", "Review", "Done"].map((name, index) =>
    prisma.boardColumn.create({ data: { projectId: project.id, name, position: (index + 1) * 1024 } }),
  ));
  const cards = await Promise.all([
    prisma.taskCard.create({ data: { columnId: columns[0].id, title: "Write landing copy", position: 1024, assigneeId: bob.id, dueDate: new Date("2026-12-28T12:00:00.000Z") } }),
    prisma.taskCard.create({ data: { columnId: columns[0].id, title: "Set up CI", position: 2048, assigneeId: alice.id, dueDate: new Date("2026-12-30T12:00:00.000Z") } }),
    prisma.taskCard.create({ data: { columnId: columns[1].id, title: "Build Kanban board", position: 1024, assigneeId: alice.id, dueDate: new Date("2027-01-02T12:00:00.000Z") } }),
    prisma.taskCard.create({ data: { columnId: columns[1].id, title: "Add project members", position: 2048, assigneeId: bob.id, dueDate: new Date("2027-01-04T12:00:00.000Z") } }),
    prisma.taskCard.create({ data: { columnId: columns[2].id, title: "Review notifications", position: 1024, assigneeId: bob.id, dueDate: new Date("2027-01-06T12:00:00.000Z") } }),
    prisma.taskCard.create({ data: { columnId: columns[3].id, title: "Publish demo", position: 1024, assigneeId: alice.id, dueDate: new Date("2027-01-08T12:00:00.000Z") } }),
  ]);
  await prisma.taskComment.createMany({ data: [
    { taskId: cards[0].id, authorId: alice.id, body: "Please keep the headline concise." },
    { taskId: cards[0].id, authorId: bob.id, body: "Draft is ready for review." },
    { taskId: cards[2].id, authorId: alice.id, body: "Drag-and-drop and touch moves are in scope." },
  ] });
  await prisma.notification.createMany({ data: [
    { userId: bob.id, actorId: alice.id, projectId: project.id, taskId: cards[0].id, type: "TASK_ASSIGNED", message: "Alice assigned you to Write landing copy" },
    { userId: alice.id, actorId: bob.id, projectId: project.id, taskId: cards[0].id, type: "COMMENT_ADDED", message: "Bob commented on Write landing copy" },
  ] });
}

main().finally(() => prisma.$disconnect());
