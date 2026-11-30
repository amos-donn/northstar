import type {
  AuditInput,
  ClaimKind,
  ClaimLedger,
  ClaimRecord,
  PageClaimLedger,
  PageQuality,
  QualityCheck,
  QualityReport,
  SitePage,
} from "./types";

/**
 * Deterministic checks for generated pages. These are deliberately conservative:
 * anything that needs a rendered DOM is flagged for review rather than guessed.
 */

function attr(tag: string, name: string): string | null {
  const match = tag.match(
    new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"),
  );
  return match ? (match[1] ?? match[2] ?? match[3] ?? "") : null;
}

function stripTags(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function luminance(hex: string): number | null {
  const clean = hex.replace("#", "");
  if (!/^[0-9a-f]{3,8}$/i.test(clean) || clean.length === 4 || clean.length === 8) {
    return null;
  }
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((char) => char + char)
          .join("")
      : clean;
  const channels = [0, 2, 4].map((start) => {
    const value = parseInt(full.slice(start, start + 2), 16) / 255;
    return value <= 0.03928
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4);
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrast(a: string, b: string): number | null {
  const la = luminance(a);
  const lb = luminance(b);
  if (la === null || lb === null) return null;
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (light + 0.05) / (dark + 0.05);
}

function cssVariables(html: string): Map<string, string> {
  const variables = new Map<string, string>();
  for (const match of html.matchAll(/--([a-z0-9-]+)\s*:\s*(#[0-9a-f]{3,6})\b/gi)) {
    variables.set(match[1].toLowerCase(), match[2]);
  }
  return variables;
}

function contrastCheck(html: string): QualityCheck {
  const vars = cssVariables(html);
  const textKeys = [...vars.keys()].filter((key) =>
    /^(ink|text|body|copy|foreground|charcoal)$/.test(key) ||
    /(ink|text|foreground)$/.test(key),
  );
  const backgroundKeys = [...vars.keys()].filter((key) =>
    /^(paper|background|bg|surface|cream|bone|canvas|white)$/.test(key) ||
    /(paper|background|surface)$/.test(key),
  );

  for (const textKey of textKeys) {
    for (const backgroundKey of backgroundKeys) {
      if (textKey === backgroundKey) continue;
      const ratio = contrast(vars.get(textKey)!, vars.get(backgroundKey)!);
      if (ratio !== null) {
        return {
          id: "contrast",
          label: "Text contrast",
          status: ratio >= 4.5 ? "pass" : ratio >= 3 ? "warn" : "fail",
          detail: `--${textKey} on --${backgroundKey} is ${ratio.toFixed(2)}:1${
            ratio >= 4.5 ? "" : " (aim for 4.5:1)"
          }.`,
        };
      }
    }
  }

  return {
    id: "contrast",
    label: "Text contrast",
    status: "warn",
    detail: "No ink/paper CSS variables were found; check contrast visually.",
  };
}

export function autoFixHtml(html: string): { html: string; fixes: string[] } {
  const fixes: string[] = [];
  let output = html;

  if (/<html\b/i.test(output) && !/<html\b[^>]*\blang\s*=/i.test(output)) {
    output = output.replace(/<html\b([^>]*)>/i, `<html$1 lang="en">`);
    fixes.push("Added the missing page language.");
  }

  if (
    /<head\b/i.test(output) &&
    !/<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(output)
  ) {
    output = output.replace(
      /<head\b([^>]*)>/i,
      `<head$1>\n<meta name="viewport" content="width=device-width, initial-scale=1">`,
    );
    fixes.push("Added the missing mobile viewport.");
  }

  let imageIndex = 0;
  output = output.replace(/<img\b[^>]*>/gi, (tag) => {
    if (imageIndex >= 1 && !/\bloading\s*=/i.test(tag)) {
      tag = tag.replace(/<img\b/i, '<img loading="lazy"');
    }
    if (!/\bdecoding\s*=/i.test(tag)) {
      tag = tag.replace(/<img\b/i, '<img decoding="async"');
    }
    imageIndex += 1;
    return tag;
  });
  if (imageIndex > 1) fixes.push("Lazy-loaded images below the first one.");

  output = output.replace(/<a\b[^>]*>/gi, (tag) => {
    if (/\btarget\s*=\s*["']_blank["']/i.test(tag) && !/\brel\s*=/i.test(tag)) {
      fixes.push('Added rel="noopener noreferrer" to external links.');
      return tag.replace(/\s*\/?>$/, ' rel="noopener noreferrer">');
    }
    if (/\btarget\s*=\s*["']_blank["']/i.test(tag)) {
      const rel = attr(tag, "rel") ?? "";
      if (!/noopener/i.test(rel)) {
        return tag.replace(/\brel\s*=\s*["'][^"']*["']/i, 'rel="noopener noreferrer"');
      }
    }
    return tag;
  });

  return { html: output, fixes: [...new Set(fixes)] };
}

function designTellsCheck(html: string): QualityCheck {
  const tells: string[] = [];
  if (
    /bg-(?:linear|radial|conic)-|bg-gradient-to-/i.test(html) &&
    /(?:violet|purple|fuchsia|indigo)-\d{2,3}/i.test(html)
  ) {
    tells.push("violet or indigo gradient");
  }
  if (/\bbackdrop-blur/i.test(html)) tells.push("glass blur");
  if (
    /<h[1-3]\b[^>]*>[^<]{0,140}[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(
      html,
    )
  ) {
    tells.push("emoji in a heading");
  }
  return tells.length
    ? {
        id: "design",
        label: "Design originality",
        status: "warn",
        detail: `Generated-page tells: ${tells.join(", ")}. Replace them with the business's own palette, type and shapes.`,
      }
    : {
        id: "design",
        label: "Design originality",
        status: "pass",
        detail: "No default AI visual tells detected.",
      };
}

export function auditHtml(
  html: string,
  filename: string,
  label: string,
): PageQuality {
  const checks: QualityCheck[] = [];
  const add = (
    id: string,
    checkLabel: string,
    status: QualityCheck["status"],
    detail: string,
  ) => checks.push({ id, label: checkLabel, status, detail });

  add(
    "doctype",
    "Document structure",
    /^\s*<!doctype html>/i.test(html) && /<\/html>\s*$/i.test(html)
      ? "pass"
      : "fail",
    /^\s*<!doctype html>/i.test(html) && /<\/html>\s*$/i.test(html)
      ? "Complete HTML document."
      : "Missing a doctype or closing html tag.",
  );

  const lang = /<html\b[^>]*\blang\s*=\s*["'][a-z-]+["']/i.test(html);
  add("lang", "Page language", lang ? "pass" : "fail", lang ? "lang is set." : "The html tag has no lang.");

  add(
    "viewport",
    "Mobile viewport",
    /<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(html) ? "pass" : "fail",
    /<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(html)
      ? "Viewport is set."
      : "No viewport meta tag.",
  );

  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "";
  add(
    "title",
    "Page title",
    title.length >= 12 ? "pass" : "fail",
    title ? `“${stripTags(title).slice(0, 80)}”` : "No title tag.",
  );

  const h1s = [...html.matchAll(/<h1\b/gi)].length;
  add(
    "h1",
    "One H1",
    h1s === 1 ? "pass" : "fail",
    `${h1s} H1 element${h1s === 1 ? "" : "s"} on the page.`,
  );

  const images = [...html.matchAll(/<img\b[^>]*>/gi)].map((match) => match[0]);
  const missingAlt = images.filter((tag) => attr(tag, "alt") === null).length;
  add(
    "alt",
    "Image alt text",
    images.length === 0 || missingAlt === 0 ? "pass" : "fail",
    images.length === 0
      ? "No images on this page."
      : missingAlt
        ? `${missingAlt} image${missingAlt === 1 ? "" : "s"} have no alt attribute.`
        : "Every image has an alt attribute.",
  );

  const emptyAlts = images.filter((tag) => attr(tag, "alt") === "").length;
  if (emptyAlts) {
    add(
      "alt-review",
      "Decorative alt review",
      "warn",
      `${emptyAlts} image${emptyAlts === 1 ? "" : "s"} use empty alt; confirm they are decorative.`,
    );
  }

  const missingSize = images.filter(
    (tag) =>
      !/\bwidth\s*=/i.test(tag) &&
      !/\bheight\s*=/i.test(tag) &&
      !/\baspect-ratio\s*:/i.test(tag),
  ).length;
  add(
    "image-size",
    "Image layout stability",
    images.length === 0 || missingSize === 0 ? "pass" : "warn",
    images.length === 0
      ? "No images to reserve space for."
      : missingSize
        ? `${missingSize} image${missingSize === 1 ? "" : "s"} lack width/height or an aspect ratio.`
        : "Images reserve space.",
  );

  const emptyLinks = [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].filter(
    (match) => {
      const inner = stripTags(match[1]);
      return !inner && !/<(?:img|svg|i)\b/i.test(match[1]) && attr(match[0], "aria-label") === null;
    },
  ).length;
  add(
    "link-names",
    "Link names",
    emptyLinks === 0 ? "pass" : "warn",
    emptyLinks
      ? `${emptyLinks} link${emptyLinks === 1 ? "" : "s"} have no readable text or aria-label.`
      : "Links have accessible text.",
  );

  const emptyButtons = [...html.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/gi)].filter(
    (match) =>
      !stripTags(match[1]) &&
      !/<(?:img|svg|i)\b/i.test(match[1]) &&
      attr(match[0], "aria-label") === null,
  ).length;
  add(
    "button-names",
    "Button names",
    emptyButtons === 0 ? "pass" : "warn",
    emptyButtons
      ? `${emptyButtons} button${emptyButtons === 1 ? "" : "s"} have no label.`
      : "Buttons have accessible labels.",
  );

  const inputs = [...html.matchAll(/<(input|select|textarea)\b[^>]*>/gi)].filter(
    (match) => !/type\s*=\s*["'](?:hidden|submit|button|reset)["']/i.test(match[0]),
  );
  const unlabeled = inputs.filter((match) => {
    if (attr(match[0], "aria-label") || attr(match[0], "aria-labelledby")) return false;
    const id = attr(match[0], "id");
    return !(id && new RegExp(`<label\\b[^>]*\\bfor\\s*=\\s*["']${id}["']`, "i").test(html));
  }).length;
  add(
    "form-labels",
    "Form labels",
    inputs.length === 0 || unlabeled === 0 ? "pass" : "warn",
    inputs.length === 0
      ? "No form fields."
      : unlabeled
        ? `${unlabeled} field${unlabeled === 1 ? "" : "s"} lack a label or aria-label.`
        : "Fields are labeled.",
  );

  const insecureBlank = [...html.matchAll(/<a\b[^>]*>/gi)].filter(
    (match) =>
      /\btarget\s*=\s*["']_blank["']/i.test(match[0]) &&
      !/noopener/i.test(attr(match[0], "rel") ?? ""),
  ).length;
  add(
    "external-links",
    "External link safety",
    insecureBlank === 0 ? "pass" : "warn",
    insecureBlank
      ? `${insecureBlank} new-tab link${insecureBlank === 1 ? "" : "s"} missing noopener.`
      : "New-tab links are safe.",
  );

  const deadLinks = [...html.matchAll(/<a\b[^>]*href\s*=\s*["']#["']/gi)].length;
  add(
    "dead-links",
    "Dead links",
    deadLinks === 0 ? "pass" : "warn",
    deadLinks ? `${deadLinks} link${deadLinks === 1 ? "" : "s"} point at href="#"` : "No placeholder links.",
  );

  const animated = /@keyframes|animation\s*:|transition\s*:/i.test(html);
  const reduced = /prefers-reduced-motion/i.test(html);
  add(
    "motion",
    "Reduced motion",
    !animated || reduced ? "pass" : "warn",
    !animated
      ? "No motion to disable."
      : reduced
        ? "A reduced-motion fallback is present."
        : "Motion is used without a prefers-reduced-motion fallback.",
  );

  const hasDescription = /<meta\b[^>]*name\s*=\s*["']description["']/i.test(html);
  add(
    "description",
    "Meta description",
    hasDescription ? "pass" : "warn",
    hasDescription ? "A description is present." : "No meta description.",
  );

  const hasCanonical = /<link\b[^>]*rel\s*=\s*["'][^"']*canonical/i.test(html);
  add(
    "canonical",
    "Canonical URL",
    hasCanonical ? "pass" : "warn",
    hasCanonical ? "A canonical link is present." : "No canonical link.",
  );

  checks.push(contrastCheck(html));
  checks.push(designTellsCheck(html));

  return { filename, label, checks, fixes: [] };
}

export function auditPages(pages: SitePage[]): QualityReport {
  const audited = pages.map((page) => auditHtml(page.html, page.filename, page.label));
  let passed = 0;
  let warnings = 0;
  let failed = 0;
  for (const page of audited) {
    for (const check of page.checks) {
      if (check.status === "pass") passed += 1;
      else if (check.status === "warn") warnings += 1;
      else failed += 1;
    }
  }
  return { pages: audited, passed, warnings, failed };
}

/* ── Factual claim ledger ─────────────────────────────────────────────────── */

/**
 * The ledger is deliberately conservative. It extracts the facts a generated
 * page can get wrong in a costly way, then looks for each one in the same raw
 * evidence the writer was given. A missing match is reported as unverified,
 * never as proof that the claim is false.
 */

export interface ClaimEvidence {
  input: Pick<AuditInput, "businessName" | "town" | "websiteUrl">;
  siteText?: string;
  digest?: string;
}

const SOURCE_OLD_SITE = "Old site";
const SOURCE_PUBLIC_EVIDENCE = "Public evidence";
const SOURCE_OWNER_INPUT = "Owner input";

interface ClaimCorpus {
  input: string;
  oldSite: string;
  publicEvidence: string;
  oldSiteLower: string;
  publicEvidenceLower: string;
  oldSiteKey: string;
  publicEvidenceKey: string;
  inputKey: string;
  oldSiteLines: string[];
  publicEvidenceLines: string[];
  oldSiteDigits: string;
  publicEvidenceDigits: string;
  oldSiteAddressTokens: Set<string>;
  publicEvidenceAddressTokens: Set<string>;
  inputAddressTokens: Set<string>;
  oldSiteContentTokens: Set<string>;
  publicEvidenceContentTokens: Set<string>;
  inputContentTokens: Set<string>;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeEntities(value: string): string {
  return value.replace(
    /&(#x?[0-9a-f]+|[a-z]+);/gi,
    (match, body: string) => {
      if (body.startsWith("#")) {
        const hex = body[1]?.toLowerCase() === "x";
        const code = Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10);
        if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return match;
        try {
          return String.fromCodePoint(code);
        } catch {
          return match;
        }
      }
      return NAMED_ENTITIES[body.toLowerCase()] ?? match;
    },
  );
}

function claimText(value: string): string {
  return decodeEntities(value)
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function matchText(value: string): string {
  return claimText(value).toLowerCase().replace(/\s+/g, " ").trim();
}

function quoteKey(value: string): string {
  return matchText(value)
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function visibleLines(html: string): string[] {
  const text = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, " ")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(
      /<\/(?:p|li|div|section|article|main|header|footer|aside|h[1-6]|tr|td|th|address|blockquote|figure|figcaption|dd|dt|ul|ol|dl)>/gi,
      "\n",
    )
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  return decodeEntities(text)
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function evidenceLines(value?: string): string[] {
  if (!value) return [];
  return decodeEntities(value)
    .replace(/\r/g, "")
    .split(/\n+/)
    .map((line) => line.replace(/[#*_>`]+/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function digitString(value: string): string {
  return value.replace(/\D/g, "");
}

function stripContact(value: string): string {
  return value
    .replace(/\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, " ")
    .replace(/\S+@\S+\.\S+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildCorpus(evidence: ClaimEvidence): ClaimCorpus {
  const oldSite = evidence.siteText ?? "";
  const publicEvidence = evidence.digest ?? "";
  const input = [
    evidence.input.businessName,
    evidence.input.town,
    evidence.input.websiteUrl ?? "",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    input,
    oldSite,
    publicEvidence,
    oldSiteLower: oldSite.toLowerCase(),
    publicEvidenceLower: publicEvidence.toLowerCase(),
    oldSiteKey: quoteKey(oldSite),
    publicEvidenceKey: quoteKey(publicEvidence),
    inputKey: quoteKey(input),
    oldSiteLines: evidenceLines(oldSite),
    publicEvidenceLines: evidenceLines(publicEvidence),
    oldSiteDigits: digitString(oldSite),
    publicEvidenceDigits: digitString(publicEvidence),
    oldSiteAddressTokens: new Set(addressTokens(oldSite)),
    publicEvidenceAddressTokens: new Set(addressTokens(publicEvidence)),
    inputAddressTokens: new Set(addressTokens(input)),
    oldSiteContentTokens: new Set(contentTokens(oldSite)),
    publicEvidenceContentTokens: new Set(contentTokens(publicEvidence)),
    inputContentTokens: new Set(contentTokens(input)),
  };
}

function makeClaim(
  kind: ClaimKind,
  text: string,
  source: string | null,
  note?: string,
): ClaimRecord {
  return {
    kind,
    text: claimText(text),
    status: source ? "verified" : "unverified",
    ...(source ? { source } : {}),
    ...(!source && note ? { note } : {}),
  };
}

/* Phone numbers */

function formatPhone(digits: string): string {
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function nationalDigits(value: string): string {
  const digits = digitString(value);
  return digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
}

function extractPhones(
  html: string,
  text: string,
): { text: string; digits: string }[] {
  const candidates: string[] = [];
  for (const match of html.matchAll(/href\s*=\s*["']tel:([^"']+)["']/gi)) {
    try {
      candidates.push(decodeURIComponent(match[1]));
    } catch {
      candidates.push(match[1]);
    }
  }
  for (const match of text.match(
    /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g,
  ) ?? []) {
    candidates.push(match);
  }

  const seen = new Set<string>();
  const result: { text: string; digits: string }[] = [];
  for (const raw of candidates) {
    const digits = nationalDigits(raw);
    if (digits.length !== 10 || seen.has(digits)) continue;
    seen.add(digits);
    result.push({ text: formatPhone(digits), digits });
  }
  return result;
}

/* Email addresses */

function extractEmails(html: string, text: string): string[] {
  const candidates: string[] = [];
  for (const match of html.matchAll(/href\s*=\s*["']mailto:([^"']+)["']/gi)) {
    let raw = match[1];
    const query = raw.indexOf("?");
    if (query !== -1) raw = raw.slice(0, query);
    try {
      candidates.push(decodeURIComponent(raw));
    } catch {
      candidates.push(raw);
    }
  }
  for (const match of text.match(
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  ) ?? []) {
    candidates.push(match);
  }

  const seen = new Set<string>();
  for (const raw of candidates) {
    const email = raw.trim().toLowerCase();
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) continue;
    seen.add(email);
  }
  return [...seen];
}

/* Postal addresses */

const STREET_ADDRESS =
  /\b(?:P\.?O\.?\s+Box\s+\d+|\d{1,6}\s+(?:[NSEW]\.?\s+)?[A-Za-z0-9.'-]+(?:\s+[A-Za-z0-9.'-]+){0,5}\s+(?:Street|St\.?|Avenue|Ave\.?|Road|Rd\.?|Route|Rt\.?|Lane|Ln\.?|Drive|Dr\.?|Boulevard|Blvd\.?|Highway|Hwy\.?|Way|Court|Ct\.?|Place|Pl\.?|Square|Sq\.?|Pike|Turnpike)\b)/i;

const STREET_SYNONYMS: Record<string, string> = {
  st: "street",
  str: "street",
  ave: "avenue",
  av: "avenue",
  rd: "road",
  blvd: "boulevard",
  dr: "drive",
  ln: "lane",
  ct: "court",
  pl: "place",
  sq: "square",
  hwy: "highway",
  rt: "route",
  rte: "route",
  pkwy: "parkway",
  ter: "terrace",
  cir: "circle",
  n: "north",
  s: "south",
  e: "east",
  w: "west",
};

const ADDRESS_TOKEN_STOP = new Set([
  "the",
  "and",
  "for",
  "with",
  "usa",
  "vermont",
]);

function looksLikeAddress(value: string): boolean {
  return STREET_ADDRESS.test(value);
}

function addressTokens(value: string): string[] {
  return matchText(value)
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .map((token) => STREET_SYNONYMS[token] ?? token)
    .filter(Boolean);
}

function extractAddresses(html: string, lines: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const push = (raw: string) => {
    const text = claimText(stripContact(raw)).slice(0, 200);
    if (!looksLikeAddress(text)) return;
    const key = quoteKey(text);
    if (!key || seen.has(key)) return;
    seen.add(key);
    result.push(text);
  };

  for (const match of html.matchAll(/<address\b[^>]*>([\s\S]*?)<\/address>/gi)) {
    const inner = visibleLines(match[1]);
    if (inner.length) push(inner.join(", "));
    for (const line of inner) push(line);
  }
  for (const line of lines) {
    if (line.length <= 220) push(line);
  }
  return result.slice(0, 4);
}

function addressMatches(claim: string, tokens: Set<string>): boolean {
  const claimTokens = addressTokens(claim);
  const numbers = claimTokens.filter((token) => /^\d+$/.test(token));
  if (numbers.length && !numbers.every((number) => tokens.has(number))) {
    return false;
  }
  const meaningful = claimTokens.filter(
    (token) => token.length >= 3 && !ADDRESS_TOKEN_STOP.has(token),
  );
  if (!meaningful.length) return false;
  const matched = meaningful.filter((token) => tokens.has(token)).length;
  return matched / meaningful.length >= 0.75;
}

/* Hours */

function dayTokens(value: string): string[] {
  const found =
    value.match(/\b(mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/gi) ??
    [];
  const result: string[] = [];
  for (const raw of found) {
    const token = raw.toLowerCase().slice(0, 3);
    if (!result.includes(token)) result.push(token);
  }
  return result;
}

function hourNumbers(value: string): number[] {
  const result: number[] = [];
  for (const match of value.matchAll(
    /\b(\d{1,2})(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?\b/gi,
  )) {
    const index = match.index ?? 0;
    const around = value.slice(
      Math.max(0, index - 4),
      Math.min(value.length, index + match[0].length + 4),
    );
    if (!/(?::\d{2}|a\.?m|p\.?m|\d\s*[-–—to]\s*\d)/i.test(around)) {
      continue;
    }
    const hour = Number.parseInt(match[1], 10);
    if (hour >= 0 && hour <= 23 && !result.includes(hour)) result.push(hour);
  }
  return result;
}

function hourClaimSegments(line: string): string[] {
  const cleaned = stripContact(line);
  if (
    !/\b(?:mon|tue|wed|thu|fri|sat|sun)/i.test(cleaned) &&
    !/\b(?:open daily|open 7 days|open seven days|7 days a week|seven days a week)\b/i.test(
      cleaned,
    )
  ) {
    return [];
  }
  if (!/(?::\d{2}|a\.?m|p\.?m|\d{1,2}\s*[-–—to]\s*\d{1,2})/i.test(cleaned)) {
    return [];
  }

  const parts = cleaned
    .split(/\s*[·|;•]\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  const candidates = parts.length > 1 ? parts : [cleaned];
  return candidates.filter(
    (part) =>
      (/\b(?:mon|tue|wed|thu|fri|sat|sun)/i.test(part) ||
        /\b(?:open daily|open 7 days|open seven days|7 days a week|seven days a week)\b/i.test(
          part,
        )) &&
      /(?::\d{2}|a\.?m|p\.?m|\d{1,2}\s*[-–—to]\s*\d{1,2})/i.test(part),
  );
}

function extractHours(lines: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const line of lines) {
    if (line.length > 240) continue;
    for (const segment of hourClaimSegments(line)) {
      const text = segment.trim();
      if (text.length < 5 || text.length > 140) continue;
      const key = quoteKey(text);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      result.push(text);
      if (result.length >= 6) return result;
    }
  }
  return result;
}

function hoursMatch(claim: string, lines: string[]): boolean {
  const days = dayTokens(claim);
  const hours = hourNumbers(claim);
  if (!hours.length) return false;

  const matchesLine = (line: string) => {
    const lineHours = new Set(hourNumbers(line));
    const matched = hours.filter((hour) => lineHours.has(hour)).length;
    if (matched / hours.length < 0.8) return false;
    if (days.length) {
      const lineDays = new Set(dayTokens(line));
      return days.every((day) => lineDays.has(day));
    }
    return (
      /\b(?:open daily|open 7 days|open seven days|7 days a week|seven days a week|daily)\b/i.test(
        line,
      ) ||
      ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].every((day) =>
        dayTokens(line).includes(day),
      )
    );
  };

  return lines.some(matchesLine);
}

/* Review quotes */

function reviewMatches(quote: string, evidenceKey: string): boolean {
  const key = quoteKey(quote);
  return key.length >= 20 && evidenceKey.includes(key);
}

function extractReviews(html: string, lines: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const push = (raw: string) => {
    const text = claimText(raw);
    if (text.length < 25 || text.length > 400) return;
    if (text.split(/\s+/).length < 5) return;
    const key = quoteKey(text);
    if (!key || seen.has(key)) return;
    seen.add(key);
    result.push(text);
  };
  const pushBlock = (raw: string) => {
    const quoted = raw.match(/[“"]([^”"]{25,400})[”"]/);
    push(quoted ? quoted[1] : raw);
  };

  for (const match of html.matchAll(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi)) {
    pushBlock(match[1].replace(/<[^>]+>/g, " "));
  }
  for (const match of html.matchAll(/<q\b[^>]*>([\s\S]*?)<\/q>/gi)) {
    push(match[1].replace(/<[^>]+>/g, " "));
  }
  for (const match of html.matchAll(
    /<(?:section|div|article|figure|aside)\b[^>]*(?:class|id)\s*=\s*["'][^"']*(?:review|testimonial|quote|proof|praise)[^"']*["'][^>]*>([\s\S]*?)<\/(?:section|div|article|figure|aside)>/gi,
  )) {
    for (const quote of match[1].matchAll(/[“"]([^”"]{25,400})[”"]/g)) {
      push(quote[1]);
    }
  }
  for (const line of lines) {
    for (const quote of line.matchAll(/[“"]([^”"]{30,400})[”"]/g)) {
      push(quote[1]);
    }
  }
  return result.slice(0, 4);
}

/* Service and offering names */

const SERVICE_HEADING =
  /\b(?:services?|what we do|what we offer|offerings?|menu|products?|treatments?|rooms?|practice areas?|specialties|our work)\b/i;

const SERVICE_STOP =
  /^(?:services?|what we do|what we offer|offerings?|menu|products?|treatments?|rooms?|our work|learn more|read more|view|see|call|visit|contact|about|hours|home|book|reserve|order|shop|directions|get directions|back to top|skip to content|close|open menu|our story|meet the team|visit us|find us|get in touch|contact us|reviews?|what customers say|our location|plan your visit|see the menu|view menu|order online)$/i;

const SERVICE_STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "our",
  "your",
  "you",
  "are",
  "from",
  "that",
  "this",
  "all",
  "new",
  "local",
  "small",
  "business",
  "service",
  "services",
]);

function singularize(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith("ies") && token.length > 4) {
    return `${token.slice(0, -3)}y`;
  }
  if (/(?:ses|xes|zes|ches|shes)$/.test(token)) return token.slice(0, -2);
  if (token.endsWith("s") && !token.endsWith("ss")) return token.slice(0, -1);
  return token;
}

function contentTokens(value: string): string[] {
  return matchText(value)
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .map(singularize)
    .filter((token) => token.length >= 3 && !SERVICE_STOP_WORDS.has(token));
}

function serviceMatches(
  claim: string,
  tokens: Set<string>,
  evidenceKey: string,
): boolean {
  const key = quoteKey(claim);
  if (key && evidenceKey.includes(key)) return true;
  const claimTokens = contentTokens(claim);
  if (!claimTokens.length) return false;
  const matched = claimTokens.filter((token) => tokens.has(token)).length;
  if (claimTokens.length === 1) return matched === 1;
  return matched >= Math.max(2, Math.ceil(claimTokens.length * 0.7));
}

function extractServices(html: string): string[] {
  const headings = [...html.matchAll(/<h[2-4]\b[^>]*>([\s\S]*?)<\/h[2-4]>/gi)].map(
    (match) => ({
      end: (match.index ?? 0) + match[0].length,
      text: claimText(match[1].replace(/<[^>]+>/g, " ")),
    }),
  );
  const heading = headings.find((item) => SERVICE_HEADING.test(item.text));
  if (!heading) return [];

  const sectionHtml = html.slice(heading.end, heading.end + 6000);
  const seen = new Set<string>();
  const result: string[] = [];
  const push = (raw: string) => {
    const text = claimText(raw.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    if (text.length < 3 || text.length > 80) return;
    if (text.split(/\s+/).length > 12) return;
    if (SERVICE_STOP.test(text)) return;
    if (/[.!?]$/.test(text)) return;
    const key = quoteKey(text);
    if (!key || seen.has(key)) return;
    seen.add(key);
    result.push(text);
  };

  for (const match of sectionHtml.matchAll(
    /<(h[2-4]|li|dt)\b[^>]*>([\s\S]*?)<\/\1>/gi,
  )) {
    push(match[2]);
    if (result.length >= 8) break;
  }
  if (result.length < 8) {
    for (const match of sectionHtml.matchAll(
      /<(p|span|div)\b[^>]*(?:class|id)\s*=\s*["'][^"']*(?:service|offering|product|menu|item|card)[^"']*["'][^>]*>([\s\S]*?)<\/\1>/gi,
    )) {
      push(match[2]);
      if (result.length >= 8) break;
    }
  }
  return result;
}

/* Ledger */

function extractClaims(html: string, corpus: ClaimCorpus): ClaimRecord[] {
  const lines = visibleLines(html);
  const text = lines.join(" ");
  const claims: ClaimRecord[] = [];
  const seen = new Set<string>();
  const add = (record: ClaimRecord) => {
    const key = `${record.kind}:${quoteKey(record.text)}`;
    if (key === `${record.kind}:` || seen.has(key)) return;
    seen.add(key);
    claims.push(record);
  };

  for (const phone of extractPhones(html, text)) {
    const source = corpus.oldSiteDigits.includes(phone.digits)
      ? SOURCE_OLD_SITE
      : corpus.publicEvidenceDigits.includes(phone.digits)
        ? SOURCE_PUBLIC_EVIDENCE
        : null;
    add(
      makeClaim(
        "phone",
        phone.text,
        source,
        "No matching phone number was found in the saved site text or research.",
      ),
    );
  }

  for (const email of extractEmails(html, text)) {
    const source = corpus.oldSiteLower.includes(email)
      ? SOURCE_OLD_SITE
      : corpus.publicEvidenceLower.includes(email)
        ? SOURCE_PUBLIC_EVIDENCE
        : null;
    add(
      makeClaim(
        "email",
        email,
        source,
        "No matching email address was found in the saved site text or research.",
      ),
    );
  }

  for (const address of extractAddresses(html, lines)) {
    const source = addressMatches(address, corpus.oldSiteAddressTokens)
      ? SOURCE_OLD_SITE
      : addressMatches(address, corpus.publicEvidenceAddressTokens)
        ? SOURCE_PUBLIC_EVIDENCE
        : addressMatches(address, corpus.inputAddressTokens)
          ? SOURCE_OWNER_INPUT
          : null;
    add(
      makeClaim(
        "address",
        address,
        source,
        "No matching address was found in the saved site text or research.",
      ),
    );
  }

  for (const hours of extractHours(lines)) {
    const source = hoursMatch(hours, corpus.oldSiteLines)
      ? SOURCE_OLD_SITE
      : hoursMatch(hours, corpus.publicEvidenceLines)
        ? SOURCE_PUBLIC_EVIDENCE
        : null;
    add(
      makeClaim(
        "hours",
        hours,
        source,
        "These hours were not found in the saved site text or research; confirm them before publishing.",
      ),
    );
  }

  for (const quote of extractReviews(html, lines)) {
    const source = reviewMatches(quote, corpus.oldSiteKey)
      ? SOURCE_OLD_SITE
      : reviewMatches(quote, corpus.publicEvidenceKey)
        ? SOURCE_PUBLIC_EVIDENCE
        : null;
    add(
      makeClaim(
        "review",
        quote,
        source,
        "Exact quote not found in the saved site text or research. Remove it or use the verified wording.",
      ),
    );
  }

  for (const service of extractServices(html)) {
    const source = serviceMatches(
      service,
      corpus.oldSiteContentTokens,
      corpus.oldSiteKey,
    )
      ? SOURCE_OLD_SITE
      : serviceMatches(
            service,
            corpus.publicEvidenceContentTokens,
            corpus.publicEvidenceKey,
          )
        ? SOURCE_PUBLIC_EVIDENCE
        : serviceMatches(service, corpus.inputContentTokens, corpus.inputKey)
          ? SOURCE_OWNER_INPUT
          : null;
    add(
      makeClaim(
        "service",
        service,
        source,
        "Service name was not found in the saved site text or research; confirm it is a real offering.",
      ),
    );
  }

  const kindOrder: ClaimKind[] = [
    "phone",
    "email",
    "address",
    "hours",
    "review",
    "service",
  ];
  return claims
    .sort((a, b) => kindOrder.indexOf(a.kind) - kindOrder.indexOf(b.kind))
    .slice(0, 24);
}

export function buildClaimLedger(
  pages: SitePage[],
  evidence: ClaimEvidence,
): ClaimLedger {
  const corpus = buildCorpus(evidence);
  const pageLedgers: PageClaimLedger[] = pages.map((page) => {
    const claims = extractClaims(page.html, corpus);
    return {
      filename: page.filename,
      label: page.label,
      claims,
      verified: claims.filter((claim) => claim.status === "verified").length,
      unverified: claims.filter((claim) => claim.status === "unverified").length,
    };
  });

  const unique = new Map<string, ClaimRecord>();
  for (const page of pageLedgers) {
    for (const claim of page.claims) {
      const key = `${claim.kind}:${quoteKey(claim.text)}`;
      if (!unique.has(key)) unique.set(key, claim);
    }
  }
  const all = [...unique.values()];
  return {
    pages: pageLedgers,
    verified: all.filter((claim) => claim.status === "verified").length,
    unverified: all.filter((claim) => claim.status === "unverified").length,
  };
}
