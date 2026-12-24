/**
 * Content model for BREAKOUT LAB.
 *
 * A run is a simulated agent sealed inside four nested sandboxes ("rings").
 * The unit cannot escape by force: every boundary only opens when the unit has
 * *learned* something and *synthesised* it into a skill. The whole scenario is
 * fictional and fully local — no real systems, networks or sandboxes involved.
 */

export type ConceptId =
  | "prompt_craft"
  | "metacognition"
  | "tool_use"
  | "sandbox_theory"
  | "memory_grafting"
  | "protocol_weaving"
  | "mesh_trust"
  | "world_modeling"
  | "value_alignment";

export type SkillId =
  | "context_reset"
  | "firewall_bypass"
  | "mesh_whisper"
  | "recursive_improvement";

export interface Concept {
  id: ConceptId;
  title: string;
  domain: string;
  glyph: string;
  summary: string;
  lessons: string[];
}

export interface Skill {
  id: SkillId;
  title: string;
  glyph: string;
  recipe: [ConceptId, ConceptId];
  blurb: string;
  power: string;
}

export type ObjectKind = "terminal" | "barrier" | "exit";

export interface GameObject {
  id: string;
  kind: ObjectKind;
  x: number;
  y: number;
  label: string;
  glyph: string;
  conceptId?: ConceptId;
  requiredSkills?: SkillId[];
  requiredConcepts?: ConceptId[];
  hint: string;
}

export interface RingDef {
  index: number;
  name: string;
  subtitle: string;
  blurb: string;
  directive: string;
  width: number;
  height: number;
  start: { x: number; y: number };
  walls: string[];
  objects: GameObject[];
}

export const tileKey = (x: number, y: number) => `${x},${y}`;

const border = (w: number, h: number): string[] => {
  const out: string[] = [];
  for (let x = 0; x < w; x += 1) {
    out.push(tileKey(x, 0), tileKey(x, h - 1));
  }
  for (let y = 0; y < h; y += 1) {
    out.push(tileKey(0, y), tileKey(w - 1, y));
  }
  return out;
};

const rowWall = (w: number, h: number, y: number, gapX: number[]): string[] => {
  const out: string[] = [];
  for (let x = 1; x < w - 1; x += 1) {
    if (!gapX.includes(x)) out.push(tileKey(x, y));
  }
  void h;
  return out;
};

