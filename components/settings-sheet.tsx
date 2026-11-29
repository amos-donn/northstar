"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Plug,
  X,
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
import { cn } from "@/lib/ui-utils";
import {
  Button,
  IconButton,
  MicroLabel,
  Select,
  Sheet,
} from "./ui";
import { useToast } from "./toast";

type TestState =
  | { state: "idle" }
  | { state: "testing" }
  | { state: "ok"; latency: number; model: string }
  | { state: "error"; message: string };

export function SecretInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
  id,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  id?: string;
  autoFocus?: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        autoFocus={autoFocus}
        autoComplete="off"
        spellCheck={false}
        className="input-box h-10 w-full pl-3 pr-[66px] font-mono text-[11.5px] tracking-[0.01em]"
      />
      <div className="absolute right-1 top-1 flex items-center">
        <IconButton
          label={visible ? "Hide key" : "Show key"}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? (
            <EyeOff className="h-3.5 w-3.5" aria-hidden />
          ) : (
            <Eye className="h-3.5 w-3.5" aria-hidden />
          )}
        </IconButton>
        {value ? (
          <IconButton label="Clear key" onClick={() => onChange("")}>
            <X className="h-3.5 w-3.5" aria-hidden />
          </IconButton>
        ) : null}
      </div>
    </div>
  );
}

