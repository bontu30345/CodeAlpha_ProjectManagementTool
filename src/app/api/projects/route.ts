import { prisma } from "@/lib/prisma";
import { createProjectSchema } from "@/lib/validators";
import { handler, ok, err, requireUser } from "@/lib/api";
import { GAP } from "@/lib/ordering";
import { slugify } from "@/lib/slug";
import { DEFAULT_PROJECT_COLUMNS } from "@/lib/project-defaults";

export const GET = handler(async () => {
  const userId = await requireUser();
  const projects = await prisma.project.findMany({
    where: { members: { some: { userId } } },
    select: { id: true, name: true, createdAt: true, _count: { select: { members: true } } },
    orderBy: { createdAt: "desc" }, take: 100,
  });
  return ok(projects);
});

export const POST = handler(async (req) => {
  const userId = await requireUser();
  const { name, description } = createProjectSchema.parse(await req.json().catch(() => { throw err(400, "BAD_JSON", "Malformed JSON"); }));
  const base = slugify(name);
  let project = null;
  for (let attempt = 0; attempt < 5 && !project; attempt++) {
    try {
      project = await prisma.$transaction(async (tx) => {
        let slug = base;
        let suffix = 2;
        while (await tx.project.findUnique({ where: { slug } })) slug = `${base}-${suffix++}`;
        const p = await tx.project.create({ data: { name, description, slug } });
        await tx.projectMember.create({ data: { projectId: p.id, userId, role: "OWNER" } });
        await tx.boardColumn.createMany({
          data: DEFAULT_PROJECT_COLUMNS.map((n, i) => ({ projectId: p.id, name: n, position: (i + 1) * GAP })),
        });
        return p;
      });
    } catch (e) {
      if ((e as { code?: string })?.code !== "P2002") throw e;
    }
  }
  if (!project) throw err(409, "PROJECT_SLUG_CONFLICT", "Could not create a unique project slug");
  return ok(project, 201);
});
