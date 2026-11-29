"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  CircleDot,
  ExternalLink,
  KeyRound,
  Loader2,
  MapPin,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import {
  clearByok,
  defaultByok,
  hasAiKey,
  readByok,
  writeByok,
  type ByokConfig,
} from "@/lib/byok";
import { runEstimate } from "@/lib/estimate";
import { getSeason, getVertical } from "@/lib/playbooks";
import { getProvider, modelLabel, PROVIDERS } from "@/lib/providers";
import { readNdjson } from "@/lib/stream";
import {
  emptySteps,
  STEP_DEFS,
  type AuditDetail,
  type AuditResult,
  type AuditStatus,
  type LogEntry,
  type RunPhase,
  type SiteMeasurements,
  type StepId,
  type StepStatus,
} from "@/lib/types";
import { cn, formatClock } from "@/lib/ui-utils";
import { Ambient } from "./ambient";
import { AgentTracker, type TrackerStep } from "./agent-tracker";
import { AppTopBar } from "./app-top-bar";
import { AuditPanel } from "./audit-panel";
import { ConfirmDialog } from "./confirm-dialog";
import { MeasurementsPanel } from "./measurements-panel";
import { QualityPanel } from "./quality-panel";
import { Scorecards } from "./scorecards";
import { SettingsSheet } from "./settings-sheet";
import { SitePreview } from "./site-preview";
import { ToastProvider, useToast } from "./toast";
import { Button, buttonClass, IconButton } from "./ui";

function doneSteps(): TrackerStep[] {
  return STEP_DEFS.map((step) => ({ id: step.id, status: "done" as const }));
}

function pendingSteps(): TrackerStep[] {
  return emptySteps() as TrackerStep[];
}

function mergeResult(detail: AuditDetail): AuditResult | null {
  if (!detail.result) return null;
  return {
    ...detail.result,
    pages: detail.pages.length ? detail.pages : detail.result.pages,
    photos: detail.photos.length ? detail.photos : detail.result.photos,
  };
}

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

function prettyProvider(id: string): string {
  return PROVIDERS.find((provider) => provider.id === id)?.name ?? id;
}

const PHASE_LABEL: Record<RunPhase, string> = {
  full: "Full run",
  synthesis: "Brief retry",
  site: "Site retry",
};

function StatusPill({ status }: { status: AuditStatus }) {
  const meta = {
    complete: {
      label: "Complete",
      Icon: CheckCircle2,
      className: "border-[#4ADE80]/20 bg-[#4ADE80]/[0.07] text-[#86EFAC]",
    },
    running: {
      label: "Running",
      Icon: Loader2,
      className: "border-ember/25 bg-ember/[0.08] text-[#FFB088]",
    },
    queued: {
      label: "Queued",
      Icon: CircleDot,
      className: "border-white/[0.1] bg-white/[0.04] text-[#A1A1AA]",
    },
    error: {
      label: "Stopped",
      Icon: TriangleAlert,
      className: "border-[#F87171]/25 bg-[#F87171]/[0.07] text-[#FCA5A5]",
    },
  }[status];
  const Icon = meta.Icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9.5px] font-medium",
        meta.className,
      )}
    >
      <Icon
        className={cn("h-2.5 w-2.5", status === "running" && "animate-spin")}
        style={status === "running" ? { animationDuration: "0.55s" } : undefined}
        aria-hidden
      />
      {meta.label}
    </span>
  );
}

function MetaCell({
  label,
  value,
  href,
  mono = false,
}: {
  label: string;
  value: string;
  href?: string;
  mono?: boolean;
}) {
  const content = (
    <span
      className={cn(
        "block truncate text-[12px]",
        mono ? "font-mono text-[11px]" : "",
        href ? "text-[#D4D4D8] hover:text-white" : "text-[#D4D4D8]",
      )}
      title={value}
    >
      {value}
    </span>
  );
  return (
    <div className="min-w-0 bg-[#0D0D0F] px-3.5 py-3">
      <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#52525B]">
        {label}
      </p>
      <div className="mt-1 flex items-center gap-1.5">
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="min-w-0"
          >
            {content}
          </a>
        ) : (
          content
        )}
        {href ? (
          <ExternalLink className="h-2.5 w-2.5 shrink-0 text-[#3F3F46]" aria-hidden />
        ) : null}
      </div>
    </div>
  );
}

