import { getLLM, ProviderError } from "@/lib/llm";
import {
  getProvider,
  isProviderId,
  modelName,
} from "@/lib/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Body {
  provider?: unknown;
  apiKey?: unknown;
  model?: unknown;
}

function compact(value: unknown, max: number): string {
  return typeof value === "string"
    ? value.replace(/\s+/g, "").slice(0, max)
    : "";
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  if (!isProviderId(body.provider)) {
    return Response.json(
      { ok: false, error: "Choose a provider first." },
      { status: 400 },
    );
  }

  const provider = body.provider;
  const def = getProvider(provider);
  const apiKey = compact(body.apiKey, 400);
  if (apiKey.length < 8) {
    return Response.json(
      { ok: false, error: "Paste an API key first." },
      { status: 400 },
    );
  }

  const model = modelName(provider, compact(body.model, 120));

  try {
    const started = Date.now();
    const llm = getLLM({ provider, apiKey, model });
    const result = await llm.complete({
      system: "You are a connectivity probe for Northstar. Answer briefly.",
      transcript: [
        { role: "user", text: "Reply with the single word: connected" },
      ],
      maxTokens: 24,
      temperature: 0,
      signal: AbortSignal.timeout(30_000),
    });

    return Response.json(
      {
        ok: true,
        provider,
        providerName: def.name,
        model,
        latencyMs: Date.now() - started,
        reply: result.text.slice(0, 90) || "(empty reply, but the request succeeded)",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof ProviderError) {
      return Response.json(
        { ok: false, kind: error.kind, error: error.message },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    return Response.json(
      {
        ok: false,
        error:
          "Could not verify this key. Check the network and try again, or run an audit to see the full error.",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}
