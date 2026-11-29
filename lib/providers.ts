export type ProviderId =
  | "anthropic"
  | "openai"
  | "groq"
  | "openrouter"
  | "google";

export interface ProviderModel {
  id: string;
  label: string;
  note: string;
}

export interface ProviderDef {
  id: ProviderId;
  name: string;
  short: string;
  tagline: string;
  keyPrefix: string;
  keyPlaceholder: string;
  keyHint: string;
  keyDocsUrl: string;
  baseUrl: string | null;
  defaultModel: string;
  models: ProviderModel[];
  maxOutputTokens: number;
  /** Muted brand marker used for a 4px dot only. */
  marker: string;
}

export const PROVIDERS: ProviderDef[] = [
  {
    id: "anthropic",
    name: "Anthropic",
    short: "AN",
    tagline: "Claude models — strongest agentic tool use and long-form site writing.",
    keyPrefix: "sk-ant-",
    keyPlaceholder: "sk-ant-api03-…",
    keyHint: "Console → API keys",
    keyDocsUrl: "https://console.anthropic.com/settings/keys",
    baseUrl: null,
    defaultModel: "claude-sonnet-4-5",
    models: [
      {
        id: "claude-sonnet-4-5",
        label: "Claude Sonnet 4.5",
        note: "Recommended — best balance",
      },
      {
        id: "claude-haiku-4-5",
        label: "Claude Haiku 4.5",
        note: "Fastest, lighter builds",
      },
      {
        id: "claude-opus-4-1",
        label: "Claude Opus 4.1",
        note: "Deepest reasoning",
      },
    ],
    maxOutputTokens: 12_000,
    marker: "#D97757",
  },
  {
    id: "openai",
    name: "OpenAI",
    short: "OA",
    tagline: "GPT models with reliable structured output and function calling.",
    keyPrefix: "sk-",
    keyPlaceholder: "sk-proj-…",
    keyHint: "Platform → API keys",
    keyDocsUrl: "https://platform.openai.com/api-keys",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4.1-mini",
    models: [
      {
        id: "gpt-4.1-mini",
        label: "GPT-4.1 mini",
        note: "Recommended — fast and capable",
      },
      { id: "gpt-4.1", label: "GPT-4.1", note: "Higher quality, slower" },
      { id: "gpt-4o", label: "GPT-4o", note: "Proven general model" },
    ],
    maxOutputTokens: 16_000,
    marker: "#10A37F",
  },
  {
    id: "groq",
    name: "Groq",
    short: "GQ",
    tagline: "Open models on Groq LPUs. Very fast, lower output ceilings.",
    keyPrefix: "gsk_",
    keyPlaceholder: "gsk_…",
    keyHint: "Console → API keys",
    keyDocsUrl: "https://console.groq.com/keys",
    baseUrl: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
    models: [
      {
        id: "llama-3.3-70b-versatile",
        label: "Llama 3.3 70B",
        note: "Recommended — tool use supported",
      },
      {
        id: "openai/gpt-oss-120b",
        label: "GPT-OSS 120B",
        note: "Larger open model",
      },
      {
        id: "llama-3.1-8b-instant",
        label: "Llama 3.1 8B",
        note: "Fastest, leans on fallbacks",
      },
    ],
    maxOutputTokens: 7_500,
    marker: "#F55036",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    short: "OR",
    tagline: "One key, many models. Start free, then route to Claude or Gemini.",
    keyPrefix: "sk-or-",
    keyPlaceholder: "sk-or-v1-…",
    keyHint: "Settings → Keys",
    keyDocsUrl: "https://openrouter.ai/settings/keys",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "nvidia/nemotron-3-ultra-550b-a55b:free",
    models: [
      {
        id: "nvidia/nemotron-3-ultra-550b-a55b:free",
        label: "Nemotron 3 Ultra (free)",
        note: "Default — 50 requests/day",
      },
      {
        id: "anthropic/claude-sonnet-4.5",
        label: "Claude Sonnet 4.5",
        note: "Paid — strongest writing",
      },
      {
        id: "openai/gpt-4.1-mini",
        label: "GPT-4.1 mini",
        note: "Fast OpenAI option",
      },
      {
        id: "google/gemini-2.5-flash",
        label: "Gemini 2.5 Flash",
        note: "Long context, quick",
      },
      {
        id: "meta-llama/llama-3.3-70b-instruct",
        label: "Llama 3.3 70B",
        note: "Open-weight option",
      },
    ],
    maxOutputTokens: 16_000,
    marker: "#8B7CF6",
  },
  {
    id: "google",
    name: "Google AI Studio",
    short: "GA",
    tagline: "Gemini API keys through Google's OpenAI-compatible endpoint.",
    keyPrefix: "AIza",
    keyPlaceholder: "AIzaSy…",
    keyHint: "AI Studio → Get API key",
    keyDocsUrl: "https://aistudio.google.com/apikey",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/",
    defaultModel: "gemini-2.5-flash",
    models: [
      {
        id: "gemini-2.5-flash",
        label: "Gemini 2.5 Flash",
        note: "Recommended — fast",
      },
      {
        id: "gemini-2.5-pro",
        label: "Gemini 2.5 Pro",
        note: "Deeper reasoning",
      },
      {
        id: "gemini-2.0-flash",
        label: "Gemini 2.0 Flash",
        note: "Stable fallback",
      },
    ],
    maxOutputTokens: 8_192,
    marker: "#4285F4",
  },
];

export const DEFAULT_PROVIDER: ProviderId = "anthropic";

export function isProviderId(value: unknown): value is ProviderId {
  return (
    typeof value === "string" &&
    PROVIDERS.some((provider) => provider.id === value)
  );
}

export function getProvider(id: string | null | undefined): ProviderDef {
  return (
    PROVIDERS.find((provider) => provider.id === id) ??
    PROVIDERS[0]
  );
}

export function detectProviderFromKey(rawKey: string): ProviderId | null {
  const key = rawKey.trim();
  if (!key) return null;
  if (key.startsWith("sk-ant-")) return "anthropic";
  if (key.startsWith("sk-or-")) return "openrouter";
  if (key.startsWith("gsk_")) return "groq";
  if (key.startsWith("AIza")) return "google";
  if (key.startsWith("sk-proj-") || key.startsWith("sk-svcacct-")) {
    return "openai";
  }
  // Legacy OpenAI keys share the generic sk- prefix; wait for enough length
  // so half-typed Anthropic/OpenRouter keys are not misidentified.
  if (key.startsWith("sk-") && key.length >= 24) return "openai";
  return null;
}

export function keyMatchesProvider(
  provider: ProviderId,
  rawKey: string,
): boolean {
  const key = rawKey.trim();
  if (!key) return false;
  const def = getProvider(provider);
  if (provider === "openai") {
    return (
      key.startsWith("sk-") &&
      !key.startsWith("sk-or-") &&
      !key.startsWith("sk-ant-")
    );
  }
  return key.startsWith(def.keyPrefix);
}

export function modelName(
  provider: ProviderId,
  modelId: string | null | undefined,
): string {
  const def = getProvider(provider);
  if (!modelId) return def.defaultModel;
  const known = def.models.find((model) => model.id === modelId);
  return known?.id ?? modelId;
}

export function modelLabel(
  provider: ProviderId,
  modelId: string | null | undefined,
): string {
  const def = getProvider(provider);
  const resolved = modelId || def.defaultModel;
  return def.models.find((model) => model.id === resolved)?.label ?? resolved;
}
