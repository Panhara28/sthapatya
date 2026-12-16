"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Clock, Clapperboard, Footprints, Gauge, Sparkles } from "lucide-react";
import { Scene } from "@/components/scene/Scene";
import { Legend } from "@/components/scene/Legend";
import { InfoCardOverlay } from "@/components/scene/InfoCardOverlay";
import { lessonBounds } from "@/components/scene/iso";
import { CinemaView } from "./CinemaView";
import { MetricTiles } from "./MetricTiles";
import { Scrubber } from "./Scrubber";
import { StepLog } from "./StepLog";
import { Telemetry } from "./Telemetry";
import type { LessonResponse } from "@/lib/api";
import { recordStep, useProgress } from "@/lib/progress";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/client";

const DIFF_TONE: Record<string, string> = {
  Beginner: "var(--good)",
  Intermediate: "var(--warn)",
  Advanced: "var(--bad)",
};

export const pad2 = (n: number) => String(n).padStart(2, "0");

function dwellFor(caption: string) {
  return Math.max(5200, caption.split(/\s+/).length * 330);
}

function readHashStep(total: number): number | null {
  const m = window.location.hash.match(/^#(\d+)$/);
  if (!m) return null;
  const n = Number(m[1]) - 1;
  return n >= 0 && n < total ? n : null;
}

interface LessonPlayerProps {
  data: LessonResponse;
  /** Compact layout for compare mode: no header, no hash sync, no global keys. */
  compact?: boolean;
}

export function LessonPlayer({ data, compact = false }: LessonPlayerProps) {
  const { t, href } = useI18n();
  const { lesson, module, position, prev, next } = data;
  const total = lesson.steps.length;
  const reduceMotion = useReducedMotion();
  const progress = useProgress();
  const [step, setStep] = useState(0);
  const [prevStep, setPrevStep] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [cinema, setCinema] = useState(false);
  const closeCinema = useCallback(() => setCinema(false), []);
  const openCinema = () => {
    if (step >= total - 1) { setPrevStep(null); setStep(0); }
    setPlaying(true);
    setCinema(true);
  };

  const bounds = useMemo(() => lessonBounds(lesson.steps), [lesson.steps]);
  const current = lesson.steps[step];
  const dwell = dwellFor(current.caption);

  // The hash is read exactly once per lesson (StrictMode re-runs effects, and by then
  // the URL effect below may already have rewritten it).
  const initialHash = useRef<{ lesson: string; step: number | null } | null>(null);

  // Initial step from URL hash (#3 = step 3); autoplay unless the user prefers reduced motion.
  useEffect(() => {
    if (compact) return;
    if (initialHash.current?.lesson !== lesson.id) initialHash.current = { lesson: lesson.id, step: readHashStep(total) };
    const fromHash = initialHash.current.step;
    // The URL hash only exists on the client, so this can't be initial state without a hydration mismatch.
     
    if (fromHash !== null) setStep(fromHash);
    setPlaying(!reduceMotion && fromHash === null);
    const onHash = () => {
      const s = readHashStep(total);
      if (s !== null) setStep(s);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id]);

  const go = useCallback(
    (i: number) => {
      const n = Math.max(0, Math.min(total - 1, i));
      setStep((s) => {
        if (s !== n) setPrevStep(s);
        return n;
      });
    },
    [total],
  );

  // Persist + reflect in URL.
  useEffect(() => {
    recordStep(lesson.id, step, total);
    if (!compact && initialHash.current) {
      const url = `${window.location.pathname}${window.location.search}#${step + 1}`;
      window.history.replaceState(window.history.state, "", url);
    }
  }, [lesson.id, step, total, compact]);

  // Autoplay.
  useEffect(() => {
    if (!playing) return;
    if (step >= total - 1) {
      const t = setTimeout(() => setPlaying(false), dwell);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => go(step + 1), dwell);
    return () => clearTimeout(t);
  }, [playing, step, total, dwell, go]);

  const togglePlay = () => {
    if (!playing && step >= total - 1) go(0);
    setPlaying((p) => !p);
  };

  // Keyboard navigation.
  useEffect(() => {
    if (compact) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, [contenteditable=true]")) return;
      // Cinema mode is itself a dialog; keep its shortcuts alive after clicking its buttons.
      if (!cinema && t?.closest("[role=dialog]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") { e.preventDefault(); setPlaying(false); go(step + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); setPlaying(false); go(step - 1); }
      else if (e.key === " " && !t?.closest("button")) { e.preventDefault(); togglePlay(); }
      else if (e.key.toLowerCase() === "f" && !cinema) { e.preventDefault(); openCinema(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const replay = () => {
    setPrevStep(null);
    setStep(0);
    setPlaying(true);
  };

  const visited = progress[lesson.id]?.maxStep ?? step;
  const prevMetrics = prevStep !== null ? lesson.steps[prevStep]?.metrics : undefined;
  const select = (i: number) => { setPlaying(false); go(i); };
  const labels = lesson.steps.map((s) => s.label);

  const stage = (
    <section className="hud-frame relative rounded-sm border border-line-strong bg-scene">
      <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-2 rounded-sm border bg-scene/85 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] backdrop-blur">
        <span className={cn("size-1.5 rounded-full", playing ? "hud-blink bg-[var(--bad)]" : "bg-muted-foreground")} />
        <span className="text-muted-foreground">{playing ? t.player.live : t.player.paused}</span>
        <span className="text-muted-foreground/50">|</span>
        <span className="text-hud">{pad2(step + 1)}/{pad2(total)}</span>
        <span className="max-w-[40vw] truncate font-semibold text-foreground">{current.label}</span>
      </div>
      <Scene
        step={current}
        bounds={bounds}
        paused={!playing && reduceMotion === true}
        className={cn("mx-auto block aspect-[16/9] w-full", compact ? "max-h-[48vh]" : "max-h-[min(66vh,760px)]")}
        title={`${lesson.title} — ${current.label}`}
      />
      <InfoCardOverlay card={current.infoCard} compact={compact} />
      <Legend className="absolute bottom-2.5 left-3 z-10" />
      {!compact && (
        <button
          type="button"
          onClick={openCinema}
          aria-label={t.player.cinemaHint}
          title={t.player.cinemaHint}
          className="absolute bottom-2 right-2.5 z-10 flex items-center gap-1.5 rounded-sm border border-line-strong bg-scene/85 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground backdrop-blur transition-colors hover:border-hud hover:text-hud"
        >
          <Clapperboard className="size-3.5" />
          {t.player.cinema}
          <kbd className="rounded-sm border border-line-strong px-1 text-[9px]">F</kbd>
        </button>
      )}
    </section>
  );

  // Caption + transport, docked directly under the scene.
  const console_ = (
    <div className="hud-panel -mt-px border-t-0">
      <div className={cn("min-h-[3.25rem] border-b px-4 py-2.5", compact && "min-h-[4.25rem] px-3 py-2")} aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.p
            key={step}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className={cn("leading-relaxed", compact ? "text-xs" : "text-sm sm:text-[15px]")}
          >
            <span className="mr-2.5 font-mono text-[12px] font-semibold text-hud">{pad2(step + 1)} ›</span>
            {current.caption}
          </motion.p>
        </AnimatePresence>
      </div>
      <div className="px-3 py-1.5">
        <Scrubber labels={labels} current={step} visited={visited} playing={playing} dwellMs={dwell} onSelect={select} onTogglePlay={togglePlay} onReplay={replay} />
      </div>
    </div>
  );

  if (compact) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <Link href={href(`/lesson/${lesson.id}`)} className="truncate text-base font-semibold hover:text-hud">{lesson.title}</Link>
          <span className="hud-label shrink-0">{lesson.difficulty} · {total} steps</span>
        </div>
        <MetricTiles defs={lesson.metrics} values={current.metrics} prev={prevMetrics} compact />
        <div>
          {stage}
          {console_}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_330px]">
      {cinema && (
        <CinemaView
          data={data}
          bounds={bounds}
          step={step}
          playing={playing}
          dwellMs={dwell}
          onSelect={select}
          onTogglePlay={togglePlay}
          onReplay={replay}
          onClose={closeCinema}
        />
      )}
      <div className="min-w-0 space-y-4">
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div className="min-w-0 space-y-1">
            <nav className="hud-label flex flex-wrap items-center gap-x-2" aria-label={t.player.breadcrumb}>
              <span className="text-hud">{"//"}</span>
              <Link href={`${href("/")}?module=${module.id}`} className="transition-colors hover:text-foreground">
                {t.player.mod(pad2(module.order))} · {module.title}
              </Link>
              <span className="opacity-50">/</span>
              <span>{t.player.lessonOf(pad2(position.index), pad2(position.total))}</span>
            </nav>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{lesson.title}</h1>
            <p className="max-w-2xl text-sm text-muted-foreground">{lesson.hook}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <span className="hud-tag"><Clock className="size-3" />{t.units.min(lesson.minutes)}</span>
            <span className="hud-tag" style={{ ["--tone" as string]: DIFF_TONE[lesson.difficulty] }}><Gauge className="size-3" />{t.difficulty[lesson.difficulty]}</span>
            <span className="hud-tag"><Footprints className="size-3" />{t.units.steps(total)}</span>
            {lesson.status === "stub" && (
              <span className="hud-tag" style={{ ["--tone" as string]: "var(--accent)" }}><Sparkles className="size-3" />{t.player.preview}</span>
            )}
          </div>
        </header>

        {/* Below xl the rail drops under the scene, so keep a metric strip on top. */}
        <div className="xl:hidden">
          <MetricTiles defs={lesson.metrics} values={current.metrics} prev={prevMetrics} compact />
        </div>

        <div>
          {stage}
          {console_}
        </div>
      </div>

      <aside className="grid content-start gap-4 sm:grid-cols-2 xl:sticky xl:top-6 xl:grid-cols-1 xl:self-start">
        <RailPanel title={t.player.telemetry} meta={t.player.stepMeta(pad2(step + 1))} className="hidden xl:block">
          <Telemetry defs={lesson.metrics} steps={lesson.steps} current={step} prev={prevStep} />
        </RailPanel>

        <RailPanel title={t.player.stepLog} meta={t.player.seen(pad2(Math.min(visited + 1, total)), pad2(total))}>
          <StepLog labels={labels} current={step} visited={visited} onSelect={select} />
        </RailPanel>

        <RailPanel title={t.player.concepts} meta={String(lesson.concepts.length)}>
          <div className="flex flex-wrap gap-1.5 p-3">
            {lesson.concepts.map((c) => (
              <span key={c} className="rounded-sm border border-line px-1.5 py-0.5 text-[11.5px] text-muted-foreground">{c}</span>
            ))}
          </div>
        </RailPanel>

        <div className="grid grid-cols-2 gap-2 sm:col-span-2 xl:col-span-1">
          {prev ? (
            <Link href={href(`/lesson/${prev.id}`)} className="hud-panel hud-frame hud-frame-hover group min-w-0 px-3 py-2 transition-colors hover:border-line-strong">
              <span className="hud-label flex items-center gap-1 text-[9px]"><ArrowLeft className="size-3 text-hud" />{t.player.prev}</span>
              <span className="block truncate text-[13px]">{prev.title}</span>
            </Link>
          ) : <span />}
          {next ? (
            <Link href={href(`/lesson/${next.id}`)} className="hud-panel hud-frame hud-frame-hover group min-w-0 px-3 py-2 text-right transition-colors hover:border-line-strong">
              <span className="hud-label flex items-center justify-end gap-1 text-[9px]">{t.player.next}<ArrowRight className="size-3 text-hud" /></span>
              <span className="block truncate text-[13px]">{next.title}</span>
            </Link>
          ) : <span />}
        </div>
      </aside>
    </div>
  );
}

function RailPanel({ title, meta, children, className }: { title: string; meta?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("hud-panel", className)}>
      <header className="flex items-center justify-between border-b px-3 py-2">
        <span className="flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em]">
          <span className="size-1.5 bg-hud shadow-[0_0_6px_var(--accent)]" />
          {title}
        </span>
        {meta && <span className="hud-label text-[9.5px]">{meta}</span>}
      </header>
      {children}
    </section>
  );
}
