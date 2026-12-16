"use client";

import { useId } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { SceneComponent } from "@atlas/content";
import { HX, HY, panelSize, project, pts, shade, up, type Pt } from "./iso";

const STROKE = { stroke: "currentColor", strokeWidth: 1.3, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

/* ───────────────────────── primitives ───────────────────────── */

/** Axis-aligned isometric box. w along gx, d along gy (tile units), h in px. */
function Prism({ w, d, h, color, z = 0 }: { w: number; d: number; h: number; color: string; z?: number }) {
  const a = w / 2, b = d / 2;
  const N = project(-a, -b), E = project(a, -b), S = project(a, b), W = project(-a, b);
  const L = (p: Pt) => up(p, z), T = (p: Pt) => up(p, z + h);
  return (
    <g {...STROKE}>
      <polygon points={pts([L(W), L(S), T(S), T(W)])} fill={shade(color, -0.1)} />
      <polygon points={pts([L(S), L(E), T(E), T(S)])} fill={shade(color, -0.26)} />
      <polygon points={pts([T(N), T(E), T(S), T(W)])} fill={shade(color, 0.28)} />
    </g>
  );
}

/** Polygon on the top face of a box at height z, given grid-space points. */
function TopShape({ points, z, fill, stroke = true }: { points: [number, number][]; z: number; fill: string; stroke?: boolean }) {
  return <polygon points={pts(points.map(([x, y]) => up(project(x, y), z)))} fill={fill} {...(stroke ? { ...STROKE, strokeWidth: 1.1 } : {})} />;
}

/** Text lying flat on an isometric top face. */
function TopText({ text, z, size = 15, fill = "currentColor" }: { text: string; z: number; size?: number; fill?: string }) {
  return (
    <text
      transform={`matrix(0.894 0.447 -0.894 0.447 0 ${-z})`}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={size}
      fontWeight={700}
      fill={fill}
      style={{ fontFamily: "var(--font-mono-ui), monospace" }}
    >
      {text}
    </text>
  );
}

function HexPrism({ r, h, color }: { r: number; h: number; color: string }) {
  const verts = Array.from({ length: 6 }, (_, k) => {
    const t = (Math.PI / 3) * k;
    return [r * Math.cos(t), r * Math.sin(t)] as [number, number];
  });
  const base = verts.map(([x, y]) => project(x, y));
  const top = base.map((p) => up(p, h));
  const faces = verts
    .map((_, i) => {
      const j = (i + 1) % 6;
      const m = (Math.PI / 3) * (i + 0.5);
      const ny = Math.cos(m) + Math.sin(m); // screen-space y of outward normal
      const nx = Math.cos(m) - Math.sin(m);
      return { i, j, ny, nx, my: (base[i].y + base[j].y) / 2 };
    })
    .filter((f) => f.ny > 0.01)
    .sort((a, b) => a.my - b.my);
  const inner = verts.map(([x, y]) => up(project(x * 0.62, y * 0.62), h));
  return (
    <g {...STROKE}>
      {faces.map((f) => (
        <polygon key={f.i} points={pts([base[f.i], base[f.j], top[f.j], top[f.i]])} fill={shade(color, f.nx > 0 ? -0.26 : -0.08)} />
      ))}
      {/* rack slots on the front faces */}
      {faces.map((f) => (
        <line
          key={`s${f.i}`}
          x1={base[f.i].x * 0.8 + base[f.j].x * 0.2} y1={base[f.i].y * 0.8 + base[f.j].y * 0.2 - h * 0.62}
          x2={base[f.i].x * 0.2 + base[f.j].x * 0.8} y2={base[f.i].y * 0.2 + base[f.j].y * 0.8 - h * 0.62}
          strokeWidth={1} opacity={0.6}
        />
      ))}
      <polygon points={pts(top)} fill={shade(color, 0.3)} />
      <polygon points={pts(inner)} fill={shade(color, 0.12)} strokeWidth={0.9} opacity={0.8} />
    </g>
  );
}

function Cylinder({ r, h, color, bands = 0, glass = false }: { r: number; h: number; color: string; bands?: number; glass?: boolean }) {
  const gid = useId().replace(/:/g, "");
  const rx = r * HX * Math.SQRT2, ry = r * HY * Math.SQRT2;
  const body = `M ${-rx} ${-h} L ${-rx} 0 A ${rx} ${ry} 0 0 0 ${rx} 0 L ${rx} ${-h} Z`;
  return (
    <g {...STROKE}>
      <defs>
        <linearGradient id={gid} x1="0" x2="1">
          <stop offset="0" stopColor={shade(color, 0.05)} />
          <stop offset="0.55" stopColor={shade(color, -0.1)} />
          <stop offset="1" stopColor={shade(color, -0.3)} />
        </linearGradient>
      </defs>
      <path d={body} fill={`url(#${gid})`} fillOpacity={glass ? 0.6 : 1} />
      {Array.from({ length: bands }, (_, i) => {
        const y = -h * ((i + 1) / (bands + 1));
        return <path key={i} d={`M ${-rx} ${y} A ${rx} ${ry} 0 0 0 ${rx} ${y}`} fill="none" strokeWidth={1} opacity={0.7} />;
      })}
      <ellipse cx={0} cy={-h} rx={rx} ry={ry} fill={shade(color, 0.3)} fillOpacity={glass ? 0.5 : 1} />
    </g>
  );
}

/* ───────────────────────── sprites ───────────────────────── */

const PEOPLE_SPOTS: [number, number][] = [[0, 0], [-0.38, -0.3], [0.32, -0.36], [-0.3, 0.34], [0.36, 0.28], [0.02, -0.62]];

function Users({ count = 3, color }: { count?: number; color: string }) {
  const n = Math.max(1, Math.min(6, count));
  const spots = PEOPLE_SPOTS.slice(0, n)
    .map((s, i) => ({ s, i }))
    .sort((a, b) => a.s[0] + a.s[1] - (b.s[0] + b.s[1]));
  return (
    <g>
      <Prism w={1.5} d={1.5} h={9} color={color} />
      <AnimatePresence>
        {spots.map(({ s, i }) => {
          const p = up(project(s[0], s[1]), 9);
          return (
            <motion.g
              key={i}
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ delay: i * 0.06, type: "spring", stiffness: 300, damping: 18 }}
              {...STROKE}
              strokeWidth={1.1}
            >
              <path
                d={`M ${p.x - 8} ${p.y} L ${p.x - 8} ${p.y - 12} Q ${p.x - 8} ${p.y - 20} ${p.x} ${p.y - 20} Q ${p.x + 8} ${p.y - 20} ${p.x + 8} ${p.y - 12} L ${p.x + 8} ${p.y} Z`}
                fill={shade(color, i % 2 ? 0.05 : 0.25)}
              />
              <circle cx={p.x} cy={p.y - 26} r={6} fill={shade(color, 0.45)} />
            </motion.g>
          );
        })}
      </AnimatePresence>
    </g>
  );
}

