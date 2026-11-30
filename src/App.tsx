import { useMemo, useRef, useState } from "react";
import type { Program } from "./types/curriculum";
import { useCurriculum } from "./hooks/useCurriculum";
import { useProgramState } from "./hooks/useProgramState";
import { useQpiCalculator } from "./hooks/useQpiCalculator";
import { downloadBackup, emptyState, KEYS, parseBackup, readItem, saveProgramState, writeItem } from "./lib/storage";
import { HONORS, DEANS_LIST_MIN } from "./lib/qpi";
import { ProgramSelector } from "./components/ProgramSelector";
import { StickyQpiHeader } from "./components/StickyQpiHeader";
import { YearSection } from "./components/YearSection";
import { Toolbar } from "./components/Toolbar";
import { LogoMark } from "./components/Logo";

export default function App() {
  const curriculum = useCurriculum();
  const programs = curriculum.status === "ready" ? curriculum.data.programs : [];
  const fetchedAt = curriculum.status === "ready" ? curriculum.data.fetchedAt : "";

  const [programCode, setProgramCode] = useState<string | null>(() => readItem(KEYS.lastProgram));
  const program: Program | null = useMemo(
    () => programs.find((p) => p.code === programCode) ?? null,
    [programs, programCode],
  );

  const { state, actions } = useProgramState(program ? program.code : null);
  const summary = useQpiCalculator(program, state);
  const [precise, setPrecise] = useState(false);
  const selectorRef = useRef<HTMLInputElement>(null);

  const selectProgram = (p: Program) => {
    setProgramCode(p.code);
    writeItem(KEYS.lastProgram, p.code);
  };

  const hasData =
    Object.keys(state.grades).length > 0 ||
    Object.keys(state.custom).length > 0 ||
    Object.keys(state.unitOverrides).length > 0 ||
    Object.keys(state.completed).length > 0;

  const handleImport = async (file: File) => {
    const parsed = parseBackup(await file.text());
    if (!parsed) {
      alert("That file isn't a Unitly backup.");
      return;
    }
    const target = parsed.program && programs.some((p) => p.code === parsed.program) ? parsed.program : program?.code;
    if (!target) {
      alert("Pick a program first, then import.");
      return;
    }
    if (!confirm(`Replace your saved data for ${target} with this backup?`)) return;
    if (target === program?.code) {
      actions.replace(parsed.state);
    } else {
      saveProgramState(target, parsed.state);
      setProgramCode(target);
      writeItem(KEYS.lastProgram, target);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <StickyQpiHeader
        programCode={program?.code ?? null}
        summary={summary}
        precise={precise}
        onTogglePrecise={() => setPrecise((p) => !p)}
        onChangeProgram={() => {
          window.scrollTo({ top: 0, behavior: "smooth" });
          setTimeout(() => selectorRef.current?.focus(), 250);
        }}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-16">
        <section className={program ? "mb-6" : "mx-auto max-w-2xl pt-10 sm:pt-20"}>
          {!program && (
            <div className="mb-6 text-center">
              <LogoMark className="mx-auto mb-5 size-16 rounded-2xl shadow-lg shadow-addu/30" />
              <h1 className="text-3xl font-black tracking-tight text-addu-dark sm:text-4xl dark:text-white">
                Your QPI, <span className="text-addu dark:text-addu-light">instantly.</span>
              </h1>
              <p className="mt-3 text-slate-600 dark:text-slate-400">
                Pick your AdDU program, type in your grades, and watch your semestral, yearly and cumulative QPI update
                as you go. No login — everything stays in this browser.
              </p>
            </div>
          )}

          {curriculum.status === "loading" && (
            <div className="h-14 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" aria-label="Loading curriculum" />
          )}
          {curriculum.status === "error" && (
            <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              Couldn't load the curriculum ({curriculum.message}). Check that <code>public/data/curriculum.json</code> exists.
            </p>
          )}
          {curriculum.status === "ready" && (
            <ProgramSelector ref={selectorRef} programs={programs} selected={program} onSelect={selectProgram} />
          )}

          {program && (
            <div className="mt-4">
              <h1 className="text-xl font-bold text-addu-dark sm:text-2xl dark:text-white">{program.description}</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {program.code}
                {program.division && ` · ${program.division}`} · Type a grade (A, B+, 3.5…) or tap the arrow. Enter jumps to
                the next subject.
              </p>
              <div className="mt-4">
                <Toolbar
                  hasData={hasData}
                  onExport={() => downloadBackup(program.code, fetchedAt, state)}
                  onImport={handleImport}
                  onClearGrades={() => {
                    if (confirm(`Clear all grades for ${program.code}? Custom subjects and unit edits are kept.`))
                      actions.clearGrades();
                  }}
                  onReset={() => {
                    if (confirm(`Reset ${program.code}? This removes grades, custom subjects, unit edits and completed marks.`))
                      actions.replace(emptyState());
                  }}
                />
              </div>
            </div>
          )}
        </section>

        {summary && (
          <div className="space-y-8">
            {summary.years.length === 0 && <p className="text-slate-500">This program has no subjects in the loaded data.</p>}
            {summary.years.map((y) => (
              <YearSection key={y.key} year={y} actions={actions} precise={precise} />
            ))}
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-6 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <div className="mx-auto max-w-5xl space-y-1.5">
          <p>
            {fetchedAt && (
              <>
                Curriculum data fetched <strong className="font-semibold text-slate-700 dark:text-slate-300">{fetchedAt}</strong> ·{" "}
                {programs.length} programs ·{" "}
              </>
            )}
            Your grades are saved only in this browser.
          </p>
          <p>
            Honors shown are estimates using{" "}
            {HONORS.map((h) => `${h.label} ${h.min.toFixed(2)}`).join(", ")}, and Dean's List {DEANS_LIST_MIN.toFixed(2)}{" "}
            semestral. Confirm cutoffs and any extra requirements in the current AdDU Student Handbook. Unitly is a student
            project, not an official AdDU tool.
          </p>
        </div>
      </footer>
    </div>
  );
}
