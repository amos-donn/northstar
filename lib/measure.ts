import { normalizeUrl } from "./tools";
import type {
  LoadProfile,
  MeasurementCheck,
  PageSpeedSummary,
  SiteMeasurements,
} from "./types";

const USER_AGENT =
  "NorthstarAudit/1.0 (+https://northstar.amos-donn.workers.dev)";
const HTML_LIMIT = 600_000;

function withTimeout(ms: number, outer?: AbortSignal) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const onAbort = () => controller.abort();
  if (outer) {
    if (outer.aborted) controller.abort();
    else outer.addEventListener("abort", onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      outer?.removeEventListener("abort", onAbort);
    },
  };
}

async function get(
  url: string,
  init: RequestInit,
  ms: number,
  outer?: AbortSignal,
): Promise<Response> {
  const timeout = withTimeout(ms, outer);
  try {
    return await fetch(url, { ...init, signal: timeout.signal });
  } finally {
    timeout.cleanup();
  }
}

function metaContent(html: string, name: string): string | null {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    if (!new RegExp(`(?:name|property)\\s*=\\s*["']${name}["']`, "i").test(tag)) {
      continue;
    }
    const content = tag.match(/content\s*=\s*["']([^"']*)["']/i)?.[1];
    if (content !== undefined) return content.trim();
  }
  return null;
}

function check(
  id: string,
  label: string,
  status: MeasurementCheck["status"],
  detail: string,
): MeasurementCheck {
  return { id, label, status, detail };
}

function pageSpeedSummary(json: Record<string, any>): PageSpeedSummary | null {
  const lighthouse = json?.lighthouseResult;
  if (!lighthouse || typeof lighthouse !== "object") return null;

  const score = (id: string) => {
    const value = lighthouse?.categories?.[id]?.score;
    return typeof value === "number" ? Math.round(value * 100) : null;
  };
  const audit = (id: string) => {
    const value = lighthouse?.audits?.[id]?.numericValue;
    return typeof value === "number" ? value : null;
  };

  const rawShot = lighthouse?.audits?.["final-screenshot"]?.details?.data;
  const screenshot =
    typeof rawShot === "string" && rawShot.length < 320_000
      ? rawShot.startsWith("data:")
        ? rawShot
        : `data:image/jpeg;base64,${rawShot}`
      : null;

  const fieldLcp =
    json?.loadingExperience?.metrics?.LARGEST_CONTENTFUL_PAINT_MS?.percentile;

  return {
    performance: score("performance"),
    accessibility: score("accessibility"),
    seo: score("seo"),
    bestPractices: score("best-practices"),
    lcpMs: audit("largest-contentful-paint"),
    cls: audit("cumulative-layout-shift"),
    tbtMs: audit("total-blocking-time"),
    fcpMs: audit("first-contentful-paint"),
    speedIndexMs: audit("speed-index"),
    totalBytes: audit("total-byte-weight"),
    fieldLcpMs: typeof fieldLcp === "number" ? Math.round(fieldLcp) : null,
    screenshot,
  };
}

const PAGE_SPEED_TIMEOUT = 48_000;
const PAGE_SPEED_RETRY_DELAY = 1_200;
const PAGE_SPEED_CATEGORIES = [
  "performance",
  "accessibility",
  "best-practices",
  "seo",
];

function pageSpeedKey(): string {
  return process.env.PAGESPEED_API_KEY?.trim() ?? "";
}

function pageSpeedEndpoint(url: string, key: string): string {
  const params = new URLSearchParams({ url, strategy: "mobile" });
  for (const category of PAGE_SPEED_CATEGORIES) {
    params.append("category", category);
  }
  if (key) params.set("key", key);
  return `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${params.toString()}`;
}

function pageSpeedError(status: number, hasKey: boolean): Error {
  if (status === 429) {
    return hasKey
      ? new Error(
          "PageSpeed Insights rate limit reached (429). Check the API key's quota and retry.",
        )
      : new Error(
          "PageSpeed Insights returned 429 because this server's anonymous quota is exhausted. Add PAGESPEED_API_KEY to the Worker secrets.",
        );
  }
  return new Error(`PageSpeed Insights returned ${status}.`);
}

