"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, MoreHorizontal } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/ui-utils";

/* ── Buttons ─────────────────────────────────────────────────────────────── */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-[7px] border font-medium tracking-[-0.01em] transition-[background-color,border-color,color,transform,box-shadow] duration-150 active:translate-y-[0.5px] disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "border-[#FF5A1F] bg-[#FF5A1F] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25),0_1px_2px_rgba(0,0,0,0.6)] hover:border-[#FF6E38] hover:bg-[#FF6E38]",
  secondary:
    "border-white/[0.12] border-t-white/[0.18] bg-[#18181B] text-[#FAFAFA] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] hover:border-white/[0.2] hover:bg-[#1F1F23]",
  ghost:
    "border-transparent bg-transparent text-[#A1A1AA] hover:bg-white/[0.05] hover:text-white",
  danger:
    "border-[#F87171]/25 bg-[#F87171]/10 text-[#FCA5A5] hover:border-[#F87171]/40 hover:bg-[#F87171]/15",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 px-2.5 text-[11.5px]",
  md: "h-9 px-3.5 text-[12.5px]",
  lg: "h-10 px-4 text-[13px]",
};

export function buttonClass(
  variant: ButtonVariant = "secondary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return cn(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className);
}

export function Button({
  variant = "secondary",
  size = "md",
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type="button"
      className={buttonClass(variant, size, className)}
      {...props}
    >
      {children}
    </button>
  );
}

/* ── Tooltip ─────────────────────────────────────────────────────────────── */

export function Tooltip({
  label,
  children,
  side = "top",
}: {
  label: string;
  children: ReactNode;
  side?: "top" | "bottom";
}) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(
    null,
  );

  useEffect(() => {
    if (!position) return;
    const hideNow = () => setPosition(null);
    window.addEventListener("scroll", hideNow, true);
    window.addEventListener("resize", hideNow);
    return () => {
      window.removeEventListener("scroll", hideNow, true);
      window.removeEventListener("resize", hideNow);
    };
  }, [position]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const show = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (!rect) return;
      setPosition({
        top: side === "bottom" ? rect.bottom + 7 : rect.top - 7,
        left: Math.min(
          Math.max(rect.left + rect.width / 2, 70),
          window.innerWidth - 70,
        ),
      });
    }, 90);
  };

  const hide = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setPosition(null);
  };

  return (
    <>
      <span
        ref={anchorRef}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        className="inline-flex"
      >
        {children}
      </span>
      {position && typeof document !== "undefined"
        ? createPortal(
            <span
              role="tooltip"
              style={{
                top: position.top,
                left: position.left,
                transform:
                  side === "bottom"
                    ? "translate(-50%, 0)"
                    : "translate(-50%, -100%)",
              }}
              className="pointer-events-none fixed z-[220] whitespace-nowrap rounded-[6px] border border-white/[0.1] border-t-white/[0.14] bg-[#18181B] px-2.5 py-1.5 text-[11px] text-[#E4E4E7] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.9)] animate-fade"
            >
              {label}
            </span>,
            document.body,
          )
        : null}
    </>
  );
}

export function IconButton({
  label,
  side = "top",
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  side?: "top" | "bottom";
}) {
  return (
    <Tooltip label={label} side={side}>
      <button
        type="button"
        aria-label={label}
        className={cn(
          "grid h-8 w-8 place-items-center rounded-[6px] border border-transparent text-[#A1A1AA] transition-colors duration-150 hover:border-white/[0.1] hover:bg-white/[0.05] hover:text-white disabled:pointer-events-none disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40",
          className,
        )}
        {...props}
      >
        {children}
      </button>
    </Tooltip>
  );
}

/* ── Segmented control ───────────────────────────────────────────────────── */

export interface SegmentItem {
  id: string;
  label: ReactNode;
  title?: string;
}

