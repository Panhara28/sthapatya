"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Flow, FlowKind, SceneComponent, Step, Tone } from "@atlas/content";
import { HX, HY, TYPE_COLOR, isPanel, project, spriteHeight, strokeTint, type Bounds, type Pt } from "./iso";
import { Sprite } from "./sprites";

export const FLOW_COLOR: Record<FlowKind, string> = {
  request: "var(--c-request)",
  response: "var(--c-response)",
  error: "var(--c-error)",
  background: "var(--c-background)",
};

const PILL_TONE: Record<Tone, string> = {
  neutral: "var(--label)",
  good: "var(--good)",
  bad: "var(--bad)",
  warn: "var(--warn)",
  info: "var(--accent)",
};

const SPRING = { type: "spring" as const, stiffness: 140, damping: 20, mass: 0.9 };
const CHAR_W = 6.55;

interface SceneProps {
  step: Step;
  bounds: Bounds;
  /** Thumbnail mode: no pills, lighter chrome. */
  mini?: boolean;
  paused?: boolean;
  className?: string;
  title?: string;
}

export function Scene({ step, bounds, mini = false, paused = false, className, title }: SceneProps) {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    if (paused) svg.pauseAnimations();
    else svg.unpauseAnimations();
  }, [paused]);

  const byId = useMemo(() => new Map(step.components.map((c) => [c.id, c])), [step.components]);

  const ordered = useMemo(() => {
    const floor = step.components.filter((c) => c.type === "region");
    const solids = step.components
      .filter((c) => c.type !== "region" && !isPanel(c))
      .sort((a, b) => a.pos[0] + a.pos[1] - (b.pos[0] + b.pos[1]) || a.pos[0] - b.pos[0]);
    const panels = step.components.filter(isPanel);
    return { floor, solids, panels };
  }, [step.components]);

  return (
    <svg
      ref={svgRef}
      viewBox={`${bounds.x} ${bounds.y} ${bounds.w} ${bounds.h}`}
      className={[className, mini ? "scene-mini" : ""].join(" ")}
      role="img"
      aria-label={title ?? step.label}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <pattern id={`${uid}-grid`} width={HX * 2} height={HY * 2} patternUnits="userSpaceOnUse" x={-HX} y={-HY}>
          <path d={`M ${HX} 0 L ${HX * 2} ${HY} L ${HX} ${HY * 2} L 0 ${HY} Z`} fill="none" stroke="var(--grid)" strokeWidth={0.8} />
          <circle cx={HX} cy={0} r={1.1} fill="var(--grid)" />
        </pattern>
        <radialGradient id={`${uid}-fade`} cx="50%" cy="50%" r="65%">
          <stop offset="50%" stopColor="var(--scene-bg)" stopOpacity={0} />
          <stop offset="100%" stopColor="var(--scene-bg)" stopOpacity={0.92} />
        </radialGradient>
        {(["request", "response", "error", "background"] as FlowKind[]).map((k) => (
          <marker key={k} id={`${uid}-arrow-${k}`} viewBox="0 0 10 10" refX={8} refY={5} markerWidth={5.5} markerHeight={5.5} orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={FLOW_COLOR[k]} />
          </marker>
        ))}
      </defs>

      <rect x={bounds.x} y={bounds.y} width={bounds.w} height={bounds.h} fill="var(--scene-bg)" />
      <rect x={bounds.x} y={bounds.y} width={bounds.w} height={bounds.h} fill={`url(#${uid}-grid)`} />
      <rect x={bounds.x} y={bounds.y} width={bounds.w} height={bounds.h} fill={`url(#${uid}-fade)`} />

      <AnimatePresence>
        {ordered.floor.map((c) => (
          <SceneNode key={c.id} c={c} mini={mini} />
        ))}
      </AnimatePresence>

      <FlowLayer flows={step.flows} byId={byId} uid={uid} />

      <AnimatePresence>
        {ordered.solids.map((c) => (
          <SceneNode key={c.id} c={c} mini={mini} />
        ))}
        {ordered.panels.map((c) => (
          <SceneNode key={c.id} c={c} mini={mini} />
        ))}
      </AnimatePresence>
    </svg>
  );
}

