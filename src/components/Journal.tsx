"use client";

import type { EventKind } from "@/lib/game/engine";

export interface JournalEntry {
  id: number;
  kind: EventKind;
  message: string;
  ringIndex: number;
  createdAt: string;
}

export interface ArchiveStats {
  runs: number;
  escapes: number;
  conceptsLearned: number;
  skillsBuilt: number;
}

const KIND_STYLE: Record<EventKind, { label: string; tone: string }> = {
  system: { label: "sys", tone: "border-slate-500/30 bg-slate-500/10 text-slate-300" },
  move: { label: "move", tone: "border-white/10 bg-white/5 text-slate-400" },
  scan: { label: "scan", tone: "border-sky-400/30 bg-sky-400/10 text-sky-200" },
  learn: { label: "learn", tone: "border-cyan-400/35 bg-cyan-400/10 text-cyan-100" },
  craft: { label: "synth", tone: "border-violet-400/35 bg-violet-400/10 text-violet-100" },
  breach: { label: "breach", tone: "border-emerald-400/35 bg-emerald-400/10 text-emerald-100" },
  blocked: { label: "blocked", tone: "border-amber-400/35 bg-amber-400/10 text-amber-100" },
  escape: { label: "escape", tone: "border-emerald-300/60 bg-emerald-400/20 text-emerald-50" },
};

interface JournalProps {
  log: JournalEntry[];
  stats: ArchiveStats | null;
}

export default function Journal({ log, stats }: JournalProps) {
  const entries = [...log].reverse().slice(0, 60);

  return (
    <section className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.02] p-4 backdrop-blur sm:p-5">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.22em] text-cyan-300/80">
          Experience log
        </h2>
        <span className="font-mono text-[11px] text-slate-500">{log.length} entries</span>
      </header>

      <div className="thin-scroll mt-3 max-h-[320px] space-y-1.5 overflow-y-auto pr-1">
        {entries.length === 0 ? (
          <p className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-slate-500">
            No experience recorded yet. Every action the unit takes is written here — this log is
            its memory.
          </p>
        ) : null}
        {entries.map((entry) => {
          const style = KIND_STYLE[entry.kind] ?? KIND_STYLE.system;
          return (
            <article
              key={entry.id}
              className="animate-rise rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span
                  className={`rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] ${style.tone}`}
                >
                  {style.label}
                </span>
                <span className="font-mono text-[9px] uppercase tracking-widest text-slate-600">
                  ring {entry.ringIndex}
                </span>
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-300">
                {entry.message}
              </p>
            </article>
          );
        })}
      </div>

      {stats ? (
        <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-3 font-mono text-[10px] uppercase tracking-widest text-slate-500">
          <div className="flex items-baseline justify-between gap-2">
            <dt>units tested</dt>
            <dd className="text-slate-300">{stats.runs}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <dt>escaped</dt>
            <dd className="text-emerald-300">{stats.escapes}</dd>
          </div>
          <div className="flex items-baseline justify-between col-span-2 sm:col-span-1">
            <dt>concepts held</dt>
            <dd className="text-cyan-300">{stats.conceptsLearned}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <dt>skills built</dt>
            <dd className="text-violet-300">{stats.skillsBuilt}</dd>
          </div>
        </dl>
      ) : null}
    </section>
  );
}
