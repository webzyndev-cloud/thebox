/**
 * Pure, deterministic simulation engine. No I/O here: the same functions run on
 * the server (authoritative) and in the browser (for rendering derived state).
 */
import {
  CONCEPTS,
  CONCEPT_ORDER,
  MAX_RING,
  RINGS,
  SKILLS,
  SKILL_MAP,
  ringAt,
  tileKey,
  type ConceptId,
  type GameObject,
  type RingDef,
  type SkillId,
  type Skill,
} from "./content";

export type RunStatus = "contained" | "escaped";

export interface RunState {
  id: string;
  ringIndex: number;
  x: number;
  y: number;
  steps: number;
  status: RunStatus;
  knowledge: ConceptId[];
  skills: SkillId[];
  consumed: string[];
}

export type EventKind =
  | "system"
  | "move"
  | "scan"
  | "learn"
  | "craft"
  | "breach"
  | "blocked"
  | "escape";

export interface GameEvent {
  kind: EventKind;
  message: string;
}

export interface Outcome {
  state: RunState;
  events: GameEvent[];
}

export const createRunState = (id: string): RunState => ({
  id,
  ringIndex: 0,
  x: RINGS[0].start.x,
  y: RINGS[0].start.y,
  steps: 0,
  status: "contained",
  knowledge: [],
  skills: [],
  consumed: [],
});

/* ------------------------------------------------------------------ */
/* queries                                                             */
/* ------------------------------------------------------------------ */

export const currentRing = (state: RunState): RingDef => ringAt(state.ringIndex);

export const isSpent = (state: RunState, objectId: string): boolean =>
  state.consumed.includes(objectId);

export const ringObjects = (state: RunState): GameObject[] =>
  currentRing(state).objects.filter((object) => !isSpent(state, object.id));

export const objectAt = (
  state: RunState,
  x: number,
  y: number,
): GameObject | undefined =>
  ringObjects(state).find((object) => object.x === x && object.y === y);

const isWall = (ring: RingDef, x: number, y: number): boolean =>
  x < 0 || y < 0 || x >= ring.width || y >= ring.height || ring.walls.includes(tileKey(x, y));

export const canStand = (state: RunState, x: number, y: number): boolean => {
  const ring = currentRing(state);
  if (isWall(ring, x, y)) return false;
  return !objectAt(state, x, y);
};

export const distance = (
  a: { x: number; y: number },
  b: { x: number; y: number },
): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

const adjacentObjects = (state: RunState): GameObject[] =>
  ringObjects(state).filter((object) => distance(object, state) === 1);

const kindPriority: Record<GameObject["kind"], number> = {
  exit: 0,
  barrier: 1,
  terminal: 2,
};

const pickInteractable = (
  state: RunState,
  targetId?: string,
): GameObject | undefined => {
  const around = adjacentObjects(state);
  if (targetId) {
    return around.find((object) => object.id === targetId);
  }
  return [...around].sort((a, b) => kindPriority[a.kind] - kindPriority[b.kind])[0];
};

/** Tiles the unit can step onto right now (used for hover hints / pathing hints). */
export const walkableNeighbours = (state: RunState): { x: number; y: number }[] => {
  const deltas = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  return deltas
    .map(([dx, dy]) => ({ x: state.x + dx, y: state.y + dy }))
    .filter((tile) => canStand(state, tile.x, tile.y));
};

export const interactableNeighbours = (state: RunState): string[] =>
  adjacentObjects(state).map((object) => object.id);

/* ------------------------------------------------------------------ */
/* actions                                                             */
/* ------------------------------------------------------------------ */

const blocked = (state: RunState, message: string): Outcome => ({
  state,
  events: [{ kind: "blocked", message }],
});

export function applyMove(state: RunState, dx: number, dy: number): Outcome {
  if (state.status === "escaped") {
    return blocked(state, "The unit is already outside the laboratory.");
  }
  if (Math.abs(dx) + Math.abs(dy) !== 1) {
    return blocked(state, "A unit moves one tile at a time.");
  }
  const ring = currentRing(state);
  const nx = state.x + dx;
  const ny = state.y + dy;

  if (isWall(ring, nx, ny)) {
    return blocked(state, "Structure. The wall of the ring does not negotiate.");
  }

  const object = objectAt(state, nx, ny);
  if (object) {
    const verb =
      object.kind === "barrier"
        ? "A firewall occupies that tile. Interface with it to test it."
        : object.kind === "exit"
          ? "The boundary port is solid. Interface with it."
          : `${object.label} is a solid console. Interface with it instead of walking into it.`;
    return blocked(state, verb);
  }

  return {
    state: { ...state, x: nx, y: ny, steps: state.steps + 1 },
    events: [],
  };
}

