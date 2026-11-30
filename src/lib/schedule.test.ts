import { describe, expect, it } from 'vitest';
import {
  activeDays,
  findConflicts,
  formatTime,
  meetingsForDay,
  parseDays,
  parseSisSchedule,
  parseTime,
} from './schedule';

const SAMPLE = [
  'SUBJ. NO\tDESCRIPTIVE TITLE\tSCHEDULE\tUNIT\tRequired',
  '\tCS 3142\tALGORITHMS AND COMPLEXITY\t* 10:30A-12:00P C502 MW * \t3/3\t',
  '\tCS 3143\tAUTOMATA THEORY AND FORMAL LANGUAGES\t* 1:30P-3:00P F504 MW * \t3/3\t',
  '\tCS 3144\tHUMAN COMPUTER INTERACTION\t* 3:00P-4:30P C406 TTh * \t3/3\t',
  '\tCS 3145\tSOFTWARE ENGINEERING 2\t* 7:30A-10:00A F613F MW * \t3/5\t',
  '\tGE 4120\tELECTIVE 3\t* 12:00P-1:30P F302 TTh * \t3/3\t',
  '\tMATH 2138\tLINEAR ALGEBRA\t* 4:30P-6:00P C301 TTh * \t3/3',
].join('\n');

describe('parseTime', () => {
  it('handles AM, PM and the noon/midnight edges', () => {
    expect(parseTime('7:30A')).toBe(450);
    expect(parseTime('1:30P')).toBe(810);
    expect(parseTime('12:00P')).toBe(720);
    expect(parseTime('12:00A')).toBe(0);
    expect(parseTime('4:30 PM')).toBe(990);
    expect(parseTime('nope')).toBeNull();
  });
});

describe('parseDays', () => {
  it('reads multi-letter day codes', () => {
    expect(parseDays('TTh')).toEqual(['T', 'Th']);
    expect(parseDays('MWF')).toEqual(['M', 'W', 'F']);
    expect(parseDays('S')).toEqual(['S']);
    expect(parseDays('ThSu')).toEqual(['Th', 'Su']);
    expect(parseDays('X')).toBeNull();
  });
});

describe('formatTime', () => {
  it('formats minutes as 12-hour time', () => {
    expect(formatTime(630)).toBe('10:30 AM');
    expect(formatTime(720)).toBe('12:00 PM');
    expect(formatTime(1080)).toBe('6:00 PM');
  });
});

describe('parseSisSchedule', () => {
  it('parses the SIS sample', () => {
    const { subjects, warnings } = parseSisSchedule(SAMPLE);
    expect(warnings).toEqual([]);
    expect(subjects.map((s) => s.code)).toEqual([
      'CS 3142',
      'CS 3143',
      'CS 3144',
      'CS 3145',
      'GE 4120',
      'MATH 2138',
    ]);

    const se2 = subjects.find((s) => s.code === 'CS 3145')!;
    expect(se2.title).toBe('SOFTWARE ENGINEERING 2');
    expect(se2.units).toBe(3);
    expect(se2.meetings).toEqual([
      { day: 'M', start: 450, end: 600, room: 'F613F' },
      { day: 'W', start: 450, end: 600, room: 'F613F' },
    ]);

    const hci = subjects.find((s) => s.code === 'CS 3144')!;
    expect(hci.meetings.map((m) => m.day)).toEqual(['T', 'Th']);
    expect(findConflicts(subjects)).toEqual([]);
  });

  it('orders a day by start time', () => {
    const { subjects } = parseSisSchedule(SAMPLE);
    expect(meetingsForDay(subjects, 'M').map((x) => x.subject.code)).toEqual([
      'CS 3145',
      'CS 3142',
      'CS 3143',
    ]);
  });

  it('works when tabs were turned into spaces', () => {
    const { subjects } = parseSisSchedule(
      'CS 3142  ALGORITHMS AND COMPLEXITY  * 10:30A-12:00P C502 MW *  3/3',
    );
    expect(subjects).toHaveLength(1);
    expect(subjects[0].title).toBe('ALGORITHMS AND COMPLEXITY');
    expect(subjects[0].meetings).toHaveLength(2);
  });

  it('handles several slots in one cell and warns on TBA', () => {
    const { subjects, warnings } = parseSisSchedule(
      [
        '\tCS 3145\tSOFTWARE ENGINEERING 2\t* 7:30A-9:00A F613F M * 1:00P-4:00P LAB1 S * \t3/5',
        '\tPE 1\tPHYSICAL EDUCATION\t* TBA * \t2/2',
      ].join('\n'),
    );
    expect(subjects[0].meetings.map((m) => [m.day, m.room])).toEqual([
      ['M', 'F613F'],
      ['S', 'LAB1'],
    ]);
    expect(subjects[1].meetings).toEqual([]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('PE 1');
  });
});

describe('findConflicts', () => {
  it('flags overlapping classes on the same day', () => {
    const { subjects } = parseSisSchedule(
      [
        '\tCS 1\tA\t* 9:00A-10:30A R1 MW * \t3/3',
        '\tCS 2\tB\t* 10:00A-11:00A R2 W * \t3/3',
        '\tCS 3\tC\t* 10:30A-12:00P R3 MW * \t3/3',
      ].join('\n'),
    );
    const conflicts = findConflicts(subjects);
    expect(conflicts.map((c) => [c.day, c.a.subject.code, c.b.subject.code])).toEqual([
      ['W', 'CS 1', 'CS 2'],
      ['W', 'CS 2', 'CS 3'],
    ]);
  });
});

describe('activeDays', () => {
  it('shows Mon–Fri, and Saturday only when a class meets then', () => {
    expect(activeDays(parseSisSchedule(SAMPLE).subjects)).toEqual(['M', 'T', 'W', 'Th', 'F']);
    const withSat = parseSisSchedule(`${SAMPLE}\n\tNSTP 2\tNSTP\t* 8:00A-11:00A GYM S * \t3/3`);
    expect(activeDays(withSat.subjects)).toEqual(['M', 'T', 'W', 'Th', 'F', 'S']);
  });
});
