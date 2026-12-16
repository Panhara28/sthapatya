import { STANDARD_METRICS } from "../modules";
import type { Flow, Lesson, SceneComponent } from "../types";

const rr = (a: string, b: string, rate = 2): Flow[] => [
  { from: a, to: b, kind: "request", rate },
  { from: b, to: a, kind: "response", rate: Math.max(1, rate - 1) },
];

const users = (count: number, pill: string): SceneComponent => ({
  id: "users", type: "users", pos: [-5, 0], label: "Users", count, pill,
});
const db: SceneComponent = { id: "db", type: "database", pos: [4, 0], label: "PostgreSQL", pill: "primary" };

const server = (over: Partial<SceneComponent> = {}): SceneComponent => ({
  id: "app", type: "server", pos: [0, 0], label: "App Server", pill: "2 vCPU · 4 GB", load: 22, ...over,
});

const lb: SceneComponent = { id: "lb", type: "loadbalancer", pos: [-2, 0], label: "Load Balancer", pill: "round-robin" };
const node = (id: string, gy: number, over: Partial<SceneComponent> = {}): SceneComponent => ({
  id, type: "server", pos: [1, gy], label: id.toUpperCase(), pill: "4 vCPU · 16 GB", load: 40, ...over,
});
const fleetFlows = (ids: string[], rate = 2): Flow[] => [
  ...rr("users", "lb", rate + 1),
  ...ids.flatMap((id) => rr("lb", id, rate)),
  ...ids.map((id): Flow => ({ from: id, to: "db", kind: "request", rate: 1 })),
];