function Laptop({ color }: { color: string }) {
  const a = 0.5, b = 0.36, base = 6, sh = 40, tilt = 0.12;
  const N = project(-a, -b), E = project(a, -b);
  const tN = up(project(-a, -b - tilt), base + sh), tE = up(project(a, -b - tilt), base + sh);
  const inset = (p: Pt, q: Pt, t: number) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
  const bN = up(N, base), bE = up(E, base);
  const sc = [inset(inset(bN, bE, 0.1), inset(tN, tE, 0.1), 0.12), inset(inset(bN, bE, 0.9), inset(tN, tE, 0.9), 0.12), inset(inset(bN, bE, 0.9), inset(tN, tE, 0.9), 0.88), inset(inset(bN, bE, 0.1), inset(tN, tE, 0.1), 0.88)];
  return (
    <g>
      <polygon points={pts([bN, bE, tE, tN])} fill={shade(color, -0.35)} {...STROKE} />
      <polygon points={pts(sc)} fill="color-mix(in srgb, var(--accent) 30%, var(--scene-bg))" stroke="none" />
      <polygon points={pts([sc[0], sc[1], { x: (sc[1].x + sc[2].x) / 2, y: (sc[1].y + sc[2].y) / 2 }, { x: (sc[0].x + sc[3].x) / 2, y: (sc[0].y + sc[3].y) / 2 }])} fill="var(--accent)" opacity={0.25} stroke="none" />
      <Prism w={1} d={0.72} h={base} color={color} />
      <TopShape points={[[-0.34, -0.22], [0.34, -0.22], [0.34, 0.12], [-0.34, 0.12]]} z={base} fill={shade(color, -0.18)} />
    </g>
  );
}

