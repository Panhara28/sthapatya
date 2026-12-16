import type { MetricDef, ModuleDef } from "./types";

export const MODULES: ModuleDef[] = [
  { id: "foundations", order: 1, title: "Foundations", color: "#9ec5ff", description: "How a request travels: DNS, TCP/TLS, HTTP, client–server, latency numbers and back-of-the-envelope estimation." },
  // Numbered 13 (added later) but listed right after Foundations: array position is the display order.
  { id: "protocols", order: 13, title: "Internet Protocols", color: "#7dd3fc", description: "TCP, UDP, IP, DNS, HTTP(S), TLS, SSH and mail protocols, packet by packet in the Protocol Explorer." },
  { id: "scaling", order: 2, title: "Scaling", color: "#a8d8ff", description: "Vertical vs horizontal, load balancers, proxies, stateless services, autoscaling, consistent hashing, CDNs." },
  { id: "data", order: 3, title: "Data & Storage", color: "#b5e6b5", description: "SQL vs NoSQL, indexes, storage engines, transactions, replication, consistency, sharding, consensus, locks, search, geo, sketches, time-series, object storage, warehouses." },
  { id: "caching", order: 4, title: "Caching", color: "#d9c2f5", description: "Cache-aside, write-through, eviction, stampedes, HTTP caching and distributed caches." },
  { id: "reliability", order: 5, title: "Reliability", color: "#ffc9a3", description: "Rate limiting, retries, idempotency, circuit breakers, bulkheads, load shedding, failover, disaster recovery, chaos engineering." },
  { id: "async", order: 6, title: "Async & Messaging", color: "#ffe39e", description: "Queues, pub/sub, Kafka logs, delivery guarantees, outbox, CDC, event sourcing, CQRS, sagas, stream and batch processing." },
  { id: "styles", order: 7, title: "Architecture Styles", color: "#f5b8cf", description: "Layered, monolith, SOA, microservices, DDD, service mesh, serverless, event-driven, hexagonal, actors, cells, strangler fig, P2P, edge." },
  { id: "apis", order: 8, title: "APIs", color: "#a6e3dc", description: "REST, API design, GraphQL, gRPC, WebSockets, SSE, webhooks, API gateways and BFFs." },
  { id: "security", order: 9, title: "Security", color: "#f7a8a8", description: "AuthN/AuthZ, RBAC/ABAC/ReBAC, OAuth2/OIDC, JWT, encryption, zero trust, secrets, DDoS & WAF." },
  { id: "observability", order: 10, title: "Observability & DevOps", color: "#c9d6a3", description: "Logs, metrics, traces, SLOs, CI/CD, infrastructure as code, feature flags, blue-green & canary, Kubernetes." },
  { id: "designs", order: 14, title: "Classic System Designs", color: "#f6c177", description: "Interview-style designs end to end: URL shortener, rate limiter, unique IDs, key-value store, typeahead, news feed, chat, notifications, crawler, ticketing, payments." },
  { id: "case-studies", order: 11, title: "Real-World Case Studies", color: "#ffd6a5", description: "How Netflix, Uber, WhatsApp, Discord, Stripe, Spotify, Slack, Dropbox and others architect their systems." },
  { id: "ai", order: 12, title: "AI/ML Systems", color: "#c3c7ff", description: "RAG, vector databases, model serving, LLM gateways, agents, recommendation systems and ML pipelines." },
];

/** The standard metric row: Users, Requests/s, P95 latency, Error %, Cost/month. */
export const STANDARD_METRICS: MetricDef[] = [
  { key: "users", label: "Users", format: "compact", goodWhen: "none" },
  { key: "rps", label: "Requests/s", format: "rps", goodWhen: "none" },
  { key: "p95", label: "P95 latency", format: "ms", goodWhen: "low", good: 250, bad: 800 },
  { key: "errors", label: "Error %", format: "pct", goodWhen: "low", good: 0.5, bad: 2 },
  { key: "cost", label: "Cost/month", format: "usd", goodWhen: "low", good: 1000, bad: 5000 },
];
