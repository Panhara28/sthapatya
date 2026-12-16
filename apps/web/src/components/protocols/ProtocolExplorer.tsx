"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, Clapperboard, Network, Pause, Play, RotateCcw, RotateCw, Workflow, X } from "lucide-react";
import type { PacketKind, ProtocolCategory, ProtocolSpec } from "@atlas/content";
import type { LessonResponse } from "@/lib/api";
import { recordStep, useProgress } from "@/lib/progress";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/client";
import { KINDS, KIND_COLOR, buildTimeline, loggedCount, pad2 } from "./model";
import { usePlayback } from "./usePlayback";
import { NetworkView } from "./NetworkView";
import { SequenceView } from "./SequenceView";
import { PacketLog } from "./PacketLog";

export interface ProtocolSummary {
  id: string;
  name: string;
  fullName: string;
  category: ProtocolCategory;
}

type Cat = "all" | ProtocolCategory;
const CATS: Cat[] = ["all", "core", "application", "security"];

function readHashStep(total: number): number | null {
  const m = window.location.hash.match(/^#(\d+)$/);
  if (!m) return null;
  const n = Number(m[1]) - 1;
  return n >= 0 && n < total ? n : null;
}

export function ProtocolExplorer({ data, protocols }: { data: LessonResponse; protocols: ProtocolSummary[] }) {
  const { t, href } = useI18n();
  const tp = t.protocols;
  const { lesson, module } = data;
  const spec = lesson.protocol as ProtocolSpec;
  const total = lesson.steps.length;
  const reduceMotion = useReducedMotion();
  const progress = useProgress();

  const tl = useMemo(() => buildTimeline(spec), [spec]);
  const pb = usePlayback(tl);
  const { pos, playing, step, finished, goStep, play, pause, stepForward, reset, cycleSpeed, speed } = pb;
  const seg = tl.segs[pos.seg];
  const [view, setView] = useState<"network" | "sequence">("network");
  const [cinema, setCinema] = useState(false);
  const stepItems = useMemo(() => lesson.steps.map((s, i) => ({ label: s.label, sub: spec.steps[i].subtitle })), [lesson.steps, spec.steps]);

  // Log is derived from the position, so jumping backwards rebuilds it exactly.
  const count = loggedCount(tl, pos);
  const logged = useMemo(() => tl.packets.slice(0, count), [tl, count]);
  const inFlight = seg.packet && pos.t > 0 && pos.t < 1 ? pos.t : null;

  // Start: #n from the URL (search results), else autoplay unless reduced motion.
  // The hash is read once per lesson: StrictMode re-runs effects after the URL sync below rewrote it.
  const started = useRef(false);
  const initialHash = useRef<{ lesson: string; step: number | null } | null>(null);
  useEffect(() => {
    if (initialHash.current?.lesson !== lesson.id) initialHash.current = { lesson: lesson.id, step: readHashStep(total) };
    const fromHash = initialHash.current.step;
    started.current = true;
    if (fromHash !== null) goStep(fromHash, !reduceMotion);
    else if (!reduceMotion) play();
    const onHash = () => { const s = readHashStep(total); if (s !== null) goStep(s); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id]);

  // Progress: visiting a step marks it seen; only playing to the very end completes.
  useEffect(() => {
    if (!started.current) return;
    recordStep(lesson.id, step, total, false);
    const url = `${window.location.pathname}${window.location.search}#${step + 1}`;
    window.history.replaceState(window.history.state, "", url);
  }, [lesson.id, step, total]);
  useEffect(() => {
    if (finished) recordStep(lesson.id, total - 1, total, true);
  }, [finished, lesson.id, total]);

  const toggle = useCallback(() => (playing ? pause() : play()), [playing, pause, play]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, [role=dialog], [contenteditable=true]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") { e.preventDefault(); if (step < total - 1) goStep(step + 1); else stepForward(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); goStep(step - 1); }
      else if (e.key === " " && !el?.closest("button, a")) { e.preventDefault(); toggle(); }
      else if (e.key.toLowerCase() === "f") { e.preventDefault(); setCinema((c) => !c); }
      else if (e.key === "Escape" && cinema) setCinema(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, total, goStep, stepForward, toggle, cinema]);

  const done = protocols.filter((p) => progress[p.id]?.completed).length;
  const pct = protocols.length ? Math.round((done / protocols.length) * 100) : 0;
  const detail = spec.steps[step];
  const cur = lesson.steps[step];
  const state = finished ? tp.finished : playing ? tp.playing : tp.paused;
  const host = spec.devices.find((d) => d.type === "client")?.id ?? spec.devices[0].id;
  const hostLabel = spec.devices.find((d) => d.id === host)?.label ?? "";
  const wire = seg.packet ?? (seg.type === "hold" ? tl.segs[pos.seg - 1]?.packet ?? null : null);
  const devLabel = (id: string) => spec.devices.find((d) => d.id === id)?.label ?? id;

  // Cinema: fills the leftover height on wide, tall screens; elsewhere the overlay scrolls.
  const sceneH = cinema ? "aspect-[16/9] max-h-[60dvh] xl:tall:aspect-auto xl:tall:h-full xl:tall:max-h-none" : "aspect-[16/9] max-h-[min(46vh,520px)]";

  useEffect(() => {
    if (!cinema) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [cinema]);

  const stage = (
    <section className={cn("hud-panel hud-frame flex min-w-0 flex-col", cinema && "xl:tall:h-full")}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
        <div className="flex rounded-sm border" role="group" aria-label={tp.viewLabel}>
          {(["network", "sequence"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cn("flex items-center gap-1.5 px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] transition-colors", view === v ? "bg-hud text-[var(--bg)]" : "text-muted-foreground hover:text-foreground")}
            >
              {v === "network" ? <Network className="size-3.5" /> : <Workflow className="size-3.5" />}
              {tp[v]}
            </button>
          ))}
        </div>
        <div className="flex min-w-0 items-center gap-2 rounded-sm border bg-scene/85 px-2.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em]" aria-live="polite">
          <span className={cn("size-1.5 shrink-0 rounded-full", playing ? "hud-blink bg-[var(--good)]" : finished ? "bg-[var(--good)]" : "bg-muted-foreground")} />
          <span className="text-muted-foreground">{state}</span>
          <span className="text-muted-foreground/50">|</span>
          <span className="text-hud">{pad2(step + 1)}/{pad2(total)}</span>
          <span className="truncate font-semibold text-foreground">{cur.label}</span>
        </div>
      </div>

      <div className={cn("relative bg-scene", cinema && "xl:tall:min-h-0 xl:tall:flex-1")}>
        {view === "network" ? (
          <NetworkView
            spec={spec}
            seg={seg}
            t={pos.t}
            host={host}
            label={tp.netLabel(spec.name)}
            droppedText={tp.dropped}
            className={cn("mx-auto block w-full", sceneH)}
          />
        ) : (
          <SequenceView
            spec={spec}
            packets={logged}
            current={inFlight}
            stepLabels={lesson.steps.map((s) => s.label)}
            label={tp.seqLabel}
            droppedText={tp.dropped}
            className={cn("flex w-full flex-col", sceneH)}
          />
        )}
        {seg.type === "pause" && (
          <div className="pointer-events-none absolute left-1/2 top-3 z-10 flex -translate-x-1/2 items-center gap-2 rounded-sm border border-[var(--warn)] bg-scene/90 px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--warn)]">
            <span className="hud-blink size-1.5 rounded-full bg-[var(--warn)]" />
            {tp.processing} · {hostLabel}
          </div>
        )}
      </div>

      {/* Transport + legend */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-t px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <CtlButton onClick={() => goStep(step - 1)} label={tp.prevStep} disabled={step === 0 && pos.seg === 0}><ChevronLeft className="size-4" /></CtlButton>
          <CtlButton
            onClick={toggle}
            label={finished ? tp.replay : playing ? tp.pause : tp.play}
            className="min-w-28 justify-center border-hud bg-hud font-semibold text-[var(--bg)] hover:bg-hud/90 hover:text-[var(--bg)]"
          >
            {finished ? <RotateCw className="size-3.5" /> : playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            {finished ? tp.replay : playing ? tp.pause : tp.play}
          </CtlButton>
          <CtlButton onClick={stepForward} label={tp.stepHint} disabled={finished}>{tp.step}<ChevronRight className="size-4" /></CtlButton>
          <CtlButton onClick={reset} label={tp.reset}><RotateCcw className="size-3.5" /></CtlButton>
          <CtlButton onClick={cycleSpeed} label={tp.speed(`${speed}×`)} className="w-12 justify-center tabular-nums">{speed}×</CtlButton>
          <CtlButton onClick={() => setCinema((c) => !c)} label={cinema ? t.cinema.exit : t.player.cinemaHint}>
            {cinema ? <X className="size-3.5" /> : <Clapperboard className="size-3.5" />}
            <span className="hidden sm:inline">{t.player.cinema}</span>
            <kbd className="rounded-sm border border-line-strong px-1 text-[9px]">F</kbd>
          </CtlButton>
        </div>
        <KindLegend kinds={KINDS} labels={tp.kinds} />
      </div>

      <Stepper steps={stepItems} step={step} onStep={goStep} />
    </section>
  );

  const log = (
    <section className="hud-panel min-w-0">
      <header className="flex items-center justify-between gap-2 border-b px-4 py-2.5">
        <PanelTitle>{tp.packetFlow}</PanelTitle>
        <span className="hud-label text-[10px]">{logged.length} / {tl.packets.length}</span>
      </header>
      <PacketLog packets={logged} className={cinema ? "xl:tall:max-h-[22dvh]" : undefined} />
    </section>
  );

  const details = (
    <section className="hud-panel min-w-0">
      <header className="border-b px-4 py-2.5"><PanelTitle>{tp.stepDetails}</PanelTitle></header>
      <div className="space-y-4 p-4">
        <div aria-live="polite">
          <div className="hud-label text-[10.5px] text-hud">{tp.stepOf(step + 1, total)}</div>
          <h2 className="mt-1.5 text-xl font-semibold leading-tight tracking-tight">{cur.label}</h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground">{detail.subtitle}</p>
          <p className="mt-3 text-[14.5px] leading-relaxed">{cur.caption}</p>
        </div>
        {detail.fields.length > 0 && (
          <div>
            <div className="hud-label mb-1.5 text-[10px]">{tp.keyFields}</div>
            <dl className="divide-y divide-line rounded-sm border">
              {detail.fields.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)] gap-3 px-3 py-2">
                  <dt className="text-[12px] text-muted-foreground">{k}</dt>
                  <dd className="font-mono text-[12px] [overflow-wrap:anywhere]">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        <div className="rounded-sm border border-dashed border-line-strong p-3">
          <div className="hud-label text-[10px]">{tp.onTheWire}</div>
          {wire ? (
            <div className="mt-2 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <KindChip kind={wire.lost ? "error" : wire.kind} text={wire.protocol} />
                <span className="text-[13px]">{devLabel(wire.from)} → {devLabel(wire.to)}</span>
                {wire.lost && <span className="font-mono text-[10.5px] font-semibold uppercase text-[var(--pk-error)]">{tp.dropped}</span>}
              </div>
              <div className="font-mono text-[12px] [overflow-wrap:anywhere]">{wire.info}</div>
              <div className="font-mono text-[11px] text-muted-foreground">{wire.srcIp} → {wire.dstIp} · {tp.bytes(wire.size)}</div>
            </div>
          ) : (
            <p className="mt-1.5 text-[13px] text-muted-foreground">{seg.type === "pause" ? tp.processingBody : tp.idle}</p>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2 border-t pt-4">
          <Readout label={tp.protocol} value={spec.name} />
          <Readout label={tp.port} value={spec.port} />
          <Readout label={tp.layer} value={spec.layer} />
        </div>
      </div>
    </section>
  );

  return (
    <div className={cn(cinema ? "fixed inset-0 z-[100] overflow-y-auto overscroll-contain bg-background p-3 sm:p-5 xl:tall:overflow-hidden" : "space-y-5")}>
      {!cinema && (
        <>
          <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <div className="min-w-0 space-y-1.5">
              <nav className="hud-label flex flex-wrap items-center gap-x-2" aria-label={t.player.breadcrumb}>
                <span className="text-hud">{"//"}</span>
                <Link href={`${href("/")}?module=${module.id}`} className="transition-colors hover:text-foreground">
                  {t.player.mod(pad2(module.order))} · {module.title}
                </Link>
              </nav>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-[30px]">
                {tp.title[0]} <em className="font-semibold text-hud">{tp.title[1]}</em>
              </h1>
              <p className="max-w-2xl text-sm text-muted-foreground">{tp.intro}</p>
            </div>
            <div className="w-full max-w-64 space-y-1.5">
              <div className="hud-label flex justify-between text-[10px]"><span>{tp.learningProgress}</span><span className="text-foreground">{pct}%</span></div>
              <div className="h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={protocols.length} aria-valuenow={done} aria-label={tp.learningProgress}>
                <div className="h-full bg-hud transition-[width] duration-500" style={{ width: `${pct}%` }} />
              </div>
              <div className="hud-label text-[10px]">{tp.complete(done, protocols.length)}</div>
            </div>
          </header>
          <ProtocolBar protocols={protocols} currentId={lesson.id} />
        </>
      )}

      <div className={cn("grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px] 2xl:grid-cols-[minmax(0,1fr)_370px]", cinema && "xl:tall:h-full xl:tall:grid-rows-[minmax(0,1fr)_auto]")}>
        <div className={cn("min-w-0 xl:col-start-1 xl:row-start-1", cinema && "xl:tall:min-h-0")}>{stage}</div>
        <div className={cn("min-w-0 xl:col-start-2 xl:row-span-2 xl:row-start-1", cinema && "xl:tall:min-h-0 xl:tall:overflow-y-auto")}>
          <div className="xl:sticky xl:top-6">{details}</div>
        </div>
        <div className="min-w-0 xl:col-start-1 xl:row-start-2">{log}</div>
      </div>
    </div>
  );
}

/* ───────────────────────── pieces ───────────────────────── */

function PanelTitle({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em]">
      <span className="size-1.5 bg-hud shadow-[0_0_6px_var(--accent)]" />
      {children}
    </span>
  );
}

function CtlButton({ onClick, label, disabled, className, children }: { onClick: () => void; label: string; disabled?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn("flex h-8 items-center gap-1.5 rounded-sm border border-line-strong px-2.5 font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:border-hud hover:text-hud disabled:pointer-events-none disabled:opacity-40", className)}
    >
      {children}
    </button>
  );
}

function Readout({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="hud-label text-[9.5px]">{label}</div>
      <div className="mt-0.5 text-[12.5px] font-semibold leading-snug [overflow-wrap:anywhere]">{value}</div>
    </div>
  );
}

function KindChip({ kind, text }: { kind: PacketKind; text: string }) {
  const color = KIND_COLOR[kind];
  return (
    <span className="inline-block rounded-sm border px-1.5 py-px font-mono text-[11px] font-semibold" style={{ color, borderColor: color, background: `color-mix(in srgb, ${color} 12%, transparent)` }}>
      {text}
    </span>
  );
}

function KindLegend({ kinds, labels }: { kinds: PacketKind[]; labels: Record<PacketKind, string> }) {
  return (
    <div className="hud-label flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px]">
      {kinds.map((k) => (
        <span key={k} className="flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: KIND_COLOR[k] }} aria-hidden />
          {labels[k]}
        </span>
      ))}
    </div>
  );
}

/** Numbered lesson path under the scene; click to jump to (and play) a step. */
const Stepper = memo(function Stepper({ steps, step, onStep }: { steps: { label: string; sub: string }[]; step: number; onStep: (i: number) => void }) {
  return (
    <ol className="grid auto-cols-[minmax(150px,1fr)] grid-flow-col gap-px overflow-x-auto border-t bg-line">
      {steps.map((s, i) => {
        const now = i === step;
        return (
          <li key={i} className="bg-panel">
            <button
              type="button"
              onClick={() => onStep(i)}
              aria-current={now ? "step" : undefined}
              className={cn("relative flex h-full w-full items-start gap-2.5 px-3 py-3 text-left transition-colors hover:bg-[var(--accent-bg)]", now && "bg-[var(--accent-bg)]")}
            >
              {now && <span className="absolute inset-x-0 top-0 h-0.5 bg-hud" />}
              <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border font-mono text-[11px]", now ? "border-hud bg-hud text-[var(--bg)]" : i < step ? "border-[var(--good)] text-[var(--good)]" : "border-line-strong text-muted-foreground")}>
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className={cn("block text-[13px] font-semibold leading-snug", now ? "text-hud" : "text-foreground")}>{s.label}</span>
                <span className="mt-0.5 block text-[11.5px] leading-snug text-muted-foreground">{s.sub}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
});

/** Category filter + one chip per protocol (the app sidebar has the full tree). */
function ProtocolBar({ protocols, currentId }: { protocols: ProtocolSummary[]; currentId: string }) {
  const { t, href } = useI18n();
  const tp = t.protocols;
  const progress = useProgress();
  const [cat, setCat] = useState<Cat>("all");
  const shown = protocols.filter((p) => cat === "all" || p.category === cat);

  return (
    <nav className="hud-panel min-w-0" aria-label={tp.panel}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2.5">
        <PanelTitle>{tp.panel}</PanelTitle>
        <div className="flex flex-wrap gap-1" role="group" aria-label={tp.categoriesLabel}>
          {CATS.map((c) => {
            const n = c === "all" ? protocols.length : protocols.filter((p) => p.category === c).length;
            return (
              <button
                key={c}
                type="button"
                aria-pressed={cat === c}
                onClick={() => setCat(c)}
                className={cn("rounded-sm border px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.08em] transition-colors", cat === c ? "border-hud text-hud" : "text-muted-foreground hover:text-foreground")}
              >
                {tp.categories[c]} <span className="tabular-nums opacity-60">{n}</span>
              </button>
            );
          })}
        </div>
      </div>
      <ul className="flex flex-wrap gap-1.5 p-3">
        {shown.map((p) => {
          const pr = progress[p.id];
          const status = pr?.completed ? "completed" : pr ? "inProgress" : "notStarted";
          const dot = status === "completed" ? "bg-[var(--good)]" : status === "inProgress" ? "bg-[var(--warn)]" : "border border-line-strong";
          const selected = p.id === currentId;
          return (
            <li key={p.id}>
              <Link
                href={href(`/lesson/${p.id}`)}
                aria-current={selected ? "page" : undefined}
                title={`${p.fullName} — ${tp[status]}`}
                className={cn("flex items-center gap-2 rounded-sm border px-3 py-1.5 font-mono text-[12.5px] font-semibold transition-colors", selected ? "border-hud bg-[var(--accent-bg)] text-hud" : "border-line hover:border-line-strong hover:bg-panel-2")}
              >
                <span className={cn("size-2 shrink-0 rounded-full", dot)} aria-hidden />
                {p.name}
                <span className="sr-only">({tp[status]})</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
