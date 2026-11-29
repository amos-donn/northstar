function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * A real Google Maps embed for the visit section. It renders in a normal tab
 * and in the downloaded file; inside Northstar's sandboxed preview the map
 * frame is blocked, which is why the preview offers "open in a new tab".
 */
export function renderGoogleMap({
  query,
  label,
}: {
  query: string;
  label: string;
}): string {
  const src = `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed&z=16`;
  return `<div style="position:relative;overflow:hidden;border-radius:20px;border:1px solid rgba(17,24,39,.14);background:#E9E4D8;height:clamp(260px,38vw,360px);margin-top:20px">
  <iframe src="${escapeAttr(src)}" title="Map to ${escapeAttr(label)}" width="100%" height="100%" style="border:0;display:block" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
</div>`;
}

/** Swap the marker comment for the real map, or append it before the footer. */
export function installMap(html: string, block: string): string {
  const marker = /<!--\s*NORTHSTAR_MAP\s*-->/gi;
  if (!block) return html.replace(marker, "");
  if (/<!--\s*NORTHSTAR_MAP\s*-->/i.test(html)) return html.replace(marker, block);

  const wrapped = `<div style="max-width:1120px;margin:32px auto 48px;padding:0 20px">${block}</div>`;
  const footer = html.search(/<footer\b/i);
  if (footer !== -1) {
    return `${html.slice(0, footer)}${wrapped}\n${html.slice(footer)}`;
  }
  return html.replace(/<\/body>/i, `${wrapped}\n</body>`);
}

/**
 * A build renders inside a srcDoc iframe, where relative URLs resolve against
 * the Northstar app. Even a fragment such as #visit resolves to the app URL, so
 * a nav click would replace the preview with the app itself.
 *
 * This rewrites page links to on-page anchors, forces external links into a new
 * tab, and intercepts anchor clicks so navigation scrolls instead.
 */
export function hardenSiteLinks(html: string, pageNames: string[] = []): string {
  const ids = new Set<string>();
  for (const match of html.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)) {
    ids.add(match[1]);
  }

  const withLinks = html.replace(/<a\b([^>]*)>/gi, (tag, rawAttrs: string) => {
    const hrefMatch = rawAttrs.match(/\bhref\s*=\s*("([^"]*)"|'([^']*)')/i);
    if (!hrefMatch) return tag;

    const href = (hrefMatch[2] ?? hrefMatch[3] ?? "").trim();
    const setHref = (next: string) =>
      rawAttrs.replace(hrefMatch[0], `href="${next}"`);

    if (!href || href === "#") {
      return `<a${setHref("#")} data-inert>`;
    }

    if (href.startsWith("#")) {
      const id = decodeURIComponent(href.slice(1));
      if (ids.has(id) || id === "top") return `<a${rawAttrs}>`;
      return `<a${setHref("#")} data-inert>`;
    }

    if (/^(mailto:|tel:)/i.test(href)) return `<a${rawAttrs}>`;

    if (/^(https?:)?\/\//i.test(href)) {
      let attrs = rawAttrs.replace(
        hrefMatch[0],
        `href="${href.startsWith("//") ? `https:${href}` : href}"`,
      );
      if (!/\btarget\s*=/i.test(attrs)) attrs += ' target="_blank"';
      if (!/\brel\s*=/i.test(attrs)) attrs += ' rel="noopener noreferrer"';
      return `<a${attrs}>`;
    }

    const pageName = href.replace(/^\.?\//, "").split(/[?#]/)[0];
    if (pageNames.includes(pageName)) {
      return `<a${rawAttrs} data-northstar-page="${escapeAttr(pageName)}">`;
    }

    const slug = href
      .replace(/^\.?\//, "")
      .replace(/[?#].*$/, "")
      .replace(/\.(html?|php|aspx?)$/i, "")
      .replace(/\/+$/, "")
      .split("/")
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    if (slug && ids.has(slug)) return `<a${setHref(`#${slug}`)}>`;
    return `<a${setHref("#")} data-inert>`;
  });

  if (/data-northstar-links/.test(withLinks)) return withLinks;

  const script = `<script data-northstar-links>
document.addEventListener("click", function (event) {
  var link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
  if (!link) return;
  var href = link.getAttribute("href") || "";
  if (link.hasAttribute("data-inert") || href === "#") {
    event.preventDefault();
    return;
  }
  var page = link.getAttribute("data-northstar-page");
  if (page) {
    if (window.parent && window.parent !== window) {
      event.preventDefault();
      parent.postMessage({ type: "northstar:navigate", page: page }, "*");
    }
    return;
  }
  if (href.charAt(0) !== "#") return;
  event.preventDefault();
  var target = document.getElementById(href.slice(1));
  if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
});
</script>`;

  return /<\/body>/i.test(withLinks)
    ? withLinks.replace(/<\/body>/i, `${script}\n</body>`)
    : `${withLinks}\n${script}`;
}