/** Flat network box with two antennas and status LEDs. */
function Router({ color }: { color: string }) {
  const a = 0.56, b = 0.4, h = 16;
  const W = project(-a, b), S = project(a, b);
  const p = (t: number, z: number) => up({ x: W.x + (S.x - W.x) * t, y: W.y + (S.y - W.y) * t }, z);
  const ant = (gx: number) => {
    const base = up(project(gx, -b * 0.6), h);
    return <g key={gx}><path d={`M ${base.x} ${base.y} v -22`} {...STROKE} /><circle cx={base.x} cy={base.y - 23} r={2.2} fill="currentColor" /></g>;
  };
  return (
    <g>
      <Prism w={a * 2} d={b * 2} h={h} color={color} />
      {[0.25, 0.4, 0.55, 0.7].map((t) => { const q = p(t, h / 2); return <circle key={t} cx={q.x} cy={q.y} r={1.6} fill="var(--good)" />; })}
      {[-0.32, 0.32].map(ant)}
    </g>
  );
}

function Phone({ color }: { color: string }) {
  const a = 0.2, b = 0.07, h = 54;
  const W = project(-a, b), S = project(a, b);
  const p = (t: number, z: number) => up({ x: W.x + (S.x - W.x) * t, y: W.y + (S.y - W.y) * t }, z);
  return (
    <g>
      <Prism w={a * 2} d={b * 2} h={h} color={color} />
      <polygon points={pts([p(0.14, 7), p(0.86, 7), p(0.86, h - 7), p(0.14, h - 7)])} fill="color-mix(in srgb, var(--accent) 30%, var(--scene-bg))" {...STROKE} strokeWidth={1} />
    </g>
  );
}

function Gateway({ color }: { color: string }) {
  const a = 0.6, b = 0.5, h = 44;
  const W = project(-a, b), S = project(a, b);
  const p = (t: number, z: number) => up({ x: W.x + (S.x - W.x) * t, y: W.y + (S.y - W.y) * t }, z);
  const arch = [p(0.32, 0), p(0.32, 18), p(0.38, 25), p(0.5, 28), p(0.62, 25), p(0.68, 18), p(0.68, 0)];
  return (
    <g>
      <Prism w={a * 2} d={b * 2} h={h} color={color} />
      <polygon points={pts(arch)} fill="var(--scene-bg)" {...STROKE} strokeWidth={1.1} />
      <TopShape points={[[-0.4, -0.12], [0.1, -0.12], [0.1, -0.28], [0.42, 0], [0.1, 0.28], [0.1, 0.12], [-0.4, 0.12]]} z={h} fill="currentColor" />
    </g>
  );
}

function LoadBalancer({ color }: { color: string }) {
  const h = 20, r = 0.58;
  const rx = r * HX * Math.SQRT2, ry = r * HY * Math.SQRT2;
  return (
    <g>
      <Cylinder r={r} h={h} color={color} />
      <g {...STROKE} strokeWidth={1.6} fill="none">
        <line x1={-rx * 0.55} y1={-h} x2={-rx * 0.05} y2={-h} />
        <polyline points={`${-rx * 0.05},${-h} ${rx * 0.5},${-h - ry * 0.45}`} />
        <polyline points={`${-rx * 0.05},${-h} ${rx * 0.55},${-h}`} />
        <polyline points={`${-rx * 0.05},${-h} ${rx * 0.5},${-h + ry * 0.45}`} />
      </g>
      <circle cx={-rx * 0.05} cy={-h} r={3} fill="currentColor" />
    </g>
  );
}

