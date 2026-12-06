/*
 * What each screen shows, worked out from the data. Nothing here changes anything; it's all plain functions, so
 * it's easy to test (days.test.ts).
 */
import { addDays, addMonths, dateOf, daysBetween, minutesOf, weekStartOf, dayOf, monthShort, dateNum, type Day } from '@fuwa/core/dates';
import { aliveItems, type Item, type PlanData, type PlanItem, type Settings, type Reminder, type Repeat, type Category } from './plan';

/* ---------- moments ---------- */

/** The moment (ms) a day and time are, local time. */
export function at(day: Day, hm: string | undefined, fallbackMin = 0): number {
  const d = dateOf(day);
  d.setMinutes(hm ? minutesOf(hm) : fallbackMin);
  return d.getTime();
}

/** When an item starts (events, span starts) or is due. */
export function startOf(it: Item): number {
  if (it.kind === 'due') return at(it.day, it.at ?? '23:59');
  return at(it.day, it.start, 0);
}
/** When an item ends (an event past midnight ends the next day; a span's untimed end is the end of its day). */
export function endOf(it: Item): number {
  if (it.kind === 'due') return startOf(it);
  if (isMoment(it)) return startOf(it);
  if (it.kind === 'event') {
    const s = minutesOf(it.start ?? '00:00'), e = minutesOf(it.end ?? '00:00');
    return at(e > s ? it.day : addDays(it.day, 1), it.end);
  }
  return it.end ? at(it.endDay ?? it.day, it.end) : at(addDays(it.endDay ?? it.day, 1), undefined);
}

export const isOverdue = (it: Item, now: number): boolean => it.kind === 'due' && !it.done && startOf(it) < now;
/** One day, no times: shown as ALL DAY. */
export const isAllDay = (it: Item): boolean => it.kind === 'span' && !it.start && !it.end && (it.endDay ?? it.day) === it.day;

/** An event with no end: one moment ("At 10:00 AM"). */
export const isMoment = (it: Item): boolean => it.kind === 'event' && !it.end;

/** Minutes an event lasts (a moment: none). */
export function eventMinutes(it: Item): number {
  if (isMoment(it)) return 0;
  const s = minutesOf(it.start ?? '00:00'), e = minutesOf(it.end ?? '00:00');
  return e > s ? e - s : e + 1440 - s;
}

/* ---------- one day ---------- */

export type MarkKind = 'start' | 'end' | 'due' | 'moment';
export interface Mark {
  kind: MarkKind;
  /** 0 = left edge of the bar, 1 = right edge. */
  pos: number;
  item: Item;
}
export interface Seg {
  item: Item;
  from: number;
  to: number;
}
export type Leaf = { t: 'due' | 'done' | 'start' | 'end' | 'moment'; item: Item; time: string | null };
export type Row = Leaf | { t: 'allday'; item: Item } | { t: 'event'; item: Item; inner: Leaf[] };

export interface DayView {
  day: Day;
  segs: Seg[];
  marks: Mark[];
  rows: Row[];
  /** Free hours within the bar's hours. */
  free: number;
}

/** Items that touch a day, found quickly: built once per data change. */
export interface DayIndex {
  byDay: Map<Day, Item[]>;
  /** Events that started the day before and run past midnight, by the day they spill into. */
  spill: Map<Day, Item[]>;
}

export function indexDays(rows: readonly PlanItem[]): DayIndex {
  const items = aliveItems(rows);
  const byDay = new Map<Day, Item[]>();
  const spill = new Map<Day, Item[]>();
  const put = (m: Map<Day, Item[]>, d: Day, it: Item) => {
    const l = m.get(d);
    if (l) l.push(it);
    else m.set(d, [it]);
  };
  for (const it of items) {
    put(byDay, it.day, it);
    if (it.kind === 'span' && it.endDay && it.endDay !== it.day) put(byDay, it.endDay, it);
    if (it.kind === 'event' && it.end && minutesOf(it.end) <= minutesOf(it.start ?? '00:00')) put(spill, addDays(it.day, 1), it);
  }
  return { byDay, spill };
}

