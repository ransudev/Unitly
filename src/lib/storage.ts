export interface CustomSubject {
  id: string;
  code: string;
  title: string;
  units: number;
}

/** Everything a student enters for one program. Section keys look like "1-2" (year-semester) or "other". */
export interface ProgramState {
  grades: Record<string, string>;
  unitOverrides: Record<string, number>;
  custom: Record<string, CustomSubject[]>;
  completed: Record<string, boolean>;
}

export const emptyState = (): ProgramState => ({ grades: {}, unitOverrides: {}, custom: {}, completed: {} });

const PREFIX = "unitly:v1:";
const OLD_PREFIX = "blueqpi:v1:"; // name before the rename to Unitly

/** One-time move of data saved under the old app name, so nobody loses grades. */
(function migrateOldKeys() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(OLD_PREFIX)) continue;
      const nk = PREFIX + k.slice(OLD_PREFIX.length);
      if (localStorage.getItem(nk) === null) localStorage.setItem(nk, localStorage.getItem(k) ?? "");
      localStorage.removeItem(k);
    }
  } catch {
    /* storage unavailable */
  }
})();
export const KEYS = {
  lastProgram: `${PREFIX}last-program`,
  theme: `${PREFIX}theme`,
  program: (code: string) => `${PREFIX}program:${code}`,
};

export function readItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeItem(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage blocked or full — app keeps working in memory */
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Validate and normalise anything that claims to be a ProgramState. Returns null if unusable. */
export function sanitizeState(v: unknown): ProgramState | null {
  if (!isObj(v)) return null;
  const out = emptyState();

  if (isObj(v.grades))
    for (const [k, g] of Object.entries(v.grades)) if (typeof g === "string") out.grades[k] = g;

  if (isObj(v.unitOverrides))
    for (const [k, u] of Object.entries(v.unitOverrides))
      if (typeof u === "number" && Number.isFinite(u) && u >= 0) out.unitOverrides[k] = u;

  if (isObj(v.completed))
    for (const [k, c] of Object.entries(v.completed)) if (c === true) out.completed[k] = true;

  if (isObj(v.custom))
    for (const [k, list] of Object.entries(v.custom)) {
      if (!Array.isArray(list)) continue;
      const clean = list.filter(
        (s): s is CustomSubject =>
          isObj(s) && typeof s.id === "string" && typeof s.code === "string" && typeof s.title === "string" &&
          typeof s.units === "number" && Number.isFinite(s.units) && s.units >= 0,
      );
      if (clean.length) out.custom[k] = clean.map(({ id, code, title, units }) => ({ id, code, title, units }));
    }

  return out;
}

export function loadProgramState(code: string): ProgramState {
  const raw = readItem(KEYS.program(code));
  if (!raw) return emptyState();
  try {
    return sanitizeState(JSON.parse(raw)) ?? emptyState();
  } catch {
    return emptyState();
  }
}

export function saveProgramState(code: string, state: ProgramState): void {
  writeItem(KEYS.program(code), JSON.stringify(state));
}

export interface BackupFile {
  app: "Unitly";
  version: 1;
  program: string;
  curriculumFetchedAt: string;
  exportedAt: string;
  state: ProgramState;
}

export function downloadBackup(program: string, fetchedAt: string, state: ProgramState): void {
  const backup: BackupFile = {
    app: "Unitly",
    version: 1,
    program,
    curriculumFetchedAt: fetchedAt,
    exportedAt: new Date().toISOString(),
    state,
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `unitly-${program.replace(/\s+/g, "")}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Parse an uploaded backup. Accepts a full BackupFile or a bare ProgramState. */
export function parseBackup(text: string): { program: string | null; state: ProgramState } | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (isObj(data) && "state" in data) {
    const state = sanitizeState(data.state);
    return state ? { program: typeof data.program === "string" ? data.program : null, state } : null;
  }
  const state = sanitizeState(data);
  return state ? { program: null, state } : null;
}
