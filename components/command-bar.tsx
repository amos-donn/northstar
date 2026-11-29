"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  Database,
  KeyRound,
  Settings2,
  Square,
} from "lucide-react";
import { cn } from "@/lib/ui-utils";
import { Button, Tooltip } from "./ui";

const EXAMPLES = [
  { name: "The Skinny Pancake", town: "Burlington, VT" },
  { name: "Vermont Flannel Co.", town: "Winooski, VT" },
  { name: "Cold Hollow Cider Mill", town: "Waterbury Center, VT" },
];

const FIELD_LABEL =
  "mb-1 block text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#6B6B74]";
const FIELD_CELL =
  "field-cell border-b border-white/[0.06] px-3.5 pb-2.5 pt-2 last:border-b-0 md:border-b-0";

export interface CommandBarProps {
  businessName: string;
  town: string;
  websiteUrl: string;
  onBusinessName: (value: string) => void;
  onTown: (value: string) => void;
  onWebsiteUrl: (value: string) => void;
  onSubmit: () => void;
  onDemo: () => void;
  onStop: () => void;
  onOpenSettings: () => void;
  running: boolean;
  demoLoading: boolean;
  hasKey: boolean;
  providerName: string;
  modelName: string;
  providerMarker: string;
  error: string | null;
  onDismissError: () => void;
}

