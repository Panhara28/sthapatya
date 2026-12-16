import type { Flow, Lesson, SceneComponent } from "../types";

const region: SceneComponent = { id: "region-us", type: "region", pos: [4.2, 0], size: [5.6, 3.4], label: "us-east-1" };
const tokyo = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "tokyo", type: "users", pos: [-6.5, -2.8], label: "Tokyo", count: 3, ...over });
const berlin = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "berlin", type: "users", pos: [-6.5, 2.8], label: "Berlin", count: 3, ...over });
const origin = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "origin", type: "server", pos: [2.8, 0], label: "Origin", load: 40, ...over });
const bucket = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "s3", type: "storage", pos: [5.6, 0.3], label: "Assets bucket", ...over });
const edgeNrt = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "edge-nrt", type: "cdn", pos: [-3, -2.8], label: "Edge · Tokyo", ...over });
const edgeFra = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "edge-fra", type: "cdn", pos: [-3, 2.8], label: "Edge · Frankfurt", ...over });
const shield = (over: Partial<SceneComponent> = {}): SceneComponent => ({ id: "shield", type: "cdn", pos: [-0.2, 0], label: "Origin shield", color: "#c8d9ff", ...over });

const rr = (a: string, b: string, rate = 2): Flow[] => [
  { from: a, to: b, kind: "request", rate },
  { from: b, to: a, kind: "response", rate: Math.max(1, rate - 1) },
];
const usersToEdges = (rate = 3): Flow[] => [...rr("tokyo", "edge-nrt", rate), ...rr("berlin", "edge-fra", rate)];
const originToBucket: Flow[] = [{ from: "origin", to: "s3", kind: "request", rate: 1 }];

