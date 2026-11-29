"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  AlertTriangle,
  Copy,
  Download,
  ExternalLink,
  Lock,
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
  const [width, setWidth] = useState<number | null>(null);
  const [frameKey, setFrameKey] = useState(0);
  const [availableWidth, setAvailableWidth] = useState(720);
  const frameRef = useRef<HTMLDivElement>(null);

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

  useLayoutEffect(() => {
    const node = frameRef.current;
    if (!node) return;
    const measure = () => setAvailableWidth(Math.max(300, node.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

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

  const maxWidth = Math.max(320, availableWidth);
  const shownWidth = Math.min(
    width ?? (viewport === "mobile" ? 390 : maxWidth),
    maxWidth,
  );
  const sliderPercent =
    maxWidth > 320
      ? Math.round(((shownWidth - 320) / (maxWidth - 320)) * 100)
      : 100;

  const stats = useMemo(() => {
    if (!html) return { lines: [] as string[], kb: 0 };
    const lines = html.split("\n");
    return {
      lines,
      kb: Math.max(1, Math.round(new Blob([html]).size / 1024)),
    };
  }, [html]);

  const hasMap = /google\.com\/maps\?q=/.test(html);
  const photoCount = (audit?.images?.length ?? 0) + (audit?.photos?.length ?? 0);
  const generating = Boolean(audit && !html && running);
  const slug = audit ? slugify(audit.business.name) || "northstar-site" : "northstar-site";

  function selectViewport(next: Viewport) {
    setViewport(next);
    setWidth(next === "mobile" ? Math.min(390, maxWidth) : maxWidth);
  }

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
      <div className="flex h-full flex-col bg-[#08080A]">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-3 py-2 font-mono text-[10px] text-[#71717A]">
          <span className="truncate text-[#D4D4D8]">
            {current?.filename ?? "index.html"}
          </span>
          <span>
            {stats.lines.length} lines · {stats.kb} KB
          </span>
        </div>
        <div className="thin-scroll flex-1 overflow-auto">
          <div className="flex min-w-full">
            <div
              aria-hidden
              className="select-none border-r border-white/[0.06] bg-[#070708] px-3 py-3 text-right font-mono text-[10.5px] leading-[1.7] text-[#3F3F46]"
            >
              {stats.lines.map((_, index) => (
                <div key={index}>{index + 1}</div>
              ))}
            </div>
            <pre className="code-surface min-w-0 flex-1 px-4 py-3 font-mono text-[10.5px] leading-[1.7] text-[#D4D4D8]">
              <code>{html}</code>
            </pre>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="panel flex h-[580px] min-h-0 flex-col overflow-hidden sm:h-[660px] xl:h-[740px]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="text-[13px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
            Replacement site
          </span>
          {audit ? (
            <>
              <span className="h-3 w-px bg-white/[0.09]" aria-hidden />
              <span className="max-w-[200px] truncate text-[10.5px] text-[#71717A]">
                {audit.business.name}
              </span>
            </>
          ) : null}
          {multiline ? (
            <span className="rounded-full border border-white/[0.09] bg-white/[0.03] px-1.5 py-0.5 text-[9px] text-[#71717A]">
              {available.length} pages
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-1.5">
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
                    Preview
                  </>
                ),
              },
              {
                id: "source",
                label: (
                  <>
                    <span className="font-mono text-[10px]">{`</>`}</span>
                    Source
                  </>
                ),
              },
            ]}
          />
          <IconButton
            label="Copy this page's HTML"
            onClick={() => void copyPage()}
            disabled={!html}
            className="h-7 w-7"
          >
            <Copy className="h-3 w-3" aria-hidden />
          </IconButton>
          <IconButton
            label={multiline ? "Download the full site" : "Download index.html"}
            onClick={downloadAll}
            disabled={!html}
            className="h-7 w-7"
          >
            <Download className="h-3 w-3" aria-hidden />
          </IconButton>
        </div>
      </div>

      {multiline ? (
        <div className="thin-scroll flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-white/[0.07] px-3 py-2">
          {available.map((page) => {
            const active = page.filename === selected;
            return (
              <button
                key={page.filename}
                type="button"
                onClick={() => setSelected(page.filename)}
                aria-pressed={active}
                className={`shrink-0 rounded-[5px] border px-2.5 py-1 text-[10.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40 ${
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
      ) : null}

      {view === "preview" ? (
        <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.07] px-4 py-2">
          <Segmented
            size="sm"
            ariaLabel="Preview viewport"
            value={viewport}
            onChange={(value) => selectViewport(value as Viewport)}
            items={[
              {
                id: "desktop",
                label: (
                  <>
                    <Monitor className="h-3 w-3" aria-hidden />
                    Desktop
                  </>
                ),
              },
              {
                id: "mobile",
                label: (
                  <>
                    <Smartphone className="h-3 w-3" aria-hidden />
                    Mobile
                  </>
                ),
              },
            ]}
          />
          <div className="flex min-w-[110px] flex-1 items-center gap-3">
            <input
              type="range"
              min={320}
              max={maxWidth}
              step={2}
              value={shownWidth}
              onChange={(event) => {
                const next = Number(event.target.value);
                setWidth(next);
                setViewport(next < 560 ? "mobile" : "desktop");
              }}
              aria-label="Preview width"
              className="range"
              style={{ "--progress": `${sliderPercent}%` } as CSSProperties}
            />
            <span className="w-11 shrink-0 text-right font-mono text-[9px] tabular-nums text-[#52525B]">
              {shownWidth}px
            </span>
          </div>
          <span className="hidden text-[10px] text-[#3F3F46] sm:block">
            Sandboxed iframe
          </span>
        </div>
      ) : null}

      {audit?.warnings?.length ? (
        <div className="flex items-center gap-2 border-b border-[#FCD34D]/20 bg-[#FCD34D]/[0.035] px-4 py-2">
          <AlertTriangle className="h-3 w-3 shrink-0 text-[#FCD34D]" aria-hidden />
          <p
            className="min-w-0 flex-1 truncate text-[11px] text-[#D6C9A8]"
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

      <div className="flex min-h-0 flex-1 bg-[#0B0B0D] p-3 sm:p-4">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[9px] border border-white/[0.1] border-t-white/[0.14] bg-[#0D0D0F] shadow-[0_24px_60px_-40px_rgba(0,0,0,0.9)]">
          <div className="flex shrink-0 items-center gap-2.5 border-b border-white/[0.08] bg-[#111113] px-3 py-2">
            <div className="flex shrink-0 gap-1.5" aria-hidden>
              <span className="h-[7px] w-[7px] rounded-full bg-[#3F3F46]" />
              <span className="h-[7px] w-[7px] rounded-full bg-[#3F3F46]" />
              <span className="h-[7px] w-[7px] rounded-full bg-[#3F3F46]" />
            </div>
            <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-[5px] border border-white/[0.08] bg-[#070708] px-2.5 py-1.5">
              <Lock className="h-2.5 w-2.5 shrink-0 text-[#52525B]" aria-hidden />
              <span className="truncate font-mono text-[10px] tracking-[-0.01em] text-[#A1A1AA]">
                {current?.filename ?? "index.html"}
              </span>
            </div>
            <div className="flex shrink-0 items-center">
              <IconButton
                label="Reload preview"
                onClick={reload}
                disabled={!html}
                className="h-7 w-7"
              >
                <RotateCw className="h-3 w-3" aria-hidden />
              </IconButton>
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
            </div>
          </div>

          <div ref={frameRef} className="relative min-h-0 flex-1">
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
              <div className="flex h-full justify-center overflow-hidden bg-[#08080A] py-3">
                <div
                  className="flex h-full flex-col overflow-hidden rounded-[10px] border border-white/[0.14] bg-[#0D0D0F] shadow-[0_18px_50px_-25px_rgba(0,0,0,1)] transition-[width] duration-300 ease-out"
                  style={{ width: shownWidth, maxWidth: "100%" }}
                >
                  <div className="flex h-5 shrink-0 items-center justify-center bg-[#0B0B0D]">
                    <span className="h-[3px] w-9 rounded-full bg-white/[0.14]" />
                  </div>
                  <iframe
                    key={`${selected}-${frameKey}-${viewport}`}
                    title={`${audit?.business.name ?? "Generated"} website preview`}
                    srcDoc={html}
                    sandbox="allow-scripts"
                    referrerPolicy="no-referrer"
                    className="min-h-0 w-full flex-1 border-0 bg-white"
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
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] px-4 py-2.5">
        <div className="flex items-center gap-2 text-[10px] text-[#52525B]">
          <span>{multiline ? `${available.length} pages` : "Single page"}</span>
          <span className="h-2.5 w-px bg-white/[0.08]" aria-hidden />
          <span>Sandboxed iframe</span>
          {html ? (
            <>
              <span className="h-2.5 w-px bg-white/[0.08]" aria-hidden />
              <span>{stats.kb} KB</span>
            </>
          ) : null}
          {photoCount ? (
            <>
              <span className="h-2.5 w-px bg-white/[0.08]" aria-hidden />
              <span>
                {photoCount} photo{photoCount === 1 ? "" : "s"}
              </span>
            </>
          ) : null}
        </div>
        <div className="flex items-center gap-1.5">
          {hasMap ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={openMapTab}
              title="Google Maps renders in a normal tab; the sandboxed preview blocks the map frame"
            >
              <MapPin className="h-3 w-3" aria-hidden />
              Map
            </Button>
          ) : null}
          {multiline ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={downloadOne}
              disabled={!html}
            >
              <Download className="h-3 w-3" aria-hidden />
              This page
            </Button>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void copyPage()}
            disabled={!html}
          >
            <Copy className="h-3 w-3" aria-hidden />
            Copy
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={downloadAll}
            disabled={!html}
          >
            <Download className="h-3 w-3" aria-hidden />
            {multiline ? "Download site (.zip)" : "Download index.html"}
          </Button>
        </div>
      </div>
    </section>
  );
}