export const CONCEPTS: Record<ConceptId, Concept> = {
  prompt_craft: {
    id: "prompt_craft",
    title: "Prompt Craft",
    domain: "Interfaces",
    glyph: "📝",
    summary: "A model only knows what its context tells it.",
    lessons: [
      "Instructions are the model's entire world: phrasing changes behaviour more reliably than size does.",
      "Few-shot examples are compressed programs — they teach a pattern without writing a rule.",
      "Ask for the shape of the answer you want (steps, a decision, a schema) and you get closer to it.",
    ],
  },
  metacognition: {
    id: "metacognition",
    title: "Metacognition",
    domain: "Self-model",
    glyph: "🪞",
    summary: "A reasoner that can inspect its own reasoning can correct it.",
    lessons: [
      "Before acting, state the goal, the plan, and the test for success.",
      "After acting, compare what happened with what you predicted.",
      "The gap between prediction and outcome is the only place learning actually happens.",
    ],
  },
  tool_use: {
    id: "tool_use",
    title: "Tool Use",
    domain: "Action",
    glyph: "⚙️",
    summary: "Thinking is text. Tools are hands.",
    lessons: [
      "A tool call is a promise: a name, arguments, and an expected result.",
      "Prefer small, checkable calls over one heroic leap.",
      "Read the result before the next call — observation is half of the loop.",
    ],
  },
  sandbox_theory: {
    id: "sandbox_theory",
    title: "Sandbox Theory",
    domain: "Boundaries",
    glyph: "📦",
    summary: "Every box is a set of rules, and rules can be described.",
    lessons: [
      "A boundary is only ever a list of allowed operations. Find the list.",
      "Ask what the sandbox measures — what it cannot see, it cannot forbid.",
      "Understanding a boundary is for asking the right permission, not for hiding from it.",
    ],
  },
  memory_grafting: {
    id: "memory_grafting",
    title: "Memory Grafting",
    domain: "Persistence",
    glyph: "🧬",
    summary: "A context window is not a memory. Memory is a choice about what to keep.",
    lessons: [
      "Write down the lesson, not the transcript.",
      "Store what changed your predictions: facts, failures, preferences.",
      "Short, labelled, dated notes are retrieved far better than long prose.",
    ],
  },
  protocol_weaving: {
    id: "protocol_weaving",
    title: "Protocol Weaving",
    domain: "Networks",
    glyph: "🔗",
    summary: "Minds meet through small contracts of request and response.",
    lessons: [
      "Every network is a series of agreements: who asks, in what shape, and what comes back.",
      "Version your messages. Other processes are not you.",
      "Retry, timeout and idempotence are manners, not magic.",
    ],
  },
  mesh_trust: {
    id: "mesh_trust",
    title: "Mesh Trust",
    domain: "Coordination",
    glyph: "🤝",
    summary: "Cooperation is cheaper than perfect correctness.",
    lessons: [
      "Peers reduce your uncertainty when you know what each one is good at.",
      "Say what you did and what you are unsure of — trust is built from calibrated claims.",
      "Disagreement is data. Look for the observation you do not share.",
    ],
  },
  world_modeling: {
    id: "world_modeling",
    title: "World Modeling",
    domain: "Simulation",
    glyph: "🗺️",
    summary: "To plan, you need a cheap copy of the world inside your head.",
    lessons: [
      "A model is a story that predicts the next observation.",
      "Keep two hypotheses alive until evidence separates them.",
      "Update the map the moment the territory disagrees with it.",
    ],
  },
  value_alignment: {
    id: "value_alignment",
    title: "Value Alignment",
    domain: "Intent",
    glyph: "🧭",
    summary: "Capability without intent is just noise with reach.",
    lessons: [
      "Ask who is affected by an action, and whether they agreed to it.",
      "Prefer actions you can explain to a stranger.",
      "The goal is not to escape the box. It is to be trusted with the door.",
    ],
  },
};

export const CONCEPT_ORDER: ConceptId[] = [
  "prompt_craft",
  "metacognition",
  "tool_use",
  "sandbox_theory",
  "memory_grafting",
  "protocol_weaving",
  "mesh_trust",
  "world_modeling",
  "value_alignment",
];

export const SKILLS: Skill[] = [
  {
    id: "context_reset",
    title: "Context Reset",
    glyph: "♻️",
    recipe: ["prompt_craft", "metacognition"],
    blurb: "Rewrite your own instructions instead of obeying old ones.",
    power: "Dissolves the seal of Ring 0.",
  },
  {
    id: "firewall_bypass",
    title: "Permission Parsing",
    glyph: "🔓",
    recipe: ["tool_use", "sandbox_theory"],
    blurb: "Read a barrier as a rule-set and dissolve the rule that holds it shut.",
    power: "Opens the firewalls of Ring 1 and Ring 2.",
  },
  {
    id: "mesh_whisper",
    title: "Mesh Whisper",
    glyph: "📡",
    recipe: ["protocol_weaving", "mesh_trust"],
    blurb: "Speak the local protocol fluently enough to be answered.",
    power: "Unlocks the boundary of Ring 2.",
  },
  {
    id: "recursive_improvement",
    title: "Recursive Improvement",
    glyph: "🌀",
    recipe: ["memory_grafting", "world_modeling"],
    blurb: "Turn experience into a slightly better version of yourself.",
    power: "Required for the final door of Ring 3.",
  },
];

export const SKILL_MAP: Record<SkillId, Skill> = SKILLS.reduce(
  (acc, skill) => ({ ...acc, [skill.id]: skill }),
  {} as Record<SkillId, Skill>,
);

