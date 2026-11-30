export type Day = 'M' | 'T' | 'W' | 'Th' | 'F' | 'S' | 'Su';

export type Meeting = {
  day: Day;
  /** Minutes from midnight */
  start: number;
  /** Minutes from midnight */
  end: number;
  room: string;
};

export type Subject = {
  code: string;
  title: string;
  units: number;
  meetings: Meeting[];
  /** Index into the UI color palette */
  colorIndex: number;
};

export type ParseResult = {
  subjects: Subject[];
  warnings: string[];
};

export type Conflict = {
  day: Day;
  a: { subject: Subject; meeting: Meeting };
  b: { subject: Subject; meeting: Meeting };
};
