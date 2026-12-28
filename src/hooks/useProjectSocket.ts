
"use client";

import { useEffect, useRef, useState } from "react";
import { useSharedSocket } from "@/components/SocketProvider";

export type BoardEventName =
  | "card:created"
  | "card:moved"
  | "card:updated"
  | "card:deleted"
  | "comment:added"
  | "comment:deleted"
  | "board:updated";

export type BoardEnvelope<T = any> = {
  id: string;
  event: BoardEventName;
  projectId: string;
  ts: number;
  payload: T;
};

export type ProjectSocketHandlers = {
  onCardCreated?: (e: BoardEnvelope) => void;
  onCardMoved?: (e: BoardEnvelope) => void;
  onCardUpdated?: (e: BoardEnvelope) => void;
  onCardDeleted?: (e: BoardEnvelope) => void;
  onCommentAdded?: (e: BoardEnvelope) => void;
  onCommentDeleted?: (e: BoardEnvelope) => void;
  onBoardUpdated?: (e: BoardEnvelope) => void;
  onResync?: () => void;
};

export type SocketStatus = "connecting" | "live" | "offline";

const POLL_MS = 30_000;
const SEEN_MAX = 500;

export function useProjectSocket(
  projectId: string | null,
  handlers: ProjectSocketHandlers
): SocketStatus {
  const [status, setStatus] = useState<SocketStatus>("connecting");

  const { socket } = useSharedSocket();

  const handlersRef = useRef(handlers);

  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!projectId || !socket) {
      setStatus("offline");
      return;
    }

    let disposed = false;
    let hasJoined = false;

    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const seen = new Set<string>();
    const queue: string[] = [];

    const safe = (
      fn?: (...args: any[]) => void,
      ...args: any[]
    ) => {
      try {
        fn?.(...args);
      } catch {
        // Consumer errors must not break the socket.
      }
    };

    const resync = () => {
      safe(handlersRef.current.onResync);
    };

    const startPolling = () => {
      if (!pollTimer && !disposed) {
        pollTimer = setInterval(resync, POLL_MS);
      }
    };

    const stopPolling = () => {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    const goOffline = () => {
      if (!disposed) {
        setStatus("offline");
        startPolling();
      }
    };

    const isDup = (id?: string) => {
      if (!id) return false;

      if (seen.has(id)) return true;

      seen.add(id);
      queue.push(id);

      if (queue.length > SEEN_MAX) {
        seen.delete(queue.shift()!);
      }

      return false;
    };

    const join = () => {
      if (disposed || !socket.connected) return;

      setStatus("connecting");

      socket.timeout(5000).emit(
        "join",
        projectId,
        (
          timeoutErr: unknown,
          res?: { ok: boolean; code?: string }
        ) => {
          if (disposed) return;

          if (timeoutErr || !res?.ok) {
            if (
              res?.code === "FORBIDDEN" ||
              res?.code === "BAD_ID"
            ) {
              console.error(
                "Project socket join rejected:",
                res.code
              );
              socket.disconnect();
            }

            goOffline();
            return;
          }

          setStatus("live");
          stopPolling();

          if (hasJoined) {
            resync();
          }

          hasJoined = true;
        }
      );
    };

    const listeners: Array<
      [string, (...args: any[]) => void]
    > = [];

    const listen = (
      name: BoardEventName,
      key: keyof ProjectSocketHandlers
    ) => {
      const listener = (env: BoardEnvelope) => {
        if (
          !env ||
          env.projectId !== projectId ||
          isDup(env.id)
        ) {
          return;
        }

        safe(handlersRef.current[key] as any, env);
      };

      listeners.push([name, listener]);
      socket.on(name, listener);
    };

    listen("card:created", "onCardCreated");
    listen("card:moved", "onCardMoved");
    listen("comment:added", "onCommentAdded");
    listen("card:updated", "onCardUpdated");
    listen("card:deleted", "onCardDeleted");
    listen("comment:deleted", "onCommentDeleted");
    listen("board:updated", "onBoardUpdated");

    const onConnect = () => join();
    const onDisconnect = () => goOffline();
    const onConnectError = (error: Error) => {
      console.error("Project socket connection error:", error.message);
      goOffline();
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);

    listeners.push(
      ["connect", onConnect],
      ["disconnect", onDisconnect],
      ["connect_error", onConnectError]
    );

    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        !socket.connected
      ) {
        resync();
      }
    };

    document.addEventListener("visibilitychange", onVisible);

    setStatus("connecting");

    // Important: join immediately if the socket connected
    // before this project hook registered its listeners.
    if (socket.connected) {
      join();
    } else {
      goOffline();
    }

    return () => {
      disposed = true;

      stopPolling();

      document.removeEventListener(
        "visibilitychange",
        onVisible
      );

      try {
        if (socket.connected) {
          socket.emit("leave", projectId);
        }

        for (const [name, listener] of listeners) {
          socket.off(name, listener);
        }
      } catch {
        // Teardown must not throw.
      }
    };
  }, [projectId, socket]);

  return status;
}
