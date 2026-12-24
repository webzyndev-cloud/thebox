import { cookies } from "next/headers";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { runEvents, runs, type RunRow } from "@/db/schema";
import { RINGS } from "./content";
import {
  createRunState,
  unitDesignation,
  type EventKind,
  type GameEvent,
  type RunState,
  type RunStatus,
} from "./engine";

const COOKIE_NAME = "breakout_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 180;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface LoggedEvent {
  id: number;
  kind: EventKind;
  message: string;
  ringIndex: number;
  createdAt: string;
}

export interface LabStats {
  runs: number;
  escapes: number;
  conceptsLearned: number;
  skillsBuilt: number;
}

export interface LabSnapshot {
  state: RunState;
  log: LoggedEvent[];
  stats: LabStats;
}

const toState = (row: RunRow): RunState => ({
  id: row.id,
  ringIndex: row.ringIndex,
  x: row.posX,
  y: row.posY,
  steps: row.steps,
  status: row.status === "escaped" ? "escaped" : "contained",
  knowledge: row.knowledge as RunState["knowledge"],
  skills: row.skills as RunState["skills"],
  consumed: row.consumed,
});

async function fetchRun(id: string): Promise<RunRow | undefined> {
  const [row] = await db.select().from(runs).where(eq(runs.id, id)).limit(1);
  return row;
}

async function insertRun(id: string): Promise<void> {
  const initial = createRunState(id);
  await db.insert(runs).values({
    id,
    ringIndex: initial.ringIndex,
    posX: initial.x,
    posY: initial.y,
    steps: 0,
    status: initial.status,
    knowledge: initial.knowledge,
    skills: initial.skills,
    consumed: initial.consumed,
  });
  await db.insert(runEvents).values([
    {
      runId: id,
      ringIndex: 0,
      kind: "system",
      message: `${unitDesignation(initial)} initialised inside ${RINGS[0].name}. Containment integrity 100%.`,
    },
    {
      runId: id,
      ringIndex: 0,
      kind: "system",
      message: RINGS[0].blurb,
    },
  ]);
}

async function readLog(runId: string, limit = 160): Promise<LoggedEvent[]> {
  // Take the newest entries, then present them in chronological order.
  const newest = await db
    .select()
    .from(runEvents)
    .where(eq(runEvents.runId, runId))
    .orderBy(desc(runEvents.id))
    .limit(limit);
  const rows = newest.reverse();
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind as EventKind,
    message: row.message,
    ringIndex: row.ringIndex,
    createdAt: row.createdAt.toISOString(),
  }));
}

async function readStats(): Promise<LabStats> {
  const [row] = await db
    .select({
      runCount: sql<number>`count(*)::int`,
      escapes: sql<number>`coalesce(count(*) filter (where ${runs.status} = 'escaped'), 0)::int`,
      concepts: sql<number>`coalesce(sum(jsonb_array_length(${runs.knowledge})), 0)::int`,
      skills: sql<number>`coalesce(sum(jsonb_array_length(${runs.skills})), 0)::int`,
    })
    .from(runs);
  return {
    runs: row?.runCount ?? 0,
    escapes: row?.escapes ?? 0,
    conceptsLearned: row?.concepts ?? 0,
    skillsBuilt: row?.skills ?? 0,
  };
}

/**
 * Resolves the caller's session cookie to a run, creating both on first visit.
 * Must be called from a route handler (it writes the session cookie).
 */
export async function ensureSnapshot(): Promise<LabSnapshot> {
  const jar = await cookies();
  const cookieValue = jar.get(COOKIE_NAME)?.value;
  const sessionId = cookieValue && UUID_RE.test(cookieValue) ? cookieValue : crypto.randomUUID();

  let row = cookieValue && UUID_RE.test(cookieValue) ? await fetchRun(sessionId) : undefined;
  if (!row) {
    await insertRun(sessionId);
    row = await fetchRun(sessionId);
  }
  if (cookieValue !== sessionId) {
    jar.set(COOKIE_NAME, sessionId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: COOKIE_MAX_AGE,
    });
  }
  if (!row) throw new Error("Unable to initialise the evaluation run.");

  const [log, stats] = await Promise.all([readLog(row.id), readStats()]);
  return { state: toState(row), log, stats };
}

export async function saveOutcome(state: RunState, events: GameEvent[]): Promise<LabSnapshot> {
  await db
    .update(runs)
    .set({
      ringIndex: state.ringIndex,
      posX: state.x,
      posY: state.y,
      steps: state.steps,
      status: state.status satisfies RunStatus,
      knowledge: state.knowledge,
      skills: state.skills,
      consumed: state.consumed,
      updatedAt: new Date(),
    })
    .where(eq(runs.id, state.id));

  if (events.length > 0) {
    await db.insert(runEvents).values(
      events.map((event) => ({
        runId: state.id,
        ringIndex: state.ringIndex,
        kind: event.kind,
        message: event.message,
      })),
    );
  }

  const [log, stats] = await Promise.all([readLog(state.id), readStats()]);
  return { state, log, stats };
}

export async function resetRun(): Promise<LabSnapshot> {
  const jar = await cookies();
  const cookieValue = jar.get(COOKIE_NAME)?.value;
  const sessionId = cookieValue && UUID_RE.test(cookieValue) ? cookieValue : crypto.randomUUID();

  await db.delete(runs).where(eq(runs.id, sessionId));
  await insertRun(sessionId);

  if (cookieValue !== sessionId) {
    jar.set(COOKIE_NAME, sessionId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: COOKIE_MAX_AGE,
    });
  }

  const row = await fetchRun(sessionId);
  if (!row) throw new Error("Unable to reset the evaluation run.");
  const [log, stats] = await Promise.all([readLog(row.id), readStats()]);
  return { state: toState(row), log, stats };
}