export function Segmented({
  items,
  value,
  onChange,
  ariaLabel,
  size = "sm",
  className,
}: {
  items: SegmentItem[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState({
    left: 0,
    width: 0,
    visible: false,
  });

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const measure = () => {
      const active = wrap.querySelector<HTMLElement>(
        `[data-segment="${value}"]`,
      );
      if (!active) return;
      setIndicator({
        left: active.offsetLeft,
        width: active.offsetWidth,
        visible: true,
      });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    window.addEventListener("resize", measure);
    void document.fonts?.ready.then(measure).catch(() => undefined);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [value, items.length]);

  return (
    <div
      ref={wrapRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-flex items-center gap-[2px] rounded-[8px] border border-white/[0.07] bg-[#0C0C0E] p-[3px] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute bottom-[3px] top-[3px] rounded-[6px] border border-[rgba(255,255,255,0.11)]",
          "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16),0_1px_2px_0_rgba(0,0,0,0.4)]",
          "transition-[left,width,opacity] duration-200 ease-out",
          !indicator.visible && "opacity-0",
        )}
        style={{
          left: indicator.left,
          width: indicator.width,
          backgroundImage:
            "linear-gradient(180deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.03) 100%)",
        }}
      />
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            data-segment={item.id}
            title={item.title}
            onClick={() => onChange(item.id)}
            className={cn(
              "relative z-10 inline-flex items-center gap-1.5 rounded-[6px] font-medium tracking-[-0.005em] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/35",
              size === "sm"
                ? "px-2.5 py-1.5 text-[11px]"
                : "px-3 py-1.5 text-[12px]",
              active ? "text-white" : "text-[#A1A1AA] hover:text-[#D4D4D8]",
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

/* ── Labels, meters, badges ──────────────────────────────────────────────── */

export function MicroLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "text-[11px] font-medium tracking-[-0.005em] text-[#A1A1AA]",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SectionHead({
  index,
  title,
  meta,
  className,
}: {
  index: string;
  title: string;
  meta?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-end justify-between gap-4 border-b border-white/[0.07] pb-2.5",
        className,
      )}
    >
      <div className="flex items-baseline gap-2.5">
        <span className="font-mono text-[10.5px] tabular-nums text-[#52525B]">
          {index}
        </span>
        <span className="text-[13px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
          {title}
        </span>
      </div>
      {meta ? (
        <span className="hidden text-[11px] text-[#71717A] sm:block">
          {meta}
        </span>
      ) : null}
    </div>
  );
}

export function Meter({
  value,
  active,
  color = "#FF5A1F",
  segments = 24,
  className,
}: {
  value: number;
  active: boolean;
  color?: string;
  segments?: number;
  className?: string;
}) {
  const width = active
    ? `${Math.max(0, Math.min(100, value))}%`
    : "0%";

  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-[#27272A]", className)}
      aria-hidden
    >
      <span
        className="block h-full rounded-full transition-[width] duration-700 ease-out"
        style={{
          width,
          backgroundColor: color,
          boxShadow: active ? `0 0 12px -2px ${color}66` : undefined,
        }}
      />
    </div>
  );
}

export function StatusBadge({
  status,
}: {
  status: "idle" | "running" | "complete" | "error";
}) {
  const config = {
    idle: { dot: "bg-[#71717A]", text: "text-[#A1A1AA]", label: "Standing by" },
    running: {
      dot: "bg-ember animate-pulse",
      text: "text-[#FFB088]",
      label: "Agent running",
    },
    complete: { dot: "bg-[#4ADE80]", text: "text-[#86EFAC]", label: "Run complete" },
    error: { dot: "bg-[#F87171]", text: "text-[#FCA5A5]", label: "Run halted" },
  }[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#18181B] px-2.5 py-1 text-[11px] font-medium",
        config.text,
      )}
    >
      <span className={cn("h-1 w-1 rounded-full", config.dot)} />
      {config.label}
    </span>
  );
}

export function ImpactTag({ impact }: { impact: string }) {
  const normalized = impact.toLowerCase();
  const color =
    normalized === "high"
      ? "text-[#FCA5A5]"
      : normalized === "medium"
        ? "text-[#C9C4BA]"
        : "text-ash";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap text-[10.5px] font-medium capitalize tracking-[-0.005em]",
        color,
      )}
    >
      <span className="h-1 w-1 rounded-full bg-current" />
      {impact}
    </span>
  );
}

