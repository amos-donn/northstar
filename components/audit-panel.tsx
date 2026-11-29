"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Copy,
  Download,
  Loader2,
  RefreshCw,
  Table2,
} from "lucide-react";
import type { AuditResult } from "@/lib/types";
import { copyText, downloadText } from "@/lib/browser";
import { cn, slugify } from "@/lib/ui-utils";
import {
  Button,
  EmptyState,
  ImpactTag,
  Menu,
  MicroLabel,
  Segmented,
  type MenuAction,
} from "./ui";
import { useToast } from "./toast";

function hostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function briefMarkdown(audit: AuditResult): string {
  const lines: string[] = [
    `# ${audit.business.name} — digital audit`,
    "",
    `${audit.business.town} · ${audit.business.industry}`,
    audit.business.website ? `Website: ${audit.business.website}` : "No official website found",
    "",
    `Scores — overall ${audit.scores.overall}, SEO ${audit.scores.seo}, sentiment ${audit.scores.sentiment}, competitive ${audit.scores.competitive}`,
    "",
    "## Executive brief",
    "",
    audit.executiveBrief || "(none)",
    "",
    "## Quick wins",
    "",
    ...audit.quickWins.map(
      (win, index) =>
        `${index + 1}. **${win.title}** — ${win.impact} impact · ${win.effort}\n   ${win.detail}`,
    ),
    "",
    "## Strengths",
    "",
    ...audit.strengths.map((item) => `- ${item}`),
    "",
    "## Critical gaps",
    "",
    ...audit.gaps.map((item) => `- ${item}`),
    "",
    "## Competitors",
    "",
    ...audit.competitors.map(
      (competitor) =>
        `### ${competitor.name}\n${competitor.website ?? ""}\n${competitor.positioning}\n\nOpening: ${competitor.edge}`,
    ),
    "",
    "## Sources",
    "",
    ...audit.sources.map((source) => `- ${source.title}: ${source.url}`),
    "",
    `Generated ${new Date(audit.generatedAt).toLocaleString("en-US")} by Northstar.`,
  ];
  return lines.join("\n");
}

function competitorCsv(audit: AuditResult): string {
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const rows = [
    ["Competitor", "Website", "Positioning", "Strengths", "Weaknesses", "Opening"],
    ...audit.competitors.map((competitor) => [
      competitor.name,
      competitor.website ?? "",
      competitor.positioning,
      competitor.strengths.join(" · "),
      competitor.weaknesses.join(" · "),
      competitor.edge,
    ]),
  ];
  return rows.map((row) => row.map(escape).join(",")).join("\n");
}

