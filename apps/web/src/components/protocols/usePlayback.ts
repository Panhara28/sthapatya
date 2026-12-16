"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Pos, Timeline } from "./model";

export const SPEEDS = [0.5, 1, 2] as const;
export type Speed = (typeof SPEEDS)[number];

/**
 * requestAnimationFrame-driven playback over a protocol timeline.
 * Autoplay runs to the end; `stopAt` makes it pause at the end of a given segment (STEP).
 */
export function usePlayback(tl: Timeline) {
  const last = tl.segs.length - 1;
  const [pos, setPos] = useState<Pos>({ seg: 0, t: 0 });
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const stopAt = useRef<number | null>(null);
  // Mirrors `pos` for the animation loop; every write goes through jump() or tick().
  const posRef = useRef(pos);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(100, now - prev); // tab switches shouldn't teleport packets
      prev = now;
      let { seg, t } = posRef.current;
      t += (dt * speed) / tl.segs[seg].dur;
      while (t >= 1) {
        if (seg === last || seg === stopAt.current) {
          t = 1;
          stopAt.current = null;
          setPlaying(false);
          break;
        }
        seg += 1;
        t -= 1;
      }
      const next = { seg, t };
      posRef.current = next;
      setPos(next);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, tl, last]);

  const step = tl.segs[pos.seg].step;
  const finished = pos.seg === last && pos.t >= 1;
  const stepDone = pos.seg === tl.stepEnd[step] && pos.t >= 1;

  const jump = useCallback((p: Pos) => { posRef.current = p; setPos(p); }, []);

  /** Jump to the start of step i; optionally play just that step. */
  const goStep = useCallback(
    (i: number, autoplay = true) => {
      const s = Math.max(0, Math.min(tl.stepStart.length - 1, i));
      jump({ seg: tl.stepStart[s], t: 0 });
      stopAt.current = autoplay ? tl.stepEnd[s] : null;
      setPlaying(autoplay);
    },
    [tl, jump],
  );

  const play = useCallback(() => {
    if (finished) jump({ seg: 0, t: 0 });
    stopAt.current = null;
    setPlaying(true);
  }, [finished, jump]);

  const pause = useCallback(() => { stopAt.current = null; setPlaying(false); }, []);

  /** STEP ›: finish the current step and pause; at a step boundary, play the next one. */
  const stepForward = useCallback(() => {
    if (finished) return;
    if (stepDone) return goStep(step + 1);
    stopAt.current = tl.stepEnd[step];
    setPlaying(true);
  }, [finished, stepDone, step, tl, goStep]);

  const reset = useCallback(() => { stopAt.current = null; setPlaying(false); jump({ seg: 0, t: 0 }); }, [jump]);

  const cycleSpeed = useCallback(() => setSpeed((s) => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length]), []);

  return { pos, playing, speed, step, finished, stepDone, goStep, play, pause, stepForward, reset, cycleSpeed };
}
