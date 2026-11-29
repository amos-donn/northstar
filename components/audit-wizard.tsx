"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import {
  defaultByok,
  hasAiKey,
  readByok,
  writeByok,
  type ByokConfig,
} from "@/lib/byok";
import { runEstimate } from "@/lib/estimate";
import {
  getSeason,
  getVertical,
  SEASONS,
  VERTICALS,
} from "@/lib/playbooks";
import { getProvider, modelLabel } from "@/lib/providers";
import type { BusinessSeason, BusinessVertical } from "@/lib/types";
import { Ambient } from "./ambient";
import { AppTopBar } from "./app-top-bar";
import { IntelligenceFields } from "./intelligence-fields";
import { PhotoUploader, type DraftPhoto } from "./photo-uploader";
import { Button, MicroLabel, Select } from "./ui";

const STEPS = [
  {
    id: "business",
    label: "The business",
    description: "Name, town, optional site, season",
  },
  {
    id: "photos",
    label: "Photos",
    description: "Real images, resized here",
  },
  {
    id: "intelligence",
    label: "Intelligence",
    description: "Provider key and model",
  },
  {
    id: "review",
    label: "Review",
    description: "Check it, then run",
  },
] as const;

function websiteLooksValid(value: string): boolean {
  return /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}([/?#].*)?$/i.test(
    value.trim().replace(/^https?:\/\//i, ""),
  );
}

export function AuditWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [town, setTown] = useState("");
  const [website, setWebsite] = useState("");
  const [vertical, setVertical] = useState<BusinessVertical>("other");
  const [season, setSeason] = useState<BusinessSeason>("year_round");
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [config, setConfig] = useState<ByokConfig>(defaultByok);
  const [configReady, setConfigReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const stored = readByok();
    if (stored) setConfig(stored);
    setConfigReady(true);
  }, []);

  useEffect(() => {
    if (configReady) writeByok(config);
  }, [config, configReady]);

  const hasKey = hasAiKey(config);
  const hasSearchKey = Boolean(
    config.firecrawlKey.trim() || config.tavilyKey.trim(),
  );
  const hasPublicSource = Boolean(website.trim() || hasSearchKey);
  const provider = getProvider(config.provider);
  const activeModel = modelLabel(config.provider, config.model);
  const estimate = useMemo(() => runEstimate(photos.length), [photos.length]);
  const verticalPlaybook = getVertical(vertical);
  const seasonPlaybook = getSeason(season);

  function businessError(): string | null {
    if (name.trim().length < 2) return "Add the business name.";
    if (town.trim().length < 2) return "Add the town or city.";
    if (website.trim() && !websiteLooksValid(website)) {
      return "That website URL doesn't look right. Use example.com or https://example.com.";
    }
    return null;
  }

  function go(nextStep: number) {
    setError(null);
    setStep(Math.max(0, Math.min(STEPS.length - 1, nextStep)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function continueStep() {
    if (step === 0) {
      const message = businessError();
      if (message) {
        setError(message);
        return;
      }
    }
    if (step === 2 && !hasKey) {
      setError("Add your provider API key before continuing.");
      return;
    }
    go(step + 1);
  }

  async function runAudit() {
    if (submitting) return;
    const message = businessError();
    if (message) {
      setError(message);
      setStep(0);
      return;
    }
    if (!hasKey) {
      setError("Add your provider API key before running the audit.");
      setStep(2);
      return;
    }
    if (!hasPublicSource) {
      setError(
        "Add a Firecrawl or Tavily key under Intelligence → Research access. Without a website, Northstar needs search access to read public profiles and reviews.",
      );
      setStep(2);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/audits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: name.trim(),
          town: town.trim(),
          websiteUrl: website.trim() || undefined,
          vertical,
          season,
          provider: config.provider,
          model: config.model,
          photos: photos.map((photo) => ({
            alt: photo.alt,
            dataUrl: photo.dataUrl,
            thumb: photo.thumb,
          })),
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        id?: string;
        error?: string;
      } | null;
      if (!response.ok || !payload?.id) {
        throw new Error(
          payload?.error ??
            `The audit could not be created (HTTP ${response.status}).`,
        );
      }
      writeByok(config);
      router.push(`/audits/${payload.id}?autorun=1`);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The audit could not be created.",
      );
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen">
      <Ambient />

      <AppTopBar
        back={{ href: "/dashboard", label: "Dashboard" }}
        title="New audit"
        actions={
          <span className="hidden items-center gap-1.5 text-[10.5px] text-[#52525B] sm:inline-flex">
            <Lock className="h-3 w-3" aria-hidden />
            Keys stay in this tab
          </span>
        }
      />

      <main className="mx-auto w-full max-w-[1120px] px-5 pb-16 pt-8 sm:px-8 sm:pt-12">
        <div className="grid gap-8 lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-10">
          <aside className="lg:pt-2">
            <div className="flex items-center justify-between lg:hidden">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
                Step {step + 1} of {STEPS.length}
              </p>
              <p className="text-[11px] text-[#A1A1AA]">{STEPS[step].label}</p>
            </div>
            <div className="mt-3 flex gap-1.5 lg:hidden">
              {STEPS.map((item, index) => (
                <span
                  key={item.id}
                  className={`h-1 flex-1 rounded-full ${
                    index <= step ? "bg-ember" : "bg-white/[0.08]"
                  }`}
                />
              ))}
            </div>

            <ol className="mt-6 hidden space-y-1 lg:block">
              {STEPS.map((item, index) => {
                const complete = index < step;
                const active = index === step;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (index <= step) go(index);
                      }}
                      disabled={index > step}
                      aria-current={active ? "step" : undefined}
                      className={`flex w-full items-start gap-3 rounded-[8px] px-2.5 py-2.5 text-left transition-colors ${
                        active
                          ? "bg-white/[0.04]"
                          : "hover:bg-white/[0.025] disabled:hover:bg-transparent"
                      }`}
                    >
                      <span
                        className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[9.5px] font-medium ${
                          complete
                            ? "border-[#4ADE80]/30 bg-[#4ADE80]/10 text-[#86EFAC]"
                            : active
                              ? "border-ember/50 bg-ember/10 text-ember"
                              : "border-white/[0.12] bg-[#111113] text-[#52525B]"
                        }`}
                      >
                        {complete ? (
                          <Check className="h-2.5 w-2.5" aria-hidden />
                        ) : (
                          index + 1
                        )}
                      </span>
                      <span className="min-w-0">
                        <span
                          className={`block text-[12px] font-medium ${
                            active ? "text-[#FAFAFA]" : "text-[#A1A1AA]"
                          }`}
                        >
                          {item.label}
                        </span>
                        <span className="mt-0.5 block text-[10px] leading-relaxed text-[#52525B]">
                          {item.description}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="mt-6 hidden rounded-[8px] border border-white/[0.07] bg-[#0D0D0F] p-3 lg:block">
              <p className="flex items-center gap-1.5 text-[10px] font-medium text-[#71717A]">
                <ShieldCheck className="h-3 w-3" aria-hidden />
                Public data only
              </p>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-[#52525B]">
                Northstar reads public pages and reviews. No private records, no
                forms, no contact with anyone.
              </p>
            </div>
          </aside>

          <section className="panel overflow-hidden">
            <header className="border-b border-white/[0.07] px-5 py-5 sm:px-7 sm:py-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
                Step {step + 1} · {STEPS[step].label}
              </p>
              <h1 className="mt-2 text-[clamp(1.55rem,2.8vw,2.1rem)] font-semibold leading-[1.05] tracking-[-0.045em] text-[#FAFAFA]">
                {step === 0
                  ? "Start with the business."
                  : step === 1
                    ? "Add a few real photos."
                    : step === 2
                      ? "Choose the intelligence."
                      : "Review, then run."}
              </h1>
              <p className="mt-2 max-w-[62ch] text-[12px] leading-relaxed text-[#71717A]">
                {step === 0
                  ? "This is the public identity the audit will work from. Leave the website blank if the business has none; Northstar treats that as no current site and audits the public record instead."
                  : step === 1
                    ? "Owner-supplied photos are used first in the replacement site. They are resized in this browser before they are saved with the audit."
                    : step === 2
                      ? "Northstar is bring-your-own-key. Pick a provider, paste a key, and verify it. The same key powers research synthesis and the site build."
                      : "The details are locked once the run starts. If something is wrong, go back now; afterwards, start a new audit to change it."}
              </p>
            </header>

            <div className="px-5 py-6 sm:px-7">
              {step === 0 ? (
                <div className="space-y-6">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <label className="block sm:col-span-2">
                      <span className="mb-1.5 block text-[11.5px] font-medium text-[#D4D4D8]">
                        Business name
                      </span>
                      <input
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        autoFocus
                        autoComplete="organization"
                        placeholder="Maple Ridge Hardware"
                        className="input-box h-11 px-3 text-[13px]"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-[11.5px] font-medium text-[#D4D4D8]">
                        Town or city
                      </span>
                      <input
                        value={town}
                        onChange={(event) => setTown(event.target.value)}
                        autoComplete="address-level2"
                        placeholder="Montpelier, VT"
                        className="input-box h-11 px-3 text-[13px]"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-[11.5px] font-medium text-[#D4D4D8]">
                        Website{" "}
                        <span className="font-normal text-[#52525B]">
                          optional
                        </span>
                      </span>
                      <input
                        value={website}
                        onChange={(event) => setWebsite(event.target.value)}
                        autoComplete="url"
                        spellCheck={false}
                        placeholder="mapleridgehardware.com"
                        className="input-box h-11 px-3 font-mono text-[11.5px]"
                      />
                      <span className="mt-1 block text-[9.5px] leading-relaxed text-[#52525B]">
                        No website? Leave this blank. Northstar will not search
                        for one; it will read public profiles and reviews
                        instead.
                      </span>
                    </label>
                  </div>

                  <div className="grid gap-5 border-t border-white/[0.07] pt-6 sm:grid-cols-2">
                    <div>
                      <MicroLabel>Business type</MicroLabel>
                      <div className="mt-2">
                        <Select
                          ariaLabel="Business type"
                          value={vertical}
                          onChange={(next) =>
                            setVertical(next as BusinessVertical)
                          }
                          options={VERTICALS.map((item) => ({
                            value: item.id,
                            label: item.label,
                            note: item.blurb,
                          }))}
                        />
                      </div>
                      <p className="mt-2 text-[10.5px] leading-relaxed text-[#52525B]">
                        {verticalPlaybook.blurb}
                      </p>
                    </div>
                    <div>
                      <MicroLabel>Busy season</MicroLabel>
                      <div className="mt-2">
                        <Select
                          ariaLabel="Busy season"
                          value={season}
                          onChange={(next) => setSeason(next as BusinessSeason)}
                          options={SEASONS.map((item) => ({
                            value: item.id,
                            label: item.label,
                            note: item.blurb,
                          }))}
                        />
                      </div>
                      <p className="mt-2 text-[10.5px] leading-relaxed text-[#52525B]">
                        {seasonPlaybook.blurb}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-[8px] border border-white/[0.07] bg-[#0B0B0D] p-3.5">
                    <p className="text-[10.5px] font-medium text-[#A1A1AA]">
                      Why this matters
                    </p>
                    <p className="mt-1.5 text-[10.5px] leading-relaxed text-[#52525B]">
                      The vertical changes the services, page names, and audit
                      checks. The season changes what a visitor needs to see
                      first. Both are stored with the saved audit.
                    </p>
                  </div>
                </div>
              ) : null}

              {step === 1 ? (
                <PhotoUploader photos={photos} onChange={setPhotos} />
              ) : null}

              {step === 2 ? (
                <IntelligenceFields config={config} onChange={setConfig} />
              ) : null}

              {step === 3 ? (
                <div className="space-y-6">
                  <div className="grid gap-px overflow-hidden rounded-[9px] border border-white/[0.08] bg-white/[0.07] sm:grid-cols-2">
                    <ReviewRow
                      label="Business"
                      value={name.trim() || "Not set"}
                      onEdit={() => go(0)}
                    />
                    <ReviewRow
                      label="Town"
                      value={town.trim() || "Not set"}
                      onEdit={() => go(0)}
                    />
                    <ReviewRow
                      label="Website"
                      value={website.trim() || "Not supplied"}
                      onEdit={() => go(0)}
                    />
                    <ReviewRow
                      label="Playbook"
                      value={`${verticalPlaybook.label} · ${seasonPlaybook.label}`}
                      onEdit={() => go(0)}
                    />
                    <ReviewRow
                      label="Photos"
                      value={
                        photos.length
                          ? `${photos.length} owner photo${photos.length === 1 ? "" : "s"}`
                          : "None — type and SVG only"
                      }
                      onEdit={() => go(1)}
                    />
                    <ReviewRow
                      label="Public source"
                      value={
                        website.trim()
                          ? website.trim()
                          : hasSearchKey
                            ? "No website · public profiles and reviews"
                            : "None — add a search key"
                      }
                      onEdit={() => go(0)}
                      warning={!hasPublicSource}
                    />
                    <ReviewRow
                      label="Intelligence"
                      value={
                        hasKey
                          ? `${provider.name} · ${activeModel}`
                          : "No key yet"
                      }
                      onEdit={() => go(2)}
                      warning={!hasKey}
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <EstimateCell label="Tokens" value={`≈ ${estimate.tokens}`} />
                    <EstimateCell label="Time" value={`${estimate.minutes} min`} />
                    <EstimateCell
                      label="Output"
                      value={`${estimate.pages} pages`}
                    />
                  </div>

                  <div className="rounded-[9px] border border-white/[0.08] bg-[#0B0B0D] p-4">
                    <p className="flex items-center gap-2 text-[11.5px] font-medium text-[#D4D4D8]">
                      <Sparkles className="h-3.5 w-3.5 text-ember" aria-hidden />
                      What the run does
                    </p>
                    <ol className="mt-3 space-y-2 text-[10.5px] leading-relaxed text-[#71717A]">
                      {[
                        "Reads the current site and maps its key pages",
                        "Measures PageSpeed, mobile, headers, DNS and sampled links",
                        "Collects public reviews, social mentions and three local competitors",
                        "Writes the audit, the 30/60/90 plan and the site",
                        "Builds a homepage plus two service/visit pages, then runs quality checks",
                      ].map((line, index) => (
                        <li key={line} className="flex gap-2.5">
                          <span className="font-mono text-[9px] text-[#3F3F46]">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span>{line}</span>
                        </li>
                      ))}
                    </ol>
                    <p className="mt-3 border-t border-white/[0.06] pt-3 text-[10px] leading-relaxed text-[#52525B]">
                      Billing is between you and {provider.name}. Northstar
                      never charges your key and never stores it with the audit.
                    </p>
                  </div>
                </div>
              ) : null}

              {error ? (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2 rounded-[8px] border border-[#F87171]/25 bg-[#F87171]/[0.06] px-3 py-2.5 text-[11.5px] leading-relaxed text-[#FCA5A5]"
                >
                  <TriangleAlert className="mt-[1px] h-3.5 w-3.5 shrink-0" aria-hidden />
                  {error}
                </div>
              ) : null}
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] bg-[#0D0D0F] px-5 py-4 sm:px-7">
              <div>
                {step > 0 ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => go(step - 1)}
                    disabled={submitting}
                  >
                    <ArrowLeft className="h-3 w-3" aria-hidden />
                    Back
                  </Button>
                ) : (
                  <span className="text-[10.5px] text-[#52525B]">
                    Step {step + 1} of {STEPS.length}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {step < STEPS.length - 1 ? (
                  <Button
                    variant="primary"
                    size="md"
                    onClick={continueStep}
                    disabled={submitting}
                  >
                    Continue
                    <ArrowRight className="h-3 w-3" aria-hidden />
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={() => void runAudit()}
                    disabled={submitting}
                    className="min-w-[132px]"
                  >
                    {submitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" aria-hidden />
                    )}
                    {submitting ? "Starting…" : "Run Audit"}
                  </Button>
                )}
              </div>
            </footer>
          </section>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[10px] text-[#52525B]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3 w-3" aria-hidden />
            Public business information only
          </span>
          <span className="inline-flex items-center gap-1.5">
            <KeyRound className="h-3 w-3" aria-hidden />
            Bring your own key
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ImagePlus className="h-3 w-3" aria-hidden />
            Photos compressed in this tab
          </span>
        </div>
      </main>
    </div>
  );
}

function ReviewRow({
  label,
  value,
  onEdit,
  warning = false,
}: {
  label: string;
  value: string;
  onEdit: () => void;
  warning?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3 bg-[#0D0D0F] px-4 py-3">
      <div className="min-w-0">
        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#52525B]">
          {label}
        </p>
        <p
          className={`mt-1 truncate text-[12px] ${
            warning ? "text-[#FCA5A5]" : "text-[#D4D4D8]"
          }`}
          title={value}
        >
          {value}
        </p>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="shrink-0 text-[10px] text-[#71717A] underline decoration-white/15 underline-offset-2 hover:text-white"
      >
        Edit
      </button>
    </div>
  );
}

function EstimateCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[8px] border border-white/[0.08] bg-[#0B0B0D] px-3.5 py-3">
      <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#52525B]">
        {label}
      </p>
      <p className="mt-1 text-[15px] font-medium tabular-nums tracking-[-0.02em] text-[#FAFAFA]">
        {value}
      </p>
    </div>
  );
}
