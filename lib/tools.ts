import type { LogoAsset, SiteImage, StyleCues } from "./types";

export class ToolConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ToolConfigError";
  }
}

export interface SearchHit {
  title: string;
  url: string;
  content: string;
}

export interface SearchResponse {
  answer: string;
  hits: SearchHit[];
}

export interface ScrapeResult {
  url: string;
  ok: boolean;
  text: string;
}

export interface ToolKeys {
  tavilyKey?: string;
  jinaKey?: string;
  firecrawlKey?: string;
}

const SOCIAL_DOMAINS =
  /(^|\.)(instagram\.com|facebook\.com|tiktok\.com|nextdoor\.com|pinterest\.com|youtube\.com|threads\.net)$/i;
const REVIEW_DOMAINS =
  /(^|\.)(yelp\.[a-z.]+|tripadvisor\.[a-z.]+|google\.[a-z.]+|goo\.gl|bbb\.org|birdeye\.com|yellowpages\.com|chamberofcommerce\.com|foursquare\.com|trustpilot\.com|manta\.com|mapquest\.com|opentable\.com|resy\.com|untappd\.com|airbnb\.[a-z.]+|vrbo\.com|booking\.com|expedia\.com|angi\.com|homeadvisor\.com|houzz\.com|thumbtack\.com|porch\.com|healthgrades\.com|zocdoc\.com|psychologytoday\.com|avvo\.com|ratemds\.com|localharvest\.org)$/i;

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed.replace(/^\/+/, "")}`;
}

export function normalizeTown(town: string): string {
  const value = town.trim();
  if (!value) return "Vermont";
  return /\b(vt|vermont)\b/i.test(value) ? value : `${value}, VT`;
}

export function socialOrReviewUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return SOCIAL_DOMAINS.test(host) || REVIEW_DOMAINS.test(host);
  } catch {
    return false;
  }
}

/* ── Key resolution ───────────────────────────────────────────────────────── */

function resolveTavilyKey(override?: string): string {
  return override?.trim() || process.env.TAVILY_API_KEY?.trim() || "";
}

function resolveJinaKey(override?: string): string {
  return override?.trim() || process.env.JINA_API_KEY?.trim() || "";
}

function resolveFirecrawlKey(override?: string): string {
  return override?.trim() || process.env.FIRECRAWL_API_KEY?.trim() || "";
}

export function hasTavilyAccess(override?: string): boolean {
  return Boolean(resolveTavilyKey(override));
}

export function hasFirecrawlAccess(override?: string): boolean {
  return Boolean(resolveFirecrawlKey(override));
}

export function hasSearchAccess(keys: ToolKeys): boolean {
  return hasFirecrawlAccess(keys.firecrawlKey) || hasTavilyAccess(keys.tavilyKey);
}

/* ── Tavily search ────────────────────────────────────────────────────────── */

export async function tavilySearch(
  query: string,
  apiKeyOverride?: string,
): Promise<SearchResponse> {
  const key = resolveTavilyKey(apiKeyOverride);
  if (!key) {
    throw new ToolConfigError(
      "Live search needs a Tavily or Firecrawl key. Add one in Intelligence settings → Research, or paste the business website URL to run without search.",
    );
  }

  let response: Response;
  try {
    response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        query: query.slice(0, 380),
        search_depth: "advanced",
        include_answer: true,
        include_raw_content: false,
        max_results: 6,
      }),
      signal: AbortSignal.timeout(25_000),
      cache: "no-store",
    });
  } catch (error) {
    throw new Error(
      `Search request failed (${error instanceof Error ? error.message : "network error"}).`,
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new ToolConfigError(
      "Tavily rejected this key. Check it in Intelligence settings → Research.",
    );
  }
  if (response.status === 429) {
    throw new Error("Tavily rate limit reached. Wait a minute and retry.");
  }
  if (!response.ok) {
    throw new Error(`Tavily search failed (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as {
    answer?: string;
    results?: { title?: string; url?: string; content?: string }[];
  };

  const hits: SearchHit[] = (data.results ?? [])
    .filter((hit) => typeof hit.url === "string" && hit.url.startsWith("http"))
    .map((hit) => ({
      title: (hit.title ?? hit.url ?? "").trim(),
      url: hit.url as string,
      content: (hit.content ?? "").replace(/\s+/g, " ").trim(),
    }));

  return { answer: (data.answer ?? "").trim(), hits };
}

/* ── Firecrawl search & scrape ────────────────────────────────────────────── */

interface FirecrawlSearchItem {
  title?: string;
  url?: string;
  description?: string;
  markdown?: string;
}

interface FirecrawlSearchPayload {
  success?: boolean;
  error?: string;
  data?:
    | FirecrawlSearchItem[]
    | {
        web?: FirecrawlSearchItem[];
        news?: FirecrawlSearchItem[];
      };
}

