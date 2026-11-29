"use client";

import { Command, KeyRound, Search } from "lucide-react";
import type { MenuAction } from "./ui";
import { Menu, Tooltip } from "./ui";

function NorthstarMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[16px] w-[16px] shrink-0 text-ember"
      aria-hidden
    >
      <path
        d="M12 1.2l3.1 7.7 7.7 3.1-7.7 3.1L12 22.8l-3.1-7.7L1.2 12l7.7-3.1z"
        fill="currentColor"
      />
    </svg>
  );
}

export function AppHeader({
  providerName,
  modelName,
  providerMarker,
  hasKey,
  onOpenSettings,
  onOpenPalette,
  menuActions,
}: {
  providerName: string;
  modelName: string;
  providerMarker: string;
  hasKey: boolean;
  onOpenSettings: () => void;
  onOpenPalette: () => void;
  menuActions: MenuAction[];
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#09090B]/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1320px] items-center justify-between gap-3 px-5 sm:px-8">
        <a
          href="#top"
          className="flex shrink-0 items-center gap-2 rounded-[5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/45"
          aria-label="Northstar home"
        >
          <NorthstarMark />
          <span className="text-[17px] font-semibold leading-none tracking-[-0.035em] text-[#FAFAFA]">
            Northstar
          </span>
        </a>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Tooltip label="Command palette">
            <button
              type="button"
              onClick={onOpenPalette}
              aria-label="Open command palette"
              className="control inline-flex h-8 items-center gap-2 rounded-[7px] px-2.5 text-[12px] text-[#A1A1AA] transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/45"
            >
              <Search className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden text-[12px] md:inline">Commands</span>
              <kbd className="hidden items-center gap-0.5 rounded-[4px] border border-white/[0.09] bg-[#0D0D0F] px-1.5 py-0.5 font-mono text-[9.5px] leading-none text-[#71717A] sm:inline-flex">
                <Command className="h-[9px] w-[9px]" aria-hidden />K
              </kbd>
            </button>
          </Tooltip>

          <Tooltip label={hasKey ? "Configure provider & key" : "Add your AI key"}>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label={
                hasKey
                  ? `Provider ${providerName}. Open intelligence settings`
                  : "Add your AI key"
              }
              className="control inline-flex h-8 max-w-[230px] items-center gap-2 rounded-[7px] px-2.5 text-[11.5px] text-[#D4D4D8] transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/45"
            >
              <span
                className="h-[5px] w-[5px] shrink-0 rounded-full"
                style={{ backgroundColor: hasKey ? providerMarker : "#FF5A1F" }}
                aria-hidden
              />
              <span className="hidden truncate sm:inline">
                {hasKey ? providerName : "Add AI key"}
              </span>
              <span className="truncate sm:hidden">
                {hasKey ? providerName : "AI key"}
              </span>
              {hasKey ? (
                <span className="hidden truncate font-mono text-[10px] text-[#71717A] lg:inline">
                  {modelName}
                </span>
              ) : null}
              <KeyRound className="hidden h-3 w-3 shrink-0 text-[#71717A] sm:block" aria-hidden />
            </button>
          </Tooltip>

          <Menu actions={menuActions} label="Workspace menu" />
        </div>
      </div>
    </header>
  );
}
