import { getT } from "@/lib/locale";

export async function ApiDown() {
  const t = await getT();
  return (
    <div className="mx-auto max-w-lg space-y-3 hud-panel hud-frame rounded-sm p-8 text-center">
      <p className="font-mono text-sm font-semibold uppercase tracking-[0.14em] text-[var(--bad)]">{t.apiDown.title}</p>
      <p className="text-sm text-muted-foreground">
        {t.apiDown.body[0]}<code className="rounded bg-muted px-1.5 py-0.5">npm run dev</code>{t.apiDown.body[1]}
        <code className="rounded bg-muted px-1.5 py-0.5">npm run db:setup</code>{t.apiDown.body[2]}
      </p>
    </div>
  );
}
