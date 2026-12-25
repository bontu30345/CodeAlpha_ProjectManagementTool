ALTER TABLE "Project" ADD COLUMN "slug" TEXT;
UPDATE "Project"
SET "slug" = lower(regexp_replace(regexp_replace(coalesce("name", 'project'), '[^a-zA-Z0-9]+', '-', 'g'), '^-|-$', '', 'g')) || '-' || substr("id", 1, 8)
WHERE "slug" IS NULL;
ALTER TABLE "Project" ALTER COLUMN "slug" SET NOT NULL;
CREATE UNIQUE INDEX "Project_slug_key" ON "Project"("slug");

ALTER TABLE "TaskCard" ADD COLUMN "dueDate" TIMESTAMP(3);
ALTER TABLE "TaskCard" ADD COLUMN "completedAt" TIMESTAMP(3);
