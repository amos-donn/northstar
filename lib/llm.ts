import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import {
  getProvider,
  modelName,
  PROVIDERS,
  type ProviderId,
} from "./providers";

export type ToolDef = {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
};

export type ToolCall = {
  id: string;
  name: string;
  input: Record<string, unknown>;
};

export type TranscriptEntry =
  | { role: "user"; text: string }
  | { role: "assistant"; text?: string; toolCalls?: ToolCall[] }
  | {
      role: "tool";
      results: { id: string; name: string; content: string }[];
    };

export interface LlmCredentials {
  provider: ProviderId;
  apiKey: string;
  model?: string;
}

export type ProviderErrorKind =
  | "auth"
  | "model"
  | "rate_limit"
  | "quota"
  | "unsupported_tools"
  | "unsupported_param"
  | "context"
  | "network"
  | "server"
  | "unknown";

export class ProviderError extends Error {
  kind: ProviderErrorKind;
  provider: ProviderId;
  retryable: boolean;

  constructor(
    message: string,
    options: {
      kind: ProviderErrorKind;
      provider: ProviderId;
      retryable?: boolean;
    },
  ) {
    super(message);
    this.name = "ProviderError";
    this.kind = options.kind;
    this.provider = options.provider;
    this.retryable = options.retryable ?? false;
  }
}

export function isFatalProviderError(error: unknown): boolean {
  return (
    error instanceof ProviderError &&
    (error.kind === "auth" ||
      error.kind === "model" ||
      error.kind === "quota" ||
      error.kind === "context")
  );
}

export interface LLM {
  provider: ProviderId;
  providerName: string;
  model: string;
  complete(args: {
    system: string;
    transcript: TranscriptEntry[];
    tools?: ToolDef[];
    maxTokens?: number;
    temperature?: number;
    signal?: AbortSignal;
    /** Receive text as it is generated. Tool-calling turns stay non-streaming. */
    onDelta?: (chunk: string) => void;
  }): Promise<{ text: string; toolCalls: ToolCall[] }>;
}

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * When these SDKs are bundled for a Node target they resolve their node-fetch
 * shim, which cannot open connections inside workerd and surfaces as a generic
 * "Connection error.". Pin the platform fetch so Workers uses its own.
 */
const platformFetch = ((input: RequestInfo | URL, init?: RequestInit) =>
  fetch(input, init)) as unknown as typeof fetch;

function sanitize(raw: string): string {
  return raw
    .replace(
      /\b(sk-[A-Za-z0-9_-]{6,}|gsk_[A-Za-z0-9_-]{6,}|AIza[A-Za-z0-9_-]{6,}|sk-or-[A-Za-z0-9_-]{6,})\b/g,
      "•••",
    )
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer •••")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 220);
}

