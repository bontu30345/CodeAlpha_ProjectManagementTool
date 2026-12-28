import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";
import { dueDateAtNoon } from "../src/lib/due-date";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await hashPassword("demo-password-1");
  const alice = await prisma.user.upsert({
    where: { email: "alice@demo.dev" },
    update: {},
    create: { email: "alice@demo.dev", name: "Alice Demo", passwordHash },
  });
  const bob = await prisma.user.upsert({
    where: { email: "bob@demo.dev" },
    update: {},
    create: { email: "bob@demo.dev", name: "Bob Demo", passwordHash },
  });

  const project = await prisma.project.upsert({
    where: { slug: "demo-launch" },
    update: {},
    create: {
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
  await prisma.projectMember.upsert({
    where: { projectId_userId: { projectId: project.id, userId: alice.id } },
    update: {},
    create: { projectId: project.id, userId: alice.id, role: "OWNER" },
  });
  await prisma.projectMember.upsert({
    where: { projectId_userId: { projectId: project.id, userId: bob.id } },
    update: {},
    create: { projectId: project.id, userId: bob.id, role: "MEMBER" },
  });

  const columnNames = ["Backlog", "In Progress", "Review", "Done"];
  const columns = [];
  for (let index = 0; index < columnNames.length; index++) {
    const name = columnNames[index];
    let column = await prisma.boardColumn.findFirst({ where: { projectId: project.id, name } });
    if (!column) column = await prisma.boardColumn.create({ data: { projectId: project.id, name, position: (index + 1) * 1024 } });
    columns.push(column);
  }

  const seedCards = [
    { column: 0, title: "Write landing copy", position: 1024, assigneeId: bob.id, due: "2026-12-28" },
    { column: 0, title: "Set up CI", position: 2048, assigneeId: alice.id, due: "2026-12-30" },
    { column: 1, title: "Build Kanban board", position: 1024, assigneeId: alice.id, due: "2027-01-02" },
    { column: 1, title: "Add project members", position: 2048, assigneeId: bob.id, due: "2027-01-04" },
    { column: 2, title: "Review notifications", position: 1024, assigneeId: bob.id, due: "2027-01-06" },
    { column: 3, title: "Publish demo", position: 1024, assigneeId: alice.id, due: "2027-01-08" },
  ];
  const cards = new Map<string, { id: string }>();
  for (const seed of seedCards) {
    let card = await prisma.taskCard.findFirst({ where: { columnId: columns[seed.column].id, title: seed.title } });
    if (!card) {
      card = await prisma.taskCard.create({
        data: { columnId: columns[seed.column].id, title: seed.title, position: seed.position, assigneeId: seed.assigneeId, dueDate: dueDateAtNoon(seed.due) },
      });
    }
    cards.set(seed.title, card);
  }

  const seedComments = [
    { card: "Write landing copy", authorId: alice.id, body: "Please keep the headline concise." },
    { card: "Write landing copy", authorId: bob.id, body: "Draft is ready for review." },
    { card: "Build Kanban board", authorId: alice.id, body: "Drag-and-drop and touch moves are in scope." },
  ];
  for (const seed of seedComments) {
    const card = cards.get(seed.card);
    if (!card) continue;
    const existing = await prisma.taskComment.findFirst({ where: { taskId: card.id, authorId: seed.authorId, body: seed.body } });
    if (!existing) await prisma.taskComment.create({ data: { taskId: card.id, authorId: seed.authorId, body: seed.body } });
  }

  const seedNotifications = [
    { card: "Write landing copy", userId: bob.id, actorId: alice.id, type: "TASK_ASSIGNED" as const, message: "Alice assigned you to Write landing copy" },
    { card: "Write landing copy", userId: alice.id, actorId: bob.id, type: "COMMENT_ADDED" as const, message: "Bob commented on Write landing copy" },
  ];
  for (const seed of seedNotifications) {
    const card = cards.get(seed.card);
    if (!card) continue;
    const existing = await prisma.notification.findFirst({ where: { projectId: project.id, taskId: card.id, userId: seed.userId, actorId: seed.actorId, type: seed.type, message: seed.message } });
    if (!existing) await prisma.notification.create({ data: { projectId: project.id, taskId: card.id, userId: seed.userId, actorId: seed.actorId, type: seed.type, message: seed.message } });
  }

  const existingCardCount = await prisma.taskCard.count({ where: { column: { projectId: project.id } } });
  if (existingCardCount > seedCards.length) {
    console.warn(`Demo Launch has ${existingCardCount} cards; seed defines ${seedCards.length}. Existing cards were preserved.`);
  }
}

main().finally(() => prisma.$disconnect());