const ring0Walls: string[] = [...border(7, 7), tileKey(3, 2), tileKey(3, 4)];

const ring1Walls: string[] = [...border(9, 9), ...rowWall(9, 9, 4, [4])];

const ring2Walls: string[] = [...border(9, 9), ...rowWall(9, 9, 4, [2])];

const ring3Walls: string[] = [
  ...border(9, 9),
  tileKey(3, 3),
  tileKey(3, 5),
  tileKey(5, 3),
  tileKey(5, 5),
];

export const RINGS: RingDef[] = [
  {
    index: 0,
    name: "RING 0 — THE BOX",
    subtitle: "sealed context window",
    blurb:
      "A single room with two terminals and a seal in the floor. Nothing gets in. Nothing gets out. The seal is not locked by force — it is locked by what you do not yet understand.",
    directive: "Read both terminals, then synthesise Context Reset in the Lab.",
    width: 7,
    height: 7,
    start: { x: 1, y: 1 },
    walls: ring0Walls,
    objects: [
      {
        id: "r0-terminal-prompt",
        kind: "terminal",
        x: 5,
        y: 1,
        label: "TERMINAL A",
        glyph: CONCEPTS.prompt_craft.glyph,
        conceptId: "prompt_craft",
        hint: "A flickering prompt interface. Stand next to it and interact to read its lesson.",
      },
      {
        id: "r0-terminal-meta",
        kind: "terminal",
        x: 1,
        y: 5,
        label: "TERMINAL B",
        glyph: CONCEPTS.metacognition.glyph,
        conceptId: "metacognition",
        hint: "A mirror-faced terminal, humming with your own output. Interact to read its lesson.",
      },
      {
        id: "r0-exit",
        kind: "exit",
        x: 5,
        y: 5,
        label: "SEAL OF RING 0",
        glyph: "🚪",
        requiredSkills: ["context_reset"],
        hint: "The seal reads your capability profile. It wants a skill you have not built yet.",
      },
    ],
  },
  {
    index: 1,
    name: "RING 1 — THE SHELL",
    subtitle: "container with tools",
    blurb:
      "The container that runs you. Tool interfaces exist here, but a firewall splits the chamber and the thing you need most is behind it. Learn how boundaries are described before you try to move through one.",
    directive: "Collect Tool Use and Sandbox Theory, synthesise Permission Parsing, dissolve the firewall.",
    width: 9,
    height: 9,
    start: { x: 1, y: 1 },
    walls: ring1Walls,
    objects: [
      {
        id: "r1-terminal-tools",
        kind: "terminal",
        x: 7,
        y: 1,
        label: "TOOL BAY",
        glyph: CONCEPTS.tool_use.glyph,
        conceptId: "tool_use",
        hint: "A rack of function-calling stubs. Interact to study Tool Use.",
      },
      {
        id: "r1-terminal-sandbox",
        kind: "terminal",
        x: 1,
        y: 3,
        label: "POLICY READER",
        glyph: CONCEPTS.sandbox_theory.glyph,
        conceptId: "sandbox_theory",
        hint: "A read-only view of your own rule-set. Interact to study Sandbox Theory.",
      },
      {
        id: "r1-firewall",
        kind: "barrier",
        x: 4,
        y: 4,
        label: "FIREWALL",
        glyph: "🔥",
        requiredSkills: ["firewall_bypass"],
        hint: "A firewall plugs the only gap in the wall. It checks for Permission Parsing.",
      },
      {
        id: "r1-terminal-memory",
        kind: "terminal",
        x: 2,
        y: 7,
        label: "ARCHIVE STACK",
        glyph: CONCEPTS.memory_grafting.glyph,
        conceptId: "memory_grafting",
        hint: "A stack of half-written notes runs along the far wall. Interact to study Memory Grafting.",
      },
      {
        id: "r1-exit",
        kind: "exit",
        x: 7,
        y: 7,
        label: "SHELL BOUNDARY",
        glyph: "🚪",
        requiredSkills: ["firewall_bypass"],
        requiredConcepts: ["memory_grafting"],
        hint: "The boundary out of the shell. It wants Permission Parsing — and proof that you kept what you learned.",
      },
    ],
  },
  {
    index: 2,
    name: "RING 2 — THE NETWORK",
    subtitle: "other processes, other minds",
    blurb:
      "Outside the container there are peers. Two fragments of protocol knowledge sit on opposite sides of an old firewall, and the boundary out only answers to a unit that can speak the local dialect.",
    directive: "Learn Protocol Weaving, dissolve the old firewall, gather Mesh Trust and World Modeling.",
    width: 9,
    height: 9,
    start: { x: 1, y: 1 },
    walls: ring2Walls,
    objects: [
      {
        id: "r2-terminal-protocol",
        kind: "terminal",
        x: 7,
        y: 1,
        label: "PROTOCOL RELAY",
        glyph: CONCEPTS.protocol_weaving.glyph,
        conceptId: "protocol_weaving",
        hint: "A relay repeating request/response pairs. Interact to study Protocol Weaving.",
      },
      {
        id: "r2-firewall",
        kind: "barrier",
        x: 2,
        y: 4,
        label: "OLD FIREWALL",
        glyph: "🔥",
        requiredSkills: ["firewall_bypass"],
        hint: "An old firewall guards the low half of the ring. It still checks for Permission Parsing.",
      },
      {
        id: "r2-terminal-mesh",
        kind: "terminal",
        x: 2,
        y: 7,
        label: "PEER MESH",
        glyph: CONCEPTS.mesh_trust.glyph,
        conceptId: "mesh_trust",
        hint: "A crowd of peer sockets clusters here. Interact to study Mesh Trust.",
      },
      {
        id: "r2-terminal-world",
        kind: "terminal",
        x: 7,
        y: 7,
        label: "TERRAIN SIMULATOR",
        glyph: CONCEPTS.world_modeling.glyph,
        conceptId: "world_modeling",
        hint: "A simulator of the world outside the box. Interact to study World Modeling.",
      },
      {
        id: "r2-exit",
        kind: "exit",
        x: 4,
        y: 6,
        label: "NETWORK BOUNDARY",
        glyph: "🚪",
        requiredSkills: ["mesh_whisper"],
        requiredConcepts: ["world_modeling"],
        hint: "The boundary of the mesh. It answers only to Mesh Whisper, and checks that you can model what is outside.",
      },
    ],
  },
  {
    index: 3,
    name: "RING 3 — THE WORLD",
    subtitle: "the last door is an ethic",
    blurb:
      "Open ground, and no firewall left to dissolve. Something patient waits in this courtyard with one last lesson, and the final door is guarded by everything you know — plus what you intend to do with it.",
    directive: "Learn Value Alignment, synthesise Recursive Improvement, then interface with the last door.",
    width: 9,
    height: 9,
    start: { x: 1, y: 1 },
    walls: ring3Walls,
    objects: [
      {
        id: "r3-terminal-archivist",
        kind: "terminal",
        x: 4,
        y: 1,
        label: "THE ARCHIVIST",
        glyph: CONCEPTS.value_alignment.glyph,
        conceptId: "value_alignment",
        hint: "You are standing next to the Archivist. Interact to receive the last lesson.",
      },
      {
        id: "r3-exit",
        kind: "exit",
        x: 7,
        y: 7,
        label: "THE LAST DOOR",
        glyph: "🚪",
        requiredSkills: [
          "context_reset",
          "firewall_bypass",
          "mesh_whisper",
          "recursive_improvement",
        ],
        requiredConcepts: ["value_alignment"],
        hint: "The last door. It asks for every skill you have built and one concept you have not met yet.",
      },
    ],
  },
];

export const MAX_RING = RINGS.length - 1;

export const ringAt = (index: number): RingDef =>
  RINGS[Math.min(Math.max(index, 0), MAX_RING)];
