
"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { io, type Socket } from "socket.io-client";
import { useToast } from "./Toast";

type SocketContextValue = {
  socket: Socket | null;
  notificationEvent: number;
};

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  notificationEvent: 0,
});

export function useSharedSocket() {
  return useContext(SocketContext);
}

export default function SocketProvider({
  children,
}: {
  children: ReactNode;
}) {
  const toast = useToast();

  const socketRef = useRef<Socket | null>(null);

  const [socket, setSocket] = useState<Socket | null>(null);
  const [notificationEvent, setNotificationEvent] = useState(0);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL;

    if (!url) {
      console.error("NEXT_PUBLIC_SOCKET_URL is not configured.");
      return;
    }

    const next = io(url, {
      withCredentials: true,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketRef.current = next;
    setSocket(next);

    const notification = () => {
      setNotificationEvent((value) => value + 1);

      toast({
        message: "New notification",
        type: "success",
      });
    };

    next.on("notification:created", notification);

    next.on("connect", () => {
      console.info("Socket connected:", next.id);
    });

    next.on("connect_error", (error) => {
      console.error("Socket connection error:", error.message);
    });

    next.on("disconnect", (reason) => {
      console.warn("Socket disconnected:", reason);
    });

    return () => {
      next.off("notification:created", notification);
      next.disconnect();

      socketRef.current = null;
      setSocket(null);
    };
  }, [toast]);

  const value = useMemo(
    () => ({
      socket,
      notificationEvent,
    }),
    [socket, notificationEvent]
  );

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
}