async function fetchPageSpeed(
  url: string,
  outer?: AbortSignal,
): Promise<PageSpeedSummary | null> {
  const key = pageSpeedKey();
  const endpoint = pageSpeedEndpoint(url, key);
  const init = { headers: { Accept: "application/json" } };

  let response = await get(endpoint, init, PAGE_SPEED_TIMEOUT, outer);
  if (response.status === 429) {
    // PageSpeed's anonymous quota is shared by the Worker's egress IPs, so a
    // first 429 is often permanent. With a key, a short retry can still clear
    // a per-minute limit without stalling the audit.
    const retryAfter = Number(response.headers.get("retry-after"));
    const delay =
      Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(4_000, retryAfter * 1_000)
        : PAGE_SPEED_RETRY_DELAY;
    await new Promise((resolve) => setTimeout(resolve, delay));
    if (outer?.aborted) throw new Error("The run was stopped.");
    response = await get(endpoint, init, PAGE_SPEED_TIMEOUT, outer);
  }

  if (!response.ok) {
    throw pageSpeedError(response.status, Boolean(key));
  }

  const summary = pageSpeedSummary(
    (await response.json()) as Record<string, any>,
  );
  if (!summary) {
    throw new Error("PageSpeed Insights returned no Lighthouse result.");
  }
  return summary;
}

async function dnsRecords(
  domain: string,
  type: "A" | "MX",
): Promise<{ ok: boolean; count: number }> {
  try {
    const response = await get(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`,
      { headers: { Accept: "application/dns-json" } },
      6_000,
    );
    if (!response.ok) return { ok: false, count: 0 };
    const json = (await response.json()) as {
      Answer?: { type?: number; data?: string }[];
    };
    const answers = Array.isArray(json.Answer) ? json.Answer : [];
    return { ok: answers.length > 0, count: answers.length };
  } catch {
    return { ok: false, count: 0 };
  }
}

function extractLinks(html: string, base: URL): string[] {
  const seen = new Set<string>();
  for (const match of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["']/gi)) {
    const href = match[1].trim();
    if (!href || href.startsWith("#") || /^(mailto:|tel:|javascript:)/i.test(href)) {
      continue;
    }
    try {
      const url = new URL(href, base);
      if (url.hostname !== base.hostname) continue;
      url.hash = "";
      seen.add(url.toString());
    } catch {
      /* ignore malformed links */
    }
    if (seen.size >= 4) break;
  }
  return [...seen].slice(0, 3);
}

async function brokenLinks(links: string[], outer?: AbortSignal) {
  let checked = 0;
  let bad = 0;
  await Promise.all(
    links.map(async (link) => {
      checked += 1;
      try {
        const response = await get(
          link,
          { method: "HEAD", headers: { "User-Agent": USER_AGENT } },
          5_000,
          outer,
        );
        if (response.status === 405) return;
        if (response.status >= 400) bad += 1;
      } catch {
        bad += 1;
      }
    }),
  );
  return { checked, bad };
}

export interface MeasurementEvidence {
  label: string;
  detail: string;
}

export function measurementEvidence(
  measurements: SiteMeasurements | null | undefined,
): MeasurementEvidence[] {
  if (!measurements) return [];
  const evidence: MeasurementEvidence[] = [];
  const speed = measurements.pageSpeed;
  if (speed) {
    evidence.push({
      label: "PageSpeed Insights",
      detail: [
        speed.performance !== null ? `performance ${speed.performance}/100` : null,
        speed.accessibility !== null
          ? `accessibility ${speed.accessibility}/100`
          : null,
        speed.seo !== null ? `SEO ${speed.seo}/100` : null,
        speed.lcpMs !== null ? `LCP ${(speed.lcpMs / 1000).toFixed(1)}s` : null,
        speed.cls !== null ? `CLS ${speed.cls.toFixed(3)}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
    });
  }
  const load = measurements.loadProfile;
  if (!speed && load) {
    evidence.push({
      label: "Estimated load profile",
      detail: [
        `${load.score}/100 keyless estimate`,
        load.ttfbMs !== null ? `${load.ttfbMs}ms response` : null,
        `${Math.round(load.htmlBytes / 1024)}KB HTML`,
        load.renderBlockingScripts
          ? `${load.renderBlockingScripts} render-blocking script${load.renderBlockingScripts === 1 ? "" : "s"}`
          : "no render-blocking scripts",
      ]
        .filter(Boolean)
        .join(" · "),
    });
  }
  if (measurements.statusCode !== null) {
    evidence.push({
      label: "Homepage response",
      detail: `${measurements.statusCode}${measurements.https ? " · HTTPS" : " · no HTTPS"}`,
    });
  }
  for (const item of measurements.checks) {
    if (item.status === "fail") {
      evidence.push({ label: item.label, detail: item.detail });
    }
  }
  return evidence.slice(0, 10);
}

