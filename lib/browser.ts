import { createZip } from "./zip";
import type { SitePage } from "./types";

export async function copyText(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.top = "0";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

export function downloadText(
  filename: string,
  text: string,
  mime = "text/plain;charset=utf-8",
): void {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_500);
}

/** Download every page as one ZIP, with generated pages at the root. */
export function downloadSiteZip(
  slug: string,
  pages: SitePage[],
): void {
  const blob = createZip(
    pages.map((page) => ({ name: page.filename, content: page.html })),
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug || "northstar-site"}.zip`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_500);
}

/**
 * Open a build as a normal page on this origin. Blob URLs are cheap but Google
 * Maps refuses to paint inside them; the preview route gives the build a real
 * http(s) origin, so embedded maps and other framed content load.
 *
 * The whole page set travels with the form. Without it, a generated link to
 * menu.html would resolve to /menu.html on Northstar and 404. The preview route
 * swaps between the supplied pages in place instead.
 */
export function openHtmlInNewTab(
  pages: SitePage[] | string,
  {
    page,
    hash = "",
  }: { page?: string; hash?: string } = {},
): void {
  const supplied =
    typeof pages === "string"
      ? [{ filename: "index.html", label: "Home", html: pages }]
      : pages;
  const unique = supplied.filter(
    (item, index) =>
      item.html.length > 0 &&
      supplied.findIndex((other) => other.filename === item.filename) === index,
  );
  if (!unique.length) return;

  const start = unique.find((item) => item.filename === page) ?? unique[0];

  const form = document.createElement("form");
  form.method = "POST";
  form.action = `/api/preview${hash}`;
  form.target = "_blank";
  form.rel = "noopener";
  form.acceptCharset = "UTF-8";
  form.style.display = "none";

  const pageSet = document.createElement("textarea");
  pageSet.name = "pages";
  pageSet.value = JSON.stringify(
    unique.map(({ filename, html }) => ({ filename, html })),
  );
  form.appendChild(pageSet);

  const startPage = document.createElement("input");
  startPage.type = "hidden";
  startPage.name = "page";
  startPage.value = start.filename;
  form.appendChild(startPage);

  const field = document.createElement("textarea");
  field.name = "html";
  field.value = start.html;
  form.appendChild(field);

  document.body.appendChild(form);
  form.submit();
  form.remove();
}
