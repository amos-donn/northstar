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

/**
 * Open a build as a normal page on this origin. Blob URLs are cheap but Google
 * Maps refuses to paint inside them; the preview route gives the build a real
 * http(s) origin, so embedded maps and other framed content load.
 */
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

export function openHtmlInNewTab(html: string, hash = ""): void {
  if (!html) return;
  const form = document.createElement("form");
  form.method = "POST";
  form.action = `/api/preview${hash}`;
  form.target = "_blank";
  form.rel = "noopener";
  form.style.display = "none";

  const field = document.createElement("textarea");
  field.name = "html";
  field.value = html;
  form.appendChild(field);

  document.body.appendChild(form);
  form.submit();
  form.remove();
}
