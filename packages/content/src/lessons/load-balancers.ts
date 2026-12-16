import { STANDARD_METRICS } from "../modules";
import type { Flow, Lesson, SceneComponent } from "../types";

const users = (pill = "50k users"): SceneComponent => ({ id: "users", type: "users", pos: [-6, 0], label: "Users", count: 5, pill });
const lb = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "lb", type: "loadbalancer", pos: [-2.5, 0], label: "Load Balancer", ...over });
const app = (n: 1 | 2 | 3, over: Partial<SceneComponent> = {}): SceneComponent => ({
  id: `app-${n}`, type: "server", pos: [1.5, (n - 2) * 2.8], label: `APP-${n}`, load: 35, ...over,
});
const db: SceneComponent = { id: "db", type: "database", pos: [5, 0], label: "Database" };

const rr = (a: string, b: string, rate = 2): Flow[] => [
  { from: a, to: b, kind: "request", rate },
  { from: b, to: a, kind: "response", rate: Math.max(1, rate - 1) },
];
const toDb = (ids: string[]): Flow[] => ids.map((id) => ({ from: id, to: "db", kind: "request", rate: 1 }));
const ALL = ["app-1", "app-2", "app-3"];
const balanced = (ids = ALL, rate = 2): Flow[] => [...rr("users", "lb", 3), ...ids.flatMap((id) => rr("lb", id, rate)), ...toDb(ids)];

