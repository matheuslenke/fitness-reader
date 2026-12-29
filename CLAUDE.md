# CLAUDE.md

Workout tracker (PWA-style, mobile-first, pt-BR) at https://treinos.prontera.tech: today's workout, check-in calendar, load progress and training plans. Anyone can sign up; each account registers its own plans, mostly through the MCP server at `/mcp`.

## Commands

```bash
npm ci            # Install
npm run dev       # Vite dev server (port 5173)
npm test          # Logic tests in tests/ (node:test, modules loaded through Vite)
npm run build     # Type check (app and MCP server) + production build
npm run build:mcp # Bundle the MCP server into dist-mcp/server.js
npm run models3d  # Download all 3D models (300 MB, needed only to open them in dev)
npm run preview   # Preview the production build
node --test tests/checkins.test.mjs   # One test file
```

There is no linter and there are no component tests: check UI changes in a browser at phone width.

`npm run dev` needs `.env.development.local` (copy `.env.development.local.example`) with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`; without it the login screen only shows a configuration error. `npm test` and `npm run build` need no variables.

## Publishing: always merge and deploy

This is the owner's personal app. When a change is finished and `npm test` and `npm run build` pass, always do all of this without asking for confirmation:

1. Commit, merge into `main` and push to `origin`. Do not leave work on a branch or open a pull request.
2. Deploy with the Dokploy API (`compose.deploy`); the push alone does not deploy. The compose id is in `/home/dev/AGENTS.md`.
3. Check that https://treinos.prontera.tech serves the new version.

A change that only touches documentation does not alter the app, so it skips steps 2 and 3. `/home/dev/AGENTS.md` exists only on the owner's server: in an environment without it (such as a cloud session), push to `main` and say plainly that the deploy is still pending.

This replaces, for this project only, the "confirm before every push and deploy" rule in `/home/dev/AGENTS.md`. Its other rules still apply, including the `pg_dump` before a deploy with a new migration. This repository is public: never commit secrets, exported snapshots or workout history. Bundled plans in `imports/` are public too: leave the personal fields of `metadata.questionnaireContext` (weight, age, health) empty in new ones.

## Tech Stack

- **React 18** with TypeScript (strict mode: `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`)
- **Vite 5** for build/dev server
- **Tailwind CSS 3** with `tw-` prefix on all utilities (configured in `tailwind.config.js`)
- **No routing library** — hash routes in `src/lib/router.ts` (`#/hoje`, `#/calendario/<dia>`, `#/sessao/<id>`...)
- **No state management library** — one snapshot per user, held by `useSyncedSnapshot`
- **Supabase** (Auth + PostgREST), self-hosted with Docker Compose on Dokploy: see `docs/self-hosting.md`
- **three.js** for the 3D exercise player
- **Motion** (`motion/react`, the current name of Framer Motion) for animations
- **MCP server** in `mcp/` (`@modelcontextprotocol/server` v2, zod): a separate Node service that reuses `src/lib`

## Architecture

### Data flow

The whole user state is one row in `fitness_app_state` (`AppSnapshot`). `src/lib/useSyncedSnapshot.ts` loads it and exposes `mutate(update)`: the edit applies immediately, is kept in localStorage while unsent, and is written in the background with retries. If loading fails, show the error screen; never fall back to an empty snapshot, because the next write would erase the user's data. Writes only succeed on the version they were based on. If the account changed meanwhile (another device or the AI), `src/lib/merge.ts` joins both sides; only when both changed the same thing, or unsent edits from an earlier visit meet a newer version, the user picks one (`conflict` phase).

Every read and write goes through `ensureAppSnapshot`. When adding a field:

- In `Profile`: also copy it in `ensureProfileExtras`, which drops fields it does not know.
- At the top level of `AppSnapshot`: also return it from `ensureAppSnapshot`, add a column in a new file in `supabase/migrations/`, and map it in `src/lib/supabaseAppState.ts`. Never edit a migration that was already applied.
- Data already saved lacks the field, so make it optional or give it a default.

`src/TrainingApp.tsx` owns the snapshot, overlays and toasts, and passes data and callbacks to pages. State transitions are pure functions in `src/lib/storage.ts`; derived data (check-ins, rotation, streak, load history) is in `src/lib/checkins.ts`.

### Domain model

- **Plano** (`PlanTemplate`) — blueprint with workouts A, B, C...
- **Ciclo** (`Series` in code) — dated copy of a plan with its own exercises and load history. Only one is active. In the UI "série" always means a set, never a `Series`.
- **Treino** (`Session`) — one workout. Each set has reps, load and a done flag; exercise load and status are derived by `updateSessionSets`.
- **Conta** — accounts from the sign-up form have `templateLibrary.bundledPlans: false`: they start empty and never receive the bundled plans, which are the owner's.
- **Check-in** — a day with a finished session. The day is when it *started*, in the device's time zone. `manual: true` marks check-ins added by hand, with no exercises.

### Files

