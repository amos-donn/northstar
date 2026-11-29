"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Loader2,
  Lock,
  Plug,
} from "lucide-react";
import type { ByokConfig } from "@/lib/byok";
import {
  detectProviderFromKey,
  getProvider,
  keyMatchesProvider,
  modelLabel,
  PROVIDERS,
  type ProviderId,
} from "@/lib/providers";
import { Button, MicroLabel, Select } from "./ui";
import { SecretInput } from "./settings-sheet";

type TestState =
  | { state: "idle" }
  | { state: "testing" }
  | { state: "ok"; latency: number; model: string }
  | { state: "error"; message: string };

export function IntelligenceFields({
  config,
  onChange,
}: {
  config: ByokConfig;
  onChange: (config: ByokConfig) => void;
}) {
  const def = getProvider(config.provider);
  const [test, setTest] = useState<TestState>({ state: "idle" });

  useEffect(() => {
    setTest({ state: "idle" });
  }, [config.provider, config.apiKey, config.model]);

  const detected = detectProviderFromKey(config.apiKey);
  const formatMatches = keyMatchesProvider(config.provider, config.apiKey);
  const isCustomModel = !def.models.some((model) => model.id === config.model);

  function chooseProvider(providerId: ProviderId) {
    if (providerId === config.provider) return;
    onChange({
      ...config,
      provider: providerId,
      model: getProvider(providerId).defaultModel,
    });
  }

  function handleKey(nextKey: string) {
    const nextProvider = detectProviderFromKey(nextKey);
    if (
      nextProvider &&
      nextKey.trim().length >= 20 &&
      nextProvider !== config.provider
    ) {
      onChange({
        ...config,
        apiKey: nextKey,
        provider: nextProvider,
        model: getProvider(nextProvider).defaultModel,
      });
      return;
    }
    onChange({ ...config, apiKey: nextKey });
  }

  async function testConnection() {
    setTest({ state: "testing" });
    try {
      const response = await fetch("/api/provider", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: config.provider,
          apiKey: config.apiKey,
          model: config.model,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        latencyMs?: number;
        model?: string;
        error?: string;
      };
      if (payload.ok && typeof payload.latencyMs === "number") {
        setTest({
          state: "ok",
          latency: payload.latencyMs,
          model: payload.model ?? modelLabel(config.provider, config.model),
        });
      } else {
        setTest({
          state: "error",
          message: payload.error ?? "The provider rejected this connection.",
        });
      }
    } catch {
      setTest({
        state: "error",
        message: "Could not reach the validation endpoint. Check the network.",
      });
    }
  }

  return (
    <div className="space-y-6">
      <section>
        <MicroLabel>Provider</MicroLabel>
        <div className="mt-2.5">
          <Select
            ariaLabel="AI provider"
            value={config.provider}
            onChange={(next) => chooseProvider(next as ProviderId)}
            options={PROVIDERS.map((provider) => ({
              value: provider.id,
              label: provider.name,
              note: provider.tagline,
            }))}
          />
        </div>
        <div className="mt-2 flex items-center gap-2 text-[10.5px] text-[#71717A]">
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: def.marker }}
            aria-hidden
          />
          <span className="min-w-0 flex-1">{def.tagline}</span>
          <a
            href={def.keyDocsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1 text-[10.5px] text-[#A1A1AA] underline decoration-white/15 underline-offset-2 hover:text-white"
          >
            Get key
            <ArrowUpRight className="h-2.5 w-2.5" aria-hidden />
          </a>
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between gap-3">
          <MicroLabel>API key</MicroLabel>
          <span className="text-[10px] text-[#52525B]">{def.keyHint}</span>
        </div>
        <div className="mt-2.5">
          <SecretInput
            value={config.apiKey}
            onChange={handleKey}
            placeholder={def.keyPlaceholder}
            ariaLabel={`${def.name} API key`}
          />
        </div>
        <div className="mt-2 flex min-h-[18px] items-start gap-1.5 text-[10.5px] leading-relaxed">
          {!config.apiKey ? (
            <span className="text-[#71717A]">
              Stored in this tab only. Get a key from {def.name}.
            </span>
          ) : formatMatches ? (
            <>
              <Check className="mt-[2px] h-3 w-3 shrink-0 text-[#4ADE80]" aria-hidden />
              <span className="text-[#86EFAC]">Format matches {def.name}.</span>
            </>
          ) : detected && config.apiKey.length >= 20 ? (
            <>
              <AlertTriangle
                className="mt-[2px] h-3 w-3 shrink-0 text-[#FB923C]"
                aria-hidden
              />
              <span className="text-[#FFB088]">
                This looks like a {getProvider(detected).name} key.
              </span>
              <button
                type="button"
                onClick={() => chooseProvider(detected)}
                className="font-medium text-[#FAFAFA] underline decoration-white/20 underline-offset-2 hover:decoration-white/60"
              >
                Use {getProvider(detected).name}
              </button>
            </>
          ) : config.apiKey.length < 12 ? (
            <span className="text-[#71717A]">
              Keep typing — the format check runs as you paste.
            </span>
          ) : (
            <>
              <AlertTriangle
                className="mt-[2px] h-3 w-3 shrink-0 text-[#FB923C]"
                aria-hidden
              />
              <span className="text-[#FFB088]">
                Does not match the usual {def.keyPrefix} prefix. Test before
                running.
              </span>
            </>
          )}
        </div>
      </section>

      <section>
        <MicroLabel>Model</MicroLabel>
        <div className="mt-2.5">
          <Select
            ariaLabel="Model"
            value={isCustomModel ? "__custom" : config.model}
            onChange={(next) =>
              onChange({
                ...config,
                model: next === "__custom" ? "" : next,
              })
            }
            options={[
              ...def.models.map((model) => ({
                value: model.id,
                label: model.label,
                note: model.note,
              })),
              {
                value: "__custom",
                label: "Custom model…",
                note: "Enter any model ID this key can access",
              },
            ]}
          />
          {isCustomModel ? (
            <input
              value={config.model}
              onChange={(event) =>
                onChange({ ...config, model: event.target.value })
              }
              placeholder={def.defaultModel}
              aria-label="Custom model ID"
              autoComplete="off"
              spellCheck={false}
              className="input-box mt-2 h-9 px-3 font-mono text-[11.5px]"
            />
          ) : null}
          <p className="mt-2 flex items-center justify-between font-mono text-[9.5px] text-[#52525B]">
            <span>Output cap ≈ {def.maxOutputTokens.toLocaleString()} tokens</span>
            <span className="font-sans">
              {def.id === "anthropic" ? "Native SDK" : "OpenAI-compatible"}
            </span>
          </p>
        </div>
      </section>

      <section className="rounded-[8px] border border-white/[0.08] bg-[#0D0D0F] p-3.5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[12px] font-medium text-[#FAFAFA]">
              Verify the key
            </p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-[#71717A]">
              Sends one short prompt to {def.name}. Costs a few tokens.
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={testConnection}
            disabled={config.apiKey.trim().length < 8 || test.state === "testing"}
            className="shrink-0"
          >
            {test.state === "testing" ? (
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
            ) : (
              <Plug className="h-3 w-3" aria-hidden />
            )}
            {test.state === "testing" ? "Testing" : "Test"}
          </Button>
        </div>

        {test.state === "ok" ? (
          <p className="mt-2.5 flex items-center gap-1.5 border-t border-white/[0.06] pt-2.5 text-[10.5px] text-[#86EFAC]">
            <Check className="h-3 w-3 shrink-0" aria-hidden />
            Connected · {test.latency}ms · {test.model} replied
          </p>
        ) : test.state === "error" ? (
          <p className="mt-2.5 flex items-start gap-1.5 border-t border-white/[0.06] pt-2.5 text-[10.5px] leading-relaxed text-[#FCA5A5]">
            <AlertTriangle className="mt-[2px] h-3 w-3 shrink-0" aria-hidden />
            {test.message}
          </p>
        ) : null}
      </section>

      <details className="group border-t border-white/[0.07] pt-5">
        <summary className="cursor-pointer list-none text-[11.5px] font-medium text-[#D4D4D8] marker:hidden">
          Research access{" "}
          <span className="font-normal text-[#52525B]">
            · optional, improves reviews and competitors
          </span>
        </summary>
        <p className="mt-2 text-[11px] leading-relaxed text-[#71717A]">
          Tavily is preferred for public reviews, profiles and competitors.
          Firecrawl reads a supplied business site and covers search when Tavily
          is absent. Jina is an extraction fallback. Without either, a supplied
          website can still be read, but profiles and reviews are skipped.
        </p>
        <div className="mt-3 space-y-3">
          <div>
            <label
              htmlFor="onboard-firecrawl"
              className="mb-1.5 block text-[11px] font-medium text-[#A1A1AA]"
            >
              Firecrawl API key
            </label>
            <SecretInput
              id="onboard-firecrawl"
              value={config.firecrawlKey}
              onChange={(value) =>
                onChange({ ...config, firecrawlKey: value })
              }
              placeholder="fc-…"
              ariaLabel="Firecrawl API key"
            />
          </div>
          <div>
            <label
              htmlFor="onboard-tavily"
              className="mb-1.5 block text-[11px] font-medium text-[#A1A1AA]"
            >
              Tavily API key
            </label>
            <SecretInput
              id="onboard-tavily"
              value={config.tavilyKey}
              onChange={(value) => onChange({ ...config, tavilyKey: value })}
              placeholder="tvly-…"
              ariaLabel="Tavily API key"
            />
          </div>
          <div>
            <label
              htmlFor="onboard-jina"
              className="mb-1.5 block text-[11px] font-medium text-[#A1A1AA]"
            >
              Jina Reader key
            </label>
            <SecretInput
              id="onboard-jina"
              value={config.jinaKey}
              onChange={(value) => onChange({ ...config, jinaKey: value })}
              placeholder="jina_… (optional)"
              ariaLabel="Jina Reader API key"
            />
          </div>
        </div>
      </details>

      <p className="flex items-start gap-2 border-t border-white/[0.07] pt-4 text-[10.5px] leading-relaxed text-[#52525B]">
        <Lock className="mt-[2px] h-3 w-3 shrink-0" aria-hidden />
        Keys live in this tab&apos;s session storage and are sent only with your
        runs. The server never writes them to the audit.
      </p>
    </div>
  );
}