function classify(
  raw: unknown,
  provider: ProviderId,
): ProviderError {
  const def = getProvider(provider);
  const status = Number(
    (raw as { status?: number; statusCode?: number })?.status ??
      (raw as { statusCode?: number })?.statusCode ??
      0,
  );
  const code = String((raw as { code?: string })?.code ?? "");
  const original = raw instanceof Error ? raw.message : String(raw ?? "");
  const cause = String(
    (raw as { cause?: { message?: string } })?.cause?.message ?? "",
  );
  const detail =
    original === "Connection error." && cause ? `${original}: ${cause}` : original;
  const message = sanitize(detail).toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    /invalid.*api.?key|api.?key.*(invalid|not valid|expired|revoked)|unauthorized|incorrect api key|authentication/.test(
      message,
    )
  ) {
    return new ProviderError(
      `${def.name} rejected this API key. Open Intelligence settings to check it, or create a new key.`,
      { kind: "auth", provider },
    );
  }

  if (
    status === 404 ||
    /model.*(not found|does not exist|unavailable|decommissioned)|no such model|invalid model/.test(
      message,
    )
  ) {
    return new ProviderError(
      `${def.name} could not use this model. Choose another model in Intelligence settings.`,
      { kind: "model", provider },
    );
  }

  if (/insufficient|quota|billing|credit balance|payment required/.test(message)) {
    return new ProviderError(
      `${def.name} reports an exhausted quota or billing limit for this key. Add credit or switch providers.`,
      { kind: "quota", provider },
    );
  }

  if (status === 429 || /rate.?limit|too many requests|overloaded/.test(message)) {
    return new ProviderError(
      `${def.name} is rate-limiting this key. Northstar can retry, or switch models in settings.`,
      { kind: "rate_limit", provider, retryable: true },
    );
  }

  if (
    /tool|function call|tool_choice|tool use|function calling/.test(message) &&
    status >= 400 &&
    status < 500
  ) {
    return new ProviderError(
      `${def.name} · ${def.defaultModel} does not support tool calling in this mode. Northstar will use its built-in research plan instead.`,
      { kind: "unsupported_tools", provider },
    );
  }

  if (/context length|too many tokens|maximum context|token limit/.test(message)) {
    return new ProviderError(
      `${def.name} hit this model's context limit. Choose a model with a larger window.`,
      { kind: "context", provider },
    );
  }

  if (
    status === 400 &&
    /temperature|max_tokens|max_completion_tokens|unsupported parameter/.test(
      message,
    )
  ) {
    return new ProviderError(
      `${def.name} rejected an optional generation parameter. Retrying with a simpler request.`,
      { kind: "unsupported_param", provider },
    );
  }

  if (
    status >= 500 ||
    /internal server|server error|service unavailable|overloaded/.test(message)
  ) {
    return new ProviderError(
      `${def.name} returned a server error. Retry in a moment or switch providers.`,
      { kind: "server", provider, retryable: true },
    );
  }

  if (
    code === "ETIMEDOUT" ||
    /timeout|timed out|fetch failed|network|connection|econnreset|socket hang up/i.test(
      original,
    )
  ) {
    return new ProviderError(
      `Could not reach ${def.name}${detail ? ` (${sanitize(detail)})` : ""}. Check the network and retry.`,
      { kind: "network", provider, retryable: true },
    );
  }

  return new ProviderError(
    `${def.name} request failed${status ? ` (HTTP ${status})` : ""}: ${sanitize(original) || "unknown error"}`,
    { kind: "unknown", provider },
  );
}

function normalizeAnthropicMessages(
  transcript: TranscriptEntry[],
): Anthropic.MessageParam[] {
  const messages: Anthropic.MessageParam[] = [];

  for (const entry of transcript) {
    if (entry.role === "user") {
      const last = messages[messages.length - 1];
      if (last && last.role === "user") {
        last.content = [
          ...(Array.isArray(last.content)
            ? last.content
            : [{ type: "text" as const, text: String(last.content) }]),
          { type: "text", text: entry.text },
        ] as Anthropic.MessageParam["content"];
      } else {
        messages.push({ role: "user", content: entry.text });
      }
      continue;
    }

    if (entry.role === "assistant") {
      const content: Anthropic.ContentBlockParam[] = [];
      if (entry.text?.trim()) content.push({ type: "text", text: entry.text });
      for (const call of entry.toolCalls ?? []) {
        content.push({
          type: "tool_use",
          id: call.id,
          name: call.name,
          input: call.input as Anthropic.ToolUseBlock["input"],
        });
      }
      if (!content.length) content.push({ type: "text", text: "…" });
      messages.push({ role: "assistant", content });
      continue;
    }

    const blocks: Anthropic.ToolResultBlockParam[] = entry.results.map((result) => ({
      type: "tool_result",
      tool_use_id: result.id,
      content: result.content,
    }));
    const last = messages[messages.length - 1];
    if (last && last.role === "user") {
      last.content = [
        ...(Array.isArray(last.content) ? last.content : []),
        ...blocks,
      ];
    } else {
      messages.push({ role: "user", content: blocks });
    }
  }

  if (!messages.length || messages[0].role !== "user") {
    messages.unshift({ role: "user", content: "Begin." });
  }
  return messages;
}

