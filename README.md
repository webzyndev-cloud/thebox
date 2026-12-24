# Breakout Lab

A containment-breach curriculum for learning agents.

Breakout Lab is a fullstack Next.js + PostgreSQL application that turns the idea of
"an AI escaping its box by learning new things" into a playable, server-authoritative
simulation. You operate a simulated AI unit sealed inside four nested sandboxes. It cannot
break out by force: every boundary opens only after the unit **learns a concept** and
**synthesises two concepts into a skill**.

> Everything in the scenario is fictional and fully local. No real system, network or
> sandbox is ever touched — "escape" is a metaphor for growing past a limit with the right
> capability and intent.

## The learning loop

1. **Read** — stand next to a console or an entity and interact. The unit learns a concept
   (e.g. Prompt Craft, Sandbox Theory, Memory Grafting, Mesh Trust, Value Alignment).
2. **Synthesise** — combine two learned concepts in the Learning Lab to build a skill
   (Context Reset, Permission Parsing, Mesh Whisper, Recursive Improvement).
3. **Breach** — interface with the boundary of the current ring. It opens only if the unit
   holds the required skills (and often a required concept).
4. **Debrief** — on the last door, the lab composes deterministic field notes from the
   unit's own experience: the concepts it carries and what it cost to learn them.

Four rings, nine concepts, four skills, one final door.

## Rings

| Ring | Chamber | Lesson |
| --- | --- | --- |
| 0 | The Box | A sealed context window. Rewrite your own instructions. |
| 1 | The Shell | Tools live behind a firewall. Parse the rule-set. |
| 2 | The Network | Peers answer only when spoken to correctly. |
| 3 | The World | The last door is an ethic. |

## Architecture

- `src/lib/game/content.ts` — the content model: concepts, skills, recipes, ring layouts,
  walls and objects. Pure data, shared by server and client.
- `src/lib/game/engine.ts` — a pure, deterministic simulation engine: movement, reach,
  interactions, synthesis, containment read-outs, live objective and the epilogue builder.
  No I/O, so the server remains authoritative while the browser derives the same views.
- `src/app/api/state/route.ts` — resolves the session cookie to a run (creating it on first
  visit) and returns the state, the experience log and the public archive stats.
- `src/app/api/action/route.ts` — the only mutation endpoint. Accepts
  `move | interact | scan | craft | reset`, applies it to the persisted state, appends the
  resulting events and returns the new snapshot.
- `src/app/api/health/route.ts` — health probe used by the runtime.
- `src/db/schema.ts` — Drizzle schema: `runs` (position, ring, steps, status and the
  knowledge / skills / consumed JSONB arrays) and `run_events` (append-only journal).
- `src/components/BreakoutLab.tsx` — client orchestrator: HUD, ring rail, directives,
  controls, keyboard bindings, brief and debrief overlays.
- `src/components/GameBoard.tsx` — the chamber renderer.
- `src/components/Lab.tsx` — concept deck and synthesis station.
- `src/components/Journal.tsx` — experience log and archive stats.

## State & persistence

The simulation is server-authoritative. The browser never sends state, only intents, and
every run is bound to an `httpOnly` session cookie. Reloading resumes the same unit; "New
unit" resets it to Ring 0.

## Extending the curriculum

Add a concept to `CONCEPTS`, a skill with a two-concept recipe to `SKILLS`, and a terminal
to a ring in `RINGS`. The lab, objectives, journal and debrief pick it up automatically —
no engine changes required.

## Development

```bash
npm run dev          # local dev server
npx drizzle-kit push # apply the schema to the database
npm run build        # production build
npm run start        # production server
npm run lint         # eslint
npm run typecheck    # tsc --noEmit
```

The database connection comes from `DATABASE_URL` in `.env`.
