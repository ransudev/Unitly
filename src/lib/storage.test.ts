import { describe, expect, it } from "vitest";
import { parseBackup, sanitizeState } from "./storage";

describe("sanitizeState", () => {
  it("drops malformed fields", () => {
    const s = sanitizeState({
      grades: { a: "A", b: 4 },
      unitOverrides: { a: 3, b: -1, c: "x" },
      completed: { "1-1": true, "1-2": "yes" },
      custom: { "1-1": [{ id: "c1", code: "X", title: "Y", units: 3 }, { id: 2 }] },
    });
    expect(s).toEqual({
      grades: { a: "A" },
      unitOverrides: { a: 3 },
      completed: { "1-1": true },
      custom: { "1-1": [{ id: "c1", code: "X", title: "Y", units: 3 }] },
    });
  });

  it("rejects non-objects", () => {
    expect(sanitizeState(null)).toBeNull();
    expect(sanitizeState([])).toBeNull();
  });
});

describe("parseBackup", () => {
  it("reads a full backup file", () => {
    const r = parseBackup(JSON.stringify({ app: "Unitly", program: "BS CS", state: { grades: { x: "B" } } }));
    expect(r?.program).toBe("BS CS");
    expect(r?.state.grades).toEqual({ x: "B" });
  });

  it("returns null for junk", () => {
    expect(parseBackup("not json")).toBeNull();
    expect(parseBackup("42")).toBeNull();
  });
});
