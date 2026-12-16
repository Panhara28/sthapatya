import { Injectable, NotFoundException } from "@nestjs/common";
import type { Lesson as LessonRow, Module as ModuleRow } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

type LessonListRow = Omit<LessonRow, "data" | "searchText" | "updatedAt">;
type Step = { label: string; caption: string; [k: string]: unknown };
type SearchHit = { lessonId: string; lessonTitle: string; module: string; kind: "lesson" | "concept" | "step"; text: string; step: number };
type LessonJson = { id: string; title: string; concepts: string[]; steps: Step[]; [k: string]: unknown };

const summarySelect = {
  id: true, moduleId: true, order: true, title: true, hook: true, difficulty: true,
  minutes: true, status: true, concepts: true, stepCount: true, thumb: true,
} as const;

function toSummary(l: LessonListRow) {
  return {
    id: l.id, module: l.moduleId, order: l.order, title: l.title, hook: l.hook, difficulty: l.difficulty,
    minutes: l.minutes, status: l.status, stepCount: l.stepCount,
    concepts: JSON.parse(l.concepts) as string[], thumb: JSON.parse(l.thumb) as unknown,
  };
}
const toModule = (m: ModuleRow, t?: { title: string; description: string }) =>
  ({ id: m.id, order: m.order, title: t?.title ?? m.title, description: t?.description ?? m.description, color: m.color });

/** Only languages we have content for; anything else is English. */
const SUPPORTED = new Set(["km"]);
export const normalizeLang = (lang?: string): string | null => (lang && SUPPORTED.has(lang) ? lang : null);

type LessonT = { lessonId: string; title: string; hook: string; thumb: string };

@Injectable()
export class LessonsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Translations for a set of lessons, keyed by id (empty for English). */
  private async lessonTranslations(lang: string | null, ids?: string[]): Promise<Map<string, LessonT>> {
    if (!lang) return new Map();
    const rows = await this.prisma.lessonTranslation.findMany({
      where: { lang, ...(ids ? { lessonId: { in: ids } } : {}) },
      select: { lessonId: true, title: true, hook: true, thumb: true },
    });
    return new Map(rows.map((r) => [r.lessonId, r]));
  }

  private localizeSummary(l: LessonListRow, t?: LessonT) {
    const s = toSummary(l);
    return t ? { ...s, title: t.title, hook: t.hook, thumb: JSON.parse(t.thumb) as unknown } : s;
  }

  async modules(langIn?: string) {
    const lang = normalizeLang(langIn);
    const modules = await this.prisma.module.findMany({
      orderBy: { rank: "asc" },
      include: {
        lessons: { select: summarySelect, orderBy: { order: "asc" } },
        ...(lang ? { translations: { where: { lang } } } : {}),
      },
    });
    const tr = await this.lessonTranslations(lang);
    return modules.map((m) => ({
      ...toModule(m, (m as typeof m & { translations?: { title: string; description: string }[] }).translations?.[0]),
      lessons: m.lessons.map((l) => this.localizeSummary(l, tr.get(l.id))),
    }));
  }

  async list(filter: { module?: string; difficulty?: string }, langIn?: string) {
    const lang = normalizeLang(langIn);
    const rows = await this.prisma.lesson.findMany({
      where: { moduleId: filter.module, difficulty: filter.difficulty },
      select: summarySelect,
      orderBy: [{ module: { rank: "asc" } }, { order: "asc" }],
    });
    const tr = await this.lessonTranslations(lang, rows.map((r) => r.id));
    return rows.map((r) => this.localizeSummary(r, tr.get(r.id)));
  }

  async get(id: string, langIn?: string) {
    const lang = normalizeLang(langIn);
    const row = await this.prisma.lesson.findUnique({
      where: { id },
      include: {
        module: { include: lang ? { translations: { where: { lang } } } : undefined },
        ...(lang ? { translations: { where: { lang } } } : {}),
      },
    });
    if (!row) throw new NotFoundException(`Lesson "${id}" not found`);
    const siblings = await this.prisma.lesson.findMany({
      where: { moduleId: row.moduleId }, select: { id: true, title: true }, orderBy: { order: "asc" },
    });
    const sibT = await this.lessonTranslations(lang, siblings.map((s) => s.id));
    const named = siblings.map((s) => ({ id: s.id, title: sibT.get(s.id)?.title ?? s.title }));
    const idx = named.findIndex((s) => s.id === id);
    const lt = (row as typeof row & { translations?: { data: string }[] }).translations?.[0];
    const mt = (row.module as typeof row.module & { translations?: { title: string; description: string }[] }).translations?.[0];
    return {
      lesson: JSON.parse(lt?.data ?? row.data) as LessonJson,
      module: toModule(row.module, mt),
      position: { index: idx + 1, total: named.length },
      prev: named[idx - 1] ?? null,
      next: named[idx + 1] ?? null,
    };
  }

  async search(q: string, langIn?: string) {
    const lang = normalizeLang(langIn);
    const terms = q.toLowerCase().split(/\s+/).filter((t) => [...t].length > 1).slice(0, 5);
    if (!terms.length) return [];
    const has = (s: string) => terms.some((t) => s.toLowerCase().includes(t));
    const where = { AND: terms.map((t) => ({ searchText: { contains: t } })) };

    const rows = lang
      ? (await this.prisma.lessonTranslation.findMany({
          where: { lang, ...where },
          select: { lessonId: true, title: true, data: true, lesson: { select: { moduleId: true } } },
          orderBy: [{ lesson: { module: { rank: "asc" } } }, { lesson: { order: "asc" } }],
          take: 15,
        })).map((r) => ({ id: r.lessonId, title: r.title, moduleId: r.lesson.moduleId, data: r.data }))
      : await this.prisma.lesson.findMany({
          where,
          select: { id: true, title: true, moduleId: true, data: true },
          orderBy: [{ status: "asc" }, { module: { rank: "asc" } }, { order: "asc" }],
          take: 15,
        });

    return rows.flatMap((r) => {
      const l = JSON.parse(r.data) as LessonJson;
      const base = { lessonId: r.id, lessonTitle: r.title, module: r.moduleId };
      const hits: SearchHit[] = [{ ...base, kind: "lesson", text: r.title, step: 0 }];
      for (const c of l.concepts.filter(has).slice(0, 2)) hits.push({ ...base, kind: "concept", text: c, step: 0 });
      l.steps.forEach((s, i) => {
        if (has(s.label) || has(s.caption)) hits.push({ ...base, kind: "step", text: `${s.label} — ${s.caption}`, step: i });
      });
      return hits.slice(0, 4);
    }).slice(0, 40);
  }
}