function Cache({ color }: { color: string }) {
  const h = 32;
  return (
    <g>
      <Prism w={0.95} d={0.95} h={h} color={color} />
      <TopShape points={[[-0.05, -0.34], [0.2, -0.34], [0.04, -0.03], [0.24, -0.03], [-0.12, 0.38], [-0.01, 0.07], [-0.2, 0.07]]} z={h} fill="currentColor" />
    </g>
  );
}

function Cdn({ color }: { color: string }) {
  const cy = -46, r = 25;
  return (
    <g>
      <Prism w={0.7} d={0.7} h={10} color={color} />
      <g {...STROKE}>
        <line x1={0} y1={-10} x2={0} y2={cy + r - 2} />
        <circle cx={0} cy={cy} r={r} fill={shade(color, 0.05)} />
        <ellipse cx={0} cy={cy} rx={r * 0.42} ry={r} fill="none" strokeWidth={0.9} opacity={0.8} />
        <ellipse cx={0} cy={cy} rx={r} ry={r * 0.36} fill="none" strokeWidth={0.9} opacity={0.8} />
        <path d={`M ${-r * 0.55} ${cy - r * 0.55} A ${r} ${r} 0 0 1 ${r * 0.1} ${cy - r}`} fill="none" strokeWidth={2} opacity={0.5} />
      </g>
    </g>
  );
}

function Queue({ color }: { color: string }) {
  const h = 26, a = 0.9, b = 0.32;
  return (
    <g>
      <Prism w={a * 2} d={b * 2} h={h} color={color} />
      {[-0.54, -0.18, 0.18, 0.54].map((x) => (
        <polyline key={x} points={pts([up(project(x, -b), h), up(project(x, b), h), up(project(x, b), 0)])} fill="none" {...STROKE} strokeWidth={0.9} opacity={0.7} />
      ))}
      {[-0.72, -0.36, 0, 0.36].map((x, i) => (
        <TopShape key={x} points={[[x - 0.1, -0.14], [x + 0.1, -0.14], [x + 0.1, 0.14], [x - 0.1, 0.14]]} z={h} fill={i % 2 ? "currentColor" : shade(color, 0.5)} />
      ))}
    </g>
  );
}

function Bucket({ count = 0, capacity = 10, color }: { count?: number; capacity?: number; color: string }) {
  const r = 0.5, h = 54;
  const rx = r * HX * Math.SQRT2, ry = r * HY * Math.SQRT2;
  const coins = Math.max(0, Math.min(capacity, count));
  const step = (h - 10) / capacity;
  return (
    <g>
      {/* back half of the glass */}
      <path d={`M ${-rx} ${-h} L ${-rx} 0 A ${rx} ${ry} 0 0 0 ${rx} 0 L ${rx} ${-h} A ${rx} ${ry} 0 0 0 ${-rx} ${-h} Z`} fill={shade(color, 0)} fillOpacity={0.7} {...STROKE} />
      <AnimatePresence>
        {Array.from({ length: coins }, (_, i) => (
          <motion.ellipse
            key={i}
            cx={0}
            rx={rx * 0.66}
            ry={ry * 0.66}
            fill="color-mix(in srgb, var(--warn) 55%, var(--scene-bg))"
            stroke="var(--warn)"
            strokeWidth={1}
            initial={{ cy: -h - 30, opacity: 0 }}
            animate={{ cy: -6 - i * step, opacity: 1 }}
            exit={{ cy: -h - 30, opacity: 0 }}
            transition={{ delay: i * 0.05, type: "spring", stiffness: 220, damping: 20 }}
          />
        ))}
      </AnimatePresence>
      {/* front lip */}
      <path d={`M ${-rx} ${-h} A ${rx} ${ry} 0 0 0 ${rx} ${-h}`} fill="none" {...STROKE} />
      <path d={`M ${-rx * 0.7} ${-h + 10} L ${-rx * 0.7} ${-12}`} stroke="currentColor" strokeWidth={2} strokeLinecap="round" opacity={0.35} />
    </g>
  );
}

function Region({ c }: { c: SceneComponent }) {
  const [w, d] = c.size ?? [3, 3];
  const a = w / 2, b = d / 2;
  const corners = [project(-a, -b), project(a, -b), project(a, b), project(-a, b)];
  return (
    <g>
      <polygon points={pts(corners)} fill="currentColor" fillOpacity={0.05} stroke="currentColor" strokeOpacity={0.6} strokeWidth={1.1} strokeDasharray="6 5" />
    </g>
  );
}

