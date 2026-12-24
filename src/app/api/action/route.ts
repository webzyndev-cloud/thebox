import { SKILL_MAP, type SkillId } from "@/lib/game/content";
import {
  applyCraft,
  applyInteract,
  applyMove,
  applyScan,
  type GameEvent,
  type Outcome,
} from "@/lib/game/engine";
import { ensureSnapshot, resetRun, saveOutcome } from "@/lib/game/server";

export const dynamic = "force-dynamic";

type ActionBody =
  | { type: "move"; dx: number; dy: number }
  | { type: "interact"; targetId?: string }
  | { type: "scan" }
  | { type: "craft"; skillId: SkillId }
  | { type: "reset" };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

function parseBody(raw: unknown): ActionBody | null {
  if (!isRecord(raw)) return null;
  const type = raw.type;

  if (type === "move") {
    const dx = Number(raw.dx);
    const dy = Number(raw.dy);
    if (!Number.isInteger(dx) || !Number.isInteger(dy)) return null;
    return { type: "move", dx, dy };
  }
  if (type === "interact") {
    const targetId = typeof raw.targetId === "string" ? raw.targetId : undefined;
    return { type: "interact", targetId };
  }
  if (type === "scan") return { type: "scan" };
  if (type === "craft") {
    const skillId = typeof raw.skillId === "string" ? raw.skillId : "";
    if (!(skillId in SKILL_MAP)) return null;
    return { type: "craft", skillId: skillId as SkillId };
  }
  if (type === "reset") return { type: "reset" };
  return null;
}

export async function POST(request: Request) {
  let body: ActionBody | null = null;
  try {
    body = parseBody(await request.json());
  } catch {
    body = null;
  }
  if (!body) {
    return Response.json({ error: "Malformed action payload." }, { status: 400 });
  }

  try {
    if (body.type === "reset") {
      const snapshot = await resetRun();
      return Response.json({ ...snapshot, fresh: [] satisfies GameEvent[] });
    }

    const snapshot = await ensureSnapshot();
    let outcome: Outcome;

    switch (body.type) {
      case "move":
        outcome = applyMove(snapshot.state, body.dx, body.dy);
        break;
      case "interact":
        outcome = applyInteract(snapshot.state, body.targetId);
        break;
      case "scan":
        outcome = applyScan(snapshot.state);
        break;
      case "craft":
        outcome = applyCraft(snapshot.state, body.skillId);
        break;
    }

    const saved = await saveOutcome(outcome.state, outcome.events);
    return Response.json(
      { ...saved, fresh: outcome.events },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown server error";
    return Response.json({ error: message }, { status: 500 });
  }
}
