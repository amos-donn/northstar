import { runAudit } from "@/lib/agent";
import {
  databaseUnavailable,
  getDb,
  getRunData,
  markRunning,
  saveCheckpoint,
  saveError,
  saveResult,
} from "@/lib/audit-store";
import { ProviderError } from "@/lib/llm";
import { getProvider, isProviderId, modelName } from "@/lib/providers";
import { ToolConfigError } from "@/lib/tools";
import type {
  AuditCheckpoint,
  AuditResult,
  RunPhase,
  SitePage,
  StreamEvent,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

interface Body {
  auditId?: unknown;
  phase?: unknown;
  credentials?: {
    provider?: unknown;
    apiKey?: unknown;
    model?: unknown;
    firecrawlKey?: unknown;
    tavilyKey?: unknown;
    jinaKey?: unknown;
  };
}

function badRequest(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function compactKey(value: unknown, max: number): string {
  return typeof value === "string"
    ? value.replace(/\s+/g, "").slice(0, max)
    : "";
}

function pagesFor(result: AuditResult): SitePage[] {
  if (result.pages?.length) return result.pages;
  if (result.websiteHtml) {
    return [{ filename: "index.html", label: "Home", html: result.websiteHtml }];
  }
  return [];
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return badRequest("Invalid JSON body.");
  }

  const auditId = clean(body.auditId, 80);
  if (!auditId) {
    return badRequest("Start a new audit from the dashboard first.");
  }

  const db = getDb();
  if (!db) {
    return badRequest(databaseUnavailable(), 503);
  }

  let data;
  try {
    data = await getRunData(db, auditId);
  } catch (error) {
    console.error(
      "[audit] load failed",
      error instanceof Error ? error.message : error,
    );
    return badRequest("The saved audit could not be loaded.", 500);
  }
  if (!data) {
    return badRequest("That audit was not found.", 404);
  }

  const phase: RunPhase =
    body.phase === "site" || body.phase === "synthesis" ? body.phase : "full";

  if (phase !== "full" && !data.research) {
    return badRequest(
      "Saved research is missing for this audit. Run the full audit again.",
      409,
    );
  }
  if (phase === "site" && !data.result) {
    return badRequest(
      "The audit has not finished synthesis yet. Retry the full audit.",
      409,
    );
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

  const resume: AuditCheckpoint | null = data.research
    ? {
        ...data.research,
        ...(data.result ? { audit: data.result } : {}),
      }
    : null;

  const secrets = [apiKey, firecrawlKey, tavilyKey, jinaKey].filter(Boolean);
  const redact = (text: string) => {
    let output = text;
    for (const secret of secrets) output = output.split(secret).join("•••");
    return output;
  };

  try {
    await markRunning(db, auditId, provider, model);
  } catch (error) {
    console.error(
      "[audit] mark running failed",
      error instanceof Error ? error.message : error,
    );
    return badRequest("The audit status could not be updated.", 500);
  }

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
        let final: AuditResult | null = null;
        let partial: AuditResult | null = phase === "site" ? data.result : null;
        let runFailed = false;

        const send = (event: StreamEvent) => {
          if (event.type === "result") {
            final = event.data;
            return;
          }
          if (event.type === "partial") {
            partial = event.data;
          }
          emit(event);
        };

        try {
          await runAudit(data.input, send, {
            credentials: {
              provider,
              apiKey,
              model,
              firecrawlKey,
              tavilyKey,
              jinaKey,
            },
            signal: request.signal,
            phase,
            resume,
            photos: data.photos,
            onCheckpoint: async (checkpoint: AuditCheckpoint) => {
              await saveCheckpoint(db, auditId, checkpoint);
            },
          });
        } catch (error) {
          runFailed = true;
          const raw =
            error instanceof ProviderError || error instanceof ToolConfigError
              ? error.message
              : error instanceof Error
                ? error.message
                : "The agent run failed unexpectedly.";
          const message = redact(raw.slice(0, 420));
          try {
            await saveError(db, auditId, message, partial);
          } catch (saveFailure) {
            console.error(
              "[audit] save error failed",
              saveFailure instanceof Error ? saveFailure.message : saveFailure,
            );
          }
          emit({ type: "error", message });
        }

        // `result` events are suppressed by the wrapper below so the saved
        // audit is durable before the client marks the run complete.
        try {
          if (final && !runFailed) {
            await saveResult(db, auditId, final, pagesFor(final));
            emit({ type: "result", data: final });
          } else if (!runFailed && !request.signal.aborted) {
            const message =
              "The run ended before the site was saved. Check the trace and retry.";
            await saveError(db, auditId, message, partial);
            emit({ type: "error", message });
          } else if (!runFailed) {
            await saveError(
              db,
              auditId,
              "The run was cancelled before it finished.",
              partial,
            );
          }
        } catch (error) {
          const message = redact(
            `The audit finished but could not be saved (${
              error instanceof Error ? error.message : "database error"
            }).`,
          );
          try {
            await saveError(db, auditId, message, partial);
          } catch {
            /* the database is already failing */
          }
          emit({ type: "error", message });
        } finally {
          clearInterval(heartbeat);
          closed = true;
          try {
            controller.close();
          } catch {
            /* client already closed */
          }
          console.log(
            `[audit] id=${auditId} phase=${phase} provider=${provider} model=${model} ${Date.now() - startedAt}ms`,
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