/* ───────────────────────── panels ───────────────────────── */

function TablePanel({ c }: { c: SceneComponent }) {
  const { w, h } = panelSize(c);
  const rows = c.rows ?? [];
  const x0 = -w / 2, y0 = -h - 10;
  const scanCount = rows.filter((r) => r.state === "scan" || r.state === "hit").length;
  const cycle = Math.max(1.6, scanCount * 0.22 + 0.8);
  return (
    <g>
      <ellipse cx={0} cy={0} rx={w * 0.42} ry={10} fill="none" stroke="currentColor" strokeOpacity={0.3} strokeDasharray="2 4" />
      <line x1={0} y1={-10} x2={0} y2={0} {...STROKE} />
      <rect x={x0} y={y0} width={w} height={h} rx={2} fill="var(--panel)" fillOpacity={0.94} {...STROKE} />
      <rect x={x0} y={y0} width={w} height={26} rx={2} fill="currentColor" fillOpacity={0.12} {...STROKE} />
            <text x={x0 + 12} y={y0 + 17} fontSize={11} fontWeight={700} fill="currentColor" letterSpacing="0.1em" style={{ fontFamily: "var(--font-mono-ui), monospace", textTransform: "uppercase" }}>
        ▦ {c.title ?? "table"}
      </text>
      {rows.map((r, i) => {
        const y = y0 + 34 + i * 21;
        const base = r.state === "hit" ? "color-mix(in srgb, var(--good) 22%, transparent)" : "transparent";
        return (
          <g key={i} opacity={r.state === "miss" ? 0.38 : 1}>
            <rect x={x0 + 7} y={y} width={w - 14} height={18} rx={1} fill={base} stroke={r.state === "hit" ? "var(--good)" : "none"} strokeWidth={1}>
              {r.state === "scan" && (
                <animate attributeName="fill" values="transparent;rgba(255,181,71,0.35);rgba(255,181,71,0.35);transparent;transparent" keyTimes={`0;0.04;${(0.22 / cycle).toFixed(3)};${(0.3 / cycle).toFixed(3)};1`} dur={`${cycle}s`} begin={`${i * 0.22}s`} repeatCount="indefinite" />
              )}
            </rect>
            <text x={x0 + 14} y={y + 13} fontSize={11.5} fill="var(--label)" style={{ fontFamily: "var(--font-mono-ui), monospace" }}>
              {r.text}
            </text>
            {r.state === "hit" && (
              <text x={x0 + w - 16} y={y + 13} fontSize={12} fontWeight={800} textAnchor="end" fill="var(--good)">✓</text>
            )}
          </g>
        );
      })}
    </g>
  );
}

const TREE = {
  root: { x: 0, y: 48, w: 64, label: "i · r" },
  b0: { x: -82, y: 98, w: 52, label: "a–h" },
  b1: { x: 0, y: 98, w: 52, label: "i–q" },
  b2: { x: 82, y: 98, w: 52, label: "r–z" },
  l0: { x: -103, y: 148, w: 40, label: "ana" },
  l1: { x: -61, y: 148, w: 40, label: "cy" },
  l2: { x: -21, y: 148, w: 40, label: "kim" },
  l3: { x: 21, y: 148, w: 40, label: "mo" },
  l4: { x: 61, y: 148, w: 40, label: "raj" },
  l5: { x: 103, y: 148, w: 40, label: "ty" },
} as const;
type TreeId = keyof typeof TREE;
const TREE_EDGES: [TreeId, TreeId][] = [["root", "b0"], ["root", "b1"], ["root", "b2"], ["b0", "l0"], ["b0", "l1"], ["b1", "l2"], ["b1", "l3"], ["b2", "l4"], ["b2", "l5"]];

