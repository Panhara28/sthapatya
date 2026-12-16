"use client";

import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/client";

const ITEMS = [
  { label: "request" as const, el: <circle cx={7} cy={7} r={3.2} fill="var(--c-request)" /> },
  { label: "response" as const, el: <circle cx={7} cy={7} r={3.2} fill="var(--c-response)" /> },
  {
    label: "failed" as const,
    el: (
      <g>
        <rect x={3} y={3} width={8} height={8} fill="none" stroke="var(--c-error)" strokeWidth={1.2} transform="rotate(45 7 7)" />
        <path d="M 5.3 5.3 L 8.7 8.7 M 8.7 5.3 L 5.3 8.7" stroke="var(--c-error)" strokeWidth={1.4} />
      </g>
    ),
  },
  { label: "background" as const, el: <rect x={4} y={4} width={6} height={6} fill="var(--c-background)" /> },
];

export function Legend({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <div className={cn("hud-label flex flex-wrap items-center gap-x-3 gap-y-1 rounded-sm border bg-scene/85 px-2.5 py-1.5 text-[9.5px] backdrop-blur", className)}>
      {ITEMS.map((i) => (
        <span key={i.label} className="flex items-center gap-1">
          <svg width={14} height={14} aria-hidden>{i.el}</svg>
          {t.legend[i.label]}
        </span>
      ))}
    </div>
  );
}
