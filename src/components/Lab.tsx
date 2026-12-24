"use client";

import { useState } from "react";
import {
  CONCEPTS,
  CONCEPT_ORDER,
  SKILLS,
  type ConceptId,
  type SkillId,
} from "@/lib/game/content";
import type { RunState } from "@/lib/game/engine";

interface LabProps {
  state: RunState;
  busy: boolean;
  onCraft: (skillId: SkillId) => void;
}

function RecipeChip({
  conceptId,
  owned,
}: {
  conceptId: ConceptId;
  owned: boolean;
}) {
  const concept = CONCEPTS[conceptId];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-mono ${
        owned
          ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-200"
          : "border-white/10 bg-white/[0.03] text-slate-500"
      }`}
    >
      <span aria-hidden>{owned ? concept.glyph : "🔒"}</span>
      {owned ? concept.title : "unread"}
    </span>
  );
}

export default function Lab({ state, busy, onCraft }: LabProps) {
  const [openConcept, setOpenConcept] = useState<ConceptId | null>(null);

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 backdrop-blur sm:p-5">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.22em] text-cyan-300/80">
          Learning lab
        </h2>
        <span className="font-mono text-[11px] text-slate-500">
          {state.knowledge.length}/{CONCEPT_ORDER.length} concepts · {state.skills.length}/
          {SKILLS.length} skills
        </span>
      </header>

      <p className="mt-2 text-xs leading-relaxed text-slate-400">
        Read a concept at a terminal, then combine two concepts here to build a capability. Skills
        are the only key this laboratory accepts.
      </p>

      {/* synthesis station */}
      <div className="mt-5">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500">
          Synthesis station
        </h3>
        <ul className="mt-2 space-y-2">
          {SKILLS.map((skill) => {
            const owned = state.skills.includes(skill.id);
            const inputs = skill.recipe.map((id) => state.knowledge.includes(id));
            const ready = !owned && inputs.every(Boolean);
            return (
              <li
                key={skill.id}
                className={`rounded-xl border p-3 transition ${
                  owned
                    ? "border-emerald-400/30 bg-emerald-400/[0.06]"
                    : ready
                      ? "border-violet-400/45 bg-violet-500/[0.09] shadow-[0_0_28px_-12px_rgba(167,139,250,0.9)]"
                      : "border-white/[0.07] bg-white/[0.015]"
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 text-lg leading-none ${
                      owned || ready ? "" : "opacity-35 grayscale"
                    }`}
                    aria-hidden
                  >
                    {owned ? "✅" : skill.glyph}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p
                        className={`text-sm font-medium ${
                          owned ? "text-emerald-100" : ready ? "text-violet-100" : "text-slate-400"
                        }`}
                      >
                        {skill.title}
                      </p>
                      {owned ? (
                        <span className="rounded border border-emerald-400/30 bg-emerald-400/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-widest text-emerald-300">
                          built
                        </span>
                      ) : ready ? (
                        <span className="rounded border border-violet-400/40 bg-violet-400/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-widest text-violet-200">
                          inputs ready
                        </span>
                      ) : null}
                    </div>
                    <p
                      className={`mt-0.5 text-xs leading-relaxed ${
                        owned || ready ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      {skill.blurb}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {skill.recipe.map((conceptId, index) => (
                        <span key={`${skill.id}-${conceptId}`} className="flex items-center gap-1.5">
                          {index === 1 ? (
                            <span className="font-mono text-[11px] text-slate-500">+</span>
                          ) : null}
                          <RecipeChip
                            conceptId={conceptId}
                            owned={state.knowledge.includes(conceptId)}
                          />
                        </span>
                      ))}
                    </div>
                    {owned ? (
                      <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-emerald-300/90">
                        {skill.power}
                      </p>
                    ) : null}
                    {ready ? (
                      <button
                        type="button"
                        onClick={() => onCraft(skill.id)}
                        disabled={busy}
                        className="mt-3 w-full rounded-lg border border-violet-300/50 bg-violet-400/20 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-violet-50 transition hover:bg-violet-400/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-200 disabled:cursor-progress disabled:opacity-60"
                      >
                        Synthesise {skill.title}
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* concept deck */}
      <div className="mt-6">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500">
          Concept deck
        </h3>
        <ul className="mt-2 space-y-1.5">
          {CONCEPT_ORDER.map((conceptId) => {
            const concept = CONCEPTS[conceptId];
            const learned = state.knowledge.includes(conceptId);
            const open = openConcept === conceptId;
            if (!learned) {
              return (
                <li
                  key={conceptId}
                  className="flex items-center gap-3 rounded-lg border border-white/[0.05] bg-white/[0.012] px-3 py-2"
                >
                  <span className="text-sm opacity-25 grayscale" aria-hidden>
                    {concept.glyph}
                  </span>
                  <span className="flex-1 truncate text-xs text-slate-600">
                    {concept.title}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-slate-600">
                    unread
                  </span>
                </li>
              );
            }
            return (
              <li
                key={conceptId}
                className="overflow-hidden rounded-lg border border-cyan-400/20 bg-cyan-400/[0.045]"
              >
                <button
                  type="button"
                  onClick={() => setOpenConcept(open ? null : conceptId)}
                  aria-expanded={open}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-cyan-400/[0.08] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/60"
                >
                  <span className="text-base leading-none" aria-hidden>
                    {concept.glyph}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-cyan-50">
                      {concept.title}
                    </span>
                    <span className="block truncate font-mono text-[10px] uppercase tracking-widest text-cyan-300/60">
                      {concept.domain}
                    </span>
                  </span>
                  <span className="font-mono text-[10px] text-cyan-300/60">
                    {open ? "−" : "+"}
                  </span>
                </button>
                {open ? (
                  <div className="border-t border-cyan-400/15 px-3 py-2.5">
                    <p className="text-xs leading-relaxed text-cyan-100/90">{concept.summary}</p>
                    <ul className="mt-2 space-y-1.5">
                      {concept.lessons.map((lesson) => (
                        <li
                          key={lesson}
                          className="flex gap-2 text-[11px] leading-relaxed text-slate-300"
                        >
                          <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-cyan-300/70" />
                          <span>{lesson}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
