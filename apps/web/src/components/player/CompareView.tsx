"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import type { ModuleWithLessons } from "@atlas/content";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getLesson, type LessonResponse } from "@/lib/api";
import { LessonPlayer } from "./LessonPlayer";
import { useI18n } from "@/i18n/client";

function useLesson(id: string) {
  const { locale } = useI18n();
  const [state, setState] = useState<{ id: string; data: LessonResponse | null; error: string | null } | null>(null);
  useEffect(() => {
    let cancelled = false;
    getLesson(id, locale)
      .then((data) => !cancelled && setState({ id, data, error: null }))
      .catch((e: Error) => !cancelled && setState({ id, data: null, error: e.message }));
    return () => {
      cancelled = true;
    };
  }, [id, locale]);
  // Ignore results that belong to a previously selected lesson.
  const current = state?.id === id ? state : null;
  return { data: current?.data ?? null, error: current?.error ?? null };
}

function Side({ id, onChange, modules, label }: { id: string; onChange: (id: string) => void; modules: ModuleWithLessons[]; label: string }) {
  const { data, error } = useLesson(id);
  const items = Object.fromEntries(modules.flatMap((m) => m.lessons.map((l) => [l.id, l.title])));
  return (
    <div className="min-w-0 space-y-3">
      <Select items={items} value={id} onValueChange={(v) => v && onChange(v as string)}>
        <SelectTrigger className="w-full rounded-sm bg-panel font-mono text-xs" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-80">
          {modules.map((m) => (
            <SelectGroup key={m.id}>
              <SelectLabel>{m.title}</SelectLabel>
              {m.lessons.map((l) => (
                <SelectItem key={l.id} value={l.id}>
                  {l.title}
                  {l.status === "full" ? " ★" : ""}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
      {error && <p className="rounded-sm border border-destructive/40 p-4 text-sm text-destructive">{error}</p>}
      {!data && !error && (
        <div className="grid aspect-[16/9] place-items-center rounded-sm border bg-scene"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
      )}
      {data && <LessonPlayer key={data.lesson.id} data={data} compact />}
    </div>
  );
}

export function CompareView({ modules }: { modules: ModuleWithLessons[] }) {
  const params = useSearchParams();
  const [a, setA] = useState(params.get("a") ?? "vertical-vs-horizontal-scaling");
  const [b, setB] = useState(params.get("b") ?? "microservices");
  const { t, href } = useI18n();

  useEffect(() => {
    window.history.replaceState(window.history.state, "", `${href("/compare")}?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`);
  }, [a, b, href]);

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <p className="hud-label"><span className="text-hud">{"//"}</span> {t.compare.eyebrow}</p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {t.compare.headline[0]}<span className="text-hud">{t.compare.headline[1]}</span>{t.compare.headline[2]}
        </h1>
        <p className="text-sm text-muted-foreground">{t.compare.intro}</p>
      </header>
      <div className="grid gap-6 md:grid-cols-2">
        <Side id={a} onChange={setA} modules={modules} label={t.compare.left} />
        <Side id={b} onChange={setB} modules={modules} label={t.compare.right} />
      </div>
    </div>
  );
}
