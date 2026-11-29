"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Braces,
  Code2,
  Command,
  Copy,
  Download,
  FlaskConical,
  Globe,
  KeyRound,
  Monitor,
  Play,
  RotateCcw,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { DEMO_AUDIT, DEMO_INPUT } from "@/lib/demo";
import {
  clearByok,
  defaultByok,
  hasAiKey,
  readByok,
  writeByok,
  type ByokConfig,
} from "@/lib/byok";
import { getProvider, modelLabel } from "@/lib/providers";
import { STEP_DEFS } from "@/lib/types";
import type {
  AuditResult,
  LogEntry,
  LogLevel,
  StepId,
  StreamEvent,
} from "@/lib/types";
import { copyText, downloadText } from "@/lib/browser";
import { cn, formatClock } from "@/lib/ui-utils";
import { AgentTracker, type TrackerStep } from "./agent-tracker";
import { AppHeader } from "./app-header";
import { AuditPanel } from "./audit-panel";
import { CommandBar } from "./command-bar";
import { PixelGrid } from "./pixel-grid";
import { CommandPalette, type CommandItem } from "./command-palette";
import { PreviewPanel } from "./preview-panel";
import { Scorecards } from "./scorecards";
import { SettingsSheet } from "./settings-sheet";
import { ToastProvider, useToast } from "./toast";
import { SectionHead, type MenuAction } from "./ui";

type RunStatus = "idle" | "running" | "complete" | "error";
type PreviewView = "preview" | "source";
type PreviewViewport = "desktop" | "mobile";

const pendingSteps = (): TrackerStep[] =>
  STEP_DEFS.map((definition) => ({
    id: definition.id,
    status: "pending" as const,
  }));

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

const DEMO_SEQUENCE: {
  id: StepId;
  activeDetail: string;
  doneDetail: string;
  logs: { text: string; level: LogLevel }[];
}[] = [
  {
    id: "scrape",
    activeDetail: "reading mapleridgehardware.com",
    doneDetail: "mapleridgehardware.com",
    logs: [
      {
        text: 'web_search("Maple Ridge Hardware Montpelier VT")',
        level: "tool",
      },
      {
        text: "Homepage extracted — fixed-width table layout, no viewport",
        level: "ok",
      },
    ],
  },
  {
    id: "social",
    activeDetail: "reading public reviews",
    doneDetail: "public mentions analyzed",
    logs: [
      {
        text: 'web_search("site:facebook.com Maple Ridge Hardware Montpelier")',
        level: "tool",
      },
      {
        text: "Reviews skew warm; staff named, 'found the part anyway'",
        level: "info",
      },
    ],
  },
  {
    id: "competitors",
    activeDetail: "benchmarking nearby businesses",
    doneDetail: "3 local competitors benchmarked",
    logs: [
      {
        text: 'web_search("hardware stores near Montpelier VT competitors")',
        level: "tool",
      },
      {
        text: "Central VT Hardware, Grange Supply, The Tool Locker mapped",
        level: "ok",
      },
    ],
  },
  {
    id: "synthesize",
    activeDetail: "scoring digital health",
    doneDetail: "digital health 47/100",
    logs: [
      {
        text: "Scored mobile 28, sentiment 76, competitive 43 — overall 47",
        level: "info",
      },
    ],
  },
  {
    id: "website",
    activeDetail: "designing the replacement site",
    doneDetail: "responsive replacement site rendered",
    logs: [
      {
        text: "Wrote single-file site — Tailwind CDN, Lucide, 7 sections",
        level: "tool",
      },
      {
        text: "Replacement website rendered in the sandbox preview (demo)",
        level: "ok",
      },
    ],
  },
];

const RUN_MANIFEST = [
  "Locate & extract",
  "Social & reviews",
  "Three competitors",
  "Executive brief",
  "Replacement site",
];

function Ambient() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="absolute inset-0 bg-[#09090B]" />
      <div className="absolute left-1/2 top-[-430px] h-[580px] w-[920px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(249,115,22,0.13),transparent_65%)]" />
      <div className="dot-field absolute inset-0 opacity-70" />
      <div className="top-rule absolute inset-x-0 top-0 h-px" />
    </div>
  );
}

