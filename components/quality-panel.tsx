"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import type {
  ClaimKind,
  ClaimRecord,
  QualityReport,
  QualityStatus,
} from "@/lib/types";
import { cn } from "@/lib/ui-utils";

const STATUS_META: Record<
  QualityStatus,
  { icon: typeof Check; className: string; badge: string }
> = {
  pass: {
    icon: Check,
    className: "text-[#4ADE80]",
    badge: "border-[#4ADE80]/20 bg-[#4ADE80]/[0.06] text-[#86EFAC]",
  },
  warn: {
    icon: TriangleAlert,
    className: "text-[#FCD34D]",
    badge: "border-[#FCD34D]/20 bg-[#FCD34D]/[0.06] text-[#FCD34D]",
  },
  fail: {
    icon: AlertTriangle,
    className: "text-[#F87171]",
    badge: "border-[#F87171]/20 bg-[#F87171]/[0.06] text-[#FCA5A5]",
  },
};

const CLAIM_LABEL: Record<ClaimKind, string> = {
  phone: "Phone",
  email: "Email",
  address: "Address",
  hours: "Hours",
  review: "Review",
  service: "Service",
};

function ClaimRow({ claim }: { claim: ClaimRecord }) {
  const verified = claim.status === "verified";
  const Icon = verified ? Check : TriangleAlert;
  return (
    <li className="flex items-start gap-2">
      <Icon
        className={cn(
          "mt-[2px] h-3 w-3 shrink-0",
          verified ? "text-[#4ADE80]" : "text-[#FCD34D]",
        )}
        aria-hidden
      />
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
          <span className="rounded-[3px] border border-white/[0.08] bg-white/[0.03] px-1 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-[#71717A]">
            {CLAIM_LABEL[claim.kind]}
          </span>
          <span className="break-words text-[10.5px] leading-snug text-[#D4D4D8]">
            {claim.text}
          </span>
        </div>
        <p className="mt-0.5 text-[9.5px] leading-relaxed text-[#71717A]">
          {verified
            ? `Matched in ${claim.source ?? "the saved evidence"}.`
            : claim.note ?? "Not found in the saved site text or research."}
        </p>
      </div>
    </li>
  );
}

