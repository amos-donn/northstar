"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Circle,
  Loader2,
  Terminal,
  TriangleAlert,
} from "lucide-react";
import type { LogEntry, StepDef, StepStatus } from "@/lib/types";
import { cn } from "@/lib/ui-utils";
import { StatusBadge } from "./ui";

export interface TrackerStep {
  id: StepDef["id"];
  status: StepStatus;
  detail?: string;
}

function TraceText({ text }: { text: string }) {
  const parts = text.split(/(web_search|scrape_url)/g);
  return (
    <>
      {parts.map((part, index) =>
        part === "web_search" || part === "scrape_url" ? (
          <span key={index} className="text-[#FFB088]">
            {part}
          </span>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

export function AgentTracker({
  steps,
  definitions,
  running,
  complete,
  halted,
  logs,
  providerLabel,
}: {
  steps: TrackerStep[];
  definitions: StepDef[];
  running: boolean;
  complete: boolean;
  halted?: boolean;
  logs: LogEntry[];
  providerLabel: string | null;
}) {
  const [open, setOpen] = useState(false);
  const traceRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLLIElement>(null);

  const doneCount = steps.filter((step) => step.status === "done").length;
  const errorCount = steps.filter((step) => step.status === "error").length;
  const active = steps.find((step) => step.status === "active");
  const pct = Math.round((doneCount / Math.max(1, steps.length)) * 100);
  const latest = logs[logs.length - 1];
  const activeLogs = active
    ? logs.filter((entry) => entry.step === active.id).slice(-6)
    : [];
  const status =
    halted || errorCount
      ? "error"
      : running
        ? "running"
        : complete
          ? "complete"
          : "idle";

  useEffect(() => {
    if (!open) return;
    const node = traceRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [logs, open]);

  useEffect(() => {
    const node = activeRef.current;
    const scroller = scrollerRef.current;
    if (!node || !scroller) return;
    const nodeRect = node.getBoundingClientRect();
    const scrollerRect = scroller.getBoundingClientRect();
    const target =
      scroller.scrollLeft +
      nodeRect.left -
      scrollerRect.left -
      (scrollerRect.width - nodeRect.width) / 2;
    scroller.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }, [active?.id]);

  const latestLine =
    latest?.text ??
    (active
      ? definitions.find((definition) => definition.id === active.id)?.label
      : null) ??
    "No run yet. Tool calls stream here.";

  return (
    <section className="panel overflow-hidden" aria-label="Agent run">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="text-[13px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
            Agent run
          </span>
          <StatusBadge status={status} />
          <span className="font-mono text-[10px] tabular-nums text-[#52525B]">
            {String(doneCount).padStart(2, "0")} / {String(steps.length).padStart(2, "0")}
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-3">
          {providerLabel ? (
            <span className="hidden max-w-[250px] truncate font-mono text-[10px] text-[#71717A] sm:block">
              {providerLabel}
            </span>
          ) : null}
          <span className="font-mono text-[10px] tabular-nums text-[#71717A]">
            {pct}%
          </span>
        </div>
      </div>

      <div className="h-[2px] w-full bg-white/[0.06]">
        <div
          className="h-[2px] bg-ember transition-[width] duration-700 ease-out"
          style={{ width: `${Math.max(pct, running ? 2 : 0)}%` }}
        />
      </div>

      <div ref={scrollerRef} className="thin-scroll overflow-x-auto">
        <ol className="flex min-w-[760px]">
          {definitions.map((definition, index) => {
            const step = steps.find((item) => item.id === definition.id);
            const state = step?.status ?? "pending";
            const isActive = state === "active";

            return (
              <li
                key={definition.id}
                ref={isActive ? activeRef : undefined}
                aria-current={isActive ? "step" : undefined}
                className={cn(
                  "relative min-w-0 flex-1 border-l border-white/[0.06] px-4 py-3.5 first:border-l-0",
                  isActive && "flex-[2] bg-[rgba(255,90,31,0.06)]",
                )}
              >
                {isActive ? (
                  <span
                    className="absolute inset-x-3 top-1.5 h-[3px] overflow-hidden rounded-full bg-white/[0.05]"
                    aria-hidden
                  >
                    <span className="agent-progress absolute inset-y-0 left-0 w-[38%] rounded-full bg-ember" />
                  </span>
                ) : null}

                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9.5px] tabular-nums text-[#52525B]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span
                    className={cn(
                      "grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border border-transparent",
                      state === "done" && "bg-[#4ADE80]/15 text-[#4ADE80]",
                      isActive &&
                        "border-[rgba(255,90,31,0.35)] bg-[rgba(255,90,31,0.14)] text-[#FF6E38]",
                      state === "pending" &&
                        "border border-white/[0.12] bg-[#18181B] text-[#52525B]",
                      state === "error" && "bg-[#F87171]/15 text-[#F87171]",
                    )}
                    aria-hidden
                  >
                    {state === "done" ? (
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    ) : isActive ? (
                      <Loader2
                        className="h-2.5 w-2.5 animate-spin"
                        style={{ animationDuration: "0.55s" }}
                      />
                    ) : state === "error" ? (
                      <TriangleAlert className="h-2.5 w-2.5" />
                    ) : (
                      <Circle className="h-1.5 w-1.5 fill-current" />
                    )}
                  </span>
                </div>

                <p
                  className={cn(
                    "mt-2 text-[12px] font-medium leading-snug tracking-[-0.01em]",
                    state === "done" && "text-[#D4D4D8]",
                    isActive && "text-white",
                    state === "pending" && "text-[#71717A]",
                    state === "error" && "text-[#FCA5A5]",
                  )}
                  title={definition.label}
                >
                  {definition.short}
                </p>
                <p
                  className={cn(
                    "mt-1 truncate font-mono text-[9.5px] tracking-[-0.01em]",
                    isActive ? "text-[#FFB088]" : "text-[#52525B]",
                  )}
                  title={step?.detail}
                >
                  {isActive
                    ? step?.detail || "working…"
                    : step?.detail || "—"}
                </p>

                {isActive ? (
                  <div
                    className="agent-feed mt-2 flex h-[62px] min-w-0 flex-col justify-end overflow-hidden"
                    aria-label={`Latest events for ${definition.label}`}
                  >
                    {activeLogs.length ? (
                      <div className="space-y-1">
                        {activeLogs.map((entry) => (
                          <p
                            key={entry.id}
                            className={cn(
                              "truncate font-mono text-[9px] leading-[1.45]",
                              entry.level === "error"
                                ? "text-[#FCA5A5]"
                                : entry.level === "warn"
                                  ? "text-[#FCD34D]"
                                  : entry.level === "ok"
                                    ? "text-[#86EFAC]"
                                    : "text-[#A1A1AA]",
                            )}
                            title={entry.text}
                          >
                            <span className="mr-1.5 text-[#3F3F46]">
                              {entry.time}
                            </span>
                            <TraceText text={entry.text} />
                          </p>
                        ))}
                      </div>
                    ) : (
                      <p className="font-mono text-[9px] text-[#52525B]">
                        Waiting for the first event…
                      </p>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="border-t border-white/[0.07]">
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.025] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ember/45"
        >
          <Terminal className="h-3 w-3 shrink-0 text-[#52525B]" aria-hidden />
          <span
            className={cn(
              "min-w-0 flex-1 truncate font-mono text-[10.5px] leading-relaxed",
              latest?.level === "error"
                ? "text-[#FCA5A5]"
                : latest?.level === "warn"
                  ? "text-[#FCD34D]"
                  : latest?.level === "tool"
                    ? "text-[#A1A1AA]"
                    : latest?.level === "ok"
                      ? "text-[#86EFAC]"
                      : "text-[#A1A1AA]",
            )}
            title={latestLine}
          >
            {latest ? (
              <>
                <span className="mr-2 text-[#3F3F46]">{latest.time}</span>
                <TraceText text={latest.text} />
              </>
            ) : (
              latestLine
            )}
          </span>
          <span className="hidden items-center gap-1.5 text-[10.5px] text-[#71717A] sm:inline-flex">
            Trace
            <span className="font-mono text-[#52525B]">{logs.length}</span>
            <ChevronDown
              className={cn(
                "h-3 w-3 transition-transform duration-200",
                open && "rotate-180",
              )}
              aria-hidden
            />
          </span>
        </button>

        <div
          className={cn(
            "grid transition-all duration-300 ease-out",
            open
              ? "grid-rows-[1fr] border-t border-white/[0.06] opacity-100"
              : "grid-rows-[0fr] opacity-0",
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div
              ref={traceRef}
              className="thin-scroll code-surface max-h-44 overflow-y-auto px-4 py-3"
            >
              {logs.length ? (
                <div className="space-y-1.5">
                  {logs.map((entry) => (
                    <p
                      key={entry.id}
                      className={cn(
                        "font-mono text-[10.5px] leading-relaxed",
                        entry.level === "error"
                          ? "text-[#FCA5A5]"
                          : entry.level === "warn"
                            ? "text-[#FCD34D]"
                            : entry.level === "tool"
                              ? "text-[#A1A1AA]"
                              : entry.level === "ok"
                                ? "text-[#86EFAC]"
                                : "text-[#A1A1AA]",
                      )}
                    >
                      <span className="mr-2 text-[#3F3F46]">{entry.time}</span>
                      <TraceText text={entry.text} />
                    </p>
                  ))}
                </div>
              ) : (
                <p className="font-mono text-[10.5px] text-[#52525B]">
                  Trace is empty. Start a run to stream tool calls here.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
