# Sthāpatya

A visual, animated encyclopedia of software & system architectures. Every concept is an isometric diagram you step through.

```
apps/web         Next.js 16 (App Router, Cache Components) · shadcn/ui (Base UI) · Tailwind v4 · Motion
apps/api         NestJS 11 · Prisma 6 + libSQL driver adapter → Turso (or a local file)
packages/content Lesson JSON format, 12 modules, 68 animated lessons, validator
```

## Run

```bash
npm install
npm run db:setup        # apply schema + seed lessons (local file apps/api/prisma/dev.db)
npm run dev             # API :4000 + web :3000
```

### Turso
Set in `apps/api/.env`:
```
TURSO_DATABASE_URL=libsql://<db>-<org>.turso.io
TURSO_AUTH_TOKEN=<token>
```
then `npm run db:setup`. (`db:push` renders the Prisma schema to SQL with `prisma migrate diff` and applies it through libSQL, idempotently.)

## API
| Method | Path | |
|---|---|---|
| GET | `/modules` | modules + lesson summaries (with thumbnail step) |
| GET | `/lessons?module=&difficulty=` | lesson summaries |
| GET | `/lessons/:id` | full lesson JSON + module, position, prev/next |
| GET | `/search?q=` | hits across titles, concepts, step captions |
| GET/PUT | `/progress/:clientId[/:lessonId]` | anonymous progress sync (localStorage is primary) |

## Adding a lesson
Lessons follow `Lesson` in `packages/content/src/types.ts`:
`{ id, module, title, hook, difficulty, minutes, concepts, status, metrics, steps: [{ label, caption, components, flows, metrics, infoCard? }] }`.
Components sit on an isometric grid (`pos: [gx, gy]`); the renderer animates differences between steps.
Add the file, register it in `packages/content/src/index.ts`, then `npm run validate -w @atlas/content && npm run db:seed`.

Routes: `/` World Map · `/lesson/:id#<step>` · `/compare?a=&b=`. Keys: ← → step, space play/pause, ⌘K search.
# sthapatya