function DashboardInner() {
  const notify = useToast();

  const [businessName, setBusinessName] = useState("");
  const [town, setTown] = useState("Burlington, VT");
  const [websiteUrl, setWebsiteUrl] = useState("");

  const [status, setStatus] = useState<RunStatus>("idle");
  const [steps, setSteps] = useState<TrackerStep[]>(pendingSteps);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [audit, setAudit] = useState<AuditResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ provider: string; model: string } | null>(
    null,
  );
  const [demoLoading, setDemoLoading] = useState(false);

  const [config, setConfig] = useState<ByokConfig>(defaultByok);
  const [configReady, setConfigReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [previewView, setPreviewView] = useState<PreviewView>("preview");
  const [previewViewport, setPreviewViewport] =
    useState<PreviewViewport>("desktop");

  const logId = useRef(0);
  const activeStepRef = useRef<StepId | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const resultRef = useRef(false);
  const demoTokenRef = useRef(0);
  const runningRef = useRef(false);
  const modeRef = useRef<"live" | "demo" | null>(null);
  const htmlBuffer = useRef("");
  const htmlTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const running = status === "running";
  const halted = status === "error";
  const hasKey = hasAiKey(config);
  const provider = getProvider(config.provider);
  const activeModel = modelLabel(config.provider, config.model);
  const html = audit?.websiteHtml ?? "";

  useEffect(() => {
    const stored = readByok();
    if (stored) setConfig(stored);
    setConfigReady(true);
  }, []);

  useEffect(() => {
    if (configReady) writeByok(config);
  }, [config, configReady]);

  const pushLog = useCallback(
    (text: string, level: LogLevel = "info", step = activeStepRef.current) => {
      logId.current += 1;
      const entry: LogEntry = {
        id: logId.current,
        time: formatClock(),
        text,
        level,
        ...(step ? { step } : {}),
      };
      setLogs((previous) => [...previous.slice(-240), entry]);
    },
    [],
  );

  useEffect(
    () => () => {
      demoTokenRef.current += 1;
      abortRef.current?.abort();
      if (htmlTimer.current) clearTimeout(htmlTimer.current);
    },
    [],
  );

  const clearHtmlStream = useCallback(() => {
    htmlBuffer.current = "";
    if (htmlTimer.current) {
      clearTimeout(htmlTimer.current);
      htmlTimer.current = null;
    }
  }, []);

  const flushHtml = useCallback(() => {
    htmlTimer.current = null;
    const piece = htmlBuffer.current;
    htmlBuffer.current = "";
    if (!piece) return;
    setAudit((previous) =>
      previous
        ? { ...previous, websiteHtml: `${previous.websiteHtml ?? ""}${piece}` }
        : previous,
    );
  }, []);

  /** Chunks arrive faster than React should re-render; flush every ~110ms. */
  const queueHtml = useCallback(
    (chunk: string, reset = false) => {
      if (reset) {
        htmlBuffer.current = "";
        if (htmlTimer.current) {
          clearTimeout(htmlTimer.current);
          htmlTimer.current = null;
        }
        setAudit((previous) =>
          previous ? { ...previous, websiteHtml: "" } : previous,
        );
      }
      htmlBuffer.current += chunk;
      if (htmlTimer.current) return;
      htmlTimer.current = setTimeout(flushHtml, 110);
    },
    [flushHtml],
  );

  const handleEvent = useCallback(
    (event: StreamEvent) => {
      switch (event.type) {
        case "meta": {
          setMeta({ provider: event.provider, model: event.model });
          break;
        }
        case "ping": {
          break;
        }
        case "step": {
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
        }
        case "log": {
          pushLog(event.text, event.level ?? "info");
          break;
        }
        case "html": {
          queueHtml(event.chunk, event.reset);
          break;
        }
        case "partial": {
          setAudit(event.data);
          break;
        }
        case "result": {
          resultRef.current = true;
          clearHtmlStream();
          setAudit(event.data);
          setSteps((previous) =>
            previous.map((step) => ({ ...step, status: "done" as const })),
          );
          setStatus("complete");
          notify("Audit complete", {
            description: "Executive brief and replacement site are ready.",
            kind: "success",
          });
          break;
        }
        case "error": {
          clearHtmlStream();
          setError(event.message);
          setStatus("error");
          pushLog(event.message, "error");
          notify("Run halted", {
            description: event.message,
            kind: "error",
          });
          break;
        }
      }
    },
    [clearHtmlStream, notify, pushLog, queueHtml],
  );

  const runAudit = useCallback(async () => {
    if (runningRef.current) return;

    if (!hasKey) {
      setSettingsOpen(true);
      notify("Add a provider key first", {
        description:
          "Northstar is bring-your-own-key. Pick a provider and paste a key in settings.",
        kind: "warning",
      });
      return;
    }

    const name = businessName.trim();
    if (!name) {
      setError("Add a business name to start the audit — or load the demo.");
      document.getElementById("business-name")?.focus();
      return;
    }

    runningRef.current = true;
    modeRef.current = "live";
    demoTokenRef.current += 1;
    setDemoLoading(false);
    setSettingsOpen(false);
    setPaletteOpen(false);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    resultRef.current = false;

    setStatus("running");
    setError(null);
    clearHtmlStream();
    setAudit(null);
    setLogs([]);
    activeStepRef.current = null;
    setMeta(null);
    setSteps(pendingSteps());
    setPreviewView("preview");
    setPreviewViewport("desktop");

    try {
      const response = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: name,
          town: town.trim() || "Vermont",
          websiteUrl: websiteUrl.trim() || undefined,
          credentials: {
            provider: config.provider,
            apiKey: config.apiKey,
            model: config.model,
            firecrawlKey: config.firecrawlKey || undefined,
            tavilyKey: config.tavilyKey || undefined,
            jinaKey: config.jinaKey || undefined,
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const payload = (await response
          .json()
          .catch(() => null)) as { error?: string } | null;
        throw new Error(
          payload?.error ?? `The audit endpoint returned ${response.status}.`,
        );
      }
      if (!response.body) {
        throw new Error("This browser cannot read streamed responses.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            handleEvent(JSON.parse(trimmed) as StreamEvent);
          } catch {
            /* incomplete frame; the next read completes it */
          }
        }
      }

      if (buffer.trim()) {
        try {
          handleEvent(JSON.parse(buffer) as StreamEvent);
        } catch {
          /* ignore a trailing partial frame */
        }
      }

      if (!resultRef.current) {
        setStatus((previous) => (previous === "error" ? previous : "error"));
        setError(
          (previous) =>
            previous ??
            "The run ended before the replacement site was produced. Check the trace and try again.",
        );
      }
    } catch (caught) {
      if (controller.signal.aborted) {
        if (abortRef.current !== controller) return;
        setStatus("idle");
        setAudit(null);
        setSteps(pendingSteps());
        pushLog("Run stopped by operator.", "warn");
      } else {
        const message =
          caught instanceof Error ? caught.message : "The audit failed.";
        setError(message);
        setStatus("error");
        pushLog(message, "error");
        notify("Run halted", { description: message, kind: "error" });
      }
    } finally {
      if (abortRef.current === controller) {
        runningRef.current = false;
        if (modeRef.current === "live") modeRef.current = null;
      }
    }
  }, [
    businessName,
    config,
    handleEvent,
    hasKey,
    notify,
    pushLog,
    town,
    websiteUrl,
  ]);

  const loadDemo = useCallback(async () => {
    if (runningRef.current) return;

    runningRef.current = true;
    modeRef.current = "demo";
    demoTokenRef.current += 1;
    const token = demoTokenRef.current;

    abortRef.current?.abort();
    abortRef.current = null;
    setDemoLoading(true);
    setError(null);
    clearHtmlStream();
    setAudit(null);
    setLogs([]);
    activeStepRef.current = null;
    setMeta({ provider: "demo", model: "seeded sample" });
    setStatus("running");
    setSteps(pendingSteps());
    setBusinessName(DEMO_INPUT.businessName);
    setTown(DEMO_INPUT.town);
    setWebsiteUrl(DEMO_INPUT.websiteUrl);
    setSettingsOpen(false);
    setPaletteOpen(false);
    setPreviewView("preview");
    setPreviewViewport("desktop");
    pushLog("Demo mode — seeded Vermont dataset, no API calls.", "ok");

    for (const phase of DEMO_SEQUENCE) {
      if (demoTokenRef.current !== token) return;

      activeStepRef.current = phase.id;
      setSteps((previous) =>
        previous.map((step) =>
          step.id === phase.id
            ? { ...step, status: "active", detail: phase.activeDetail }
            : step,
        ),
      );
      await wait(340);
      if (demoTokenRef.current !== token) return;

      for (const entry of phase.logs) {
        pushLog(entry.text, entry.level);
        await wait(110);
        if (demoTokenRef.current !== token) return;
      }

      setSteps((previous) =>
        previous.map((step) =>
          step.id === phase.id
            ? { ...step, status: "done", detail: phase.doneDetail }
            : step,
        ),
      );
      await wait(130);
    }

    if (demoTokenRef.current !== token) return;

    setAudit(DEMO_AUDIT);
    setStatus("complete");
    setDemoLoading(false);
    pushLog("Demo audit complete — sample Vermont dataset loaded.", "ok");
    notify("Vermont demo loaded", {
      description: "Seeded dataset · no provider keys used.",
      kind: "success",
    });
    runningRef.current = false;
    modeRef.current = null;
  }, [notify, pushLog]);

  const stopRun = useCallback(() => {
    pushLog("Stop requested — halting the agent.", "warn");
    demoTokenRef.current += 1;
    clearHtmlStream();

    if (modeRef.current === "demo") {
      setDemoLoading(false);
      setStatus("idle");
      setSteps(pendingSteps());
      setAudit(null);
      runningRef.current = false;
      modeRef.current = null;
      notify("Demo stopped");
      return;
    }

    abortRef.current?.abort();
  }, [notify, pushLog]);

  const resetWorkspace = useCallback(() => {
    demoTokenRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    runningRef.current = false;
    modeRef.current = null;
    clearHtmlStream();

    setStatus("idle");
    setSteps(pendingSteps());
    setLogs([]);
    setAudit(null);
    setError(null);
    setMeta(null);
    setDemoLoading(false);
    setBusinessName("");
    setTown("Burlington, VT");
    setWebsiteUrl("");
    setPreviewView("preview");
    setPreviewViewport("desktop");
    setPaletteOpen(false);
    notify("Workspace reset", {
      description: "Results cleared. Provider keys were kept.",
    });
  }, [notify]);

  const forgetKeys = useCallback(() => {
    clearByok();
    setConfig(defaultByok());
  }, []);

  const copyAuditJson = useCallback(async () => {
    if (!audit) return;
    const payload = {
      ...audit,
      websiteHtml: audit.websiteHtml
        ? "[generated — use Download index.html]"
        : "",
    };
    const ok = await copyText(JSON.stringify(payload, null, 2));
    notify(ok ? "Audit JSON copied" : "Could not copy JSON", {
      kind: ok ? "success" : "error",
    });
  }, [audit, notify]);

  const downloadHtml = useCallback(() => {
    if (!audit?.websiteHtml) return;
    downloadText("index.html", audit.websiteHtml, "text/html;charset=utf-8");
    notify("index.html downloaded", { kind: "success" });
  }, [audit, notify]);

  const openSettings = useCallback(() => {
    setPaletteOpen(false);
    setSettingsOpen(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((current) => !current);
        setSettingsOpen(false);
        return;
      }
      if (paletteOpen || settingsOpen) return;
      if (mod && event.key === "Enter") {
        event.preventDefault();
        void runAudit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paletteOpen, runAudit, settingsOpen]);

  const trackerProvider = meta
    ? meta.provider === "demo"
      ? "Seeded demo · no live calls"
      : `${getProvider(meta.provider).name} · ${meta.model}`
    : hasKey
      ? `${provider.name} · ${activeModel}`
      : null;

  const menuActions: MenuAction[] = [
    {
      label: "Intelligence settings",
      icon: KeyRound,
      onSelect: openSettings,
    },
    {
      label: "Command palette",
      icon: Command,
      hint: "⌘K",
      onSelect: () => setPaletteOpen(true),
    },
    "separator",
    {
      label: "Copy audit JSON",
      icon: Braces,
      disabled: !audit,
      onSelect: () => void copyAuditJson(),
    },
    {
      label: "Download index.html",
      icon: Download,
      disabled: !html,
      onSelect: downloadHtml,
    },
    "separator",
    {
      label: "Reset workspace",
      icon: RotateCcw,
      danger: true,
      onSelect: resetWorkspace,
    },
  ];

  const commands: CommandItem[] = [
    {
      id: "run",
      label: "Run autonomous audit",
      description: hasKey
        ? `${provider.name} · ${activeModel}`
        : "Add a provider key in settings first",
      icon: Play,
      shortcut: "⌘↵",
      keywords: "start begin research",
      disabled: running,
      onRun: () => void runAudit(),
    },
    {
      id: "demo",
      label: "Load Vermont demo",
      description: "Seeded audit and a finished replacement site",
      icon: FlaskConical,
      keywords: "sample example maple ridge",
      disabled: running,
      onRun: () => void loadDemo(),
    },
    {
      id: "settings",
      label: "Intelligence settings",
      description: "Provider, model, API key, research access",
      icon: KeyRound,
      keywords: "byok key anthropic openai groq openrouter google",
      onRun: openSettings,
    },
    {
      id: "preview",
      label: "Show live preview",
      description: "Switch the build panel to preview",
      icon: Monitor,
      disabled: !html,
      onRun: () => {
        setPreviewView("preview");
        document
          .getElementById("workspace")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      },
    },
    {
      id: "source",
      label: "Show generated source",
      description: "Read the single-file HTML",
      icon: Code2,
      disabled: !html,
      onRun: () => {
        setPreviewView("source");
        document
          .getElementById("workspace")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      },
    },
    {
      id: "mobile",
      label: "Preview at mobile width",
      description: "Set the sandbox to 390px",
      icon: Smartphone,
      disabled: !html,
      onRun: () => {
        setPreviewViewport("mobile");
        setPreviewView("preview");
      },
    },
    {
      id: "copy-html",
      label: "Copy HTML",
      description: "Copy the generated single-file site",
      icon: Copy,
      disabled: !html,
      onRun: async () => {
        const ok = await copyText(html);
        notify(ok ? "HTML copied" : "Could not copy the HTML", {
          kind: ok ? "success" : "error",
        });
      },
    },
    {
      id: "download-html",
      label: "Download index.html",
      description: "Save the generated site",
      icon: Download,
      disabled: !html,
      onRun: downloadHtml,
    },
    {
      id: "copy-json",
      label: "Copy audit JSON",
      description: "Scores, brief, competitors, and sources",
      icon: Braces,
      disabled: !audit,
      onRun: () => void copyAuditJson(),
    },
    {
      id: "reset",
      label: "Reset workspace",
      description: "Clear results but keep provider keys",
      icon: RotateCcw,
      onRun: resetWorkspace,
    },
  ];

  return (
    <div id="top" className="relative min-h-screen">
      <Ambient />

      <a
        href="#workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[260] focus:rounded-[6px] focus:bg-bone focus:px-3 focus:py-1.5 focus:text-[12px] focus:font-medium focus:text-[#0B0B0C]"
      >
        Skip to workspace
      </a>

      <AppHeader
        providerName={provider.name}
        modelName={activeModel}
        providerMarker={provider.marker}
        hasKey={hasKey}
        onOpenSettings={openSettings}
        onOpenPalette={() => {
          setSettingsOpen(false);
          setPaletteOpen(true);
        }}
        menuActions={menuActions}
      />

      <main className="mx-auto w-full max-w-[1320px] px-5 pb-8 pt-10 sm:px-8 sm:pt-14">
        <section className="relative isolate overflow-hidden py-10 sm:py-14">
          <PixelGrid className="opacity-80" />

          <div className="relative z-10 mx-auto flex max-w-[860px] flex-col items-center text-center">
            <span className="inline-flex items-center gap-2 text-[11px] font-medium text-[#A1A1AA]">
              <span className="h-1.5 w-1.5 rounded-full bg-ember" />
              Presidential SI Challenge
              <span className="text-[#3F3F46]">/</span>
              Vermont
            </span>

            <h1 className="mt-5 text-[clamp(2.6rem,4.6vw,4rem)] font-semibold leading-[0.96] tracking-[-0.055em] text-[#FAFAFA]">
              <span className="sm:hidden">
                A better website
                <br />
                for every <span className="text-ember">Vermont</span>
                <br />
                main street.
              </span>
              <span className="hidden sm:inline">
                A better website for
                <br />
                every <span className="text-ember">Vermont</span>
                <br />
                main street.
              </span>
            </h1>

            <p className="mt-5 max-w-[52ch] text-[14px] leading-relaxed text-[#A1A1AA]">
              Northstar reads the public web, benchmarks three nearby businesses,
              and writes the replacement. One run, on your own model key.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11.5px] text-[#71717A]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#4ADE80]/80" aria-hidden />
                Public data only
              </span>
              <span className="inline-flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5" aria-hidden />
                Bring your own key
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5" aria-hidden />
                Live web research
              </span>
            </div>
          </div>

          <aside className="relative z-10 mx-auto mt-9 hidden w-full max-w-[720px] lg:block">
            <div className="panel px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#71717A]">
                  Run manifest
                </span>
                <span className="font-mono text-[10px] tabular-nums text-[#52525B]">
                  5 steps · ~90s
                </span>
              </div>
              <ol className="mt-2.5 grid grid-cols-5 gap-px overflow-hidden rounded-[6px] bg-white/[0.06]">
                {RUN_MANIFEST.map((label, index) => (
                  <li key={label} className="bg-[#111113] px-2.5 py-2">
                    <span className="font-mono text-[9.5px] tabular-nums text-[#3F3F46]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <p className="mt-1 text-[10.5px] leading-tight text-[#A1A1AA]">
                      {label}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </section>

        <div className="mt-10 sm:mt-12">
          <SectionHead
            index="01"
            title="New audit"
            meta="Bring your own model key"
            className="mb-3"
          />
          <CommandBar
            businessName={businessName}
            town={town}
            websiteUrl={websiteUrl}
            onBusinessName={setBusinessName}
            onTown={setTown}
            onWebsiteUrl={setWebsiteUrl}
            onSubmit={runAudit}
            onDemo={loadDemo}
            onStop={stopRun}
            onOpenSettings={openSettings}
            running={running}
            demoLoading={demoLoading}
            hasKey={hasKey}
            providerName={provider.name}
            modelName={activeModel}
            providerMarker={provider.marker}
            error={error}
            onDismissError={() => setError(null)}
          />
        </div>

        <div className="mt-3">
          <AgentTracker
            steps={steps}
            definitions={STEP_DEFS}
            running={running}
            complete={status === "complete"}
            halted={status === "error"}
            logs={logs}
            providerLabel={trackerProvider}
          />
        </div>

        <div className="mt-3">
          <Scorecards audit={audit} />
        </div>

        <div className="mt-9">
          <SectionHead
            index="02"
            title="Workspace"
            meta={
              audit
                ? `${audit.business.name} · ${audit.mode === "demo" ? "demo dataset" : "live run"}`
                : "Brief + replacement build"
            }
            className="mb-3"
          />
          <div
            id="workspace"
            className={cn(
              "grid items-stretch gap-3 xl:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)]",
            )}
          >
            <AuditPanel
              audit={audit}
              running={running}
              halted={halted}
              onStartNew={() => {
                void loadDemo();
              }}
            />
            <PreviewPanel
              audit={audit}
              running={running}
              view={previewView}
              onViewChange={setPreviewView}
              viewport={previewViewport}
              onViewportChange={setPreviewViewport}
              onLoadDemo={loadDemo}
            />
          </div>
        </div>

        <footer className="mt-12 flex flex-col gap-2.5 border-t border-white/[0.07] pt-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-[13px] font-semibold tracking-[-0.03em] text-[#FAFAFA]">
              Northstar
            </span>
            <span className="h-3 w-px bg-white/[0.09]" aria-hidden />
            <span className="text-[11px] text-[#71717A]">
              Presidential SI Challenge
            </span>
          </div>
          <p className="max-w-md text-[11px] leading-relaxed text-[#52525B] sm:text-right">
            Public business information only. Vermont demo data is illustrative.
          </p>
        </footer>
      </main>

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        config={config}
        onChange={setConfig}
        onForget={forgetKeys}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        commands={commands}
      />
    </div>
  );
}

export function Dashboard() {
  return (
    <ToastProvider>
      <DashboardInner />
    </ToastProvider>
  );
}
