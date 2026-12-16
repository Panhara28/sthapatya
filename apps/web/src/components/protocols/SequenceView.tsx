"use client";

import { useEffect, useMemo, useRef } from "react";
import type { ProtocolSpec } from "@atlas/content";
import { cn } from "@/lib/utils";
import { project } from "@/components/scene/iso";
import { KIND_COLOR, flight, pad2, type LoggedPacket } from "./model";

const W = 760;
const TOP = 14;
const ROW = 36;
const STEP_GAP = 24;
const mono = { fontFamily: "var(--font-mono-ui), monospace" };

interface Props {
  spec: ProtocolSpec;
  /** Packets logged so far; the last one may still be in flight. */
  packets: LoggedPacket[];
  /** Progress of the in-flight packet (0–1), or null when it has landed. */
  current: number | null;
  stepLabels: string[];
  label: string;
  droppedText: string;
  className?: string;
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Lifelines per device, one arrow per packet; the newest arrow draws progressively. */
export function SequenceView({ spec, packets, current, stepLabels, label, droppedText, className }: Props) {
  const scroller = useRef<HTMLDivElement>(null);

  // Lanes left→right in the same order the network view shows the devices.
  const lanes = useMemo(() => {
    const ordered = [...spec.devices].sort((a, b) => project(...a.pos).x - project(...b.pos).x);
    const gap = (W - 120) / Math.max(1, ordered.length - 1);
    return ordered.map((d, i) => ({ ...d, x: ordered.length === 1 ? W / 2 : 60 + i * gap }));
  }, [spec.devices]);
  const laneX = new Map(lanes.map((l) => [l.id, l.x]));

  // Row layout: an extra gap with the step title wherever a new step begins.
  const rows: { p: LoggedPacket; y: number; header: boolean }[] = [];
  let y = TOP;
  packets.forEach((p, i) => {
    const header = i === 0 || packets[i - 1].step !== p.step;
    if (header) y += STEP_GAP;
    y += ROW;
    rows.push({ p, y, header });
  });
  const height = Math.max(220, y + 24);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [packets.length]);

  return (
    <div className={cn("overflow-x-auto", className)}>
      {/* Lanes keep a readable width on phones; scroll sideways instead of overlapping. */}
      <div className="flex min-h-0 w-full min-w-[560px] flex-1 flex-col">
      <div className="relative h-11 shrink-0 border-b bg-scene/90">
        {lanes.map((l) => (
          <div key={l.id} className="absolute top-1.5 -translate-x-1/2 text-center" style={{ left: `${(l.x / W) * 100}%` }}>
            <div className="whitespace-nowrap font-mono text-[10.5px] font-semibold">{l.label}</div>
            <div className="whitespace-nowrap font-mono text-[9.5px] text-muted-foreground">{l.ip}</div>
          </div>
        ))}
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
        <svg viewBox={`0 0 ${W} ${height}`} className="block w-full" role="img" aria-label={label}>
          {lanes.map((l) => (
            <line key={l.id} x1={l.x} y1={0} x2={l.x} y2={height} stroke="var(--line-strong)" strokeDasharray="3 5" />
          ))}
          {rows.map(({ p, y: ry, header }, i) => {
            const live = i === rows.length - 1 && current !== null;
            const fl = flight(p, live ? current! : 1);
            const x1 = laneX.get(p.from)!, x2 = laneX.get(p.to)!;
            const xe = x1 + (x2 - x1) * fl.frac;
            const lost = p.lost && fl.dropped;
            const color = lost || p.lost ? "var(--pk-error)" : KIND_COLOR[p.kind];
            const dir = Math.sign(x2 - x1) || 1;
            const done = !live || fl.frac >= 1;
            return (
              <g key={p.no} opacity={live ? 1 : 0.92}>
                {header && (
                  <text x={6} y={ry - ROW + 2} fontSize={11} fontWeight={700} letterSpacing="0.1em" fill="var(--accent)" style={mono}>
                    {pad2(p.step + 1)} · {stepLabels[p.step]?.toUpperCase()}
                  </text>
                )}
                <line x1={x1} y1={ry} x2={xe} y2={ry} stroke={color} strokeWidth={live ? 2 : 1.5} strokeDasharray={p.lost ? "4 3" : undefined} />
                {(p.via ?? []).filter((v) => laneX.has(v)).map((v) => {
                  const vx = laneX.get(v)!;
                  return (vx - x1) * dir <= (xe - x1) * dir ? <circle key={v} cx={vx} cy={ry} r={2.6} fill={color} /> : null;
                })}
                {done && !p.lost && <path d={`M ${x2} ${ry} l ${-8 * dir} -4.5 v 9 z`} fill={color} />}
                {live && !done && !lost && <circle cx={xe} cy={ry} r={4} fill={color} style={{ filter: `drop-shadow(0 0 5px ${color})` }} />}
                {lost && (
                  <g>
                    <path d={`M ${xe - 5} ${ry - 5} L ${xe + 5} ${ry + 5} M ${xe + 5} ${ry - 5} L ${xe - 5} ${ry + 5}`} stroke="var(--pk-error)" strokeWidth={2.2} />
                    <text x={xe + 9 * dir} y={ry + 3.5} textAnchor={dir > 0 ? "start" : "end"} fontSize={10.5} fontWeight={700} letterSpacing="0.1em" fill="var(--pk-error)" style={mono}>
                      {droppedText.toUpperCase()}
                    </text>
                  </g>
                )}
                <text x={(x1 + x2) / 2} y={ry - 7} textAnchor="middle" fontSize={11.5} fill={color} style={mono}>
                  {p.no}. {clip(p.info, Math.round(Math.abs(x2 - x1) / 7.4) + 6)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      </div>
    </div>
  );
}
