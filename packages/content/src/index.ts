export * from "./types";
export { MODULES, STANDARD_METRICS } from "./modules";
export { packetPath } from "./protocol";
import { MODULES } from "./modules";
import type { Lesson } from "./types";
import { verticalVsHorizontal } from "./lessons/vertical-vs-horizontal";
import { indexes } from "./lessons/indexes";
import { rateLimiting } from "./lessons/rate-limiting";
import { loadBalancers } from "./lessons/load-balancers";
import { cacheAside } from "./lessons/cache-aside";
import { statelessServices } from "./lessons/stateless-services";
import { autoscaling } from "./lessons/autoscaling";
import { cdn } from "./lessons/cdn";
import { foundationsLessons } from "./lessons/foundations";
import { dataLessons } from "./lessons/data";
import { cachingLessons } from "./lessons/caching";
import { reliabilityLessons } from "./lessons/reliability";
import { asyncLessons } from "./lessons/async";
import { stylesLessons } from "./lessons/styles";
import { apisLessons } from "./lessons/apis";
import { securityLessons } from "./lessons/security";
import { observabilityLessons } from "./lessons/observability";
import { aiLessons } from "./lessons/ai";
import { casesA } from "./lessons/cases-a";
import { casesB } from "./lessons/cases-b";
import { protocolLessons } from "./lessons/protocols";
import { dataLessons2 } from "./lessons/data-2";
import { scalingLessons2 } from "./lessons/scaling-2";
import { reliabilityLessons2 } from "./lessons/reliability-2";
import { asyncLessons2 } from "./lessons/async-2";
import { stylesLessons2 } from "./lessons/styles-2";
import { apisSecurityLessons2 } from "./lessons/apis-security-2";
import { opsAiLessons2 } from "./lessons/ops-ai-2";
import { designLessons } from "./lessons/designs";
import { casesC } from "./lessons/cases-c";
import { extraLessons } from "./lessons/extras";

/** Lesson order inside each module (full lessons placed where they belong pedagogically). */
const ORDER: Record<string, string[]> = {
  foundations: ["how-a-request-travels", "client-server", "latency-numbers", "back-of-envelope"],
  scaling: ["vertical-vs-horizontal-scaling", "load-balancers", "proxies", "stateless-services", "autoscaling", "consistent-hashing", "cdn"],
  data: ["sql-vs-nosql", "indexes", "transactions-isolation", "storage-engines", "replication", "consistency-models", "sharding", "partitioning", "cap-pacelc", "consensus-raft", "distributed-locks", "search-engines", "geospatial-indexing", "probabilistic-structures", "time-series-db", "object-storage", "oltp-olap"],
  caching: ["cache-aside", "write-through", "eviction", "cache-stampede", "http-caching", "distributed-cache"],
  reliability: ["rate-limiting", "retries-backoff", "idempotency", "circuit-breakers", "bulkheads", "load-shedding", "multi-region-failover", "disaster-recovery", "chaos-engineering"],
  async: ["queues", "pub-sub", "kafka-logs", "delivery-guarantees", "outbox", "change-data-capture", "event-sourcing", "cqrs", "sagas", "stream-processing", "batch-processing"],
  styles: ["layered", "monolith", "modular-monolith", "soa", "microservices", "domain-driven-design", "service-mesh", "serverless", "event-driven", "hexagonal", "actor-model", "cell-based", "strangler-fig", "micro-frontends", "peer-to-peer", "edge-computing"],
  apis: ["rest", "api-design", "graphql", "grpc", "websockets", "polling-sse", "webhooks", "api-gateway", "bff"],
  security: ["authn-authz", "access-control", "oauth-oidc", "jwt", "encryption", "zero-trust", "secrets-management", "ddos-waf"],
  observability: ["logs-metrics-traces", "slos", "ci-cd", "infrastructure-as-code", "feature-flags", "blue-green-canary", "kubernetes"],
  designs: ["url-shortener", "rate-limiter-design", "unique-ids", "key-value-store", "typeahead", "news-feed", "chat-system", "notification-system", "web-crawler", "ticket-booking", "payment-system"],
  ai: ["rag-pipelines", "vector-databases", "model-serving", "llm-gateway", "agent-architectures", "recommendation-systems", "ml-pipelines"],
};

const full: Lesson[] = [
  ...foundationsLessons,
  ...protocolLessons,
  verticalVsHorizontal, loadBalancers, statelessServices, autoscaling, cdn,
  indexes, ...dataLessons,
  cacheAside, ...cachingLessons,
  rateLimiting, ...reliabilityLessons,
  ...asyncLessons, ...stylesLessons, ...apisLessons,
  ...securityLessons, ...observabilityLessons, ...casesA, ...casesB, ...aiLessons,
  ...dataLessons2, ...scalingLessons2, ...reliabilityLessons2, ...asyncLessons2, ...stylesLessons2,
  ...apisSecurityLessons2, ...opsAiLessons2, ...designLessons, ...casesC, ...extraLessons,
];
const all: Lesson[] = full;

export const LESSONS: (Lesson & { order: number })[] = MODULES.flatMap((m) => {
  const inModule = all.filter((l) => l.module === m.id);
  const order = ORDER[m.id];
  // Lessons missing from ORDER keep their relative order after the listed ones.
  const rank = (id: string) => { const i = order?.indexOf(id) ?? -1; return i < 0 ? Infinity : i; };
  if (order) inModule.sort((a, b) => rank(a.id) - rank(b.id));
  return inModule.map((l, i) => ({ ...l, order: i + 1 }));
});
export * from "./i18n";
