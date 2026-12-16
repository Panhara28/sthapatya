import { STANDARD_METRICS } from "../modules";
import type { Flow, Lesson, SceneComponent } from "../types";

const users: SceneComponent = { id: "users", type: "users", pos: [-6, 0], label: "Customers", count: 4, pill: "5k users" };
const bot = (over: Partial<SceneComponent> = {}): SceneComponent => ({
  id: "bot", type: "client", pos: [-5, 3.5], label: "Scraper bot", color: "#ffb4b4", pill: "5,000 req/s", pillTone: "bad", ...over,
});
const gw = (over: Partial<SceneComponent> = {}): SceneComponent => ({
  id: "gw", type: "gateway", pos: [-2, 1], label: "API Gateway", ...over,
});
const app = (over: Partial<SceneComponent> = {}): SceneComponent => ({
  id: "app", type: "server", pos: [2, 1], label: "App Server", load: 30, ...over,
});
const db: SceneComponent = { id: "db", type: "database", pos: [5, 1], label: "Database" };
const bucket = (count: number, over: Partial<SceneComponent> = {}): SceneComponent => ({
  id: "bucket", type: "bucket", pos: [-2, -2.5], label: "Token bucket", count, capacity: 10, pill: "+10 tokens/s", pillTone: "info", ...over,
});

const rr = (a: string, b: string, rate = 2): Flow[] => [
  { from: a, to: b, kind: "request", rate },
  { from: b, to: a, kind: "response", rate: Math.max(1, rate - 1) },
];
const notGwApp = (f: Flow) => !(f.from === "gw" && f.to === "app" && f.kind === "request");
const legit: Flow[] = [...rr("users", "gw", 2), ...rr("gw", "app", 2), { from: "app", to: "db", kind: "request", rate: 1 }];
const blocked: Flow[] = [{ from: "bot", to: "gw", kind: "request", rate: 6 }, { from: "gw", to: "bot", kind: "error", rate: 4 }];