export async function firecrawlSearch(
  query: string,
  apiKeyOverride?: string,
): Promise<SearchResponse> {
  const key = resolveFirecrawlKey(apiKeyOverride);
  if (!key) {
    throw new ToolConfigError(
      "Firecrawl search needs a Firecrawl key. Add one in Intelligence settings → Research.",
    );
  }

  let response: Response;
  try {
    response = await fetch("https://api.firecrawl.dev/v2/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        query: query.slice(0, 380),
        limit: 6,
        sources: [{ type: "web" }],
      }),
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
  } catch (error) {
    throw new Error(
      `Firecrawl search failed (${error instanceof Error ? error.message : "network error"}).`,
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new ToolConfigError(
      "Firecrawl rejected this key. Check it in Intelligence settings → Research.",
    );
  }
  if (response.status === 402) {
    throw new ToolConfigError(
      "Firecrawl has no credits left. Add credits or use a Tavily key for search.",
    );
  }
  if (response.status === 429) {
    throw new Error("Firecrawl rate limit reached. Wait a minute and retry.");
  }
  if (!response.ok) {
    throw new Error(`Firecrawl search failed (HTTP ${response.status}).`);
  }

  const payload = (await response.json()) as FirecrawlSearchPayload;
  if (payload.success === false) {
    throw new Error(payload.error?.slice(0, 240) || "Firecrawl search returned no results.");
  }

  const items: FirecrawlSearchItem[] = Array.isArray(payload.data)
    ? payload.data
    : [...(payload.data?.web ?? []), ...(payload.data?.news ?? [])];

  const hits: SearchHit[] = items
    .filter((item) => typeof item.url === "string" && item.url.startsWith("http"))
    .slice(0, 6)
    .map((item) => {
      const raw = item.markdown || item.description || "";
      return {
        title: (item.title ?? item.url ?? "").trim(),
        url: item.url as string,
        content: raw.replace(/\s+/g, " ").trim().slice(0, 900),
      };
    });

  return { answer: "", hits };
}

export async function firecrawlRead(
  rawUrl: string,
  apiKeyOverride?: string,
): Promise<ScrapeResult> {
  const key = resolveFirecrawlKey(apiKeyOverride);
  const url = normalizeUrl(rawUrl);
  if (!url) return { url, ok: false, text: "No URL provided." };
  if (!key) {
    throw new ToolConfigError(
      "Firecrawl page extraction needs a Firecrawl key. Add one in Intelligence settings → Research.",
    );
  }

  let response: Response;
  try {
    response = await fetch("https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        url,
        formats: ["markdown"],
        onlyMainContent: true,
        timeout: 25_000,
      }),
      signal: AbortSignal.timeout(35_000),
      cache: "no-store",
    });
  } catch (error) {
    throw new Error(
      `Firecrawl could not read ${url} (${error instanceof Error ? error.message : "network error"}).`,
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new ToolConfigError(
      "Firecrawl rejected this key. Check it in Intelligence settings → Research.",
    );
  }
  if (response.status === 402) {
    throw new ToolConfigError(
      "Firecrawl has no credits left. Add credits or use Jina Reader for extraction.",
    );
  }
  if (response.status === 429) {
    throw new Error("Firecrawl rate limit reached. Wait a minute and retry.");
  }
  if (!response.ok) {
    throw new Error(`Firecrawl could not read ${url} (HTTP ${response.status}).`);
  }

  const payload = (await response.json()) as {
    success?: boolean;
    error?: string;
    data?: { markdown?: string };
  };
  const text = (payload.data?.markdown ?? "").replace(/\n{3,}/g, "\n\n").trim();
  if (payload.success === false || !text) {
    throw new Error(
      payload.error?.slice(0, 240) || `${url} returned no readable content from Firecrawl.`,
    );
  }
  return { url, ok: true, text: text.slice(0, 14_000) };
}

/* ── Site map ─────────────────────────────────────────────────────────────── */

interface FirecrawlMapPayload {
  success?: boolean;
  error?: string;
  links?: (string | { url?: string })[];
}

