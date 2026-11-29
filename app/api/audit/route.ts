import { runAudit } from "@/lib/agent";
import { ProviderError } from "@/lib/llm";
import {
  getProvider,
  isProviderId,
  modelName,
} from "@/lib/providers";
import { ToolConfigError } from "@/lib/tools";
import type { AuditInput, StreamEvent } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

interface Body {
  businessName?: unknown;
  town?: unknown;
  websiteUrl?: unknown;
  credentials?: {
    provider?: unknown;
    apiKey?: unknown;
    model?: unknown;
    firecrawlKey?: unknown;
    tavilyKey?: unknown;
    jinaKey?: unknown;
  };
}

function badRequest(message: string) {
  return Response.json({ error: message }, { status: 400 });
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function compactKey(value: unknown, max: number): string {
  return typeof value === "string"
    ? value.replace(/\s+/g, "").slice(0, max)
    : "";
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return badRequest("Invalid JSON body.");
  }

  const businessName = clean(body.businessName, 120);
  const town = clean(body.town, 80) || "Vermont";
  const websiteUrl = clean(body.websiteUrl, 300);

  if (businessName.length < 2) {
    return badRequest("A business name is required.");
  }
  if (town.length < 2) {
    return badRequest("A town or city is required.");
  }
  if (
    websiteUrl &&
    !/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}([/?#].*)?$/i.test(
      websiteUrl.replace(/^https?:\/\//i, ""),
    )
  ) {
    return badRequest("That website URL doesn't look valid.");
  }

  const credentials = body.credentials ?? {};
  if (!isProviderId(credentials.provider)) {
    return badRequest("Choose an AI provider in Intelligence settings.");
  }

  const provider = credentials.provider;
  const def = getProvider(provider);
  const apiKey = compactKey(credentials.apiKey, 400);
  if (apiKey.length < 8) {
    return badRequest(
      "Add your provider API key in Intelligence settings. Northstar is bring-your-own-key.",
    );
  }

  const model = modelName(provider, clean(credentials.model, 120));
  const firecrawlKey = compactKey(credentials.firecrawlKey, 300);
  const tavilyKey = compactKey(credentials.tavilyKey, 300);
  const jinaKey = compactKey(credentials.jinaKey, 300);

  const input: AuditInput = {
    businessName,
    town,
    ...(websiteUrl ? { websiteUrl } : {}),
  };

  const secrets = [apiKey, firecrawlKey, tavilyKey, jinaKey].filter(Boolean);
  const redact = (text: string) => {
    let output = text;
    for (const secret of secrets) {
      output = output.split(secret).join("•••");
    }
    return output;
  };

  const encoder = new TextEncoder();
  const startedAt = Date.now();
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const emit = (event: StreamEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          closed = true;
        }
      };

      request.signal.addEventListener("abort", () => {
        closed = true;
      });

      const heartbeat = setInterval(() => emit({ type: "ping" }), 8_000);

      void (async () => {
        try {
          await runAudit(input, emit, {
            credentials: {
              provider,
              apiKey,
              model,
              firecrawlKey,
              tavilyKey,
              jinaKey,
            },
            signal: request.signal,
          });
        } catch (error) {
          const raw =
            error instanceof ProviderError || error instanceof ToolConfigError
              ? error.message
              : error instanceof Error
                ? error.message
                : "The agent run failed unexpectedly.";
          emit({
            type: "error",
            message: redact(raw.slice(0, 420)),
          });
        } finally {
          clearInterval(heartbeat);
          closed = true;
          try {
            controller.close();
          } catch {
            /* client already closed */
          }
          console.log(
            `[audit] provider=${provider} model=${model} business="${businessName.slice(0, 60)}" ${Date.now() - startedAt}ms`,
          );
        }
      })();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