| Path | Role |
|------|------|
| `src/App.tsx` | Session: login and sign-up (`AuthScreen`), AI consent (`AuthorizeScreen`, at `/autorizar`) or the app |
| `mcp/tools.ts` | The tools the AI can call; `mcp/plans.ts` converts and validates plans; `mcp/server.ts` is HTTP and auth |
| `src/pages/` | Hoje, Calendário, Evolução, Planos, exercícios (3D search), treino (plan view) and sessão (workout in progress) |
| `src/components/ui.tsx` | Icon (two-tone set), Page and Block (staggered entrance), Sheet (native `<dialog>`), CheckButton, PageHeader, GroupPicker |
| `src/components/art.tsx` | 2D illustrations drawn in SVG: gear, robot coach, week barbell, flame, finish medal |
| `src/components/BodyMap.tsx` | Body drawn muscle by muscle; `MuscleIcon` crops it as the icon of an exercise |
| `src/components/Model3D.tsx` | Lazy 3D player: full size in `ExecutionSheet`, compact (`InlineModel3D`) inside the open exercise of an ongoing session |
| `src/lib/muscles.ts` | Sets per muscle of a workout or period, from the muscles of the 3D models |
| `src/lib/models3d.ts` | Finds the 3D model of an exercise by name; Portuguese labels for muscles and mistakes |
| `src/data/exercise-models.json` | Exercise name → TalktoFit model id (`similar` = closest movement, not exact) |
| `src/vendor/talktofit-player/` | Upstream 3D player, unmodified. Do not edit |
| `src/data/exercises.ts` | Bundled plans, from `exercises.json` and `imports/*.json` |
| `src/types/fitness.ts` | Domain types |
| `supabase/migrations/` | Applied in order by the `migrate` service on each deploy |
| `src/styles/global.css` | Design tokens (CSS variables) and component classes |

### MCP server

Tools are in Portuguese and run as the connected user: the user's own token goes to PostgREST and RLS isolates accounts, so never give the service a secret or a privileged role. Every write goes through `account.change`, which retries on a concurrent edit, so its callback must be pure. Throw `ToolError` with a message the AI can act on. Use the same `src/lib/storage.ts` functions as the app. When a feature is added to the app, consider whether it needs a tool. Auth flow: `docs/self-hosting.md`.

### Bundled plans

To add a plan, put its JSON in `imports/` (`{ "templates": [PlanTemplate] }`), register it in `src/data/exercises.ts`, and give every new exercise name a 3D model (below; a test checks).

For the accounts that receive them, `ensureAppSnapshot` adds bundled plans that are missing from a saved library, matching by template `id`. So keep ids stable, and note that editing the JSON of an existing plan does not reach users who already have it. Cycles are copies: editing a plan in the app only updates video links in its existing cycles.

### 3D models

From [talktofit-3d-exercises](https://github.com/cihataykas/talktofit-3d-exercises) (MIT). All 682 exercises are in the catalog and can be searched in the app (`#/exercicios`, `searchExercises`) and by the AI (`buscar_exercicios`).

- **Files**: the full set is 300 MB, so `public/models3d/` is gitignored and only the models of the plans are committed. The Docker build downloads all of them, at the commit pinned in `models3d-catalog.json`. Run `npm run models3d` to have them all locally; without it, the other models fail to open in dev.
- **New exercise name in a plan**: add it to `names` (or `similar`) of its model in `exercise-models.json`. The first of `names` is what the app shows, and a name belongs to one model only.
- **Upgrade**: clone upstream and run `node scripts/sync-models3d.mjs <clone>`, then `git add -f public/models3d`. New exercises need a Portuguese name and new labels a translation in `models3d.ts` (tests check).
- Keep the license files and the credit in `AccountSheet`.

### Legacy, do not use or extend

- `convex/`, and the `convex:dev`, `deploy*`, `supabase:migrate*` and `vercel:env:sync` scripts: from before self-hosting.
- `README.md` still describes Convex and Vercel, and `.env.production` points to the old Supabase project (the Dockerfile overrides it). Trust this file and `docs/self-hosting.md`.
- `firecrawl.ts`, `parse-exercises.js` (`npm run parse`, overwrites `exercises.json`) and the scraped files at the root (`site.html`, `treino.html`, `result.*`, `scrapeResponse.*`). `exercises.json` itself is in use.

## Conventions

- **UI language is Portuguese (pt-BR)**
- **Styling**: semantic classes and tokens in `global.css`; Tailwind utilities, if used, take the `tw-` prefix
- **Dark theme only**: warm charcoal surfaces; lime (`--accent`) is reserved for the main action and for "done"; orange (`--heat`) is for worked muscles and the streak
- **Fonts**: Barlow (body), Barlow Condensed (headings and workout letters)
- **Animations**: Motion for entrances, exits and shared layout, CSS for endless loops. Both respect `prefers-reduced-motion`. Wrap a conditional `Sheet` in `<AnimatePresence>` and give it a `key`, or it closes without animating
- **Mobile-first**: safe areas, 44px touch targets, inputs at 16px or more so iOS does not zoom
- **Dates**: stored as `YYYY-MM-DD` in local time via `dateKey()`; never `toISOString().slice(0, 10)`, which flips the day at 21h in Brazil
- **IDs**: generated by `generateId()`