export const loadBalancers: Lesson = {
  id: "load-balancers",
  module: "scaling",
  title: "Load Balancers",
  hook: "How does one IP address serve a million users?",
  difficulty: "Beginner",
  status: "full",
  minutes: 9,
  concepts: ["round robin", "least connections", "health checks", "L4 vs L7", "sticky sessions", "active-passive", "floating IP", "power of two choices"],
  thumbStep: 4,
  metrics: STANDARD_METRICS,
  steps: [
    {
      label: "One address",
      caption: "You bought three servers, but DNS points every client at APP-1. It melts at 96% CPU while the other two sit idle. More servers alone don't help — something has to spread the traffic.",
      components: [users(), app(1, { load: 96, state: "hot", pill: "203.0.113.10", pillTone: "bad" }), app(2, { load: 3, state: "dim" }), app(3, { load: 3, state: "dim" }), db],
      flows: [...rr("users", "app-1", 5), { from: "app-1", to: "users", kind: "error", rate: 2 }, ...toDb(["app-1"])],
      metrics: { users: 50_000, rps: 4_000, p95: 1_900, errors: 4.5, cost: 1_200 },
    },
    {
      label: "Add a balancer",
      caption: "A load balancer takes the public IP. Clients only ever talk to it; it forwards each request to a server in its pool and relays the response back.",
      components: [users(), lb({ pill: "203.0.113.10", pillTone: "info", state: "active" }), app(1), app(2), app(3), db],
      flows: balanced(),
      metrics: { users: 50_000, rps: 4_000, p95: 160, errors: 0.1, cost: 1_350 },
    },
    {
      label: "Round robin",
      caption: "The simplest algorithm: request 1 → APP-1, request 2 → APP-2, request 3 → APP-3, repeat. Stateless, cheap, and perfectly fair — when every request costs the same.",
      components: [users(), lb({ pill: "round-robin", pillTone: "info" }), app(1, { load: 34, pill: "1, 4, 7…" }), app(2, { load: 35, pill: "2, 5, 8…" }), app(3, { load: 33, pill: "3, 6, 9…" }), db],
      flows: balanced(),
      metrics: { users: 50_000, rps: 4_000, p95: 150, errors: 0.1, cost: 1_350 },
    },
    {
      label: "Uneven work",
      caption: "Real requests aren't equal. APP-2 happened to get three 8-second report exports; round robin keeps feeding it anyway. Its queue grows while its neighbours coast.",
      components: [users(), lb({ pill: "round-robin", pillTone: "warn" }), app(1, { load: 28 }), app(2, { load: 94, state: "hot", pill: "42 open conns", pillTone: "bad" }), app(3, { load: 30 }), db],
      flows: [...balanced(), { from: "app-2", to: "lb", kind: "error", rate: 1 }],
      metrics: { users: 50_000, rps: 4_000, p95: 1_100, errors: 1.4, cost: 1_350 },
    },
    {
      label: "Least connections",
      caption: "Least-connections sends each new request to the server with the fewest in-flight requests. Slow servers naturally receive less work, and load evens out.",
      components: [users(), lb({ pill: "least-conn", pillTone: "good", state: "active" }), app(1, { load: 52, pill: "12 conns" }), app(2, { load: 58, pill: "14 conns" }), app(3, { load: 51, pill: "12 conns" }), db],
      flows: [...rr("users", "lb", 3), ...rr("lb", "app-1", 3), ...rr("lb", "app-2", 1), ...rr("lb", "app-3", 3), ...toDb(ALL)],
      metrics: { users: 50_000, rps: 4_000, p95: 170, errors: 0.1, cost: 1_350 },
    },
    {
      label: "Health checks",
      caption: "Every few seconds the balancer probes GET /health on each server. APP-3 stops answering, so after 3 failed checks it's pulled from the pool. No user request is sent to a dead box.",
      components: [
        users(), lb({ pill: "healthy 2/3", pillTone: "warn" }),
        app(1, { load: 71 }), app(2, { load: 73 }), app(3, { load: 0, state: "failed", pill: "503 /health", pillTone: "bad" }), db,
      ],
      flows: [
        ...balanced(["app-1", "app-2"], 3),
        { from: "lb", to: "app-3", kind: "background", rate: 1 },
        { from: "app-3", to: "lb", kind: "error", rate: 1 },
      ],
      metrics: { users: 50_000, rps: 4_000, p95: 210, errors: 0.2, cost: 1_350 },
    },
    {
      label: "L4 vs L7",
      caption: "A layer-4 balancer forwards TCP connections without reading them — fast and protocol-agnostic. A layer-7 balancer terminates HTTP, so it can route by path, header or cookie.",
      components: [
        users(), lb({ pill: "L7 · /api/* → pool A", pillTone: "info", state: "active" }),
        app(1, { load: 40, pill: "pool A" }), app(2, { load: 42, pill: "pool A" }), app(3, { load: 25, pill: "pool B · /static", pillTone: "info" }), db,
      ],
      flows: balanced(),
      metrics: { users: 50_000, rps: 4_000, p95: 150, errors: 0.1, cost: 1_400 },
      infoCard: {
        title: "Layer 4 vs Layer 7",
        position: "tr",
        columns: ["", "L4", "L7"],
        rows: [
          ["Sees", "IP + port", "HTTP request"],
          ["Routes by", "connection", "path, host, header"],
          ["TLS", "passthrough", "terminates"],
          ["Overhead", "very low", "higher"],
          ["Examples", "NLB, LVS", "ALB, NGINX, Envoy"],
        ],
      },
    },
    {
      label: "Sticky sessions",
      caption: "If servers keep sessions in memory, users must always return to the same box — 'sticky' routing by cookie. It causes hot spots and logs users out when that box dies. Better: move sessions to Redis and go stateless.",
      components: [
        users(), lb({ pill: "sticky: SERVERID=app-1", pillTone: "warn" }),
        app(1, { load: 83, state: "hot", pill: "60% of users" , pillTone: "warn" }), app(2, { load: 30 }), app(3, { load: 22 }), db,
        { id: "redis", type: "cache", pos: [5, -3.6], label: "Redis", pill: "shared sessions", pillTone: "good", state: "ghost" },
      ],
      flows: [...rr("users", "lb", 3), ...rr("lb", "app-1", 4), ...rr("lb", "app-2", 1), ...rr("lb", "app-3", 1), ...toDb(ALL)],
      metrics: { users: 50_000, rps: 4_000, p95: 420, errors: 0.3, cost: 1_350 },
    },
    {
      label: "Redundant LB",
      caption: "Now the balancer is the single point of failure. Run a pair: the standby watches the primary's heartbeat and takes over its floating IP within seconds. Cloud load balancers do this for you.",
      components: [
        users(),
        lb({ pos: [-2.5, -1.4], label: "LB primary", pill: "floating IP", pillTone: "good", state: "active" }),
        { id: "lb2", type: "loadbalancer", pos: [-2.5, 1.6], label: "LB standby", pill: "standby", state: "dim" },
        app(1), app(2), app(3), db,
      ],
      flows: [...balanced(), { from: "lb", to: "lb2", kind: "background", rate: 1, label: "heartbeat" }],
      metrics: { users: 50_000, rps: 4_000, p95: 150, errors: 0.05, cost: 1_500 },
    },
    {
      label: "Pick an algorithm",
      caption: "Round robin is fine for uniform, short requests. Least-connections or 'power of two choices' handle mixed workloads. Hashing keeps a client on one server when you need cache locality.",
      components: [users("1M users"), lb({ pill: "P2C · least-request", pillTone: "good" }), app(1, { load: 48 }), app(2, { load: 50 }), app(3, { load: 47 }), db],
      flows: balanced(["app-1", "app-2", "app-3"], 3),
      metrics: { users: 1_000_000, rps: 40_000, p95: 140, errors: 0.05, cost: 4_200 },
      infoCard: {
        title: "Balancing algorithms",
        position: "tr",
        columns: ["Algorithm", "Best for"],
        rows: [
          ["Round robin", "uniform, short requests"],
          ["Weighted RR", "mixed server sizes"],
          ["Least connections", "variable request cost"],
          ["Power of two choices", "huge fleets, low overhead"],
          ["IP / consistent hash", "cache locality, affinity"],
        ],
        highlight: 3,
      },
    },
  ],
};
