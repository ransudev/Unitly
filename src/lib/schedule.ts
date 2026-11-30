import type { Conflict, Day, Meeting, ParseResult, Subject } from '../types/schedule';

export const DAYS: Day[] = ['M', 'T', 'W', 'Th', 'F', 'S', 'Su'];

export const DAY_NAMES: Record<Day, { short: string; long: string }> = {
  M: { short: 'Mon', long: 'Monday' },
  T: { short: 'Tue', long: 'Tuesday' },
  W: { short: 'Wed', long: 'Wednesday' },
  Th: { short: 'Thu', long: 'Thursday' },
  F: { short: 'Fri', long: 'Friday' },
  S: { short: 'Sat', long: 'Saturday' },
  Su: { short: 'Sun', long: 'Sunday' },
};

export const PALETTE_SIZE = 8;

const CODE_RE = /^[A-Z]{2,8}\s?\d{1,4}[A-Z]?$/;
const UNITS_RE = /^(\d+(?:\.\d+)?)(?:\/\d+(?:\.\d+)?)?$/;
const TIME = String.raw`\d{1,2}:\d{2}\s?[AP]M?`;
const SLOT_RE = new RegExp(`^(${TIME})\\s*-\\s*(${TIME})(?:\\s+(.+?))?\\s+([MTWFSuha]+)$`, 'i');
const LINE_RE =
  /^([A-Z]{2,8}\s?\d{1,4}[A-Z]?)\s+(.+?)\s+(\*.*\*)\s*(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)?/;

/** '1:30P' / '1:30 PM' -> minutes from midnight. Returns null if invalid. */
export function parseTime(raw: string): number | null {
  const m = raw.trim().match(/^(\d{1,2}):(\d{2})\s?([AP])M?$/i);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour < 1 || hour > 12 || minute > 59) return null;
  const pm = m[3].toUpperCase() === 'P';
  if (hour === 12) hour = 0;
  return (hour + (pm ? 12 : 0)) * 60 + minute;
}

/** 'TTh' -> ['T', 'Th'], 'MWF' -> ['M', 'W', 'F']. Returns null on unknown letters. */
export function parseDays(raw: string): Day[] | null {
  const days: Day[] = [];
  let i = 0;
  const s = raw.trim();
  while (i < s.length) {
    const two = s.slice(i, i + 2).toLowerCase();
    if (two === 'th') {
      days.push('Th');
      i += 2;
      continue;
    }
    if (two === 'su') {
      days.push('Su');
      i += 2;
      continue;
    }
    if (two === 'sa') {
      days.push('S');
      i += 2;
      continue;
    }
    const one = s[i].toUpperCase();
    if (one === 'M' || one === 'T' || one === 'W' || one === 'F' || one === 'S') {
      days.push(one);
      i += 1;
      continue;
    }
    return null;
  }
  return days.length ? [...new Set(days)] : null;
}