export const verticalVsHorizontal: Lesson = {
  id: "vertical-vs-horizontal-scaling",
  module: "scaling",
  title: "Vertical vs Horizontal Scaling",
  hook: "Your app just hit the front page. Do you buy a bigger box — or more boxes?",
  difficulty: "Beginner",
  status: "full",
  minutes: 8,
  concepts: ["scale up", "scale out", "single point of failure", "load balancer", "stateless", "autoscaling", "session store"],
  thumbStep: 5,
  metrics: STANDARD_METRICS,
  steps: [
    {
      label: "One server",
      caption: "Every app starts here: users talk to one app server, which talks to one database. Simple, cheap, and it works — for now.",
      components: [users(2, "100 users"), server(), db],
      flows: [...rr("users", "app", 1), ...rr("app", "db", 1)],
      metrics: { users: 100, rps: 20, p95: 120, errors: 0.1, cost: 40 },
    },
    {
      label: "Traffic grows",
      caption: "Launch day. 10,000 users arrive and the single server's CPU pins at 94%. Requests queue up, latency explodes and some time out.",
      components: [users(5, "10k users"), server({ load: 94, state: "hot" }), db],
      flows: [...rr("users", "app", 5), { from: "users", to: "app", kind: "error", rate: 2 }, ...rr("app", "db", 3)],
      metrics: { users: 10_000, rps: 1_800, p95: 1_400, errors: 3.2, cost: 40 },
    },
    {
      label: "Scale up",
      caption: "Vertical scaling: move to a bigger machine. More cores, more RAM, zero code changes. Latency recovers instantly — but the bill jumps.",
      components: [users(5, "10k users"), server({ scale: 1.45, pill: "16 vCPU · 64 GB", load: 41, state: "active" }), db],
      flows: [...rr("users", "app", 4), ...rr("app", "db", 3)],
      metrics: { users: 10_000, rps: 1_800, p95: 180, errors: 0.2, cost: 620 },
    },
    {
      label: "The ceiling",
      caption: "At 100k users you're on the biggest instance the cloud sells. Price grows faster than capacity, and there is no next size up.",
      components: [users(6, "100k users"), server({ scale: 1.8, pill: "96 vCPU · 768 GB", load: 88, state: "hot" }), db],
      flows: [...rr("users", "app", 6), ...rr("app", "db", 4)],
      metrics: { users: 100_000, rps: 15_000, p95: 900, errors: 1.8, cost: 9_800 },
      infoCard: {
        title: "Limits of scaling up",
        position: "tr",
        bullets: ["Hardware has a hard maximum size", "Cost grows super-linearly", "Upgrades usually need downtime", "Still one machine = one failure domain"],
      },
    },
    {
      label: "Single point of failure",
      caption: "A kernel panic at 3 a.m. One box means one failure takes down 100% of traffic. Every request fails until someone restarts it.",
      components: [users(6, "100k users"), server({ scale: 1.8, pill: "unreachable", pillTone: "bad", load: 0, state: "failed" }), { ...db, state: "dim" }],
      flows: [{ from: "users", to: "app", kind: "error", rate: 5 }],
      metrics: { users: 100_000, rps: 0, p95: 30_000, errors: 100, cost: 9_800 },
    },
    {
      label: "Scale out",
      caption: "Horizontal scaling: run several smaller, identical servers behind a load balancer. Need more capacity? Add another node.",
      components: [users(6, "100k users"), lb, node("app-1", -2.7), node("app-2", 0), node("app-3", 2.7), db],
      flows: fleetFlows(["app-1", "app-2", "app-3"]),
      metrics: { users: 100_000, rps: 15_000, p95: 140, errors: 0.1, cost: 1_450 },
    },
    {
      label: "Go stateless",
      caption: "Scale-out only works if any node can serve any request. Move sessions out of server memory into a shared store like Redis.",
      components: [
        users(6, "100k users"), lb, node("app-1", -2.7), node("app-2", 0), node("app-3", 2.7), db,
        { id: "sessions", type: "cache", pos: [4, -3.5], label: "Redis", pill: "sessions" },
      ],
      flows: [
        ...fleetFlows(["app-1", "app-2", "app-3"]),
        ...["app-1", "app-2", "app-3"].map((id): Flow => ({ from: id, to: "sessions", kind: "background", rate: 1 })),
      ],
      metrics: { users: 100_000, rps: 15_000, p95: 135, errors: 0.1, cost: 1_520 },
    },
    {
      label: "Node failure",
      caption: "app-2 crashes. The load balancer's health check marks it dead and routes around it. Users barely notice — the others absorb the load.",
      components: [
        users(6, "100k users"), { ...lb, pill: "health checks ✓" },
        node("app-1", -2.7, { load: 62 }), node("app-2", 0, { state: "failed", load: 0, pill: "unhealthy", pillTone: "bad" }), node("app-3", 2.7, { load: 61 }), db,
        { id: "sessions", type: "cache", pos: [4, -3.5], label: "Redis", pill: "sessions" },
      ],
      flows: [
        ...rr("users", "lb", 3), ...rr("lb", "app-1", 2), ...rr("lb", "app-3", 2),
        { from: "lb", to: "app-2", kind: "error", rate: 1 },
        { from: "app-1", to: "db", kind: "request", rate: 1 }, { from: "app-3", to: "db", kind: "request", rate: 1 },
      ],
      metrics: { users: 100_000, rps: 15_000, p95: 170, errors: 0.3, cost: 1_450 },
    },
    {
      label: "Autoscale",
      caption: "An autoscaling group watches CPU and adds nodes when load rises, removes them when it falls. You pay for what you use.",
      components: [
        users(6, "1M users"), { ...lb, pill: "autoscaling 3 → 5" },
        node("app-1", -4.4, { load: 48, pill: undefined }), node("app-2", -2.2, { load: 52, pill: undefined }), node("app-3", 0, { load: 50, pill: undefined }),
        node("app-4", 2.2, { load: 45, state: "active", pill: "new", pillTone: "good" }), node("app-5", 4.4, { load: 44, state: "active", pill: "new", pillTone: "good" }),
        { ...db, pos: [4.5, 0] },
        { id: "sessions", type: "cache", pos: [4.5, -4], label: "Redis", pill: "sessions" },
      ],
      flows: [...fleetFlows(["app-1", "app-2", "app-3", "app-4", "app-5"], 2)],
      metrics: { users: 1_000_000, rps: 120_000, p95: 150, errors: 0.1, cost: 3_900 },
      infoCard: {
        title: "Vertical vs Horizontal",
        position: "tr",
        columns: ["", "Scale up", "Scale out"],
        rows: [
          ["Code changes", "None", "Stateless needed"],
          ["Max capacity", "One box", "~Unlimited"],
          ["Failure", "Total outage", "Degraded"],
          ["Cost curve", "Steep", "Linear"],
        ],
      },
    },
  ],
};
