"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check, CircleDot, Play, X } from "lucide-react";
import type { Difficulty, LessonSummary, ModuleWithLessons } from "@atlas/content";
import { useProgress, type ProgressMap } from "@/lib/progress";
import { cn } from "@/lib/utils";
import { LessonThumb } from "./LessonThumb";
import { useI18n } from "@/i18n/client";

const DIFFS: Difficulty[] = ["Beginner", "Intermediate", "Advanced"];
const DIFF_VAR: Record<Difficulty, string> = { Beginner: "var(--good)", Intermediate: "var(--warn)", Advanced: "var(--bad)" };
const pad2 = (n: number) => String(n).padStart(2, "0");

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="hud-panel relative px-3 py-2.5">
      <span className="absolute inset-x-0 top-0 h-[2px] opacity-70" style={{ background: tone ?? "var(--accent)" }} />
      <div className="hud-label text-[9.5px]">{label}</div>
      <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums tracking-tight">
        {value}
        {sub && <span className="ml-1 text-sm font-normal text-muted-foreground">{sub}</span>}
      </div>
    </div>
  );
}

function StatusIcon({ id, progress, full }: { id: string; progress: ProgressMap; full: boolean }) {
  const p = progress[id];
  if (p?.completed) return <Check className="size-3.5 text-[var(--good)]" strokeWidth={3} />;
  if (p) return <CircleDot className="size-3.5 text-hud" />;
  return <span className={cn("mx-[3px] size-2", full ? "bg-hud" : "border border-line-strong")} />;
}