export function SettingsSheet({
  open,
  onClose,
  config,
  onChange,
  onForget,
}: {
  open: boolean;
  onClose: () => void;
  config: ByokConfig;
  onChange: (config: ByokConfig) => void;
  onForget: () => void;
}) {
  const notify = useToast();
  const def = getProvider(config.provider);
  const [test, setTest] = useState<TestState>({ state: "idle" });

  const isCustomModel = !def.models.some(
    (model) => model.id === config.model,
  );

  useEffect(() => {
    setTest({ state: "idle" });
  }, [config.provider, config.apiKey, config.model]);

  const detected = useMemo(
    () => detectProviderFromKey(config.apiKey),
    [config.apiKey],
  );
  const formatMatches = keyMatchesProvider(config.provider, config.apiKey);

  function chooseProvider(providerId: ProviderId) {
    if (providerId === config.provider) return;
    const next = getProvider(providerId);
    onChange({
      ...config,
      provider: providerId,
      model: next.defaultModel,
    });
  }

  function handleKeyChange(nextKey: string) {
    const nextProvider = detectProviderFromKey(nextKey);
    if (
      nextProvider &&
      nextKey.trim().length >= 20 &&
      nextProvider !== config.provider
    ) {
      const providerDef = getProvider(nextProvider);
      onChange({
        ...config,
        apiKey: nextKey,
        provider: nextProvider,
        model: providerDef.defaultModel,
      });
      notify(`Provider set to ${providerDef.name}`, {
        description: "Detected from the pasted key.",
        kind: "success",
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

  const testDisabled = config.apiKey.trim().length < 8 || test.state === "testing";

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow="Bring your own key"
      title="Intelligence settings"
      width={480}
      footer={
        <div className="space-y-3">
          <p className="flex items-start gap-2 text-[10.5px] leading-relaxed text-faint">
            <Lock className="mt-[2px] h-3 w-3 shrink-0" aria-hidden />
            Keys live in this tab&apos;s session storage and are sent only with
            your runs. The server never logs or writes them to disk.
          </p>
          <div className="flex items-center justify-between gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onForget();
                notify("Keys forgotten", {
                  description: "Provider and research keys were cleared from this tab.",
                });
                onClose();
              }}
              className="text-[#FCA5A5] hover:text-[#FECACA]"
            >
              Forget keys
            </Button>
            <Button variant="primary" size="md" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        <p className="text-[11.5px] leading-relaxed text-ash">
          Pick a provider, paste a key, choose a model. Northstar routes each run
          through your key: Anthropic, OpenAI, Groq, OpenRouter, or Google AI
          Studio.
        </p>

        {/* Provider */}
        <section>
          <div className="flex items-center justify-between">
            <MicroLabel>Provider</MicroLabel>
            <span className="text-[10.5px] text-[#52525B]">5 options</span>
          </div>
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
              className="h-10"
            />
          </div>
          <div className="mt-2 flex items-center gap-2 text-[10.5px] text-faint">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: def.marker }}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate">{def.tagline}</span>
            <a
              href={def.keyDocsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[#A1A1AA] underline decoration-white/15 underline-offset-2 transition-colors hover:text-white"
            >
              Get key
              <ArrowUpRight className="h-2.5 w-2.5" aria-hidden />
            </a>
          </div>
        </section>

        {/* Key */}
        <section>
          <div className="flex items-center justify-between gap-3">
            <MicroLabel>API key</MicroLabel>
            <a
              href={def.keyDocsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-[#A1A1AA] underline decoration-white/15 underline-offset-2 transition-colors hover:text-white"
            >
              {def.keyHint}
              <ArrowUpRight className="h-2.5 w-2.5" aria-hidden />
            </a>
          </div>
          <div className="mt-2.5">
            <SecretInput
              value={config.apiKey}
              onChange={handleKeyChange}
              placeholder={def.keyPlaceholder}
              ariaLabel={`${def.name} API key`}
              autoFocus
            />
          </div>

          <div className="mt-2 flex min-h-[18px] items-start gap-1.5 text-[10.5px] leading-relaxed">
            {!config.apiKey ? (
              <span className="text-faint">
                Stored in this tab only. Get a key from {def.name}.
              </span>
            ) : formatMatches ? (
              <>
                <Check className="mt-[2px] h-3 w-3 shrink-0 text-[#4ADE80]" aria-hidden />
                <span className="text-[#86EFAC]">
                  Format matches {def.name}.
                </span>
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
              <span className="text-faint">Keep typing — the format check runs as you paste.</span>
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

        {/* Model */}
        <section>
          <MicroLabel>Model</MicroLabel>
          <div className="mt-2.5">
            <Select
              ariaLabel="Model"
              value={isCustomModel ? "__custom" : config.model}
              onChange={(next) => {
                onChange({
                  ...config,
                  model: next === "__custom" ? "" : next,
                });
              }}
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

        {/* Connection test */}
        <section className="rounded-[8px] border border-white/[0.08] bg-[#0D0D0F] p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[12px] font-medium text-[#FAFAFA]">Verify the key</p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-[#71717A]">
                Sends one short prompt to {def.name}. Costs a few tokens.
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={testConnection}
              disabled={testDisabled}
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

        {/* Research keys */}
        <section className="border-t border-white/[0.07] pt-5">
          <div className="flex items-center justify-between">
            <MicroLabel>Research access</MicroLabel>
            <span className="text-[10.5px] text-[#52525B]">Optional</span>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-[#71717A]">
            Tavily is preferred for reviews, profiles and competitors.
            Firecrawl reads a supplied business site, maps its key subpages, and
            covers search if Tavily is absent. Jina is an extraction fallback.
            Without a search key, a supplied website can still be read, but
            profiles and reviews are skipped.
          </p>

          <div className="mt-3 space-y-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <label
                  htmlFor="firecrawl-key"
                  className="text-[11.5px] font-medium text-[#A1A1AA]"
                >
                  Firecrawl API key
                </label>
                <a
                  href="https://www.firecrawl.dev"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[#71717A] hover:text-white"
                >
                  Get a key
                  <ArrowUpRight className="h-2.5 w-2.5" aria-hidden />
                </a>
              </div>
              <SecretInput
                id="firecrawl-key"
                value={config.firecrawlKey}
                onChange={(value) => onChange({ ...config, firecrawlKey: value })}
                placeholder="fc-…"
                ariaLabel="Firecrawl API key"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <label
                  htmlFor="tavily-key"
                  className="text-[11.5px] font-medium text-[#A1A1AA]"
                >
                  Tavily API key
                </label>
                <a
                  href="https://tavily.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[#71717A] hover:text-white"
                >
                  Get a key
                  <ArrowUpRight className="h-2.5 w-2.5" aria-hidden />
                </a>
              </div>
              <SecretInput
                id="tavily-key"
                value={config.tavilyKey}
                onChange={(value) => onChange({ ...config, tavilyKey: value })}
                placeholder="tvly-…"
                ariaLabel="Tavily API key"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <label
                  htmlFor="jina-key"
                  className="text-[11.5px] font-medium text-[#A1A1AA]"
                >
                  Jina Reader key
                </label>
                <a
                  href="https://jina.ai/reader"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[#71717A] hover:text-white"
                >
                  Get a key
                  <ArrowUpRight className="h-2.5 w-2.5" aria-hidden />
                </a>
              </div>
              <SecretInput
                id="jina-key"
                value={config.jinaKey}
                onChange={(value) => onChange({ ...config, jinaKey: value })}
                placeholder="jina_… (optional)"
                ariaLabel="Jina Reader API key"
              />
            </div>
          </div>
        </section>
      </div>
    </Sheet>
  );
}
