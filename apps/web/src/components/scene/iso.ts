import type { ComponentType, SceneComponent, Step } from "@atlas/content";

/** Half tile size: a 2:1 isometric tile is 112 × 56 px. */
export const HX = 56;
export const HY = 28;

export type Pt = { x: number; y: number };

/** Grid → screen. +gx runs down-right, +gy runs down-left. */
export const project = (gx: number, gy: number): Pt => ({ x: (gx - gy) * HX, y: (gx + gy) * HY });

export const pts = (list: Pt[]) => list.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
export const up = (p: Pt, z: number): Pt => ({ x: p.x, y: p.y - z });

/** HUD accent per component type (stroke + tinted glass fill). */
export const TYPE_COLOR: Record<ComponentType, string> = {
  users: "#9fb6cc",
  client: "#9fb6cc",
  phone: "#9fb6cc",
  server: "#4fa8ff",
  gateway: "#ff9f4a",
  loadbalancer: "#38d3ff",
  database: "#2fe09a",
  cache: "#b18cff",
  cdn: "#2ee6d0",
  dns: "#7c9dff",
  queue: "#ffcc4d",
  service: "#ff7ab0",
  function: "#ffb347",
  storage: "#ffb877",
  bucket: "#7fd4ff",
  table: "#38d3ff",
  index: "#38d3ff",
  model: "#9d8cff",
  vectordb: "#3ee6b8",
  router: "#38d3ff",
  region: "#38d3ff",
};

/**
 * Tinted "glass" fill: the accent mixed into the scene background.
 * amt > 0 brightens (top faces), amt < 0 darkens (side faces).
 */
export function shade(hex: string, amt: number): string {
  const pct = Math.max(4, Math.min(70, Math.round(22 + amt * 55)));
  return `color-mix(in srgb, ${hex} ${pct}%, var(--scene-bg))`;
}

/** Line colour for a sprite: full accent in dark mode, deepened toward ink in light mode. */
export const strokeTint = (hex: string) => `color-mix(in oklab, ${hex} var(--sprite-strength), var(--fg))`;

/** Approximate sprite height in px (before scale), used for pill placement and bounds. */
export function spriteHeight(c: SceneComponent): number {
  switch (c.type) {
    case "users": return 66;
    case "client": return 44;
    case "phone": return 52;
    case "server": return 58;
    case "gateway": return 48;
    case "loadbalancer": return 24;
    case "database": return 62;
    case "vectordb": return 56;
    case "cache": return 36;
    case "cdn": return 70;
    case "queue": return 28;
    case "bucket": return 56;
    case "storage": return 44;
    case "table": return panelSize(c).h;
    case "index": return panelSize(c).h;
    case "router": return 30;
    case "region": return 0;
    default: return 42;
  }
}

export const isPanel = (c: SceneComponent) => c.type === "table" || c.type === "index";

export function panelSize(c: SceneComponent): { w: number; h: number } {
  if (c.type === "table") return { w: 214, h: 34 + (c.rows?.length ?? 0) * 21 + 8 };
  return { w: 250, h: 178 };
}

export interface Bounds { x: number; y: number; w: number; h: number }

/** Union bounds of every component across all steps so the camera never jumps. */
export function lessonBounds(steps: Pick<Step, "components">[], pad = 36): Bounds {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of steps) {
    for (const c of s.components) {
      const p = project(c.pos[0], c.pos[1]);
      const scale = c.scale ?? 1;
      let l: number, r: number, t: number, b: number;
      if (isPanel(c)) {
        const { w, h } = panelSize(c);
        l = p.x - w / 2; r = p.x + w / 2; t = p.y - h - 26; b = p.y + 8;
      } else if (c.type === "region") {
        const [w, d] = c.size ?? [3, 3];
        const corners = [project(c.pos[0] - w / 2, c.pos[1] - d / 2), project(c.pos[0] + w / 2, c.pos[1] + d / 2), project(c.pos[0] + w / 2, c.pos[1] - d / 2), project(c.pos[0] - w / 2, c.pos[1] + d / 2)];
        l = Math.min(...corners.map((q) => q.x)); r = Math.max(...corners.map((q) => q.x));
        t = Math.min(...corners.map((q) => q.y)); b = Math.max(...corners.map((q) => q.y));
      } else {
        const half = 64 * Math.max(1, scale);
        l = p.x - half; r = p.x + half;
        const pills = (c.pill ? 26 : 0) + (c.load !== undefined ? 24 : 0);
        t = p.y - spriteHeight(c) * scale - 30 - pills;
        b = p.y + 46;
      }
      minX = Math.min(minX, l); maxX = Math.max(maxX, r); minY = Math.min(minY, t); maxY = Math.max(maxY, b);
    }
  }
  if (!Number.isFinite(minX)) return { x: -400, y: -250, w: 800, h: 500 };
  // Keep a pleasant landscape aspect so the canvas frame doesn't letterbox oddly.
  let x = minX - pad, y = minY - pad, w = maxX - minX + pad * 2, h = maxY - minY + pad * 2;
  const aspect = 16 / 9;
  if (w / h < aspect) { const nw = h * aspect; x -= (nw - w) / 2; w = nw; }
  else { const nh = w / aspect; y -= (nh - h) / 2; h = nh; }
  return { x, y, w, h };
}
