"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  CircleDot,
  Clock3,
  KeyRound,
  Plus,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  clearByok,
  defaultByok,
  hasAiKey,
  readByok,
  writeByok,
  type ByokConfig,
} from "@/lib/byok";
import { getSeason, getVertical } from "@/lib/playbooks";
import { getProvider, modelLabel } from "@/lib/providers";
import type { AuditStatus, AuditSummary } from "@/lib/types";
import { Ambient } from "./ambient";
import { AppTopBar } from "./app-top-bar";
import { ConfirmDialog } from "./confirm-dialog";
import { SettingsSheet } from "./settings-sheet";
import { ToastProvider, useToast } from "./toast";
import { buttonClass } from "./ui";

const WELCOME_KEY = "northstar.welcome.v1";

function formatDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
}

const STATUS_META: Record<
  AuditStatus,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  complete: {
    label: "Complete",
    className: "border-[#4ADE80]/20 bg-[#4ADE80]/[0.07] text-[#86EFAC]",
    icon: CheckCircle2,
  },
  running: {
    label: "Running",
    className: "border-[#FF5A1F]/25 bg-[#FF5A1F]/[0.08] text-[#FFB088]",
    icon: CircleDot,
  },
  queued: {
    label: "Queued",
    className: "border-white/[0.1] bg-white/[0.04] text-[#A1A1AA]",
    icon: Clock3,
  },
  error: {
    label: "Stopped",
    className: "border-[#F87171]/25 bg-[#F87171]/[0.07] text-[#FCA5A5]",
    icon: TriangleAlert,
  },
};

function ScoreRing({ value }: { value: number | null }) {
  const score = typeof value === "number" ? Math.max(0, Math.min(100, value)) : null;
  return (
    <div
      className="relative grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full"
      style={{
        background:
          score === null
            ? "rgba(255,255,255,0.055)"
            : `conic-gradient(#FF5A1F ${score}%, rgba(255,255,255,0.075) 0)`,
      }}
      aria-label={score === null ? "No score" : `Digital score ${score} out of 100`}
    >
      <div className="grid h-[38px] w-[38px] place-items-center rounded-full bg-[#111113]">
        <span className="text-[12px] font-semibold tabular-nums text-[#FAFAFA]">
          {score ?? "—"}
        </span>
      </div>
    </div>
  );
}

