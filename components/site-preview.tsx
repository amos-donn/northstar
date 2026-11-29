"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  MapPin,
  Monitor,
  PanelsTopLeft,
  RotateCw,
  Smartphone,
} from "lucide-react";
import type { AuditResult, SitePage } from "@/lib/types";
import {
  copyText,
  downloadSiteZip,
  downloadText,
  openHtmlInNewTab,
} from "@/lib/browser";
import { slugify } from "@/lib/ui-utils";
import { Button, EmptyState, IconButton, Segmented } from "./ui";
import { useToast } from "./toast";

type View = "preview" | "source";
type Viewport = "desktop" | "mobile";

export function SitePreview({
  audit,
  running,
  onStartNew,
}: {
  audit: AuditResult | null;
  running: boolean;
  onStartNew: () => void;
}) {
  const notify = useToast();
  const [view, setView] = useState<View>("preview");
  const [viewport, setViewport] = useState<Viewport>("desktop");
  const [selected, setSelected] = useState("index.html");
  const [frameKey, setFrameKey] = useState(0);

  const available = useMemo<SitePage[]>(() => {
    if (audit?.pages?.length) return audit.pages;
    if (audit?.websiteHtml) {
      return [{ filename: "index.html", label: "Home", html: audit.websiteHtml }];
    }
    return [];
  }, [audit?.pages, audit?.websiteHtml]);

  useEffect(() => {
    if (!available.length) return;
    if (!available.some((page) => page.filename === selected)) {
      setSelected(available[0].filename);
    }
  }, [available, selected]);

  const current =
    available.find((page) => page.filename === selected) ?? available[0] ?? null;
  const html = current?.html ?? "";
  const multiline = available.length > 1;

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: unknown; page?: unknown } | null;
      if (
        data?.type === "northstar:navigate" &&
        typeof data.page === "string" &&
        available.some((page) => page.filename === data.page)
      ) {
        setSelected(data.page);
        setView("preview");
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [available]);

  const stats = useMemo(() => {
    if (!html) return { lines: [] as string[], kb: 0 };
    const lines = html.split("\n");
    return {
      lines,
      kb: Math.max(1, Math.round(new Blob([html]).size / 1024)),
    };
  }, [html]);

  const hasMap = /google\.com\/maps\?q=/.test(html);
  const generating = Boolean(audit && !html && running);
  const slug = audit ? slugify(audit.business.name) || "northstar-site" : "northstar-site";

  async function copyPage() {
    if (!html) return;
    const ok = await copyText(html);
    notify(ok ? `${current?.filename ?? "Page"} copied` : "Could not copy the page", {
      kind: ok ? "success" : "error",
    });
  }

  function downloadAll() {
    if (!html) return;
    if (multiline) {
      downloadSiteZip(slug, available);
      notify("Site downloaded", {
        description: `${available.length} pages in one ZIP, images included.`,
        kind: "success",
      });
      return;
    }
    downloadText("index.html", html, "text/html;charset=utf-8");
    notify("index.html downloaded", { kind: "success" });
  }

  function downloadOne() {
    if (!html || !current) return;
    downloadText(current.filename, html, "text/html;charset=utf-8");
    notify(`${current.filename} downloaded`, { kind: "success" });
  }

  function openPreview() {
    if (!html) return;
    if (multiline) {
      notify("Open one page at a time", {
        description:
          "Download the ZIP to open the linked pages together. The preview tabs switch pages inside Northstar.",
      });
      return;
    }
    openHtmlInNewTab(html);
    notify("Opened preview in a new tab", {
      description: "Allow popups if the tab did not appear.",
    });
  }

  function openMapTab() {
    if (!html) return;
    const hash = /id=["']visit["']/.test(html) ? "#visit" : "";
    openHtmlInNewTab(html, hash);
    notify("Opened the build in a new tab", {
      description:
        "Google Maps renders in the new tab; the sandboxed preview blocks the map frame.",
    });
  }

  function reload() {
    setFrameKey((current) => current + 1);
    notify("Preview reloaded");
  }

  function renderSource() {
    if (!html) {
      return (
        <div className="flex h-full items-center bg-[#0B0B0D]">
          <EmptyState
            index="No source"
            title={audit ? "No page came back." : "Nothing compiled yet."}
            action={
              <Button variant="secondary" size="sm" onClick={onStartNew}>
                Start a new audit
              </Button>
            }
          >
            {audit
              ? "The brief is ready but the model did not return HTML. Retry the site build from the run bar."
              : "The generated HTML appears here while the site is written."}
          </EmptyState>
        </div>
      );
    }

    return (
      <div className="thin-scroll h-full overflow-auto bg-[#08080A]">
        <div className="flex min-h-full min-w-full">
          <div
            aria-hidden
            className="select-none border-r border-white/[0.06] bg-[#070708] px-3 py-3 text-right font-mono text-[10.5px] leading-[1.7] text-[#3F3F46]"
          >
            {stats.lines.map((_, index) => (
              <div key={index}>{index + 1}</div>
            ))}
          </div>
          <pre
            aria-label="Generated HTML source"
            className="code-surface min-w-0 flex-1 px-4 py-3 font-mono text-[10.5px] leading-[1.7] text-[#D4D4D8]"
          >
            <code>{html}</code>
          </pre>
        </div>
      </div>
    );
  }

  return (
    <section className="panel flex h-[76vh] min-h-[560px] max-h-[980px] flex-col overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 border-b border-white/[0.08] px-2.5 py-2 sm:px-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 text-[12px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
            Replacement site
          </span>
          {audit ? (
            <>
              <span className="h-3 w-px bg-white/[0.09]" aria-hidden />
              <span className="max-w-[150px] truncate text-[10px] text-[#71717A]">
                {audit.business.name}
              </span>
            </>
          ) : null}
        </div>

        {multiline ? (
          <div className="thin-scroll hidden min-w-0 items-center gap-1 overflow-x-auto sm:flex sm:flex-1">
            {available.map((page) => {
              const active = page.filename === selected;
              return (
                <button
                  key={page.filename}
                  type="button"
                  onClick={() => setSelected(page.filename)}
                  aria-pressed={active}
                  className={`shrink-0 rounded-[5px] border px-2 py-1 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40 ${
                    active
                      ? "border-white/[0.16] bg-white/[0.08] text-[#FAFAFA]"
                      : "border-transparent text-[#71717A] hover:bg-white/[0.04] hover:text-[#D4D4D8]"
                  }`}
                >
                  {page.label}
                </button>
              );
            })}
          </div>
        ) : (
          <span className="hidden flex-1 sm:block" />
        )}

        <div className="ml-auto flex flex-wrap items-center justify-end gap-0.5 sm:gap-1">
          <span className="hidden max-w-[220px] truncate font-mono text-[9px] tabular-nums text-[#52525B] xl:inline">
            {current?.filename ?? "index.html"} ·{" "}
            {view === "source" ? `${stats.lines.length} lines · ` : ""}
            {stats.kb} KB
          </span>

          {multiline ? (
            <label className="relative sm:hidden">
              <span className="sr-only">Page</span>
              <select
                value={selected}
                onChange={(event) => setSelected(event.target.value)}
                className="h-7 max-w-[58px] appearance-none rounded-[6px] border border-white/[0.09] bg-[#0C0C0E] pl-1.5 pr-5 text-[10px] font-medium text-[#D4D4D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40"
              >
                {available.map((page) => (
                  <option key={page.filename} value={page.filename}>
                    {page.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-1 top-1/2 h-3 w-3 -translate-y-1/2 text-[#71717A]"
                aria-hidden
              />
            </label>
          ) : null}

          <Segmented
            size="sm"
            ariaLabel="Preview or source"
            value={view}
            onChange={(value) => setView(value as View)}
            items={[
              {
                id: "preview",
                label: (
                  <>
                    <PanelsTopLeft className="h-3 w-3" aria-hidden />
                    <span className="sr-only sm:not-sr-only">Preview</span>
                  </>
                ),
              },
              {
                id: "source",
                label: (
                  <>
                    <span className="font-mono text-[10px]">{`</>`}</span>
                    <span className="sr-only sm:not-sr-only">Source</span>
                  </>
                ),
              },
            ]}
          />

          {view === "preview" ? (
            <Segmented
              size="sm"
              ariaLabel="Preview viewport"
              value={viewport}
              onChange={(value) => setViewport(value as Viewport)}
              items={[
                {
                  id: "desktop",
                  label: (
                    <>
                      <Monitor className="h-3 w-3" aria-hidden />
                      <span className="sr-only sm:not-sr-only">Desktop</span>
                    </>
                  ),
                },
                {
                  id: "mobile",
                  label: (
                    <>
                      <Smartphone className="h-3 w-3" aria-hidden />
                      <span className="sr-only sm:not-sr-only">Mobile</span>
                    </>
                  ),
                },
              ]}
            />
          ) : null}

          <span
            className="mx-0.5 hidden h-3.5 w-px bg-white/[0.08] sm:block"
            aria-hidden
          />

          <IconButton
            label="Reload preview"
            onClick={reload}
            disabled={!html}
            className="h-7 w-7"
          >
            <RotateCw className="h-3 w-3" aria-hidden />
          </IconButton>
          <span className={hasMap ? "hidden sm:inline-flex" : "inline-flex"}>
            <IconButton
              label={
                multiline
                  ? "Download the site to open linked pages"
                  : "Open in a new tab"
              }
              onClick={openPreview}
              disabled={!html}
              className="h-7 w-7"
            >
              <ExternalLink className="h-3 w-3" aria-hidden />
            </IconButton>
          </span>
          {hasMap ? (
            <IconButton
              label="Open the build with the map in a new tab"
              onClick={openMapTab}
              disabled={!html}
              className="h-7 w-7"
            >
              <MapPin className="h-3 w-3" aria-hidden />
            </IconButton>
          ) : null}
          <span className="hidden sm:inline-flex">
            <IconButton
              label="Copy this page's HTML"
              onClick={() => void copyPage()}
              disabled={!html}
              className="h-7 w-7"
            >
              <Copy className="h-3 w-3" aria-hidden />
            </IconButton>
          </span>
          {multiline ? (
            <span className="hidden sm:inline-flex">
              <IconButton
                label={`Download ${current?.filename ?? "this page"}`}
                onClick={downloadOne}
                disabled={!html}
                className="h-7 w-7"
              >
                <FileDown className="h-3 w-3" aria-hidden />
              </IconButton>
            </span>
          ) : null}
          <Button
            variant="primary"
            size="sm"
            onClick={downloadAll}
            disabled={!html}
            aria-label={
              multiline ? "Download the full site as a ZIP" : "Download index.html"
            }
            className="h-7 gap-1 px-2"
          >
            <Download className="h-3 w-3" aria-hidden />
            <span className="hidden md:inline">
              {multiline ? "ZIP" : "Download"}
            </span>
          </Button>
        </div>
      </div>

      {audit?.warnings?.length ? (
        <div className="flex items-center gap-2 border-b border-[#FCD34D]/20 bg-[#FCD34D]/[0.035] px-3 py-1.5">
          <AlertTriangle
            className="h-3 w-3 shrink-0 text-[#FCD34D]"
            aria-hidden
          />
          <p
            className="min-w-0 flex-1 truncate text-[10.5px] text-[#D6C9A8]"
            title={audit.warnings[0]}
          >
            {audit.warnings[0]}
          </p>
          {audit.warnings.length > 1 ? (
            <span className="text-[10px] text-[#A1A1AA]">
              +{audit.warnings.length - 1} more
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="relative min-h-0 flex-1 bg-[#0B0B0D]">
        {view === "source" ? (
          renderSource()
        ) : !html ? (
          generating ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 bg-[#0D0D0F] px-6">
              <div className="h-[2px] w-40 overflow-hidden rounded-full bg-white/[0.08]">
                <div className="h-[2px] w-1/2 animate-shimmer bg-ember" />
              </div>
              <div className="text-center">
                <p className="text-[12px] font-medium text-[#FAFAFA]">
                  Writing the homepage
                </p>
                <p className="mt-2 font-mono text-[10px] text-[#71717A]">
                  {audit?.provider}
                  {audit?.model ? ` · ${audit.model}` : ""}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex h-full items-center bg-[#0B0B0D]">
              <EmptyState
                index={audit ? "No HTML" : "No build"}
                title={audit ? "No site came back." : "The frame is empty."}
                action={
                  <Button variant="secondary" size="sm" onClick={onStartNew}>
                    Start a new audit
                  </Button>
                }
              >
                {audit
                  ? "The brief is ready but the site did not render. Retry the site build from the run bar."
                  : "The generated homepage and its service pages appear here as the run finishes."}
              </EmptyState>
            </div>
          )
        ) : viewport === "mobile" ? (
          <div className="flex h-full justify-center overflow-hidden bg-[#0B0B0D] p-3">
            <div
              className="h-full overflow-hidden rounded-[10px] border border-white/[0.14] bg-white shadow-[0_18px_50px_-25px_rgba(0,0,0,1)]"
              style={{ width: 390, maxWidth: "100%" }}
            >
              <iframe
                key={`${selected}-${frameKey}-${viewport}`}
                title={`${audit?.business.name ?? "Generated"} website preview`}
                srcDoc={html}
                sandbox="allow-scripts"
                referrerPolicy="no-referrer"
                className="h-full w-full border-0 bg-white"
              />
            </div>
          </div>
        ) : (
          <iframe
            key={`${selected}-${frameKey}-${viewport}`}
            title={`${audit?.business.name ?? "Generated"} website preview`}
            srcDoc={html}
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full border-0 bg-white"
          />
        )}
      </div>
    </section>
  );
}
