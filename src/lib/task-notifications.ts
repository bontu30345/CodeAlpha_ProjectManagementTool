import { prisma } from "./prisma";
import { emitToUser } from "./events";

export type TaskNotificationType = "TASK_ASSIGNED" | "TASK_REASSIGNED" | "TASK_DUE_CHANGED" | "TASK_MENTIONED";

export function notificationTimeBucket(date = new Date()) {
  return Math.floor(date.getTime() / 60_000);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]!));
}

export function taskEmailHtml(input: { taskTitle: string; projectName: string; actorName: string; dueDate?: string | null; link: string; message: string }) {
  const due = input.dueDate ? escapeHtml(input.dueDate) : "No due date";
  return `<!doctype html><html><body style="margin:0;background:#06090e;font-family:Arial,sans-serif;color:#e2e8f0"><table role="presentation" width="100%" style="background:#06090e;padding:32px 16px"><tr><td align="center"><table role="presentation" width="600" style="max-width:600px;width:100%;background:#0d121a;border:1px solid #2a3550;border-radius:14px;overflow:hidden"><tr><td style="padding:20px 24px;background:#111827;border-bottom:1px solid #2a3550"><span style="display:inline-block;background:#71e5aa;color:#071019;font-weight:bold;border-radius:9px;padding:8px 10px">C</span><span style="font-weight:bold;font-size:18px;margin-left:10px">CodeAlpha</span></td></tr><tr><td style="padding:28px 24px"><p style="margin:0 0 18px;color:#cbd5e1">${escapeHtml(input.message)}</p><h1 style="margin:0 0 16px;font-size:22px;color:#fff">${escapeHtml(input.taskTitle)}</h1><table role="presentation" style="width:100%;background:#161d2e;border-radius:10px;padding:16px"><tr><td style="padding:5px;color:#94a3b8">Project</td><td style="padding:5px;text-align:right;color:#fff">${escapeHtml(input.projectName)}</td></tr><tr><td style="padding:5px;color:#94a3b8">Assigned by</td><td style="padding:5px;text-align:right;color:#fff">${escapeHtml(input.actorName)}</td></tr><tr><td style="padding:5px;color:#94a3b8">Due date</td><td style="padding:5px;text-align:right;color:#fff">${due}</td></tr></table><a href="${escapeHtml(input.link)}" style="display:inline-block;margin-top:22px;background:#71e5aa;color:#071019;text-decoration:none;font-weight:bold;border-radius:9px;padding:12px 18px">View task</a></td></tr></table></td></tr></table></body></html>`;
}

export async function sendTaskNotification(input: {
  recipientId: string;
  actorId: string;
  projectId: string;
  taskId: string;
  type: TaskNotificationType;
  message: string;
  fingerprint: string;
  emailSubject: string;
}) {
  if (await prisma.notification.findFirst({ where: { userId: input.recipientId, fingerprint: input.fingerprint }, select: { id: true } })) return null;
  await prisma.notification.createMany({
    data: [{ userId: input.recipientId, actorId: input.actorId, projectId: input.projectId, taskId: input.taskId, type: input.type, message: input.message, fingerprint: input.fingerprint }],
    skipDuplicates: true,
  });
  const notification = await prisma.notification.findFirst({ where: { userId: input.recipientId, fingerprint: input.fingerprint } });
  if (!notification) return null;

  void emitToUser(input.recipientId, "notification:created", notification);

  return notification;
}

export async function sendTaskEmail(notification: { userId: string; actorId: string; projectId: string; taskId: string | null; message: string }, emailSubject: string) {
  if (!notification.taskId) return;
  const [recipient, actor, project, task] = await Promise.all([
    prisma.user.findUnique({ where: { id: notification.userId }, select: { email: true } }),
    prisma.user.findUnique({ where: { id: notification.actorId }, select: { name: true } }),
    prisma.project.findUnique({ where: { id: notification.projectId }, select: { name: true, slug: true } }),
    prisma.taskCard.findUnique({ where: { id: notification.taskId }, select: { title: true, dueDate: true } }),
  ]);
  if (!recipient || !actor || !project || !task) return;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn("RESEND_API_KEY is not configured; in-app notification created without email.");
    return;
  }
  const origin = (process.env.APP_ORIGIN ?? "http://localhost:3000").replace(/\/$/, "");
  const dueDate = task.dueDate ? task.dueDate.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : null;
  const link = `${origin}/projects/${project.slug}/board?task=${encodeURIComponent(notification.taskId)}`;
  try {
    const { Resend } = await import("resend");
    const resend = new Resend(apiKey);
    const result = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL ?? "CodeAlpha <onboarding@resend.dev>",
      to: recipient.email,
      subject: emailSubject,
      html: taskEmailHtml({ taskTitle: task.title, projectName: project.name, actorName: actor.name, dueDate, link, message: notification.message }),
    });
    if (result.error) console.error("Resend delivery failed", result.error);
  } catch (error) {
    console.error("Resend email failed", error);
  }
}

export function mentionedMemberIds(body: string, members: { id: string; name: string; email: string }[]) {
  const mentions = new Set(Array.from(body.matchAll(/@([\p{L}\p{N}_.-]+)/gu), (match) => match[1].toLowerCase()));
  return members.filter((member) => {
    const nameTokens = member.name.toLowerCase().split(/\s+/).filter(Boolean);
    const slug = member.name.toLowerCase().replace(/[^a-z0-9]+/g, ".");
    const emailLocal = member.email.split("@")[0].toLowerCase();
    return [...mentions].some((mention) => mention === emailLocal || mention === slug || nameTokens.includes(mention));
  }).map((member) => member.id);
}
