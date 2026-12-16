"use client";

import { AnimatePresence, motion } from "motion/react";
import type { InfoCard } from "@atlas/content";
import { cn } from "@/lib/utils";

const POS: Record<NonNullable<InfoCard["position"]>, string> = {
  tl: "left-3 top-3",
  tr: "right-3 top-3",
  bl: "left-3 bottom-12",
  br: "right-3 bottom-12",
};

export function InfoCardOverlay({ card, compact, docked }: { card?: InfoCard; compact?: boolean; /** In normal flow (parent controls size) instead of floating over the scene. */ docked?: boolean }) {
  return (
    <AnimatePresence mode="wait">
      {card && (
        <motion.div
          key={card.title}
          initial={{ opacity: 0, y: 10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.98 }}
          transition={{ duration: 0.3, delay: 0.25 }}
          className={cn(
            "hud-frame rounded-sm border border-line-strong bg-panel/92 p-3 text-xs backdrop-blur-md",
            docked ? "relative w-full" : cn("absolute z-10 max-w-[min(360px,55%)]", POS[card.position ?? "tr"]),
            compact && "hidden md:block max-w-[48%] p-2 text-[10px]",
          )}
        >
          <div className="mb-2 flex items-center gap-2 border-b pb-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-hud">
            <span className="size-1.5 bg-hud shadow-[0_0_8px_var(--accent)]" />
            {card.title}
          </div>
          {card.rows && (
            <table className="w-full border-collapse">
              {card.columns && (
                <thead>
                  <tr>
                    {card.columns.map((c, i) => (
                      <th key={i} className="border-b border-border px-1.5 py-1 text-left font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
              )}
              <tbody>
                {card.rows.map((r, i) => (
                  <tr key={i} className={cn("border-b border-border/60 last:border-0", i === card.highlight && "bg-accent font-semibold text-hud shadow-[inset_2px_0_0_var(--accent)]")}>
                    {r.map((cell, j) => (
                      <td key={j} className={cn("px-1.5 py-1 align-top", j === 0 && "font-semibold")}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {card.bullets && (
            <ul className="space-y-1">
              {card.bullets.map((b, i) => (
                <motion.li key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35 + i * 0.08 }} className="flex gap-2">
                  <span className="font-mono text-hud">›</span>
                  {b}
                </motion.li>
              ))}
            </ul>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