/** Discover the public pages that belong to one website. */
export async function firecrawlMap(
  rawUrl: string,
  apiKeyOverride?: string,
): Promise<string[]> {
  const key = resolveFirecrawlKey(apiKeyOverride);
  const url = normalizeUrl(rawUrl);
  if (!url) return [];
  if (!key) {
    throw new ToolConfigError(
      "Firecrawl site mapping needs a Firecrawl key. Add one in Intelligence settings → Research.",
    );
  }

  let response: Response;
  try {
    response = await fetch("https://api.firecrawl.dev/v2/map", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        url,
        limit: 30,
        sitemap: "include",
        includeSubdomains: false,
        ignoreQueryParameters: true,
      }),
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
  } catch (error) {
    throw new Error(
      `Firecrawl could not map ${url} (${error instanceof Error ? error.message : "network error"}).`,
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new ToolConfigError(
      "Firecrawl rejected this key. Check it in Intelligence settings → Research.",
    );
  }
  if (response.status === 402) {
    throw new ToolConfigError(
      "Firecrawl has no credits left. Add credits to map site pages.",
    );
  }
  if (response.status === 429) {
    throw new Error("Firecrawl rate limit reached while mapping the site.");
  }
  if (!response.ok) {
    throw new Error(`Firecrawl site map failed (HTTP ${response.status}).`);
  }

  const payload = (await response.json()) as FirecrawlMapPayload;
  if (payload.success === false) {
    throw new Error(
      payload.error?.slice(0, 240) || "Firecrawl returned no site map.",
    );
  }

  const baseHost = new URL(url).hostname.replace(/^www\./i, "");
  const seen = new Set<string>();
  const links: string[] = [];
  for (const item of payload.links ?? []) {
    const link = typeof item === "string" ? item : item.url;
    if (!link || !/^https?:\/\//i.test(link) || seen.has(link)) continue;
    try {
      const parsed = new URL(link);
      if (parsed.hostname.replace(/^www\./i, "") !== baseHost) continue;
    } catch {
      continue;
    }
    seen.add(link);
    links.push(link);
  }
  return links.slice(0, 30);
}

/* ── Unified research ─────────────────────────────────────────────────────── */

export type SearchPreference = "site" | "open";

/**
 * Tavily is the broad open-web researcher; Firecrawl is the site-specific
 * researcher and also covers search when Tavily is not configured. Either
 * key can run a search alone, and each falls back to the other when it fails.
 */
export async function searchWeb(
  query: string,
  keys: ToolKeys,
  prefer: SearchPreference = "open",
): Promise<SearchResponse> {
  const firecrawl = hasFirecrawlAccess(keys.firecrawlKey);
  const tavily = hasTavilyAccess(keys.tavilyKey);

  const viaTavily = () => tavilySearch(query, keys.tavilyKey);
  const viaFirecrawl = () => firecrawlSearch(query, keys.firecrawlKey);

  if (prefer === "site") {
    if (firecrawl) {
      try {
        return await viaFirecrawl();
      } catch (error) {
        if (!tavily) throw error;
      }
    }
    return viaTavily();
  }

  if (tavily) {
    try {
      return await viaTavily();
    } catch (error) {
      if (!firecrawl) throw error;
    }
  }
  return viaFirecrawl();
}

/** Firecrawl is the preferred extractor when supplied; Jina is the fallback. */
export async function scrapePage(
  rawUrl: string,
  keys: ToolKeys,
): Promise<ScrapeResult> {
  const url = normalizeUrl(rawUrl);
  if (!url) return { url, ok: false, text: "No URL provided." };

  if (resolveFirecrawlKey(keys.firecrawlKey)) {
    try {
      return await firecrawlRead(url, keys.firecrawlKey);
    } catch (error) {
      const fallback = await jinaRead(url, keys.jinaKey);
      if (fallback.ok) return fallback;
      return {
        url,
        ok: false,
        text: `${error instanceof Error ? error.message : "Firecrawl failed."} ${fallback.text}`,
      };
    }
  }
  return jinaRead(url, keys.jinaKey);
}

/* ── Jina Reader ──────────────────────────────────────────────────────────── */

export async function jinaRead(
  rawUrl: string,
  apiKeyOverride?: string,
): Promise<ScrapeResult> {
  const url = normalizeUrl(rawUrl);
  if (!url) return { url, ok: false, text: "No URL provided." };

  const headers: Record<string, string> = {
    Accept: "text/plain",
    "X-Return-Format": "markdown",
  };
  const key = resolveJinaKey(apiKeyOverride);
  if (key) headers.Authorization = `Bearer ${key}`;

  try {
    const response = await fetch(`https://r.jina.ai/${url}`, {
      headers,
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        url,
        ok: false,
        text: `Could not read ${url} (Jina Reader HTTP ${response.status}). Continue with search evidence.`,
      };
    }

    const text = (await response.text())
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (!text) return { url, ok: false, text: `${url} returned no readable content.` };
    return { url, ok: true, text: text.slice(0, 14_000) };
  } catch (error) {
    return {
      url,
      ok: false,
      text: `Could not read ${url} (${error instanceof Error ? error.message : "network error"}). Continue with search evidence.`,
    };
  }
}

/* ── Geocoding ────────────────────────────────────────────────────────────── */

export interface GeoPoint {
  lat: number;
  lon: number;
  label: string;
}

/** One address lookup per run, through OpenStreetMap's public Nominatim API. */
export async function geocodeAddress(
  query: string,
): Promise<GeoPoint | null> {
  const clean = query.trim();
  if (!clean) return null;
  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "1");
    url.searchParams.set("q", clean);
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Northstar/1.0 (Vermont small-business site audits)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(9_000),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      lat?: string;
      lon?: string;
      display_name?: string;
    }[];
    const first = Array.isArray(data) ? data[0] : null;
    if (!first) return null;
    const lat = Number.parseFloat(first.lat ?? "");
    const lon = Number.parseFloat(first.lon ?? "");
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return {
      lat,
      lon,
      label: (first.display_name ?? clean).slice(0, 180),
    };
  } catch {
    return null;
  }
}

/* ── Verified business photos ─────────────────────────────────────────────── */

const PAGE_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 Northstar/1.0";

/** Analytics, avatar, payment and review-platform assets are never the business's own photos. */
const IMAGE_HOST_BLOCK =
  /(^|\.)(google|googleapis|gstatic|google-analytics|googletagmanager|doubleclick|facebook\.net|fbcdn\.net|gravatar|shields\.io|w3\.org|schema\.org|paypal|stripe|klarna|afterpay|trustpilot|yelp|tripadvisor|bbb\.org|hubspot|mailchimp|calendly|typekit|cloudflareinsights)$/i;

const IMAGE_PATH_JUNK =
  /(sprite|favicon|placeholder|spacer|pixel|tracking|badge|avatar|gravatar|logo|wordmark|payment|social[-_]|star|rating|emoji|arrow|chevron|hamburger|flag[-_])/i;

const SOCIAL_IMAGE_HOST = /(^|\.)(fbcdn\.net|cdninstagram\.com|instagram\.com|facebook\.com|nextdoor\.com)$/i;

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .trim();
}

