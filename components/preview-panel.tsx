"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Copy,
  Download,
  ExternalLink,
  Lock,
  MapPin,
  Maximize2,
  Minimize2,
  Monitor,
  PanelsTopLeft,
  RotateCw,
  Smartphone,
  X,
} from "lucide-react";
import type { AuditResult } from "@/lib/types";
import {
  copyText,
  downloadText,
  openHtmlInNewTab,
} from "@/lib/browser";
import { slugify } from "@/lib/ui-utils";
import {
  Button,
  EmptyState,
  IconButton,
  Menu,
  Segmented,
  type MenuAction,
} from "./ui";
import { useToast } from "./toast";

type View = "preview" | "source";
type Viewport = "desktop" | "mobile";

export function PreviewPanel({
  audit,
  running,
  view,
  onViewChange,
  viewport,
  onViewportChange,
  onLoadDemo,
}: {
  audit: AuditResult | null;
  running: boolean;
  view: View;
  onViewChange: (view: View) => void;
  viewport: Viewport;
  onViewportChange: (viewport: Viewport) => void;
  onLoadDemo: () => void;
}) {
  const notify = useToast();
  const [width, setWidth] = useState<number | null>(null);
  const [frameKey, setFrameKey] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const sourceRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [available, setAvailable] = useState(720);

  useLayoutEffect(() => {
    const node = frameRef.current;
    if (!node) return;
    const measure = () => setAvailable(Math.max(300, node.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [expanded]);

  const html = audit?.websiteHtml ?? "";
  const hasMap = /google\.com\/maps\?q=/.test(html);
  const generating = Boolean(audit && !html && running);
  const slug = audit ? slugify(audit.business.name) || "preview" : "preview";
  const maxWidth = Math.max(320, available);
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

  useEffect(() => {
    if (view !== "source" || !running) return;
    const node = sourceRef.current;
    if (!node) return;
    const distance = node.scrollHeight - node.scrollTop - node.clientHeight;
    if (distance < 220) node.scrollTop = node.scrollHeight;
  }, [html, running, view]);

  function selectViewport(next: Viewport) {
    onViewportChange(next);
    setWidth(next === "mobile" ? Math.min(390, maxWidth) : maxWidth);
  }

  async function copyHtml() {
    if (!html) return;
    const ok = await copyText(html);
    notify(ok ? "HTML copied" : "Could not copy the HTML", {
      kind: ok ? "success" : "error",
    });
  }

  function downloadHtml() {
    if (!html) return;
    downloadText("index.html", html, "text/html;charset=utf-8");
    notify("index.html downloaded", {
      description: "Single-file site with the photo URLs it references.",
      kind: "success",
    });
  }

  function openPreview() {
    if (!html) return;
    openHtmlInNewTab(html);
    notify("Opened preview in a new tab", {
      description: "Allow popups if the tab did not appear.",
    });
  }

  function openMapTab() {
    if (!html) return;
    const hash = /id=["']visit["']/.test(html) ? "#visit" : "";
    openHtmlInNewTab(html, { hash });
    notify("Opened the build in a new tab", {
      description:
        "Google Maps renders in the new tab; the sandboxed preview blocks the map frame.",
    });
  }

  function reloadPreview() {
    if (!html) return;
    setFrameKey((current) => current + 1);
    notify("Preview reloaded");
  }

  const actions: MenuAction[] = [
    {
      label: "Open map in new tab",
      icon: MapPin,
      disabled: !hasMap,
      onSelect: openMapTab,
    },
    {
      label: "Expand to full screen",
      icon: Maximize2,
      disabled: !html,
      onSelect: () => setExpanded(true),
    },
    "separator",
    {
      label: "Copy HTML",
      icon: Copy,
      disabled: !html,
      onSelect: copyHtml,
    },
    {
      label: "Download index.html",
      icon: Download,
      disabled: !html,
      onSelect: downloadHtml,
    },
    {
      label: "Open in new tab",
      icon: ExternalLink,
      disabled: !html,
      onSelect: openPreview,
    },
    "separator",
    {
      label: "Reload preview",
      icon: RotateCw,
      disabled: !html,
      onSelect: reloadPreview,
    },
    {
      label: "Reset to desktop",
      icon: Monitor,
      disabled: viewport === "desktop" && view === "preview",
      onSelect: () => {
        selectViewport("desktop");
        onViewChange("preview");
      },
    },
    "separator",
    {
      label: "Load Vermont demo",
      icon: PanelsTopLeft,
      disabled: running,
      onSelect: onLoadDemo,
    },
  ];

  const warnings = audit?.warnings?.filter(Boolean) ?? [];
  const photoCount = audit?.images?.length ?? 0;

  function renderCanvas(inModal: boolean) {
    if (view === "source") {
      return (
        <div className="flex h-full flex-col bg-[#08080A]">
          {html ? (
            <div ref={sourceRef} className="thin-scroll flex-1 overflow-auto">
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
          ) : generating ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <div className="h-[2px] w-40 overflow-hidden rounded-full bg-white/[0.08]">
                <div className="h-[2px] w-1/2 animate-shimmer bg-ember" />
              </div>
              <p className="text-[12px] font-medium text-[#FAFAFA]">
                Waiting for the first tags
              </p>
              <p className="max-w-[300px] font-mono text-[10px] leading-relaxed text-[#71717A]">
                The page is written from &lt;!doctype html&gt; down, live. Keep this
                tab open to watch it build.
              </p>
            </div>
          ) : (
            <div className="flex h-full items-center bg-[#0B0B0D]">
              <EmptyState
                index="No source"
                title="Nothing compiled yet."
                action={
                  <Button variant="secondary" size="sm" onClick={onLoadDemo}>
                    Load the Vermont demo
                  </Button>
                }
              >
                Start a run and open this tab to watch the HTML arrive line by
                line. Copy or download it once it finishes.
              </EmptyState>
            </div>
          )}
        </div>
      );
    }

    if (!html) {
      return generating ? (
        <div className="flex h-full flex-col items-center justify-center gap-4 bg-[#0D0D0F] px-6">
          <div className="h-[2px] w-40 overflow-hidden rounded-full bg-white/[0.08]">
            <div className="h-[2px] w-1/2 animate-shimmer bg-ember" />
          </div>
          <div className="text-center">
            <p className="text-[12px] font-medium text-[#FAFAFA]">
              Writing index.html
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
              <Button variant="secondary" size="sm" onClick={onLoadDemo}>
                Load the Vermont demo
              </Button>
            }
          >
            {audit
              ? "The brief is ready but the model did not return HTML. Run again with another model, or load the demo to inspect a finished build."
              : "Run an audit and Northstar writes a complete single-file site here, with real photos from the business's own pages. The demo renders one immediately."}
          </EmptyState>
        </div>
      );
    }

    if (viewport === "mobile") {
      return (
        <div className="flex h-full justify-center overflow-hidden bg-[#08080A] py-3">
          <div
            className="flex h-full flex-col overflow-hidden rounded-[10px] border border-white/[0.14] bg-[#0D0D0F] shadow-[0_18px_50px_-25px_rgba(0,0,0,1)] transition-[width] duration-300 ease-out"
            style={{ width: shownWidth, maxWidth: "100%" }}
          >
            <div className="flex h-5 shrink-0 items-center justify-center bg-[#0B0B0D]">
              <span className="h-[3px] w-9 rounded-full bg-white/[0.14]" />
            </div>
            <iframe
              key={`${slug}-${frameKey}-${viewport}-${inModal ? "wide" : "inline"}`}
              title={`${audit?.business.name ?? "Generated"} website preview`}
              srcDoc={html}
              sandbox="allow-scripts"
              referrerPolicy="no-referrer"
              className="min-h-0 w-full flex-1 border-0 bg-white"
            />
          </div>
        </div>
      );
    }

    return (
      <iframe
        key={`${slug}-${frameKey}-${viewport}-${inModal ? "wide" : "inline"}`}
        title={`${audit?.business.name ?? "Generated"} website preview`}
        srcDoc={html}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full border-0 bg-white"
      />
    );
  }

  const expandedPortal =
    expanded && typeof document !== "undefined"
      ? createPortal(
          <div
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setExpanded(false);
            }}
            className="fixed inset-0 z-[280] flex items-stretch justify-center bg-[#050506]/75 p-2 backdrop-blur-md sm:p-5"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="expanded-preview-title"
              className="flex h-full w-full max-w-[1480px] flex-col overflow-hidden rounded-[13px] border border-white/[0.12] border-t-white/[0.2] bg-[#0B0B0D] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),0_60px_160px_-50px_rgba(0,0,0,0.95)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#111113] px-3 py-2 sm:px-4">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    id="expanded-preview-title"
                    className="text-[12.5px] font-medium text-[#FAFAFA]"
                  >
                    Replacement build
                  </span>
                  <span className="h-3 w-px bg-white/[0.09]" aria-hidden />
                  <span className="max-w-[180px] truncate text-[10.5px] text-ash sm:max-w-[280px]">
                    {audit ? audit.business.name : "Preview"}
                  </span>
                  <span className="hidden font-mono text-[10px] tabular-nums text-[#52525B] sm:inline">
                    {viewport === "mobile" ? `${shownWidth}px` : "desktop"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Segmented
                    size="sm"
                    ariaLabel="Expanded view"
                    value={view}
                    onChange={(value) => onViewChange(value as View)}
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
                            <span className="font-mono text-[10px]">
                              {`</>`}
                            </span>
                            Source
                          </>
                        ),
                      },
                    ]}
                  />
                  {view === "preview" ? (
                    <Segmented
                      size="sm"
                      ariaLabel="Expanded viewport"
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
                  ) : null}
                  <button
                    ref={closeRef}
                    type="button"
                    onClick={() => setExpanded(false)}
                    aria-label="Close full screen preview"
                    className="grid h-7 w-7 place-items-center rounded-[6px] border border-transparent text-[#A1A1AA] transition-colors hover:border-white/[0.1] hover:bg-white/[0.05] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 bg-[#08080A] p-2 sm:p-3">
                <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-[9px] border border-white/[0.1] border-t-white/[0.14] bg-[#0D0D0F]">
                  <div className="flex shrink-0 items-center gap-2.5 border-b border-white/[0.08] bg-[#111113] px-3 py-2">
                    <div className="flex shrink-0 gap-1.5" aria-hidden>
                      <span className="h-[7px] w-[7px] rounded-full bg-[#3F3F46]" />
                      <span className="h-[7px] w-[7px] rounded-full bg-[#3F3F46]" />
                      <span className="h-[7px] w-[7px] rounded-full bg-[#3F3F46]" />
                    </div>
                    <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-[5px] border border-white/[0.08] bg-[#070708] px-2.5 py-1.5">
                      <Lock
                        className="h-2.5 w-2.5 shrink-0 text-[#52525B]"
                        aria-hidden
                      />
                      <span className="truncate font-mono text-[10px] tracking-[-0.01em] text-[#A1A1AA]">
                        index.html
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center">
                      <IconButton
                        label="Reload preview"
                        onClick={reloadPreview}
                        disabled={!html}
                        className="h-7 w-7"
                      >
                        <RotateCw className="h-3 w-3" aria-hidden />
                      </IconButton>
                      <IconButton
                        label="Open in new tab"
                        onClick={openPreview}
                        disabled={!html}
                        className="h-7 w-7"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden />
                      </IconButton>
                      <IconButton
                        label="Collapse back to the workspace"
                        onClick={() => setExpanded(false)}
                        className="h-7 w-7"
                      >
                        <Minimize2 className="h-3 w-3" aria-hidden />
                      </IconButton>
                    </div>
                  </div>
                  <div className="relative min-h-0 flex-1">
                    {renderCanvas(true)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] bg-[#0B0B0D] px-3 py-2 sm:px-4">
                <div className="flex items-center gap-2 text-[10.5px] text-[#52525B]">
                  <span>Esc to close</span>
                  <span className="h-2.5 w-px bg-white/[0.08]" aria-hidden />
                  <span>Sandboxed iframe</span>
                  {photoCount ? (
                    <>
                      <span
                        className="h-2.5 w-px bg-white/[0.08]"
                        aria-hidden
                      />
                      <span>
                        {photoCount} photo{photoCount === 1 ? "" : "s"}
                      </span>
                    </>
                  ) : null}
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={copyHtml}
                    disabled={!html}
                  >
                    <Copy className="h-3 w-3" aria-hidden />
                    Copy HTML
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={downloadHtml}
                    disabled={!html}
                  >
                    <Download className="h-3 w-3" aria-hidden />
                    Download index.html
                  </Button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <section
      aria-hidden={expanded || undefined}
      className="panel flex h-[540px] min-h-0 flex-col overflow-hidden sm:h-[620px] xl:h-[720px]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="text-[13px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
            Replacement build
          </span>
          {audit ? (
            <>
              <span className="h-3 w-px bg-white/[0.09]" aria-hidden />
              <span className="max-w-[190px] truncate text-[10.5px] text-ash">
                {audit.business.name}
              </span>
            </>
          ) : null}
        </div>
        <div className="flex items-center gap-1.5">
          <Segmented
            size="sm"
            ariaLabel="Preview or source"
            value={view}
            onChange={(value) => onViewChange(value as View)}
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
          <Menu actions={actions} label="Preview actions" />
        </div>
      </div>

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
                onViewportChange(next < 560 ? "mobile" : "desktop");
              }}
              aria-label="Preview width"
              className="range"
              style={{ "--progress": `${sliderPercent}%` } as React.CSSProperties}
            />
            <span className="w-11 shrink-0 text-right font-mono text-[9px] tabular-nums text-faint">
              {shownWidth}px
            </span>
          </div>
          <span className="hidden text-[10.5px] text-[#52525B] sm:block">
            Sandboxed iframe
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2">
          <div className="flex items-center gap-3 font-mono text-[10px] text-[#71717A]">
            <span className="text-[#D4D4D8]">index.html</span>
            {running ? (
              <span className="inline-flex items-center gap-1.5 text-[#FFB088]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ember" />
                {html ? "writing" : "waiting"}
              </span>
            ) : null}
            <span>
              {stats.lines.length} lines · {stats.kb} KB
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <IconButton label="Copy HTML" onClick={copyHtml} disabled={!html}>
              <Copy className="h-3 w-3" aria-hidden />
            </IconButton>
            <IconButton
              label="Download index.html"
              onClick={downloadHtml}
              disabled={!html}
            >
              <Download className="h-3 w-3" aria-hidden />
            </IconButton>
          </div>
        </div>
      )}

      {warnings.length ? (
        <div className="flex items-center gap-2 border-b border-[#FCD34D]/20 bg-[#FCD34D]/[0.035] px-4 py-2">
          <AlertTriangle className="h-3 w-3 shrink-0 text-[#FCD34D]" aria-hidden />
          <p className="min-w-0 flex-1 truncate text-[11px] text-[#D6C9A8]" title={warnings[0]}>
            {warnings[0]}
          </p>
          {warnings.length > 1 ? (
            <span className="text-[10px] text-[#A1A1AA]">
              +{warnings.length - 1} more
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
                index.html
              </span>
            </div>
            <div className="flex shrink-0 items-center">
              <IconButton
                label="Reload preview"
                onClick={reloadPreview}
                disabled={!html}
                className="h-7 w-7"
              >
                <RotateCw className="h-3 w-3" aria-hidden />
              </IconButton>
              <IconButton
                label="Open in new tab"
                onClick={openPreview}
                disabled={!html}
                className="h-7 w-7"
              >
                <ExternalLink className="h-3 w-3" aria-hidden />
              </IconButton>
              <IconButton
                label="Expand to full screen (Esc to close)"
                onClick={() => setExpanded(true)}
                disabled={!html}
                className="h-7 w-7"
              >
                <Maximize2 className="h-3 w-3" aria-hidden />
              </IconButton>
            </div>
          </div>

          <div ref={frameRef} className="relative min-h-0 flex-1">
            {renderCanvas(false)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] px-4 py-2.5">
        <div className="flex items-center gap-2 text-[10.5px] text-[#52525B]">
          <span>Single file</span>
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
              <span title="Photos found on the business's own pages">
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
              Map in new tab
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setExpanded(true)}
            disabled={!html}
            title="Open a larger preview over a blurred backdrop"
          >
            <Maximize2 className="h-3 w-3" aria-hidden />
            Full screen
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={copyHtml}
            disabled={!html}
          >
            <Copy className="h-3 w-3" aria-hidden />
            Copy HTML
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={downloadHtml}
            disabled={!html}
          >
            <Download className="h-3 w-3" aria-hidden />
            Download index.html
          </Button>
        </div>
      </div>

      {expandedPortal}
    </section>
  );
}