function Featured({ lesson, others, progress }: { lesson: LessonSummary; others: LessonSummary[]; progress: ProgressMap }) {
  const p = progress[lesson.id];
  const { t, href } = useI18n();
  const cta = p && !p.completed ? t.home.resume(p.maxStep + 1, lesson.stepCount) : p?.completed ? t.home.watchAgain : t.home.start;
  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <Link href={`${href(`/lesson/${lesson.id}`)}${p && !p.completed ? `#${p.maxStep + 1}` : ""}`} className="hud-frame group relative block overflow-hidden rounded-sm border border-line-strong bg-scene">
        <LessonThumb step={lesson.thumb} title={lesson.title} />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--scene-bg)] via-[color-mix(in_srgb,var(--scene-bg)_35%,transparent)] to-transparent" />
        <div className="absolute left-3 top-3 flex items-center gap-2 rounded-sm border bg-scene/85 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] backdrop-blur">
          <span className="hud-blink size-1.5 rounded-full bg-[var(--bad)]" />
          <span className="text-muted-foreground">{t.home.featured}</span>
        </div>
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-4">
          <div className="min-w-0">
            <div className="hud-label text-[9.5px]">{t.difficulty[lesson.difficulty]} · {t.units.min(lesson.minutes)} · {t.units.steps(lesson.stepCount)}</div>
            <h2 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{lesson.title}</h2>
            <p className="mt-0.5 max-w-lg text-sm text-muted-foreground">{lesson.hook}</p>
          </div>
          <span className="flex items-center gap-2 rounded-sm border border-hud bg-hud px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-ink)] shadow-[0_0_16px_color-mix(in_srgb,var(--accent)_45%,transparent)] transition-transform group-hover:translate-x-0.5">
            <Play className="size-3.5" />
            {cta}
          </span>
        </div>
      </Link>

      <div className="hud-panel flex min-h-0 flex-col">
        <header className="flex items-center justify-between border-b px-3 py-2">
          <span className="flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em]">
            <span className="size-1.5 bg-hud shadow-[0_0_6px_var(--accent)]" />
            {t.home.fullyAnimated}
          </span>
          <span className="hud-label text-[9.5px]">{t.units.lessons(others.length + 1)}</span>
        </header>
        <ul className="flex-1 divide-y divide-border/70 overflow-y-auto">
          {others.map((l) => (
            <li key={l.id}>
              <Link href={href(`/lesson/${l.id}`)} className="group flex items-center gap-3 px-3 py-2 transition-colors hover:bg-accent">
                <span className="w-20 shrink-0 overflow-hidden rounded-sm border border-line">
                  <LessonThumb step={l.thumb} title={l.title} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium group-hover:text-hud">{l.title}</span>
                  <span className="hud-label block truncate text-[9px]">{t.difficulty[l.difficulty]} · {t.units.steps(l.stepCount)}</span>
                </span>
                <StatusIcon id={l.id} progress={progress} full />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function WorldMap({ modules }: { modules: ModuleWithLessons[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const mod = params.get("module");
  const [diff, setDiff] = useState<Difficulty | null>(null);
  const [fullOnly, setFullOnly] = useState(false);
  const progress = useProgress();
  const { t, href } = useI18n();

  const all = modules.flatMap((m) => m.lessons);
  const full = all.filter((l) => l.status === "full");
  const done = all.filter((l) => progress[l.id]?.completed).length;
  const featured = full.find((l) => !progress[l.id]?.completed) ?? full[0];
  const activeModule = modules.find((m) => m.id === mod);

  const visible = useMemo(
    () =>
      modules
        .filter((m) => !mod || m.id === mod)
        .map((m) => ({ ...m, lessons: m.lessons.filter((l) => (!diff || l.difficulty === diff) && (!fullOnly || l.status === "full")) }))
        .filter((m) => m.lessons.length),
    [modules, mod, diff, fullOnly],
  );

  const seg = (active: boolean) =>
    cn(
      "flex items-center gap-1.5 px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.1em] transition-colors",
      active ? "bg-accent text-hud" : "text-muted-foreground hover:text-foreground",
    );

  return (
    <div className="space-y-6">
      <header className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-end">
        <div className="space-y-1.5">
          <p className="hud-label"><span className="text-hud">{"//"}</span> {t.home.eyebrow}</p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {t.home.headline[0]}<span className="hud-glow-text text-hud">{t.home.headline[1]}</span>{t.home.headline[2]}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {t.home.intro}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:w-[560px]">
          <Stat label={t.home.stats.lessons} value={String(all.length)} />
          <Stat label={t.home.stats.animated} value={String(full.length)} sub={`/${all.length}`} />
          <Stat label={t.home.stats.completed} value={String(done)} sub={`${all.length ? Math.round((done / all.length) * 100) : 0}%`} tone="var(--good)" />
          <Stat label={t.home.stats.modules} value={String(modules.length)} tone="var(--warn)" />
        </div>
      </header>

      {featured && !mod && <Featured lesson={featured} others={full.filter((l) => l.id !== featured.id)} progress={progress} />}

      <div className="flex flex-wrap items-center gap-2 border-y py-2">
        <span className="hud-label mr-1 text-[9.5px]">{t.home.filter}</span>
        <div className="flex overflow-hidden rounded-sm border border-line-strong">
          <button type="button" aria-pressed={!diff} onClick={() => setDiff(null)} className={seg(!diff)}>{t.home.allLevels}</button>
          {DIFFS.map((d) => (
            <button key={d} type="button" aria-pressed={diff === d} onClick={() => setDiff(diff === d ? null : d)} className={cn(seg(diff === d), "border-l border-line-strong")}>
              <span className="size-1.5" style={{ background: DIFF_VAR[d] }} />
              {t.difficulty[d]}
            </button>
          ))}
        </div>
        <button type="button" aria-pressed={fullOnly} onClick={() => setFullOnly(!fullOnly)} className={cn(seg(fullOnly), "rounded-sm border border-line-strong")}>
          <span className={cn("size-1.5", fullOnly ? "bg-hud" : "border border-current")} />
          {t.home.animatedOnly}
        </button>
        {activeModule && (
          <button
            type="button"
            onClick={() => router.replace(pathname)}
            className="flex items-center gap-1.5 rounded-sm border px-2 py-1 font-mono text-[10.5px] uppercase tracking-[0.1em]"
            style={{ borderColor: activeModule.color, color: activeModule.color }}
          >
            {t.home.module(activeModule.title)}
            <X className="size-3" />
          </button>
        )}
        <span className="hud-label ml-auto hidden text-[9.5px] sm:inline">
          {t.home.shown(visible.reduce((n, m) => n + m.lessons.length, 0))}
        </span>
      </div>

      {visible.length === 0 && <p className="py-16 text-center text-sm text-muted-foreground">{t.home.noMatch}</p>}

      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {visible.map((m) => {
          const source = modules.find((x) => x.id === m.id)!;
          const mDone = source.lessons.filter((l) => progress[l.id]?.completed).length;
          return (
            <section key={m.id} className="hud-panel flex flex-col">
              <header className="space-y-2 border-b px-3 pb-2.5 pt-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="grid h-6 min-w-9 place-items-center rounded-sm border font-mono text-[10.5px]"
                    style={{ borderColor: m.color, color: m.color, background: `color-mix(in srgb, ${m.color} 10%, transparent)` }}
                  >
                    {pad2(m.order)}
                  </span>
                  <Link href={`${href("/")}?module=${m.id}`} scroll={false} className="flex-1 truncate font-mono text-xs font-semibold uppercase tracking-[0.14em] hover:text-hud">
                    {m.title}
                  </Link>
                  <span className="font-mono text-[10.5px] tabular-nums text-muted-foreground">{mDone}/{source.lessons.length}</span>
                </div>
                <p className="line-clamp-1 text-[12.5px] text-muted-foreground">{m.description}</p>
                <div className="relative h-[3px] bg-line-strong">
                  <div className="absolute inset-y-0 left-0 transition-all" style={{ width: `${(mDone / source.lessons.length) * 100}%`, background: m.color }} />
                </div>
              </header>
              <ul className="flex-1 py-1">
                {m.lessons.map((l) => {
                  const p = progress[l.id];
                  return (
                    <li key={l.id}>
                      <Link href={href(`/lesson/${l.id}`)} className="group flex items-center gap-2.5 px-3 py-1.5 transition-colors hover:bg-accent">
                        <span className="grid w-4 shrink-0 place-items-center"><StatusIcon id={l.id} progress={progress} full={l.status === "full"} /></span>
                        <span className={cn("min-w-0 flex-1 truncate text-[13px] group-hover:text-hud", l.status === "stub" && !p && "text-muted-foreground")}>{l.title}</span>
                        {p && !p.completed && <span className="font-mono text-[10px] text-hud tabular-nums">{p.maxStep + 1}/{l.stepCount}</span>}
                        <span className="size-1.5 shrink-0" style={{ background: DIFF_VAR[l.difficulty] }} title={t.difficulty[l.difficulty]} />
                        <span className="min-w-8 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted-foreground">{t.units.minShort(l.minutes)}</span>
                        <ArrowRight className="size-3 shrink-0 -translate-x-1 text-hud opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
