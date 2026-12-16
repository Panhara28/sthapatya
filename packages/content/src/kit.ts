import { STANDARD_METRICS } from "./modules";
import type { ComponentState, ComponentType, Difficulty, Flow, InfoCard, Lesson, MetricDef, MetricFormat, SceneComponent, Tone } from "./types";

/**
 * Compact authoring kit for full lessons.
 *
 * nodes:  id → [type, gx, gy, label, extra?]          (layout defined once per lesson)
 * step.on:   "a b.hot:92 c.ghost d:40"                (which nodes are visible; .state and :load per step;
 *                                                     omitted → same ids as the previous step, default state)
 * step.p:    { id: "w:queueing" }                     (pills; tone prefix g: b: w: i: = good/bad/warn/info)
 * step.f:    "a>b*3 b~c@sync a!b x->y y=>x"          (flows: > req+resp, -> req, => resp, ~ background, ! error;
 *                                                     *n rate, @label with _ for spaces)
 * step.m:    [..]                                     (metric values in the lesson's metric order)
 * step.set:  { id: Partial<SceneComponent> }          (anything else, e.g. scale, count, rows, pos)
 */

export type NodeSpec = [ComponentType, number, number, string?, Partial<SceneComponent>?];

export interface StepSpec {
  l: string;
  c: string;
  on?: string;
  p?: Record<string, string>;
  f?: string;
  m: number[];
  set?: Record<string, Partial<SceneComponent>>;
  card?: InfoCard;
}

export interface LessonSpec {
  id: string;
  module: string;
  title: string;
  hook: string;
  difficulty: Difficulty;
  minutes: number;
  concepts: string[];
  thumb?: number;
  metrics?: MetricDef[];
  nodes: Record<string, NodeSpec>;
  steps: StepSpec[];
}

const TONES: Record<string, Tone> = { g: "good", b: "bad", w: "warn", i: "info" };
const STATES = new Set<ComponentState>(["normal", "active", "hot", "failed", "dim", "ghost"]);

export function pill(text: string): { pill: string; pillTone?: Tone } {
  const m = text.match(/^([gbwi]):(.*)$/);
  return m ? { pill: m[2], pillTone: TONES[m[1]] } : { pill: text };
}

export function flows(src: string | undefined): Flow[] {
  if (!src) return [];
  return src.trim().split(/\s+/).flatMap((tok): Flow[] => {
    const m = tok.match(/^([\w-]+?)(->|=>|>|~|!)([\w-]+)(?:\*(\d))?(?:@(\S+))?$/);
    if (!m) throw new Error(`kit: bad flow "${tok}"`);
    const [, from, op, to, r, lab] = m;
    const rate = r ? Number(r) : 2;
    const label = lab?.replace(/_/g, " ");
    const base = label ? { label } : {};
    switch (op) {
      case ">": return [{ from, to, kind: "request", rate, ...base }, { from: to, to: from, kind: "response", rate: Math.max(1, rate - 1) }];
      case "->": return [{ from, to, kind: "request", rate, ...base }];
      case "=>": return [{ from, to, kind: "response", rate, ...base }];
      case "~": return [{ from, to, kind: "background", rate, ...base }];
      default: return [{ from, to, kind: "error", rate, ...base }];
    }
  });
}

/** Same from→to of the same kind twice in a step would collide in the renderer: keep one, with the higher rate. */
function dedupeFlows(list: Flow[]): Flow[] {
  const seen = new Map<string, Flow>();
  for (const f of list) {
    const k = `${f.from}>${f.to}:${f.kind}`;
    const prev = seen.get(k);
    seen.set(k, prev ? { ...prev, ...f, rate: Math.max(prev.rate ?? 1, f.rate ?? 1), label: f.label ?? prev.label } : f);
  }
  return [...seen.values()];
}