function toAbsoluteImage(raw: string | undefined, base: string): string | null {
  if (!raw) return null;
  const cleaned = decodeEntities(raw);
  if (!cleaned || /^(data|blob|javascript):/i.test(cleaned)) return null;
  try {
    const url = new URL(cleaned, base);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function usableImageUrl(url: string, allowSocialCdn = false): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  const blocked = IMAGE_HOST_BLOCK.test(parsed.hostname);
  if (blocked && !(allowSocialCdn && SOCIAL_IMAGE_HOST.test(parsed.hostname))) {
    return false;
  }
  if (/\.svgz?$/i.test(parsed.pathname)) return false;
  if (IMAGE_PATH_JUNK.test(`${parsed.pathname}${parsed.search}`)) return false;
  if (/(^|[?&])(w|width)=1(&|$)/i.test(parsed.search)) return false;
  return true;
}

interface ImageCandidate {
  url: string;
  alt: string;
}

function imageCandidates(html: string, base: string): ImageCandidate[] {
  const candidates: ImageCandidate[] = [];
  const push = (raw: string | undefined, alt = "") => {
    const url = toAbsoluteImage(raw, base);
    if (!url) return;
    candidates.push({
      url,
      alt: decodeEntities(alt).replace(/\s+/g, " ").slice(0, 120),
    });
  };

  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (!/(og:image|twitter:image|itemprop=["']image["'])/i.test(tag)) continue;
    const content = tag.match(/content\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i);
    push(content?.[2] ?? content?.[3] ?? content?.[4], "Site photo");
  }

  const attribute = (tag: string, name: string): string | undefined => {
    const match = tag.match(
      new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"),
    );
    return match?.[2] ?? match?.[3] ?? match?.[4];
  };

  for (const tag of html.match(/<img\b[^>]*>/gi) ?? []) {
    const alt = attribute(tag, "alt") ?? "";
    const srcset = attribute(tag, "srcset") ?? attribute(tag, "data-srcset");
    if (srcset) {
      const parts = srcset
        .split(",")
        .map((part) => part.trim().split(/\s+/)[0])
        .filter(Boolean);
      push(parts[parts.length - 1], alt);
    }
    push(
      attribute(tag, "src") ?? attribute(tag, "data-src") ?? attribute(tag, "data-lazy-src"),
      alt,
    );
  }

  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    if (seen.has(candidate.url)) return false;
    seen.add(candidate.url);
    return true;
  });
}

interface ImageCheckOptions {
  /** Logos are often SVG; a photo is not. */
  allowSvg?: boolean;
  /** Icons can be much smaller than a useful photo. */
  minBytes?: number;
  maxBytes?: number;
}

function usefulImageResponse(
  headers: Headers,
  { allowSvg = false, minBytes = 12_000, maxBytes = 12_000_000 }: ImageCheckOptions = {},
): boolean {
  const type = (headers.get("content-type") ?? "").toLowerCase();
  if (!type.startsWith("image/")) return false;
  if (!allowSvg && type.includes("svg")) return false;
  const range = headers.get("content-range");
  const total = range
    ? Number.parseInt(range.split("/")[1] ?? "", 10)
    : Number.parseInt(headers.get("content-length") ?? "", 10);
  if (!Number.isFinite(total) || total <= 0) return true;
  return total >= minBytes && total <= maxBytes;
}

/** HEAD first; some hosts reject it, so fall back to a 2 KB ranged GET. */
async function imageLoads(
  url: string,
  options: ImageCheckOptions = {},
): Promise<boolean> {
  try {
    const head = await fetch(url, {
      method: "HEAD",
      headers: { "User-Agent": PAGE_USER_AGENT, Accept: "image/*" },
      signal: AbortSignal.timeout(5_000),
      cache: "no-store",
    });
    if (head.ok) return usefulImageResponse(head.headers, options);
  } catch {
    /* fall through to a ranged GET */
  }

  try {
    const get = await fetch(url, {
      headers: {
        "User-Agent": PAGE_USER_AGENT,
        Accept: "image/*",
        Range: "bytes=0-2047",
      },
      signal: AbortSignal.timeout(5_000),
      cache: "no-store",
    });
    if (!get.ok) return false;
    void get.body?.cancel().catch(() => undefined);
    return usefulImageResponse(get.headers, options);
  } catch {
    return false;
  }
}

export async function fetchHtml(
  rawUrl: string,
  timeout = 12_000,
): Promise<string | null> {
  const url = normalizeUrl(rawUrl);
  if (!url) return null;
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": PAGE_USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(timeout),
      cache: "no-store",
    });
    if (!response.ok) return null;
    if (!/text\/html|application\/xhtml/i.test(response.headers.get("content-type") ?? "")) {
      return null;
    }
    return (await response.text()).slice(0, 400_000);
  } catch {
    return null;
  }
}

/**
 * Collect real photos of the business: images embedded in its own website and
 * the share image of a public social profile. Every URL is checked for an image
 * content type and a usable file size before it reaches the model.
 */
export async function collectSiteImages(
  rawSiteUrl: string,
  socialUrls: string[] = [],
): Promise<SiteImage[]> {
  const siteUrl = normalizeUrl(rawSiteUrl);
  if (!siteUrl) return [];

  const images: SiteImage[] = [];
  const seen = new Set<string>();

  const add = async (
    candidates: ImageCandidate[],
    source: string,
    allowSocialCdn = false,
  ) => {
    const fresh = candidates
      .filter((candidate) => !seen.has(candidate.url))
      .filter((candidate) => usableImageUrl(candidate.url, allowSocialCdn))
      .slice(0, 8);
    const checks = await Promise.all(
      fresh.map(async (candidate) => ({
        candidate,
        ok: await imageLoads(candidate.url),
      })),
    );
    for (const { candidate, ok } of checks) {
      if (images.length >= 6) return;
      if (seen.has(candidate.url)) continue;
      seen.add(candidate.url);
      if (!ok) continue;
      images.push({ url: candidate.url, alt: candidate.alt, source });
    }
  };

  const host = (() => {
    try {
      return new URL(siteUrl).hostname.replace(/^www\./i, "");
    } catch {
      return siteUrl;
    }
  })();

  const html = await fetchHtml(siteUrl);
  if (html) {
    await add(imageCandidates(html, siteUrl).slice(0, 12), host);
  }

  const socials = socialUrls
    .filter((url) => /instagram\.com|facebook\.com|nextdoor\.com/i.test(url))
    .slice(0, 2);

  for (const social of socials) {
    if (images.length >= 6) break;
    const socialHtml = await fetchHtml(social, 9_000);
    if (!socialHtml) continue;
    const platform = /instagram\.com/i.test(social)
      ? "Instagram"
      : /facebook\.com/i.test(social)
        ? "Facebook"
        : "Nextdoor";
    await add(imageCandidates(socialHtml, social).slice(0, 3), platform, true);
  }

  return images;
}

/* ── Business logo ───────────────────────────────────────────────────────── */

