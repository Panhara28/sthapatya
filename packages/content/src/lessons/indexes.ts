import type { Flow, Lesson, SceneComponent, TableRow } from "../types";

const EMAILS = ["bo@mail.com", "zed@mail.com", "kim@mail.com", "lee@mail.com", "mo@mail.com", "ana@mail.com", "raj@mail.com"];
const rows = (mode: "idle" | "scan" | "seek", total: string): TableRow[] => [
  ...EMAILS.map((e, i): TableRow => {
    const text = `#${(i + 1) * 7919 % 9973}  ${e}`;
    if (mode === "idle") return { text };
    if (e === "ana@mail.com") return { text, state: "hit" };
    return mode === "scan" ? { text, state: "scan" } : { text, state: "miss" };
  }),
  { text: `… ${total} more rows`, state: mode === "scan" ? "scan" : undefined },
];

const client: SceneComponent = { id: "client", type: "client", pos: [-6, 0], label: "Client" };
const app: SceneComponent = { id: "app", type: "server", pos: [-3, 0], label: "App Server" };
const db = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "db", type: "database", pos: [0, 0], label: "PostgreSQL", load: 12, ...over });
const table = (mode: "idle" | "scan" | "seek", total: string): SceneComponent => ({
  id: "table", type: "table", pos: [2, -4], title: "users", rows: rows(mode, total),
});
const index = (highlight: string[] = [], over: Partial<SceneComponent> = {}): SceneComponent => ({
  id: "idx", type: "index", pos: [5, 1], title: "idx_users_email", highlight, ...over,
});

const read = (rate = 1): Flow[] => [
  { from: "client", to: "app", kind: "request", rate },
  { from: "app", to: "db", kind: "request", rate },
  { from: "db", to: "app", kind: "response", rate },
  { from: "app", to: "client", kind: "response", rate },
];