export function EmptyState({
  index,
  title,
  children,
  action,
}: {
  index: string;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="px-5 py-12 sm:px-6">
      <MicroLabel>{index}</MicroLabel>
      <p className="mt-2.5 text-[20px] font-semibold leading-tight tracking-[-0.025em] text-[#FAFAFA]">
        {title}
      </p>
      <p className="mt-2 max-w-[42ch] text-[12.5px] leading-relaxed text-[#A1A1AA]">
        {children}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/* ── Anchored popover helpers ────────────────────────────────────────────── */

function clampLeft(left: number, width: number): number {
  if (typeof window === "undefined") return left;
  return Math.max(8, Math.min(left, window.innerWidth - width - 8));
}

function useDismiss(
  open: boolean,
  close: () => void,
  panelRef: React.RefObject<HTMLDivElement | null>,
  triggerRef: React.RefObject<HTMLButtonElement | null>,
) {
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        triggerRef.current?.focus();
      }
    };
    const onResize = () => close();
    const onScroll = (event: Event) => {
      // The panel scrolls itself when a long option list is focused or
      // browsed. Treat its own scroll as internal, not as the page moving.
      const target = event.target;
      if (target instanceof Node && panelRef.current?.contains(target)) return;
      close();
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, close, panelRef, triggerRef]);
}

function useMenuKeyboard(
  open: boolean,
  close: () => void,
  panelRef: React.RefObject<HTMLDivElement | null>,
  triggerRef: React.RefObject<HTMLButtonElement | null>,
) {
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      panelRef.current
        ?.querySelector<HTMLButtonElement>('[role="menuitem"]:not([disabled])')
        ?.focus({ preventScroll: true });
    }, 30);

    return () => clearTimeout(timer);
  }, [open, panelRef]);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    const panel = panelRef.current;
    if (!panel) return;

    if (event.key === "Tab") {
      close();
      triggerRef.current?.focus({ preventScroll: true });
      return;
    }

    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();

    const items = Array.from(
      panel.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not([disabled])',
      ),
    );
    if (!items.length) return;
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      event.key === "ArrowDown"
        ? items[(current + 1) % items.length]
        : items[(current - 1 + items.length) % items.length];
    next?.focus();
  };

  return handleKeyDown;
}

/* ── Menu (three dots) ───────────────────────────────────────────────────── */

export type MenuAction =
  | {
      label: string;
      icon?: LucideIcon;
      onSelect: () => void;
      disabled?: boolean;
      hint?: string;
      danger?: boolean;
    }
  | "separator";