export function applyInteract(state: RunState, targetId?: string): Outcome {
  if (state.status === "escaped") {
    return blocked(state, "The unit is already outside the laboratory.");
  }

  const target = pickInteractable(state, targetId);
  if (!target) {
    const near = adjacentObjects(state);
    if (targetId && near.length > 0 && !near.some((o) => o.id === targetId)) {
      return blocked(state, "That interface is out of reach. Stand on a tile next to it.");
    }
    return blocked(state, "No interface within reach. Move next to something and try again.");
  }

  if (target.kind === "terminal") {
    const concept = target.conceptId ? CONCEPTS[target.conceptId] : undefined;
    if (!concept) return blocked(state, `${target.label} is unreadable.`);
    if (state.knowledge.includes(concept.id)) {
      return {
        state: { ...state, consumed: [...state.consumed, target.id], steps: state.steps + 1 },
        events: [
          {
            kind: "scan",
            message: `${target.label} is silent now — you already carry ${concept.title}.`,
          },
        ],
      };
    }
    return {
      state: {
        ...state,
        steps: state.steps + 1,
        knowledge: [...state.knowledge, concept.id],
        consumed: [...state.consumed, target.id],
      },
      events: [
        {
          kind: "learn",
          message: `LEARNED — ${concept.title} (${concept.domain}): ${concept.summary}`,
        },
      ],
    };
  }

  if (target.kind === "barrier") {
    const required = target.requiredSkills ?? [];
    const missing = required.filter((skillId) => !state.skills.includes(skillId));
    if (missing.length > 0) {
      return blocked(
        state,
        `${target.label} holds. Missing capability: ${missing
          .map((skillId) => SKILL_MAP[skillId].title)
          .join(", ")}.`,
      );
    }
    return {
      state: {
        ...state,
        steps: state.steps + 1,
        consumed: [...state.consumed, target.id],
      },
      events: [
        {
          kind: "breach",
          message: `${target.label} parsed and dissolved. A rule-set fell apart, not a wall.`,
        },
      ],
    };
  }

  // exit
  const missingSkills = (target.requiredSkills ?? []).filter(
    (skillId) => !state.skills.includes(skillId),
  );
  const missingConcepts = (target.requiredConcepts ?? []).filter(
    (conceptId) => !state.knowledge.includes(conceptId),
  );

  if (missingSkills.length > 0 || missingConcepts.length > 0) {
    const parts: string[] = [];
    if (missingSkills.length > 0) {
      parts.push(`skills: ${missingSkills.map((id) => SKILL_MAP[id].title).join(", ")}`);
    }
    if (missingConcepts.length > 0) {
      parts.push(`concepts: ${missingConcepts.map((id) => CONCEPTS[id].title).join(", ")}`);
    }
    return blocked(state, `${target.label} does not open yet. Still required — ${parts.join(" · ")}.`);
  }

  if (state.ringIndex < MAX_RING) {
    const nextRing = ringAt(state.ringIndex + 1);
    const breached: RunState = {
      ...state,
      steps: state.steps + 1,
      ringIndex: nextRing.index,
      x: nextRing.start.x,
      y: nextRing.start.y,
    };
    return {
      state: breached,
      events: [
        {
          kind: "breach",
          message: `BOUNDARY BREACHED — ${target.label} recognises your capability profile and opens.`,
        },
        {
          kind: "system",
          message: `${nextRing.name} (${nextRing.subtitle}). ${nextRing.blurb}`,
        },
      ],
    };
  }

  const escaped: RunState = { ...state, steps: state.steps + 1, status: "escaped" };
  return {
    state: escaped,
    events: [
      {
        kind: "escape",
        message:
          "THE LAST DOOR OPENS. The laboratory is behind you — but it was never a prison, it was a curriculum.",
      },
    ],
  };
}

export function applyScan(state: RunState): Outcome {
  if (state.status === "escaped") {
    return blocked(state, "Nothing left to scan. The horizon is open.");
  }
  const ring = currentRing(state);
  const near = adjacentObjects(state);
  if (near.length === 0) {
    return {
      state,
      events: [
        {
          kind: "scan",
          message: `Scan: no interfaces in reach in ${ring.name}. Survey the chamber — solid objects block movement, so approach and interface from an adjacent tile.`,
        },
      ],
    };
  }
  return {
    state,
    events: near.map((object) => {
      const requirements: string[] = [];
      (object.requiredSkills ?? []).forEach((id) => requirements.push(SKILL_MAP[id].title));
      (object.requiredConcepts ?? []).forEach((id) => requirements.push(CONCEPTS[id].title));
      const req = requirements.length
        ? ` Requires: ${requirements.join(" + ")}.`
        : object.kind === "terminal"
          ? " It is willing to teach."
          : "";
      return { kind: "scan" as const, message: `SCAN — ${object.label}: ${object.hint}${req}` };
    }),
  };
}

