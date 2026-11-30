import { useMemo, useRef, useState } from 'react';
import { toBlob } from 'html-to-image';
import Card from '../components/Card';
import PageHeader from '../components/PageHeader';
import {
  DAY_NAMES,
  activeDays,
  findConflicts,
  formatTime,
  meetingsForDay,
  parseSisSchedule,
} from '../lib/schedule';
import type { Day, Subject } from '../types/schedule';

const STORAGE_KEY = 'unitly.schedule.v1';

const SAMPLE = [
  'SUBJ. NO\tDESCRIPTIVE TITLE\tSCHEDULE\tUNIT\tRequired',
  '\tCS 3142\tALGORITHMS AND COMPLEXITY\t* 10:30A-12:00P C502 MW * \t3/3\t',
  '\tCS 3143\tAUTOMATA THEORY AND FORMAL LANGUAGES\t* 1:30P-3:00P F504 MW * \t3/3\t',
  '\tCS 3144\tHUMAN COMPUTER INTERACTION\t* 3:00P-4:30P C406 TTh * \t3/3\t',
  '\tCS 3145\tSOFTWARE ENGINEERING 2\t* 7:30A-10:00A F613F MW * \t3/5\t',
  '\tGE 4120\tELECTIVE 3\t* 12:00P-1:30P F302 TTh * \t3/3\t',
  '\tMATH 2138\tLINEAR ALGEBRA\t* 4:30P-6:00P C301 TTh * \t3/3',
].join('\n');

/** Soft tints per subject. Full class strings so Tailwind keeps them. */
const COLORS = [
  { block: 'bg-blue-50 text-blue-950 ring-1 ring-inset ring-blue-200', dot: 'bg-blue-500' },
  {
    block: 'bg-emerald-50 text-emerald-950 ring-1 ring-inset ring-emerald-200',
    dot: 'bg-emerald-500',
  },
  { block: 'bg-amber-50 text-amber-950 ring-1 ring-inset ring-amber-200', dot: 'bg-amber-500' },
  { block: 'bg-rose-50 text-rose-950 ring-1 ring-inset ring-rose-200', dot: 'bg-rose-500' },
  { block: 'bg-violet-50 text-violet-950 ring-1 ring-inset ring-violet-200', dot: 'bg-violet-500' },
  { block: 'bg-cyan-50 text-cyan-950 ring-1 ring-inset ring-cyan-200', dot: 'bg-cyan-500' },
  { block: 'bg-orange-50 text-orange-950 ring-1 ring-inset ring-orange-200', dot: 'bg-orange-500' },
  { block: 'bg-lime-50 text-lime-950 ring-1 ring-inset ring-lime-200', dot: 'bg-lime-600' },
];

const JS_DAY_TO_DAY: Day[] = ['Su', 'M', 'T', 'W', 'Th', 'F', 'S'];