export const indexes: Lesson = {
  id: "indexes",
  module: "data",
  title: "Database Indexes",
  hook: "Why does the same query take 4 seconds on Monday and 2 milliseconds on Tuesday?",
  difficulty: "Intermediate",
  status: "full",
  minutes: 9,
  concepts: ["full table scan", "B-tree", "index seek", "write amplification", "composite index", "leftmost prefix", "covering index", "query planner"],
  thumbStep: 4,
  metrics: [
    { key: "rows", label: "Rows in table", format: "compact", goodWhen: "none" },
    { key: "scanned", label: "Rows scanned", format: "compact", goodWhen: "low", good: 100, bad: 100_000 },
    { key: "query", label: "Query latency", format: "ms", goodWhen: "low", good: 20, bad: 500 },
    { key: "io", label: "Disk pages read", format: "compact", goodWhen: "low", good: 50, bad: 10_000 },
    { key: "write", label: "Write latency", format: "ms", goodWhen: "low", good: 2, bad: 5 },
  ],
  steps: [
    {
      label: "The query",
      caption: "A login page runs: SELECT * FROM users WHERE email = 'ana@mail.com'. With 10k users the database answers instantly. Nobody thinks about it.",
      components: [client, app, db(), table("idle", "10k")],
      flows: read(1),
      metrics: { rows: 10_000, scanned: 10_000, query: 8, io: 120, write: 1 },
    },
    {
      label: "Full table scan",
      caption: "Without an index the database has no idea where 'ana' lives, so it reads every row, one page at a time, and checks each email. That's a sequential scan.",
      components: [client, app, db({ load: 91, state: "hot", pill: "Seq Scan", pillTone: "warn" }), table("scan", "10M")],
      flows: read(2),
      metrics: { rows: 10_000_000, scanned: 10_000_000, query: 4_200, io: 125_000, write: 1 },
    },
    {
      label: "Timeouts",
      caption: "At 100M rows each login reads gigabytes from disk. Queries pile up, the connection pool drains and the app starts returning 504s.",
      components: [client, { ...app, pill: "504 Gateway Timeout", pillTone: "bad" }, db({ load: 100, state: "hot", pill: "Seq Scan", pillTone: "bad" }), table("scan", "100M")],
      flows: [
        { from: "client", to: "app", kind: "request", rate: 3 },
        { from: "app", to: "db", kind: "request", rate: 3 },
        { from: "app", to: "client", kind: "error", rate: 2 },
      ],
      metrics: { rows: 100_000_000, scanned: 100_000_000, query: 41_000, io: 1_250_000, write: 1 },
    },
    {
      label: "CREATE INDEX",
      caption: "CREATE INDEX CONCURRENTLY idx_users_email ON users(email). The database builds a sorted B-tree of every email with a pointer back to its row.",
      components: [client, app, db({ load: 70, pill: "building index…", pillTone: "info" }), table("idle", "100M"), index()],
      flows: [{ from: "db", to: "idx", kind: "background", rate: 3, label: "build" }],
      metrics: { rows: 100_000_000, scanned: 0, query: 41_000, io: 0, write: 1 },
    },
    {
      label: "B-tree seek",
      caption: "Now the planner walks root → branch → leaf: three or four page reads to find 'ana', then one jump to her row. 100M rows, 2 milliseconds.",
      components: [client, app, db({ load: 9, state: "active", pill: "Index Scan", pillTone: "good" }), table("seek", "100M"), index(["root", "b0", "l0"], { state: "active" })],
      flows: [...read(2), { from: "db", to: "idx", kind: "request", rate: 1 }],
      metrics: { rows: 100_000_000, scanned: 1, query: 2, io: 4, write: 1 },
    },
    {
      label: "Why log n wins",
      caption: "Each B-tree page holds hundreds of keys, so the tree is incredibly shallow. Growing the table 1000× adds roughly one extra page read.",
      components: [client, app, db({ load: 9, pill: "Index Scan", pillTone: "good" }), table("seek", "100M"), index(["root", "b0", "l0"])],
      flows: read(1),
      metrics: { rows: 100_000_000, scanned: 1, query: 2, io: 4, write: 1 },
      infoCard: {
        title: "Rows vs tree depth (fan-out ≈ 500)",
        position: "bl",
        columns: ["Rows", "Scan reads", "B-tree reads"],
        rows: [["1K", "1K", "2"], ["1M", "1M", "3"], ["100M", "100M", "4"], ["10B", "10B", "5"]],
        highlight: 2,
      },
    },
    {
      label: "Writes pay",
      caption: "Every INSERT and UPDATE must now update the table and every index on it. Five indexes means six writes. Indexes trade write speed for read speed.",
      components: [client, app, db({ load: 35, pill: "INSERT", pillTone: "info" }), table("idle", "100M"), index([], { state: "active", pill: "+ 4 more indexes", pillTone: "warn" })],
      flows: [
        { from: "client", to: "app", kind: "request", rate: 2 },
        { from: "app", to: "db", kind: "request", rate: 2 },
        { from: "db", to: "idx", kind: "background", rate: 4, label: "update" },
        { from: "db", to: "app", kind: "response", rate: 1 },
      ],
      metrics: { rows: 100_000_000, scanned: 1, query: 2, io: 4, write: 3.4 },
      infoCard: {
        title: "Index costs",
        position: "bl",
        bullets: ["Extra disk & memory per index", "Slower INSERT / UPDATE / DELETE", "Unused indexes are pure overhead", "Build on big tables takes minutes"],
      },
    },
    {
      label: "Composite order",
      caption: "A composite index on (country, created_at) is sorted by country first. It helps queries that filter on its leftmost columns — and nothing else.",
      components: [client, app, db({ load: 10 }), table("idle", "100M"), index(["root", "b0", "l1"], { title: "idx (country, created_at)" })],
      flows: read(1),
      metrics: { rows: 100_000_000, scanned: 40, query: 3, io: 6, write: 2.1 },
      infoCard: {
        title: "Leftmost-prefix rule",
        position: "bl",
        columns: ["WHERE …", "Uses index?"],
        rows: [
          ["country = 'KH'", "✓ yes"],
          ["country = 'KH' AND created_at > …", "✓ yes"],
          ["created_at > …", "✕ no"],
          ["ORDER BY country, created_at", "✓ sorted"],
        ],
      },
    },
    {
      label: "Pick the right one",
      caption: "Index the columns you filter, join and sort on — and verify with EXPLAIN ANALYZE. Different shapes of data want different index types.",
      components: [client, app, db({ load: 8, state: "active", pill: "EXPLAIN ANALYZE", pillTone: "good" }), table("seek", "100M"), index(["root", "b0", "l0"])],
      flows: read(2),
      metrics: { rows: 100_000_000, scanned: 1, query: 2, io: 4, write: 2.1 },
      infoCard: {
        title: "Index types",
        position: "bl",
        columns: ["Type", "Great for"],
        rows: [["B-tree", "=, <, >, ranges, ORDER BY"], ["Hash", "equality only"], ["GIN", "full-text, JSONB, arrays"], ["BRIN", "huge append-only time series"]],
      },
    },
  ],
};