/** 630 -> '10:30 AM' */
export function formatTime(minutes: number): string {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** Parses a schedule cell such as '* 10:30A-12:00P C502 MW *' (may hold several slots). */
function parseScheduleCell(cell: string): { meetings: Meeting[]; bad: string[] } {
  const meetings: Meeting[] = [];
  const bad: string[] = [];
  const slots = cell
    .split('*')
    .map((s) => s.trim().replace(/\s+/g, ' '))
    .filter(Boolean);

  for (const slot of slots) {
    const m = slot.match(SLOT_RE);
    const start = m ? parseTime(m[1]) : null;
    const end = m ? parseTime(m[2]) : null;
    const days = m ? parseDays(m[4]) : null;
    if (!m || start === null || end === null || !days || end <= start) {
      bad.push(slot);
      continue;
    }
    const room = (m[3] ?? '').trim();
    for (const day of days) meetings.push({ day, start, end, room });
  }
  return { meetings, bad };
}

type Row = { code: string; title: string; scheduleCell: string; units: number };

function splitRow(line: string): Row | null {
  const cells = line
    .split('\t')
    .map((c) => c.trim())
    .filter(Boolean);

  if (cells.length >= 3) {
    const codeIdx = cells.findIndex((c) => CODE_RE.test(c.toUpperCase()));
    if (codeIdx !== -1) {
      const rest = cells.slice(codeIdx + 1);
      const schedIdx = rest.findIndex(
        (c) => c.includes('*') || SLOT_RE.test(c) || /^TBA$/i.test(c),
      );
      const title = schedIdx > 0 ? rest.slice(0, schedIdx).join(' ') : (rest[0] ?? '');
      const scheduleCell = schedIdx !== -1 ? rest[schedIdx] : '';
      const after = schedIdx !== -1 ? rest.slice(schedIdx + 1) : rest.slice(1);
      const unitsCell = after.find((c) => UNITS_RE.test(c));
      return {
        code: cells[codeIdx].toUpperCase().replace(/\s+/g, ' '),
        title,
        scheduleCell,
        units: unitsCell ? Number(unitsCell.match(UNITS_RE)![1]) : 0,
      };
    }
  }

  // Fallback for pastes where tabs became spaces.
  const m = line.trim().replace(/\s+/g, ' ').match(LINE_RE);
  if (!m) return null;
  return {
    code: m[1],
    title: m[2],
    scheduleCell: m[3],
    units: m[4] ? Number(m[4].match(UNITS_RE)![1]) : 0,
  };
}

/** Parses the enrolled-subjects table copied from the AdDU SIS. */
export function parseSisSchedule(text: string): ParseResult {
  const subjects: Subject[] = [];
  const warnings: string[] = [];

  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (/SUBJ\.?\s*NO|DESCRIPTIVE\s+TITLE/i.test(line)) continue;

    const row = splitRow(line);
    if (!row) {
      warnings.push(`Skipped a line we couldn't read: "${line.trim().slice(0, 60)}"`);
      continue;
    }

    const { meetings, bad } = parseScheduleCell(row.scheduleCell);
    if (!row.scheduleCell || (meetings.length === 0 && bad.length === 0)) {
      warnings.push(`${row.code} has no schedule listed.`);
    }
    for (const slot of bad) {
      warnings.push(`${row.code}: couldn't place "${slot}" on the calendar.`);
    }

    const existing = subjects.find((s) => s.code === row.code);
    if (existing) {
      existing.meetings.push(...meetings);
      continue;
    }

    subjects.push({
      code: row.code,
      title: row.title,
      units: row.units,
      meetings,
      colorIndex: subjects.length % PALETTE_SIZE,
    });
  }

  return { subjects, warnings };
}

/** Pairs of meetings that overlap on the same day. */
export function findConflicts(subjects: Subject[]): Conflict[] {
  const all = subjects.flatMap((subject) =>
    subject.meetings.map((meeting) => ({ subject, meeting })),
  );
  const conflicts: Conflict[] = [];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      if (a.subject === b.subject) continue;
      if (a.meeting.day !== b.meeting.day) continue;
      if (a.meeting.start < b.meeting.end && b.meeting.start < a.meeting.end) {
        conflicts.push({ day: a.meeting.day, a, b });
      }
    }
  }
  return conflicts;
}

/** Meetings on a given day, sorted by start time. */
export function meetingsForDay(subjects: Subject[], day: Day) {
  return subjects
    .flatMap((subject) =>
      subject.meetings.filter((m) => m.day === day).map((meeting) => ({ subject, meeting })),
    )
    .sort((x, y) => x.meeting.start - y.meeting.start);
}

/** Days that have at least one class (always includes Mon–Fri). */
export function activeDays(subjects: Subject[]): Day[] {
  const used = new Set(subjects.flatMap((s) => s.meetings.map((m) => m.day)));
  return DAYS.filter((d) => used.has(d) || ['M', 'T', 'W', 'Th', 'F'].includes(d));
}
