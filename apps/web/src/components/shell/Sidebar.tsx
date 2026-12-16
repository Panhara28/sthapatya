"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, ChevronRight, CircleDot, Columns2, LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import type { ModuleWithLessons } from "@atlas/content";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useProgress } from "@/lib/progress";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { SearchDialog } from "./SearchDialog";
import { ThemeToggle } from "./ThemeToggle";
import { LanguageSwitch } from "./LanguageSwitch";
import { useAppPathname, useI18n } from "@/i18n/client";

const pad2 = (n: number) => String(n).padStart(2, "0");

const STORAGE_KEY = "atlas.sidebar";

/** Collapse state lives on <html data-sidebar> (set before paint by an inline script in the layout). */
function setCollapsed(collapsed: boolean) {
  const root = document.documentElement;
  if (collapsed) root.dataset.sidebar = "collapsed";
  else delete root.dataset.sidebar;
  try { localStorage.setItem(STORAGE_KEY, collapsed ? "collapsed" : "expanded"); } catch { /* storage unavailable */ }
}
const toggleCollapsed = () => setCollapsed(document.documentElement.dataset.sidebar !== "collapsed");

/** Which modules are expanded in the tree; keeps the current lesson's module open as you navigate. */
function useModuleTree(modules: ModuleWithLessons[]) {
  const pathname = useAppPathname();
  const params = useSearchParams();
  const activeLesson = pathname.startsWith("/lesson/") ? pathname.slice(8) : null;
  const activeModule = modules.find((m) => m.lessons.some((l) => l.id === activeLesson))?.id ?? (pathname === "/" ? params.get("module") : null);

  const [open, setOpen] = useState<Set<string>>(() => new Set(activeModule ? [activeModule] : []));
  const [lastActive, setLastActive] = useState(activeModule);
  if (activeModule !== lastActive) {
    setLastActive(activeModule);
    if (activeModule && !open.has(activeModule)) setOpen(new Set(open).add(activeModule));
  }
  const toggle = (id: string) => {
    const next = new Set(open);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setOpen(next);
  };
  const reveal = (id: string) => { if (!open.has(id)) setOpen(new Set(open).add(id)); };
  return { open, toggle, reveal, activeLesson, activeModule };
}
type ModuleTree = ReturnType<typeof useModuleTree>;