export function QualityPanel({ quality }: { quality?: QualityReport | null }) {
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    if (selected >= (quality?.pages.length ?? 0)) setSelected(0);
  }, [quality?.pages.length, selected]);

  if (!quality?.pages.length) {
    return (
      <section className="panel overflow-hidden" aria-label="Quality guardrails">
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
          <span className="text-[13px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
            Quality guardrails
          </span>
          <span className="text-[10px] text-[#52525B]">No generated pages yet</span>
        </div>
        <div className="px-4 py-5">
          <p className="text-[12px] leading-relaxed text-[#71717A]">
            Every generated page runs through deterministic checks for landmarks,
            headings, accessible names, contrast, alt text, form labels and safe
            links. A claim ledger also checks phone numbers, emails, addresses,
            hours, review quotes and service names against the saved evidence.
            The report appears here after the site build.
          </p>
        </div>
      </section>
    );
  }

  const page = quality.pages[Math.min(selected, quality.pages.length - 1)];
  const failed = page.checks.filter((check) => check.status === "fail");
  const warned = page.checks.filter((check) => check.status === "warn");
  const passed = page.checks.filter((check) => check.status === "pass");
  const clean = failed.length === 0 && warned.length === 0;
  const ledger =
    quality.claims?.pages.find((item) => item.filename === page.filename) ?? null;
  const pageClaims = ledger?.claims ?? [];
  const unverifiedClaims = pageClaims.filter(
    (claim) => claim.status === "unverified",
  );
  const verifiedClaims = pageClaims.filter(
    (claim) => claim.status === "verified",
  );
  const claimTotal = quality.claims
    ? quality.claims.verified + quality.claims.unverified
    : 0;

  return (
    <section className="panel overflow-hidden" aria-label="Quality guardrails">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="text-[13px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
            Quality guardrails
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.09] px-1.5 py-0.5 text-[9px] text-[#A1A1AA]">
            <ShieldCheck className="h-2.5 w-2.5" aria-hidden />
            Deterministic
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9.5px] text-[#52525B]">
          <span>
            {quality.passed} pass · {quality.warnings} warn · {quality.failed} fail
          </span>
          {claimTotal ? (
            <span
              className={
                quality.claims!.unverified ? "text-[#FCA5A5]" : "text-[#86EFAC]"
              }
            >
              {quality.claims!.verified} matched · {quality.claims!.unverified}{" "}
              unverified
            </span>
          ) : null}
        </div>
      </div>

      {quality.pages.length > 1 ? (
        <div className="thin-scroll flex items-center gap-1.5 overflow-x-auto border-b border-white/[0.07] px-3 py-2">
          {quality.pages.map((item, index) => (
            <button
              key={item.filename}
              type="button"
              onClick={() => setSelected(index)}
              aria-pressed={index === selected}
              className={cn(
                "shrink-0 rounded-[5px] border px-2.5 py-1 text-[10.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40",
                index === selected
                  ? "border-white/[0.16] bg-white/[0.08] text-[#FAFAFA]"
                  : "border-transparent text-[#71717A] hover:bg-white/[0.04] hover:text-[#D4D4D8]",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11.5px] font-medium text-[#D4D4D8]">
              {page.label}{" "}
              <span className="font-mono text-[9.5px] font-normal text-[#52525B]">
                {page.filename}
              </span>
            </p>
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 text-[9px] font-medium",
                clean
                  ? STATUS_META.pass.badge
                  : failed.length
                    ? STATUS_META.fail.badge
                    : STATUS_META.warn.badge,
              )}
            >
              {clean ? "Clean" : failed.length ? `${failed.length} failed` : `${warned.length} warnings`}
            </span>
          </div>

          <div className="mt-3 rounded-[8px] border border-white/[0.07] bg-[#0B0B0D] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-[#D4D4D8]">
                Facts on this page
              </p>
              <span
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[9px] font-medium",
                  pageClaims.length === 0
                    ? "border-white/[0.09] bg-white/[0.03] text-[#71717A]"
                    : unverifiedClaims.length
                      ? STATUS_META.warn.badge
                      : STATUS_META.pass.badge,
                )}
              >
                {pageClaims.length === 0
                  ? "Nothing to check"
                  : unverifiedClaims.length
                    ? `${unverifiedClaims.length} unverified`
                    : `${verifiedClaims.length} matched`}
              </span>
            </div>

            {pageClaims.length === 0 ? (
              <p className="mt-1.5 text-[10px] leading-relaxed text-[#52525B]">
                No checkable phone, email, address, hours, review or service
                claim was found on this page.
              </p>
            ) : (
              <>
                {unverifiedClaims.length ? (
                  <ul className="mt-2 space-y-2">
                    {unverifiedClaims.map((claim) => (
                      <ClaimRow
                        key={`${claim.kind}:${claim.text}`}
                        claim={claim}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1.5 text-[10px] leading-relaxed text-[#86EFAC]">
                    Every extracted fact on this page matched the saved evidence.
                  </p>
                )}

                {verifiedClaims.length ? (
                  <details className="group mt-2 border-t border-white/[0.06] pt-2">
                    <summary className="cursor-pointer list-none text-[9.5px] text-[#71717A] marker:hidden hover:text-[#A1A1AA]">
                      {verifiedClaims.length} matched fact
                      {verifiedClaims.length === 1 ? "" : "s"}
                      <span className="ml-1 inline-block transition-transform group-open:rotate-180">
                        ▾
                      </span>
                    </summary>
                    <ul className="mt-1.5 space-y-1.5">
                      {verifiedClaims.map((claim) => (
                        <ClaimRow
                          key={`${claim.kind}:${claim.text}`}
                          claim={claim}
                        />
                      ))}
                    </ul>
                  </details>
                ) : null}
              </>
            )}

            <p className="mt-2 border-t border-white/[0.06] pt-2 text-[9px] leading-relaxed text-[#3F3F46]">
              Matched in code against the old site text, the public evidence saved
              for this run, and the owner&apos;s input. A missing match means the
              fact was not in this run&apos;s evidence, not that it is false.
            </p>
          </div>

          <ul className="mt-2 divide-y divide-white/[0.05]">
            {[...failed, ...warned].map((check) => {
              const meta = STATUS_META[check.status];
              const Icon = meta.icon;
              return (
                <li key={check.id} className="flex items-start gap-2.5 py-2">
                  <Icon
                    className={cn("mt-[2px] h-3.5 w-3.5 shrink-0", meta.className)}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="text-[11.5px] leading-snug text-[#D4D4D8]">
                      {check.label}
                    </p>
                    {check.detail ? (
                      <p className="mt-0.5 text-[10.5px] leading-relaxed text-[#71717A]">
                        {check.detail}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
            {clean ? (
              <li className="flex items-center gap-2 py-2 text-[11.5px] text-[#86EFAC]">
                <Check className="h-3.5 w-3.5" aria-hidden />
                Every deterministic check passed on this page.
              </li>
            ) : null}
          </ul>

          {passed.length ? (
            <details className="group mt-2 border-t border-white/[0.06] pt-2">
              <summary className="cursor-pointer list-none text-[10px] text-[#71717A] marker:hidden hover:text-[#A1A1AA]">
                {passed.length} checks passed
                <span className="ml-1 inline-block transition-transform group-open:rotate-180">
                  ▾
                </span>
              </summary>
              <ul className="mt-1 grid gap-x-4 sm:grid-cols-2">
                {passed.map((check) => (
                  <li
                    key={check.id}
                    className="flex items-start gap-1.5 py-0.5 text-[10px] text-[#71717A]"
                  >
                    <Check className="mt-[2px] h-2.5 w-2.5 shrink-0 text-[#4ADE80]" aria-hidden />
                    {check.label}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>

        <div className="rounded-[8px] border border-white/[0.07] bg-[#0B0B0D] p-3.5">
          <p className="text-[11px] font-medium text-[#D4D4D8]">
            Safe fixes applied
          </p>
          {page.fixes.length ? (
            <ul className="mt-2 space-y-1.5">
              {page.fixes.map((fix) => (
                <li
                  key={fix}
                  className="flex items-start gap-1.5 text-[10px] leading-relaxed text-[#71717A]"
                >
                  <Check className="mt-[2px] h-2.5 w-2.5 shrink-0 text-[#4ADE80]" aria-hidden />
                  {fix}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[10px] leading-relaxed text-[#52525B]">
              No automatic fixes were needed. Anything that cannot be fixed
              safely is reported above rather than guessed at.
            </p>
          )}
          <p className="mt-3 border-t border-white/[0.06] pt-2.5 text-[9.5px] leading-relaxed text-[#3F3F46]">
            Checks run on the final HTML in code, not by the model. Contrast is
            computed from the page&apos;s own CSS variables, and claims are matched
            against the same saved evidence the writer received.
          </p>
        </div>
      </div>
    </section>
  );
}
