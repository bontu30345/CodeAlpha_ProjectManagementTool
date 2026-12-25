ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'TASK_REASSIGNED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'TASK_DUE_CHANGED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'TASK_MENTIONED';

ALTER TABLE "Notification" ADD COLUMN "fingerprint" TEXT;
CREATE UNIQUE INDEX "Notification_userId_fingerprint_key" ON "Notification"("userId", "fingerprint");
