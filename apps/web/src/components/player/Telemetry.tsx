"use client";

import { useEffect, useRef, useState } from "react";
import { animate } from "motion/react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { MetricDef, Step } from "@atlas/content";
import { formatMetric, metricTone } from "@/lib/format";
import { cn } from "@/lib/utils";

function useTween(value: number) {
  const [display, setDisplay] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const controls = animate(from.current, value, {
      duration: 0.8,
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

const W = 112, H = 26;

/** Trace of one metric across every step, with the current step marked. */
function Trace({ values, current, tone }: { values: number[]; current: number; tone: string }) {
  const max = Math.max(...values), min = Math.min(...values);
  const span = max - min || 1;
  const x = (i: number) => (values.length === 1 ? W / 2 : (i / (values.length - 1)) * W);
  const y = (v: number) => H - 3 - ((v - min) / span) * (H - 6);
  const line = (end: number) => values.slice(0, end + 1).map((v, i) => `${i ? "L" : "M"} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  return (
    <svg width={W} height={H} viewBox={`-3 0 ${W + 6} ${H}`} className="shrink-0 overflow-visible" aria-hidden>
      <path d={line(values.length - 1)} fill="none" stroke="var(--line-strong)" strokeWidth={1} />
      <path d={line(current)} fill="none" stroke={tone} strokeWidth={1.4} style={{ transition: "d 0.5s" }} />
      <line x1={x(current)} x2={x(current)} y1={0} y2={H} stroke={tone} strokeOpacity={0.35} strokeDasharray="2 2" />
      <circle cx={x(current)} cy={y(values[current])} r={2.6} fill={tone} />
    </svg>
  );
}

function Row({ def, steps, current, prevValue }: { def: MetricDef; steps: Step[]; current: number; prevValue?: number }) {
  const value = steps[current].metrics[def.key] ?? 0;
  const shown = useTween(value);
  const tone = metricTone(def, value);
  const toneVar = tone === "good" ? "var(--good)" : tone === "bad" ? "var(--bad)" : "var(--accent)";
  const delta = prevValue === undefined ? 0 : value - prevValue;
  const better = def.goodWhen === "none" ? null : def.goodWhen === "low" ? delta < 0 : delta > 0;
  return (
    <div className="flex items-center gap-3 border-b border-border/70 px-3 py-2.5 last:border-0">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className={cn("size-1.5 shrink-0", tone === "bad" && "hud-blink")} style={{ background: tone === "neutral" ? "var(--fg-muted)" : toneVar }} />
          <span className="hud-label truncate text-[9.5px]">{def.label}</span>
        </div>
        <div className="mt-0.5 flex items-baseline gap-1">
          <span className={cn("font-mono text-lg font-semibold tabular-nums tracking-tight", tone === "bad" && "text-[var(--bad)]")}>
            {formatMetric(shown, def.format)}
          </span>
          {delta !== 0 && (
            <span className={cn("flex items-center", better === null ? "text-muted-foreground" : better ? "text-[var(--good)]" : "text-[var(--bad)]")}>
              {delta > 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
            </span>
          )}
        </div>
      </div>
      <Trace values={steps.map((s) => s.metrics[def.key] ?? 0)} current={current} tone={toneVar} />
    </div>
  );
}

export function Telemetry({ defs, steps, current, prev }: { defs: MetricDef[]; steps: Step[]; current: number; prev: number | null }) {
  return (
    <div>
      {defs.map((d) => (
        <Row key={d.key} def={d} steps={steps} current={current} prevValue={prev === null ? undefined : steps[prev]?.metrics[d.key]} />
      ))}
    </div>
  );
}