/* ── Keyless load profile ──────────────────────────────────────────────────── */

const ASSET_SAMPLE_LIMIT = 5;
const ASSET_TIMEOUT = 4_500;
const TRACKER_HOST =
  /(google-analytics|googletagmanager|doubleclick|facebook|hotjar|segment|mixpanel|clarity\.ms|intercom|cookiebot|onetrust)/i;

function tagAttr(tag: string, name: string): string | undefined {
  const match = tag.match(
    new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"),
  );
  return match?.[2] ?? match?.[3] ?? match?.[4];
}

function absoluteAsset(raw: string | undefined, base: string): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim(), base);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (TRACKER_HOST.test(url.hostname)) return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function htmlResourceStats(html: string, base: string) {
  const seen = new Set<string>();
  const assets: string[] = [];
  const addAsset = (raw: string | undefined) => {
    const url = absoluteAsset(raw, base);
    if (!url || seen.has(url)) return;
    seen.add(url);
    assets.push(url);
  };

  let styleSheets = 0;
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = (tagAttr(tag, "rel") ?? "").toLowerCase();
    if (!rel.includes("stylesheet")) continue;
    styleSheets += 1;
    addAsset(tagAttr(tag, "href"));
  }

  let scripts = 0;
  let renderBlockingScripts = 0;
  for (const tag of html.match(/<script\b[^>]*>/gi) ?? []) {
    if (!tagAttr(tag, "src")) continue;
    scripts += 1;
    const blocking =
      !/\b(defer|async)\b/i.test(tag) &&
      !/type\s*=\s*["']module["']/i.test(tag);
    if (blocking) renderBlockingScripts += 1;
    addAsset(tagAttr(tag, "src"));
  }

  const imageTags = html.match(/<img\b[^>]*>/gi) ?? [];
  for (const tag of imageTags.slice(0, 2)) {
    addAsset(tagAttr(tag, "src") ?? tagAttr(tag, "data-src"));
  }

  return {
    styleSheets,
    scripts,
    renderBlockingScripts,
    images: imageTags.length,
    assets: assets.slice(0, ASSET_SAMPLE_LIMIT),
  };
}

/** HEAD first; a ranged GET covers hosts that refuse HEAD. */
async function assetBytes(url: string, outer?: AbortSignal): Promise<number | null> {
  try {
    const head = await get(
      url,
      { method: "HEAD", headers: { "User-Agent": USER_AGENT, Accept: "*/*" } },
      ASSET_TIMEOUT,
      outer,
    );
    if (head.ok) {
      const size = Number.parseInt(head.headers.get("content-length") ?? "", 10);
      if (Number.isFinite(size) && size > 0) return size;
    }
  } catch {
    /* ranged GET below */
  }

  try {
    const response = await get(
      url,
      {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "*/*",
          Range: "bytes=0-1023",
        },
      },
      ASSET_TIMEOUT,
      outer,
    );
    if (!response.ok && response.status !== 206) return null;
    void response.body?.cancel().catch(() => undefined);
    const range = response.headers.get("content-range");
    const total = Number.parseInt(range?.split("/")[1] ?? "", 10);
    if (Number.isFinite(total) && total > 0) return total;
    const size = Number.parseInt(response.headers.get("content-length") ?? "", 10);
    return Number.isFinite(size) && size > 0 ? size : null;
  } catch {
    return null;
  }
}