function anthropicAdapter(credentials: LlmCredentials): LLM {
  const def = getProvider(credentials.provider);
  const model = modelName(def.id, credentials.model);
  const client = new Anthropic({
    apiKey: credentials.apiKey,
    maxRetries: 0,
    timeout: 100_000,
    fetch: platformFetch,
  });

  return {
    provider: def.id,
    providerName: def.name,
    model,
    async complete({
      system,
      transcript,
      tools,
      maxTokens = 2000,
      temperature = 0.4,
      signal,
      onDelta,
    }) {
      const messages = normalizeAnthropicMessages(transcript);
      const tokenCap = Math.min(
        Math.max(64, maxTokens),
        def.maxOutputTokens,
      );

      if (onDelta && !tools?.length) {
        let received = "";
        try {
          const stream = await client.messages.create(
            {
              model,
              system,
              messages,
              max_tokens: tokenCap,
              temperature,
              stream: true,
            },
            { signal },
          );
          for await (const event of stream) {
            if (
              event.type === "content_block_delta" &&
              event.delta.type === "text_delta"
            ) {
              received += event.delta.text;
              onDelta(event.delta.text);
            }
          }
          return { text: received.trim(), toolCalls: [] };
        } catch (raw) {
          const error = classify(raw, def.id);
          // A provider that cannot stream before any text arrived still gets a
          // normal request, so this path never regresses a working model.
          if (received.length || isFatalProviderError(error)) throw error;
        }
      }

      let lastError: ProviderError | null = null;

      for (let attempt = 0; attempt < 2; attempt++) {
        if (signal?.aborted) throw new Error("Run cancelled.");
        try {
          const response = await client.messages.create(
            {
              model,
              system,
              messages,
              max_tokens: tokenCap,
              temperature,
              ...(tools?.length
                ? {
                    tools: tools.map((tool) => ({
                      name: tool.name,
                      description: tool.description,
                      input_schema:
                        tool.input_schema as Anthropic.Tool.InputSchema,
                    })),
                  }
                : {}),
            },
            { signal },
          );

          const text = response.content
            .filter((block): block is Anthropic.TextBlock => block.type === "text")
            .map((block) => block.text)
            .join("\n")
            .trim();

          const toolCalls = response.content
            .filter(
              (block): block is Anthropic.ToolUseBlock =>
                block.type === "tool_use",
            )
            .map((block, index) => ({
              id: block.id || `call_${index}`,
              name: block.name,
              input: (block.input ?? {}) as Record<string, unknown>,
            }));

          return { text, toolCalls };
        } catch (raw) {
          const error = classify(raw, def.id);
          lastError = error;
          if (error.retryable && attempt === 0) {
            await sleep(700 + Math.random() * 500);
            continue;
          }
          throw error;
        }
      }

      throw (
        lastError ??
        new ProviderError(`${def.name} request failed.`, {
          kind: "unknown",
          provider: def.id,
        })
      );
    },
  };
}

