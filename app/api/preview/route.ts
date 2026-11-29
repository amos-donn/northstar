export const runtime = "nodejs";

interface PreviewPage {
  filename: string;
  html: string;
}

const MAX_PAGES = 8;
const MAX_PAGE_LENGTH = 3_000_000;
const MAX_TOTAL_LENGTH = 6_000_000;

function readPages(form: FormData | null): PreviewPage[] | null {
  const raw = form?.get("pages");
  if (typeof raw !== "string" || !raw) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > MAX_PAGES) {
    return null;
  }

  const pages: PreviewPage[] = [];
  let total = 0;

  for (const item of parsed) {
    if (!item || typeof item !== "object") return null;
    const record = item as Record<string, unknown>;
    const filename =
      typeof record.filename === "string" ? record.filename.trim() : "";
    const html = typeof record.html === "string" ? record.html : "";
    if (
      !filename ||
      filename.length > 160 ||
      !/<html[\s>]/i.test(html) ||
      html.length > MAX_PAGE_LENGTH
    ) {
      return null;
    }
    total += html.length;
    if (total > MAX_TOTAL_LENGTH) return null;
    if (pages.some((page) => page.filename === filename)) return null;
    pages.push({ filename, html });
  }

  return pages;
}

function navigationScript(): string {
  return `<script data-northstar-preview-nav>
(function () {
  if (document.documentElement.hasAttribute("data-northstar-preview-nav")) return;
  document.documentElement.setAttribute("data-northstar-preview-nav", "1");
  var pages = null;
  try { pages = JSON.parse(window.name || "null"); } catch (error) { pages = null; }
  if (!pages || !pages.length) return;
  function find(name) {
    for (var i = 0; i < pages.length; i += 1) {
      if (pages[i].filename === name) return pages[i];
    }
    return null;
  }
  document.addEventListener("click", function (event) {
    var link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (!link) return;
    var href = link.getAttribute("href") || "";
    var marked = link.getAttribute("data-northstar-page");
    var page = marked || href;
    if (page.indexOf("#") >= 0) page = page.slice(0, page.indexOf("#"));
    if (page.indexOf("?") >= 0) page = page.slice(0, page.indexOf("?"));
    if (page.indexOf("./") === 0) page = page.slice(2);
    else if (page.charAt(0) === "/") page = page.slice(1);
    var next = find(page);
    if (!next && page && page.indexOf(".") === -1) next = find(page + ".html");
    if (!next) {
      if (marked) event.preventDefault();
      return;
    }
    if (link.hasAttribute("data-inert")) return;
    event.preventDefault();
    document.open();
    document.write(next.html);
    document.close();
    var hashIndex = href.indexOf("#");
    if (hashIndex >= 0) {
      var target = document.getElementById(href.slice(hashIndex + 1));
      if (target) target.scrollIntoView();
    }
  });
})();
</script>`;
}

function withNavigation(html: string): string {
  const script = navigationScript();
  return /<\/body>/i.test(html)
    ? html.replace(/<\/body>/i, `${script}\n</body>`)
    : `${html}\n${script}`;
}

function withPageMap(html: string, payload: string): string {
  const script = `<script data-northstar-preview-map>window.name = ${JSON.stringify(
    payload,
  )};</script>`;
  return /<head[^>]*>/i.test(html)
    ? html.replace(/<head[^>]*>/i, (match) => `${match}\n${script}`)
    : `${script}\n${html}`;
}

/**
 * A generated site opened from a blob: URL cannot load Google Maps, and the
 * sandboxed preview iframe cannot either. This echoes the build back on the
 * app's own http(s) origin so "open in new tab" renders the map normally.
 *
 * Multi-page builds send every page with the form. Page links then swap the
 * current document for the matching page instead of resolving to /menu.html
 * on Northstar and showing a 404.
 */
export async function POST(request: Request) {
  let form: FormData | null = null;
  try {
    form = await request.formData();
  } catch {
    form = null;
  }

  const supplied = readPages(form);
  const single = form?.get("html");
  let pages: PreviewPage[];

  if (supplied) {
    pages = supplied;
  } else if (
    typeof single === "string" &&
    /<html[\s>]/i.test(single) &&
    single.length <= MAX_PAGE_LENGTH
  ) {
    pages = [{ filename: "index.html", html: single }];
  } else {
    return new Response("No build was supplied.", { status: 400 });
  }

  const requested = form?.get("page");
  const pageName = typeof requested === "string" ? requested.trim() : "";
  const start = pages.find((page) => page.filename === pageName) ?? pages[0];

  if (pages.length === 1) {
    return new Response(start.html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const prepared = pages.map((page) => ({
    filename: page.filename,
    html: withNavigation(page.html),
  }));
  const startPage =
    prepared.find((page) => page.filename === start.filename) ?? prepared[0];
  const payload = JSON.stringify(prepared).replace(/</g, "\\u003c");
  const html = withPageMap(startPage.html, payload);

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
