/** Seeds modules + lessons from @atlas/content into the database (upsert, idempotent). */
import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import { LESSONS, LOCALES, MODULES, localizeLesson, localizeModule, translationCoverage } from "@atlas/content";
import { dbConfig } from "./db-url";

const prisma = new PrismaClient({ adapter: new PrismaLibSQL(dbConfig()) });

async function main() {
  for (const [rank, m] of MODULES.entries()) {
    const data = { order: m.order, rank, title: m.title, description: m.description, color: m.color };
    await prisma.module.upsert({ where: { id: m.id }, create: { id: m.id, ...data }, update: data });
  }
  for (const l of LESSONS) {
    const thumb = l.steps[Math.min(l.thumbStep ?? l.steps.length - 1, l.steps.length - 1)];
    const searchText = [l.title, l.hook, ...l.concepts, ...l.steps.flatMap((s) => [s.label, s.caption])].join("\n").toLowerCase();
    const data = {
      moduleId: l.module, order: l.order, title: l.title, hook: l.hook, difficulty: l.difficulty,
      minutes: l.minutes, status: l.status, concepts: JSON.stringify(l.concepts), stepCount: l.steps.length,
      thumb: JSON.stringify(thumb), data: JSON.stringify(l), searchText,
    };
    await prisma.lesson.upsert({ where: { id: l.id }, create: { id: l.id, ...data }, update: data });
  }
  // Localized copies (English is the base row).
  for (const lang of LOCALES.filter((x) => x !== "en")) {
    for (const base of MODULES) {
      const m = localizeModule(base, lang);
      const data = { title: m.title, description: m.description };
      await prisma.moduleTranslation.upsert({ where: { moduleId_lang: { moduleId: m.id, lang } }, create: { moduleId: m.id, lang, ...data }, update: data });
    }
    let steps = 0, total = 0;
    for (const base of LESSONS) {
      const l = localizeLesson(base, lang);
      const cov = translationCoverage(base, lang);
      steps += cov.steps; total += cov.total;
      const thumb = l.steps[Math.min(l.thumbStep ?? l.steps.length - 1, l.steps.length - 1)];
      // Search both languages so English technical terms still match in the Khmer UI.
      const searchText = [l.title, l.hook, base.title, ...l.concepts, ...l.steps.flatMap((s) => [s.label, s.caption])].join("\n").toLowerCase();
      const data = { title: l.title, hook: l.hook, thumb: JSON.stringify(thumb), data: JSON.stringify(l), searchText };
      await prisma.lessonTranslation.upsert({ where: { lessonId_lang: { lessonId: l.id, lang } }, create: { lessonId: l.id, lang, ...data }, update: data });
    }
    console.log(`✓ ${lang}: ${MODULES.length} modules, ${LESSONS.length} lessons (${steps}/${total} steps translated)`);
  }
  const stale = await prisma.lesson.deleteMany({ where: { id: { notIn: LESSONS.map((l) => l.id) } } });
  console.log(`✓ seeded ${MODULES.length} modules, ${LESSONS.length} lessons${stale.count ? `, removed ${stale.count} stale` : ""}`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
