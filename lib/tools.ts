import type { LogoAsset, SiteImage } from "./types";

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
export async function collectSiteLogo(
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

  const candidates = logoCandidates((await fetchHtml(siteUrl)) ?? "", siteUrl);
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
