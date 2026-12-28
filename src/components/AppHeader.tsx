"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, FolderKanban, LogOut, Settings, UserPlus, Users } from "lucide-react";
import { api } from "@/lib/client-api";
import { fetchNotifications, type Notification } from "@/lib/notifications-client";
import { useSharedSocket } from "./SocketProvider";

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";
}

export default function AppHeader({ user, breadcrumb = "Projects", projectId }: { user: { id: string; name: string; email: string }; breadcrumb?: string; projectId?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [ringing, setRinging] = useState(false);
  const { socket, notificationEvent } = useSharedSocket();
  const previousUnread = useRef<number | null>(null);
  const ringTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const socketConnected = useRef(false);
  const lastFocusFetch = useRef(0);
  const fetchGeneration = useRef("");
  const fetchedFor = useRef("");

  async function refreshNotifications() {
    try {
      const result = await fetchNotifications(user.id);
      if (fetchGeneration.current !== user.id) return;
      setNotifications(result.items);
      if (previousUnread.current !== null && result.unreadCount > previousUnread.current) {
        setRinging(true);
        if (ringTimer.current) clearTimeout(ringTimer.current);
        ringTimer.current = setTimeout(() => setRinging(false), 1600);
      }
      previousUnread.current = result.unreadCount;
      setUnreadCount(result.unreadCount);
    } catch { /* REST fallback and socket status are handled by the board */ }
  }

  useEffect(() => {
    fetchGeneration.current = user.id;
    setNotifications([]);
    setUnreadCount(0);
    previousUnread.current = null;
    if (fetchedFor.current !== user.id) {
      fetchedFor.current = user.id;
      void refreshNotifications();
    }
  }, [user.id]);

  useEffect(() => {
    let poll: ReturnType<typeof setInterval> | null = null;
    const startPoll = () => { if (!poll) poll = setInterval(() => { if (!socketConnected.current) void refreshNotifications(); }, 45_000); };
    const stopPoll = () => { if (poll) { clearInterval(poll); poll = null; } };
    const connected = () => { socketConnected.current = true; stopPoll(); };
    const disconnected = () => { socketConnected.current = false; startPoll(); };
    socket?.on("connect", connected);
    socket?.on("disconnect", disconnected);
    socket?.on("connect_error", disconnected);
    if (!socket?.connected) startPoll();
    const onFocus = () => {
      const now = Date.now();
      if (now - lastFocusFetch.current >= 10_000) { lastFocusFetch.current = now; void refreshNotifications(); }
    };
    window.addEventListener("focus", onFocus);
    const outside = (event: MouseEvent) => { if (!rootRef.current?.contains(event.target as Node)) { setOpen(false); setNotificationsOpen(false); } };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); setNotificationsOpen(false); } };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      stopPoll(); window.removeEventListener("focus", onFocus); document.removeEventListener("mousedown", outside); document.removeEventListener("keydown", escape);
      socket?.off("connect", connected); socket?.off("disconnect", disconnected); socket?.off("connect_error", disconnected);
    };
  }, [user.id, socket]);

  useEffect(() => {
    if (notificationEvent > 0) void refreshNotifications();
  }, [notificationEvent]);

  async function markAllRead(keepUnread = false) {
    const ids = notifications.filter((item) => !item.readAt).map((item) => item.id);
    if (!ids.length) return;
    const snapshot = notifications;
    const now = new Date().toISOString();
    setNotifications((items) => items.map((item) => ids.includes(item.id) ? { ...item, readAt: now } : item));
    if (!keepUnread) setUnreadCount(0);
    try { await api("/api/notifications/read", { method: "PATCH", body: JSON.stringify({ ids }) }); }
    catch { setNotifications(snapshot); setUnreadCount(snapshot.filter((item) => !item.readAt).length); }
  }

  async function openNotifications() {
    const next = !notificationsOpen;
    setOpen(false);
    setNotificationsOpen(next);
    if (next) await markAllRead(true);
    else setUnreadCount(0);
  }

  async function openNotification(item: Notification) {
    if (!item.readAt) {
      const snapshot = notifications;
      setNotifications((items) => items.map((row) => row.id === item.id ? { ...row, readAt: new Date().toISOString() } : row));
      setUnreadCount((count) => Math.max(0, count - 1));
      try { await api("/api/notifications/read", { method: "PATCH", body: JSON.stringify({ ids: [item.id] }) }); }
      catch { setNotifications(snapshot); setUnreadCount(snapshot.filter((row) => !row.readAt).length); }
    }
    setNotificationsOpen(false);
    router.push(`/projects/${item.projectId}/board${item.taskId ? `?task=${item.taskId}` : ""}`);
  }

  async function signOut() {
    setNotifications([]);
    setUnreadCount(0);
    fetchedFor.current = "";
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
          <button type="button" aria-label="Notifications" aria-expanded={notificationsOpen} onClick={() => void openNotifications()} className={`relative flex h-11 w-11 items-center justify-center rounded-full text-slate-300 hover:bg-[#171d28] ${ringing ? "notification-ring" : ""}`} >
            <Bell aria-hidden="true" size={20} />
            {unreadCount > 0 && <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unreadCount > 9 ? "9+" : unreadCount}</span>}
          </button>
          {notificationsOpen && (
            <>
              <div className="fixed inset-0 z-40 bg-black/60 sm:hidden" onClick={() => setNotificationsOpen(false)} />
              <div className="fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-2xl border border-[#2a3550] bg-[#0d121a] p-2 shadow-2xl sm:absolute sm:inset-auto sm:right-0 sm:mt-2 sm:w-[22rem] sm:rounded-xl">
                <div className="flex items-center justify-between px-2 py-2"><strong className="text-sm text-white">Notifications</strong><button onClick={() => void markAllRead()} className="min-h-11 text-xs text-[#71e5aa]">Mark all read</button></div>
                <div className="max-h-[70dvh] overflow-y-auto sm:max-h-80">
                  {notifications.length === 0 ? <p className="p-3 text-sm text-slate-400">No notifications.</p> : notifications.map((item) => (
                    <button key={item.id} type="button" onClick={() => void openNotification(item)} className={`relative block w-full rounded-md px-3 py-3 text-left text-sm hover:bg-[#171d28] ${item.readAt ? "text-slate-500" : "text-slate-200"}`}>
                      {!item.readAt && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#71e5aa]" />}
                      {item.message}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
        <div className="relative">
          <button type="button" aria-label="Open account menu" aria-haspopup="menu" aria-expanded={open} onClick={() => { setOpen((v) => !v); setNotificationsOpen(false); }} className="flex h-11 items-center gap-2 rounded-full text-sm text-slate-200">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#202734] text-xs font-bold">{initials(user.name)}</span>
            <span className="hidden md:inline">{user.name}</span>
            <ChevronDown size={14} className="hidden text-slate-500 md:block" />
          </button>
          {open && (
            <div role="menu" className="absolute right-0 z-30 mt-2 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-[#2a3550] bg-[#0d121a] shadow-2xl">
              <div className="border-b border-[#2a3550] px-4 py-4">
                <p className="mb-3 text-[11px] font-bold tracking-[0.16em] text-slate-500">ACCOUNT</p>
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#71e5aa] text-sm font-bold text-[#071019]">{initials(user.name)}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{user.name}</p>
                    <p className="truncate text-xs text-slate-400">{user.email}</p>
                  </div>
                </div>
              </div>
              <div className="p-2">
                <p className="px-2 pb-1 pt-2 text-[11px] font-bold tracking-[0.16em] text-slate-500">APPLICATION / WORKSPACE</p>
                <Link href="/projects" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-slate-200 hover:bg-[#171d28]"><FolderKanban size={17} className="text-slate-400" />All projects</Link>
                <Link href="/projects?create=1" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-slate-200 hover:bg-[#171d28]"><UserPlus size={17} className="text-slate-400" />Create project</Link>
              </div>
              {projectId && (
                <div className="border-t border-[#2a3550] p-2">
                  <p className="px-2 pb-1 pt-2 text-[11px] font-bold tracking-[0.16em] text-slate-500">WORKSPACE</p>
                  <Link href={`/projects?drawer=${projectId}&tab=settings`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-slate-200 hover:bg-[#171d28]"><Settings size={17} className="text-slate-400" />Workspace settings</Link>
                  <Link href={`/projects?drawer=${projectId}&tab=members&invite=1`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-slate-200 hover:bg-[#171d28]"><Users size={17} className="text-slate-400" />Manage members</Link>
                </div>
              )}
              <div className="border-t border-[#2a3550] p-2">
                <p className="px-2 pb-1 pt-2 text-[11px] font-bold tracking-[0.16em] text-slate-500">SESSION</p>
                <button onClick={signOut} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm text-rose-300 hover:bg-[#171d28]"><LogOut size={17} />Log out</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