/**
 * A transparent, browser-free estimate of how heavy the homepage is. It never
 * claims to be Lighthouse: it reads the document, its headers and a handful of
 * its assets, then scores the things a small business can actually fix.
 */
async function buildLoadProfile({
  html,
  base,
  headers,
  responseMs,
  outer,
}: {
  html: string;
  base: string;
  headers: Headers | null;
  responseMs: number | null;
  outer?: AbortSignal;
}): Promise<LoadProfile> {
  const stats = htmlResourceStats(html, base);
  const sizes = await Promise.all(stats.assets.map((url) => assetBytes(url, outer)));
  const known = sizes.filter((size): size is number => typeof size === "number");

  const declared = Number.parseInt(headers?.get("content-length") ?? "", 10);
  const htmlBytes =
    Number.isFinite(declared) && declared > 0
      ? declared
      : new TextEncoder().encode(html).length;
  const transferBytes = known.length
    ? htmlBytes + known.reduce((sum, size) => sum + size, 0)
    : null;
  const compressed = /\b(gzip|br|deflate|zstd)\b/i.test(
    headers?.get("content-encoding") ?? "",
  );
  const cacheControl = headers?.get("cache-control") ?? "";
  const cacheable = /(max-age=[1-9]|s-maxage=[1-9]|immutable)/i.test(cacheControl);

  let score = 100;
  if (responseMs !== null) {
    if (responseMs > 800) score -= 12;
    else if (responseMs > 400) score -= 5;
  }
  if (htmlBytes > 120_000) score -= 10;
  else if (htmlBytes > 60_000) score -= 4;
  score -= Math.min(20, stats.renderBlockingScripts * 7);
  score -= Math.max(0, stats.styleSheets - 2) * 3;
  if (!compressed) score -= 10;
  if (!cacheable) score -= 6;
  if (transferBytes !== null) {
    if (transferBytes > 1_500_000) score -= 15;
    else if (transferBytes > 700_000) score -= 7;
  }
  if (stats.images > 20) score -= 5;

  return {
    score: Math.max(15, Math.min(100, Math.round(score))),
    ttfbMs: responseMs,
    htmlBytes,
    transferBytes,
    sampledAssets: stats.assets.length,
    renderBlockingScripts: stats.renderBlockingScripts,
    styleSheets: stats.styleSheets,
    scripts: stats.scripts,
    images: stats.images,
    compressed,
    cacheable,
  };
}