/** Persistent left console: navigation, the full lesson tree and progress. */
export function Sidebar({ modules }: { modules: ModuleWithLessons[] }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const pathname = useAppPathname();
  const { t } = useI18n();
  const desktopTree = useModuleTree(modules);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch((s) => !s);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b" && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const lesson = pathname.startsWith("/lesson/") ? pathname.slice(8) : null;
  const title = lesson ? modules.flatMap((m) => m.lessons).find((l) => l.id === lesson)?.title : pathname === "/compare" ? t.nav.compare : t.nav.overview;

  return (
    <>
      {/* Desktop rail */}
      <aside
        data-rail
        className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col overflow-hidden border-r bg-panel/70 backdrop-blur-md transition-[width] duration-200 ease-out lg:flex collapsed:w-14"
      >
        <div className="flex h-full min-h-0 w-[264px] flex-col collapsed:hidden">
          <SidebarBody modules={modules} tree={desktopTree} onSearch={() => setSearch(true)} collapsible />
        </div>
        <div className="hidden h-full min-h-0 w-14 flex-col collapsed:flex">
          <SidebarRail
            modules={modules}
            tree={desktopTree}
            onSearch={() => setSearch(true)}
            onModule={(id) => { desktopTree.reveal(id); setCollapsed(false); }}
          />
        </div>
      </aside>

      {/* Mobile header */}
      <div className="sticky top-0 z-40 flex h-12 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-md lg:hidden">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <button type="button" aria-label={t.nav.openNav} onClick={() => setMobileOpen(true)} className="grid size-8 place-items-center rounded-sm border border-line-strong">
            <Menu className="size-4" />
          </button>
          <SheetContent side="left" className="w-[86vw] max-w-[300px] gap-0 p-0" showCloseButton={false}>
            <SheetTitle className="sr-only">{t.nav.navigation}</SheetTitle>
            <SheetDescription className="sr-only">{t.nav.modulesAndLessons}</SheetDescription>
            <MobileBody modules={modules} onSearch={() => { setMobileOpen(false); setSearch(true); }} onNavigate={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>
        <span className="hud-label min-w-0 flex-1 truncate text-foreground">{title}</span>
        <LanguageSwitch compact />
        <button type="button" aria-label={t.nav.searchShort} onClick={() => setSearch(true)} className="grid size-8 place-items-center rounded-sm border border-line-strong">
          <Search className="size-4" />
        </button>
      </div>

      <SearchDialog open={search} onOpenChange={setSearch} modules={modules} />
    </>
  );
}

function MobileBody(props: { modules: ModuleWithLessons[]; onSearch: () => void; onNavigate: () => void }) {
  const tree = useModuleTree(props.modules);
  return <SidebarBody {...props} tree={tree} />;
}

function SidebarBody({ modules, tree, onSearch, onNavigate, collapsible = false }: {
  modules: ModuleWithLessons[];
  tree: ModuleTree;
  onSearch: () => void;
  onNavigate?: () => void;
  collapsible?: boolean;
}) {
  const pathname = useAppPathname();
  const { t, href } = useI18n();
  const progress = useProgress();
  const all = modules.flatMap((m) => m.lessons);
  const done = all.filter((l) => progress[l.id]?.completed).length;
  const { open, toggle, activeLesson, activeModule } = tree;

  const nav = [
    { href: href("/"), label: t.nav.overview, icon: LayoutDashboard, active: pathname === "/" },
    { href: href("/compare"), label: t.nav.compare, icon: Columns2, active: pathname === "/compare" },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b pl-4 pr-2">
        <Logo className="flex-1" />
        {collapsible && (
          <RailButton label={t.nav.collapse} kbd="⌘B" onClick={() => setCollapsed(true)} side="bottom" small>
            <PanelLeftClose className="size-4" />
          </RailButton>
        )}
      </div>

      <div className="space-y-1 border-b p-3">
        <button
          type="button"
          onClick={onSearch}
          className="mb-2 flex h-8 w-full items-center gap-2 rounded-sm border border-line-strong bg-scene/60 px-2.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-hud hover:text-foreground"
        >
          <Search className="size-3.5" />
          <span className="flex-1 text-left">{t.nav.search}</span>
          <kbd className="rounded-sm border border-line-strong px-1 text-[9.5px]">⌘K</kbd>
        </button>
        {nav.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-2.5 rounded-sm border-l-2 border-transparent px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
              n.active && "border-l-hud bg-accent text-hud",
            )}
          >
            <n.icon className="size-3.5" />
            {n.label}
          </Link>
        ))}
      </div>

      <div className="hud-label flex items-center justify-between px-4 pb-1.5 pt-3 text-[9.5px]">
        <span>{t.nav.modules}</span>
        <span className="tabular-nums">{modules.length}</span>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 [scrollbar-width:thin]" aria-label={t.nav.modulesAndLessons}>
        {modules.length === 0 && <p className="p-3 text-xs text-muted-foreground">{t.nav.loadFailed}</p>}
        {modules.map((m) => {
          const isOpen = open.has(m.id);
          const mDone = m.lessons.filter((l) => progress[l.id]?.completed).length;
          return (
            <section key={m.id}>
              <button
                type="button"
                onClick={() => toggle(m.id)}
                aria-expanded={isOpen}
                className={cn("group flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left hover:bg-accent", activeModule === m.id && "text-foreground")}
              >
                <ChevronRight className={cn("size-3 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-90")} />
                <span className="font-mono text-[10px] tabular-nums" style={{ color: m.color }}>{pad2(m.order)}</span>
                <span className="flex-1 truncate text-[12.5px] font-medium">{m.title}</span>
                <span className="font-mono text-[9.5px] tabular-nums text-muted-foreground">{mDone}/{m.lessons.length}</span>
              </button>
              {isOpen && (
                <ul className="mb-1 ml-[15px] border-l border-line-strong py-0.5">
                  {m.lessons.map((l) => {
                    const p = progress[l.id];
                    const active = activeLesson === l.id;
                    return (
                      <li key={l.id}>
                        <Link
                          href={href(`/lesson/${l.id}`)}
                          onClick={onNavigate}
                          className={cn(
                            "relative -ml-px flex items-center gap-2 border-l py-1 pl-3 pr-2 text-[12px] transition-colors hover:text-foreground",
                            active ? "border-l-hud bg-accent font-medium text-hud" : "border-l-transparent text-muted-foreground",
                          )}
                        >
                          <span className="flex-1 truncate">{l.title}</span>
                          {p?.completed ? (
                            <Check className="size-3 shrink-0 text-[var(--good)]" strokeWidth={3} />
                          ) : p ? (
                            <CircleDot className="size-3 shrink-0 text-hud" />
                          ) : l.status === "full" ? (
                            <span className="size-1.5 shrink-0 bg-hud" title={t.nav.fullLesson} />
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </nav>

      <div className="shrink-0 space-y-2 border-t p-3">
        <div className="flex items-center justify-between">
          <span className="hud-label text-[9.5px]">{t.nav.completion}</span>
          <span className="font-mono text-[11px] tabular-nums"><span className="text-hud">{done}</span><span className="text-muted-foreground">/{all.length}</span></span>
        </div>
        <div className="relative h-1 bg-line-strong">
          <div className="absolute inset-y-0 left-0 bg-hud shadow-[0_0_8px_var(--accent)]" style={{ width: `${all.length ? (done / all.length) * 100 : 0}%` }} />
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="hud-label flex items-center gap-1.5 text-[9.5px]"><span className="size-1.5 rounded-full bg-[var(--good)]" />{t.nav.online}</span>
          <div className="flex items-center gap-2">
            <LanguageSwitch />
            <ThemeToggle />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Small icon button with a tooltip, used across the collapsed rail. */
function RailButton({ label, kbd, onClick, href, active, small, side = "right", children }: {
  label: string;
  kbd?: string;
  onClick?: () => void;
  href?: string;
  active?: boolean;
  small?: boolean;
  side?: "right" | "bottom";
  children: React.ReactNode;
}) {
  const cls = cn(
    "grid size-9 shrink-0 place-items-center rounded-sm border border-transparent text-muted-foreground transition-colors hover:border-line-strong hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]",
    active && "border-hud/60 bg-accent text-hud",
    small && "size-8",
  );
  return (
    <Tooltip>
      <TooltipTrigger
        render={href ? <Link href={href} aria-label={label} className={cls} /> : <button type="button" aria-label={label} onClick={onClick} className={cls} />}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side={side} sideOffset={8} className="font-mono text-[11px]">
        {label}
        {kbd && <kbd className="ml-2 opacity-60">{kbd}</kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

/** Collapsed desktop rail: icons, module badges and progress in 56px. */
function SidebarRail({ modules, tree, onSearch, onModule }: {
  modules: ModuleWithLessons[];
  tree: ModuleTree;
  onSearch: () => void;
  onModule: (id: string) => void;
}) {
  const pathname = useAppPathname();
  const { t, href } = useI18n();
  const progress = useProgress();
  const all = modules.flatMap((m) => m.lessons);
  const done = all.filter((l) => progress[l.id]?.completed).length;
  const pct = all.length ? done / all.length : 0;

  return (
    <div className="flex h-full min-h-0 flex-col items-center">
      <div className="flex h-14 w-full shrink-0 items-center justify-center border-b">
        <Logo compact />
      </div>

      <div className="flex w-full flex-col items-center gap-1 border-b py-2.5">
        <RailButton label={t.nav.expand} kbd="⌘B" onClick={() => setCollapsed(false)}>
          <PanelLeftOpen className="size-4" />
        </RailButton>
        <RailButton label={t.nav.searchShort} kbd="⌘K" onClick={onSearch}>
          <Search className="size-4" />
        </RailButton>
        <RailButton label={t.nav.overview} href={href("/")} active={pathname === "/"}>
          <LayoutDashboard className="size-4" />
        </RailButton>
        <RailButton label={t.nav.compare} href={href("/compare")} active={pathname === "/compare"}>
          <Columns2 className="size-4" />
        </RailButton>
      </div>

      <nav className="flex min-h-0 w-full flex-1 flex-col items-center gap-0.5 overflow-y-auto py-2 [scrollbar-width:none]" aria-label={t.nav.modules}>
        {modules.map((m) => {
          const mDone = m.lessons.filter((l) => progress[l.id]?.completed).length;
          const active = tree.activeModule === m.id;
          return (
            <RailButton key={m.id} label={`${m.title} · ${mDone}/${m.lessons.length}`} onClick={() => onModule(m.id)} active={active} small>
              <span className="relative font-mono text-[11px] font-semibold tabular-nums" style={{ color: active ? undefined : m.color }}>
                {pad2(m.order)}
                {mDone === m.lessons.length && m.lessons.length > 0 && (
                  <span className="absolute -right-2 -top-1 size-1.5 rounded-full bg-[var(--good)]" />
                )}
              </span>
            </RailButton>
          );
        })}
      </nav>

      <div className="flex w-full shrink-0 flex-col items-center gap-2 border-t py-3">
        <Tooltip>
          <TooltipTrigger render={<div className="flex flex-col items-center gap-1.5" />}>
            <div className="relative h-10 w-1 bg-line-strong" aria-hidden>
              <div className="absolute inset-x-0 bottom-0 bg-hud shadow-[0_0_8px_var(--accent)]" style={{ height: `${pct * 100}%` }} />
            </div>
            <span className="font-mono text-[9.5px] tabular-nums text-hud">{Math.round(pct * 100)}%</span>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8} className="font-mono text-[11px]">{t.nav.completion} · {done}/{all.length}</TooltipContent>
        </Tooltip>
        <LanguageSwitch compact />
        <ThemeToggle />
      </div>
    </div>
  );
}

/** Static placeholder while the module list streams in. */
export function SidebarFallback() {
  return (
    <>
      <aside data-rail className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col overflow-hidden border-r bg-panel/70 lg:flex collapsed:w-14">
        <div className="flex h-14 items-center border-b px-4 collapsed:justify-center collapsed:px-0"><Logo compact /></div>
        <div className="space-y-2 p-3">
          {Array.from({ length: 10 }, (_, i) => <div key={i} className="h-6 animate-pulse rounded-sm bg-muted" />)}
        </div>
      </aside>
      <div className="sticky top-0 z-40 flex h-12 items-center border-b bg-background/85 px-3 lg:hidden"><Logo /></div>
    </>
  );
}
