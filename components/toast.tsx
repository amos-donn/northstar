"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Check, Info, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/ui-utils";

type ToastKind = "default" | "success" | "error" | "warning";

interface ToastItem {
  id: number;
  title: string;
  description?: string;
  kind: ToastKind;
}

type Notify = (
  title: string,
  options?: { description?: string; kind?: ToastKind },
) => void;

const ToastContext = createContext<Notify>(() => undefined);

export function useToast(): Notify {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setItems((previous) => previous.filter((item) => item.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const notify = useCallback(
    (
      title: string,
      options?: { description?: string; kind?: ToastKind },
    ) => {
      idRef.current += 1;
      const id = idRef.current;
      setItems((previous) => [
        ...previous.slice(-2),
        {
          id,
          title,
          description: options?.description,
          kind: options?.kind ?? "default",
        },
      ]);
      const timer = setTimeout(
        () => dismiss(id),
        options?.kind === "error" ? 6000 : 4200,
      );
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((timer) => clearTimeout(timer));
      map.clear();
    };
  }, []);

  const value = useMemo(() => notify, [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-[230] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2"
      >
        {items.map((item) => {
          const Icon =
            item.kind === "success"
              ? Check
              : item.kind === "error" || item.kind === "warning"
                ? TriangleAlert
                : Info;
          return (
            <div
              key={item.id}
              role="status"
              className={cn(
                "pointer-events-auto flex items-start gap-3 rounded-[9px] border border-white/[0.12] border-t-white/[0.16] bg-[#18181B] px-3.5 py-3 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] animate-toast",
                item.kind === "error"
                  ? "border-[#FF5A1F]/30"
                  : item.kind === "success"
                    ? "border-[#22C55E]/25"
                    : "border-white/[0.12]",
              )}
            >
              <span
                className={cn(
                  "mt-[1px] grid h-4 w-4 shrink-0 place-items-center",
                  item.kind === "success"
                    ? "text-[#4ADE80]"
                    : item.kind === "error" || item.kind === "warning"
                      ? "text-[#FB923C]"
                      : "text-[#A1A1AA]",
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium leading-snug tracking-[-0.01em] text-[#FAFAFA]">
                  {item.title}
                </p>
                {item.description ? (
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[#A1A1AA]">
                    {item.description}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
                className="-mr-1 mt-[-2px] grid h-6 w-6 place-items-center rounded-[4px] text-[#71717A] transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-3 w-3" aria-hidden />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