export function dayView(day: Day, idx: DayIndex, s: Settings): DayView {
  const lo = s.barFrom * 60, hi = s.barTo * 60, span = hi - lo;
  const pos = (min: number) => Math.min(1, Math.max(0, (min - lo) / span));
  const items = idx.byDay.get(day) ?? [];
  const segs: Seg[] = [];
  const marks: Mark[] = [];
  const events: { item: Item; s: number; e: number }[] = [];

  for (const it of idx.spill.get(day) ?? []) {
    const e = minutesOf(it.end ?? '00:00');
    if (e > lo) segs.push({ item: it, from: 0, to: pos(e) });
  }
  const leaves: { key: number; leaf: Leaf }[] = [];
  const rows: { key: number; row: Row }[] = [];
  for (const it of items) {
    if (isMoment(it) && it.day === day) {
      const m = minutesOf(it.start ?? '09:00');
      marks.push({ kind: 'moment', pos: pos(m), item: it });
      leaves.push({ key: m, leaf: { t: 'moment', item: it, time: it.start ?? '09:00' } });
    } else if (it.kind === 'event' && it.day === day) {
      const sm = minutesOf(it.start ?? '00:00');
      const em = sm + eventMinutes(it);
      events.push({ item: it, s: sm, e: em });
      if (em > lo && sm < hi) segs.push({ item: it, from: pos(sm), to: pos(Math.min(em, hi)) });
      rows.push({ key: sm, row: { t: 'event', item: it, inner: [] } });
    } else if (it.kind === 'due' && it.day === day) {
      const m = minutesOf(it.at ?? '23:59');
      marks.push({ kind: 'due', pos: pos(m), item: it });
      leaves.push({ key: m, leaf: { t: it.done ? 'done' : 'due', item: it, time: it.at ?? '23:59' } });
    } else if (it.kind === 'span') {
      if (isAllDay(it)) {
        marks.push({ kind: 'start', pos: 0, item: it }, { kind: 'end', pos: 1, item: it });
        rows.push({ key: -2, row: { t: 'allday', item: it } });
        continue;
      }
      if (it.day === day) {
        const m = it.start ? minutesOf(it.start) : null;
        marks.push({ kind: 'start', pos: m === null ? 0 : pos(m), item: it });
        leaves.push({ key: m ?? -1, leaf: { t: 'start', item: it, time: it.start ?? null } });
      }
      if ((it.endDay ?? it.day) === day) {
        const m = it.end ? minutesOf(it.end) : null;
        marks.push({ kind: 'end', pos: m === null ? 1 : pos(m), item: it });
        leaves.push({ key: m ?? 10_000, leaf: { t: 'end', item: it, time: it.end ?? null } });
      }
    }
  }
  /* A timed thing during an event sits inside that event's block. */
  for (const l of leaves) {
    const host = l.leaf.time ? events.find((e) => e.s < l.key && l.key < e.e) : undefined;
    const hostRow = host && (rows.find((r) => r.row.t === 'event' && r.row.item === host.item)?.row as Extract<Row, { t: 'event' }> | undefined);
    if (hostRow) hostRow.inner.push(l.leaf);
    else rows.push({ key: l.key, row: l.leaf });
  }
  for (const r of rows) if (r.row.t === 'event') r.row.inner.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
  rows.sort((a, b) => a.key - b.key || (a.row.t === 'event' ? -1 : b.row.t === 'event' ? 1 : 0));

  /* Free time: the bar's hours minus the time covered by events (overlaps counted once). */
  const busy: [number, number][] = segs.map((g) => [g.from, g.to] as [number, number]).sort((a, b) => a[0] - b[0]);
  let covered = 0, curA = -1, curB = -1;
  for (const [a, b] of busy) {
    if (a > curB) {
      if (curB > curA) covered += curB - curA;
      curA = a;
      curB = b;
    } else curB = Math.max(curB, b);
  }
  if (curB > curA) covered += curB - curA;
  const free = ((1 - covered) * span) / 60;
  return { day, segs, marks, rows: rows.map((r) => r.row), free };
}

