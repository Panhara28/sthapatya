/**
 * Sthāpatya lesson format.
 *
 * Every lesson is plain JSON-serialisable data. The renderer diffs consecutive
 * steps and animates whatever changed: components appearing / moving / scaling /
 * failing, flows starting / stopping, and metric values counting up or down.
 */

export type Difficulty = "Beginner" | "Intermediate" | "Advanced";

export type ComponentType =
  | "users" // platform with little people
  | "client" // laptop
  | "phone"
  | "server" // blue hexagonal app server
  | "gateway" // orange gateway
  | "loadbalancer"
  | "database" // green cylinder
  | "cache" // purple
  | "cdn"
  | "dns"
  | "queue"
  | "service" // generic small box
  | "function" // serverless λ
  | "storage" // object storage bucket
  | "bucket" // token bucket (rate limiting)
  | "table" // screen-aligned table panel with rows
  | "index" // B-tree index panel
  | "model" // ML model server
  | "vectordb"
  | "router" // network router (home gateway / ISP hop)
  | "region"; // flat zone drawn on the floor

export type ComponentState = "normal" | "active" | "hot" | "failed" | "dim" | "ghost";

export type Tone = "neutral" | "good" | "warn" | "bad" | "info";

export interface TableRow {
  text: string;
  state?: "scan" | "hit" | "miss";
}

export interface SceneComponent {
  id: string;
  type: ComponentType;
  /** Isometric grid coordinates: +x runs down-right, +y runs down-left. */
  pos: [number, number];
  label?: string;
  /** Floating pill above the component, e.g. "4 vCPU · 16 GB". */
  pill?: string;
  pillTone?: Tone;
  /** CPU load 0–100, shown as a bar pill. */
  load?: number;
  state?: ComponentState;
  /** Visual size multiplier (vertical scaling). */
  scale?: number;
  /** Fill colour override. */
  color?: string;
  /** users: number of people shown (1–6). bucket: tokens currently in bucket. */
  count?: number;
  /** bucket: max tokens. region: footprint [w, d] in tiles. */
  capacity?: number;
  size?: [number, number];
  /** table panel */
  title?: string;
  rows?: TableRow[];
  /** index panel: highlighted node ids (root, b0..b2, l0..l5) */
  highlight?: string[];
}

export type FlowKind = "request" | "response" | "error" | "background";

export interface Flow {
  from: string;
  to: string;
  kind: FlowKind;
  /** Dots in flight (0–6). 0 draws the arrow only. */
  rate?: number;
  label?: string;
}

export type MetricFormat = "int" | "compact" | "ms" | "pct" | "usd" | "rps" | "ns" | "human";

export interface MetricDef {
  key: string;
  label: string;
  format: MetricFormat;
  /** Which direction is "good". */
  goodWhen: "low" | "high" | "none";
  /** At or better than this → green border. */
  good?: number;
  /** At or worse than this → red border. */
  bad?: number;
}

export interface InfoCard {
  title: string;
  columns?: string[];
  rows?: string[][];
  bullets?: string[];
  /** Row index to highlight. */
  highlight?: number;
  position?: "tl" | "tr" | "bl" | "br";
}

export interface Step {
  label: string;
  caption: string;
  components: SceneComponent[];
  flows: Flow[];
  metrics: Record<string, number>;
  infoCard?: InfoCard;
}

export interface Lesson {
  id: string;
  module: string;
  title: string;
  hook: string;
  difficulty: Difficulty;
  minutes: number;
  concepts: string[];
  status: "full" | "stub";
  /** Step used for thumbnails (defaults to last). */
  thumbStep?: number;
  /** Present on Protocol Explorer lessons: packet-level detail for every step. */
  protocol?: ProtocolSpec;
  metrics: MetricDef[];
  steps: Step[];
}

export interface ModuleDef {
  id: string;
  order: number;
  title: string;
  description: string;
  color: string;
}

/** Lesson summary as returned by list endpoints. */
export interface LessonSummary {
  id: string;
  module: string;
  order: number;
  title: string;
  hook: string;
  difficulty: Difficulty;
  minutes: number;
  concepts: string[];
  status: "full" | "stub";
  stepCount: number;
  thumb: Step;
}

export interface ModuleWithLessons extends ModuleDef {
  lessons: LessonSummary[];
}

export interface SearchHit {
  lessonId: string;
  lessonTitle: string;
  module: string;
  kind: "lesson" | "concept" | "step";
  text: string;
  step: number;
}

/* ───────────────────────── Protocol Explorer ───────────────────────── */

/** Packet colour class in the explorer (and the legend). */
export type PacketKind = "dns" | "tcp" | "request" | "response" | "encrypted" | "error";
export type ProtocolCategory = "core" | "application" | "security";

export interface ProtocolDevice {
  id: string;
  label: string;
  ip: string;
  type: ComponentType;
  /** Isometric grid position (same space as SceneComponent.pos). */
  pos: [number, number];
}

export interface Packet {
  from: string;
  to: string;
  kind: PacketKind;
  /** Protocol column in the packet log, e.g. "TCP", "TLSv1.3". */
  protocol: string;
  info: string;
  /** Frame size in bytes. */
  size: number;
  /** Explicit intermediate hops; otherwise traffic leaving the client goes via the router. */
  via?: string[];
  /** Dropped mid-link and never delivered. */
  lost?: boolean;
  /** Address overrides for the log (NAT, broadcast, 0.0.0.0…). */
  src?: string;
  dst?: string;
}

export interface ProtocolStepDetail {
  subtitle: string;
  fields: [string, string][];
  packets: Packet[];
}

export interface ProtocolSpec {
  name: string;
  fullName: string;
  category: ProtocolCategory;
  port: string;
  layer: string;
  devices: ProtocolDevice[];
  /** Parallel to Lesson.steps (title = step.label, explanation = step.caption). */
  steps: ProtocolStepDetail[];
}