function WorkspaceInner({ id }: { id: string }) {
  const router = useRouter();
  const notify = useToast();
  const [record, setRecord] = useState<AuditDetail | null>(null);
  const [audit, setAudit] = useState<AuditResult | null>(null);
  const [measurements, setMeasurements] = useState<SiteMeasurements | null>(null);
  const [status, setStatus] = useState<AuditStatus>("queued");
  const [steps, setSteps] = useState<TrackerStep[]>(pendingSteps);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [meta, setMeta] = useState<{ provider: string; model: string } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [config, setConfig] = useState<ByokConfig>(defaultByok);
  const [configReady, setConfigReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [redoing, setRedoing] = useState(false);

  const runningRef = useRef(false);
  const activeStepRef = useRef<StepId | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const resultRef = useRef(false);
  const autoRef = useRef(false);
  const htmlBuffer = useRef("");
  const htmlTimer = useRef<number | null>(null);
  const logId = useRef(0);
  const configRef = useRef(config);

  const pushLog = useCallback(
    (text: string, level: LogEntry["level"] = "info") => {
      logId.current += 1;
      setLogs((previous) => [
        ...previous.slice(-199),
        {
          id: logId.current,
          time: formatClock(),
          text,
          level,
          ...(activeStepRef.current ? { step: activeStepRef.current } : {}),
        },
      ]);
    },
    [],
  );

  const queueHtml = useCallback((chunk: string, reset = false) => {
    if (reset) htmlBuffer.current = chunk;
    else htmlBuffer.current += chunk;
    if (htmlTimer.current) return;
    htmlTimer.current = window.setTimeout(() => {
      htmlTimer.current = null;
      if (!htmlBuffer.current) return;
      setAudit((previous) =>
        previous
          ? { ...previous, websiteHtml: htmlBuffer.current }
          : previous,
      );
    }, 140);
  }, []);

  const flushHtml = useCallback(() => {
    if (htmlTimer.current) {
      window.clearTimeout(htmlTimer.current);
      htmlTimer.current = null;
    }
    if (!htmlBuffer.current) return;
    setAudit((previous) =>
      previous ? { ...previous, websiteHtml: htmlBuffer.current } : previous,
    );
  }, []);

  useEffect(
    () => () => {
      if (htmlTimer.current) window.clearTimeout(htmlTimer.current);
    },
    [],
  );

  useEffect(() => {
    const stored = readByok();
    if (stored) {
      setConfig(stored);
      configRef.current = stored;
    }
    setConfigReady(true);
  }, []);

  useEffect(() => {
    configRef.current = config;
    if (configReady) writeByok(config);
  }, [config, configReady]);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setLoadError(null);
      }
      try {
        const response = await fetch(`/api/audits/${id}`, {
          cache: "no-store",
        });
        const payload = (await response.json().catch(() => null)) as {
          audit?: AuditDetail;
          error?: string;
        } | null;
        if (!response.ok || !payload?.audit) {
          throw new Error(
            payload?.error ?? `The saved audit returned ${response.status}.`,
          );
        }
        const detail = payload.audit;
        const merged = mergeResult(detail);
        setRecord(detail);
        setStatus(detail.status);
        if (detail.status === "error") setError(detail.error);
        else if (!silent) setError(null);
        if (merged) {
          setAudit(merged);
          setMeasurements(merged.measurements ?? null);
          setSteps(
            detail.status === "complete"
              ? doneSteps()
              : STEP_DEFS.map((step) => ({
                  id: step.id,
                  status:
                    step.id === "website" && detail.status === "error"
                      ? "error"
                      : ("done" as StepStatus),
                })),
          );
        } else if (!runningRef.current) {
          setAudit(null);
          setMeasurements(null);
          setSteps((previous) =>
            previous.map((step) =>
              step.status === "active"
                ? {
                    ...step,
                    status: detail.status === "error" ? "error" : "pending",
                  }
                : step,
            ),
          );
        }
      } catch (caught) {
        if (!silent) {
          setLoadError(
            caught instanceof Error
              ? caught.message
              : "The saved audit could not be loaded.",
          );
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const start = useCallback(
    async (phase: RunPhase) => {
      if (runningRef.current) return;
      const cfg = readByok() ?? configRef.current;
      if (!hasAiKey(cfg)) {
        setSettingsOpen(true);
        setError("Add your provider API key before running this audit.");
        notify("A provider key is needed", {
          description:
            "Paste it in Intelligence settings. It stays in this tab.",
          kind: "warning",
        });
        return;
      }

      runningRef.current = true;
      resultRef.current = false;
      setRunning(true);
      setStopping(false);
      setStatus("running");
      setError(null);
      activeStepRef.current = null;
      if (phase === "full") {
        setAudit(null);
        setMeasurements(null);
        setLogs([]);
        setSteps(pendingSteps());
        setMeta(null);
      } else {
        setAudit((previous) =>
          previous
            ? {
                ...previous,
                pages: undefined,
                websiteHtml: "",
                quality: undefined,
              }
            : previous,
        );
        setSteps((previous) =>
          previous.map((step) =>
            step.status === "error" ? { ...step, status: "pending" } : step,
          ),
        );
        pushLog(
          phase === "site"
            ? "Retrying the site build from the saved brief."
            : "Retrying synthesis from the saved research.",
          "info",
        );
      }
      htmlBuffer.current = "";

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch("/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ auditId: id, phase, credentials: cfg }),
          signal: controller.signal,
        });
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(
            payload?.error ?? `The run could not start (HTTP ${response.status}).`,
          );
        }

        await readNdjson(response, (event) => {
          switch (event.type) {
            case "meta":
              setMeta({ provider: event.provider, model: event.model });
              break;
            case "step":
              if (event.status === "active" || event.status === "error") {
                activeStepRef.current = event.id;
              }
              setSteps((previous) =>
                previous.map((step) =>
                  step.id === event.id
                    ? {
                        ...step,
                        status: event.status,
                        detail: event.detail ?? step.detail,
                      }
                    : step,
                ),
              );
              if (event.status === "error" && event.detail) {
                pushLog(event.detail, "error");
              }
              break;
            case "log":
              pushLog(event.text, event.level ?? "info");
              break;
            case "measure":
              setMeasurements(event.data);
              break;
            case "partial":
              setAudit(event.data);
              if (event.data.measurements) {
                setMeasurements(event.data.measurements);
              }
              break;
            case "html":
              queueHtml(event.chunk, event.reset);
              break;
            case "result":
              resultRef.current = true;
              setAudit(event.data);
              setMeasurements(event.data.measurements ?? null);
              setStatus("complete");
              setSteps(doneSteps());
              notify("Audit complete", {
                description:
                  "The brief, generated pages, and quality report are saved.",
                kind: "success",
              });
              break;
            case "error":
              setError(event.message);
              setStatus("error");
              pushLog(event.message, "error");
              notify("The run stopped", {
                description: event.message,
                kind: "error",
              });
              break;
            case "ping":
              break;
          }
        });

        if (!resultRef.current && !controller.signal.aborted) {
          throw new Error("The stream ended before the audit finished.");
        }
      } catch (caught) {
        if (controller.signal.aborted) {
          setError(
            "The run was stopped. Everything saved so far is kept for a retry.",
          );
          setStatus("error");
          notify("Run stopped", {
            description: "Saved checkpoints are kept for a retry.",
          });
        } else {
          const message =
            caught instanceof Error ? caught.message : "The run failed.";
          setError(message);
          setStatus("error");
          notify("The run stopped", { description: message, kind: "error" });
        }
      } finally {
        runningRef.current = false;
        setRunning(false);
        setStopping(false);
        abortRef.current = null;
        if (!resultRef.current) flushHtml();
        void load(true);
      }
    },
    [flushHtml, id, load, notify, pushLog, queueHtml],
  );

  useEffect(() => {
    if (loading || !record || !configReady || autoRef.current) return;
    if (record.status !== "queued") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("autorun") !== "1") return;

    autoRef.current = true;
    window.history.replaceState({}, "", `/audits/${id}`);
    const cfg = readByok() ?? configRef.current;
    if (!hasAiKey(cfg)) {
      setSettingsOpen(true);
      notify("Add a provider key to run this audit", {
        description:
          "The business details are saved. The audit starts when you add a key and press Run Audit.",
        kind: "warning",
      });
      return;
    }
    void start("full");
  }, [configReady, id, loading, notify, record, start]);

  function stop() {
    setStopping(true);
    abortRef.current?.abort();
  }

  const hasKey = hasAiKey(config);
  const configuredProvider = getProvider(config.provider);
  const activeModel = modelLabel(config.provider, config.model);
  const playbookVertical = getVertical(record?.vertical ?? "other");
  const playbookSeason = getSeason(record?.season ?? "year_round");
  const estimate = runEstimate(record?.photos.length ?? 0);
  const retryPhase: RunPhase =
    record?.hasResult && record?.hasResearch
      ? "site"
      : record?.hasResearch
        ? "synthesis"
        : "full";
  const interrupted = status === "running" && !running;
  const providerLabel = meta
    ? `${prettyProvider(meta.provider)} · ${meta.model}`
    : record
      ? `${prettyProvider(record.provider)} · ${record.model}`
      : null;
  const runInfo = record?.result?.run;
  const runMeta = runInfo
    ? `${PHASE_LABEL[runInfo.phase]} · ${Math.max(1, Math.round(runInfo.durationMs / 1000))}s`
    : "Not finished";

  const runTitle = running
    ? "Northstar is running"
    : interrupted
      ? "The live stream is disconnected."
      : status === "error"
        ? "This run stopped."
        : "This audit is ready to run.";

  const runDetail = running
    ? "Measurements, research, the brief and the site stream into this page. Checkpoints are saved; leaving does not lose the work."
    : interrupted
      ? "The page lost its connection to the run. Resume from the last saved checkpoint instead of paying for the whole audit again."
      : status === "error"
        ? "Saved research and any finished brief are kept. Retry the next phase, or start the full audit again."
        : `≈ ${estimate.minutes} min · ${estimate.pages} pages · ${estimate.tokens} tokens. ${
            hasKey
              ? "The run starts immediately."
              : "Add a provider key in this tab first."
          }`;

  const runLabel = interrupted
    ? "Resume run"
    : status === "error"
      ? record?.hasResult
        ? "Retry site"
        : record?.hasResearch
          ? "Retry audit"
          : "Run audit"
      : "Run Audit";

  async function redoAudit() {
    if (runningRef.current || status === "running" || redoing) return;
    setRedoing(true);
    try {
      const response = await fetch(`/api/audits/${id}/redo`, {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as {
        id?: string;
        error?: string;
      } | null;
      if (!response.ok || !payload?.id) {
        throw new Error(
          payload?.error ??
            `The audit could not be copied (HTTP ${response.status}).`,
        );
      }
      notify("Fresh audit queued", {
        description:
          "Starting over with the same business, brief and owner photos.",
        kind: "success",
      });
      router.push(`/audits/${payload.id}?autorun=1`);
    } catch (caught) {
      notify("Audit not copied", {
        description:
          caught instanceof Error
            ? caught.message
            : "The audit could not be copied.",
        kind: "error",
      });
    } finally {
      setRedoing(false);
    }
  }

  async function removeAudit() {
    setDeleting(true);
    try {
      const response = await fetch(`/api/audits/${id}`, { method: "DELETE" });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        throw new Error(
          payload?.error ?? `The dashboard returned ${response.status}.`,
        );
      }
      setDeleteOpen(false);
      notify("Audit deleted", {
        description: `${record?.businessName ?? "This audit"} was removed.`,
        kind: "success",
      });
      router.replace("/dashboard");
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
  }

  if (loading && !record) {
    return (
      <div className="relative min-h-screen">
        <Ambient />
        <AppTopBar back={{ href: "/dashboard", label: "Dashboard" }} />
        <main className="mx-auto w-full max-w-[1240px] px-5 py-10 sm:px-8">
          <div className="h-3 w-24 animate-pulse rounded-full bg-white/[0.06]" />
          <div className="mt-4 h-9 w-72 animate-pulse rounded-[6px] bg-white/[0.05]" />
          <div className="mt-2 h-3 w-56 animate-pulse rounded-full bg-white/[0.04]" />
          <div className="mt-7 h-[112px] animate-pulse rounded-[10px] border border-white/[0.07] bg-[#0D0D0F]" />
          <div className="mt-4 h-[120px] animate-pulse rounded-[10px] border border-white/[0.07] bg-[#0D0D0F]" />
          <div className="mt-4 h-[360px] animate-pulse rounded-[10px] border border-white/[0.07] bg-[#0D0D0F]" />
        </main>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="relative min-h-screen">
        <Ambient />
        <AppTopBar back={{ href: "/dashboard", label: "Dashboard" }} />
        <main className="mx-auto w-full max-w-[720px] px-5 py-16 sm:px-8">
          <div className="panel p-6 sm:p-8">
            <div className="grid h-10 w-10 place-items-center rounded-full border border-[#F87171]/25 bg-[#F87171]/10">
              <TriangleAlert className="h-4 w-4 text-[#FCA5A5]" aria-hidden />
            </div>
            <h1 className="mt-4 text-[24px] font-semibold tracking-[-0.04em] text-[#FAFAFA]">
              {loadError?.toLowerCase().includes("not found")
                ? "That audit was not found."
                : "The audit could not be loaded."}
            </h1>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[#A1A1AA]">
              {loadError ?? "The saved audit is unavailable."}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void load()}>
                Try again
              </Button>
              <Link href="/dashboard" className={buttonClass("primary", "md")}>
                Back to audits
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      <Ambient />

      <AppTopBar
        wide
        back={{ href: "/dashboard", label: "Dashboard" }}
        title={record.businessName}
        actions={
          <>
            <IconButton
              label={
                running || status === "running"
                  ? "Stop the run before deleting this audit"
                  : "Delete audit"
              }
              onClick={() => setDeleteOpen(true)}
              disabled={running || status === "running" || deleting}
              className="hover:bg-[#F87171]/10 hover:text-[#FCA5A5]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            </IconButton>
            <IconButton
              label="Intelligence settings"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden />
            </IconButton>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void redoAudit()}
              disabled={running || status === "running" || redoing}
              aria-label="Redo audit"
              title="Start a fresh audit with the same brief and photos"
            >
              {redoing ? (
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
              ) : (
                <RotateCcw className="h-3 w-3" aria-hidden />
              )}
              <span className="hidden sm:inline">Redo</span>
            </Button>
            <Link
              href="/audits/new"
              className={buttonClass("primary", "md")}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">New audit</span>
            </Link>
          </>
        }
      />

      <main className="mx-auto w-full max-w-[1600px] px-3 pb-16 pt-6 sm:px-5 sm:pt-8 lg:px-6">
        <section className="panel overflow-hidden">
          <div className="px-4 py-5 sm:px-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusPill status={status} />
                  <span className="inline-flex items-center gap-1 text-[10.5px] text-[#52525B]">
                    <CalendarDays className="h-3 w-3" aria-hidden />
                    {formatDate(record.createdAt)}
                  </span>
                  {record.result?.mode === "demo" ? (
                    <span className="rounded-full border border-[#FCD34D]/20 bg-[#FCD34D]/[0.05] px-1.5 py-0.5 text-[9px] text-[#FCD34D]">
                      Demo dataset
                    </span>
                  ) : null}
                </div>
                <div className="mt-2.5 flex items-center gap-3">
                  {record.result?.logo?.url ? (
                    <span
                      className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-[8px] border border-white/[0.09] bg-white/[0.04] p-1.5"
                      title={`Logo extracted from ${record.result.logo.source}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={record.result.logo.url}
                        alt={`${record.businessName} logo`}
                        className="h-full w-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    </span>
                  ) : null}
                  <h1 className="text-[clamp(1.75rem,3.3vw,2.4rem)] font-semibold leading-[1.02] tracking-[-0.05em] text-[#FAFAFA]">
                    {record.businessName}
                  </h1>
                </div>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#71717A]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" aria-hidden />
                    {record.town}
                  </span>
                  <span aria-hidden>·</span>
                  <span>{playbookVertical.label}</span>
                  <span aria-hidden>·</span>
                  <span>{playbookSeason.label}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {record.websiteUrl ? (
                  <a
                    href={
                      /^https?:\/\//i.test(record.websiteUrl)
                        ? record.websiteUrl
                        : `https://${record.websiteUrl}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className={buttonClass("secondary", "sm")}
                  >
                    Current site
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                ) : null}
                <Link href="/audits/new" className={buttonClass("secondary", "sm")}>
                  <Plus className="h-3 w-3" aria-hidden />
                  New audit
                </Link>
              </div>
            </div>

            <div className="mt-4 grid gap-px overflow-hidden rounded-[8px] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-4">
              <MetaCell
                label="Website"
                value={record.websiteUrl ?? "Not supplied"}
                href={
                  record.websiteUrl
                    ? /^https?:\/\//i.test(record.websiteUrl)
                      ? record.websiteUrl
                      : `https://${record.websiteUrl}`
                    : undefined
                }
              />
              <MetaCell label="Created" value={formatDate(record.createdAt)} />
              <MetaCell label="Run" value={runMeta} />
              <MetaCell
                label="Intelligence"
                value={
                  hasKey
                    ? `${configuredProvider.name} · ${activeModel}`
                    : `${prettyProvider(record.provider)} · ${record.model}`
                }
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] text-[#52525B]">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" aria-hidden />
                Read-only · the business details are locked after the run starts
              </span>
              {record.photos.length ? (
                <span>
                  · {record.photos.length} owner photo
                  {record.photos.length === 1 ? "" : "s"}
                </span>
              ) : null}
              {record.hasResearch ? <span>· Research checkpoint saved</span> : null}
            </div>

            {record.photos.length ? (
              <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1">
                {record.photos.map((photo, index) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={photo.id}
                    src={photo.thumb}
                    alt={photo.alt || `Owner photo ${index + 1}`}
                    title={photo.alt || `Owner photo ${index + 1}`}
                    className="h-12 w-16 shrink-0 rounded-[5px] border border-white/[0.09] object-cover"
                  />
                ))}
                <span className="ml-1 text-[9.5px] text-[#3F3F46]">
                  Supplied with the audit
                </span>
              </div>
            ) : null}
          </div>
        </section>

        {status !== "complete" ? (
          <section
            className="panel mt-3 flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            aria-label="Run controls"
          >
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-ember/20 bg-ember/[0.06]">
                <Sparkles className="h-3.5 w-3.5 text-ember" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
                  {runTitle}
                </p>
                <p className="mt-0.5 max-w-[82ch] text-[11px] leading-relaxed text-[#71717A]">
                  {runDetail}
                </p>
                {error ? (
                  <p
                    role="alert"
                    className="mt-1.5 max-w-[82ch] text-[10.5px] leading-relaxed text-[#FCA5A5]"
                  >
                    {error}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {!hasKey ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[9.5px] text-[#A1A1AA]">
                  <KeyRound className="h-2.5 w-2.5" aria-hidden />
                  No key in this tab
                </span>
              ) : (
                <span className="hidden items-center gap-1 font-mono text-[9.5px] text-[#52525B] lg:inline-flex">
                  {configuredProvider.name}
                </span>
              )}
              <IconButton
                label="Intelligence settings"
                onClick={() => setSettingsOpen(true)}
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden />
              </IconButton>
              {running ? (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={stop}
                  disabled={stopping}
                >
                  {stopping ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                  ) : (
                    <Square className="h-3 w-3" aria-hidden />
                  )}
                  {stopping ? "Stopping…" : "Stop"}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void start(retryPhase)}
                  disabled={!configReady}
                >
                  {status === "error" || interrupted ? (
                    <RotateCcw className="h-3 w-3" aria-hidden />
                  ) : (
                    <Play className="h-3 w-3" aria-hidden />
                  )}
                  {runLabel}
                </Button>
              )}
            </div>
          </section>
        ) : null}

        {running || logs.length ? (
          <div className="mt-3">
            <AgentTracker
              steps={steps}
              definitions={STEP_DEFS}
              running={running}
              complete={status === "complete"}
              halted={status === "error"}
              logs={logs}
              providerLabel={providerLabel}
            />
          </div>
        ) : null}

        {!audit && status === "queued" ? (
          <section className="panel mt-3 p-4 sm:p-5">
            <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_220px]">
              <div>
                <p className="text-[13px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
                  What this audit will do
                </p>
                <ol className="mt-3 space-y-2">
                  {STEP_DEFS.map((step, index) => (
                    <li
                      key={step.id}
                      className="flex items-start gap-2.5 text-[11px] leading-relaxed text-[#A1A1AA]"
                    >
                      <span className="mt-[1px] font-mono text-[9px] text-[#3F3F46]">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {step.label}
                    </li>
                  ))}
                </ol>
              </div>
              <div className="rounded-[8px] border border-white/[0.07] bg-[#0B0B0D] p-3.5">
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#52525B]">
                  Estimate
                </p>
                <div className="mt-2 space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[10.5px] text-[#71717A]">Time</span>
                    <span className="font-mono text-[12px] text-[#FAFAFA]">
                      {estimate.minutes} min
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[10.5px] text-[#71717A]">Output</span>
                    <span className="font-mono text-[12px] text-[#FAFAFA]">
                      {estimate.pages} pages
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[10.5px] text-[#71717A]">Tokens</span>
                    <span className="font-mono text-[12px] text-[#FAFAFA]">
                      {estimate.tokens}
                    </span>
                  </div>
                </div>
                <p className="mt-3 border-t border-white/[0.06] pt-2.5 text-[9.5px] leading-relaxed text-[#3F3F46]">
                  Billed by your provider. Northstar does not charge the key.
                </p>
              </div>
            </div>
          </section>
        ) : null}

        {audit ? (
          <div className="mt-3">
            <Scorecards audit={audit} />
          </div>
        ) : null}

        {audit || measurements ? (
          <div className="mt-3">
            <MeasurementsPanel
              measurements={measurements}
              url={record.websiteUrl}
            />
          </div>
        ) : null}

        {audit ? (
          <div className="mt-3 flex flex-col gap-3">
            <AuditPanel
              audit={audit}
              running={running}
              halted={status === "error"}
              onStartNew={() => router.push("/audits/new")}
            />
            <SitePreview
              audit={audit}
              running={running}
              onStartNew={() => router.push("/audits/new")}
            />
          </div>
        ) : status === "error" ? (
          <div className="mt-3">
            <AuditPanel
              audit={null}
              running={false}
              halted
              onStartNew={() => router.push("/audits/new")}
            />
          </div>
        ) : null}

        {audit?.quality ? (
          <div className="mt-3">
            <QualityPanel quality={audit.quality} />
          </div>
        ) : null}

        <footer className="mt-8 flex flex-col gap-2 border-t border-white/[0.07] pt-4 text-[10px] text-[#52525B] sm:flex-row sm:items-center sm:justify-between">
          <p>
            Saved in D1. Business details are read-only; start a new audit to
            change them.
          </p>
          <p>
            {running
              ? "Keep this tab open for the live stream."
              : providerLabel ?? "No run yet"}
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
          notify("Keys forgotten", {
            description: "Provider and research keys were cleared from this tab.",
          });
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this audit?"
        description={
          record
            ? `This removes ${record.businessName}'s audit, generated pages and photos. It cannot be undone.`
            : "This cannot be undone."
        }
        confirmLabel={deleting ? "Deleting…" : "Delete audit"}
        busy={deleting}
        onCancel={() => {
          if (!deleting) setDeleteOpen(false);
        }}
        onConfirm={() => void removeAudit()}
      />
    </div>
  );
}

export function AuditWorkspace({ id }: { id: string }) {
  return (
    <ToastProvider>
      <WorkspaceInner id={id} />
    </ToastProvider>
  );
}
