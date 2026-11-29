"use client";

import type { AuditResult } from "@/lib/types";
import { cn } from "@/lib/ui-utils";
import { Meter } from "./ui";

function verdict(score: number): string {
  if (score >= 80) return "Strong — protect it";
  if (score >= 60) return "Solid, with leaks";
  if (score >= 40) return "Fixable gaps";
  return "Needs a rebuild";
}

export function Scorecards({ audit }: { audit: AuditResult | null }) {
  const scores = audit?.scores;

  const cards = [
    {
      key: "overall",
      label: "Digital health",
      value: scores?.overall,
      note: scores ? verdict(scores.overall) : "Awaiting audit",
      color: "#FF5A1F",
      meta: "Weighted",
    },
    {
      key: "seo",
      label: "SEO & mobile",
      value: scores?.seo,
      note: "Findability, mobile, local search",
      color: "#A1A1AA",
      meta: "35%",
    },
    {
      key: "sentiment",
      label: "Review sentiment",
      value: scores?.sentiment,
      note: "Public reviews and social warmth",
      color: "#A1A1AA",
      meta: "30%",
    },
    {
      key: "competitive",
      label: "Competitive edge",
      value: scores?.competitive,
      note: "Standing against three nearby rivals",
      color: "#A1A1AA",
      meta: "35%",
    },
  ];

  return (
    <section className="panel overflow-hidden" aria-label="Digital health diagnostic">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
        <span className="text-[13px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
          Diagnostic
        </span>
        <span className="text-[11px] text-[#71717A]">
          Weighted scores · public signals only
        </span>
      </div>

      <div className="grid grid-cols-2 gap-px bg-white/[0.06] xl:grid-cols-4">
        {cards.map((card) => {
          const active = typeof card.value === "number";
          return (
            <article key={card.key} className="bg-[#111113] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-[5px] w-[5px] shrink-0 rounded-full"
                    style={{ backgroundColor: card.color }}
                    aria-hidden
                  />
                  <span className="truncate text-[11.5px] font-medium text-[#A1A1AA]">
                    {card.label}
                  </span>
                </div>
                <span className="hidden font-mono text-[9.5px] text-[#52525B] sm:block">
                  {card.meta}
                </span>
              </div>

              <div className="mt-3.5 flex items-baseline gap-1.5">
                <span
                  className={cn(
                    "font-mono text-[32px] font-medium leading-none tracking-[-0.055em] tabular-nums",
                    active ? "text-[#FAFAFA]" : "text-[#3F3F46]",
                  )}
                >
                  {active ? card.value : "—"}
                </span>
                <span className="font-mono text-[10px] text-[#52525B]">/100</span>
              </div>

              <Meter
                value={card.value ?? 0}
                active={active}
                color={card.color}
                className="mt-3.5"
              />

              <p className="mt-2.5 truncate text-[11px] leading-snug text-[#71717A]">
                {card.note}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