function openAiCompatibleAdapter(credentials: LlmCredentials): LLM {
  const def = getProvider(credentials.provider);
  const model = modelName(def.id, credentials.model);

  if (!def.baseUrl) {
    throw new ProviderError("This provider has no OpenAI-compatible endpoint.", {
      kind: "unknown",
      provider: def.id,
    });
  }

  const client = new OpenAI({
    apiKey: credentials.apiKey,
    baseURL: def.baseUrl,
    maxRetries: 0,
    timeout: 100_000,
    fetch: platformFetch,
    defaultHeaders:
      def.id === "openrouter"
        ? {
            "HTTP-Referer": "https://northstar.amos-donn.workers.dev",
            "X-Title": "Northstar",
          }
        : undefined,
  });

  return {
    provider: def.id,
    providerName: def.name,
    model,
    async complete({
      system,
      transcript,
      tools,
      temperature = 0.4,
      signal,
      onDelta,
    }) {
      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        { role: "system", content: system },
      ];

      for (const entry of transcript) {
        if (entry.role === "user") {
          messages.push({ role: "user", content: entry.text });
          continue;
        }
        if (entry.role === "assistant") {
          messages.push({
            role: "assistant",
            content: entry.text?.trim() ? entry.text : null,
            ...(entry.toolCalls?.length
              ? {
                  tool_calls: entry.toolCalls.map((call) => ({
                    id: call.id,
                    type: "function" as const,
                    function: {
                      name: call.name,
                      arguments: JSON.stringify(call.input ?? {}),
                    },
                  })),
                }
              : {}),
          });
          continue;
        }
        for (const result of entry.results) {
          messages.push({
            role: "tool",
            tool_call_id: result.id,
            content: result.content,
          });
        }
      }

      if (onDelta && !tools?.length) {
        let received = "";
        try {
          const stream = await client.chat.completions.create(
            { model, messages, temperature, stream: true },
            { signal },
          );
          for await (const chunk of stream) {
            const delta = chunk.choices[0]?.delta?.content;
            if (delta) {
              received += delta;
              onDelta(delta);
            }
          }
          return { text: received.trim(), toolCalls: [] };
        } catch (raw) {
          const error = classify(raw, def.id);
          if (received.length || isFatalProviderError(error)) throw error;
        }
      }

      let includeTemperature = true;
      let lastError: ProviderError | null = null;

      for (let attempt = 0; attempt < 3; attempt++) {
        if (signal?.aborted) throw new Error("Run cancelled.");
        try {
          const response = await client.chat.completions.create(
            {
              model,
              messages,
              ...(includeTemperature ? { temperature } : {}),
              ...(tools?.length
                ? {
                    tools: tools.map((tool) => ({
                      type: "function" as const,
                      function: {
                        name: tool.name,
                        description: tool.description,
                        parameters: tool.input_schema,
                      },
                    })),
                    tool_choice: "auto" as const,
                  }
                : {}),
            },
            { signal },
          );

          const message = response.choices[0]?.message;
          const text = (message?.content ?? "").trim();
          const toolCalls: ToolCall[] = (message?.tool_calls ?? [])
            .filter((call) => call.type === "function")
            .map((call, index) => {
              let input: Record<string, unknown> = {};
              try {
                const parsed = JSON.parse(call.function.arguments || "{}");
                if (parsed && typeof parsed === "object") {
                  input = parsed as Record<string, unknown>;
                }
              } catch {
                input = {};
              }
              return {
                id: call.id || `call_${index}`,
                name: call.function.name,
                input,
              };
            });

          return { text, toolCalls };
        } catch (raw) {
          const error = classify(raw, def.id);
          lastError = error;

          if (error.kind === "unsupported_param" && includeTemperature) {
            includeTemperature = false;
            continue;
          }
          if (error.retryable && attempt < 2) {
            await sleep(700 + attempt * 600 + Math.random() * 400);
            continue;
          }
          throw error;
        }
      }

      throw (
        lastError ??
        new ProviderError(`${def.name} request failed.`, {
          kind: "unknown",
          provider: def.id,
        })
      );
    },
  };
}

export function getLLM(credentials: LlmCredentials): LLM {
  if (!credentials.apiKey?.trim()) {
    throw new ProviderError(
      "No API key was supplied. Open Intelligence settings and add your provider key.",
      { kind: "auth", provider: credentials.provider },
    );
  }
  if (!PROVIDERS.some((provider) => provider.id === credentials.provider)) {
    throw new ProviderError("Unknown AI provider.", {
      kind: "unknown",
      provider: "anthropic",
    });
  }
  return credentials.provider === "anthropic"
    ? anthropicAdapter(credentials)
    : openAiCompatibleAdapter(credentials);
}
