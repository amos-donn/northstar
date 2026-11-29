import {
  DEFAULT_PROVIDER,
  getProvider,
  isProviderId,
  modelName,
  type ProviderId,
} from "./providers";

/**
 * BYOK credentials. They live in this browser tab only (sessionStorage) and
 * are posted to the audit route for the duration of a run. The server never
 * writes them to disk or logs them.
 */
export interface ByokConfig {
  provider: ProviderId;
  apiKey: string;
  model: string;
  firecrawlKey: string;
  tavilyKey: string;
  jinaKey: string;
}

export const BYOK_STORAGE_KEY = "northstar.byok.v2";

export function defaultByok(): ByokConfig {
  return {
    provider: DEFAULT_PROVIDER,
    apiKey: "",
    model: getProvider(DEFAULT_PROVIDER).defaultModel,
    firecrawlKey: "",
    tavilyKey: "",
    jinaKey: "",
  };
}

export function hasAiKey(config: ByokConfig): boolean {
  return config.apiKey.trim().length >= 8;
}

function sanitize(value: unknown): ByokConfig | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const provider = isProviderId(raw.provider) ? raw.provider : DEFAULT_PROVIDER;
  const model =
    typeof raw.model === "string" && raw.model.trim()
      ? raw.model.trim().slice(0, 120)
      : getProvider(provider).defaultModel;

  return {
    provider,
    model: modelName(provider, model),
    apiKey: typeof raw.apiKey === "string" ? raw.apiKey.trim().slice(0, 400) : "",
    firecrawlKey:
      typeof raw.firecrawlKey === "string"
        ? raw.firecrawlKey.trim().slice(0, 300)
        : "",
    tavilyKey:
      typeof raw.tavilyKey === "string" ? raw.tavilyKey.trim().slice(0, 300) : "",
    jinaKey:
      typeof raw.jinaKey === "string" ? raw.jinaKey.trim().slice(0, 300) : "",
  };
}

export function readByok(): ByokConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return null;
    return sanitize(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeByok(config: ByokConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(config));
  } catch {
    /* Storage can be unavailable in hardened browsers; the app still works. */
  }
}

export function clearByok(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(BYOK_STORAGE_KEY);
  } catch {
    /* no-op */
  }
}
