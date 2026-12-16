"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Vertical list of steps in the side rail; doubles as navigation. */
export function StepLog({ labels, current, visited, onSelect }: { labels: string[]; current: number; visited: number; onSelect: (i: number) => void }) {
  return (
    <ol className="py-1">
      {labels.map((label, i) => {
        const active = i === current;
        const done = i < current || (i <= visited && !active);
        return (
          <li key={i}>
            <button
              type="button"
              onClick={() => onSelect(i)}
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex w-full items-center gap-2.5 border-l-2 px-3 py-1.5 text-left text-[12.5px] transition-colors",
                active ? "border-l-hud bg-accent font-medium text-foreground" : "border-l-transparent text-muted-foreground hover:bg-accent/60 hover:text-foreground",
              )}
            >
              <span className={cn("w-5 font-mono text-[10px] tabular-nums", active ? "text-hud" : done ? "text-[color-mix(in_srgb,var(--accent)_70%,transparent)]" : "")}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="flex-1 truncate">{label}</span>
              {active ? <span className="hud-blink size-1.5 bg-hud" /> : done ? <Check className="size-3 text-hud/70" /> : null}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