/** A logo strip, payment badge or partner mark is not the business's own logo. */
const LOGO_JUNK =
  /(partner|sponsor|client|payment|social|platform|award|press|badge|review)/i;

function tagAttribute(tag: string, name: string): string | undefined {
  const match = tag.match(
    new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"),
  );
  return match?.[2] ?? match?.[3] ?? match?.[4];
}

function jsonLdLogoUrls(html: string): string[] {
  const urls: string[] = [];
  const blocks = html.matchAll(
    /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );
  for (const block of blocks) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(block[1].trim());
    } catch {
      continue;
    }
    const walk = (value: unknown, depth: number) => {
      if (depth > 6 || !value || typeof value !== "object") return;
      if (Array.isArray(value)) {
        for (const item of value) walk(item, depth + 1);
        return;
      }
      for (const [key, child] of Object.entries(
        value as Record<string, unknown>,
      )) {
        if (/^logo$/i.test(key)) {
          if (typeof child === "string") {
            urls.push(child);
          } else if (child && typeof child === "object") {
            const record = child as Record<string, unknown>;
            const url = record.url ?? record.contentUrl;
            if (typeof url === "string") urls.push(url);
          }
        } else {
          walk(child, depth + 1);
        }
      }
    };
    walk(parsed, 0);
  }
  return urls;
}

function iconPixelArea(sizes: string | undefined): number {
  if (!sizes) return 0;
  let best = 0;
  for (const token of sizes.split(/\s+/)) {
    const match = token.match(/^(\d+)x(\d+)$/i);
    if (!match) continue;
    best = Math.max(
      best,
      Number.parseInt(match[1], 10) * Number.parseInt(match[2], 10),
    );
  }
  return best;
}

/**
 * Rank every plausible logo on the page: structured data first, then a
 * header lockup, then the touch icon and the largest declared favicon.
 */
function logoCandidates(
  html: string,
  base: string,
): { url: string; kind: LogoAsset["kind"]; weight: number }[] {
  const seen = new Set<string>();
  const candidates: { url: string; kind: LogoAsset["kind"]; weight: number }[] =
    [];
  const push = (
    raw: string | undefined,
    kind: LogoAsset["kind"],
    weight: number,
  ) => {
    const url = toAbsoluteImage(raw, base);
    if (!url || seen.has(url)) return;
    seen.add(url);
    candidates.push({ url, kind, weight });
  };

  for (const url of jsonLdLogoUrls(html)) push(url, "logo", 100);

  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (!/(og:logo|logo)/i.test(tag)) continue;
    push(tagAttribute(tag, "content"), "logo", 70);
  }

  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = (tagAttribute(tag, "rel") ?? "").toLowerCase();
    if (!rel.includes("icon") || rel.includes("mask-icon")) continue;
    const weight =
      40 + Math.min(20, iconPixelArea(tagAttribute(tag, "sizes")) / 1_000);
    push(tagAttribute(tag, "href"), "icon", weight);
  }

  const scanImages = (source: string, inHeader: boolean) => {
    for (const tag of source.match(/<img\b[^>]*>/gi) ?? []) {
      const haystack = [
        tagAttribute(tag, "src"),
        tagAttribute(tag, "alt"),
        tagAttribute(tag, "class"),
        tagAttribute(tag, "id"),
      ]
        .filter(Boolean)
        .join(" ");
      if (!/(logo|wordmark|brandmark|brand-mark|site-mark)/i.test(haystack))
        continue;
      if (LOGO_JUNK.test(haystack)) continue;
      const weight = inHeader ? 80 : 55;
      push(
        tagAttribute(tag, "src") ??
          tagAttribute(tag, "data-src") ??
          tagAttribute(tag, "data-lazy-src"),
        "logo",
        weight,
      );
    }
  };

  const header = html.match(/<header\b[\s\S]*?<\/header>/i)?.[0] ?? "";
  if (header) scanImages(header, true);
  scanImages(html, false);

  return candidates.sort((a, b) => b.weight - a.weight);
}

/**
 * Find the business's own logo so the replacement site can carry its real mark
 * instead of a generic icon. Only a URL that actually loads as an image is
 * returned; SVG is allowed here because most wordmarks are vector.
 */
async function logoFromHtml(
  html: string | null,
  rawSiteUrl: string,
): Promise<LogoAsset | null> {
  const siteUrl = normalizeUrl(rawSiteUrl);
  if (!siteUrl) return null;

  let host = siteUrl;
  try {
    host = new URL(siteUrl).hostname.replace(/^www\./i, "");
  } catch {
    /* keep the raw URL as the label */
  }

  const candidates = logoCandidates(html ?? "", siteUrl);
  try {
    const origin = new URL(siteUrl).origin;
    for (const path of [
      "/apple-touch-icon.png",
      "/favicon.svg",
      "/favicon.ico",
    ]) {
      const url = `${origin}${path}`;
      if (candidates.some((candidate) => candidate.url === url)) continue;
      candidates.push({ url, kind: "icon", weight: 10 });
    }
  } catch {
    /* the URL already parsed above; nothing to add */
  }

  for (const candidate of candidates.slice(0, 8)) {
    if (
      await imageLoads(candidate.url, {
        allowSvg: true,
        minBytes: 600,
        maxBytes: 5_000_000,
      })
    ) {
      return { url: candidate.url, kind: candidate.kind, source: host };
    }
  }
  return null;
}

export async function collectSiteLogo(
  rawSiteUrl: string,
): Promise<LogoAsset | null> {
  const siteUrl = normalizeUrl(rawSiteUrl);
  if (!siteUrl) return null;
  return logoFromHtml(await fetchHtml(siteUrl), siteUrl);
}

/* ── Visual cues from the current site ────────────────────────────────────── */

