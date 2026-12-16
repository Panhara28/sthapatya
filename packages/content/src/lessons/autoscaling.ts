import type { Flow, Lesson, SceneComponent } from "../types";

const GY = [-4.4, -2.2, 0, 2.2, 4.4];
const users = (pill: string, count = 4): SceneComponent => ({ id: "users", type: "users", pos: [-6.5, 0], label: "Users", count, pill });
const lb = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "lb", type: "loadbalancer", pos: [-2.5, 0], label: "Load Balancer", ...over });
const node = (n: number, over: Partial<SceneComponent> = {}): SceneComponent => ({
  id: `app-${n}`, type: "server", pos: [2, GY[n - 1]], label: `APP-${n}`, load: 50, ...over,
});
const asg = (over: Partial<SceneComponent> = {}): SceneComponent => ({
  id: "asg", type: "service", pos: [-3, -4.4], label: "Autoscaler", color: "#ffd08a", pill: "target CPU 60%", pillTone: "info", ...over,
});

const rr = (a: string, b: string, rate = 2): Flow[] => [
  { from: a, to: b, kind: "request", rate },
  { from: b, to: a, kind: "response", rate: Math.max(1, rate - 1) },
];
const ids = (...n: number[]) => n.map((i) => `app-${i}`);
const fleet = (list: string[], rate = 2, inbound = 3): Flow[] => [...rr("users", "lb", inbound), ...list.flatMap((id) => rr("lb", id, rate))];
const metricsTo = (list: string[]): Flow[] => list.map((id) => ({ from: id, to: "asg", kind: "background", rate: 1 }));