function BriefSkeleton() {
  return (
    <div className="space-y-5" aria-hidden>
      <div className="flex items-center gap-2">
        <span className="h-1 w-1 animate-pulse rounded-full bg-ember" />
        <MicroLabel>Gathering evidence</MicroLabel>
      </div>
      <div className="space-y-2">
        <div className="h-2.5 w-[88%] rounded-full bg-white/[0.05]" />
        <div className="h-2.5 w-[74%] rounded-full bg-white/[0.04]" />
        <div className="h-2.5 w-[52%] rounded-full bg-white/[0.035]" />
      </div>
      <div className="space-y-3">
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="rounded-[7px] border border-white/[0.055] p-3"
          >
            <div className="h-2 w-40 rounded-full bg-white/[0.05]" />
            <div className="mt-2 h-2 w-full rounded-full bg-white/[0.03]" />
            <div className="mt-1.5 h-2 w-[62%] rounded-full bg-white/[0.03]" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AuditPanel({
  audit,
  running,
  halted,
  onLoadDemo,
}: {
  audit: AuditResult | null;
  running: boolean;
  halted: boolean;
  onLoadDemo: () => void;
}) {
  const notify = useToast();
  const [tab, setTab] = useState<"brief" | "competitors">("brief");
  const competitorCount = audit?.competitors.length ?? 0;

  async function copyBrief() {
    if (!audit) return;
    const ok = await copyText(briefMarkdown(audit));
    notify(ok ? "Brief copied" : "Could not copy the brief", {
      kind: ok ? "success" : "error",
    });
  }

  function downloadBrief() {
    if (!audit) return;
    downloadText(
      `${slugify(audit.business.name) || "northstar"}-audit.md`,
      briefMarkdown(audit),
      "text/markdown;charset=utf-8",
    );
    notify("Brief downloaded", {
      description: "Markdown file with scores, wins, and competitors.",
      kind: "success",
    });
  }

  async function copyCsv() {
    if (!audit) return;
    const ok = await copyText(competitorCsv(audit));
    notify(ok ? "Competitor CSV copied" : "Could not copy the CSV", {
      kind: ok ? "success" : "error",
    });
  }

  const actions: MenuAction[] = [
    {
      label: "Copy action brief",
      icon: Copy,
      disabled: !audit,
      onSelect: copyBrief,
    },
    {
      label: "Download brief .md",
      icon: Download,
      disabled: !audit,
      onSelect: downloadBrief,
    },
    "separator",
    {
      label: "Copy competitor CSV",
      icon: Table2,
      disabled: !audit,
      onSelect: copyCsv,
    },
    {
      label: "Load Vermont demo",
      icon: RefreshCw,
      disabled: running,
      onSelect: onLoadDemo,
    },
  ];

  const paragraphs =
    audit?.executiveBrief
      ?.split(/\n{2,}/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean) ?? [];

  const warnings = audit?.warnings?.filter(Boolean) ?? [];

  return (
    <section className="panel flex h-full min-h-0 flex-col overflow-hidden xl:h-[720px]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="text-[13px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
            Audit &amp; brief
          </span>
          {audit ? (
            <>
              <span className="h-3 w-px bg-white/[0.09]" aria-hidden />
              <span className="truncate text-[10.5px] text-[#71717A]">
                {audit.mode === "demo" ? "Demo dataset" : "Live run"}
              </span>
            </>
          ) : null}
        </div>
        <div className="flex items-center gap-1.5">
          <Segmented
            size="sm"
            ariaLabel="Audit view"
            value={tab}
            onChange={(value) => setTab(value as "brief" | "competitors")}
            items={[
              { id: "brief", label: "Brief" },
              {
                id: "competitors",
                label: `Competitors${competitorCount ? ` ${competitorCount}` : ""}`,
              },
            ]}
          />
          <Menu actions={actions} label="Brief actions" />
        </div>
      </div>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
        {!audit ? (
          running ? (
            <div className="p-4 sm:p-5">
              <BriefSkeleton />
            </div>
          ) : (
            <div className="flex min-h-full w-full items-center">
              <EmptyState
                index={halted ? "Run halted" : "No audit"}
                title={halted ? "The run stopped before a brief." : "Nothing on the desk yet."}
                action={
                  <Button variant="secondary" size="sm" onClick={onLoadDemo}>
                    Load the Vermont demo
                  </Button>
                }
              >
                {halted
                  ? "Check the message above, confirm your provider key, then run again. The demo dataset is always available."
                  : "Run an audit to produce a prioritized brief and a three-competitor benchmark. The demo loads a complete Vermont example instantly."}
              </EmptyState>
            </div>
          )
        ) : tab === "brief" ? (
          <div className="space-y-5 p-4 sm:p-5">
            {warnings.length ? (
              <div className="rounded-[8px] border border-[#FCD34D]/20 bg-[#FCD34D]/[0.04] p-3">
                <div className="flex items-center gap-1.5">
                  <AlertTriangle
                    className="h-3.5 w-3.5 text-[#FCD34D]"
                    aria-hidden
                  />
                  <span className="text-[11.5px] font-medium text-[#FDE68A]">
                    Degraded run · {warnings.length} note{warnings.length > 1 ? "s" : ""}
                  </span>
                </div>
                <ul className="mt-2 space-y-1.5">
                  {warnings.map((warning) => (
                    <li
                      key={warning}
                      className="text-[11.5px] leading-relaxed text-[#D6C9A8]"
                    >
                      {warning}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="border-l-2 border-ember/60 pl-4">
              <span className="text-[11px] font-medium text-[#A1A1AA]">
                Executive read
              </span>
              {paragraphs.length ? (
                <>
                  <p className="mt-2 text-[14px] font-medium leading-[1.65] tracking-[-0.015em] text-[#FAFAFA]">
                    {paragraphs[0]}
                  </p>
                  {paragraphs.slice(1).map((paragraph, index) => (
                    <p
                      key={index}
                      className="mt-2.5 text-[12px] leading-relaxed text-[#A1A1AA]"
                    >
                      {paragraph}
                    </p>
                  ))}
                </>
              ) : (
                <p className="mt-2 text-[12.5px] leading-relaxed text-[#A1A1AA]">
                  {audit.business.summary}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-[12px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
                  Quick wins
                </h3>
                <span className="text-[10.5px] text-[#71717A]">
                  {audit.quickWins.length} actions
                </span>
              </div>
              <ol className="mt-1">
                {audit.quickWins.map((win, index) => (
                  <li
                    key={`${win.title}-${index}`}
                    className="border-t border-white/[0.06] py-3 first:border-t-0"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-[3px] font-mono text-[10px] tabular-nums text-[#52525B]">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                          <p className="text-[12.5px] font-medium leading-snug tracking-[-0.01em] text-[#FAFAFA]">
                            {win.title}
                          </p>
                          <div className="flex items-center gap-3">
                            <ImpactTag impact={win.impact} />
                            <span className="whitespace-nowrap font-mono text-[10px] text-[#71717A]">
                              {win.effort}
                            </span>
                          </div>
                        </div>
                        {win.detail ? (
                          <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#A1A1AA]">
                            {win.detail}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="grid gap-px overflow-hidden rounded-[8px] bg-white/[0.06] sm:grid-cols-2">
              <div className="bg-[#0D0D0F] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <MicroLabel>Strengths</MicroLabel>
                  <span className="font-mono text-[8.5px] text-faint">
                    {audit.strengths.length}
                  </span>
                </div>
                <ul className="mt-2 space-y-2">
                  {audit.strengths.length ? (
                    audit.strengths.map((item, index) => (
                      <li
                        key={`${item}-${index}`}
                        className="flex gap-2 text-[11.5px] leading-relaxed text-[#D4D4D8]"
                      >
                        <span
                          className="mt-[7px] h-[3px] w-[3px] shrink-0 rounded-full bg-[#4ADE80]"
                          aria-hidden
                        />
                        {item}
                      </li>
                    ))
                  ) : (
                    <li className="text-[11.5px] text-[#71717A]">Not established.</li>
                  )}
                </ul>
              </div>
              <div className="bg-[#0D0D0F] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <MicroLabel>Critical gaps</MicroLabel>
                  <span className="font-mono text-[8.5px] text-faint">
                    {audit.gaps.length}
                  </span>
                </div>
                <ul className="mt-2 space-y-2">
                  {audit.gaps.length ? (
                    audit.gaps.map((item, index) => (
                      <li
                        key={`${item}-${index}`}
                        className="flex gap-2 text-[11.5px] leading-relaxed text-[#D4D4D8]"
                      >
                        <span
                          className="mt-[7px] h-[3px] w-[3px] shrink-0 rounded-full bg-ember"
                          aria-hidden
                        />
                        {item}
                      </li>
                    ))
                  ) : (
                    <li className="text-[11.5px] text-[#71717A]">None recorded.</li>
                  )}
                </ul>
              </div>
            </div>

            {audit.sources.length ? (
              <div>
                <div className="flex items-center justify-between">
                  <MicroLabel>Public evidence</MicroLabel>
                  <span className="font-mono text-[8.5px] text-faint">
                    {audit.sources.length} sources
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-2">
                  {audit.sources.map((source) => (
                    <a
                      key={source.url}
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={source.title}
                                              className="inline-flex max-w-[190px] items-center gap-1 border-b border-white/[0.1] pb-0.5 font-mono text-[10px] text-[#A1A1AA] transition-colors hover:border-white/[0.3] hover:text-white"
                    >
                      <span className="truncate">
                        {source.title && source.title !== source.url
                          ? source.title.replace(/\s+/g, " ").slice(0, 34)
                          : hostLabel(source.url)}
                      </span>
                      <ArrowUpRight className="h-2.5 w-2.5 shrink-0" aria-hidden />
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="p-4 sm:p-5">
            {audit.competitors.length ? (
              <>
                <p className="text-[11px] leading-relaxed text-ash">
                  Three nearby businesses compete for the same customers. Each
                  leaves an opening.
                </p>
                <div className="mt-1">
                  {audit.competitors.map((competitor, index) => (
                    <article
                      key={`${competitor.name}-${index}`}
                      className="border-t border-white/[0.06] py-4 first:border-t-0"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-[12.5px] font-medium tracking-[-0.005em] text-bone">
                            {competitor.name}
                          </p>
                          {competitor.website ? (
                            <a
                              href={competitor.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-0.5 inline-flex items-center gap-1 font-mono text-[9px] text-faint transition-colors hover:text-ash"
                            >
                              {hostLabel(competitor.website)}
                              <ArrowUpRight className="h-2.5 w-2.5" aria-hidden />
                            </a>
                          ) : null}
                        </div>
                        <span className="font-mono text-[10px] text-[#52525B]">
                          Rival {String(index + 1).padStart(2, "0")}
                        </span>
                      </div>

                      {competitor.positioning ? (
                        <p className="mt-2 text-[11px] leading-relaxed text-ash">
                          {competitor.positioning}
                        </p>
                      ) : null}

                      <div className="mt-2.5 grid gap-x-4 gap-y-2 sm:grid-cols-2">
                        <div>
                          <p className="text-[11px] font-medium text-[#71717A]">
                            Their weakness
                          </p>
                          <ul className="mt-1 space-y-1">
                            {competitor.weaknesses.length ? (
                              competitor.weaknesses.slice(0, 2).map((item, i) => (
                                <li
                                  key={`${item}-${i}`}
                                  className="flex gap-1.5 text-[11.5px] leading-relaxed text-[#D4D4D8]"
                                >
                                  <span className="text-ember/80">−</span>
                                  {item}
                                </li>
                              ))
                            ) : (
                              <li className="text-[10.5px] text-faint">
                                Not verified.
                              </li>
                            )}
                          </ul>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-[#71717A]">
                            Their strength
                          </p>
                          <ul className="mt-1 space-y-1">
                            {competitor.strengths.length ? (
                              competitor.strengths.slice(0, 2).map((item, i) => (
                                <li
                                  key={`${item}-${i}`}
                                  className="flex gap-1.5 text-[11.5px] leading-relaxed text-[#D4D4D8]"
                                >
                                  <span className="text-[#4ADE80]/90">+</span>
                                  {item}
                                </li>
                              ))
                            ) : (
                              <li className="text-[10.5px] text-faint">
                                Not verified.
                              </li>
                            )}
                          </ul>
                        </div>
                      </div>

                      {competitor.edge ? (
                        <div className="mt-2.5 border-l border-ember/30 pl-2.5">
                          <p className="text-[11px] font-medium text-[#FFB088]">
                            Opening
                          </p>
                          <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#D6C9A8]">
                            {competitor.edge}
                          </p>
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <EmptyState
                index="No matrix"
                title="No competitor evidence yet."
                action={
                  <Button variant="secondary" size="sm" onClick={onLoadDemo}>
                    Load the demo matrix
                  </Button>
                }
              >
                The agent benchmarks three nearby businesses when search access
                is available. Add a Firecrawl or Tavily key in settings for a full matrix.
              </EmptyState>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-white/[0.07] px-4 py-2">
        <span className="text-[10.5px] text-[#52525B]">
          {audit
            ? `${audit.mode === "demo" ? "Demo" : "Live"} · ${audit.sources.length} sources`
            : running
              ? "Streaming evidence…"
              : "Awaiting run"}
        </span>
        <span className="flex items-center gap-2 font-mono text-[10px] text-[#52525B]">
          {running && audit ? (
            <Loader2 className="h-2.5 w-2.5 animate-spin" aria-hidden />
          ) : null}
          {audit
            ? new Date(audit.generatedAt).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })
            : "—"}
        </span>
      </div>
    </section>
  );
}