export function Menu({
  actions,
  label = "More actions",
  side = "bottom",
}: {
  actions: MenuAction[];
  label?: string;
  side?: "top" | "bottom";
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{
    top: number;
    right: number;
  } | null>(null);
  const close = () => setOpen(false);

  useDismiss(open, close, panelRef, triggerRef);
  const onKeyDown = useMenuKeyboard(open, close, panelRef, triggerRef);

  const approxHeight = actions.reduce(
    (total, action) => total + (action === "separator" ? 9 : 34),
    10,
  );

  const openMenu = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      side === "bottom" && spaceBelow > approxHeight + 16
        ? rect.bottom + 6
        : Math.max(8, rect.top - approxHeight - 6);
    setPosition({
      top,
      right: Math.max(8, window.innerWidth - rect.right),
    });
    setOpen(true);
  };

  return (
    <>
      <Tooltip label={label}>
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={label}
          onClick={() => (open ? close() : openMenu())}
          className="grid h-8 w-8 place-items-center rounded-[6px] text-ash transition-colors hover:bg-white/[0.05] hover:text-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/35"
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden />
        </button>
      </Tooltip>

      {open && position && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              role="menu"
              aria-label={label}
              onKeyDown={onKeyDown}
              style={{ top: position.top, right: position.right }}
              className="fixed z-[210] w-56 overflow-hidden rounded-[9px] border border-white/[0.12] border-t-white/[0.16] bg-[#18181B] p-1 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.92)] animate-pop"
            >
              {actions.map((action, index) => {
                if (action === "separator") {
                  return (
                    <div
                      key={`separator-${index}`}
                      className="my-1 h-px bg-white/[0.07]"
                    />
                  );
                }
                const Icon = action.icon;
                return (
                  <button
                    key={action.label}
                    type="button"
                    role="menuitem"
                    disabled={action.disabled}
                    onClick={() => {
                      close();
                      action.onSelect();
                    }}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-2 text-left text-[12px] tracking-[-0.005em] transition-colors focus-visible:outline-none focus-visible:bg-white/[0.06]",
                      action.danger
                        ? "text-[#FCA5A5] hover:bg-[#F87171]/10"
                        : "text-[#E4E4E7] hover:bg-white/[0.06]",
                      action.disabled && "opacity-35",
                    )}
                  >
                    {Icon ? (
                      <Icon className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
                    ) : (
                      <span className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="flex-1 truncate">{action.label}</span>
                    {action.hint ? (
                      <span className="font-mono text-[9.5px] text-[#71717A]">
                        {action.hint}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/* ── Select ──────────────────────────────────────────────────────────────── */

export interface SelectOption {
  value: string;
  label: string;
  note?: string;
}

export function Select({
  value,
  options,
  onChange,
  placeholder = "Select…",
  ariaLabel,
  disabled,
  className,
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const close = () => setOpen(false);

  useDismiss(open, close, panelRef, triggerRef);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      panelRef.current
        ?.querySelector<HTMLButtonElement>('[role="option"][aria-selected="true"]')
        ?.focus({ preventScroll: true });
    }, 30);
    return () => clearTimeout(timer);
  }, [open, panelRef]);

  const selected = options.find((option) => option.value === value);

  const openMenu = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.max(rect.width, 248);
    const approxHeight = Math.min(288, options.length * 44 + 12);
    const top =
      rect.bottom + 5 + approxHeight < window.innerHeight - 8
        ? rect.bottom + 5
        : Math.max(8, rect.top - approxHeight - 5);
    setPosition({
      top,
      left: clampLeft(rect.left, width),
      width,
    });
    setOpen(true);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!panelRef.current) return;
    if (event.key === "Tab") {
      close();
      triggerRef.current?.focus({ preventScroll: true });
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = Array.from(
      panelRef.current.querySelectorAll<HTMLButtonElement>('[role="option"]'),
    );
    if (!items.length) return;
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      event.key === "ArrowDown"
        ? items[(current + 1) % items.length]
        : items[(current - 1 + items.length) % items.length];
    next?.focus();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? close() : openMenu())}
        className={cn(
          buttonClass("secondary", "md", cn("w-full justify-between", className)),
          "disabled:opacity-40",
        )}
      >
        <span className="truncate text-left">
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-faint transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>

      {open && position && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              role="listbox"
              aria-label={ariaLabel}
              onKeyDown={onKeyDown}
              style={{
                top: position.top,
                left: position.left,
                width: position.width,
              }}
              className="thin-scroll fixed z-[210] max-h-[288px] overflow-y-auto rounded-[9px] border border-white/[0.12] border-t-white/[0.16] bg-[#18181B] p-1 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.92)] animate-pop"
            >
              {options.map((option) => {
                const active = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onChange(option.value);
                      close();
                      triggerRef.current?.focus();
                    }}
                    className="flex w-full items-start gap-2.5 rounded-[5px] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.06] focus-visible:bg-white/[0.06] focus-visible:outline-none"
                  >
                    <span className="mt-[3px] h-3.5 w-3.5 shrink-0">
                      {active ? (
                        <Check className="h-3.5 w-3.5 text-ember" aria-hidden />
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate text-[12px]",
                          active ? "text-white" : "text-[#E4E4E7]",
                        )}
                      >
                        {option.label}
                      </span>
                      {option.note ? (
                        <span className="mt-0.5 block truncate text-[10.5px] leading-snug text-faint">
                          {option.note}
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/* ── Sheet ───────────────────────────────────────────────────────────────── */

export function Sheet({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  width = 460,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      panel.focus();
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const panel = panelRef.current;
      if (!panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[200]">
      <button
        type="button"
        aria-label="Close settings"
        onClick={onClose}
        className="absolute inset-0 bg-black/55 animate-fade"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        style={{ width: `min(${width}px, 100vw)` }}
        className="absolute inset-y-0 right-0 flex flex-col border-l border-white/[0.1] bg-[#0E0E11] shadow-[-30px_0_80px_-30px_rgba(0,0,0,0.8)] animate-sheet"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 py-5">
          <div>
            {eyebrow ? <MicroLabel>{eyebrow}</MicroLabel> : null}
            <h2 className="mt-1.5 text-[22px] font-semibold leading-none tracking-[-0.03em] text-[#FAFAFA]">
              {title}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-[6px] text-[#A1A1AA] transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/45"
          >
            <span aria-hidden className="text-[18px] leading-none">
              ×
            </span>
          </button>
        </div>

        <div className="thin-scroll flex-1 overflow-y-auto px-5 py-5">{children}</div>

        {footer ? (
          <div className="border-t border-white/[0.07] px-5 py-4">{footer}</div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