export async function measureSite(
  rawUrl: string,
  outer?: AbortSignal,
): Promise<SiteMeasurements> {
  const normalized = normalizeUrl(rawUrl);
  const notes: string[] = [];
  const startedUrl = normalized ?? rawUrl;
  let finalUrl = startedUrl;
  let reachable = false;
  let statusCode: number | null = null;
  let https = startedUrl.startsWith("https://");
  let html = "";
  let headers: Headers | null = null;
  let responseMs: number | null = null;

  const speedPromise = fetchPageSpeed(startedUrl, outer).catch((error) => {
    notes.push(
      `PageSpeed Insights was unavailable (${error instanceof Error ? error.message : "network error"}).`,
    );
    return null;
  });

  let fetchError = "";
  try {
    const requestStarted = Date.now();
    const response = await get(
      startedUrl,
      {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml",
        },
        redirect: "follow",
      },
      15_000,
      outer,
    );
    responseMs = Date.now() - requestStarted;
    statusCode = response.status;
    finalUrl = response.url || startedUrl;
    https = finalUrl.startsWith("https://");
    reachable = response.status >= 200 && response.status < 400;
    headers = response.headers;
    html = (await response.text()).slice(0, HTML_LIMIT);
  } catch (error) {
    fetchError =
      error instanceof Error ? error.message : "The homepage could not be fetched.";
    notes.push(`Homepage fetch failed: ${fetchError}`);
  }

  const pageSpeed = await speedPromise;
  const checks: MeasurementCheck[] = [];

  let loadProfile: LoadProfile | null = null;
  if (html) {
    try {
      loadProfile = await buildLoadProfile({
        html,
        base: finalUrl,
        headers,
        responseMs,
        outer,
      });
    } catch {
      /* the estimate is optional; the rest of the measurement still stands */
    }
  }

  checks.push(
    check(
      "reachable",
      "Homepage responds",
      reachable ? "pass" : "fail",
      reachable
        ? `Returned ${statusCode} from ${finalUrl}.`
        : fetchError || `Returned ${statusCode ?? "no response"}.`,
    ),
  );
  checks.push(
    check(
      "https",
      "HTTPS",
      https ? "pass" : "fail",
      https ? "The final URL uses HTTPS." : "The final URL is not served over HTTPS.",
    ),
  );

  if (html) {
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "";
    const description = metaContent(html, "description");
    const viewport = metaContent(html, "viewport");
    const ogImage = metaContent(html, "og:image");
    const h1s = [...html.matchAll(/<h1\b/gi)].length;
    const lang = /<html\b[^>]*\blang\s*=/i.test(html);
    const canonical = /<link\b[^>]*rel\s*=\s*["'][^"']*canonical/i.test(html);
    const structured = /application\/ld\+json/i.test(html);
    const images = [...html.matchAll(/<img\b[^>]*>/gi)].map((match) => match[0]);
    const missingAlt = images.filter(
      (tag) => !/\balt\s*=\s*["'][^"']*["']/i.test(tag),
    ).length;
    const forms = [...html.matchAll(/<form\b[^>]*>/gi)].map((match) => match[0]);
    const deadForms = forms.filter(
      (tag) => !/\baction\s*=\s*["'][^"']+["']/i.test(tag) || /\baction\s*=\s*["']#["']/i.test(tag),
    ).length;

    checks.push(
      check(
        "title",
        "Page title",
        title.length >= 12 && title.length <= 70 ? "pass" : "warn",
        title ? `“${title.slice(0, 90)}” (${title.length} chars).` : "No title tag.",
      ),
    );
    checks.push(
      check(
        "description",
        "Meta description",
        description && description.length >= 50 && description.length <= 170
          ? "pass"
          : "warn",
        description
          ? `${description.length} characters.`
          : "No meta description; search results will be written for you.",
      ),
    );
    checks.push(
      check(
        "viewport",
        "Mobile viewport",
        viewport ? "pass" : "fail",
        viewport ? "A viewport meta tag is present." : "No viewport tag; phones will zoom out.",
      ),
    );
    checks.push(
      check(
        "h1",
        "One clear H1",
        h1s === 1 ? "pass" : "warn",
        `${h1s} H1 element${h1s === 1 ? "" : "s"}.`,
      ),
    );
    checks.push(
      check(
        "alt",
        "Image alt text",
        images.length === 0 || missingAlt === 0 ? "pass" : "warn",
        images.length === 0
          ? "No content images on the homepage."
          : `${missingAlt} of ${images.length} images lack an alt attribute.`,
      ),
    );
    checks.push(
      check(
        "structured",
        "Local business schema",
        structured ? "pass" : "warn",
        structured
          ? "JSON-LD structured data is present."
          : "No JSON-LD found; local search has less to work with.",
      ),
    );
    checks.push(
      check(
        "social",
        "Social share image",
        ogImage ? "pass" : "warn",
        ogImage ? "An og:image is present." : "No og:image; shared links may look bare.",
      ),
    );
    checks.push(
      check(
        "canonical",
        "Canonical URL",
        canonical ? "pass" : "warn",
        canonical ? "A canonical link is present." : "No canonical link found.",
      ),
    );
    checks.push(
      check(
        "lang",
        "Page language",
        lang ? "pass" : "warn",
        lang ? "The html element declares a language." : "The html element has no lang.",
      ),
    );
    checks.push(
      check(
        "forms",
        "Contact forms",
        forms.length === 0 || deadForms === 0 ? "pass" : "fail",
        forms.length === 0
          ? "No contact form; visitors need a phone or email path."
          : deadForms
            ? `${deadForms} form${deadForms === 1 ? "" : "s"} post nowhere (missing or # action).`
            : "Forms post to a real action.",
      ),
    );

    const headersList = headers;
    if (headersList) {
      checks.push(
        check(
          "hsts",
          "HSTS header",
          headersList.has("strict-transport-security") ? "pass" : "warn",
          headersList.has("strict-transport-security")
            ? "HSTS is set."
            : "No HSTS header; HTTPS is not pinned in the browser.",
        ),
      );
      checks.push(
        check(
          "csp",
          "Content Security Policy",
          headersList.has("content-security-policy") ? "pass" : "warn",
          headersList.has("content-security-policy")
            ? "A CSP header is set."
            : "No Content-Security-Policy header.",
        ),
      );
    }

    try {
      const links = extractLinks(html, new URL(finalUrl));
      if (links.length) {
        const result = await brokenLinks(links, outer);
        checks.push(
          check(
            "links",
            "Sampled internal links",
            result.bad === 0 ? "pass" : "warn",
            result.checked
              ? `${result.checked - result.bad} of ${result.checked} sampled links responded.`
              : "No internal links to sample.",
          ),
        );
      }
    } catch {
      /* malformed base URL */
    }
  } else {
    checks.push(
      check(
        "source",
        "Homepage HTML",
        "unknown",
        "The raw homepage could not be inspected, so on-page checks were skipped.",
      ),
    );
  }

  try {
    const domain = new URL(finalUrl).hostname;
    const [a, mx] = await Promise.all([
      dnsRecords(domain, "A"),
      dnsRecords(domain, "MX"),
    ]);
    checks.push(
      check(
        "dns",
        "Domain resolves",
        a.ok ? "pass" : "fail",
        a.ok ? `${a.count} A record${a.count === 1 ? "" : "s"} for ${domain}.` : `No A record found for ${domain}.`,
      ),
    );
    checks.push(
      check(
        "mx",
        "Email records",
        mx.ok ? "pass" : "warn",
        mx.ok
          ? `${mx.count} MX record${mx.count === 1 ? "" : "s"} found.`
          : "No MX record; mail to this domain may not be delivered.",
      ),
    );
  } catch {
    /* ignore */
  }

  if (loadProfile) {
    const kb = (bytes: number) => Math.round(bytes / 1024);
    checks.push(
      check(
        "load",
        "Estimated load profile",
        loadProfile.score >= 80
          ? "pass"
          : loadProfile.score >= 55
            ? "warn"
            : "fail",
        [
          `${loadProfile.score}/100 keyless estimate`,
          responseMs !== null ? `${responseMs}ms response` : null,
          `${kb(loadProfile.htmlBytes)}KB HTML`,
          loadProfile.transferBytes !== null
            ? `~${kb(loadProfile.transferBytes)}KB with ${loadProfile.sampledAssets} sampled assets`
            : null,
          loadProfile.renderBlockingScripts
            ? `${loadProfile.renderBlockingScripts} render-blocking script${loadProfile.renderBlockingScripts === 1 ? "" : "s"}`
            : "no render-blocking scripts",
          loadProfile.compressed ? "compressed" : "not compressed",
          loadProfile.cacheable ? "cacheable" : "no cache header",
        ]
          .filter(Boolean)
          .join(" · "),
      ),
    );
  }

  if (pageSpeed) {
    notes.push("PageSpeed scores were measured with Google Lighthouse on a mobile profile.");
  }
  if (loadProfile) {
    notes.push(
      pageSpeed
        ? "The load profile is a keyless estimate from the homepage HTML, headers and sampled asset sizes; it is not a Lighthouse score."
        : "Google PageSpeed was unavailable, so the keyless load estimate stands in for lab performance. It reads the homepage HTML, headers and sampled asset sizes — not a Lighthouse run.",
    );
  }

  return {
    url: startedUrl,
    finalUrl,
    checkedAt: new Date().toISOString(),
    reachable,
    statusCode,
    https,
    pageSpeed,
    loadProfile,
    checks,
    notes,
  };
}