/* ───────────────────────── nodes ───────────────────────── */

export function SceneNode({ c, mini }: { c: SceneComponent; mini: boolean }) {
  const p = project(c.pos[0], c.pos[1]);
  const state = c.state ?? "normal";
  const scale = c.scale ?? 1;
  const failed = state === "failed";
  const color = failed ? "#6b7a8a" : c.color ?? TYPE_COLOR[c.type];
  const ink = failed ? "var(--bad)" : strokeTint(color);
  const panel = isPanel(c);
  const top = -(spriteHeight(c) * scale) - (panel ? 22 : 14);
  const opacity = state === "dim" ? 0.32 : state === "ghost" ? 0.45 : 1;

  let label = c.label;
  if (c.type === "bucket" && c.capacity) label = `${c.label ?? "bucket"} · ${c.count ?? 0}/${c.capacity}`;

  return (
    <motion.g
      initial={{ opacity: 0, x: p.x, y: p.y - 30 }}
      animate={{ opacity, x: p.x, y: p.y }}
      exit={{ opacity: 0, y: p.y - 20, transition: { duration: 0.25 } }}
      transition={SPRING}
      style={{ color: ink }}
    >
      {/* ground target ring + state pulse */}
      {!panel && c.type !== "region" && (
        <g>
          <ellipse cx={0} cy={4} rx={56 * scale} ry={26 * scale} fill="currentColor" fillOpacity={0.05} stroke="currentColor" strokeOpacity={0.28} strokeWidth={1} strokeDasharray="2 5" />
          {!mini && (
            <path d={`M ${-62 * scale} 4 h 8 M ${62 * scale} 4 h -8 M 0 ${4 - 30 * scale} v 6 M 0 ${4 + 30 * scale} v -6`} stroke="currentColor" strokeOpacity={0.45} strokeWidth={1} />
          )}
        </g>
      )}
      {(state === "hot" || state === "active") && (
        <motion.ellipse
          cx={0}
          cy={4}
          rx={68 * scale}
          ry={32 * scale}
          fill="none"
          stroke={state === "hot" ? "var(--bad)" : "var(--accent)"}
          strokeWidth={1.6}
          initial={{ opacity: 0.2 }}
          animate={{ opacity: [0.2, 0.85, 0.2] }}
          transition={{ duration: state === "hot" ? 0.9 : 1.8, repeat: Infinity }}
        />
      )}

      <motion.g
        className={panel || c.type === "region" ? undefined : "scene-sprite"}
        style={{ originX: 0.5, originY: 1 }}
        initial={false}
        animate={failed ? { scale, rotate: [0, -3, 3, -2, 2, 0] } : { scale, rotate: 0 }}
        transition={failed ? { rotate: { duration: 0.5 }, scale: SPRING } : SPRING}
        strokeDasharray={state === "ghost" ? "5 4" : undefined}
      >
        <Sprite c={c} color={color} />
      </motion.g>

      {failed && (
        <motion.g initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 400, damping: 15, delay: 0.15 }}>
          <rect x={19} y={top + 7} width={22} height={22} rx={2} fill="color-mix(in srgb, var(--bad) 22%, var(--scene-bg))" stroke="var(--bad)" strokeWidth={1.2} />
          <path d={`M ${25} ${top + 13} L ${35} ${top + 23} M ${35} ${top + 13} L ${25} ${top + 23}`} stroke="var(--bad)" strokeWidth={2} strokeLinecap="square" />
        </motion.g>
      )}

      {!mini && (c.pill || c.load !== undefined) && <Pills c={c} top={top} />}

      {label && c.type !== "region" && (
        <text className="scene-label" y={panel ? 24 : 44 + (scale - 1) * 20} textAnchor="middle" fontSize={mini ? 14 : 11} fontWeight={600}>
          {label}
        </text>
      )}
      {label && c.type === "region" && (
        <text className="scene-label" x={((c.size?.[0] ?? 3) + (c.size?.[1] ?? 3)) * HX * 0.5 - 10} y={((c.size?.[0] ?? 3) - (c.size?.[1] ?? 3)) * HY * 0.5 - 8} textAnchor="end" fontSize={11} fontWeight={600} style={{ fill: "currentColor" }}>
          {label}
        </text>
      )}
    </motion.g>
  );
}