export function lesson(spec: LessonSpec): Lesson {
  const metrics = spec.metrics ?? STANDARD_METRICS;
  let prevOn = "";
  const steps = spec.steps.map((s, si) => {
    const on = s.on ?? prevOn;
    prevOn = on.split(/\s+/).filter(Boolean).map((t) => t.split(/[.:]/)[0]).join(" ");
    const components = on.split(/\s+/).filter(Boolean).map((tok): SceneComponent => {
      const m = tok.match(/^([\w-]+)(?:\.(\w+))?(?::(\d+))?$/);
      if (!m) throw new Error(`kit: bad node token "${tok}" in ${spec.id} step ${si + 1}`);
      const [, id, state, load] = m;
      const node = spec.nodes[id];
      if (!node) throw new Error(`kit: unknown node "${id}" in ${spec.id} step ${si + 1}`);
      if (state && !STATES.has(state as ComponentState)) throw new Error(`kit: bad state "${state}" in ${spec.id}`);
      const [type, gx, gy, label, extra] = node;
      return {
        id, type, pos: [gx, gy],
        ...(label ? { label } : {}),
        ...(type === "users" ? { count: 3 } : {}),
        ...extra,
        ...(state ? { state: state as ComponentState } : {}),
        ...(load ? { load: Number(load) } : {}),
        ...(s.p?.[id] ? pill(s.p[id]) : {}),
        ...s.set?.[id],
      };
    });
    if (s.m.length !== metrics.length) throw new Error(`kit: ${spec.id} step ${si + 1} has ${s.m.length} metrics, expected ${metrics.length}`);
    return {
      label: s.l,
      caption: s.c,
      components,
      flows: dedupeFlows(flows(s.f)),
      metrics: Object.fromEntries(metrics.map((d, i) => [d.key, s.m[i]])),
      ...(s.card ? { infoCard: s.card } : {}),
    };
  });
  autoPlaceCards(steps);
  return {
    id: spec.id, module: spec.module, title: spec.title, hook: spec.hook, difficulty: spec.difficulty,
    minutes: spec.minutes, concepts: spec.concepts, status: "full", thumbStep: spec.thumb ?? steps.length - 1,
    metrics, steps,
  };
}

/**
 * Cards without an explicit position go to the emptiest corner of the canvas for that step.
 * Uses the same isometric projection as the renderer (x = gx − gy, y = (gx + gy) / 2).
 */
function autoPlaceCards(steps: { components: SceneComponent[]; infoCard?: InfoCard }[]) {
  const pts = steps.flatMap((s) => s.components.filter((c) => c.type !== "region").map((c) => ({ x: c.pos[0] - c.pos[1], y: (c.pos[0] + c.pos[1]) / 2 })));
  if (!pts.length) return;
  const minX = Math.min(...pts.map((p) => p.x)) - 1, maxX = Math.max(...pts.map((p) => p.x)) + 1;
  const minY = Math.min(...pts.map((p) => p.y)) - 1.2, maxY = Math.max(...pts.map((p) => p.y)) + 0.6;
  const w = maxX - minX, h = maxY - minY;
  // Card footprint ≈ 42% of the width and 55% of the height, anchored in a corner.
  const zones: Record<"tr" | "br" | "bl", (x: number, y: number) => boolean> = {
    tr: (x, y) => x > maxX - w * 0.46 && y < minY + h * 0.6,
    br: (x, y) => x > maxX - w * 0.46 && y > maxY - h * 0.6,
    bl: (x, y) => x < minX + w * 0.46 && y > maxY - h * 0.6,
  };
  for (const s of steps) {
    if (!s.infoCard || s.infoCard.position) continue;
    const here = s.components.filter((c) => c.type !== "region").map((c) => ({ x: c.pos[0] - c.pos[1], y: (c.pos[0] + c.pos[1]) / 2 }));
    let best: "tr" | "br" | "bl" = "tr", bestScore = Infinity;
    for (const z of ["tr", "br", "bl"] as const) {
      const score = here.filter((p) => zones[z](p.x, p.y)).length;
      if (score < bestScore) { best = z; bestScore = score; }
    }
    s.infoCard = { ...s.infoCard, position: best };
  }
}

/** Metric definition shorthand. */
export const M = (key: string, label: string, format: MetricFormat, goodWhen: MetricDef["goodWhen"] = "none", good?: number, bad?: number): MetricDef => ({
  key, label, format, goodWhen, ...(good !== undefined ? { good } : {}), ...(bad !== undefined ? { bad } : {}),
});

export { STANDARD_METRICS };