export const rateLimiting: Lesson = {
  id: "rate-limiting",
  module: "reliability",
  title: "Rate Limiting",
  hook: "One misbehaving client is taking your whole API down. How do you say “slow down” politely?",
  difficulty: "Intermediate",
  status: "full",
  minutes: 10,
  concepts: ["429 Too Many Requests", "fixed window", "sliding window", "token bucket", "leaky bucket", "Redis INCR", "Retry-After", "noisy neighbour"],
  thumbStep: 3,
  metrics: STANDARD_METRICS,
  steps: [
    {
      label: "One server",
      caption: "A healthy API: five thousand customers send a steady trickle of requests to one app server. CPU sits at a comfortable 30%.",
      components: [users, app(), db],
      flows: [...rr("users", "app", 2), { from: "app", to: "db", kind: "request", rate: 1 }],
      metrics: { users: 5_000, rps: 300, p95: 90, errors: 0.1, cost: 300 },
    },
    {
      label: "Noisy neighbour",
      caption: "A scraper with a leaked API key starts firing 5,000 requests per second. The server drowns, and real customers get timeouts.",
      components: [users, bot(), app({ load: 99, state: "hot", pill: "503", pillTone: "bad" }), db],
      flows: [
        { from: "users", to: "app", kind: "request", rate: 2 },
        { from: "bot", to: "app", kind: "request", rate: 6 },
        { from: "app", to: "users", kind: "error", rate: 2 },
        { from: "app", to: "db", kind: "request", rate: 3 },
      ],
      metrics: { users: 5_000, rps: 5_300, p95: 2_800, errors: 14, cost: 300 },
    },
    {
      label: "Limit",
      caption: "Put a rate limiter in front of the app — usually in the API gateway. It counts requests per API key and enforces a budget.",
      components: [users, bot(), gw({ state: "active", pill: "100 req/min per key", pillTone: "info" }), app({ load: 70, state: "hot" }), db],
      flows: [...legit.filter(notGwApp), { from: "bot", to: "gw", kind: "request", rate: 6 }, { from: "gw", to: "app", kind: "request", rate: 3 }],
      metrics: { users: 5_000, rps: 5_300, p95: 900, errors: 4, cost: 320 },
    },
    {
      label: "429",
      caption: "Over budget? The gateway rejects instantly with 429 Too Many Requests and a Retry-After header. The app never sees the flood.",
      components: [users, bot(), gw({ pill: "429 Too Many Requests", pillTone: "bad" }), app({ load: 31 }), db],
      flows: [...legit, ...blocked],
      metrics: { users: 5_000, rps: 300, p95: 95, errors: 0.1, cost: 320 },
    },
    {
      label: "Fixed window",
      caption: "Simplest algorithm: one counter per key per minute, reset on the minute. Cheap — but 100 requests at 12:00:59 plus 100 at 12:01:00 means 200 in one second.",
      components: [users, bot({ pill: "bursts at :59 / :00", pillTone: "warn" }), gw({ pill: "12:00 window · 100/100", pillTone: "warn" }), app({ load: 74, state: "hot" }), db],
      flows: [...legit.filter(notGwApp), { from: "bot", to: "gw", kind: "request", rate: 5 }, { from: "gw", to: "app", kind: "request", rate: 4 }],
      metrics: { users: 5_000, rps: 420, p95: 340, errors: 0.6, cost: 320 },
      infoCard: {
        title: "Fixed window counter",
        position: "tr",
        columns: ["Time", "Window", "Count"],
        rows: [["12:00:58", "12:00", "40"], ["12:00:59", "12:00", "100 ✓"], ["12:01:00", "12:01", "100 ✓"], ["→ 1 second", "", "200 req!"]],
        highlight: 3,
      },
    },
    {
      label: "Sliding window",
      caption: "Sliding window weighs the previous window by how much it still overlaps the last 60 seconds. No boundary spikes, still just two counters per key.",
      components: [users, bot({ pill: "throttled", pillTone: "warn" }), gw({ pill: "last 60s · 87/100", pillTone: "good" }), app({ load: 32 }), db],
      flows: [...legit, ...blocked],
      metrics: { users: 5_000, rps: 310, p95: 92, errors: 0.1, cost: 320 },
    },
    {
      label: "Token bucket",
      caption: "Each key gets a bucket of 10 tokens that refills at a steady rate. A request spends a token; no token, no entry. Capacity sets the allowed burst.",
      components: [users, bot({ pill: "throttled", pillTone: "warn" }), gw({ pill: "1 request = 1 token", pillTone: "info" }), bucket(7, { state: "active" }), app({ load: 31 }), db],
      flows: [...legit, { from: "gw", to: "bucket", kind: "background", rate: 2, label: "take" }, ...blocked],
      metrics: { users: 5_000, rps: 300, p95: 90, errors: 0.1, cost: 320 },
    },
    {
      label: "Bursts allowed",
      caption: "The scraper burns through its 10 tokens in milliseconds, then every extra request bounces with 429 until tokens drip back. Customers' buckets stay full.",
      components: [
        users, bot(), gw({ pill: "429 Too Many Requests", pillTone: "bad" }),
        bucket(0, { label: "bot's bucket", pill: "empty", pillTone: "bad", state: "hot" }),
        { id: "bucket2", type: "bucket", pos: [-5, -3], label: "customer bucket", count: 9, capacity: 10, pill: "9/10", pillTone: "good" },
        app({ load: 30 }), db,
      ],
      flows: [...legit, { from: "gw", to: "bucket", kind: "background", rate: 1 }, ...blocked],
      metrics: { users: 5_000, rps: 300, p95: 90, errors: 0.1, cost: 320 },
    },
    {
      label: "Leaky bucket",
      caption: "Leaky bucket queues requests and drains them at a fixed rate — perfectly smooth output for fragile downstreams. When the queue is full, new requests drop.",
      components: [
        users, bot({ pill: "queued / dropped", pillTone: "warn" }), gw({ pill: "drain 50 req/s", pillTone: "info" }),
        { id: "q", type: "queue", pos: [0, 1], label: "Leaky queue", pill: "depth 40/50", pillTone: "warn" },
        app({ load: 45 }), db,
      ],
      flows: [
        ...rr("users", "gw", 2), { from: "bot", to: "gw", kind: "request", rate: 6 }, { from: "gw", to: "bot", kind: "error", rate: 2 },
        { from: "gw", to: "q", kind: "request", rate: 4 }, { from: "q", to: "app", kind: "request", rate: 2 },
        { from: "app", to: "gw", kind: "response", rate: 1 }, { from: "app", to: "db", kind: "request", rate: 1 },
      ],
      metrics: { users: 5_000, rps: 350, p95: 180, errors: 0.3, cost: 330 },
    },
    {
      label: "Distributed",
      caption: "With many gateway instances, local counters undercount. Share them in Redis with an atomic INCR + EXPIRE (or a Lua script) so every node sees the same budget.",
      components: [
        { ...users, pos: [-6, -0.5] }, bot({ pos: [-6, 3.5] }),
        gw({ pos: [-2, 0], label: "Gateway A", pill: "429", pillTone: "bad" }),
        { id: "gw2", type: "gateway", pos: [-2, 3], label: "Gateway B", pill: "429", pillTone: "bad" },
        { id: "redis", type: "cache", pos: [1, -2.5], label: "Redis", pill: "INCR rl:{key}:{min}", pillTone: "info" },
        app({ pos: [2, 1.5], load: 34 }), { ...db, pos: [5, 1.5] },
      ],
      flows: [
        ...rr("users", "gw", 2), ...rr("gw", "app", 2),
        { from: "bot", to: "gw2", kind: "request", rate: 6 }, { from: "gw2", to: "bot", kind: "error", rate: 4 },
        { from: "gw", to: "redis", kind: "background", rate: 2 }, { from: "gw2", to: "redis", kind: "background", rate: 3 },
        { from: "app", to: "db", kind: "request", rate: 1 },
      ],
      metrics: { users: 50_000, rps: 3_000, p95: 96, errors: 0.1, cost: 520 },
    },
    {
      label: "Compare",
      caption: "There's no single best limiter. Token bucket is the common default for public APIs; sliding window when fairness matters; leaky bucket to protect fragile systems.",
      components: [users, bot({ pill: "throttled", pillTone: "warn" }), gw({ pill: "token bucket ✓", pillTone: "good" }), bucket(6), app({ load: 30 }), db],
      flows: [...legit, ...blocked],
      metrics: { users: 5_000, rps: 300, p95: 90, errors: 0.1, cost: 320 },
      infoCard: {
        title: "Rate-limiting algorithms",
        position: "tr",
        columns: ["Algorithm", "Bursts", "Memory", "Accuracy"],
        rows: [
          ["Fixed window", "2× at edges", "1 counter", "Low"],
          ["Sliding log", "None", "1 ts / req", "Exact"],
          ["Sliding window", "Smoothed", "2 counters", "High"],
          ["Token bucket", "Up to cap", "2 values", "High"],
          ["Leaky bucket", "Queued", "Queue", "Smooth out"],
        ],
        highlight: 3,
      },
    },
  ],
};