function loadSaved(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function save(text: string) {
  try {
    if (text) localStorage.setItem(STORAGE_KEY, text);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable: schedule just won't persist */
  }
}

const PHOTO_PADDING = 24;

/**
 * Renders a schedule view to a PNG. On phones it opens the share sheet (so iOS can
 * "Save Image" to Photos); elsewhere it downloads the file.
 */
async function exportPhoto(node: HTMLElement, name: string) {
  const blob = await toBlob(node, {
    pixelRatio: Math.min(3, Math.max(2, window.devicePixelRatio)),
    backgroundColor: '#eef1f6',
    width: node.offsetWidth + PHOTO_PADDING * 2,
    height: node.offsetHeight + PHOTO_PADDING * 2,
    style: { padding: `${PHOTO_PADDING}px`, margin: '0' },
    // Leave out interactive bits like the day picker.
    filter: (el) => !(el instanceof HTMLElement && el.dataset.photoIgnore !== undefined),
  });
  if (!blob) throw new Error('Image export returned nothing');

  const file = new File([blob], `${name}.png`, { type: 'image/png' });
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  if (isTouch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'My schedule' });
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      // Share sheet unavailable: fall through to a normal download.
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function prefersWeek() {
  return typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches;
}

type View = 'day' | 'week' | 'cards';

const VIEW_LABELS: Record<View, string> = { day: 'Day', week: 'Week', cards: 'Cards' };

export default function Schedule() {
  const [source, setSource] = useState(loadSaved);
  const [draft, setDraft] = useState(source);
  const [view, setView] = useState<View>(prefersWeek() ? 'week' : 'day');

  const { subjects, warnings } = useMemo(() => parseSisSchedule(source), [source]);
  const conflicts = useMemo(() => findConflicts(subjects), [subjects]);
  const days = useMemo(() => activeDays(subjects), [subjects]);
  const totalUnits = subjects.reduce((sum, s) => sum + s.units, 0);
  const hasSchedule = subjects.length > 0;

  const today = JS_DAY_TO_DAY[new Date().getDay()];
  const [pickedDay, setPickedDay] = useState<Day | null>(null);
  const selectedDay: Day =
    pickedDay && days.includes(pickedDay) ? pickedDay : days.includes(today) ? today : days[0];

  const apply = (text: string) => {
    setDraft(text);
    setSource(text);
    save(text);
  };

  const photoRef = useRef<HTMLDivElement>(null);
  const [photoState, setPhotoState] = useState<'idle' | 'working' | 'error'>('idle');

  const savePhoto = async (node: HTMLElement, name: string) => {
    setPhotoState('working');
    try {
      await exportPhoto(node, name);
      setPhotoState('idle');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setPhotoState('idle'); // user closed the share sheet
        return;
      }
      console.error(err);
      setPhotoState('error');
    }
  };

  return (
    <section className="space-y-5 sm:space-y-6">
      <PageHeader title="Schedule">
        Copy your subjects table from the AdDU SIS and paste it here.
      </PageHeader>

      {hasSchedule ? (
        <details className="group rounded-card bg-paper shadow-raise">
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-sm font-medium sm:px-6">
            Edit pasted schedule
            <span className="text-ink-muted transition-transform group-open:rotate-180" aria-hidden>
              ▾
            </span>
          </summary>
          <div className="px-5 pb-5 sm:px-6 sm:pb-6">
            <PasteForm
              draft={draft}
              setDraft={setDraft}
              onSubmit={() => apply(draft)}
              onClear={() => apply('')}
            />
          </div>
        </details>
      ) : (
        <Card>
          <PasteForm
            draft={draft}
            setDraft={setDraft}
            onSubmit={() => apply(draft)}
            onSample={() => apply(SAMPLE)}
          />
        </Card>
      )}

      {warnings.length > 0 && (
        <ul className="space-y-1 rounded-card border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      {source.trim() && !hasSchedule && (
        <p className="text-sm text-ink-muted">
          No subjects found. Make sure you copied the rows from the SIS, including the schedule
          column.
        </p>
      )}

      {hasSchedule && (
        <>
          {conflicts.length > 0 && (
            <div className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              <p className="font-medium">Schedule conflict</p>
              <ul className="mt-1 space-y-0.5">
                {conflicts.map((c, i) => (
                  <li key={i}>
                    {DAY_NAMES[c.day].short}: {c.a.subject.code} ({formatTime(c.a.meeting.start)})
                    overlaps {c.b.subject.code} ({formatTime(c.b.meeting.start)})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Plain wrapper so the photo's margin lands outside the sheet. */}
          <div ref={photoRef}>
            <div className="rounded-sheet bg-paper p-3 shadow-sheet sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-1 sm:mb-5 sm:px-0">
                <div>
                  <h2 className="text-lg font-bold tracking-tight">My classes</h2>
                  <p className="text-sm text-ink-muted tabular-nums">
                    {subjects.length} subjects, {totalUnits} units
                  </p>
                </div>
                <div
                  className="inline-flex rounded-full bg-surface p-1 text-sm ring-1 ring-line ring-inset"
                  role="group"
                  aria-label="View"
                  data-photo-ignore
                >
                  {(['day', 'week', 'cards'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setView(v)}
                      aria-pressed={view === v}
                      className={`rounded-full px-3.5 py-1.5 font-medium transition-colors ${
                        view === v
                          ? 'bg-paper text-brand shadow-raise'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {VIEW_LABELS[v]}
                    </button>
                  ))}
                </div>
              </div>

              {view === 'day' ? (
                <DayView
                  subjects={subjects}
                  days={days}
                  selected={selectedDay}
                  onSelect={setPickedDay}
                  today={today}
                />
              ) : view === 'week' ? (
                <WeekView subjects={subjects} days={days} />
              ) : (
                <CardsView subjects={subjects} days={days} />
              )}
            </div>
          </div>

          <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => {
                if (photoRef.current) void savePhoto(photoRef.current, `unitly-schedule-${view}`);
              }}
              disabled={photoState === 'working'}
              className="rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-white shadow-raise transition-colors hover:bg-brand-hover disabled:cursor-wait disabled:opacity-60"
            >
              {photoState === 'working' ? 'Making photo…' : 'Save as photo'}
            </button>
            <p className="text-center text-xs text-ink-muted sm:text-left" aria-live="polite">
              {photoState === 'error'
                ? "Couldn't make the photo. Try again, or take a screenshot."
                : `Saves the ${VIEW_LABELS[view]} view as a PNG.`}
            </p>
          </div>

          <SubjectList subjects={subjects} />
        </>
      )}
    </section>
  );
}

function PasteForm({
  draft,
  setDraft,
  onSubmit,
  onSample,
  onClear,
}: {
  draft: string;
  setDraft: (v: string) => void;
  onSubmit: () => void;
  onSample?: () => void;
  onClear?: () => void;
}) {
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <label htmlFor="sis-paste" className="sr-only">
        Pasted schedule
      </label>
      <textarea
        id="sis-paste"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        rows={6}
        spellCheck={false}
        placeholder={
          'SUBJ. NO   DESCRIPTIVE TITLE   SCHEDULE   UNIT\nCS 3142   ALGORITHMS AND COMPLEXITY   * 10:30A-12:00P C502 MW *   3/3'
        }
        className="block w-full resize-y rounded-xl border border-line bg-white px-3 py-2.5 font-mono text-base leading-relaxed sm:text-xs text-ink placeholder:text-ink-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={!draft.trim()}
          className="rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          Make schedule
        </button>
        {onSample && (
          <button
            type="button"
            onClick={onSample}
            className="text-sm font-medium text-brand hover:underline"
          >
            Try a sample
          </button>
        )}
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="text-sm font-medium text-ink-muted hover:text-red-700"
          >
            Clear schedule
          </button>
        )}
      </div>
    </form>
  );
}

function DayView({
  subjects,
  days,
  selected,
  onSelect,
  today,
}: {
  subjects: Subject[];
  days: Day[];
  selected: Day;
  onSelect: (d: Day) => void;
  today: Day;
}) {
  const items = meetingsForDay(subjects, selected);

  return (
    <div className="space-y-4">
      <div
        className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
        role="tablist"
        data-photo-ignore
      >
        {days.map((d) => {
          const count = meetingsForDay(subjects, d).length;
          const active = d === selected;
          return (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(d)}
              className={`flex min-w-[3.25rem] flex-1 flex-col items-center rounded-2xl px-2 py-2 text-xs transition-colors ${
                active
                  ? 'bg-brand text-white shadow-raise'
                  : 'bg-paper text-ink-muted ring-1 ring-line ring-inset hover:text-ink'
              }`}
            >
              <span className="font-semibold">{DAY_NAMES[d].short}</span>
              <span className={active ? 'text-white/80' : ''}>
                {count ? `${count} class${count > 1 ? 'es' : ''}` : '—'}
              </span>
              {d === today && (
                <span
                  className={`mt-0.5 size-1 rounded-full ${active ? 'bg-white' : 'bg-brand'}`}
                />
              )}
            </button>
          );
        })}
      </div>

      <h3 className="text-sm font-semibold">
        {DAY_NAMES[selected].long}
        {selected === today && <span className="ml-2 font-normal text-ink-muted">Today</span>}
      </h3>

      {items.length === 0 ? (
        <p className="rounded-card bg-surface px-4 py-6 text-center text-sm text-ink-muted">
          No classes. Enjoy the free day.
        </p>
      ) : (
        <ol className="space-y-2.5">
          {items.map(({ subject, meeting }) => (
            <li key={`${subject.code}-${meeting.start}`} className="flex gap-3">
              <div className="w-16 shrink-0 pt-3 text-right text-xs leading-tight text-ink-muted">
                <div className="font-semibold text-ink">{formatTime(meeting.start)}</div>
                <div>{formatTime(meeting.end)}</div>
              </div>
              <div
                className={`min-w-0 flex-1 rounded-xl px-3.5 py-3 ${COLORS[subject.colorIndex].block}`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold">{subject.code}</span>
                  {meeting.room && (
                    <span className="shrink-0 text-xs font-medium opacity-75">{meeting.room}</span>
                  )}
                </div>
                <p className="mt-0.5 text-xs leading-snug opacity-80">{titleCase(subject.title)}</p>
                <p className="mt-1 text-[11px] opacity-60">
                  {duration(meeting.end - meeting.start)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

const SLOT = 15; // minutes per grid row
const ROW_PX = 13;

function WeekView({ subjects, days }: { subjects: Subject[]; days: Day[] }) {
  const meetings = subjects.flatMap((s) => s.meetings);
  const first = Math.floor(Math.min(...meetings.map((m) => m.start)) / 60) * 60;
  const last = Math.ceil(Math.max(...meetings.map((m) => m.end)) / 60) * 60;
  const rows = (last - first) / SLOT;
  const toRow = (min: number) => Math.round((min - first) / SLOT) + 2; // row 1 is the header

  // Axis marks: every class start/end, plus whole hours that don't crowd one.
  const boundaries = [...new Set(meetings.flatMap((m) => [m.start, m.end]))];
  const hours = Array.from({ length: (last - first) / 60 + 1 }, (_, i) => first + i * 60).filter(
    (h) => boundaries.includes(h) || !boundaries.some((b) => Math.abs(b - h) < 30),
  );
  const marks = [...new Set([...boundaries, ...hours])]
    .sort((a, b) => a - b)
    .map((t) => ({ t, isClassTime: boundaries.includes(t) }));

  return (
    <div className="overflow-x-auto">
      <div
        className="grid min-w-[19rem] [--time-col:2.9rem] sm:[--time-col:3.5rem]"
        style={{
          gridTemplateColumns: `var(--time-col) repeat(${days.length}, minmax(0, 1fr))`,
          gridTemplateRows: `auto repeat(${rows}, ${ROW_PX}px) 0.5rem`,
        }}
      >
        {days.map((d, i) => (
          <div
            key={d}
            className="pb-2 text-center text-xs font-semibold text-ink-muted"
            style={{ gridColumn: i + 2, gridRow: 1 }}
          >
            {DAY_NAMES[d].short}
          </div>
        ))}

        {marks.map(({ t, isClassTime }) => (
          <div key={t} className="contents">
            <div
              className={`-mt-1.5 whitespace-nowrap pr-1.5 text-right text-[10px] leading-none ${
                isClassTime ? 'font-semibold text-ink' : 'text-ink-muted'
              }`}
              style={{ gridColumn: 1, gridRow: `${toRow(t)} / span 1` }}
            >
              {formatTime(t).replace(':00', '')}
            </div>
            <div
              className={`border-t ${t % 60 === 0 ? 'border-line' : 'border-dashed border-line'}`}
              style={{ gridColumn: `2 / span ${days.length}`, gridRow: `${toRow(t)} / span 1` }}
            />
          </div>
        ))}

        {subjects.flatMap((subject) =>
          subject.meetings.map((m) => {
            const col = days.indexOf(m.day);
            if (col === -1) return null;
            return (
              <div
                key={`${subject.code}-${m.day}-${m.start}`}
                className={`z-10 mx-px my-px overflow-hidden rounded-lg px-1 py-1 sm:mx-0.5 text-[10px] sm:px-1.5 sm:text-[11px] leading-tight ${COLORS[subject.colorIndex].block}`}
                style={{
                  gridColumn: col + 2,
                  gridRow: `${toRow(m.start)} / ${toRow(m.end)}`,
                }}
                title={`${subject.code} · ${subject.title}\n${formatTime(m.start)}–${formatTime(m.end)} · ${m.room}`}
              >
                <div className="font-semibold">{subject.code}</div>
                {m.room && <div className="opacity-75">{m.room}</div>}
                <div className="hidden opacity-70 md:block">{formatTime(m.start)}</div>
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}

/**
 * One card per day: day name on the left, then time · subject · room rows.
 * On phones each class stacks as "subject … room" over its time.
 */
function CardsView({ subjects, days }: { subjects: Subject[]; days: Day[] }) {
  return (
    <div className="space-y-3">
      {days.map((d) => {
        const items = meetingsForDay(subjects, d);
        return (
          <div
            key={d}
            className="flex flex-col gap-3 rounded-card bg-surface px-5 py-4 sm:min-h-24 sm:flex-row sm:items-center sm:gap-5 sm:px-6 sm:py-5"
          >
            <h3 className="shrink-0 text-base font-extrabold tracking-[0.25em] text-brand sm:w-20 sm:text-center sm:text-lg">
              {DAY_NAMES[d].short.toUpperCase()}
            </h3>
            {items.length > 0 ? (
              <ul className="min-w-0 flex-1 space-y-2.5 text-sm sm:grid sm:grid-cols-[10.5rem_minmax(0,1fr)_3.5rem] sm:gap-x-5 sm:gap-y-1.5 sm:space-y-0">
                {items.map(({ subject, meeting }) => (
                  <li
                    key={`${subject.code}-${meeting.start}`}
                    className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 sm:contents"
                  >
                    <span className="col-span-2 row-start-2 whitespace-nowrap text-xs text-ink-muted tabular-nums sm:col-span-1 sm:row-start-auto sm:text-sm sm:text-ink">
                      {formatTime(meeting.start)} – {formatTime(meeting.end)}
                    </span>
                    <span className="font-medium sm:truncate sm:font-normal" title={subject.title}>
                      {titleCase(subject.title)}
                    </span>
                    <span className="text-right text-ink-muted sm:text-left">{meeting.room}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">No classes</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SubjectList({ subjects }: { subjects: Subject[] }) {
  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold">Subjects</h2>
      <ul className="divide-y divide-line rounded-card border border-line bg-paper">
        {subjects.map((s) => (
          <li key={s.code} className="flex gap-3 px-4 py-3 sm:px-5">
            <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${COLORS[s.colorIndex].dot}`} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold">{s.code}</span>
                <span className="shrink-0 text-xs text-ink-muted">{s.units} units</span>
              </div>
              <p className="text-xs text-ink-muted">{titleCase(s.title)}</p>
              <p className="mt-1 text-xs text-ink">{describeMeetings(s)}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Groups meetings that share a time and room: 'MW 10:30 AM–12:00 PM · C502'. */
function describeMeetings(s: Subject): string {
  if (s.meetings.length === 0) return 'No schedule (TBA)';
  const groups = new Map<string, Day[]>();
  for (const m of s.meetings) {
    const key = `${formatTime(m.start)}–${formatTime(m.end)}${m.room ? ` · ${m.room}` : ''}`;
    groups.set(key, [...(groups.get(key) ?? []), m.day]);
  }
  return [...groups].map(([time, ds]) => `${ds.join('')} ${time}`).join('  /  ');
}

const KEEP_UPPER = /^(?:[IVX]+|HCI|CS|IT|GE|PE|NSTP|\d+)$/;

function titleCase(t: string): string {
  return t
    .toLowerCase()
    .split(' ')
    .map((w, i) => {
      if (KEEP_UPPER.test(w.toUpperCase())) return w.toUpperCase();
      if (i > 0 && ['and', 'of', 'the', 'in', 'for', 'to', 'a'].includes(w)) return w;
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');
}

function duration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return [h ? `${h} hr` : '', m ? `${m} min` : ''].filter(Boolean).join(' ');
}
