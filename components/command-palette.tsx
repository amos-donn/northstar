"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/ui-utils";

export interface CommandItem {
  id: string;
  label: string;
  description?: string;
  icon?: LucideIcon;
  shortcut?: string;
  keywords?: string;
  disabled?: boolean;
  onRun: () => void;
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded-[4px] border border-white/[0.09] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.06em] text-faint">
      {children}
    </kbd>
  );
}

export function CommandPalette({
  open,
  onClose,
  commands,
}: {
  open: boolean;
  onClose: () => void;
  commands: CommandItem[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return commands;
    return commands.filter((command) =>
      `${command.label} ${command.description ?? ""} ${command.keywords ?? ""}`
        .toLowerCase()
        .includes(needle),
    );
  }, [commands, query]);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement;
    setQuery("");
    setActive(0);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = setTimeout(() => inputRef.current?.focus(), 30);

    return () => {
      clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      previousFocus.current?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (!filtered.length) {
      setActive(0);
      return;
    }
    if (filtered[active]?.disabled) {
      const first = filtered.findIndex((command) => !command.disabled);
      setActive(first === -1 ? 0 : first);
    }
  }, [filtered, active]);

  function move(direction: 1 | -1) {
    if (!filtered.length) return;
    let index = active;
    for (let step = 0; step < filtered.length; step++) {
      index = (index + direction + filtered.length) % filtered.length;
      if (!filtered[index].disabled) {
        setActive(index);
        return;
      }
    }
  }

  function run(command: CommandItem) {
    if (command.disabled) return;
    onClose();
    command.onRun();
  }

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[200]">
      <button
        type="button"
        aria-label="Close command palette"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 animate-fade"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="absolute left-1/2 top-[11vh] w-[min(560px,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-[12px] border border-white/[0.12] border-t-white/[0.16] bg-[#111113] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.95)] animate-pop"
      >
        <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-3.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-[#71717A]" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                move(1);
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                move(-1);
              } else if (event.key === "Enter") {
                event.preventDefault();
                const command = filtered[active];
                if (command) run(command);
              } else if (event.key === "Escape") {
                event.preventDefault();
                onClose();
              }
            }}
            placeholder="Search commands, views, and actions…"
            aria-label="Search commands"
            role="combobox"
            aria-expanded
            aria-controls="command-list"
            aria-activedescendant={
              filtered[active] ? `command-${filtered[active].id}` : undefined
            }
            autoComplete="off"
            spellCheck={false}
            className="h-12 w-full border-0 bg-transparent text-[13px] tracking-[-0.01em] text-[#FAFAFA] placeholder:text-[#52525B] focus:outline-none"
          />
          <Kbd>esc</Kbd>
        </div>

        <div
          id="command-list"
          role="listbox"
          className="thin-scroll max-h-[min(420px,52vh)] overflow-y-auto p-1.5"
        >
          {filtered.length ? (
            filtered.map((command, index) => {
              const Icon = command.icon;
              return (
                <button
                  key={command.id}
                  id={`command-${command.id}`}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  disabled={command.disabled}
                  onMouseEnter={() => !command.disabled && setActive(index)}
                  onClick={() => run(command)}
                  tabIndex={-1}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-[6px] px-2.5 py-2 text-left transition-colors duration-100",
                    index === active && !command.disabled
                      ? "bg-white/[0.06]"
                      : "bg-transparent",
                    command.disabled && "opacity-35",
                  )}
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-[5px] border border-white/[0.08] bg-[#18181B] text-[#A1A1AA]">
                    {Icon ? (
                      <Icon className="h-3 w-3" aria-hidden />
                    ) : (
                      <span className="h-1 w-1 rounded-full bg-current" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] text-[#FAFAFA]">
                      {command.label}
                    </span>
                    {command.description ? (
                      <span className="mt-0.5 block truncate text-[11px] text-[#71717A]">
                        {command.description}
                      </span>
                    ) : null}
                  </span>
                  {command.shortcut ? <Kbd>{command.shortcut}</Kbd> : null}
                </button>
              );
            })
          ) : (
            <p className="px-3 py-8 text-center text-[11.5px] text-[#71717A]">
              No matching commands.
            </p>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.07] px-3.5 py-2">
          <div className="flex items-center gap-3 text-[10.5px] text-[#52525B]">
            <span className="flex items-center gap-1">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd>
              navigate
            </span>
            <span className="flex items-center gap-1">
              <Kbd>↵</Kbd>
              select
            </span>
          </div>
          <span className="text-[10.5px] text-[#52525B]">
            {filtered.length} actions
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
