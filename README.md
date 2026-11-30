# Unitly

Instant, zero-login QPI calculator for Ateneo de Davao University students. Pick your program, enter grades, and see
Semestral, Yearly and Cumulative QPI update as you type. Everything is saved in your browser (`localStorage`).

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run test     # unit tests for grade parsing, QPI math, storage
npm run build    # static site in dist/ — deploy anywhere (Netlify, Vercel, GitHub Pages)
```

## Curriculum data

The app reads `public/data/curriculum.json`. The one in the repo is **sample data** (two programs). To load the real
curriculum:

```bash
pip install requests
python fetch_curriculum.py
```

That writes straight to `public/data/curriculum.json` (use `--output` to change it). No code changes are needed — the
file shape matches `src/types/curriculum.ts`.

## How QPI is computed

- `QPI = Σ(grade point × units) / Σ units`, over subjects with a numeric grade (A–F/FD) **and** units > 0.
- Scale: A 4.0 · B+ 3.5 · B 3.0 · C+ 2.5 · C 2.0 · D 1.0 · F/FD 0.0.
- W, WP, S, U, INC and blanks are excluded. 0-unit subjects (NSTP, seminars) never count.
- Yearly and Cumulative QPI pool units across semesters (not an average of semester QPIs).
- Honors: Summa ≥ 3.85, Magna ≥ 3.65, Cum Laude ≥ 3.45; Dean's List ≥ 3.35 per semester. These live in
  `src/lib/qpi.ts` — **verify against the current AdDU Student Handbook**.

## What-if mode

Grades in any semester count toward the QPI. Tick **Completed** on the semesters you've actually finished: the header
then shows **Actual** (completed semesters only) next to **Projected** (everything you've typed), and unfinished
semesters with grades get a dashed "Projected" border.

## Project layout

```
src/
  types/curriculum.ts        data schema
  lib/grades.ts              grade scale + parser
  lib/qpi.ts                 QPI, honors, formatting
  lib/storage.ts             localStorage, export/import
  hooks/useCurriculum.ts     loads curriculum.json
  hooks/useProgramState.ts   per-program grades / custom subjects, autosave
  hooks/useQpiCalculator.ts  builds semester / year / cumulative results
  components/                ProgramSelector, StickyQpiHeader, YearSection, SemesterCard, SubjectRow, GradeInput, Toolbar
```