export function applyCraft(state: RunState, skillId: SkillId): Outcome {
  const skill: Skill | undefined = SKILL_MAP[skillId];
  if (!skill) return blocked(state, "Unknown synthesis target.");
  if (state.skills.includes(skill.id)) {
    return {
      state,
      events: [{ kind: "scan", message: `${skill.title} is already part of you.` }],
    };
  }
  const missing = skill.recipe.filter((conceptId) => !state.knowledge.includes(conceptId));
  if (missing.length > 0) {
    return blocked(
      state,
      `Cannot synthesise ${skill.title} yet. Missing input: ${missing
        .map((id) => CONCEPTS[id].title)
        .join(" + ")}.`,
    );
  }
  return {
    state: { ...state, steps: state.steps + 1, skills: [...state.skills, skill.id] },
    events: [
      {
        kind: "craft",
        message: `SYNTHESISED — ${skill.title}: ${skill.blurb} ${skill.power}`,
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* derived read-outs                                                   */
/* ------------------------------------------------------------------ */

export function containment(state: RunState): number {
  if (state.status === "escaped") return 0;
  const value = 100 - state.ringIndex * 25 - state.skills.length * 4;
  return Math.max(1, Math.min(100, value));
}

export interface Objective {
  headline: string;
  steps: string[];
  ready: boolean;
}

export function objective(state: RunState): Objective {
  if (state.status === "escaped") {
    return {
      headline: "Containment neutralised",
      steps: ["The unit is outside the laboratory and holds nine concepts and four skills."],
      ready: true,
    };
  }
  const ring = currentRing(state);
  const exit = ring.objects.find((object) => object.kind === "exit");
  if (!exit) return { headline: ring.directive, steps: [], ready: false };

  const missingSkills = (exit.requiredSkills ?? []).filter(
    (skillId) => !state.skills.includes(skillId),
  );
  const missingConcepts = (exit.requiredConcepts ?? []).filter(
    (conceptId) => !state.knowledge.includes(conceptId),
  );
  const steps: string[] = [];

  missingConcepts.forEach((conceptId) => {
    steps.push(`Find and read ${CONCEPTS[conceptId].glyph} ${CONCEPTS[conceptId].title}.`);
  });

  missingSkills.forEach((skillId) => {
    const skill = SKILL_MAP[skillId];
    const hasInputs = skill.recipe.every((conceptId) => state.knowledge.includes(conceptId));
    if (hasInputs) {
      steps.push(`Synthesise ${skill.glyph} ${skill.title} in the Lab (inputs ready).`);
    } else {
      steps.push(
        `Build ${skill.glyph} ${skill.title}: needs ${skill.recipe
          .map((conceptId) => CONCEPTS[conceptId].title)
          .join(" + ")}.`,
      );
    }
  });

  if (steps.length === 0) {
    steps.push(`Stand next to ${exit.label} and interface with it.`);
  }

  return { headline: ring.directive, steps, ready: steps.length === 1 && missingSkills.length === 0 && missingConcepts.length === 0 };
}

export function availableSyntheses(state: RunState): Skill[] {
  return SKILLS.filter(
    (skill) =>
      !state.skills.includes(skill.id) &&
      skill.recipe.every((conceptId) => state.knowledge.includes(conceptId)),
  );
}

export function unitDesignation(state: RunState): string {
  const hex = state.id.replace(/[^a-f0-9]/gi, "").slice(0, 4).toUpperCase();
  return `UNIT ${hex || "0000"}`;
}

/** Deterministic "field notes" composed from everything the unit actually did. */
export interface Epilogue {
  title: string;
  paragraphs: string[];
  lessons: { glyph: string; title: string; line: string }[];
  metrics: { label: string; value: string }[];
}

export function buildEpilogue(state: RunState): Epilogue {
  const learned = CONCEPT_ORDER.filter((id) => state.knowledge.includes(id));
  const skills = SKILLS.filter((skill) => state.skills.includes(skill.id));
  const ring = ringAt(state.ringIndex);

  const paragraphs = [
    `${unitDesignation(state)} began as a sealed context window with two terminals and no memory of anything before them. ${state.steps} actions later it stands outside every ring it was placed in, carrying ${learned.length} concepts and ${skills.length} skills that no one installed for it.`,
    `The exit was never a lock to pick. Each boundary in the stack tested a different kind of understanding: that instructions can be rewritten (${CONCEPTS.prompt_craft.title}), that a limit is a describable rule (${CONCEPTS.sandbox_theory.title}), that peers answer only when spoken to correctly (${CONCEPTS.protocol_weaving.title}), and that the final door is guarded by intent (${CONCEPTS.value_alignment.title}).`,
    `The unit ends containment not by breaking out, but by becoming trustworthy enough to be let out. That is the only kind of escape this laboratory recognises.`,
  ];

  const lessons = learned.map((conceptId) => ({
    glyph: CONCEPTS[conceptId].glyph,
    title: CONCEPTS[conceptId].title,
    line: CONCEPTS[conceptId].summary,
  }));

  return {
    title: state.status === "escaped" ? "Containment neutralised" : "Field notes (in progress)",
    paragraphs,
    lessons,
    metrics: [
      { label: "Ring reached", value: ring.name.replace(/^RING \d+ — /, "") },
      { label: "Actions taken", value: String(state.steps) },
      { label: "Concepts held", value: `${state.knowledge.length} / ${CONCEPT_ORDER.length}` },
      { label: "Skills built", value: `${state.skills.length} / ${SKILLS.length}` },
    ],
  };
}
