"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, SkipForward, X } from "lucide-react";
import type { MetricDef } from "@atlas/content";
import { Scene } from "@/components/scene/Scene";
import { InfoCardOverlay } from "@/components/scene/InfoCardOverlay";
import type { LessonResponse } from "@/lib/api";
import { formatMetric, metricTone } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/client";

const pad2 = (n: number) => String(n).padStart(2, "0");
const TONE = { good: "var(--good)", bad: "var(--bad)", neutral: "var(--fg)" } as const;
const IDLE_MS = 2600;

interface CinemaViewProps {
  data: LessonResponse;
  bounds: { x: number; y: number; w: number; h: number };
  step: number;
  playing: boolean;
  dwellMs: number;
  onSelect: (i: number) => void;
  onTogglePlay: () => void;
  onReplay: () => void;
  onClose: () => void;
}

/**
 * Full-screen "cinema" presentation of a lesson: the scene fills the screen with a slow
 * camera push per step, subtitle-style captions, a title card and an end card.
 * Uses the Fullscreen API when available and falls back to a fixed overlay.
 */
export function CinemaView({ data, bounds, step, playing, dwellMs, onSelect, onTogglePlay, onReplay, onClose }: CinemaViewProps) {
  const { t, href } = useI18n();
  const { lesson, module, next } = data;
  const total = lesson.steps.length;
  const current = lesson.steps[step];
  const reduceMotion = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const [idle, setIdle] = useState(false);
  const [intro, setIntro] = useState(step === 0);
  const ended = step === total - 1 && !playing;

  // Enter browser fullscreen; leaving it (Esc, browser UI) closes cinema mode.
  useEffect(() => {
    const el = root.current;
    if (el?.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => { /* overlay fallback */ });
    const onChange = () => { if (!document.fullscreenElement) onClose(); };
    document.addEventListener("fullscreenchange", onChange);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.body.style.overflow = prevOverflow;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Title card for ~2.4 s when starting from the beginning.
  useEffect(() => {
    if (!intro) return;
    const t = setTimeout(() => setIntro(false), 2400);
    return () => clearTimeout(t);
  }, [intro]);

  // Hide chrome and cursor when the pointer rests.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const wake = () => {
      setIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), IDLE_MS);
    };
    wake();
    window.addEventListener("pointermove", wake);
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => {
      clearTimeout(t);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);

  // Esc (overlay fallback) and F close; arrows / space are handled by the player.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape" || e.key.toLowerCase() === "f") { e.preventDefault(); onClose(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const chromeHidden = idle && playing && !ended;

  return createPortal(
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={t.cinema.dialog(lesson.title)}
      className={cn("dark fixed inset-0 z-[100] flex h-dvh flex-col overflow-hidden bg-[#03070c] text-foreground", chromeHidden && "cursor-none")}
    >
      {/* Top HUD */}
      <motion.header
        animate={{ opacity: chromeHidden ? 0.35 : 1 }}
        transition={{ duration: 0.4 }}
        className="relative z-10 flex shrink-0 flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 pt-4 sm:px-[4vw] lg:pt-6 short:pt-2"
      >
        <div className="min-w-0 flex-1">
          <div className="hud-label truncate text-[10px]">
            <span className="text-hud">{"//"}</span> {t.player.mod(pad2(module.order))} · {module.title}
          </div>
          <div className="mt-1 truncate text-base font-semibold tracking-tight sm:text-xl short:mt-0 short:text-base">{lesson.title}</div>
        </div>
        <MetricChips defs={lesson.metrics} values={current.metrics} />
        <button type="button" onClick={onClose} aria-label={t.cinema.exit} className="order-2 grid size-9 shrink-0 place-items-center rounded-sm border border-white/15 bg-black/40 backdrop-blur transition-colors hover:border-hud hover:text-hud lg:order-3">
          <X className="size-4" />
        </button>
      </motion.header>

      {/* Stage takes whatever height is left; the info card sits beside (wide) or below (narrow) the scene. */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false}>
          <motion.div
            key={step}
            className="absolute inset-0 flex flex-col gap-2 px-4 py-2 sm:px-[4vw] lg:flex-row lg:items-center lg:gap-6 short:flex-row short:items-center short:gap-3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          >
            {/* Slow push-in that ends at exactly the available size, so nothing is cropped. */}
            <motion.div
              className="min-h-0 min-w-0 flex-1 self-stretch"
              initial={{ scale: reduceMotion ? 1 : 0.96 }}
              animate={{ scale: 1 }}
              transition={{ duration: dwellMs / 1000 + 1, ease: "linear" }}
            >
              <Scene step={current} bounds={bounds} className="block h-full w-full" title={`${lesson.title} — ${current.label}`} />
            </motion.div>
            {current.infoCard && (
              <div className="max-h-[45%] w-full shrink-0 overflow-auto p-px lg:max-h-full lg:w-[clamp(280px,24vw,400px)] short:max-h-full short:w-[38%] lg:short:w-[clamp(280px,24vw,400px)]">
                <InfoCardOverlay card={current.infoCard} docked />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_65%,rgba(0,0,0,0.5)_100%)]" />
      </div>

      {/* Subtitles */}
      <div className="relative z-10 flex max-h-[34dvh] shrink-0 justify-center overflow-y-auto px-4 py-2 sm:px-[6vw] short:py-1" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
            transition={{ duration: 0.45, delay: 0.15 }}
            className="h-fit max-w-5xl text-center"
          >
            <div className="mb-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-hud hud-glow-text short:mb-0.5">
              {pad2(step + 1)} / {pad2(total)} · {current.label}
            </div>
            <p className="text-pretty text-[15px] leading-relaxed text-white/95 sm:text-[17px] lg:text-lg xl:text-xl short:text-[13px] short:leading-snug">
              {current.caption}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Transport */}
      <motion.div
        animate={{ opacity: chromeHidden ? 0 : 1, y: chromeHidden ? 8 : 0 }}
        transition={{ duration: 0.35 }}
        className={cn("relative z-10 shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-[4vw] lg:pb-6 short:pb-2", chromeHidden && "pointer-events-none")}
      >
        <div className="mb-2 flex gap-1 short:mb-1" role="tablist" aria-label={t.player.steps}>
          {lesson.steps.map((s, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === step}
              aria-label={t.player.stepN(i + 1, s.label)}
              title={s.label}
              onClick={() => onSelect(i)}
              className="group relative h-4 min-w-0 flex-1 cursor-pointer"
            >
              <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden bg-white/15 transition-[height] group-hover:h-[5px]">
                {i < step && <span className="absolute inset-0 bg-hud/80" />}
                {i === step && (
                  <motion.span
                    key={`${step}-${playing}`}
                    className="absolute inset-y-0 left-0 bg-hud shadow-[0_0_10px_var(--accent)]"
                    initial={{ width: playing ? "0%" : "100%" }}
                    animate={{ width: "100%" }}
                    transition={{ duration: playing ? dwellMs / 1000 : 0, ease: "linear" }}
                  />
                )}
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex shrink-0 items-center gap-1.5">
            <CineButton label={t.cinema.prevStep} onClick={() => onSelect(step - 1)} disabled={step === 0}><ChevronLeft className="size-4" /></CineButton>
            <CineButton label={playing ? t.player.pauseKey : t.player.playKey} onClick={onTogglePlay} primary>
              {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            </CineButton>
            <CineButton label={t.cinema.nextStep} onClick={() => onSelect(step + 1)} disabled={step === total - 1}><ChevronRight className="size-4" /></CineButton>
            <CineButton label={t.player.replay} onClick={onReplay}><RotateCcw className="size-4" /></CineButton>
          </div>
          {ended ? (
            <div className="flex min-w-0 items-center gap-3">
              <span className="hud-label hidden shrink-0 text-[9.5px] text-hud md:block">{t.cinema.complete}</span>
              {next && (
                <Link href={href(`/lesson/${next.id}`)} onClick={onClose} className="flex h-10 min-w-0 items-center gap-1.5 rounded-sm bg-hud px-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-ink)]">
                  <span className="shrink-0">{t.cinema.nextLesson}</span>
                  <span className="hidden max-w-64 truncate normal-case tracking-normal sm:block">{next.title}</span>
                  <SkipForward className="size-3.5 shrink-0" />
                </Link>
              )}
            </div>
          ) : (
            <span className="hud-label hidden text-[9.5px] md:block">{t.cinema.hint}</span>
          )}
        </div>
      </motion.div>

      {/* Title card */}
      <AnimatePresence>
        {intro && (
          <motion.div
            className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden bg-[#03070c] px-6 text-center"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: "easeInOut" }}
            onClick={() => setIntro(false)}
          >
            <motion.div initial={{ opacity: 0, letterSpacing: "0.5em" }} animate={{ opacity: 1, letterSpacing: "0.28em" }} transition={{ duration: 1.2 }} className="hud-label text-[11px] text-hud">
              {t.cinema.module(pad2(module.order), module.title)}
            </motion.div>
            <motion.h2 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.2 }} className="mt-4 max-w-5xl text-balance text-3xl font-semibold tracking-tight sm:text-5xl lg:text-6xl short:mt-2 short:text-3xl">
              {lesson.title}
            </motion.h2>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9, delay: 0.6 }} className="mt-4 max-w-xl text-base text-white/70 sm:text-lg">
              {lesson.hook}
            </motion.p>
            <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 2.2, ease: "easeInOut" }} className="mt-8 h-px w-48 short:mt-4 origin-left bg-hud shadow-[0_0_10px_var(--accent)]" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

