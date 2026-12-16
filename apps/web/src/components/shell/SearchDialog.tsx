"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Lightbulb, ListOrdered, Loader2 } from "lucide-react";
import type { ModuleWithLessons, SearchHit } from "@atlas/content";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { searchLessons } from "@/lib/api";
import { useAppPathname, useI18n } from "@/i18n/client";

const ICON = { lesson: BookOpen, concept: Lightbulb, step: ListOrdered } as const;

export function SearchDialog({ open, onOpenChange, modules }: { open: boolean; onOpenChange: (o: boolean) => void; modules: ModuleWithLessons[] }) {
  const router = useRouter();
  const pathname = useAppPathname();
  const { t, locale, href } = useI18n();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setLoading(true);
      searchLessons(term, locale, ctrl.signal)
        .then(setHits)
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 160);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, locale]);

  const suggestions = useMemo(() => modules.flatMap((m) => m.lessons).filter((l) => l.status === "full"), [modules]);

  const go = (lessonId: string, step: number) => {
    onOpenChange(false);
    setQ("");
    const target = `/lesson/${lessonId}`;
    if (pathname === target) window.location.replace(`#${step + 1}`);
    else router.push(step > 0 ? `${href(target)}#${step + 1}` : href(target));
  };

  const shown = q.trim().length < 2 ? [] : hits;
  const grouped = (["lesson", "concept", "step"] as const)
    .map((kind) => ({ kind, items: shown.filter((h) => h.kind === kind) }))
    .filter((g) => g.items.length);

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title={t.search.title} description={t.search.description}>
      <Command shouldFilter={false}>
      <CommandInput placeholder={t.search.placeholder} value={q} onValueChange={setQ} />
      <CommandList className="max-h-[60vh]">
        {q.trim().length < 2 ? (
          <CommandGroup heading={t.search.suggestions}>
            {suggestions.map((l) => (
              <CommandItem key={l.id} value={l.id} onSelect={() => go(l.id, 0)}>
                <BookOpen />
                <span className="flex-1 truncate">{l.title}</span>
                <span className="text-xs text-muted-foreground">{t.difficulty[l.difficulty]}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : (
          <>
            {!loading && hits.length === 0 && <CommandEmpty>{t.search.noMatch(q)}</CommandEmpty>}
            {loading && hits.length === 0 && (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> {t.search.searching}</div>
            )}
            {grouped.map((g) => (
              <CommandGroup key={g.kind} heading={t.search.groups[g.kind]}>
                {g.items.map((h, i) => {
                  const Icon = ICON[h.kind];
                  return (
                    <CommandItem key={`${h.lessonId}-${h.kind}-${h.step}-${i}`} value={`${h.lessonId}-${h.kind}-${h.step}-${i}`} onSelect={() => go(h.lessonId, h.step)}>
                      <Icon />
                      <div className="min-w-0 flex-1">
                        <div className="truncate">{h.kind === "step" ? h.text.split(" — ")[0] : h.text}</div>
                        <div className="truncate text-[11px] text-muted-foreground">
                          {h.kind === "lesson" ? (modules.find((m) => m.id === h.module)?.title ?? h.module) : h.kind === "step" ? `${t.search.stepOf(h.lessonTitle, h.step + 1)} — ${h.text.split(" — ")[1] ?? ""}` : h.lessonTitle}
                        </div>
                      </div>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ))}
          </>
        )}
      </CommandList>
      </Command>
    </CommandDialog>
  );
}
