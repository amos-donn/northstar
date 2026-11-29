import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Gauge,
  Globe2,
  KeyRound,
  ShieldCheck,
} from "lucide-react";
import { Ambient } from "@/components/ambient";
import { AppTopBar } from "@/components/app-top-bar";
import { PixelGrid } from "@/components/pixel-grid";

const STEPS = [
  {
    number: "01",
    title: "Tell us about the business",
    body: "Name, town, website, a few real photos, and the season that matters most. No account, no sales call.",
  },
  {
    number: "02",
    title: "We read the public record",
    body: "Live PageSpeed measurements, mobile view, public reviews, local competitors, and the current site — all in one bounded run.",
  },
  {
    number: "03",
    title: "Leave with the work",
    body: "A saved audit with evidence, a prioritized 30/60/90 plan, and a three-page replacement site you can download and publish.",
  },
];

export default function Page() {
  return (
    <div className="relative min-h-screen">
      <Ambient warm />
      <AppTopBar
        actions={
          <Link
            href="/dashboard"
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-white/[0.12] bg-[#18181B] px-3 text-[11.5px] font-medium text-[#FAFAFA] transition-colors hover:border-white/[0.2] hover:bg-[#1F1F23] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40"
          >
            Dashboard
            <ArrowUpRight className="h-3 w-3" aria-hidden />
          </Link>
        }
      />

      <main>
        <section className="relative isolate overflow-hidden">
          <div className="mx-auto flex min-h-[calc(100svh-58px)] w-full max-w-[1180px] flex-col items-center justify-center px-5 py-20 text-center sm:px-8 sm:py-24">
            <PixelGrid className="opacity-90" />

            <div className="relative z-10 flex max-w-[860px] flex-col items-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.09] bg-[#111113]/80 px-3 py-1.5 text-[10.5px] font-medium text-[#A1A1AA]">
                <span className="h-1.5 w-1.5 rounded-full bg-ember" aria-hidden />
                Digital presence, handled · Vermont
              </span>

              <h1 className="mt-6 text-[clamp(2.7rem,6.2vw,5rem)] font-semibold leading-[0.94] tracking-[-0.06em] text-[#FAFAFA]">
                Your next customer
                <br />
                is <span className="text-ember">already looking.</span>
              </h1>

              <p className="mt-6 max-w-[56ch] text-[14.5px] leading-relaxed text-[#A1A1AA] sm:text-[15px]">
                Northstar measures how your business shows up online,
                benchmarks the places down the road, and writes a complete
                replacement site. One run, with evidence you can check.
              </p>

              <div className="mt-8 flex flex-col items-center gap-4">
                <Link
                  href="/dashboard?welcome=1"
                  className="group inline-flex h-12 items-center justify-center gap-2 rounded-[8px] border border-[#FF5A1F] bg-[#FF5A1F] px-6 text-[14px] font-semibold tracking-[-0.01em] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25),0_10px_30px_-12px_rgba(249,115,22,0.55)] transition-[background-color,border-color,transform] hover:border-[#FF6E38] hover:bg-[#FF6E38] active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/50"
                >
                  Improve my business today
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </Link>
                <a
                  href="#how-it-works"
                  className="text-[11.5px] text-[#71717A] underline decoration-white/15 underline-offset-4 transition-colors hover:text-[#D4D4D8]"
                >
                  See how a run works
                </a>
              </div>

              <div className="mt-9 flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5 text-[11px] text-[#71717A]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#4ADE80]/80" aria-hidden />
                  Public data only
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5" aria-hidden />
                  Bring your own AI key
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe2 className="h-3.5 w-3.5" aria-hidden />
                  No account needed
                </span>
              </div>
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          className="border-t border-white/[0.07] bg-[#09090B]/60"
        >
          <div className="mx-auto w-full max-w-[1180px] px-5 py-16 sm:px-8 sm:py-20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#71717A]">
                  How it works
                </p>
                <h2 className="mt-2 max-w-[18ch] text-[clamp(1.8rem,3vw,2.6rem)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#FAFAFA]">
                  An audit, not a pitch deck.
                </h2>
              </div>
              <p className="max-w-[42ch] text-[12.5px] leading-relaxed text-[#71717A]">
                Every phase is visible while it runs. The numbers are measured,
                the research is cited, and the result is saved so you can come
                back to it.
              </p>
            </div>

            <ol className="mt-10 grid gap-px overflow-hidden rounded-[11px] border border-white/[0.08] bg-white/[0.07] md:grid-cols-3">
              {STEPS.map((step) => (
                <li
                  key={step.number}
                  className="relative bg-[#0D0D0F] p-6 sm:p-7"
                >
                  <span className="font-mono text-[10px] tabular-nums text-[#3F3F46]">
                    {step.number}
                  </span>
                  <h3 className="mt-4 text-[15px] font-medium tracking-[-0.02em] text-[#FAFAFA]">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 max-w-[38ch] text-[12px] leading-relaxed text-[#71717A]">
                    {step.body}
                  </p>
                  <Check
                    className="absolute right-6 top-6 h-3.5 w-3.5 text-[#3F3F46]"
                    aria-hidden
                  />
                </li>
              ))}
            </ol>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-[11px] text-[#52525B]">
              <span className="inline-flex items-center gap-1.5">
                <Gauge className="h-3.5 w-3.5" aria-hidden />
                Google Lighthouse measurements
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                Accessibility guardrails on every page
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Globe2 className="h-3.5 w-3.5" aria-hidden />
                Vermont vertical and seasonal playbooks
              </span>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.07]">
        <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-2 px-5 py-7 text-[10.5px] text-[#52525B] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>Northstar · Built for Vermont main street.</p>
          <p>
            Public business information only. Your provider key stays in your
            browser.
          </p>
        </div>
      </footer>
    </div>
  );
}