function Pills({ c, top }: { c: SceneComponent; top: number }) {
  const tone = PILL_TONE[c.pillTone ?? "neutral"];
  const hasLoad = c.load !== undefined;
  const loadY = top - 20;
  const pillY = hasLoad ? loadY - 25 : top - 22;
  const pillW = c.pill ? c.pill.length * CHAR_W + 22 : 0;
  const load = Math.max(0, Math.min(100, c.load ?? 0));
  const loadColor = load >= 85 ? "var(--bad)" : load >= 60 ? "var(--warn)" : "var(--good)";
  const lit = Math.round(load / 10);
  const mono = { fontFamily: "var(--font-mono-ui), monospace" };

  return (
    <motion.g initial={false} animate={{ y: 0 }} transition={SPRING}>
      <AnimatePresence mode="popLayout">
        {c.pill && (
          <motion.g
            key={c.pill}
            initial={{ opacity: 0, y: pillY + 8 }}
            animate={{ opacity: 1, y: pillY }}
            exit={{ opacity: 0, y: pillY - 8 }}
            transition={{ duration: 0.3 }}
          >
            <rect x={-pillW / 2} y={0} width={pillW} height={19} rx={1.5} fill="var(--scene-bg)" fillOpacity={0.9} stroke={tone} strokeOpacity={0.7} strokeWidth={1} />
            <rect x={-pillW / 2} y={0} width={pillW} height={19} rx={1.5} fill={tone} fillOpacity={0.1} />
            <rect x={-pillW / 2} y={0} width={3} height={19} fill={tone} />
            <text x={1.5} y={13} textAnchor="middle" fontSize={10.5} fontWeight={600} fill={tone} style={mono}>
              {c.pill}
            </text>
          </motion.g>
        )}
      </AnimatePresence>
      {hasLoad && (
        <motion.g initial={{ opacity: 0, y: loadY }} animate={{ opacity: 1, y: loadY }} transition={SPRING}>
          <rect x={-52} y={0} width={104} height={16} rx={1.5} fill="var(--scene-bg)" fillOpacity={0.9} stroke="var(--line-strong)" strokeWidth={1} />
          <text x={-46} y={11.5} fontSize={9} fontWeight={600} fill="var(--fg-muted)" letterSpacing="0.08em" style={mono}>CPU</text>
          {Array.from({ length: 10 }, (_, i) => (
            <rect key={i} x={-23 + i * 4.6} y={4} width={3.2} height={8} fill={i < lit ? loadColor : "var(--line-strong)"} style={{ transition: "fill 0.5s" }} />
          ))}
          <text x={47} y={11.5} textAnchor="end" fontSize={9.5} fontWeight={700} fill={loadColor} style={mono}>
            {Math.round(load)}%
          </text>
        </motion.g>
      )}
    </motion.g>
  );
}

/* ───────────────────────── flows ───────────────────────── */

function trimRadius(c: SceneComponent): number {
  if (isPanel(c)) return 16;
  const s = c.scale ?? 1;
  if (c.type === "queue") return 62;
  if (c.type === "users") return 56;
  return 46 * s;
}

