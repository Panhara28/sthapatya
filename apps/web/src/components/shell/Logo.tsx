"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";

import { cn } from "@/lib/utils";

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { t, href } = useI18n();
  return (
    <Link href={href("/")} className={cn("group flex min-w-0 items-center gap-2.5", className)} aria-label="Sthāpatya home">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden className="shrink-0 text-hud hud-glow-text">
        <polygon points="13,1.5 23.5,7.5 23.5,18.5 13,24.5 2.5,18.5 2.5,7.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
        <polygon points="13,7 18.5,10 13,13 7.5,10" fill="currentColor" fillOpacity="0.85" />
        <polyline points="7.5,10 7.5,16 13,19 18.5,16 18.5,10" fill="none" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.7" />
        <line x1="13" y1="13" x2="13" y2="19" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.7" />
      </svg>
      {!compact && <span className="flex min-w-0 flex-col leading-none">
        <span className="truncate font-mono text-[14px] font-bold tracking-[0.2em] uppercase">Sthāpatya</span>
        <span className="hud-label mt-1 hidden truncate text-[9px] sm:block">{t.brand.subtitle}</span>
      </span>}
    </Link>
  );
}
