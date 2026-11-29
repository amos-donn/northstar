import type {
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