export function CommandBar({
  businessName,
  town,
  websiteUrl,
  onBusinessName,
  onTown,
  onWebsiteUrl,
  onSubmit,
  onDemo,
  onStop,
  onOpenSettings,
  running,
  demoLoading,
  hasKey,
  providerName,
  modelName,
  providerMarker,
  error,
  onDismissError,
}: CommandBarProps) {
  const busy = running || demoLoading;
  const keyRelated = Boolean(
    error &&
      /(key|provider|model|tavily|firecrawl|jina|quota|settings|credit)/i.test(
        error,
      ),
  );

  return (
    <section aria-label="Start an audit">
      <div className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
          <div className="flex items-baseline gap-2.5">
            <span className="text-[13px] font-medium tracking-[-0.01em] text-[#F4F4F5]">
              Audit request
            </span>
            <span className="text-[11px] text-[#71717A]">Vermont</span>
          </div>

          <Tooltip label="Configure provider, key, and model">
            <button
              type="button"
              onClick={onOpenSettings}
              className="control inline-flex h-7 items-center gap-2 rounded-[6px] px-2 text-[11px] text-[#A1A1AA] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/45"
            >
              <span
                className="h-[5px] w-[5px] rounded-full"
                style={{ backgroundColor: hasKey ? providerMarker : "#FF5A1F" }}
                aria-hidden
              />
              <span className="font-mono text-[10px] tabular-nums">
                {hasKey ? `${providerName} · ${modelName}` : "Add AI key"}
              </span>
              {hasKey ? (
                <Settings2 className="h-3 w-3 text-[#71717A]" aria-hidden />
              ) : (
                <KeyRound className="h-3 w-3 text-[#71717A]" aria-hidden />
              )}
            </button>
          </Tooltip>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!running) onSubmit();
          }}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              event.preventDefault();
              if (!running) onSubmit();
            }
          }}
          className="p-3 sm:p-4"
        >
          <div className="flex flex-col overflow-hidden rounded-[10px] border border-white/[0.07] bg-[#0E0E11] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)] md:flex-row md:items-stretch">
            <div className="grid min-w-0 flex-1 md:grid-cols-3">
              <div className={cn(FIELD_CELL, "md:border-r")}>
                <label htmlFor="business-name" className={FIELD_LABEL}>
                  Business
                </label>
                <input
                  id="business-name"
                  value={businessName}
                  onChange={(event) => onBusinessName(event.target.value)}
                  placeholder="Maple Ridge Hardware"
                  autoComplete="off"
                  maxLength={120}
                  aria-describedby="request-scope"
                  className="input-clean"
                />
                <span className="field-rule" aria-hidden />
              </div>

              <div className={cn(FIELD_CELL, "md:border-r")}>
                <label htmlFor="business-town" className={FIELD_LABEL}>
                  Town or city
                </label>
                <input
                  id="business-town"
                  value={town}
                  onChange={(event) => onTown(event.target.value)}
                  placeholder="Montpelier, VT"
                  autoComplete="off"
                  maxLength={80}
                  aria-describedby="request-scope"
                  className="input-clean"
                />
                <span className="field-rule" aria-hidden />
              </div>

              <div className={FIELD_CELL}>
                <label htmlFor="business-website" className={FIELD_LABEL}>
                  Website{" "}
                  <span className="normal-case tracking-normal text-[#52525B]">
                    (optional)
                  </span>
                </label>
                <input
                  id="business-website"
                  value={websiteUrl}
                  onChange={(event) => onWebsiteUrl(event.target.value)}
                  placeholder="mapleridgehardware.com"
                  autoComplete="off"
                  inputMode="url"
                  maxLength={300}
                  aria-describedby="request-scope"
                  className="input-clean"
                />
                <span className="field-rule" aria-hidden />
              </div>
            </div>

            <div className="border-t border-white/[0.06] p-2 md:border-l md:border-t-0">
              {running ? (
                <Button
                  variant="danger"
                  size="lg"
                  onClick={onStop}
                  className="h-10 w-full justify-between px-3.5 md:h-full md:w-[152px]"
                >
                  Stop run
                  <Square className="h-3 w-3 fill-current" aria-hidden />
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="lg"
                  type="submit"
                  disabled={demoLoading}
                  className="h-10 w-full justify-between px-3.5 md:h-full md:w-[152px]"
                >
                  Run audit
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                </Button>
              )}
            </div>
          </div>

          <p
            id="request-scope"
            className="mt-2.5 text-[11px] leading-relaxed text-[#71717A]"
          >
            Northstar reads public pages, reviews and three nearby competitors,
            then reuses real photos it finds on the business&rsquo;s own site and
            profiles. Paste the site to skip the lookup and get the best
            extraction.
          </p>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Button
              variant="secondary"
              size="md"
              onClick={onDemo}
              disabled={busy}
              className="w-full justify-between text-[12px] sm:w-auto"
            >
              {demoLoading ? "Loading demo…" : "Load Vermont demo"}
              <Database className="h-3.5 w-3.5 text-[#71717A]" aria-hidden />
            </Button>
            <span className="hidden font-mono text-[10px] tabular-nums text-[#52525B] sm:ml-auto sm:inline">
              ⌘ + ↵ to run
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/[0.07] pt-3">
            <span className="text-[11px] text-[#71717A]">Examples</span>
            {EXAMPLES.map((example) => (
              <button
                key={example.name}
                type="button"
                onClick={() => {
                  onBusinessName(example.name);
                  onTown(example.town);
                  onWebsiteUrl("");
                }}
                className="text-[11.5px] text-[#A1A1AA] underline decoration-white/[0.15] underline-offset-[3px] transition-colors hover:text-white hover:decoration-white/40"
              >
                {example.name}
              </button>
            ))}
          </div>
        </form>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-2 flex items-start gap-2.5 rounded-[8px] border border-[#F87171]/25 bg-[#F87171]/[0.06] px-3.5 py-2.5"
        >
          <AlertTriangle
            className="mt-[2px] h-3.5 w-3.5 shrink-0 text-[#F87171]"
            aria-hidden
          />
          <p className="min-w-0 flex-1 text-[12px] leading-relaxed text-[#FECACA]">
            {error}
          </p>
          {keyRelated ? (
            <button
              type="button"
              onClick={onOpenSettings}
              className="shrink-0 text-[11px] font-medium text-white underline decoration-white/25 underline-offset-2 hover:decoration-white/60"
            >
              Settings
            </button>
          ) : null}
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss error"
            className={cn(
              "shrink-0 rounded-[4px] px-1 text-[13px] leading-none text-[#FCA5A5] transition-colors hover:text-white",
            )}
          >
            ×
          </button>
        </div>
      ) : null}
    </section>
  );
}