export const cdn: Lesson = {
  id: "cdn",
  module: "scaling",
  title: "CDN",
  hook: "Why does a site hosted in Virginia load in 80 ms in Tokyo?",
  difficulty: "Beginner",
  status: "full",
  minutes: 9,
  concepts: ["edge PoPs", "anycast / GeoDNS", "cache hit ratio", "Cache-Control", "TTL & invalidation", "content-hashed filenames", "origin shield", "TLS termination at edge", "DDoS absorption"],
  thumbStep: 4,
  metrics: [
    { key: "rps", label: "Requests/s", format: "rps", goodWhen: "none" },
    { key: "hit", label: "Edge hit ratio", format: "pct", goodWhen: "high", good: 90, bad: 50 },
    { key: "p95", label: "P95 (Tokyo)", format: "ms", goodWhen: "low", good: 200, bad: 800 },
    { key: "origin", label: "Origin req/s", format: "rps", goodWhen: "low", good: 1_000, bad: 8_000 },
    { key: "cost", label: "Egress cost/mo", format: "usd", goodWhen: "low", good: 2_000, bad: 6_000 },
  ],
  steps: [
    {
      label: "One origin",
      caption: "Your site lives in a single region in Virginia. Users in Tokyo and Berlin fetch the HTML, 40 images, scripts and fonts straight from it, across oceans, on every page view.",
      components: [region, tokyo({ pill: "RTT 160 ms", pillTone: "bad" }), berlin({ pill: "RTT 90 ms", pillTone: "warn" }), origin({ load: 82, state: "hot" }), bucket()],
      flows: [...rr("tokyo", "origin", 3), ...rr("berlin", "origin", 3), ...originToBucket],
      metrics: { rps: 12_000, hit: 0, p95: 1_900, origin: 12_000, cost: 9_200 },
    },
    {
      label: "Distance hurts",
      caption: "Light in fibre needs about 80 ms each way from Tokyo to Virginia. A new HTTPS connection costs several round trips before the first byte arrives, and a page fetches dozens of files.",
      components: [region, tokyo({ pill: "RTT 160 ms", pillTone: "bad" }), berlin({ pill: "RTT 90 ms", pillTone: "warn" }), origin({ load: 82, state: "hot" }), bucket()],
      flows: [...rr("tokyo", "origin", 3), ...rr("berlin", "origin", 3), ...originToBucket],
      metrics: { rps: 12_000, hit: 0, p95: 1_900, origin: 12_000, cost: 9_200 },
      infoCard: {
        title: "Tokyo → Virginia, cold",
        position: "bl",
        columns: ["Phase", "Round trips", "Time"],
        rows: [["DNS", "1", "~40 ms"], ["TCP handshake", "1", "160 ms"], ["TLS 1.3", "1", "160 ms"], ["HTTP request", "1", "160 ms"], ["First byte", "", "≈ 520 ms"]],
        highlight: 4,
      },
    },
    {
      label: "Edge PoPs",
      caption: "A CDN runs hundreds of points of presence (PoPs) worldwide. Anycast or GeoDNS sends each user to the nearest one — Tokyo users now connect to a server a few milliseconds away.",
      components: [
        region, tokyo({ pill: "RTT 4 ms", pillTone: "good" }), berlin({ pill: "RTT 6 ms", pillTone: "good" }),
        edgeNrt({ state: "active", pill: "empty", pillTone: "neutral" }), edgeFra({ state: "active", pill: "empty", pillTone: "neutral" }),
        origin({ load: 70 }), bucket(),
      ],
      flows: [...usersToEdges(3), ...rr("edge-nrt", "origin", 2), ...rr("edge-fra", "origin", 2), ...originToBucket],
      metrics: { rps: 12_000, hit: 0, p95: 950, origin: 11_500, cost: 8_900 },
    },
    {
      label: "First request: miss",
      caption: "The first Tokyo visitor asks the edge for /img/hero.jpg. It isn't cached yet, so the edge fetches it from the origin once, returns it, and keeps a copy.",
      components: [
        region, tokyo(), berlin(),
        edgeNrt({ pill: "MISS → origin", pillTone: "warn" }), edgeFra({ pill: "MISS → origin", pillTone: "warn" }),
        origin({ load: 60 }), bucket(),
      ],
      flows: [
        ...usersToEdges(2),
        { from: "edge-nrt", to: "origin", kind: "request", rate: 1, label: "GET /img/hero.jpg" },
        { from: "origin", to: "edge-nrt", kind: "response", rate: 1 },
        ...rr("edge-fra", "origin", 1), ...originToBucket,
      ],
      metrics: { rps: 12_000, hit: 30, p95: 700, origin: 8_400, cost: 6_800 },
    },
    {
      label: "Everyone else: hit",
      caption: "Every following visitor in that region is served from the edge's memory or SSD. 95% of requests never cross an ocean; the origin's load and bandwidth bill collapse.",
      components: [
        region, tokyo({ pill: "80 ms page", pillTone: "good" }), berlin({ pill: "70 ms page", pillTone: "good" }),
        edgeNrt({ pill: "HIT 95%", pillTone: "good", state: "active" }), edgeFra({ pill: "HIT 96%", pillTone: "good", state: "active" }),
        origin({ load: 9, state: "dim" }), bucket({ state: "dim" }),
      ],
      flows: [...usersToEdges(4), { from: "edge-nrt", to: "origin", kind: "request", rate: 1 }, { from: "edge-fra", to: "origin", kind: "request", rate: 1 }],
      metrics: { rps: 12_000, hit: 95, p95: 110, origin: 600, cost: 1_400 },
    },
    {
      label: "Cache-Control",
      caption: "The origin decides what may be cached, and for how long, using HTTP headers. Fingerprinted static files can live for a year; HTML for seconds; personal data never.",
      components: [
        region, tokyo(), berlin(), edgeNrt({ pill: "HIT 95%", pillTone: "good" }), edgeFra({ pill: "HIT 96%", pillTone: "good" }),
        origin({ load: 9, pill: "Cache-Control headers", pillTone: "info" }), bucket(),
      ],
      flows: [...usersToEdges(4), { from: "edge-nrt", to: "origin", kind: "request", rate: 1 }, { from: "edge-fra", to: "origin", kind: "request", rate: 1 }],
      metrics: { rps: 12_000, hit: 95, p95: 110, origin: 600, cost: 1_400 },
      infoCard: {
        title: "What to send",
        position: "tr",
        columns: ["Content", "Cache-Control"],
        rows: [
          ["app.3f9a.js, images", "public, max-age=31536000, immutable"],
          ["HTML pages", "s-maxage=60, stale-while-revalidate=300"],
          ["/api/me, carts", "private, no-store"],
        ],
      },
    },
    {
      label: "Invalidation",
      caption: "You deploy new CSS. Purging /css/* from every PoP works, but takes time and causes a miss storm. Better: put a content hash in the filename (app.7c1e.css) so new versions are simply new URLs.",
      components: [
        region, tokyo(), berlin(),
        edgeNrt({ pill: "purge /css/*", pillTone: "warn" }), edgeFra({ pill: "purge /css/*", pillTone: "warn" }),
        origin({ load: 25, pill: "deploy v42", pillTone: "info" }), bucket({ pill: "app.7c1e.css", pillTone: "good" }),
      ],
      flows: [
        ...usersToEdges(3),
        { from: "origin", to: "edge-nrt", kind: "background", rate: 1, label: "purge" },
        { from: "origin", to: "edge-fra", kind: "background", rate: 1 },
        ...rr("edge-nrt", "origin", 1), ...rr("edge-fra", "origin", 1), ...originToBucket,
      ],
      metrics: { rps: 12_000, hit: 81, p95: 160, origin: 2_300, cost: 2_100 },
    },
    {
      label: "Origin shield",
      caption: "With 300 PoPs, a single new file can cause 300 separate origin fetches. An origin shield is a mid-tier cache in front of the origin: edges miss to the shield, and only the shield talks to the origin.",
      components: [
        region, tokyo(), berlin(),
        edgeNrt({ pill: "HIT 95%", pillTone: "good" }), edgeFra({ pill: "HIT 96%", pillTone: "good" }),
        shield({ state: "active", pill: "collapses misses", pillTone: "info" }),
        origin({ load: 4, state: "dim" }), bucket({ state: "dim" }),
      ],
      flows: [...usersToEdges(4), ...rr("edge-nrt", "shield", 1), ...rr("edge-fra", "shield", 1), { from: "shield", to: "origin", kind: "request", rate: 1 }],
      metrics: { rps: 12_000, hit: 98, p95: 105, origin: 150, cost: 1_200 },
    },
    {
      label: "Dynamic too",
      caption: "Personalised API calls can't be cached, but still get faster: TLS terminates at the nearby edge, which keeps warm, long-lived connections to the origin over the CDN's own backbone. Edge functions can run logic right there.",
      components: [
        region, tokyo({ pill: "/api/cart", pillTone: "info" }), berlin(),
        edgeNrt({ pill: "TLS here · keep-alive to origin", pillTone: "info" }), edgeFra({ pill: "HIT 96%", pillTone: "good" }),
        shield(), origin({ load: 22, pill: "no-store", pillTone: "neutral" }), bucket(),
      ],
      flows: [
        ...usersToEdges(3),
        { from: "edge-nrt", to: "origin", kind: "request", rate: 2, label: "pass-through" },
        { from: "origin", to: "edge-nrt", kind: "response", rate: 2 },
        ...rr("edge-fra", "shield", 1), { from: "shield", to: "origin", kind: "request", rate: 1 },
      ],
      metrics: { rps: 14_000, hit: 88, p95: 240, origin: 1_700, cost: 1_600 },
    },
    {
      label: "Absorb attacks",
      caption: "A botnet floods the site with 2 million requests per second. The CDN's global capacity and WAF absorb and drop it at the edges; the origin, whose address is hidden behind the CDN, never sees it.",
      components: [
        region, tokyo(), berlin(),
        { id: "botnet", type: "client", pos: [-6.5, 0], label: "Botnet", color: "#ffb4b4", pill: "2M req/s", pillTone: "bad" },
        edgeNrt({ pill: "WAF: blocked", pillTone: "bad", state: "hot" }), edgeFra({ pill: "WAF: blocked", pillTone: "bad", state: "hot" }),
        shield(), origin({ load: 10, pill: "calm", pillTone: "good" }), bucket(),
      ],
      flows: [
        ...usersToEdges(3),
        { from: "botnet", to: "edge-nrt", kind: "request", rate: 5 }, { from: "edge-nrt", to: "botnet", kind: "error", rate: 3 },
        { from: "botnet", to: "edge-fra", kind: "request", rate: 5 }, { from: "edge-fra", to: "botnet", kind: "error", rate: 3 },
        ...rr("edge-nrt", "shield", 1), { from: "shield", to: "origin", kind: "request", rate: 1 },
      ],
      metrics: { rps: 2_000_000, hit: 97, p95: 120, origin: 150, cost: 1_300 },
      infoCard: {
        title: "What a CDN buys you",
        position: "bl",
        bullets: ["Lower latency for far-away users", "Less origin load & egress cost", "TLS + HTTP/3 close to the client", "DDoS & bot protection, hidden origin", "Survives origin hiccups (stale-if-error)"],
      },
    },
  ],
};
