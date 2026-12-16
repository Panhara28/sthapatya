import { STANDARD_METRICS } from "../modules";
import type { Flow, Lesson, SceneComponent } from "../types";

const users = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "users", type: "users", pos: [-6, 0], label: "Users", count: 4, pill: "20k users", ...over });
const lb = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "lb", type: "loadbalancer", pos: [-2.5, 0], label: "Load Balancer", pill: "round-robin", ...over });
const app = (n: 1 | 2 | 3, over: Partial<SceneComponent> = {}): SceneComponent => ({
  id: `app-${n}`, type: "server", pos: [1.5, (n - 2) * 2.8], label: `APP-${n}`, load: 40, ...over,
});
const redis = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "redis", type: "cache", pos: [5, -3.8], label: "Redis", pill: "session:* → user, cart", pillTone: "info", ...over });
const db: SceneComponent = { id: "db", type: "database", pos: [5.2, 0.4], label: "Database" };
const s3 = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "s3", type: "storage", pos: [4.6, 4], label: "Object storage", pill: "avatars/*", ...over });

const rr = (a: string, b: string, rate = 2): Flow[] => [
  { from: a, to: b, kind: "request", rate },
  { from: b, to: a, kind: "response", rate: Math.max(1, rate - 1) },
];
const toDb = (ids: string[]): Flow[] => ids.map((id) => ({ from: id, to: "db", kind: "request", rate: 1 }));
const bg = (ids: string[], to: string): Flow[] => ids.map((id) => ({ from: id, to, kind: "background", rate: 1 }));
const fleet = (ids: string[], rate = 2): Flow[] => [...rr("users", "lb", 3), ...ids.flatMap((id) => rr("lb", id, rate)), ...toDb(ids)];

