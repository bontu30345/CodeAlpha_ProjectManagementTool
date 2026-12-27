import { api } from "./client-api";

type Notification = { id: string; projectId: string; taskId?: string | null; message: string; createdAt: string; readAt?: string | null; userId: string };

export async function fetchNotifications(_userId: string) {
  return api<{ items: Notification[]; unreadCount: number }>("/api/notifications?limit=20");
}

export type { Notification };
