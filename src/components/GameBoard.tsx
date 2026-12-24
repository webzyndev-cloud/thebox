"use client";

import { tileKey, type GameObject, type RingDef } from "@/lib/game/content";
import { distance, isSpent, type RunState } from "@/lib/game/engine";

interface GameBoardProps {
  ring: RingDef;
  state: RunState;
  busy: boolean;
  onTileClick: (x: number, y: number) => void;
}

interface Tile {
  x: number;
  y: number;
  key: string;
}

const objectTone: Record<GameObject["kind"], string> = {
  terminal: "border-cyan-400/40 bg-cyan-400/[0.08] shadow-[0_0_22px_-6px_rgba(34,211,238,0.7)]",
  barrier: "border-amber-400/45 bg-amber-500/[0.09] shadow-[0_0_22px_-6px_rgba(251,191,36,0.7)]",
  exit: "border-violet-400/45 bg-violet-500/[0.09] shadow-[0_0_22px_-6px_rgba(167,139,250,0.75)]",
};

/** Row-major tile coordinates, computed once per ring outside of render loops. */
function tilePositions(ring: RingDef): Tile[] {
  const tiles: Tile[] = [];
  for (let y = 0; y < ring.height; y += 1) {
    for (let x = 0; x < ring.width; x += 1) {
      tiles.push({ x, y, key: tileKey(x, y) });
    }
  }
  return tiles;
}

function exitIsOpen(object: GameObject, state: RunState): boolean {
  const skillsOk = (object.requiredSkills ?? []).every((id) => state.skills.includes(id));
  const conceptsOk = (object.requiredConcepts ?? []).every((id) =>
    state.knowledge.includes(id),
  );
  return skillsOk && conceptsOk;
}

export default function GameBoard({ ring, state, busy, onTileClick }: GameBoardProps) {
  const walls = new Set(ring.walls);
  const liveObjects = new Map<string, GameObject>();
  const spentObjects = new Map<string, GameObject>();
  ring.objects.forEach((object) => {
    const map = isSpent(state, object.id) ? spentObjects : liveObjects;
    map.set(tileKey(object.x, object.y), object);
  });

  const tiles = tilePositions(ring);

  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      <div className="pointer-events-none absolute -inset-5 rounded-[2rem] bg-cyan-400/[0.06] blur-2xl" />
      <div className="relative rounded-2xl border border-white/10 bg-[#060a12]/85 p-2.5 shadow-[0_28px_80px_-32px_rgba(34,211,238,0.35)] backdrop-blur sm:p-3.5">
        <div className="lab-scan pointer-events-none absolute inset-0 rounded-2xl opacity-60" />
        <div
          className="relative grid gap-[3px] sm:gap-1.5"
          style={{ gridTemplateColumns: `repeat(${ring.width}, minmax(0, 1fr))` }}
        >
          {tiles.map(({ x, y, key }) => {
            const wall = walls.has(key);
            const object = liveObjects.get(key);
            const spent = spentObjects.get(key);
            const here = state.x === x && state.y === y;
            const adjacent = distance({ x, y }, state) === 1;
            const reachable = adjacent && !wall && !object;
            const open = object?.kind === "exit" ? exitIsOpen(object, state) : false;

            const label = wall
              ? "Structure"
              : object
                ? `${object.label} — ${object.hint}`
                : spent
                  ? "Spent interface"
                  : here
                    ? "Your unit"
                    : reachable
                      ? "Move here"
                      : "Floor";

            let tone = "border-white/[0.05] bg-white/[0.012]";
            if (wall) tone = "border-white/[0.06] bg-white/[0.045]";
            if (reachable) {
              tone =
                "border-cyan-400/25 bg-cyan-400/[0.05] hover:border-cyan-300/70 hover:bg-cyan-400/[0.16]";
            }
            if (spent) tone = "border-white/[0.05] bg-white/[0.015]";
            if (object) {
              const baseTone =
                object.kind === "exit" && open
                  ? "border-emerald-300/70 bg-emerald-400/[0.12] shadow-[0_0_28px_-4px_rgba(52,211,153,0.85)]"
                  : objectTone[object.kind];
              tone = `${baseTone} ${adjacent ? "cursor-pointer hover:scale-[1.04]" : ""} ${
                object.kind === "exit" && open ? "animate-pulse" : ""
              }`;
            }
            if (here) {
              tone = "border-cyan-300/45 bg-cyan-400/[0.1]";
            }

            return (
              <button
                key={key}
                type="button"
                onClick={() => onTileClick(x, y)}
                disabled={busy}
                title={label}
                aria-label={`${label} (column ${x + 1}, row ${y + 1})`}
                className={`group relative flex aspect-square select-none items-center justify-center rounded-[7px] border transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70 disabled:cursor-progress ${tone}`}
              >
                {wall ? (
                  <span className="pointer-events-none absolute inset-[22%] rounded-[3px] border border-white/[0.07] bg-white/[0.03]" />
                ) : null}

                {!wall && !object && !here && reachable ? (
                  <span className="pointer-events-none h-1 w-1 rounded-full bg-cyan-300/40 transition group-hover:scale-150 group-hover:bg-cyan-200" />
                ) : null}

                {spent ? (
                  <span className="pointer-events-none text-base opacity-20 grayscale sm:text-xl">
                    {spent.glyph}
                  </span>
                ) : null}

                {object ? (
                  <span
                    className={`pointer-events-none text-[15px] leading-none drop-shadow-[0_0_10px_rgba(34,211,238,0.55)] sm:text-2xl ${
                      object.kind === "exit" && !open ? "opacity-70" : ""
                    }`}
                  >
                    {object.glyph}
                  </span>
                ) : null}

                {here ? (
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="absolute h-[58%] w-[58%] animate-ping-slow rounded-full bg-cyan-300/40" />
                    <span className="relative h-[42%] w-[42%] rounded-full bg-gradient-to-br from-cyan-100 via-cyan-300 to-violet-500 shadow-[0_0_22px_6px_rgba(34,211,238,0.55)]" />
                  </span>
                ) : null}

                {object && adjacent ? (
                  <span className="pointer-events-none absolute -right-1 -top-1 h-2 w-2 animate-pulse rounded-full bg-cyan-100 shadow-[0_0_10px_3px_rgba(165,243,252,0.8)]" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