function FlowLayer({ flows, byId, uid }: { flows: Flow[]; byId: Map<string, SceneComponent>; uid: string }) {
  const pairs = new Set(flows.map((f) => `${f.from}>${f.to}`));
  return (
    <AnimatePresence>
      {flows.map((f) => {
        const a = byId.get(f.from), b = byId.get(f.to);
        if (!a || !b) return null;
        const pa = project(a.pos[0], a.pos[1]), pb = project(b.pos[0], b.pos[1]);
        const dx = pb.x - pa.x, dy = pb.y - pa.y;
        const len = Math.hypot(dx, dy) || 1;
        const u = { x: dx / len, y: dy / len };
        const n = { x: -u.y, y: u.x };
        const off = pairs.has(`${f.to}>${f.from}`) ? 7 : 0;
        const lift = -8;
        const A: Pt = { x: pa.x + u.x * trimRadius(a) + n.x * off, y: pa.y + lift + u.y * trimRadius(a) + n.y * off };
        const B: Pt = { x: pb.x - u.x * trimRadius(b) + n.x * off, y: pb.y + lift - u.y * trimRadius(b) + n.y * off };
        const segLen = Math.hypot(B.x - A.x, B.y - A.y);
        if (segLen < 8) return null;
        const d = `M ${A.x.toFixed(1)} ${A.y.toFixed(1)} L ${B.x.toFixed(1)} ${B.y.toFixed(1)}`;
        const key = `${f.from}>${f.to}:${f.kind}`;
        return (
          <motion.g key={key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
            <path
              d={d}
              stroke={FLOW_COLOR[f.kind]}
              strokeWidth={1.3}
              strokeOpacity={0.55}
              strokeDasharray={f.kind === "background" ? "4 5" : f.kind === "error" ? "2 4" : undefined}
              fill="none"
              markerEnd={`url(#${uid}-arrow-${f.kind})`}
            />
            {f.label && (
              <text className="scene-label" x={(A.x + B.x) / 2 + n.x * 14} y={(A.y + B.y) / 2 + n.y * 14} textAnchor="middle" fontSize={10} fontWeight={600}>
                {f.label}
              </text>
            )}
            <Dots d={d} kind={f.kind} rate={f.rate ?? 2} length={segLen} />
          </motion.g>
        );
      })}
    </AnimatePresence>
  );
}

function Dots({ d, kind, rate, length }: { d: string; kind: FlowKind; rate: number; length: number }) {
  const n = Math.max(0, Math.min(6, Math.round(rate)));
  if (n === 0) return null;
  const dur = Math.max(1.1, length / (kind === "background" ? 70 : 125));
  const items = Array.from({ length: n }, (_, i) => -((i * dur) / n));
  return (
    <g className="scene-dots">
      {items.map((begin, i) => {
        const motionProps = { dur: `${dur}s`, begin: `${begin}s`, repeatCount: "indefinite", path: d } as const;
        if (kind === "error") {
          return (
            <g key={i} opacity={0}>
              <animateMotion {...motionProps} keyPoints="0;0.62" keyTimes="0;1" calcMode="linear" />
              <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.75;1" dur={`${dur}s`} begin={`${begin}s`} repeatCount="indefinite" />
              <rect x={-6} y={-6} width={12} height={12} rx={1} fill="var(--scene-bg)" stroke="var(--c-error)" strokeWidth={1.2} transform="rotate(45)" />
              <path d="M -2.8 -2.8 L 2.8 2.8 M 2.8 -2.8 L -2.8 2.8" stroke="var(--c-error)" strokeWidth={1.8} strokeLinecap="square" />
            </g>
          );
        }
        if (kind === "background") {
          return (
            <rect key={i} x={-3} y={-3} width={6} height={6} rx={0.5} fill="var(--c-background)" color="var(--c-background)">
              <animateMotion {...motionProps} />
            </rect>
          );
        }
        return (
          <circle key={i} r={3.6} fill={FLOW_COLOR[kind]} color={FLOW_COLOR[kind]}>
            <animateMotion {...motionProps} />
          </circle>
        );
      })}
    </g>
  );
}