const GENERIC_FAMILIES = new Set([
  "sans-serif",
  "serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-sans-serif",
  "ui-serif",
  "ui-monospace",
  "ui-rounded",
  "inherit",
  "initial",
  "unset",
  "revert",
  "revert-layer",
  "-apple-system",
  "blinkmacsystemfont",
  "arial",
  "helvetica",
  "helvetica neue",
  "verdana",
  "tahoma",
  "trebuchet ms",
  "times new roman",
  "courier new",
  "segoe ui",
  "noto color emoji",
  "apple color emoji",
  "segoe ui emoji",
  "emoji",
  "math",
]);

const SYSTEM_OR_NOISE_FAMILY =
  /^(sf ?mono|sf ?pro|sf ?ui|segoe ui|menlo|monaco|consolas|courier|lucida|calibri|cambria|candara|liberation|dejavu|nimbus|helvetica|arial|system-ui)|(symbol|emoji|icon|glyph|fallback)/i;

const SERIF_HINTS =
  /(serif|georgia|garamond|times|playfair|fraunces|lora|merriweather|cormorant|newsreader|spectral|crimson|alegreya|abril|bodoni|gloock|bitter|rufina|prata|dm serif|libre baskerville|source serif|instrument|domine|zilla|petrona|literata|rokkitt|arbutus|bree|gentium|vollkorn|cardo|gelasio|tiro)/i;

function hexChannels(hex: string): [number, number, number] | null {
  const clean = hex.replace(/^#/, "").toLowerCase();
  if (!/^[0-9a-f]{6}$/.test(clean)) return null;
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbHex(red: number, green: number, blue: number): string {
  const channel = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, "0");
  return `#${channel(red)}${channel(green)}${channel(blue)}`;
}

function normalizeHexColor(raw: string): string | null {
  const clean = raw.trim().replace(/^#/, "").toLowerCase();
  if (!/^[0-9a-f]{3,8}$/.test(clean)) return null;
  if (clean.length === 3) {
    return `#${clean
      .split("")
      .map((char) => char + char)
      .join("")}`;
  }
  if (clean.length !== 6) return null;
  return `#${clean}`;
}

function colorDistance(a: string, b: string): number {
  const left = hexChannels(a);
  const right = hexChannels(b);
  if (!left || !right) return 255;
  return Math.max(
    Math.abs(left[0] - right[0]),
    Math.abs(left[1] - right[1]),
    Math.abs(left[2] - right[2]),
  );
}

function designCss(html: string): string {
  const blocks = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(
    (match) => match[1].slice(0, 120_000),
  );
  const inline = [...html.matchAll(/\bstyle\s*=\s*["']([^"']*)["']/gi)].map(
    (match) => match[1],
  );
  return `${blocks.join("\n")}\n${inline.join(";\n")}`.slice(0, 260_000);
}

interface CssRule {
  selectors: string;
  body: string;
}

function cssRules(css: string): CssRule[] {
  const rules: CssRule[] = [];
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = match[1].trim();
    if (!selectors || selectors.startsWith("@")) continue;
    rules.push({ selectors, body: match[2] });
    if (rules.length >= 4_000) break;
  }
  return rules;
}

function cssColors(body: string): string[] {
  const colors: string[] = [];
  for (const match of body.matchAll(/#[0-9a-f]{3,8}\b/gi)) {
    const hex = normalizeHexColor(match[0]);
    if (hex) colors.push(hex);
  }
  for (const match of body.matchAll(
    /rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})/gi,
  )) {
    colors.push(rgbHex(Number(match[1]), Number(match[2]), Number(match[3])));
  }
  return colors;
}

function rankSiteColors(html: string, css: string): string[] {
  const scores = new Map<string, number>();
  const bump = (raw: string | null | undefined, weight: number) => {
    const hex = raw ? normalizeHexColor(raw) : null;
    if (!hex) return;
    for (const [kept, score] of scores) {
      if (colorDistance(kept, hex) <= 10) {
        scores.set(kept, score + weight);
        return;
      }
    }
    scores.set(hex, weight);
  };

  const themeTag = html.match(
    /<meta\b[^>]*name\s*=\s*["']theme-color["'][^>]*>/i,
  )?.[0];
  bump(themeTag ? tagAttribute(themeTag, "content") : null, 12);

  for (const color of cssColors(css)) bump(color, 1);

  for (const rule of cssRules(css)) {
    const colors = cssColors(rule.body);
    if (!colors.length) continue;
    const variables =
      /--[a-z0-9-]*(?:brand|primary|accent|secondary|theme|link|cta)[a-z0-9-]*\s*:/i.test(
        rule.body,
      );
    const pageish = /(^|,)\s*(?::root|html|body)\b/i.test(rule.selectors);
    const buttonish = /(\.btn|button\b|\.button)/i.test(rule.selectors);
    const headingish = /\bh[1-3]\b/i.test(rule.selectors);
    for (const color of colors) {
      if (variables) bump(color, 6);
      if (pageish) bump(color, 5);
      if (buttonish) bump(color, 4);
      if (headingish) bump(color, 2);
    }
  }

  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([hex]) => hex);
}

