"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Step } from "@atlas/content";
import { Scene } from "@/components/scene/Scene";
import { lessonBounds } from "@/components/scene/iso";

/** Mini animated scene, only mounted while on screen to keep the map light. */
export function LessonThumb({ step, title }: { step: Step; title: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const bounds = useMemo(() => lessonBounds([step], 18), [step]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="aspect-[16/9] w-full bg-scene">
      {visible && <Scene step={step} bounds={bounds} mini className="block size-full" title={title} />}
    </div>
  );
}
