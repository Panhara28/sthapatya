"use client";

import { useId, useMemo } from "react";
import { packetPath, type ProtocolSpec, type SceneComponent } from "@atlas/content";
import { SceneNode } from "@/components/scene/Scene";
import { HX, HY, project, type Pt } from "@/components/scene/iso";
import { KIND_COLOR, flight, type Seg } from "./model";

const LIFT = -16;

interface Props {
  spec: ProtocolSpec;
  seg: Seg;
  t: number;
  /** Device doing work in a packet-less step. */
  host: string;
  label: string;
  droppedText: string;
  className?: string;
}

/** Point at fraction f along a polyline. */
function along(points: Pt[], f: number): Pt {
  const lens = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  let d = f * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const k = lens[i] ? Math.min(1, d / lens[i]) : 0;
      return { x: points[i].x + (points[i + 1].x - points[i].x) * k, y: points[i].y + (points[i + 1].y - points[i].y) * k };
    }
    d -= lens[i];
  }
  return points[points.length - 1];
}

export function NetworkView({ spec, seg, t, host, label, droppedText, className }: Props) {
  const uid = useId().replace(/:/g, "");
  const at = useMemo(() => new Map(spec.devices.map((d) => [d.id, project(d.pos[0], d.pos[1])])), [spec.devices]);
  const lifted = (id: string): Pt => { const p = at.get(id)!; return { x: p.x, y: p.y + LIFT }; };

  const bounds = useMemo(() => {
    const ps = [...at.values()];
    const minX = Math.min(...ps.map((p) => p.x)) - 95, maxX = Math.max(...ps.map((p) => p.x)) + 95;
    const minY = Math.min(...ps.map((p) => p.y)) - 95, maxY = Math.max(...ps.map((p) => p.y)) + 75;
    // Pad to 16:9 so the grid fills the stage.
    let w = maxX - minX, h = maxY - minY;
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    if (w / h < 16 / 9) w = (h * 16) / 9; else h = (w * 9) / 16;
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }, [at]);

  // Every link any packet ever uses, drawn as a dashed cable.
  const links = useMemo(() => {
    const set = new Map<string, [string, string]>();
    for (const s of spec.steps) for (const p of s.packets) {
      const hops = packetPath(spec, p);
      for (let i = 0; i < hops.length - 1; i++) {
        const [a, b] = [hops[i], hops[i + 1]].sort();
        set.set(`${a}|${b}`, [a, b]);
      }
    }
    return [...set.values()];
  }, [spec]);

  const packet = seg.packet;
  const path = packet?.path ?? [];
  const activeLinks = new Set(path.slice(1).map((b, i) => [path[i], b].sort().join("|")));
  const active = new Set(packet ? path : seg.type === "pause" ? [host] : []);
  const fl = packet ? flight(packet, t) : null;
  const pt = packet && fl ? along(path.map(lifted), fl.frac) : null;
  const color = packet ? (fl?.dropped ? "var(--pk-error)" : KIND_COLOR[packet.kind]) : "";
  const chipW = packet ? Math.max(34, packet.protocol.length * 6.6 + 14) : 0;

  const components: SceneComponent[] = spec.devices.map((d) => ({ id: d.id, type: d.type, pos: d.pos, label: d.label, state: active.has(d.id) ? "active" : "normal" }));

  return (
    <svg viewBox={`${bounds.x} ${bounds.y} ${bounds.w} ${bounds.h}`} className={className} role="img" aria-label={label} preserveAspectRatio="xMidYMid meet">
      <defs>
        <pattern id={`${uid}-grid`} width={HX * 2} height={HY * 2} patternUnits="userSpaceOnUse" x={-HX} y={-HY}>
          <path d={`M ${HX} 0 L ${HX * 2} ${HY} L ${HX} ${HY * 2} L 0 ${HY} Z`} fill="none" stroke="var(--grid)" strokeWidth={0.8} />
          <circle cx={HX} cy={0} r={1.1} fill="var(--grid)" />
        </pattern>
        <radialGradient id={`${uid}-fade`} cx="50%" cy="50%" r="65%">
          <stop offset="50%" stopColor="var(--scene-bg)" stopOpacity={0} />
          <stop offset="100%" stopColor="var(--scene-bg)" stopOpacity={0.92} />
        </radialGradient>
      </defs>
      <rect x={bounds.x} y={bounds.y} width={bounds.w} height={bounds.h} fill="var(--scene-bg)" />
      <rect x={bounds.x} y={bounds.y} width={bounds.w} height={bounds.h} fill={`url(#${uid}-grid)`} />
      <rect x={bounds.x} y={bounds.y} width={bounds.w} height={bounds.h} fill={`url(#${uid}-fade)`} />

      {links.map(([a, b]) => {
        const A = lifted(a), B = lifted(b);
        const on = activeLinks.has(`${a}|${b}`);
        return (
          <g key={`${a}|${b}`}>
            <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="var(--line-strong)" strokeWidth={1.4} strokeDasharray="3 6" />
            {on && <line className="pk-flow" x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={color} strokeWidth={2} strokeOpacity={0.85} strokeDasharray="8 12" />}
          </g>
        );
      })}

      {[...components].sort((a, b) => a.pos[0] + a.pos[1] - (b.pos[0] + b.pos[1])).map((c) => {
        const d = spec.devices.find((x) => x.id === c.id)!;
        const p = at.get(c.id)!;
        return (
          <g key={c.id}>
            <SceneNode c={c} mini={false} />
            <text x={p.x} y={p.y + 58} textAnchor="middle" fontSize={10} fill="var(--fg-muted)" style={{ fontFamily: "var(--font-mono-ui), monospace" }}>
              {d.ip}
            </text>
          </g>
        );
      })}

      {packet && pt && (
        <g transform={`translate(${pt.x} ${pt.y})`} style={{ filter: `drop-shadow(0 0 6px ${color})` }}>
          <rect x={-chipW / 2} y={-9} width={chipW} height={18} rx={3} fill="var(--scene-bg)" stroke={color} strokeWidth={1.4} />
          <rect x={-chipW / 2} y={-9} width={chipW} height={18} rx={3} fill={color} fillOpacity={0.22} />
          <text y={4} textAnchor="middle" fontSize={10} fontWeight={700} fill={color} style={{ fontFamily: "var(--font-mono-ui), monospace" }}>
            {packet.protocol}
          </text>
          {fl?.dropped && (
            <g>
              <path d="M -6 -26 L 6 -14 M 6 -26 L -6 -14" stroke="var(--pk-error)" strokeWidth={2.4} strokeLinecap="square" />
              <text y={-32} textAnchor="middle" fontSize={10} fontWeight={700} letterSpacing="0.12em" fill="var(--pk-error)" style={{ fontFamily: "var(--font-mono-ui), monospace" }}>
                {droppedText.toUpperCase()}
              </text>
            </g>
          )}
        </g>
      )}
    </svg>
  );
}