export const autoscaling: Lesson = {
  id: "autoscaling",
  module: "scaling",
  title: "Autoscaling",
  hook: "Can your infrastructure grow at 9 a.m. and shrink at midnight?",
  difficulty: "Intermediate",
  status: "full",
  minutes: 10,
  concepts: ["target tracking", "step scaling", "scheduled scaling", "warm-up / boot time", "cooldown", "connection draining", "queue-depth scaling", "min / max capacity"],
  thumbStep: 5,
  metrics: [
    { key: "rps", label: "Requests/s", format: "rps", goodWhen: "none" },
    { key: "instances", label: "Instances", format: "int", goodWhen: "none" },
    { key: "cpu", label: "Avg CPU", format: "pct", goodWhen: "low", good: 70, bad: 85 },
    { key: "p95", label: "P95 latency", format: "ms", goodWhen: "low", good: 250, bad: 800 },
    { key: "cost", label: "Cost/month", format: "usd", goodWhen: "low", good: 1_500, bad: 3_500 },
  ],
  steps: [
    {
      label: "Sized for peak",
      caption: "Traffic follows the clock: busy at 9 a.m., quiet at 3 a.m. Sizing a fixed fleet for the peak means that at night five servers idle at 8% CPU — and you pay for all of them, 24/7.",
      components: [users("3 a.m. · 2k users", 1), lb(), ...[1, 2, 3, 4, 5].map((n) => node(n, { load: 8, state: "dim" }))],
      flows: fleet(ids(1, 2, 3, 4, 5), 1, 1),
      metrics: { rps: 400, instances: 5, cpu: 8, p95: 90, cost: 3_600 },
    },
    {
      label: "Sized for average",
      caption: "So you cut to two servers. Nights are cheap and comfortable at 30% CPU… until the morning.",
      components: [users("3 a.m. · 2k users", 1), lb(), node(2, { load: 30 }), node(3, { load: 29 })],
      flows: fleet(ids(2, 3), 1, 1),
      metrics: { rps: 400, instances: 2, cpu: 30, p95: 95, cost: 1_440 },
    },
    {
      label: "Morning spike",
      caption: "9 a.m.: 80k users arrive. Two servers pin at 95% CPU, queues build and requests start timing out. A human would need to notice, decide and click — at 9:05 on a Monday.",
      components: [users("9 a.m. · 80k users", 6), lb({ pill: "queueing", pillTone: "warn" }), node(2, { load: 95, state: "hot" }), node(3, { load: 96, state: "hot" })],
      flows: [...fleet(ids(2, 3), 4, 5), { from: "lb", to: "users", kind: "error", rate: 2 }],
      metrics: { rps: 9_000, instances: 2, cpu: 95, p95: 2_400, cost: 1_440 },
    },
    {
      label: "Watch a metric",
      caption: "An autoscaler continuously collects a metric from the fleet — here average CPU — and compares it to a target. 95% against a 60% target means it needs about 95/60 × 2 ≈ 4 instances.",
      components: [users("9 a.m. · 80k users", 6), lb(), node(2, { load: 95, state: "hot" }), node(3, { load: 96, state: "hot" }), asg({ state: "active", pill: "avg 95% > 60% → want 4", pillTone: "warn" })],
      flows: [...fleet(ids(2, 3), 4, 5), ...metricsTo(ids(2, 3))],
      metrics: { rps: 9_000, instances: 2, cpu: 95, p95: 2_400, cost: 1_440 },
    },
    {
      label: "Scale out",
      caption: "It launches two more instances from the same image. They aren't instantly useful: boot, pull the container and warm up takes one to three minutes. During that gap the old servers still suffer.",
      components: [
        users("9 a.m. · 80k users", 6), lb(),
        node(1, { state: "ghost", load: 0, pill: "booting… 70s", pillTone: "info" }), node(2, { load: 93, state: "hot" }), node(3, { load: 94, state: "hot" }),
        node(4, { state: "ghost", load: 0, pill: "booting… 70s", pillTone: "info" }),
        asg({ pill: "launching +2", pillTone: "info" }),
      ],
      flows: [...fleet(ids(2, 3), 4, 5), { from: "asg", to: "app-1", kind: "background", rate: 2, label: "launch" }, { from: "asg", to: "app-4", kind: "background", rate: 2 }],
      metrics: { rps: 9_000, instances: 4, cpu: 94, p95: 1_900, cost: 2_880 },
    },
    {
      label: "In rotation",
      caption: "Once their health checks pass, the balancer adds them to the pool. Load spreads across four nodes, CPU settles near the 60% target and latency recovers.",
      components: [
        users("9 a.m. · 80k users", 6), lb({ pill: "4 healthy", pillTone: "good" }),
        node(1, { load: 58, state: "active", pill: "new", pillTone: "good" }), node(2, { load: 61 }), node(3, { load: 60 }), node(4, { load: 57, state: "active", pill: "new", pillTone: "good" }),
        asg({ pill: "avg 59% ✓", pillTone: "good" }),
      ],
      flows: [...fleet(ids(1, 2, 3, 4), 2, 5), ...metricsTo(ids(1, 2, 3, 4))],
      metrics: { rps: 9_000, instances: 4, cpu: 59, p95: 180, cost: 2_880 },
    },
    {
      label: "Policies",
      caption: "Target tracking ('keep CPU at 60%') is the usual default. Step scaling reacts in bigger jumps to bigger breaches, scheduled scaling handles known events, and predictive scaling learns your daily curve.",
      components: [
        users("9 a.m. · 80k users", 6), lb(), node(1, { load: 58 }), node(2, { load: 61 }), node(3, { load: 60 }), node(4, { load: 57 }),
        asg({ pill: "target tracking", pillTone: "info" }),
      ],
      flows: [...fleet(ids(1, 2, 3, 4), 2, 5), ...metricsTo(ids(1, 2, 3, 4))],
      metrics: { rps: 9_000, instances: 4, cpu: 59, p95: 180, cost: 2_880 },
      infoCard: {
        title: "Scaling policies",
        position: "br",
        columns: ["Policy", "How it decides"],
        rows: [
          ["Target tracking", "hold a metric at X"],
          ["Step scaling", "+N when > threshold"],
          ["Scheduled", "cron: 8:45 → min 6"],
          ["Predictive", "forecast from history"],
        ],
        highlight: 0,
      },
    },
    {
      label: "Scale in gently",
      caption: "Evening: CPU falls to 25%, so the autoscaler removes nodes. It first stops sending APP-4 new requests and lets in-flight ones finish (connection draining), then waits out a cooldown before deciding again.",
      components: [
        users("8 p.m. · 15k users", 3), lb(), node(1, { load: 26 }), node(2, { load: 27 }), node(3, { load: 25 }),
        node(4, { load: 6, state: "dim", pill: "draining 30s", pillTone: "warn" }),
        asg({ pill: "avg 25% → remove 1 · cooldown 300s", pillTone: "info" }),
      ],
      flows: [...fleet(ids(1, 2, 3), 1, 2), { from: "app-4", to: "lb", kind: "response", rate: 1 }, ...metricsTo(ids(1, 2, 3))],
      metrics: { rps: 1_700, instances: 4, cpu: 25, p95: 95, cost: 2_160 },
    },
    {
      label: "Scale on queue depth",
      caption: "CPU is the wrong signal for background workers — what matters is the backlog. Scale workers on 'messages per worker': 6,000 jobs ÷ 500 per worker = 12 workers.",
      components: [
        users("uploads", 3), { id: "api", type: "server", pos: [-2.5, 0], label: "API", load: 30 },
        { id: "q", type: "queue", pos: [1, 0], label: "Job queue", pill: "backlog 6,000", pillTone: "warn" },
        { id: "w1", type: "function", pos: [4.5, -2.6], label: "worker", load: 90 },
        { id: "w2", type: "function", pos: [4.5, 0], label: "worker", load: 88 },
        { id: "w3", type: "function", pos: [4.5, 2.6], label: "worker", state: "ghost", pill: "+9 launching", pillTone: "info" },
        asg({ pill: "target 500 msgs / worker", pillTone: "info" }),
      ],
      flows: [
        ...rr("users", "api", 3), { from: "api", to: "q", kind: "request", rate: 4 },
        { from: "q", to: "w1", kind: "background", rate: 2 }, { from: "q", to: "w2", kind: "background", rate: 2 },
        { from: "q", to: "asg", kind: "background", rate: 1, label: "depth" }, { from: "asg", to: "w3", kind: "background", rate: 1 },
      ],
      metrics: { rps: 2_000, instances: 3, cpu: 89, p95: 60, cost: 1_900 },
    },
    {
      label: "Guardrails",
      caption: "Autoscaling is a control loop, and control loops need limits. Bound it with min and max, scale out fast but in slowly, and remember the database behind it doesn't autoscale nearly as easily.",
      components: [
        users("9 a.m. · 80k users", 6), lb(), node(1, { load: 58 }), node(2, { load: 61 }), node(3, { load: 60 }), node(4, { load: 57 }),
        asg({ pill: "min 2 · max 10", pillTone: "info" }),
      ],
      flows: [...fleet(ids(1, 2, 3, 4), 2, 5), ...metricsTo(ids(1, 2, 3, 4))],
      metrics: { rps: 9_000, instances: 4, cpu: 59, p95: 180, cost: 2_100 },
      infoCard: {
        title: "Autoscaling tips",
        position: "br",
        bullets: [
          "Set min ≥ 2 for redundancy, max to cap the bill",
          "Out fast, in slow (asymmetric cooldowns)",
          "Shrink boot time: small images, warm pools",
          "Pre-scale for launches & known peaks",
          "Watch DB connections — each node opens a pool",
        ],
      },
    },
  ],
};
