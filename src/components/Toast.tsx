
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { Check, X } from "lucide-react";

type Item = {
  id: number;
  message: string;
  type?: "success" | "error" | "info";
  actionLabel?: string;
  onAction?: () => void;
};

type Push = (t: Omit<Item, "id">) => void;

const Ctx = createContext<Push>(() => {});

export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);

  const dismiss = useCallback(
    (id: number) => {
      setItems((list) => list.filter((item) => item.id !== id));
    },
    []
  );

  const push = useCallback<Push>(
    (toast) => {
      const id = Date.now() + Math.random();

      setItems((list) => [
        ...list.slice(-3),
        { ...toast, id },
      ]);

      setTimeout(() => dismiss(id), 3500);
    },
    [dismiss]
  );

  return (
    <Ctx.Provider value={push}>
      {children}

      <div
        className="fixed bottom-4 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
        role="status"
        aria-live="polite"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className={`flex items-start gap-3 rounded-lg border p-3 text-sm shadow-xl ${
              item.type === "success"
                ? "border-emerald-400/40 bg-[#10251d] text-emerald-100"
                : item.type === "error" || item.type === undefined
                  ? "border-rose-400/40 bg-[#24171b] text-rose-100"
                  : "border-sky-400/40 bg-[#17202a] text-sky-100"
            }`}
          >
            {item.type === "success" ? (
              <Check size={18} className="mt-0.5 shrink-0" />
            ) : item.type === "error" || item.type === undefined ? (
              <X size={18} className="mt-0.5 shrink-0" />
            ) : null}

            <p className="flex-1">{item.message}</p>

            {item.actionLabel && (
              <button
                className="font-medium text-teal-300 underline"
                onClick={() => {
                  item.onAction?.();
                  dismiss(item.id);
                }}
              >
                {item.actionLabel}
              </button>
            )}

            <button
              aria-label="Dismiss"
              className="text-current/70 hover:text-white"
              onClick={() => dismiss(item.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
