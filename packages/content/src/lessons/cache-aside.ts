import type { Flow, Lesson, SceneComponent } from "../types";

const users: SceneComponent = { id: "users", type: "users", pos: [-6, 0], label: "Shoppers", count: 4, pill: "GET /product/42" };
const app = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "app", type: "server", pos: [-2.5, 0], label: "App Server", load: 30, ...over });
const cache = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "cache", type: "cache", pos: [2, -2.8], label: "Redis", ...over });
const db = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "db", type: "database", pos: [2.5, 2.8], label: "PostgreSQL", load: 40, ...over });

const front = (rate = 2): Flow[] => [
  { from: "users", to: "app", kind: "request", rate },
  { from: "app", to: "users", kind: "response", rate: Math.max(1, rate - 1) },
];
const dbRead = (rate = 2, label?: string): Flow[] => [
  { from: "app", to: "db", kind: "request", rate, label },
  { from: "db", to: "app", kind: "response", rate: Math.max(1, rate - 1) },
];
const cacheHit = (rate = 3): Flow[] => [
  { from: "app", to: "cache", kind: "request", rate, label: "GET product:42" },
  { from: "cache", to: "app", kind: "response", rate },
];

export const cacheAside: Lesson = {
  id: "cache-aside",
  module: "caching",
  title: "Cache-Aside",
  hook: "Why ask the database the same question a million times?",
  difficulty: "Beginner",
  status: "full",
  minutes: 9,
  concepts: ["lazy loading", "cache hit / miss", "TTL", "invalidation", "delete vs update", "stale reads", "graceful degradation", "read-through", "write-through"],
  thumbStep: 4,
  metrics: [
    { key: "rps", label: "Requests/s", format: "rps", goodWhen: "none" },
    { key: "hit", label: "Cache hit ratio", format: "pct", goodWhen: "high", good: 90, bad: 50 },
    { key: "p95", label: "P95 latency", format: "ms", goodWhen: "low", good: 60, bad: 250 },
    { key: "dbcpu", label: "DB CPU", format: "pct", goodWhen: "low", good: 50, bad: 85 },
    { key: "stale", label: "Stale reads", format: "pct", goodWhen: "low", good: 0.1, bad: 1 },
  ],
  steps: [
    {
      label: "Database only",
      caption: "Every product page runs the same query against PostgreSQL. The top 1% of products get 80% of views, yet the database does the full work every single time. It's at 88% CPU.",
      components: [users, app(), db({ load: 88, state: "hot", pill: "SELECT … WHERE id=42", pillTone: "warn" })],
      flows: [...front(3), ...dbRead(3)],
      metrics: { rps: 3_000, hit: 0, p95: 320, dbcpu: 88, stale: 0 },
    },
    {
      label: "Add a cache",
      caption: "Put an in-memory key-value store beside the app. A Redis GET takes ~0.5 ms versus ~20 ms for the query. In cache-aside, the application — not the cache — decides what goes in.",
      components: [users, app(), cache({ pill: "empty", state: "active" }), db({ load: 88, state: "hot" })],
      flows: [...front(3), ...dbRead(3)],
      metrics: { rps: 3_000, hit: 0, p95: 320, dbcpu: 88, stale: 0 },
      infoCard: {
        title: "Latency budget",
        position: "tr",
        columns: ["Read from", "Typical"],
        rows: [["Redis (same AZ)", "0.3–1 ms"], ["Postgres, indexed", "5–20 ms"], ["Postgres, joins", "50–300 ms"]],
      },
    },
    {
      label: "1 · Miss",
      caption: "Step one of every read: ask the cache first. product:42 isn't there yet — a miss. Redis returns nil quickly, and the app falls through to the database as before.",
      components: [users, app({ pill: "check cache first", pillTone: "info" }), cache({ pill: "MISS", pillTone: "warn" }), db({ load: 85 })],
      flows: [
        ...front(2),
        { from: "app", to: "cache", kind: "request", rate: 1, label: "GET product:42" },
        { from: "cache", to: "app", kind: "error", rate: 1 },
        ...dbRead(2),
      ],
      metrics: { rps: 3_000, hit: 0, p95: 330, dbcpu: 85, stale: 0 },
    },
    {
      label: "2 · Populate",
      caption: "After reading from the database, the app writes the result into the cache with an expiry: SET product:42 … EX 300. The next reader won't need the database.",
      components: [users, app(), cache({ pill: "SET … EX 300", pillTone: "info", state: "active" }), db({ load: 70 })],
      flows: [...front(2), ...dbRead(2), { from: "app", to: "cache", kind: "background", rate: 2, label: "SET" }],
      metrics: { rps: 3_000, hit: 35, p95: 210, dbcpu: 70, stale: 0 },
    },
    {
      label: "3 · Hit",
      caption: "Popular products are now served straight from memory. 94% of reads never touch PostgreSQL; its CPU falls to 18% and P95 latency drops from 320 ms to 28 ms.",
      components: [users, app({ load: 24 }), cache({ pill: "HIT 94%", pillTone: "good", state: "active" }), db({ load: 18, state: "dim" })],
      flows: [...front(4), ...cacheHit(4), { from: "app", to: "db", kind: "request", rate: 1 }],
      metrics: { rps: 3_000, hit: 94, p95: 28, dbcpu: 18, stale: 0 },
    },
    {
      label: "TTL",
      caption: "Every key carries a time-to-live. When it expires, the next read misses and reloads fresh data. TTL is your knob between freshness and load.",
      components: [users, app({ load: 24 }), cache({ pill: "product:42 · TTL 300s", pillTone: "info" }), db({ load: 22 })],
      flows: [...front(4), ...cacheHit(4), ...dbRead(1)],
      metrics: { rps: 3_000, hit: 93, p95: 30, dbcpu: 22, stale: 0.2 },
      infoCard: {
        title: "Choosing a TTL",
        position: "tr",
        columns: ["TTL", "Freshness", "DB load"],
        rows: [["10 s", "very fresh", "high"], ["5 min", "good", "low"], ["1 day", "stale risk", "minimal"]],
        highlight: 1,
      },
    },
    {
      label: "Writes invalidate",
      caption: "When the price changes, the app updates the database and then deletes the key — DEL, not SET. The next read misses and repopulates from the source of truth.",
      components: [
        { ...users, pill: "PUT /product/42" }, app({ pill: "UPDATE then DEL", pillTone: "info" }),
        cache({ pill: "DEL product:42", pillTone: "warn" }), db({ load: 30, pill: "UPDATE price", pillTone: "info" }),
      ],
      flows: [
        ...front(2),
        { from: "app", to: "db", kind: "request", rate: 2, label: "1. UPDATE" },
        { from: "db", to: "app", kind: "response", rate: 1 },
        { from: "app", to: "cache", kind: "background", rate: 2, label: "2. DEL" },
      ],
      metrics: { rps: 3_100, hit: 92, p95: 32, dbcpu: 30, stale: 0.1 },
    },
    {
      label: "The race",
      caption: "Cache-aside isn't strictly consistent. A slow reader can fetch the old row, a writer updates and deletes, then the slow reader SETs the old value back — stale until the TTL expires.",
      components: [users, app({ pill: "2 concurrent requests", pillTone: "warn" }), cache({ pill: "old price ⚠", pillTone: "bad" }), db({ load: 24, pill: "new price", pillTone: "good" })],
      flows: [...front(3), ...cacheHit(2), ...dbRead(1), { from: "app", to: "cache", kind: "background", rate: 1, label: "late SET" }],
      metrics: { rps: 3_000, hit: 93, p95: 30, dbcpu: 24, stale: 1.2 },
      infoCard: {
        title: "Mitigations",
        position: "tr",
        bullets: ["Keep TTLs short enough to bound staleness", "Delay a second DEL after writes", "Store a version & reject older SETs", "Don't cache what must be exact (balances)"],
      },
    },
    {
      label: "Cache down",
      caption: "Redis restarts. Because the app treats the cache as optional, reads fall back to the database — slower, but still correct. Make sure the DB can survive the miss storm.",
      components: [users, app({ load: 45, pill: "fallback to DB", pillTone: "warn" }), cache({ state: "failed", pill: "connection refused", pillTone: "bad" }), db({ load: 92, state: "hot" })],
      flows: [...front(3), { from: "app", to: "cache", kind: "error", rate: 1 }, ...dbRead(4)],
      metrics: { rps: 3_000, hit: 0, p95: 360, dbcpu: 92, stale: 0 },
    },
    {
      label: "Patterns compared",
      caption: "Cache-aside is the default for read-heavy data with tolerable staleness. Read-through moves the loading logic into the cache layer; write-through and write-back change how writes flow.",
      components: [users, app({ load: 24 }), cache({ pill: "HIT 94%", pillTone: "good", state: "active" }), db({ load: 18 })],
      flows: [...front(4), ...cacheHit(4), ...dbRead(1)],
      metrics: { rps: 3_000, hit: 94, p95: 28, dbcpu: 18, stale: 0.1 },
      infoCard: {
        title: "Caching patterns",
        position: "tr",
        columns: ["Pattern", "Who loads", "Writes go to"],
        rows: [
          ["Cache-aside", "app", "DB, then DEL key"],
          ["Read-through", "cache", "DB"],
          ["Write-through", "cache", "cache + DB together"],
          ["Write-back", "cache", "cache, DB later"],
        ],
        highlight: 0,
      },
    },
  ],
};
