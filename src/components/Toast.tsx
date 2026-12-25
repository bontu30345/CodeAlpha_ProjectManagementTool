"use client";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
type Item = { id: number; message: string; type?: "success" | "error" | "info"; actionLabel?: string; onAction?: () => void };
type Push = (t: Omit<Item, "id">) => void;
const Ctx = createContext<Push>(() => {});
export const useToast = () => useContext(Ctx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const dismiss = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), []);
  const push = useCallback<Push>((t) => {
    const id = Date.now() + Math.random();
    setItems((l) => [...l.slice(-3), { ...t, id }]);
    setTimeout(() => dismiss(id), 3500);
  }, [dismiss]);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`flex items-start gap-3 rounded-lg border p-3 text-sm shadow-xl ${t.type === "success" ? "border-emerald-400/40 bg-[#10251d] text-emerald-100" : t.type === "error" || t.type === undefined ? "border-rose-400/40 bg-[#24171b] text-rose-100" : "border-sky-400/40 bg-[#17202a] text-sky-100"}`}>
            {t.type === "success" ? <Check size={18} className="mt-0.5 shrink-0" /> : t.type === "error" || t.type === undefined ? <X size={18} className="mt-0.5 shrink-0" /> : null}
            <p className="flex-1">{t.message}</p>
            {t.actionLabel && <button className="font-medium text-teal-300 underline" onClick={() => { t.onAction?.(); dismiss(t.id); }}>{t.actionLabel}</button>}
            <button aria-label="Dismiss" className="text-current/70 hover:text-white" onClick={() => dismiss(t.id)}>×</button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
