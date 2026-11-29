import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

export function AppTopBar({
  back,
  title,
  actions,
  wide = false,
}: {
  back?: { href: string; label: string };
  title?: string;
  actions?: ReactNode;
  wide?: boolean;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#09090B]/95">
      <div
        className={`mx-auto flex h-[58px] w-full items-center justify-between gap-4 ${
          wide
            ? "max-w-[1600px] px-3 sm:px-5 lg:px-6"
            : "max-w-[1240px] px-4 sm:px-7"
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          {back ? (
            <>
              <Link
                href={back.href}
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] px-1 text-[11.5px] text-[#A1A1AA] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                {back.label}
              </Link>
              <span className="h-3 w-px bg-white/[0.1]" aria-hidden />
            </>
          ) : null}
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[14px] font-semibold tracking-[-0.04em] text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40"
          >
            <span className="grid h-6 w-6 place-items-center rounded-[6px] border border-white/[0.12] bg-[#151518]">
              <Sparkles className="h-3 w-3 text-ember" aria-hidden />
            </span>
            Northstar
          </Link>
          {title ? (
            <>
              <span className="h-3 w-px bg-white/[0.1]" aria-hidden />
              <span className="truncate text-[11.5px] text-[#71717A]">
                {title}
              </span>
            </>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      </div>
    </header>
  );
}
