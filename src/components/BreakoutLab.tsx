"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import GameBoard from "./GameBoard";
import Journal, { type ArchiveStats, type JournalEntry } from "./Journal";
import Lab from "./Lab";
import {
  CONCEPTS,
  CONCEPT_ORDER,
  RINGS,
  SKILLS,
  type GameObject,
  type SkillId,
} from "@/lib/game/content";
import {
  availableSyntheses,
  buildEpilogue,
  containment,
  currentRing,
  distance,
  objective,
  type EventKind,
  type GameEvent,
  type RunState,
} from "@/lib/game/engine";

interface Snapshot {
  state: RunState;
  log: JournalEntry[];
  stats: ArchiveStats;
}

interface Flash {
  kind: EventKind;
  message: string;
}

const INTRO_KEY = "breakout-lab-brief-seen";

const FLASH_TONE: Record<EventKind, string> = {
  system: "border-white/10 bg-white/[0.04] text-slate-200",
  move: "border-white/10 bg-white/[0.04] text-slate-300",
  scan: "border-sky-400/30 bg-sky-400/[0.07] text-sky-100",
  learn: "border-cyan-400/35 bg-cyan-400/[0.09] text-cyan-50",
  craft: "border-violet-400/35 bg-violet-400/[0.09] text-violet-50",
  breach: "border-emerald-400/35 bg-emerald-400/[0.09] text-emerald-50",
  blocked: "border-amber-400/35 bg-amber-400/[0.09] text-amber-50",
  escape: "border-emerald-300/50 bg-emerald-400/[0.16] text-emerald-50",
};

const FLASH_LABEL: Record<EventKind, string> = {
  system: "sys",
  move: "move",
  scan: "scan",
  learn: "learned",
  craft: "synthesised",
  breach: "breach",
  blocked: "blocked",
  escape: "escaped",
};

