"use client";

import { memo, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/client";
import { KIND_COLOR, type LoggedPacket } from "./model";

/** Wireshark-style capture list. Rows are derived from the playback position. */
export const PacketLog = memo(function PacketLog({ packets, className }: { packets: LoggedPacket[]; className?: string }) {
  const { t } = useI18n();
  const c = t.protocols.cols;
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [packets.length]);

  return (
    <div ref={scroller} className={cn("max-h-72 overflow-auto", className)}>
      <table className="w-full min-w-[720px] border-collapse font-mono text-[12.5px]">
        <thead className="sticky top-0 z-10 bg-panel">
          <tr className="hud-label border-b text-left text-[10px]">
            <th scope="col" className="w-10 px-4 py-2 font-medium">{c.no}</th>
            <th scope="col" className="w-16 px-2 py-2 font-medium">{c.time}</th>
            <th scope="col" className="w-28 px-2 py-2 font-medium">{c.source}</th>
            <th scope="col" className="w-28 px-2 py-2 font-medium">{c.destination}</th>
            <th scope="col" className="w-20 px-2 py-2 font-medium">{c.protocol}</th>
            <th scope="col" className="px-2 py-2 font-medium">{c.info}</th>
            <th scope="col" className="w-14 px-3 py-1.5 text-right font-medium">{c.size}</th>
          </tr>
        </thead>
        <tbody>
          {packets.length === 0 && (
            <tr>
              <td colSpan={7} className="px-3 py-4 text-center text-muted-foreground">{t.protocols.emptyLog}</td>
            </tr>
          )}
          {packets.map((p, i) => {
            const newest = i === packets.length - 1;
            const color = p.lost ? "var(--pk-error)" : KIND_COLOR[p.kind];
            return (
              <tr
                key={p.no}
                className={cn("border-b border-line/60 tabular-nums", newest ? "bg-[color-mix(in_srgb,var(--accent)_10%,transparent)]" : "text-muted-foreground")}
                aria-current={newest ? "true" : undefined}
              >
                <td className={cn("px-3 py-1.5", newest && "border-l-2 border-hud")}>{p.no}</td>
                <td className="whitespace-nowrap px-2 py-1.5">{p.time.toFixed(4)}</td>
                <td className="whitespace-nowrap px-2 py-1.5">{p.srcIp}</td>
                <td className="whitespace-nowrap px-2 py-1.5">{p.dstIp}</td>
                <td className="px-2 py-1.5">
                  <span className="inline-block rounded-sm border px-1.5 py-px text-[10px] font-semibold" style={{ color, borderColor: color, background: `color-mix(in srgb, ${color} 12%, transparent)` }}>
                    {p.protocol}
                  </span>
                </td>
                <td className={cn("whitespace-nowrap px-2 py-1.5", newest && "text-foreground")} title={p.info}>
                  {p.info}
                  {p.lost && <span className="ml-2 font-semibold text-[var(--pk-error)]">[{t.protocols.lost}]</span>}
                </td>
                <td className="px-3 py-1.5 text-right">{p.size}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