function StatusTag({ status }: { status: AuditStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.queued;
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9.5px] font-medium ${meta.className}`}
    >
      <Icon
        className={`h-2.5 w-2.5 ${
          status === "running" ? "animate-pulse" : ""
        }`}
        aria-hidden
      />
      {meta.label}
    </span>
  );
}

function DashboardInner() {
  const notify = useToast();
  const [audits, setAudits] = useState<AuditSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [welcome, setWelcome] = useState(false);
  const [config, setConfig] = useState<ByokConfig>(defaultByok);
  const [configReady, setConfigReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AuditSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/audits", { cache: "no-store" });
      const payload = (await response.json().catch(() => null)) as {
        audits?: AuditSummary[];
        error?: string;
      } | null;
      if (!response.ok) {
        throw new Error(
          payload?.error ?? `The dashboard returned ${response.status}.`,
        );
      }
      setAudits(Array.isArray(payload?.audits) ? payload.audits : []);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The saved audits could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const stored = readByok();
    if (stored) setConfig(stored);
    setConfigReady(true);
  }, []);

  useEffect(() => {
    if (configReady) writeByok(config);
  }, [config, configReady]);

  const removeAudit = useCallback(async () => {
    const target = deleteTarget;
    if (!target) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/audits/${target.id}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        throw new Error(
          payload?.error ?? `The dashboard returned ${response.status}.`,
        );
      }
      setAudits((previous) =>
        previous.filter((audit) => audit.id !== target.id),
      );
      setDeleteTarget(null);
      notify("Audit deleted", {
        description: `${target.businessName} and its generated pages were removed.`,
        kind: "success",
      });
    } catch (caught) {
      notify("Audit not deleted", {
        description:
          caught instanceof Error
            ? caught.message
            : "The audit could not be deleted.",
        kind: "error",
      });
    } finally {
      setDeleting(false);
    }
  }, [deleteTarget, notify]);

  const dismissWelcome = useCallback(() => {
    setWelcome(false);
    try {
      window.localStorage.setItem(WELCOME_KEY, "1");
    } catch {
      /* storage may be unavailable */
    }
  }, []);

  useEffect(() => {
    if (loading || error) return;
    let seen = false;
    try {
      seen = window.localStorage.getItem(WELCOME_KEY) === "1";
    } catch {
      /* storage may be unavailable */
    }
    const forced =
      new URLSearchParams(window.location.search).get("welcome") === "1";
    if (audits.length === 0 && (forced || !seen)) {
      setWelcome(true);
      if (forced) {
        window.history.replaceState({}, "", "/dashboard");
      }
    }
  }, [audits.length, error, loading]);

  useEffect(() => {
    if (!welcome) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismissWelcome();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [dismissWelcome, welcome]);

  const hasKey = hasAiKey(config);
  const provider = getProvider(config.provider);
  const activeModel = modelLabel(config.provider, config.model);
  const databaseError =
    error !== null &&
    /database|D1|binding/i.test(error);

  return (
    <div className="relative min-h-screen">
      <Ambient />

      <AppTopBar
        title="Audits"
        actions={
          <>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className={buttonClass("secondary", "md")}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">
                {hasKey ? provider.name : "Add key"}
              </span>
            </button>
            <Link href="/audits/new" className={buttonClass("primary", "md")}>
              <Plus className="h-3.5 w-3.5" aria-hidden />
              New audit
            </Link>
          </>
        }
      />

      <main className="mx-auto w-full max-w-[1180px] px-5 pb-16 pt-10 sm:px-8 sm:pt-14">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#71717A]">
              Workspace
            </p>
            <h1 className="mt-2 text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1] tracking-[-0.05em] text-[#FAFAFA]">
              Your audits
            </h1>
            <p className="mt-2 max-w-[56ch] text-[12.5px] leading-relaxed text-[#71717A]">
              Every run is saved with its inputs, measurements, brief, generated
              pages, and quality checks. Open one to review it, or start another
              business.
            </p>
          </div>
          {!loading && !error ? (
            <div className="flex shrink-0 items-center gap-2 text-[11px] text-[#52525B]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
              {audits.length} saved audit{audits.length === 1 ? "" : "s"}
            </div>
          ) : null}
        </div>

        <div className="mt-8">
          {loading ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <div
                  key={index}
                  className="panel h-[178px] animate-pulse bg-[#0D0D0F]"
                />
              ))}
            </div>
          ) : error ? (
            <div className="panel flex flex-col items-start gap-4 p-6 sm:p-8">
              <div className="grid h-10 w-10 place-items-center rounded-full border border-[#F87171]/25 bg-[#F87171]/10">
                <TriangleAlert className="h-4 w-4 text-[#FCA5A5]" aria-hidden />
              </div>
              <div>
                <h2 className="text-[16px] font-medium tracking-[-0.02em] text-[#FAFAFA]">
                  The audits could not be loaded.
                </h2>
                <p className="mt-2 max-w-[64ch] text-[12px] leading-relaxed text-[#A1A1AA]">
                  {error}
                </p>
                {databaseError ? (
                  <p className="mt-3 max-w-[64ch] text-[11.5px] leading-relaxed text-[#71717A]">
                    The Worker needs the D1 database attached as{" "}
                    <code className="rounded bg-white/[0.06] px-1 py-0.5 font-mono text-[10.5px] text-[#D4D4D8]">
                      DB
                    </code>
                    . Check the binding in Cloudflare, then redeploy.
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => void load()}
                className={buttonClass("secondary", "md")}
              >
                Try again
              </button>
            </div>
          ) : audits.length === 0 ? (
            <div className="panel flex flex-col items-center justify-center px-6 py-16 text-center sm:py-20">
              <div className="grid h-12 w-12 place-items-center rounded-full border border-white/[0.1] bg-[#151518]">
                <Plus className="h-5 w-5 text-ember" aria-hidden />
              </div>
              <h2 className="mt-5 text-[20px] font-semibold tracking-[-0.035em] text-[#FAFAFA]">
                Start with one business.
              </h2>
              <p className="mt-2 max-w-[48ch] text-[12px] leading-relaxed text-[#71717A]">
                Add the name, town, website, and a few photos. Northstar will
                measure the current site, research the public record, and save a
                complete audit and replacement site.
              </p>
              <Link
                href="/audits/new"
                className={`${buttonClass("primary", "lg")} mt-6`}
              >
                Improve my business today
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
              <p className="mt-3 text-[10.5px] text-[#52525B]">
                No account. Your AI key stays in this browser tab.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {audits.map((audit) => {
                const vertical = getVertical(audit.vertical);
                const season = getSeason(audit.season);
                const running = audit.status === "running";
                return (
                  <div
                    key={audit.id}
                    className="panel group flex flex-col transition-colors hover:border-white/[0.16] hover:bg-[#141417]"
                  >
                    <Link
                      href={`/audits/${audit.id}`}
                      className="flex flex-1 flex-col p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40 focus-visible:ring-inset"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <StatusTag status={audit.status} />
                          <h2 className="mt-3 truncate text-[15px] font-medium tracking-[-0.02em] text-[#FAFAFA]">
                            {audit.businessName}
                          </h2>
                          <p className="mt-1 truncate text-[11px] text-[#71717A]">
                            {audit.town} · {vertical.label}
                          </p>
                        </div>
                        <ScoreRing value={audit.overall} />
                      </div>
                    </Link>

                    <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] px-4 pb-4 pt-3">
                      <div className="min-w-0">
                        <p className="truncate text-[10.5px] text-[#52525B]">
                          {formatDate(audit.createdAt)}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-[#3F3F46]">
                          {season.label} · {audit.model}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Link
                          href={`/audits/${audit.id}`}
                          className="inline-flex h-7 items-center gap-1 rounded-[5px] px-1.5 text-[10.5px] text-[#71717A] transition-colors hover:bg-white/[0.04] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40"
                        >
                          Open
                          <ArrowUpRight className="h-3 w-3" aria-hidden />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(audit)}
                          disabled={running || deleting}
                          aria-label={`Delete audit for ${audit.businessName}`}
                          title={
                            running
                              ? "Wait for the run to finish before deleting."
                              : `Delete the ${audit.businessName} audit`
                          }
                          className="grid h-7 w-7 place-items-center rounded-[5px] text-[#52525B] transition-colors hover:bg-[#F87171]/10 hover:text-[#FCA5A5] disabled:pointer-events-none disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <footer className="mt-12 flex flex-col gap-2 border-t border-white/[0.07] pt-5 text-[10.5px] text-[#52525B] sm:flex-row sm:items-center sm:justify-between">
          <p>
            Saved in Northstar&apos;s D1 workspace. Provider keys are never
            stored with an audit.
          </p>
          <p>
            {hasKey
              ? `${provider.name} · ${activeModel}`
              : "Bring your own AI key to run an audit."}
          </p>
        </footer>
      </main>

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        config={config}
        onChange={setConfig}
        onForget={() => {
          clearByok();
          setConfig(defaultByok());
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this audit?"
        description={
          deleteTarget
            ? `This removes ${deleteTarget.businessName}'s audit, generated pages and photos. It cannot be undone.`
            : ""
        }
        confirmLabel={deleting ? "Deleting…" : "Delete audit"}
        busy={deleting}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => void removeAudit()}
      />

      {welcome ? (
        <div
          className="fixed inset-0 z-[220] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-title"
        >
          <button
            type="button"
            aria-label="Close welcome"
            className="absolute inset-0 cursor-default bg-[#050506]/80 backdrop-blur-sm"
            onClick={dismissWelcome}
          />
          <div className="relative w-full max-w-[540px] overflow-hidden rounded-[14px] border border-white/[0.12] border-t-white/[0.18] bg-[#111113] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_40px_120px_-40px_rgba(0,0,0,0.9)]">
            <button
              type="button"
              onClick={dismissWelcome}
              aria-label="Close"
              className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-[6px] text-[#71717A] transition-colors hover:bg-white/[0.05] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>

            <div className="p-6 sm:p-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-ember/25 bg-ember/[0.08] px-2.5 py-1 text-[9.5px] font-medium text-[#FFB088]">
                <span className="h-1.5 w-1.5 rounded-full bg-ember" aria-hidden />
                First arrival
              </span>
              <h2
                id="welcome-title"
                className="mt-4 text-[24px] font-semibold leading-[1.05] tracking-[-0.045em] text-[#FAFAFA]"
              >
                Start with one business.
              </h2>
              <p className="mt-2.5 max-w-[44ch] text-[12.5px] leading-relaxed text-[#A1A1AA]">
                A new audit takes a few minutes. You&apos;ll add the business,
                photos, your AI key, and the season that matters. The result is
                saved here, so you can leave and come back.
              </p>

              <ol className="mt-5 space-y-2.5">
                {[
                  "Business name, town and optional website",
                  "A few real photos and the season",
                  "Your provider key, then Run Audit",
                ].map((line, index) => (
                  <li
                    key={line}
                    className="flex items-center gap-3 text-[11.5px] text-[#D4D4D8]"
                  >
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-white/[0.1] bg-[#18181B] font-mono text-[9px] text-[#A1A1AA]">
                      {index + 1}
                    </span>
                    {line}
                  </li>
                ))}
              </ol>

              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={dismissWelcome}
                  className={buttonClass("ghost", "sm")}
                >
                  Not now
                </button>
                <Link
                  href="/audits/new"
                  onClick={dismissWelcome}
                  className={buttonClass("primary", "md")}
                  autoFocus
                >
                  Start my first audit
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function DashboardHome() {
  return (
    <ToastProvider>
      <DashboardInner />
    </ToastProvider>
  );
}