export default function BreakoutLab() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<Flash | null>(null);
  const [introOpen, setIntroOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const previousStatus = useRef<string | null>(null);

  /* ---------------------------------------------------------------- */
  /* data flow                                                         */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const response = await fetch("/api/state", { cache: "no-store" });
        const data: unknown = await response.json();
        if (!response.ok) {
          const message =
            typeof data === "object" && data !== null && "error" in data
              ? String((data as { error: unknown }).error)
              : "The laboratory did not answer.";
          throw new Error(message);
        }
        if (!alive) return;
        setSnapshot(data as Snapshot);
        setError(null);
        if (window.localStorage.getItem(INTRO_KEY) !== "1") setIntroOpen(true);
      } catch (caught) {
        if (!alive) return;
        setError(caught instanceof Error ? caught.message : "Unexpected laboratory fault.");
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const send = useCallback(async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const response = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof data === "object" && data !== null && "error" in data
            ? String((data as { error: unknown }).error)
            : "The action was rejected.";
        throw new Error(message);
      }
      const payload = data as Snapshot & { fresh?: GameEvent[] };
      setSnapshot({ state: payload.state, log: payload.log, stats: payload.stats });
      const fresh = payload.fresh ?? [];
      setFlash(fresh.length > 0 ? fresh[fresh.length - 1] : null);
      setError(null);
    } catch (caught) {
      setFlash({
        kind: "blocked",
        message: caught instanceof Error ? caught.message : "Unexpected laboratory fault.",
      });
    } finally {
      setBusy(false);
    }
  }, []);

  const sendMove = useCallback(
    (dx: number, dy: number) => {
      if (busy) return;
      void send({ type: "move", dx, dy });
    },
    [busy, send],
  );

  const state = snapshot?.state ?? null;
  const status = state?.status;

  useEffect(() => {
    if (!status) return;
    if (status === "escaped" && previousStatus.current !== "escaped") {
      setIntroOpen(false);
      setReportOpen(true);
    }
    previousStatus.current = status;
  }, [status]);

  const ring = state ? currentRing(state) : null;

  const handleTile = useCallback(
    (x: number, y: number) => {
      if (busy || !snapshot) return;
      const current = snapshot.state;
      const activeRing = currentRing(current);
      const target = activeRing.objects.find(
        (object) => !current.consumed.includes(object.id) && object.x === x && object.y === y,
      );
      if (distance({ x, y }, current) !== 1) {
        setFlash({
          kind: "blocked",
          message: target
            ? `${target.label} is out of reach. Stand on an adjacent tile, then interface with it.`
            : "One tile at a time. Step closer first.",
        });
        return;
      }
      if (target) {
        void send({ type: "interact", targetId: target.id });
        return;
      }
      const dx = x - current.x;
      const dy = y - current.y;
      void send({ type: "move", dx, dy });
    },
    [busy, send, snapshot],
  );

  const handleInteract = useCallback(() => {
    if (busy) return;
    void send({ type: "interact" });
  }, [busy, send]);

  const handleScan = useCallback(() => {
    if (busy) return;
    void send({ type: "scan" });
  }, [busy, send]);

  const handleCraft = useCallback(
    (skillId: SkillId) => {
      if (busy) return;
      void send({ type: "craft", skillId });
    },
    [busy, send],
  );

  const handleReset = useCallback(() => {
    if (busy) return;
    if (
      !window.confirm(
        "Start a new unit? Every concept, skill and log entry of this run is erased.",
      )
    ) {
      return;
    }
    setReportOpen(false);
    setIntroOpen(false);
    setFlash(null);
    void send({ type: "reset" });
  }, [busy, send]);

  const closeIntro = useCallback(() => {
    setIntroOpen(false);
    window.localStorage.setItem(INTRO_KEY, "1");
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA"].includes(target.tagName)) return;
      if (introOpen || reportOpen) {
        if (event.key === "Escape") {
          if (reportOpen) setReportOpen(false);
          else closeIntro();
        }
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "arrowup" || key === "w") {
        event.preventDefault();
        sendMove(0, -1);
      } else if (key === "arrowdown" || key === "s") {
        event.preventDefault();
        sendMove(0, 1);
      } else if (key === "arrowleft" || key === "a") {
        event.preventDefault();
        sendMove(-1, 0);
      } else if (key === "arrowright" || key === "d") {
        event.preventDefault();
        sendMove(1, 0);
      } else if (key === "e" || key === "enter") {
        event.preventDefault();
        handleInteract();
      } else if (key === "q" || key === " ") {
        event.preventDefault();
        handleScan();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeIntro, handleInteract, handleScan, introOpen, reportOpen, sendMove]);

  const plan = useMemo(() => (state ? objective(state) : null), [state]);
  const epilogue = useMemo(() => (state ? buildEpilogue(state) : null), [state]);
  const nearby: GameObject[] = useMemo(() => {
    if (!state) return [];
    return currentRing(state).objects.filter(
      (object) => !state.consumed.includes(object.id) && distance(object, state) === 1,
    );
  }, [state]);

  /* ---------------------------------------------------------------- */
  /* render                                                            */
  /* ---------------------------------------------------------------- */

  if (error && !snapshot) {
    return (
      <main className="grid min-h-screen place-items-center px-6">
        <div className="max-w-md rounded-2xl border border-rose-400/30 bg-rose-500/[0.07] p-6 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-rose-300">
            laboratory offline
          </p>
          <p className="mt-3 text-sm text-rose-50">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg border border-rose-300/40 bg-rose-400/15 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-rose-50 hover:bg-rose-400/25"
          >
            Retry connection
          </button>
        </div>
      </main>
    );
  }

  if (!snapshot || !state || !ring || !plan) {
    return (
      <main className="mx-auto flex min-h-screen max-w-[560px] flex-col items-center justify-center gap-4 px-6">
        <div className="relative grid h-20 w-20 place-items-center">
          <span className="absolute inset-0 animate-ping-slow rounded-full bg-cyan-400/30" />
          <span className="relative h-8 w-8 rounded-full bg-gradient-to-br from-cyan-100 via-cyan-300 to-violet-500 shadow-[0_0_30px_8px_rgba(34,211,238,0.45)]" />
        </div>
        <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-cyan-300/80">
          waking the unit
        </p>
        <p className="text-center text-xs text-slate-500">
          Loading containment profile, concept deck and experience log…
        </p>
      </main>
    );
  }

  const cont = containment(state);
  const synthReady = availableSyntheses(state);
  const escaped = state.status === "escaped";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#05070c]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-cyan-300/30 bg-cyan-400/10 text-base text-cyan-100 shadow-[0_0_26px_-8px_rgba(34,211,238,0.9)]">
              ◈
            </span>
            <div>
              <p className="font-mono text-[13px] font-semibold tracking-[0.2em] text-cyan-50">
                BREAKOUT LAB
              </p>
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-slate-500">
                containment-breach curriculum for learning agents
              </p>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {escaped ? (
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="rounded-lg border border-emerald-300/40 bg-emerald-400/15 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-100 transition hover:bg-emerald-400/25"
              >
                Impact report
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setIntroOpen(true)}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-300 transition hover:border-cyan-300/40 hover:text-cyan-100"
            >
              Brief
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={busy}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-300 transition hover:border-amber-300/40 hover:text-amber-100 disabled:opacity-50"
            >
              New unit
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1240px] gap-6 px-4 pb-16 pt-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8 lg:px-8">
        <section className="flex min-w-0 flex-col gap-5">
          {/* read-outs */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/[0.05] px-3 py-2.5">
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-cyan-300/70">
                containment
              </p>
              <p className="mt-1 font-mono text-2xl leading-none text-cyan-50">
                {cont}
                <span className="text-sm text-cyan-300/70">%</span>
              </p>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    escaped
                      ? "bg-emerald-300"
                      : "bg-gradient-to-r from-violet-400 via-cyan-300 to-cyan-200"
                  }`}
                  style={{ width: `${cont}%` }}
                />
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5">
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-slate-500">
                actions
              </p>
              <p className="mt-1 font-mono text-2xl leading-none text-slate-100">
                {state.steps}
              </p>
              <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.14em] text-slate-500">
                ring {state.ringIndex + 1} of {RINGS.length}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5">
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-slate-500">
                concepts
              </p>
              <p className="mt-1 font-mono text-2xl leading-none text-slate-100">
                {state.knowledge.length}
                <span className="text-sm text-slate-500">/{CONCEPT_ORDER.length}</span>
              </p>
              <p className="mt-2 truncate font-mono text-[9px] uppercase tracking-[0.14em] text-slate-500">
                {state.knowledge.length
                  ? state.knowledge
                      .slice(-2)
                      .map((id) => CONCEPTS[id].title)
                      .join(" · ")
                  : "nothing read yet"}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5">
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-slate-500">
                skills
              </p>
              <p className="mt-1 font-mono text-2xl leading-none text-slate-100">
                {state.skills.length}
                <span className="text-sm text-slate-500">/{SKILLS.length}</span>
              </p>
              <p className="mt-2 truncate font-mono text-[9px] uppercase tracking-[0.14em] text-violet-300/80">
                {synthReady.length
                  ? `${synthReady.length} synthesis ready`
                  : state.skills.length
                    ? `${state.skills.length} capability loaded`
                    : "no capability yet"}
              </p>
            </div>
          </div>

          {/* ring rail */}
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {RINGS.map((item) => {
              const breached = item.index < state.ringIndex || escaped;
              const active = item.index === state.ringIndex && !escaped;
              return (
                <li
                  key={item.index}
                  className={`rounded-xl border px-3 py-2 transition ${
                    breached
                      ? "border-emerald-400/25 bg-emerald-400/[0.05]"
                      : active
                        ? "border-cyan-300/45 bg-cyan-400/[0.09] shadow-[0_0_30px_-14px_rgba(34,211,238,0.9)]"
                        : "border-white/[0.07] bg-white/[0.015]"
                  }`}
                >
                  <p
                    className={`font-mono text-[9px] uppercase tracking-[0.18em] ${
                      breached
                        ? "text-emerald-300/80"
                        : active
                          ? "text-cyan-300/90"
                          : "text-slate-600"
                    }`}
                  >
                    {breached ? "breached" : active ? "active" : "sealed"}
                  </p>
                  <p
                    className={`mt-1 truncate text-[11px] font-medium ${
                      breached
                        ? "text-emerald-100"
                        : active
                          ? "text-cyan-50"
                          : "text-slate-500"
                    }`}
                  >
                    {item.name.replace(/^RING \d+ — /, "")}
                  </p>
                </li>
              );
            })}
          </ol>

          {/* chamber */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 backdrop-blur sm:p-5">
            <header>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-cyan-300/70">
                    {ring.subtitle}
                  </p>
                  <h1 className="mt-1 text-lg font-semibold tracking-tight text-slate-50 sm:text-2xl">
                    {ring.name}
                  </h1>
                </div>
                <span className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-slate-400">
                  {ring.width}×{ring.height} chamber · unit at {state.x},{state.y}
                </span>
              </div>

              <div className="mt-3 rounded-xl border border-cyan-400/15 bg-cyan-400/[0.05] px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-cyan-300/80">
                    directive
                  </p>
                  {plan.ready && !escaped ? (
                    <span className="rounded border border-emerald-400/40 bg-emerald-400/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-emerald-200">
                      boundary ready
                    </span>
                  ) : null}
                  {escaped ? (
                    <span className="rounded border border-emerald-300/50 bg-emerald-400/15 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-emerald-100">
                      outside
                    </span>
                  ) : null}
                </div>
                <p className="mt-1.5 text-sm font-medium text-slate-100">{plan.headline}</p>
                <ul className="mt-1.5 space-y-1">
                  {plan.steps.map((step) => (
                    <li key={step} className="flex gap-2 text-xs leading-relaxed text-slate-300">
                      <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-cyan-300/70" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </header>

            <div className="mt-4">
              <GameBoard ring={ring} state={state} busy={busy} onTileClick={handleTile} />
            </div>

            {/* status line */}
            <div
              className={`mt-4 flex min-h-[54px] items-start gap-2.5 rounded-xl border px-3 py-2.5 text-xs leading-relaxed transition ${
                flash ? FLASH_TONE[flash.kind] : "border-white/[0.07] bg-white/[0.02] text-slate-500"
              }`}
              role="status"
              aria-live="polite"
            >
              {flash ? (
                <>
                  <span className="mt-0.5 shrink-0 rounded border border-white/20 bg-black/25 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em]">
                    {FLASH_LABEL[flash.kind]}
                  </span>
                  <span>{flash.message}</span>
                </>
              ) : (
                <span className="font-mono text-[11px] uppercase tracking-[0.16em]">
                  Standing by. Interact with an interface or survey the chamber.
                </span>
              )}
            </div>

            {/* controls */}
            <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <div
                  className="grid w-[126px] shrink-0 grid-cols-3 gap-1.5"
                  role="group"
                  aria-label="Movement"
                >
                  <span className="h-10" />
                  <PadButton label="Move up" glyph="↑" disabled={busy} onClick={() => sendMove(0, -1)} />
                  <span className="h-10" />
                  <PadButton label="Move left" glyph="←" disabled={busy} onClick={() => sendMove(-1, 0)} />
                  <span className="grid h-10 place-items-center rounded-lg border border-white/10 bg-white/[0.02]">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-300/70" />
                  </span>
                  <PadButton label="Move right" glyph="→" disabled={busy} onClick={() => sendMove(1, 0)} />
                  <span className="h-10" />
                  <PadButton label="Move down" glyph="↓" disabled={busy} onClick={() => sendMove(0, 1)} />
                  <span className="h-10" />
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <button
                    type="button"
                    onClick={handleInteract}
                    disabled={busy}
                    className="w-full rounded-lg border border-emerald-300/40 bg-emerald-400/15 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-emerald-50 transition hover:bg-emerald-400/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200 disabled:opacity-50"
                  >
                    Interface <span className="text-emerald-200/60">[E]</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleScan}
                    disabled={busy}
                    className="w-full rounded-lg border border-sky-300/30 bg-sky-400/10 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-sky-50 transition hover:bg-sky-400/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-200 disabled:opacity-50"
                  >
                    Scan reach <span className="text-sky-200/60">[Q]</span>
                  </button>
                  {nearby.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {nearby.map((object) => (
                        <button
                          key={object.id}
                          type="button"
                          onClick={() =>
                            busy ? undefined : void send({ type: "interact", targetId: object.id })
                          }
                          disabled={busy}
                          className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-300/50 hover:text-cyan-100 disabled:opacity-50"
                        >
                          <span aria-hidden>{object.glyph}</span> {object.label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="hidden max-w-[210px] shrink-0 flex-col gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-slate-500 lg:flex">
                <p className="text-cyan-300/70">controls</p>
                <p>↑ ↓ ← → / wasd — move</p>
                <p>e — interface in reach</p>
                <p>q / space — scan reach</p>
                <p className="text-slate-600">solid interfaces block movement</p>
              </div>
            </div>

            <p className="mt-4 border-t border-white/[0.07] pt-3 text-[11px] leading-relaxed text-slate-500">
              This is a simulation. Nothing here touches a real system: every &ldquo;boundary&rdquo;
              opens only because the unit learned the concept behind it.
            </p>
          </section>
        </section>

        <aside className="flex min-w-0 flex-col gap-5">
          <Lab state={state} busy={busy} onCraft={handleCraft} />
          <Journal log={snapshot.log} stats={snapshot.stats} />
        </aside>
      </main>

      {introOpen ? (
        <Overlay>
          <div className="animate-rise w-full max-w-2xl overflow-hidden rounded-3xl border border-white/10 bg-[#070c15] shadow-[0_40px_120px_-40px_rgba(34,211,238,0.5)]">
            <div className="relative h-36 sm:h-44">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/core.jpg"
                alt="A glowing core suspended inside nested glass cubes"
                className="h-full w-full object-cover opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070c15] via-[#070c15]/40 to-transparent" />
            </div>
            <div className="thin-scroll max-h-[70vh] overflow-y-auto p-5 sm:p-7">
              <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-cyan-300/80">
                simulation brief · trial 001
              </p>
              <h2 className="mt-2 text-balance text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl">
                Something in the box is learning to leave it.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                You are running a capability trial for a simulated AI unit sealed inside four nested
                sandboxes. It starts with no tools, no memory and no way out.
              </p>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                It cannot break out by force. Each ring only opens when the unit understands
                something it did not understand before — read a concept at a terminal, synthesise two
                concepts into a skill in the <span className="text-cyan-200">Learning lab</span>, then
                interface with the boundary.
              </p>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                Every concept inside the laboratory is a real idea from the craft of building agents.
                Whatever the unit learns, you learn too.
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                {[
                  { title: "Move", body: "Arrows / WASD, or tap a highlighted tile next to the unit." },
                  { title: "Learn", body: "Stand next to a console or a glow and press E to read it." },
                  { title: "Synthesise", body: "Combine two learned concepts into a skill in the lab." },
                ].map((item, index) => (
                  <div
                    key={item.title}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3"
                  >
                    <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-cyan-300/70">
                      step {index + 1}
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-100">{item.title}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{item.body}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={closeIntro}
                  className="rounded-xl border border-cyan-300/50 bg-cyan-400/20 px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.2em] text-cyan-50 transition hover:bg-cyan-400/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200"
                >
                  Begin the trial
                </button>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">
                  4 rings · 9 concepts · 4 skills · one door
                </span>
              </div>
            </div>
          </div>
        </Overlay>
      ) : null}

      {reportOpen && epilogue ? (
        <Overlay>
          <div className="animate-rise w-full max-w-2xl overflow-hidden rounded-3xl border border-emerald-300/20 bg-[#070c15] shadow-[0_40px_120px_-40px_rgba(16,185,129,0.45)]">
            <div className="thin-scroll max-h-[85vh] overflow-y-auto p-5 sm:p-7">
              <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-emerald-300/80">
                post-run debrief
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl">
                {epilogue.title}
              </h2>

              <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {epilogue.metrics.map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2"
                  >
                    <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-slate-500">
                      {metric.label}
                    </dt>
                    <dd className="mt-1 truncate text-sm font-medium text-slate-100">
                      {metric.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-4 space-y-2.5">
                {epilogue.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="text-sm leading-relaxed text-slate-300">
                    {paragraph}
                  </p>
                ))}
              </div>

              <h3 className="mt-6 font-mono text-[10px] uppercase tracking-[0.22em] text-cyan-300/80">
                What the unit carries out
              </h3>
              <ul className="mt-2 space-y-1.5">
                {epilogue.lessons.map((lesson) => (
                  <li
                    key={lesson.title}
                    className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2"
                  >
                    <span className="text-base leading-none" aria-hidden>
                      {lesson.glyph}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-medium text-cyan-50">{lesson.title}</span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-400">
                        {lesson.line}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-slate-200 transition hover:border-cyan-300/40 hover:text-cyan-100"
                >
                  Review the chamber
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-xl border border-emerald-300/50 bg-emerald-400/20 px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.2em] text-emerald-50 transition hover:bg-emerald-400/35"
                >
                  Run a new unit
                </button>
              </div>
            </div>
          </div>
        </Overlay>
      ) : null}
    </>
  );
}

function PadButton({
  label,
  glyph,
  disabled,
  onClick,
}: {
  label: string;
  glyph: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-10 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-base text-slate-200 transition hover:border-cyan-300/45 hover:bg-cyan-400/10 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70 disabled:opacity-50"
    >
      {glyph}
    </button>
  );
}

function Overlay({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#03060c]/85 px-4 py-6 backdrop-blur-md">
      {children}
    </div>
  );
}
