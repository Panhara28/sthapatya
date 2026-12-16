import type { MetricDef, MetricFormat } from "@atlas/content";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export function formatMetric(value: number, format: MetricFormat): string {
  switch (format) {
    case "int":
      return Math.round(value).toLocaleString("en");
    case "compact":
      return compact.format(value);
    case "rps":
      return compact.format(value);
    case "ms":
      if (value >= 10_000) return `${(value / 1000).toFixed(0)} s`;
      if (value >= 1_000) return `${(value / 1000).toFixed(1)} s`;
      return value < 10 ? `${value.toFixed(1)} ms` : `${Math.round(value)} ms`;
    case "pct":
      // Keep precision near 100% (99.9 vs 99.99 availability matters).
      if (value >= 99 && value < 100) return `${value.toFixed(2).replace(/0$/, "")}%`;
      if (value >= 90 && value < 99) return `${value.toFixed(1).replace(/\.0$/, "")}%`;
      return value >= 10 ? `${Math.round(value)}%` : `${value.toFixed(1)}%`;
    case "usd":
      return `$${compact.format(value)}`;
    case "ns": {
      // value in nanoseconds
      if (value >= 1e6) return `${trim(value / 1e6)} ms`;
      if (value >= 1e3) return `${trim(value / 1e3)} µs`;
      return `${trim(value)} ns`;
    }
    case "human": {
      // value in seconds, shown on a human scale
      const units: [number, string][] = [[31_536_000, "yr"], [86_400, "days"], [3_600, "h"], [60, "min"], [1, "s"]];
      for (const [size, unit] of units) if (value >= size) return `${trim(value / size)} ${unit}`;
      return `${trim(value)} s`;
    }
  }
}

function trim(n: number): string {
  return n >= 100 ? Math.round(n).toLocaleString("en") : n >= 10 ? n.toFixed(0) : n.toFixed(1).replace(/\.0$/, "");
}

export type MetricTone = "good" | "bad" | "neutral";

export function metricTone(def: MetricDef, value: number): MetricTone {
  if (def.goodWhen === "none") return "neutral";
  const low = def.goodWhen === "low";
  if (def.bad !== undefined && (low ? value >= def.bad : value <= def.bad)) return "bad";
  if (def.good !== undefined && (low ? value <= def.good : value >= def.good)) return "good";
  return "neutral";
}
