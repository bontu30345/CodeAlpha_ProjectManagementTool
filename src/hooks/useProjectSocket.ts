"use client";
import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";

export type BoardEventName = "card:created" | "card:moved" | "card:updated" | "card:deleted" | "comment:added" | "comment:deleted" | "board:updated";
export type BoardEnvelope<T = any> = { id: string; event: BoardEventName; projectId: string; ts: number; payload: T };
export type ProjectSocketHandlers = {
  onCardCreated?: (e: BoardEnvelope) => void;
  onCardMoved?: (e: BoardEnvelope) => void;
  onCardUpdated?: (e: BoardEnvelope) => void;
  onCardDeleted?: (e: BoardEnvelope) => void;
  onCommentAdded?: (e: BoardEnvelope) => void;
  onCommentDeleted?: (e: BoardEnvelope) => void;
  onBoardUpdated?: (e: BoardEnvelope) => void;
  /** Refetch the board: after a reconnect, on tab focus while offline, and every 30s while offline. */
  onResync?: () => void;
};
export type SocketStatus = "connecting" | "live" | "offline";
const POLL_MS = 30_000;
const SEEN_MAX = 500;

export function useProjectSocket(projectId: string | null, handlers: ProjectSocketHandlers): SocketStatus {
  const [status, setStatus] = useState<SocketStatus>("connecting");
  const handlersRef = useRef(handlers);
  useEffect(() => { handlersRef.current = handlers; });

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL;
    if (!projectId || !url) { setStatus("offline"); return; }
    let disposed = false, hasJoined = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    const seen = new Set<string>(); const queue: string[] = [];
    const safe = (fn?: (...a: any[]) => void, ...args: any[]) => { try { fn?.(...args); } catch { /* consumer errors must not break the socket */ } };
    const resync = () => safe(handlersRef.current.onResync);
    const startPolling = () => { if (!pollTimer && !disposed) pollTimer = setInterval(resync, POLL_MS); };
    const stopPolling = () => { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } };
    const goOffline = () => { if (!disposed) { setStatus("offline"); startPolling(); } };
    const isDup = (id?: string) => {
      if (!id) return false;
      if (seen.has(id)) return true;
      seen.add(id); queue.push(id);
      if (queue.length > SEEN_MAX) seen.delete(queue.shift()!);
      return false;
    };

    let socket: Socket;
    try {
      socket = io(url, { withCredentials: true, transports: ["websocket", "polling"], reconnection: true, reconnectionAttempts: Infinity,
        reconnectionDelay: 1000, reconnectionDelayMax: 15_000, randomizationFactor: 0.5, timeout: 8000 });
    } catch { goOffline(); return; }

    const join = () => {
      setStatus("connecting");
      socket.timeout(5000).emit("join", projectId, (timeoutErr: unknown, res?: { ok: boolean; code?: string }) => {
      if (disposed) return;
      if (timeoutErr || !res?.ok) { if (res?.code === "FORBIDDEN" || res?.code === "BAD_ID") socket.disconnect(); goOffline(); return; }
      setStatus("live"); stopPolling();
      if (hasJoined) resync(); // events may have been missed while disconnected
      hasJoined = true;
      });
    };
    const listen = (name: BoardEventName, key: keyof ProjectSocketHandlers) => socket.on(name, (env: BoardEnvelope) => {
      if (!env || env.projectId !== projectId || isDup(env.id)) return;
      safe(handlersRef.current[key] as any, env);
    });
    listen("card:created", "onCardCreated"); listen("card:moved", "onCardMoved"); listen("comment:added", "onCommentAdded");
    listen("card:updated", "onCardUpdated"); listen("card:deleted", "onCardDeleted"); listen("comment:deleted", "onCommentDeleted");
    listen("board:updated", "onBoardUpdated");
    socket.on("connect", join); socket.on("disconnect", goOffline); socket.on("connect_error", () => { if (!disposed) setStatus("connecting"); startPolling(); });
    const onVisible = () => { if (document.visibilityState === "visible" && !socket.connected) resync(); };
    document.addEventListener("visibilitychange", onVisible);
    setStatus("connecting");

    return () => {
      disposed = true; stopPolling();
      document.removeEventListener("visibilitychange", onVisible);
      try { if (socket.connected) socket.emit("leave", projectId); socket.removeAllListeners(); socket.disconnect(); } catch { /* teardown must not throw */ }
    };
  }, [projectId]);
  return status;
}
