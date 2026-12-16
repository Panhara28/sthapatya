"use client";

import { useEffect, useRef, useState } from "react";
import { animate } from "motion/react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { MetricDef } from "@atlas/content";
import { formatMetric, metricTone } from "@/lib/format";
import { cn } from "@/lib/utils";

function useTween(value: number) {
  const [display, setDisplay] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const controls = animate(from.current, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        from.current = v;
        setDisplay(v);
      },
    });
    return () => controls.stop();
  }, [value]);
  return display;
}

function Tile({ def, value, prev, compact }: { def: MetricDef; value: number; prev?: number; compact?: boolean }) {
  const shown = useTween(value);
  const tone = metricTone(def, value);
  const delta = prev === undefined ? 0 : value - prev;
  const better = def.goodWhen === "none" ? null : def.goodWhen === "low" ? delta < 0 : delta > 0;
  const toneVar = tone === "good" ? "var(--good)" : tone === "bad" ? "var(--bad)" : "var(--fg-muted)";
  return (
    <div
      className={cn("hud-panel relative overflow-hidden px-3 py-2 transition-colors duration-500", tone === "bad" && "border-[color-mix(in_srgb,var(--bad)_45%,transparent)]")}
      style={{ ["--tone" as string]: toneVar }}
    >
      <span className="absolute inset-x-0 top-0 h-[2px] bg-[var(--tone)] opacity-70 shadow-[0_0_10px_var(--tone)] transition-colors duration-500" />
      <div className="flex items-center justify-between gap-2">
        <span className="hud-label truncate text-[9.5px]">{def.label}</span>
        <span className={cn("size-1.5 shrink-0 bg-[var(--tone)] transition-colors duration-500", tone === "bad" && "hud-blink")} />
      </div>
      <div className="mt-0.5 flex items-baseline gap-1.5">
        <span className={cn("font-mono font-semibold tabular-nums tracking-tight", compact ? "text-base" : "text-[22px]", tone === "bad" ? "text-[var(--bad)]" : tone === "good" ? "text-foreground" : "text-foreground")}>
          {formatMetric(shown, def.format)}
        </span>
        {delta !== 0 && (
          <span className={cn("flex items-center font-mono text-[10px] font-semibold", better === null ? "text-muted-foreground" : better ? "text-[var(--good)]" : "text-[var(--bad)]")}>
            {delta > 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
          </span>
        )}
      </div>
    </div>
  );
}

export function MetricTiles({ defs, values, prev, compact }: { defs: MetricDef[]; values: Record<string, number>; prev?: Record<string, number>; compact?: boolean }) {
  return (
    <div className={cn("grid gap-2", compact ? "grid-cols-3 sm:grid-cols-5" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5")}>
      {defs.map((d) => (
        <Tile key={d.key} def={d} value={values[d.key] ?? 0} prev={prev?.[d.key]} compact={compact} />
      ))}
    </div>
  );
}
