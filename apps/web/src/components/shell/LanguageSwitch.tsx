"use client";

import { Languages } from "lucide-react";
import { useI18n, useSwitchLocale } from "@/i18n/client";
import { LOCALES, LOCALE_NAMES } from "@/i18n/dict";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** EN | ខ្មែរ segmented switch (or a single toggle button in the collapsed rail). */
export function LanguageSwitch({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { locale, t } = useI18n();
  const switchTo = useSwitchLocale();

  if (compact) {
    const next = locale === "en" ? "km" : "en";
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              lang={next}
              aria-label={`${t.nav.language}: ${LOCALE_NAMES[next].native}`}
              onClick={() => switchTo(next)}
              className={cn("grid h-8 w-9 place-items-center rounded-sm border border-line-strong font-mono text-[10px] font-semibold text-muted-foreground transition-colors hover:border-hud hover:text-foreground", className)}
            />
          }
        >
          {LOCALE_NAMES[next].short}
        </TooltipTrigger>
        <TooltipContent side="right" sideOffset={8} className="font-mono text-[11px]">
          {t.nav.language} → {LOCALE_NAMES[next].native}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div role="group" aria-label={t.nav.language} className={cn("flex items-center gap-1", className)}>
      <Languages className="size-3.5 text-muted-foreground" aria-hidden />
      <div className="flex rounded-sm border border-line-strong p-0.5">
        {LOCALES.map((l) => (
          <button
            key={l}
            type="button"
            lang={l}
            aria-pressed={locale === l}
            onClick={() => locale !== l && switchTo(l)}
            className={cn(
              "rounded-[2px] px-2 py-0.5 font-mono text-[10.5px] font-semibold transition-colors",
              locale === l ? "bg-accent text-hud" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {LOCALE_NAMES[l].short}
          </button>
        ))}
      </div>
    </div>
  );
}