function firstFamily(value: string): string | null {
  const family = value
    .split(",")
    .map((part) =>
      part
        .trim()
        .replace(/^["']|["']$/g, "")
        .replace(/[);]+$/, "")
        .trim(),
    )
    .find(
      (part) =>
        part.length > 1 &&
        !part.includes("(") &&
        !part.includes(")") &&
        !part.startsWith("var(") &&
        !GENERIC_FAMILIES.has(part.toLowerCase()) &&
        !SYSTEM_OR_NOISE_FAMILY.test(part) &&
        !/^\d/.test(part),
    );
  return family ? family.slice(0, 40) : null;
}

function rankSiteFonts(
  html: string,
  css: string,
): { fonts: string[]; mood: StyleCues["mood"] } {
  const scores = new Map<string, { name: string; score: number }>();
  const bump = (name: string | null, weight: number) => {
    if (!name) return;
    const key = name.toLowerCase();
    const seen = scores.get(key);
    if (seen) seen.score += weight;
    else scores.set(key, { name, score: weight });
  };

  for (const match of html.matchAll(
    /fonts\.googleapis\.com\/(?:css2?|earlyaccess)\?([^"'>\s]+)/gi,
  )) {
    const params = new URLSearchParams(match[1].replace(/&amp;/g, "&"));
    for (const family of params.getAll("family")) {
      const name = family.split(":")[0].replace(/\+/g, " ").trim();
      bump(name ? name.slice(0, 40) : null, 8);
    }
  }

  for (const rule of cssRules(css)) {
    const match = rule.body.match(/font-family\s*:\s*([^;}]+)/i);
    if (!match) continue;
    const family = firstFamily(match[1]);
    if (!family) continue;
    const pageish = /(^|,)\s*(?::root|html|body)\b/i.test(rule.selectors);
    const headingish = /\bh[1-3]\b/i.test(rule.selectors);
    const variable = /--[a-z0-9-]*font[a-z0-9-]*\s*:/i.test(rule.body);
    bump(family, pageish ? 6 : headingish ? 5 : variable ? 4 : 1);
  }

  const fonts = [...scores.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.name);

  const serif = fonts.some((font) => SERIF_HINTS.test(font));
  const sans = fonts.some((font) => !SERIF_HINTS.test(font));
  return {
    fonts,
    mood: serif && sans ? "mixed" : serif ? "serif" : sans ? "sans" : null,
  };
}

function rankSiteCorners(
  html: string,
  css: string,
): StyleCues["corners"] {
  const buckets = { square: 0, soft: 0, round: 0 };
  const add = (raw: string, weight: number) => {
    const value = raw.trim().toLowerCase();
    if (!value) return;
    if (value.includes("%") || /(?:999|full)/.test(value)) {
      buckets.round += weight;
      return;
    }
    const px = Number.parseFloat(value);
    if (!Number.isFinite(px)) return;
    if (px <= 3) buckets.square += weight;
    else if (px <= 14) buckets.soft += weight;
    else buckets.round += weight;
  };

  for (const rule of cssRules(css)) {
    const match = rule.body.match(/border-radius\s*:\s*([^;}]+)/i);
    if (!match) continue;
    add(
      match[1].split(/\s+/)[0],
      /(\.btn|button\b|\.button)/i.test(rule.selectors) ? 3 : 1,
    );
  }

  const utility: Record<string, keyof typeof buckets> = {
    "rounded-none": "square",
    "rounded-sm": "square",
    rounded: "soft",
    "rounded-md": "soft",
    "rounded-lg": "soft",
    "rounded-xl": "soft",
    "rounded-2xl": "round",
    "rounded-3xl": "round",
    "rounded-full": "round",
  };
  for (const tag of html.match(/<(?:a|button)\b[^>]*>/gi) ?? []) {
    const className = tagAttribute(tag, "class") ?? "";
    for (const token of className.split(/\s+/)) {
      const bucket = utility[token.toLowerCase()];
      if (bucket) buckets[bucket] += 2;
    }
  }

  const best = (
    Object.entries(buckets) as [keyof typeof buckets, number][]
  ).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 0 ? best[0] : null;
}

function rankSiteButtons(html: string, css: string): StyleCues["buttons"] {
  let solid = 0;
  let outline = 0;

  for (const rule of cssRules(css)) {
    if (!/(\.btn|button\b|\.button|\bcta\b)/i.test(rule.selectors)) continue;
    const background =
      rule.body.match(/background(?:-color)?\s*:\s*([^;}]+)/i)?.[1] ?? "";
    const bordered = /border(?:-color|-width)?\s*:/i.test(rule.body);
    if (background && !/transparent|none|inherit|unset|initial/i.test(background)) {
      solid += 2;
    } else if (bordered) {
      outline += 2;
    }
  }
  for (const tag of html.match(/<(?:a|button)\b[^>]*>/gi) ?? []) {
    const className = (tagAttribute(tag, "class") ?? "").toLowerCase();
    const inline = tagAttribute(tag, "style") ?? "";
    const looksLikeButton =
      /(?:^|\s)(?:btn|button)(?:\s|$)/.test(className) ||
      /\bbg-/.test(className) ||
      /background/i.test(inline);
    if (!looksLikeButton) continue;
    const filled =
      /\bbg-(?!transparent)/.test(className) ||
      (/background/i.test(inline) && !/transparent/i.test(inline));
    const bordered = /\bborder(?:-\d|\b)/.test(className) || /border/i.test(inline);
    if (filled) solid += 1;
    else if (bordered) outline += 1;
  }
  if (!solid && !outline) return null;
  if (solid && outline) {
    const smaller = Math.min(solid, outline);
    const larger = Math.max(solid, outline);
    if (smaller / larger > 0.5) return "mixed";
  }
  return solid >= outline ? "solid" : "outline";
}

function rankUppercaseHeadings(html: string, css: string): boolean {
  for (const tag of html.match(/<h[1-3]\b[^>]*>/gi) ?? []) {
    if (
      /\buppercase\b/i.test(tagAttribute(tag, "class") ?? "") ||
      /text-transform\s*:\s*uppercase/i.test(tagAttribute(tag, "style") ?? "")
    ) {
      return true;
    }
  }
  return cssRules(css).some(
    (rule) =>
      /\bh[1-3]\b/i.test(rule.selectors) &&
      /text-transform\s*:\s*uppercase/i.test(rule.body),
  );
}

