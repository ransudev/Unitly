import type { QpiSummary } from "../hooks/useQpiCalculator";
import { formatQpi, formatUnits, latinHonor } from "../lib/qpi";
import { ThemeToggle } from "./ThemeToggle";
import { Logo } from "./Logo";

interface Props {
  programCode: string | null;
  summary: QpiSummary | null;
  precise: boolean;
  onTogglePrecise: () => void;
  onChangeProgram: () => void;
}

function Honor({ qpi }: { qpi: number | null }) {
  const honor = latinHonor(qpi);
  if (!honor) return null;
  return (
    <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-amber-950">{honor}</span>
  );
}

export function StickyQpiHeader({ programCode, summary, precise, onTogglePrecise, onChangeProgram }: Props) {
  const cum = summary?.cumulative;
  const actual = summary?.actual;

  return (
    <header className="sticky top-0 z-20 bg-addu-dark text-white shadow-lg shadow-addu-dark/20">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2.5 sm:gap-5">
        <div className="shrink-0">
          <span className="sm:hidden">
            <Logo showName={!summary} />
          </span>
          <span className="hidden sm:block">
            <Logo />
          </span>
        </div>

        {summary && cum ? (
          <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-6">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[10px] font-medium tracking-wide text-white/60 uppercase">
                {actual ? "Projected" : "Cumulative QPI"}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-mono text-2xl leading-tight font-bold tabular-nums sm:text-3xl">
                  {formatQpi(cum.qpi, precise)}
                </span>
                <Honor qpi={cum.qpi} />
              </div>
            </div>

            {actual && (
              <div className="min-w-0 border-l border-white/15 pl-3 sm:pl-6">
                <div className="text-[10px] font-medium tracking-wide text-white/60 uppercase">Actual</div>
                <div className="font-mono text-xl leading-tight font-bold tabular-nums sm:text-2xl">
                  {formatQpi(actual.qpi, precise)}
                </div>
              </div>
            )}

            <div className="hidden border-l border-white/15 pl-6 sm:block">
              <div className="text-[10px] font-medium tracking-wide text-white/60 uppercase">Units graded</div>
              <div className="font-mono text-lg tabular-nums">
                {formatUnits(cum.gradedUnits)}
                <span className="text-white/50"> / {formatUnits(summary.totalUnits)}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 text-sm text-white/70">Instant QPI calculator for Ateneo de Davao</div>
        )}

        <div className="flex shrink-0 items-center gap-1">
          {summary && (
            <>
              <button
                type="button"
                onClick={onTogglePrecise}
                aria-pressed={precise}
                title="Show 4 decimal places (truncated) for honors checking"
                className={`hidden h-9 rounded-lg px-2 font-mono text-xs sm:block ${
                  precise ? "bg-white text-addu-dark" : "text-white/80 hover:bg-white/10"
                }`}
              >
                .0000
              </button>
              <button
                type="button"
                onClick={onChangeProgram}
                title="Change program"
                className="h-9 max-w-28 truncate rounded-lg bg-white/10 px-2.5 text-xs font-semibold hover:bg-white/20"
              >
                {programCode}
              </button>
            </>
          )}
          <ThemeToggle />
        </div>
      </div>
      {summary && cum && (
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 pb-2 text-[11px] text-white/60 sm:hidden">
          <span>
            {formatUnits(cum.gradedUnits)} / {formatUnits(summary.totalUnits)} units graded
          </span>
          <button
            type="button"
            onClick={onTogglePrecise}
            aria-pressed={precise}
            className={`rounded px-1.5 py-0.5 font-mono ${precise ? "bg-white text-addu-dark" : "text-white/70"}`}
          >
            {precise ? "4 decimals" : "2 decimals"}
          </button>
        </div>
      )}
    </header>
  );
}