export const statelessServices: Lesson = {
  id: "stateless-services",
  module: "scaling",
  title: "Stateless Services",
  hook: "Why can't you just add a second server?",
  difficulty: "Beginner",
  status: "full",
  minutes: 8,
  concepts: ["in-memory sessions", "sticky sessions", "external session store", "object storage", "JWT", "disposability", "twelve-factor", "shared-nothing"],
  thumbStep: 4,
  metrics: STANDARD_METRICS,
  steps: [
    {
      label: "Stateful server",
      caption: "One server keeps everything to itself: logged-in sessions in RAM, uploaded avatars on its local disk. With one box, that's invisible — and it works fine.",
      components: [users(), app(2, { pill: "sessions in RAM · /uploads on disk", pillTone: "warn", load: 55 }), db],
      flows: [...rr("users", "app-2", 3), ...toDb(["app-2"])],
      metrics: { users: 20_000, rps: 1_500, p95: 140, errors: 0.1, cost: 300 },
    },
    {
      label: "Add a server",
      caption: "Traffic grows, so you add APP-1 behind a load balancer. Ana logs in on APP-2; her next click lands on APP-1, which has never heard of her. 401 — logged out. Half of all requests now 'forget' the user.",
      components: [users({ pill: "“I just logged in!”", pillTone: "bad" }), lb(), app(1, { pill: "who are you? 401", pillTone: "bad" }), app(2, { pill: "session: ana", pillTone: "info" }), db],
      flows: [...fleet(["app-1", "app-2"]), { from: "app-1", to: "lb", kind: "error", rate: 2 }],
      metrics: { users: 20_000, rps: 1_500, p95: 120, errors: 18, cost: 600 },
    },
    {
      label: "Sticky band-aid",
      caption: "Quick fix: make the balancer sticky, pinning each user to the server that holds their session. Logins work again — but load is now lopsided, because 'whoever logged in first' isn't a balancing algorithm.",
      components: [users(), lb({ pill: "sticky: SERVERID cookie", pillTone: "warn" }), app(1, { load: 28 }), app(2, { load: 84, state: "hot", pill: "70% of users", pillTone: "warn" }), db],
      flows: [...rr("users", "lb", 3), ...rr("lb", "app-1", 1), ...rr("lb", "app-2", 4), ...toDb(["app-1", "app-2"])],
      metrics: { users: 20_000, rps: 1_500, p95: 380, errors: 0.3, cost: 600 },
    },
    {
      label: "Server dies",
      caption: "APP-2 crashes during a deploy. Every session and every avatar it was holding vanishes with it. 14,000 users are logged out mid-checkout and their carts are gone.",
      components: [users({ pill: "carts lost 😡", pillTone: "bad" }), lb({ pill: "sticky: SERVERID cookie", pillTone: "warn" }), app(1, { load: 90, state: "hot" }), app(2, { state: "failed", load: 0, pill: "sessions lost", pillTone: "bad" }), db],
      flows: [...rr("users", "lb", 3), ...rr("lb", "app-1", 3), { from: "lb", to: "app-2", kind: "error", rate: 2 }, ...toDb(["app-1"])],
      metrics: { users: 20_000, rps: 1_500, p95: 900, errors: 31, cost: 600 },
    },
    {
      label: "External sessions",
      caption: "Move sessions out of process memory into a shared store. Every server reads and writes session:abc in Redis, so any server can handle any request. Stickiness is no longer needed.",
      components: [users(), lb(), app(1, { load: 41 }), app(2, { load: 42 }), redis({ state: "active" }), db],
      flows: [...fleet(["app-1", "app-2"]), ...bg(["app-1", "app-2"], "redis")],
      metrics: { users: 20_000, rps: 1_500, p95: 125, errors: 0.1, cost: 680 },
    },
    {
      label: "Files too",
      caption: "Local disk is state as well. Uploads go to object storage (S3, GCS, R2) and are served by URL. The same applies to in-memory caches, scheduled jobs and anything else a server 'remembers'.",
      components: [users(), lb(), app(1, { load: 41 }), app(2, { load: 42 }), redis(), db, s3({ state: "active" })],
      flows: [...fleet(["app-1", "app-2"]), ...bg(["app-1", "app-2"], "redis"), ...bg(["app-1", "app-2"], "s3")],
      metrics: { users: 20_000, rps: 1_500, p95: 125, errors: 0.1, cost: 720 },
    },
    {
      label: "Or: tokens",
      caption: "Another option: put identity in a signed token (JWT) the client sends on every request. Servers verify the signature locally — no session lookup at all. The trade-off: revoking a token before it expires is hard.",
      components: [users({ pill: "Authorization: Bearer eyJ…", pillTone: "info" }), lb(), app(1, { load: 38, pill: "verify sig ✓", pillTone: "good" }), app(2, { load: 39, pill: "verify sig ✓", pillTone: "good" }), redis({ state: "dim", pill: "optional" , pillTone: "neutral" }), db, s3()],
      flows: [...fleet(["app-1", "app-2"]), ...bg(["app-1", "app-2"], "s3")],
      metrics: { users: 20_000, rps: 1_500, p95: 115, errors: 0.1, cost: 700 },
      infoCard: {
        title: "Server sessions vs tokens",
        position: "bl",
        columns: ["", "Session store", "JWT"],
        rows: [
          ["Lookup per request", "yes (fast)", "no"],
          ["Logout / revoke", "instant", "wait for expiry"],
          ["Size on the wire", "tiny id", "~1 KB"],
          ["Extra infra", "Redis", "key management"],
        ],
      },
    },
    {
      label: "Kill one, who cares",
      caption: "Now the servers are disposable. APP-2 dies; the balancer routes around it and users just keep clicking. Nothing was lost, because nothing lived there.",
      components: [users({ pill: "no one noticed", pillTone: "good" }), lb({ pill: "health checks ✓" }), app(1, { load: 74 }), app(2, { state: "failed", load: 0 }), redis(), db, s3()],
      flows: [...rr("users", "lb", 3), ...rr("lb", "app-1", 3), { from: "lb", to: "app-2", kind: "error", rate: 1 }, ...toDb(["app-1"]), ...bg(["app-1"], "redis"), ...bg(["app-1"], "s3")],
      metrics: { users: 20_000, rps: 1_500, p95: 160, errors: 0.2, cost: 700 },
    },
    {
      label: "Scale freely",
      caption: "Adding capacity is now trivial: start another identical copy and register it with the balancer. It's useful from its very first request — this is what makes autoscaling possible.",
      components: [users({ pill: "60k users" }), lb(), app(1, { load: 45 }), app(2, { load: 47 }), app(3, { load: 44, state: "active", pill: "new · ready in 20s", pillTone: "good" }), redis(), db, s3()],
      flows: [...fleet(["app-1", "app-2", "app-3"]), ...bg(["app-1", "app-2", "app-3"], "redis")],
      metrics: { users: 60_000, rps: 4_500, p95: 120, errors: 0.05, cost: 1_050 },
    },
    {
      label: "Where state hides",
      caption: "Stateless doesn't mean the system has no state — it means the state lives in purpose-built stores, and your app servers are interchangeable cattle, not pets.",
      components: [users({ pill: "60k users" }), lb(), app(1, { load: 45 }), app(2, { load: 47 }), app(3, { load: 44 }), redis(), db, s3()],
      flows: [...fleet(["app-1", "app-2", "app-3"]), ...bg(["app-1", "app-2", "app-3"], "redis")],
      metrics: { users: 60_000, rps: 4_500, p95: 120, errors: 0.05, cost: 1_050 },
      infoCard: {
        title: "State checklist",
        position: "bl",
        columns: ["Hidden state", "Move it to"],
        rows: [
          ["Sessions", "Redis / JWT"],
          ["Uploaded files", "object storage"],
          ["In-memory cache", "shared cache"],
          ["Cron jobs", "scheduler / leader"],
          ["Logs on disk", "stdout → log pipeline"],
          ["Config files", "env vars / secrets"],
        ],
      },
    },
  ],
};