async function siteStylesheetText(
  html: string,
  baseUrl: string,
): Promise<string> {
  const hrefs: string[] = [];
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    const rel = (tagAttribute(tag, "rel") ?? "").toLowerCase();
    if (!rel.includes("stylesheet")) continue;
    const href = tagAttribute(tag, "href");
    if (!href) continue;
    try {
      const url = new URL(href, baseUrl);
      if (!/^https?:$/.test(url.protocol)) continue;
      hrefs.push(url.toString());
    } catch {
      /* skip malformed hrefs */
    }
    if (hrefs.length >= 2) break;
  }

  const texts = await Promise.all(
    hrefs.map(async (href) => {
      try {
        const response = await fetch(href, {
          headers: {
            "User-Agent": PAGE_USER_AGENT,
            Accept: "text/css,*/*;q=0.1",
          },
          signal: AbortSignal.timeout(6_000),
          cache: "no-store",
        });
        if (!response.ok) return "";
        if (!/text\/css/i.test(response.headers.get("content-type") ?? "")) {
          return "";
        }
        return (await response.text()).slice(0, 250_000);
      } catch {
        return "";
      }
    }),
  );
  return texts.join("\n");
}

async function styleFromHtml(
  html: string | null,
  rawSiteUrl: string,
): Promise<StyleCues | null> {
  const siteUrl = normalizeUrl(rawSiteUrl);
  if (!siteUrl || !html) return null;

  let host = siteUrl;
  try {
    host = new URL(siteUrl).hostname.replace(/^www\./i, "");
  } catch {
    /* keep the raw URL as the label */
  }

  const css = [designCss(html), await siteStylesheetText(html, siteUrl)].join(
    "\n",
  );
  const colors = rankSiteColors(html, css);
  const { fonts, mood } = rankSiteFonts(html, css);
  const corners = rankSiteCorners(html, css);
  const buttons = rankSiteButtons(html, css);
  const uppercaseHeadings = rankUppercaseHeadings(html, css);

  if (!colors.length && !fonts.length && !corners && !buttons) return null;

  return {
    colors,
    fonts,
    mood,
    corners,
    buttons,
    uppercaseHeadings,
    source: host,
  };
}

/** Read the visual language of the business's current site as loose cues. */
export async function collectSiteStyle(
  rawSiteUrl: string,
): Promise<StyleCues | null> {
  const siteUrl = normalizeUrl(rawSiteUrl);
  if (!siteUrl) return null;
  return styleFromHtml(await fetchHtml(siteUrl), siteUrl);
}

/**
 * One fetch gives both the business's own logo and the visual cues for the
 * replacement build, so the audited site is not hit twice for the same page.
 */
export async function collectSiteIdentity(
  rawSiteUrl: string,
): Promise<{ logo: LogoAsset | null; style: StyleCues | null }> {
  const siteUrl = normalizeUrl(rawSiteUrl);
  const html = siteUrl ? await fetchHtml(siteUrl) : null;
  const [logo, style] = await Promise.all([
    logoFromHtml(html, siteUrl),
    styleFromHtml(html, siteUrl),
  ]);
  return { logo, style };
}

/* ── Safe palette for the fallback template ───────────────────────────────── */

export interface SitePalette {
  page: string;
  paper: string;
  ink: string;
  accent: string;
}

const DEFAULT_SITE_PALETTE: SitePalette = {
  page: "#FBF8F1",
  paper: "#F7F2E7",
  ink: "#14231C",
  accent: "#C2603A",
};

function relativeLuminance(hex: string): number | null {
  const channels = hexChannels(hex);
  if (!channels) return null;
  const [red, green, blue] = channels.map((value) => {
    const channel = value / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : Math.pow((channel + 0.055) / 1.055, 2.4);
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function contrastRatio(a: string, b: string): number | null {
  const left = relativeLuminance(a);
  const right = relativeLuminance(b);
  if (left === null || right === null) return null;
  return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
}

function saturationOf(hex: string): number {
  const channels = hexChannels(hex);
  if (!channels) return 0;
  const max = Math.max(...channels);
  const min = Math.min(...channels);
  return max === 0 ? 0 : (max - min) / max;
}

/**
 * Turn extracted cues into a safe fallback palette. Every choice is checked
 * for contrast; anything that fails falls back to the template's defaults.
 */
export function sitePalette(cues: StyleCues | null): SitePalette {
  const measured = (cues?.colors ?? [])
    .map((hex) => ({ hex, lum: relativeLuminance(hex), sat: saturationOf(hex) }))
    .filter(
      (color): color is { hex: string; lum: number; sat: number } =>
        color.lum !== null,
    );
  if (!measured.length) return DEFAULT_SITE_PALETTE;

  const byLight = [...measured].sort((a, b) => b.lum - a.lum);
  const page =
    byLight.find((color) => color.lum >= 0.82)?.hex ?? DEFAULT_SITE_PALETTE.page;
  const ink =
    [...measured]
      .sort((a, b) => a.lum - b.lum)
      .find((color) => color.lum <= 0.08)?.hex ?? DEFAULT_SITE_PALETTE.ink;
  if ((contrastRatio(page, ink) ?? 0) < 7) return DEFAULT_SITE_PALETTE;

  const paperCue = byLight.find(
    (color) => color.hex !== page && color.hex !== ink && color.lum >= 0.55,
  );
  const paper =
    paperCue && (contrastRatio(paperCue.hex, ink) ?? 0) >= 7
      ? paperCue.hex
      : page;

  const accent =
    [...measured]
      .sort((a, b) => b.sat - a.sat)
      .find(
        (color) =>
          color.hex !== page &&
          color.hex !== ink &&
          color.hex !== paper &&
          color.sat >= 0.25 &&
          (contrastRatio(color.hex, page) ?? 0) >= 4.5,
      )?.hex ?? DEFAULT_SITE_PALETTE.accent;

  return { page, paper, ink, accent };
}
