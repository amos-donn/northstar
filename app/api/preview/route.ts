export const runtime = "nodejs";

/**
 * A generated site opened from a blob: URL cannot load Google Maps, and the
 * sandboxed preview iframe cannot either. This echoes the build back on the
 * app's own http(s) origin so "open in new tab" renders the map normally.
 */
export async function POST(request: Request) {
  let form: FormData | null = null;
  try {
    form = await request.formData();
  } catch {
    form = null;
  }

  const html = form?.get("html");
  if (typeof html !== "string" || !/<html[\s>]/i.test(html)) {
    return new Response("No build was supplied.", { status: 400 });
  }
  if (html.length > 3_000_000) {
    return new Response("That build is too large to preview.", { status: 413 });
  }

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
