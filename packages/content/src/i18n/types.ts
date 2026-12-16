/** Supported UI / content languages. English is the source language. */
export const LOCALES = ["en", "km"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);

/** Translated info card; omitted fields keep the English value. */
export interface CardT {
  title?: string;
  columns?: string[];
  rows?: string[][];
  bullets?: string[];
}

/** One step: [label, caption, card?]. */
export type StepT = [string, string, CardT?];

/** Translation of one lesson. Anything missing falls back to English. */
export interface LessonT {
  title: string;
  hook: string;
  steps?: StepT[];
  /** Per-lesson metric label overrides, by metric key. */
  metrics?: Record<string, string>;
}

export interface ModuleT {
  title: string;
  description: string;
}
