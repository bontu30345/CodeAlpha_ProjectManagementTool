"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client-api";

type Notification = { id: string; projectId: string; taskId?: string | null; message: string; createdAt: string; readAt?: string | null };

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";
}

export default function AppHeader({ user, breadcrumb = "Projects" }: { user: { name: string; email: string }; breadcrumb?: string }) {
  const [open, setOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  async function refreshNotifications() {
    try {
      const result = await api<{ items: Notification[]; unreadCount: number }>("/api/notifications?limit=20");
      setNotifications(result.items);
      setUnreadCount(result.unreadCount);
    } catch { /* REST fallback and socket status are handled by the board */ }
  }

  useEffect(() => {
    void refreshNotifications();
    const timer = window.setInterval(refreshNotifications, 30_000);
    const onFocus = () => void refreshNotifications();
    window.addEventListener("focus", onFocus);
    const outside = (event: MouseEvent) => { if (!rootRef.current?.contains(event.target as Node)) { setOpen(false); setNotificationsOpen(false); } };
    document.addEventListener("mousedown", outside);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", onFocus); document.removeEventListener("mousedown", outside); };
  }, []);

  async function markAllRead() {
    await api("/api/notifications/read", { method: "PATCH", body: JSON.stringify({ all: true }) });
    await refreshNotifications();
  }

  async function signOut() {
    await api("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <header className="h-[64px] border-b border-[#1d2430] bg-[#06090e]">
      <div ref={rootRef} className="mx-auto flex h-full max-w-[1180px] items-center gap-3 px-5">
        <Link href="/projects" className="flex items-center gap-3" aria-label="CodeAlpha projects">
          <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#71e5aa] font-bold text-[#071019]">C</span>
          <span className="hidden text-lg font-bold text-white sm:inline">CodeAlpha</span>
        </Link>
        <span className="max-w-28 truncate text-sm text-slate-400 sm:max-w-none">/ {breadcrumb}</span>
        <div className="relative ml-auto">
          <button type="button" aria-label="Notifications" onClick={() => setNotificationsOpen((v) => !v)} className="relative flex h-11 w-11 items-center justify-center rounded-full text-slate-300 hover:bg-[#171d28]" >
            <span aria-hidden="true">Bell</span>
            {unreadCount > 0 && <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unreadCount}</span>}
          </button>
          {notificationsOpen && (
            <div className="absolute right-0 z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-[#2a3550] bg-[#0d121a] p-2 shadow-2xl">
              <div className="flex items-center justify-between px-2 py-1"><strong className="text-sm text-white">Notifications</strong><button onClick={markAllRead} className="text-xs text-[#71e5aa]">Mark all read</button></div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? <p className="p-3 text-sm text-slate-400">No notifications.</p> : notifications.map((item) => (
                  <Link key={item.id} href={`/projects/${item.projectId}/board${item.taskId ? `?task=${item.taskId}` : ""}`} onClick={() => setNotificationsOpen(false)} className="block rounded-md px-3 py-2 text-sm text-slate-300 hover:bg-[#171d28]">
                    {item.message}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="relative">
          <button type="button" onClick={() => setOpen((v) => !v)} className="flex h-11 items-center gap-2 rounded-full text-sm text-slate-200">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#202734] text-xs font-bold">{initials(user.name)}</span>
            <span className="hidden md:inline">{user.name}</span>
          </button>
          {open && (
            <div className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-[#2a3550] bg-[#0d121a] p-2 shadow-2xl">
              <p className="px-3 py-2 text-sm text-slate-400">{user.email}</p>
              <Link href="/projects" className="block rounded-md px-3 py-2 text-sm text-slate-300 hover:bg-[#171d28]">All projects</Link>
              <button onClick={signOut} className="w-full rounded-md px-3 py-2 text-left text-sm text-rose-300 hover:bg-[#171d28]">Log out</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
