import type { InfoCard, Lesson, MetricDef, ModuleDef } from "../types";
import { FOUNDATIONS_KM } from "./km/foundations";
import { LESSON_META_KM } from "./km/meta";
import { METRIC_LABELS_KM, MODULES_KM } from "./km/modules";
import type { CardT, LessonT, Locale, ModuleT, StepT } from "./types";

export * from "./types";

interface Catalog {
  modules: Record<string, ModuleT>;
  lessons: Record<string, LessonT>;
  metricLabels: Record<string, string>;
}

/** Merge per-module step files into one lesson map. */
function build(meta: Record<string, Pick<LessonT, "title" | "hook">>, ...stepFiles: Record<string, StepT[]>[]): Record<string, LessonT> {
  const steps = Object.assign({}, ...stepFiles) as Record<string, StepT[]>;
  return Object.fromEntries(Object.entries(meta).map(([id, m]) => [id, { ...m, ...(steps[id] ? { steps: steps[id] } : {}) }]));
}

const CATALOGS: Partial<Record<Locale, Catalog>> = {
  km: {
    modules: MODULES_KM,
    lessons: build(LESSON_META_KM, FOUNDATIONS_KM),
    metricLabels: METRIC_LABELS_KM,
  },
};

export function localizeModule<T extends ModuleDef>(m: T, locale: Locale): T {
  const t = CATALOGS[locale]?.modules[m.id];
  return t ? { ...m, title: t.title, description: t.description } : m;
}

function localizeCard(card: InfoCard, t: CardT | undefined): InfoCard {
  if (!t) return card;
  // Only take translated tables that keep the original shape, so highlights and layout stay valid.
  const rows = t.rows && card.rows && t.rows.length === card.rows.length ? t.rows : card.rows;
  const bullets = t.bullets && card.bullets && t.bullets.length === card.bullets.length ? t.bullets : card.bullets;
  return { ...card, title: t.title ?? card.title, ...(card.columns ? { columns: t.columns ?? card.columns } : {}), ...(rows ? { rows } : {}), ...(bullets ? { bullets } : {}) };
}

function localizeMetrics(defs: MetricDef[], cat: Catalog, t: LessonT | undefined): MetricDef[] {
  return defs.map((d) => ({ ...d, label: t?.metrics?.[d.key] ?? cat.metricLabels[d.label] ?? d.label }));
}

/** Overlay a lesson's translation; anything untranslated stays English. */
export function localizeLesson<T extends Lesson>(lesson: T, locale: Locale): T {
  const cat = CATALOGS[locale];
  if (!cat) return lesson;
  const t = cat.lessons[lesson.id];
  return {
    ...lesson,
    title: t?.title ?? lesson.title,
    hook: t?.hook ?? lesson.hook,
    metrics: localizeMetrics(lesson.metrics, cat, t),
    steps: lesson.steps.map((s, i) => {
      const st = t?.steps?.[i];
      if (!st) return s;
      return { ...s, label: st[0], caption: st[1], ...(s.infoCard ? { infoCard: localizeCard(s.infoCard, st[2]) } : {}) };
    }),
  };
}

/** How much of a lesson is translated, for coverage reporting. */
export function translationCoverage(lesson: Lesson, locale: Locale): { meta: boolean; steps: number; total: number } {
  const t = CATALOGS[locale]?.lessons[lesson.id];
  return { meta: Boolean(t), steps: Math.min(t?.steps?.length ?? 0, lesson.steps.length), total: lesson.steps.length };
}

/** Raw catalog access (validator). */
export const lessonTranslation = (id: string, locale: Locale): LessonT | undefined => CATALOGS[locale]?.lessons[id];