/** "9 h free", "30 min free". Under four hours counts as packed. */
export function freeLabel(h: number): { text: string; packed: boolean } {
  const r = Math.round(h * 2) / 2;
  const text = r >= 1 ? `${Number.isInteger(r) ? r : r.toFixed(1)} h free` : h > 0.05 ? `${Math.round(h * 60)} min free` : 'No free time';
  return { text, packed: h <= 4 };
}

/* ---------- the Due box ---------- */

export interface DueGroup {
  label: string;
  items: Item[];
}
export interface DueBox {
  overdue: Item[];
  groups: DueGroup[];
  count: number;
}

export function dueBox(rows: readonly PlanItem[], today: Day, now: number, s: Settings): DueBox {
  const items = aliveItems(rows);
  const last = addDays(today, 13);
  const open = items.filter((it) => it.kind === 'due' && !it.done).sort((a, b) => startOf(a) - startOf(b));
  const overdue = open.filter((it) => startOf(it) < now);
  const soon = open.filter((it) => startOf(it) >= now && it.day <= last);
  const thisWeek = weekStartOf(today, s.weekStart);
  const groups: DueGroup[] = [];
  for (const it of soon) {
    const w = weekStartOf(it.day, s.weekStart);
    const k = daysBetween(thisWeek, w) / 7;
    const label = k === 0 ? 'THIS WEEK' : k === 1 ? 'NEXT WEEK' : rangeLabel(w, addDays(w, 6)).toUpperCase();
    const g = groups[groups.length - 1];
    if (g && g.label === label) g.items.push(it);
    else groups.push({ label, items: [it] });
  }
  return { overdue, groups, count: overdue.length + soon.length };
}

/** "Nov 23 – Dec 6", "Dec 7 – 13". */
export function rangeLabel(a: Day, b: Day): string {
  return monthShort(a) === monthShort(b) ? `${monthShort(a)} ${dateNum(a)} – ${dateNum(b)}` : `${monthShort(a)} ${dateNum(a)} – ${monthShort(b)} ${dateNum(b)}`;
}

/** "1d", "today", "3h". */
export function leftLabel(it: Item, today: Day, now: number): string {
  const d = daysBetween(today, it.day);
  if (d > 0) return `${d}d`;
  const h = Math.max(0, Math.round((startOf(it) - now) / 3_600_000));
  return h >= 1 ? `${h}h` : 'today';
}

/* ---------- running now ---------- */

export interface Chip {
  cat: string;
  text: string;
  endsSoon: boolean;
  items: Item[];
}

export function running(rows: readonly PlanItem[], today: Day, now: number, s: Settings): { chips: Chip[]; count: number; endingThisWeek: number } {
  const items = aliveItems(rows);
  const weekEnd = addDays(weekStartOf(today, s.weekStart), 6);
  const on = items.filter((it) => it.kind === 'span' && !isAllDay(it) && startOf(it) <= now && now < endOf(it)).sort((a, b) => endOf(a) - endOf(b));
  const groups = new Map<string, Item[]>();
  for (const it of on) {
    const k = `${it.cat}|${it.endDay ?? it.day}`;
    const g = groups.get(k);
    if (g) g.push(it);
    else groups.set(k, [it]);
  }
  const chips: Chip[] = [];
  for (const g of groups.values()) {
    const end = g[0].endDay ?? g[0].day;
    const soon = end <= weekEnd;
    const when = soon ? weekdayOf(end) : `${monthShort(end)} ${dateNum(end)}`;
    chips.push({ cat: g[0].cat, text: g.length === 1 ? `${g[0].title} · ${when}` : `${g.length} things · ${when}`, endsSoon: soon, items: g });
  }
  return { chips, count: on.length, endingThisWeek: on.filter((it) => (it.endDay ?? it.day) <= weekEnd).length };
}

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const weekdayOf = (d: Day) => WD[dateOf(d).getDay()];

