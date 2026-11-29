"use client";

import {
  Activity,
  AlertTriangle,
  Check,
  CircleMinus,
  ExternalLink,
  Gauge,
  Smartphone,
  TriangleAlert,
} from "lucide-react";
import type {
  MeasurementCheck,
  MeasurementStatus,
  PageSpeedSummary,
  SiteMeasurements,
} from "@/lib/types";
import { cn } from "@/lib/ui-utils";

function formatMs(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return value >= 1000 ? `${(value / 1000).toFixed(2)}s` : `${Math.round(value)}ms`;
}

function formatBytes(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(value / 1024)} KB`;
}

function scoreColor(value: number | null): string {
  if (value === null) return "text-[#52525B]";
  if (value >= 90) return "text-[#86EFAC]";
  if (value >= 50) return "text-[#FCD34D]";
  return "text-[#FCA5A5]";
}

function scoreBar(value: number | null): string {
  if (value === null) return "bg-[#3F3F46]";
  if (value >= 90) return "bg-[#4ADE80]";
  if (value >= 50) return "bg-[#FCD34D]";
  return "bg-[#F87171]";
}

const STATUS_META: Record<
  MeasurementStatus,
  { icon: typeof Check; className: string; label: string }
> = {
  pass: { icon: Check, className: "text-[#4ADE80]", label: "Pass" },
  warn: { icon: TriangleAlert, className: "text-[#FCD34D]", label: "Warn" },
  fail: { icon: AlertTriangle, className: "text-[#F87171]", label: "Fail" },
  unknown: { icon: CircleMinus, className: "text-[#52525B]", label: "Unknown" },
};

function CheckRow({ check }: { check: MeasurementCheck }) {
  const meta = STATUS_META[check.status] ?? STATUS_META.unknown;
  const Icon = meta.icon;
  return (
    <li className="flex items-start gap-2.5 py-1.5">
      <Icon className={cn("mt-[2px] h-3.5 w-3.5 shrink-0", meta.className)} aria-hidden />
      <div className="min-w-0">
        <p className="text-[11.5px] leading-snug text-[#D4D4D8]">{check.label}</p>
        {check.detail ? (
          <p className="mt-0.5 text-[10.5px] leading-relaxed text-[#71717A]">
            {check.detail}
          </p>
        ) : null}
      </div>
    </li>
  );
}

function ScoreTile({
  label,
  value,
  note,
}: {
  label: string;
  value: number | null;
  note: string;
}) {
  return (
    <div className="bg-[#111113] px-3.5 py-3">
      <p className="text-[10px] font-medium text-[#71717A]">{label}</p>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span
          className={cn(
            "font-mono text-[24px] font-medium leading-none tabular-nums tracking-[-0.04em]",
            scoreColor(value),
          )}
        >
          {value ?? "—"}
        </span>
        <span className="font-mono text-[9px] text-[#3F3F46]">/100</span>
      </div>
      <div className="mt-2 h-[2px] overflow-hidden rounded-full bg-white/[0.07]">
        <span
          className={cn("block h-full rounded-full", scoreBar(value))}
          style={{ width: `${value ?? 0}%` }}
        />
      </div>
      <p className="mt-1.5 truncate text-[9.5px] text-[#52525B]">{note}</p>
    </div>
  );
}

function Vital({
  label,
  value,
  good,
}: {
  label: string;
  value: string;
  good: boolean | null;
}) {
  return (
    <div className="rounded-[7px] border border-white/[0.07] bg-[#0B0B0D] px-3 py-2.5">
      <p className="text-[9.5px] font-medium uppercase tracking-[0.08em] text-[#52525B]">
        {label}
      </p>
      <p className="mt-1 flex items-center gap-1.5 font-mono text-[14px] tabular-nums text-[#FAFAFA]">
        {value}
        {good !== null ? (
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              good ? "bg-[#4ADE80]" : "bg-[#F87171]",
            )}
            aria-label={good ? "Good" : "Needs work"}
          />
        ) : null}
      </p>
    </div>
  );
}

export function MeasurementsPanel({
  measurements,
  url,
}: {
  measurements?: SiteMeasurements | null;
  url?: string | null;
}) {
  if (!measurements) {
    return (
      <section className="panel overflow-hidden" aria-label="Measured evidence">
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
          <span className="text-[13px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
            Measured evidence
          </span>
          <span className="text-[10px] text-[#52525B]">No site measured yet</span>
        </div>
        <div className="px-4 py-5">
          <p className="text-[12px] leading-relaxed text-[#71717A]">
            {url
              ? `Northstar will measure ${url} with Google PageSpeed Insights, fetch its headers and DNS, and sample the links it finds.`
              : "No public website was supplied for this audit, so measured evidence is unavailable. The brief and replacement site still use the public record."}
          </p>
        </div>
      </section>
    );
  }

  const speed: PageSpeedSummary | null = measurements.pageSpeed;
  const load = measurements.loadProfile ?? null;
  const issues = measurements.checks.filter(
    (check) => check.status === "fail" || check.status === "warn",
  );
  const passes = measurements.checks.filter((check) => check.status === "pass");

  return (
    <section className="panel overflow-hidden" aria-label="Measured evidence">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="text-[13px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
            Measured evidence
          </span>
          {speed ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#4ADE80]/20 bg-[#4ADE80]/[0.06] px-1.5 py-0.5 text-[9px] font-medium text-[#86EFAC]">
              <Gauge className="h-2.5 w-2.5" aria-hidden />
              PageSpeed
            </span>
          ) : load ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#FCD34D]/20 bg-[#FCD34D]/[0.06] px-1.5 py-0.5 text-[9px] font-medium text-[#FCD34D]">
              <Activity className="h-2.5 w-2.5" aria-hidden />
              Keyless estimate
            </span>
          ) : null}
          <span className="hidden items-center gap-1 rounded-full border border-white/[0.09] px-1.5 py-0.5 text-[9px] font-medium text-[#A1A1AA] sm:inline-flex">
            <Activity className="h-2.5 w-2.5" aria-hidden />
            Live fetch
          </span>
        </div>
        {measurements.finalUrl ? (
          <a
            href={measurements.finalUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[10px] text-[#71717A] underline decoration-white/15 underline-offset-2 hover:text-white"
          >
            Current site
            <ExternalLink className="h-2.5 w-2.5" aria-hidden />
          </a>
        ) : null}
      </div>

      <div className="grid gap-px bg-white/[0.06] sm:grid-cols-2 xl:grid-cols-4">
        <ScoreTile
          label="Performance"
          value={speed?.performance ?? load?.score ?? null}
          note={speed ? "Mobile lab" : load ? "Estimated, no API" : "Not measured"}
        />
        <ScoreTile
          label="Accessibility"
          value={speed?.accessibility ?? null}
          note="Automated checks"
        />
        <ScoreTile label="SEO" value={speed?.seo ?? null} note="Crawl & metadata" />
        <ScoreTile
          label="Best practices"
          value={speed?.bestPractices ?? null}
          note="Security & UX"
        />
      </div>

      <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Smartphone className="h-3.5 w-3.5 text-[#71717A]" aria-hidden />
            <p className="text-[11px] font-medium text-[#A1A1AA]">
              Current mobile homepage
            </p>
          </div>
          {speed?.screenshot ? (
            <div className="overflow-hidden rounded-[8px] border border-white/[0.1] bg-[#08080A]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={speed.screenshot}
                alt="Google PageSpeed screenshot of the current mobile homepage"
                className="max-h-[280px] w-full object-cover object-top"
              />
            </div>
          ) : (
            <div className="flex h-[180px] flex-col items-center justify-center rounded-[8px] border border-dashed border-white/[0.1] bg-[#0B0B0D] px-4 text-center">
              <Gauge className="h-4 w-4 text-[#3F3F46]" aria-hidden />
              <p className="mt-2 text-[10.5px] leading-relaxed text-[#52525B]">
                {!measurements.reachable
                  ? "The current site could not be reached for a screenshot."
                  : load
                    ? "No page screenshot without PageSpeed. The keyless load estimate is below."
                    : "PageSpeed returned no screenshot for this page."}
              </p>
            </div>
          )}
          <div className="mt-2 flex items-center justify-between text-[9.5px] text-[#3F3F46]">
            <span>
              {measurements.statusCode
                ? `HTTP ${measurements.statusCode}`
                : "No response code"}
              {measurements.https ? " · HTTPS" : " · No HTTPS"}
            </span>
            <span>{new Date(measurements.checkedAt).toLocaleString("en-US")}</span>
          </div>
        </div>

        <div>
          <p className="mb-2 text-[11px] font-medium text-[#A1A1AA]">
            Field and lab signals
          </p>
          <div className="grid grid-cols-2 gap-2">
            {speed ? (
              <>
                <Vital
                  label="LCP"
                  value={formatMs(speed.fieldLcpMs ?? speed.lcpMs ?? null)}
                  good={
                    speed.fieldLcpMs || speed.lcpMs
                      ? (speed.fieldLcpMs ?? speed.lcpMs ?? 0) <= 2500
                      : null
                  }
                />
                <Vital
                  label="CLS"
                  value={
                    typeof speed.cls === "number" ? speed.cls.toFixed(2) : "—"
                  }
                  good={typeof speed.cls === "number" ? speed.cls <= 0.1 : null}
                />
                <Vital
                  label="TBT"
                  value={formatMs(speed.tbtMs ?? null)}
                  good={
                    typeof speed.tbtMs === "number" ? speed.tbtMs <= 200 : null
                  }
                />
                <Vital
                  label="Page weight"
                  value={formatBytes(speed.totalBytes ?? null)}
                  good={
                    typeof speed.totalBytes === "number"
                      ? speed.totalBytes <= 1.5 * 1024 * 1024
                      : null
                  }
                />
              </>
            ) : (
              <>
                <Vital
                  label="Response"
                  value={formatMs(load?.ttfbMs ?? null)}
                  good={
                    typeof load?.ttfbMs === "number" ? load.ttfbMs <= 800 : null
                  }
                />
                <Vital
                  label="HTML"
                  value={load ? formatBytes(load.htmlBytes) : "—"}
                  good={load ? load.htmlBytes <= 120 * 1024 : null}
                />
                <Vital
                  label="Page weight"
                  value={formatBytes(load?.transferBytes ?? null)}
                  good={
                    typeof load?.transferBytes === "number"
                      ? load.transferBytes <= 1.5 * 1024 * 1024
                      : null
                  }
                />
                <Vital
                  label="Sampled requests"
                  value={load ? String(load.sampledAssets) : "—"}
                  good={load ? load.sampledAssets <= 12 : null}
                />
              </>
            )}
          </div>

          <div className="mt-3 rounded-[8px] border border-white/[0.07] bg-[#0B0B0D] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10.5px] font-medium text-[#D4D4D8]">
                Deterministic checks
              </p>
              <span className="font-mono text-[9.5px] text-[#52525B]">
                {passes.length} pass · {issues.length} need attention
              </span>
            </div>
            {issues.length ? (
              <ul className="mt-1 divide-y divide-white/[0.05]">
                {issues.map((check) => (
                  <CheckRow key={check.id} check={check} />
                ))}
              </ul>
            ) : (
              <p className="mt-2 flex items-center gap-1.5 text-[10.5px] text-[#86EFAC]">
                <Check className="h-3 w-3" aria-hidden />
                No blocking issues in the sampled checks.
              </p>
            )}
            {passes.length ? (
              <details className="group mt-2 border-t border-white/[0.06] pt-2">
                <summary className="cursor-pointer list-none text-[10px] text-[#71717A] marker:hidden hover:text-[#A1A1AA]">
                  {passes.length} checks passed
                  <span className="ml-1 inline-block transition-transform group-open:rotate-180">
                    ▾
                  </span>
                </summary>
                <ul className="mt-1">
                  {passes.map((check) => (
                    <CheckRow key={check.id} check={check} />
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        </div>
      </div>

      {measurements.notes.length ? (
        <div className="border-t border-white/[0.07] px-4 py-3 sm:px-5">
          <ul className="space-y-1">
            {measurements.notes.map((note) => (
              <li
                key={note}
                className="flex items-start gap-1.5 text-[10px] leading-relaxed text-[#52525B]"
              >
                <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-[#3F3F46]" />
                {note}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