function MetricChips({ defs, values }: { defs: MetricDef[]; values: Record<string, number> }) {
  return (
    <div className="order-3 flex w-full min-w-0 gap-1.5 overflow-x-auto lg:order-2 lg:w-auto lg:gap-2 max-lg:short:hidden">
      {defs.map((d) => {
        const v = values[d.key] ?? 0;
        return (
          <div key={d.key} className="min-w-[84px] flex-1 rounded-sm border border-white/10 bg-black/45 px-2 py-1 lg:min-w-[92px] lg:px-2.5 lg:py-1.5 backdrop-blur">
            <div className="hud-label truncate text-[8.5px]">{d.label}</div>
            <motion.div key={v} initial={{ opacity: 0.3 }} animate={{ opacity: 1 }} className="font-mono text-[15px] font-semibold tabular-nums" style={{ color: TONE[metricTone(d, v)] }}>
              {formatMetric(v, d.format)}
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}

function CineButton({ label, onClick, disabled, primary, children }: { label: string; onClick: () => void; disabled?: boolean; primary?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "grid size-9 place-items-center rounded-sm border border-white/15 bg-black/40 backdrop-blur transition-colors hover:border-hud hover:text-hud disabled:pointer-events-none disabled:opacity-30",
        primary && "size-10 border-hud bg-hud text-[var(--accent-ink)] hover:text-[var(--accent-ink)] shadow-[0_0_16px_var(--accent)]",
      )}
    >
      {children}
    </button>
  );
}