/* ---------- the month ---------- */

export interface MonthDay {
  day: Day;
  inMonth: boolean;
  segs: Seg[];
  due: 'none' | 'open' | 'overdue';
}

export function monthGrid(first: Day, idx: DayIndex, s: Settings, now: number): MonthDay[] {
  const start = weekStartOf(first, s.weekStart);
  const m = dateOf(first).getMonth();
  const out: MonthDay[] = [];
  const lastOfMonth = dayOf(new Date(dateOf(first).getFullYear(), m + 1, 0));
  const weeks = Math.ceil((daysBetween(start, lastOfMonth) + 1) / 7);
  for (let i = 0; i < weeks * 7; i++) {
    const day = addDays(start, i);
    const v = dayView(day, idx, s);
    const dues = (idx.byDay.get(day) ?? []).filter((it) => it.kind === 'due' && it.day === day && !it.done);
    out.push({ day, inMonth: dateOf(day).getMonth() === m, segs: v.segs, due: dues.some((it) => startOf(it) < now) ? 'overdue' : dues.length ? 'open' : 'none' });
  }
  return out;
}

/* ---------- categories ---------- */

export interface CatStat {
  cat: Category;
  minutes: number;
  due: number;
  starts: number;
  ends: number;
  allDay: number;
  events: number;
}

export function catStats(d: PlanData, cats: Category[], from: Day, to: Day): CatStat[] {
  const stat = new Map<string, CatStat>(cats.map((c) => [c.id, { cat: c, minutes: 0, due: 0, starts: 0, ends: 0, allDay: 0, events: 0 }]));
  for (const it of aliveItems(d.items)) {
    const s = stat.get(it.cat);
    if (!s) continue;
    const inR = (x: Day) => x >= from && x <= to;
    if (it.kind === 'event' && inR(it.day)) {
      s.events++;
      s.minutes += eventMinutes(it);
    } else if (it.kind === 'due' && inR(it.day)) s.due++;
    else if (it.kind === 'span') {
      if (isAllDay(it)) {
        if (inR(it.day)) s.allDay++;
      } else {
        if (inR(it.day)) s.starts++;
        if (inR(it.endDay ?? it.day)) s.ends++;
      }
    }
  }
  return [...stat.values()];
}

/** One line in a category's list. */
export interface Entry {
  day: Day;
  key: number;
  item: Item;
  what: 'event' | 'moment' | 'due' | 'start' | 'end' | 'allday';
}

/** A category's things from `from` on (and every overdue one before), in order. */
export function catEntries(rows: readonly PlanItem[], cat: string, from: Day, now: number): { overdue: Entry[]; later: Entry[] } {
  const items = aliveItems(rows);
  const overdue: Entry[] = [], later: Entry[] = [];
  for (const it of items) {
    if (it.cat !== cat) continue;
    if (it.kind === 'due') {
      const e: Entry = { day: it.day, key: startOf(it), item: it, what: 'due' };
      if (isOverdue(it, now)) overdue.push(e);
      else if (it.day >= from) later.push(e);
    } else if (it.kind === 'event') {
      if (it.day >= from) later.push({ day: it.day, key: startOf(it), item: it, what: isMoment(it) ? 'moment' : 'event' });
    } else if (isAllDay(it)) {
      if (it.day >= from) later.push({ day: it.day, key: startOf(it), item: it, what: 'allday' });
    } else {
      if (it.day >= from) later.push({ day: it.day, key: startOf(it), item: it, what: 'start' });
      const ed = it.endDay ?? it.day;
      if (ed >= from) later.push({ day: ed, key: endOf(it) - 1, item: it, what: 'end' });
    }
  }
  overdue.sort((a, b) => a.key - b.key);
  later.sort((a, b) => a.key - b.key);
  return { overdue, later };
}