function IndexPanel({ c }: { c: SceneComponent }) {
  const { w, h } = panelSize(c);
  const x0 = -w / 2, y0 = -h - 10;
  const hi = new Set(c.highlight ?? []);
  return (
    <g>
      <ellipse cx={0} cy={0} rx={w * 0.42} ry={10} fill="none" stroke="currentColor" strokeOpacity={0.3} strokeDasharray="2 4" />
      <line x1={0} y1={-10} x2={0} y2={0} {...STROKE} />
      <rect x={x0} y={y0} width={w} height={h} rx={2} fill="var(--panel)" fillOpacity={0.94} {...STROKE} />
      <text x={x0 + 12} y={y0 + 20} fontSize={11} fontWeight={700} fill="currentColor" letterSpacing="0.1em" style={{ fontFamily: "var(--font-mono-ui), monospace", textTransform: "uppercase" }}>
        ⌥ {c.title ?? "index"}
      </text>
      {TREE_EDGES.map(([a, b]) => {
        const on = hi.has(a) && hi.has(b);
        return (
          <motion.line
            key={`${a}${b}`}
            x1={TREE[a].x} y1={y0 + TREE[a].y + 10} x2={TREE[b].x} y2={y0 + TREE[b].y - 10}
            stroke={on ? "var(--warn)" : "currentColor"}
            strokeWidth={on ? 2.4 : 1}
            initial={false}
            animate={{ pathLength: 1, opacity: on || hi.size === 0 ? 1 : 0.4 }}
          />
        );
      })}
      {(Object.keys(TREE) as TreeId[]).map((id, i) => {
        const n = TREE[id];
        const on = hi.has(id);
        return (
          <motion.g key={id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 + i * 0.05 }}>
            <rect x={n.x - n.w / 2} y={y0 + n.y - 10} width={n.w} height={20} rx={1} fill={on ? "color-mix(in srgb, var(--warn) 30%, var(--panel))" : "var(--panel)"} {...STROKE} stroke={on ? "var(--warn)" : "currentColor"} strokeWidth={1} />
            <text x={n.x} y={y0 + n.y + 4} textAnchor="middle" fontSize={10.5} fontWeight={on ? 700 : 500} fill="var(--fg)" style={{ fontFamily: "var(--font-mono-ui), monospace" }}>
              {n.label}
            </text>
          </motion.g>
        );
      })}
    </g>
  );
}

/* ───────────────────────── dispatcher ───────────────────────── */

export function Sprite({ c, color }: { c: SceneComponent; color: string }) {
  switch (c.type) {
    case "users": return <Users count={c.count} color={color} />;
    case "client": return <Laptop color={color} />;
    case "phone": return <Phone color={color} />;
    case "router": return <Router color={color} />;
    case "server": return <HexPrism r={0.62} h={52} color={color} />;
    case "gateway": return <Gateway color={color} />;
    case "loadbalancer": return <LoadBalancer color={color} />;
    case "database": return <Cylinder r={0.5} h={56} color={color} bands={2} />;
    case "vectordb":
      return (
        <g>
          <Cylinder r={0.5} h={50} color={color} bands={1} />
          {[[-14, -18], [0, -30], [14, -14]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={3} fill="currentColor" />)}
        </g>
      );
    case "cache": return <Cache color={color} />;
    case "cdn": return <Cdn color={color} />;
    case "dns": return <g><Prism w={0.8} d={0.8} h={36} color={color} /><TopText text="DNS" z={36} size={13} /></g>;
    case "queue": return <Queue color={color} />;
    case "function": return <g><Prism w={0.78} d={0.78} h={32} color={color} /><TopText text="λ" z={32} size={22} /></g>;
    case "model": return <g><Prism w={0.95} d={0.95} h={38} color={color} /><TopText text="AI" z={38} size={16} /></g>;
    case "storage": return <Cylinder r={0.46} h={40} color={color} bands={1} />;
    case "bucket": return <Bucket count={c.count} capacity={c.capacity} color={color} />;
    case "table": return <TablePanel c={c} />;
    case "index": return <IndexPanel c={c} />;
    case "region": return <Region c={c} />;
    case "service":
    default:
      return (
        <g>
          <Prism w={0.88} d={0.88} h={36} color={color} />
          <TopShape points={[[-0.25, -0.25], [0.25, -0.25], [0.25, 0.25], [-0.25, 0.25]]} z={36} fill={shade(color, 0.5)} />
        </g>
      );
  }
}
