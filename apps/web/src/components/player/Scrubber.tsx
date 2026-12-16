"use client";

import { motion } from "motion/react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/client";

interface ScrubberProps {
  labels: string[];
  current: number;
  visited: number;
  playing: boolean;
  dwellMs: number;
  onSelect: (i: number) => void;
  onTogglePlay: () => void;
  onReplay: () => void;
}

const ctrl = "grid size-8 shrink-0 place-items-center rounded-sm border border-line-strong text-muted-foreground transition-colors hover:border-hud hover:text-foreground disabled:pointer-events-none disabled:opacity-30";

/** Transport controls + a segmented step bar, docked under the scene. */
export function Scrubber({ labels, current, visited, playing, dwellMs, onSelect, onTogglePlay, onReplay }: ScrubberProps) {
  const total = labels.length;
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <div className="flex items-center gap-1">
        <button type="button" className={ctrl} aria-label={t.player.replayFromStart} title={t.player.replay} onClick={onReplay}>
          <RotateCcw className="size-3.5" />
        </button>
        <button type="button" className={ctrl} aria-label={t.player.prevStep} disabled={current === 0} onClick={() => onSelect(current - 1)}>
          <ChevronLeft className="size-4" />
        </button>
        <button
          type="button"
          aria-label={playing ? t.player.pause : t.player.play}
          title={playing ? t.player.pauseKey : t.player.playKey}
          onClick={onTogglePlay}
          className="grid size-8 shrink-0 place-items-center rounded-sm border border-hud bg-hud text-[var(--accent-ink)] shadow-[0_0_14px_color-mix(in_srgb,var(--accent)_45%,transparent)] transition-transform active:scale-95"
        >
          {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        </button>
        <button type="button" className={ctrl} aria-label={t.player.nextStep} disabled={current === total - 1} onClick={() => onSelect(current + 1)}>
          <ChevronRight className="size-4" />
        </button>
      </div>

      <ol className="flex min-w-0 flex-1 items-center gap-[3px]" aria-label={t.player.steps}>
        {labels.map((label, i) => {
          const active = i === current;
          const done = i < current || (i <= visited && !active);
          return (
            <li key={i} className="flex-1">
              <button
                type="button"
                onClick={() => onSelect(i)}
                aria-current={active ? "step" : undefined}
                aria-label={t.player.stepN(i + 1, label)}
                title={`${String(i + 1).padStart(2, "0")} · ${label}`}
                className="group block w-full py-2"
              >
                <span className={cn("relative block h-1.5 overflow-hidden transition-colors", active ? "bg-line-strong" : done ? "bg-[color-mix(in_srgb,var(--accent)_55%,transparent)]" : "bg-line-strong group-hover:bg-muted-foreground/50")}>
                  {active && (
                    <motion.span
                      key={`${current}-${playing}-${dwellMs}`}
                      className="absolute inset-y-0 left-0 bg-hud shadow-[0_0_8px_var(--accent)]"
                      initial={{ width: playing ? "0%" : "100%" }}
                      animate={{ width: "100%" }}
                      transition={{ duration: playing ? dwellMs / 1000 : 0, ease: "linear" }}
                    />
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <span className="hidden shrink-0 font-mono text-[11px] tabular-nums sm:block">
        <span className="text-hud">{String(current + 1).padStart(2, "0")}</span>
        <span className="text-muted-foreground">/{String(total).padStart(2, "0")}</span>
      </span>
    </div>
  );
}