/* ---------- reminders ---------- */

export interface Fire {
  key: string;
  at: number;
  title: string;
  body: string;
}

/** When one reminder goes off. Days and longer go off at their own time of day (9:00 AM unless set). */
export function fireAt(it: Item, r: Reminder): number {
  const base = startOf(it);
  if (r.unit === 'minutes') return base - r.n * 60_000;
  if (r.unit === 'hours') return base - r.n * 3_600_000;
  const day = dayOf(base);
  /* addMonths stops at the month's last day: "1 month before" Mar 31 is Feb 28, not Mar 3. */
  const d = dateOf(r.unit === 'months' ? addMonths(day, -r.n) : addDays(day, -(r.unit === 'weeks' ? r.n * 7 : r.n)));
  d.setMinutes(minutesOf(r.at ?? '09:00'));
  return d.getTime();
}

/** A moment moved out of quiet hours (to their end), if it falls inside them. */
export function outOfQuiet(ms: number, s: Settings): number {
  if (!s.quietFrom || !s.quietTo || s.quietFrom === s.quietTo) return ms;
  const d = new Date(ms);
  const m = d.getHours() * 60 + d.getMinutes();
  const a = minutesOf(s.quietFrom), b = minutesOf(s.quietTo);
  const inside = a < b ? m >= a && m < b : m >= a || m < b;
  if (!inside) return ms;
  const end = new Date(d);
  end.setHours(Math.floor(b / 60), b % 60, 0, 0);
  if (end.getTime() <= ms) end.setDate(end.getDate() + 1);
  return end.getTime();
}

/** Every reminder still to come within `days`, in order. */
export function upcomingFires(rows: readonly PlanItem[], s: Settings, now: number, days = 45): Fire[] {
  const items = aliveItems(rows);
  const until = now + days * 86_400_000;
  const out: Fire[] = [];
  for (const it of items) {
    if (it.kind === 'due' && it.done) continue;
    for (const r of it.rem) {
      const t = outOfQuiet(fireAt(it, r), s);
      if (t <= now || t > until) continue;
      out.push({ key: `${it.id}:${r.n}${r.unit}${r.at ?? ''}:${it.day}${it.at ?? it.start ?? ''}`, at: t, title: it.title, body: reminderBody(it) });
    }
    for (const r of it.every ?? []) {
      for (const f of repeatFires(it, r, now, until)) {
        const t = outOfQuiet(f, s);
        out.push({ key: `${it.id}:every${r.days.join('')}w${r.weeks}${r.at}:${dayOf(f)}`, at: t, title: it.title, body: runsBody(it) });
      }
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** The moments a repeating reminder goes off between `from` and `until` (ms), while the item runs. */
export function repeatFires(it: Item, r: Repeat, from: number, until: number): number[] {
  if (it.kind !== 'span') return [];
  const out: number[] = [];
  const first = it.day > dayOf(from) ? it.day : dayOf(from);
  const last = it.endDay ?? it.day;
  const week0 = weekStartOf(it.day, 0);
  for (let d = first; d <= last; d = addDays(d, 1)) {
    if (!r.days.includes(dateOf(d).getDay())) continue;
    if (r.weeks === 2 && Math.round(daysBetween(week0, weekStartOf(d, 0)) / 7) % 2) continue;
    const t = at(d, r.at);
    if (t > until) break;
    if (t > from) out.push(t);
  }
  return out;
}

function reminderBody(it: Item): string {
  const when = new Date(startOf(it));
  const day = when.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  const time = when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (it.kind === 'due') return `Due ${day} · ${time}`;
  if (it.kind === 'event') return `${day} · ${time}`;
  return `Starts ${day}${it.start ? ' · ' + time : ''}`;
}

function runsBody(it: Item): string {
  const end = dateOf(it.endDay ?? it.day).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  return `Runs until ${end}`;
}
