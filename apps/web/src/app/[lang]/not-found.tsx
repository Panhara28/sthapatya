"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";

export default function NotFound() {
  const { t, href } = useI18n();
  return (
    <div className="mx-auto max-w-md space-y-3 py-24 text-center">
      <p className="hud-label">{t.notFound.eyebrow}</p>
      <p className="hud-glow-text font-mono text-6xl font-semibold text-hud">404</p>
      <p className="text-muted-foreground">{t.notFound.body}</p>
      <Link href={href("/")} className="inline-block rounded-sm border border-hud bg-accent px-4 py-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-hud">
        {t.notFound.back}
      </Link>
    </div>
  );
}
