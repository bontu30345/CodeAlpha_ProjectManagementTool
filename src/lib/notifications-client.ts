import { api } from "./client-api";

type Notification = { id: string; projectId: string; taskId?: string | null; message: string; createdAt: string; readAt?: string | null; userId: string };

let inflight: { userId: string; promise: Promise<{ items: Notification[]; unreadCount: number }> } | null = null;

export async function fetchNotifications(userId: string) {
  if (inflight?.userId === userId) return inflight.promise;
  const promise = api<{ items: Notification[]; unreadCount: number }>(`/api/notifications?limit=20&for=${encodeURIComponent(userId)}`);
  inflight = { userId, promise };
  window.setTimeout(() => { if (inflight?.promise === promise) inflight = null; }, 25);
  return promise;
}

export type { Notification };
