/*
 * A local iCalendar file of the plan. Nothing here talks to a network: the page builds the text, and the
 * device saves it or shares it (share.ts). Each item's UID stays the same across exports, so another calendar
 * updates that event instead of adding a copy. A run of the same item on a weekly (or every-two-weeks) beat
 * is one repeating event.
 */
import { addDays, addMonths, dateOf, dayOf, daysBetween, hmOf, isDay, isHm, minutesOf, type Day } from '@fuwa/core/dates';
import { aliveCats, aliveItems, type PlanItem } from './plan';
import type { Item, Kind, PlanData, Reminder } from './plan';

export interface IcsRange {
  from: Day;
  to: Day;
  events: boolean;
  dues: boolean;
  spans: boolean;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

/** RFC 5545: a line is at most 75 octets, and a continued line starts with a space. */
function fold(line: string): string {
  const bytes = enc.encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let i = 0;
  let room = 75;
  while (i < bytes.length) {
    let end = Math.min(bytes.length, i + room);
    while (end > i && (bytes[end] & 0xc0) === 0x80) end--;
    if (end === i) end = Math.min(bytes.length, i + room);
    parts.push(dec.decode(bytes.slice(i, end)));
    i = end;
    room = 74;
  }
  return parts.map((p, n) => (n === 0 ? p : ` ${p}`)).join('\r\n');
}

function esc(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\r\n|\n|\r/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function utc(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}

function dayStamp(day: Day): string {
  return day.replace(/-/g, '');
}

function local(day: Day, hm: string): string {
  return `${dayStamp(day)}T${hm.replace(':', '')}00`;
}

function minutes(hm: string): number {
  const [h, m] = hm.split(':').map((x) => Number(x));
  return h * 60 + m;
}

/** One minute later, rolling past midnight. */
function plusMinute(hm: string): { extra: 0 | 1; hm: string } {
  const t = minutes(hm) + 1;
  if (t >= 1440) return { extra: 1, hm: '00:00' };
  return { extra: 0, hm: `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` };
}

function overlaps(it: Item, from: Day, to: Day): boolean {
  const end = it.kind === 'span' ? (it.endDay ?? it.day) : it.day;
  return end >= from && it.day <= to;
}

function wanted(it: Item, range: IcsRange): boolean {
  if (it.kind === 'event' && !range.events) return false;
  if (it.kind === 'due' && !range.dues) return false;
  if (it.kind === 'span' && !range.spans) return false;
  return overlaps(it, range.from, range.to);
}

function spanLen(it: Item): number {
  return it.kind === 'span' ? daysBetween(it.day, it.endDay ?? it.day) : 0;
}

function sameShape(a: Item, b: Item): boolean {
  return a.kind === b.kind && a.title === b.title && a.cat === b.cat && a.note === b.note && (a.location ?? '') === (b.location ?? '') && (a.start ?? '') === (b.start ?? '') && (a.end ?? '') === (b.end ?? '') && (a.at ?? '') === (b.at ?? '') && !a.done === !b.done && spanLen(a) === spanLen(b);
}

/** 7 or 14 when the days are an even weekly beat, otherwise nothing. */
function weeklyStep(days: Day[]): 7 | 14 | null {
  if (days.length < 2) return null;
  const step = daysBetween(days[0], days[1]);
  if (step !== 7 && step !== 14) return null;
  for (let i = 1; i < days.length; i++) if (daysBetween(days[i - 1], days[i]) !== step) return null;
  return step;
}

function describe(it: Item): string {
  const bits: string[] = [];
  if (it.kind === 'due') bits.push(it.done ? 'Due. Done.' : 'Due.');
  else if (it.kind === 'event' && !it.end) bits.push('One moment.');
  if (it.note.trim()) bits.push(it.note.trim());
  return bits.join('\n');
}

interface When {
  start: string;
  end: string;
  allDay: boolean;
}

function whenOf(it: Item): When {
  if (it.kind === 'due') {
    const at = it.at ?? '23:59';
    if (at === '23:59') return { start: `DTSTART;VALUE=DATE:${dayStamp(it.day)}`, end: `DTEND;VALUE=DATE:${dayStamp(addDays(it.day, 1))}`, allDay: true };
    const later = plusMinute(at);
    return { start: `DTSTART:${local(it.day, at)}`, end: `DTEND:${local(later.extra ? addDays(it.day, 1) : it.day, later.hm)}`, allDay: false };
  }
  if (it.kind === 'event' && !it.end) {
    const start = it.start ?? '09:00';
    const later = plusMinute(start);
    return { start: `DTSTART:${local(it.day, start)}`, end: `DTEND:${local(later.extra ? addDays(it.day, 1) : it.day, later.hm)}`, allDay: false };
  }
  if (it.kind === 'span' && !it.start && !it.end) {
    const last = it.endDay ?? it.day;
    return { start: `DTSTART;VALUE=DATE:${dayStamp(it.day)}`, end: `DTEND;VALUE=DATE:${dayStamp(addDays(last, 1))}`, allDay: true };
  }
  if (it.kind === 'event') {
    const start = it.start ?? '09:00';
    const end = it.end ?? start;
    const endDay = minutes(end) > minutes(start) ? it.day : addDays(it.day, 1);
    return { start: `DTSTART:${local(it.day, start)}`, end: `DTEND:${local(endDay, end)}`, allDay: false };
  }
  const startHm = it.start || '00:00';
  let endDay = it.endDay ?? it.day;
  let endHm = it.end;
  if (!endHm) {
    endHm = '00:00';
    endDay = addDays(endDay, 1);
  } else if (endDay === it.day && minutes(endHm) <= minutes(startHm)) {
    endDay = addDays(it.day, 1);
  }
  return { start: `DTSTART:${local(it.day, startHm)}`, end: `DTEND:${local(endDay, endHm)}`, allDay: false };
}

function eventLines(it: Item, cat: string | undefined, stamp: string, uid: string, rule?: string): string[] {
  const when = whenOf(it);
  /* X-FUWA-KIND is ignored by other calendars. It lets this app put a due date or a moment back as itself. */
  const lines = ['BEGIN:VEVENT', `UID:${uid}`, `X-FUWA-KIND:${it.kind}`];
  if (it.kind === 'event' && !it.end) lines.push('X-FUWA-MOMENT:TRUE');
  lines.push(`DTSTAMP:${stamp}`, `LAST-MODIFIED:${it.mod > 0 ? utc(it.mod) : stamp}`, when.start, when.end);
  if (rule) lines.push(rule);
  lines.push(`SUMMARY:${esc(it.title)}`);
  if (it.location) lines.push(`LOCATION:${esc(it.location)}`);
  if (cat) lines.push(`CATEGORIES:${esc(cat)}`);
  const note = describe(it);
  if (note) lines.push(`DESCRIPTION:${esc(note)}`);
  lines.push('END:VEVENT');
  return lines;
}

/** The items a date range and the chosen kinds cover. Shared by the .ics, CSV and JSON exports. */
export function itemsInRange(items: readonly PlanItem[], range: IcsRange): Item[] {
  const from = range.from <= range.to ? range.from : range.to;
  const to = range.from <= range.to ? range.to : range.from;
  return aliveItems(items).filter((it) => wanted(it, { ...range, from, to }));
}

/** The .ics text for the items in `range`. `now` is the file's timestamp. */
export function calendarIcs(data: Pick<PlanData, 'cats' | 'items'>, range: IcsRange, now = new Date()): string {
  const chosen = itemsInRange(data.items, range);
  const ids = new Set(chosen.map((it) => it.id));
  const cats = new Map(aliveCats(data.cats).map((c) => [c.id, c.name]));
  const stamp = utc(now.getTime());
  const emitted = new Set<string>();
  const blocks: { sort: string; lines: string[] }[] = [];

  const groups = new Map<string, Item[]>();
  for (const it of aliveItems(data.items)) {
    if (!it.group) continue;
    const list = groups.get(it.group) ?? [];
    list.push(it);
    groups.set(it.group, list);
  }
  for (const [group, full] of groups) {
    if (full.length < 2 || !full.every((it) => ids.has(it.id))) continue;
    const days = [...full].sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
    if (!days.every((it) => sameShape(it, days[0]))) continue;
    const step = weeklyStep(days.map((it) => it.day));
    if (!step) continue;
    const first = days[0];
    blocks.push({
      sort: `${first.day}\u0000${first.title}\u0000${group}`,
      lines: eventLines(first, cats.get(first.cat), stamp, `${group}@fuwa-plan`, `RRULE:FREQ=WEEKLY;INTERVAL=${step / 7};COUNT=${days.length}`)
    });
    for (const it of days) emitted.add(it.id);
  }

  for (const it of chosen) {
    if (emitted.has(it.id)) continue;
    blocks.push({ sort: `${it.day}\u0000${it.title}\u0000${it.id}`, lines: eventLines(it, cats.get(it.cat), stamp, `${it.id}@fuwa-plan`) });
  }
  blocks.sort((a, b) => a.sort.localeCompare(b.sort));

  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Novuchuu//Fuwa Plan//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Fuwa Plan', ...blocks.flatMap((b) => b.lines), 'END:VCALENDAR'];
  return lines.map(fold).join('\r\n') + '\r\n';
}

/* ---------- reading a calendar back ---------- */

/**
 * One event a file or an "Add to calendar" intent wants to put in the plan. `id` stays the same every time the
 * same UID (and, for a repeat, the same day) is read, so importing again updates that event.
 */
export interface Incoming {
  id: string;
  group?: string;
  title: string;
  kind: Kind;
  day: Day;
  endDay?: Day;
  start?: string;
  end?: string;
  at?: string;
  location?: string;
  note: string;
  done?: boolean;
  categoryName?: string;
}

export interface ImportBatch {
  events: Incoming[];
  /** True when a long repeat was cut short. The app does not keep watching for the rest. */
  trimmed: boolean;
  problem: string;
}

/** What an Android "Add to calendar" intent already translated into days and times. */
export interface IntentEvent {
  title: string;
  description: string;
  location: string;
  day: string;
  endDay: string;
  start: string;
  end: string;
  allDay: boolean;
  rrule: string;
  hasEnd: boolean;
}

const emptyBatch = (problem = ''): ImportBatch => ({ events: [], trimmed: false, problem });
const CAP = 400;
const BYDAY: Record<string, number> = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

function plain(s: string, max: number): string {
  return s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
}

/** A stable id that fits an item id, from text that may not. */
function hashId(seed: string): string {
  let a = 2166136261;
  let b = 0x811c9dc5 ^ 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    a = Math.imul(a ^ c, 16777619);
    b = Math.imul(b ^ c, 2246822519);
  }
  return ('c' + (a >>> 0).toString(36) + (b >>> 0).toString(36)).slice(0, 16);
}

/** The item id baked into a UID this app wrote (`shift1@fuwa-plan`). */
function ownKey(uid: string): string | null {
  const m = /^([A-Za-z0-9_-]{1,40})@fuwa-plan$/.exec(uid.trim());
  return m ? m[1] : null;
}

function unfold(text: string): string {
  return text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n[ \t]/g, '');
}

function unescapeIcs(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '\\' || i + 1 >= s.length) {
      out += s[i];
      continue;
    }
    const n = s[++i];
    out += n === 'n' || n === 'N' ? '\n' : n;
  }
  return out;
}

function splitSemi(s: string): string[] {
  const parts: string[] = [];
  let cur = '';
  let quote = false;
  for (const c of s) {
    if (c === '"') quote = !quote;
    else if (c === ';' && !quote) {
      parts.push(cur);
      cur = '';
    } else cur += c;
  }
  parts.push(cur);
  return parts;
}

interface Prop {
  name: string;
  params: Record<string, string>;
  value: string;
  raw: string;
}

function parseProp(line: string): Prop | null {
  const idx = line.indexOf(':');
  if (idx <= 0) return null;
  const bits = splitSemi(line.slice(0, idx));
  const params: Record<string, string> = {};
  for (const bit of bits.slice(1)) {
    const eq = bit.indexOf('=');
    if (eq <= 0) continue;
    params[bit.slice(0, eq).toUpperCase()] = bit.slice(eq + 1).replace(/^"|"$/g, '');
  }
  const raw = line.slice(idx + 1);
  return { name: bits[0].toUpperCase(), params, value: unescapeIcs(raw), raw };
}

/** The first category, split on a comma that is not escaped. */
function firstCategory(raw: string): string {
  let cur = '';
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '\\' && i + 1 < raw.length) {
      cur += raw.slice(i, i + 2);
      i++;
    } else if (raw[i] === ',') break;
    else cur += raw[i];
  }
  return unescapeIcs(cur);
}

interface Stamp {
  day: Day;
  hm?: string;
  allDay: boolean;
}

function stampOf(value: string, params: Record<string, string>): Stamp | null {
  const dateOnly = params.VALUE === 'DATE' || /^\d{8}$/.test(value);
  if (dateOnly) {
    const m = /^(\d{4})(\d{2})(\d{2})/.exec(value);
    if (!m) return null;
    const day = `${m[1]}-${m[2]}-${m[3]}`;
    return isDay(day) ? { day, allDay: true } : null;
  }
  const z = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(value);
  if (z) {
    const d = new Date(Date.UTC(+z[1], +z[2] - 1, +z[3], +z[4], +z[5], +z[6]));
    if (Number.isNaN(d.getTime())) return null;
    const hm = hmOf(d.getHours() * 60 + d.getMinutes());
    return { day: dayOf(d), hm, allDay: false };
  }
  const local = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/.exec(value);
  if (!local) return null;
  const day = `${local[1]}-${local[2]}-${local[3]}`;
  const hm = `${local[4]}:${local[5]}`;
  return isDay(day) && isHm(hm) ? { day, hm, allDay: false } : null;
}

function addClock(day: Day, hm: string, mins: number): { day: Day; hm: string } {
  const total = minutesOf(hm) + mins;
  const extra = Math.floor(total / 1440);
  const wrapped = ((total % 1440) + 1440) % 1440;
  return { day: addDays(day, extra), hm: hmOf(wrapped) };
}

/** A DURATION such as P1D or PT1H30M, in minutes. */
function durationMinutes(spec: string): number | null {
  const m = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i.exec(spec.trim());
  if (!m || spec.trim() === 'P' || spec.trim() === 'PT') return null;
  const weeks = Number(m[1] ?? 0);
  const days = Number(m[2] ?? 0);
  const hours = Number(m[3] ?? 0);
  const mins = Number(m[4] ?? 0);
  const secs = Number(m[5] ?? 0);
  if (![weeks, days, hours, mins, secs].some((n) => n > 0)) return null;
  return weeks * 7 * 1440 + days * 1440 + hours * 60 + mins + (secs >= 30 ? 1 : 0);
}

interface Rule {
  freq: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  interval: number;
  count?: number;
  until?: Day;
  byday: number[];
  wkst: number;
}

function untilDay(raw: string): Day | null {
  const z = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(raw);
  if (z) {
    const d = new Date(Date.UTC(+z[1], +z[2] - 1, +z[3], +z[4], +z[5], +z[6]));
    return Number.isNaN(d.getTime()) ? null : dayOf(d);
  }
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(raw);
  if (!m) return null;
  const day = `${m[1]}-${m[2]}-${m[3]}`;
  return isDay(day) ? day : null;
}

function ruleOf(raw: string): Rule | null {
  const parts: Record<string, string> = {};
  for (const bit of raw.split(';')) {
    const eq = bit.indexOf('=');
    if (eq > 0) parts[bit.slice(0, eq).toUpperCase()] = bit.slice(eq + 1).toUpperCase();
  }
  const freq = parts.FREQ;
  if (freq !== 'DAILY' && freq !== 'WEEKLY' && freq !== 'MONTHLY' && freq !== 'YEARLY') return null;
  const interval = Math.min(99, Math.max(1, Math.round(Number(parts.INTERVAL) || 1)));
  const count = parts.COUNT ? Math.min(CAP, Math.max(1, Math.round(Number(parts.COUNT) || 1))) : undefined;
  const until = parts.UNTIL ? (untilDay(parts.UNTIL) ?? undefined) : undefined;
  const byday = (parts.BYDAY ?? '').split(',').map((d) => BYDAY[d.replace(/^[+-]?\d+/, '')]).filter((n) => n !== undefined);
  const wkst = BYDAY[parts.WKST ?? 'MO'] ?? 1;
  return { freq, interval, count, until, byday, wkst };
}

function weekAlign(day: Day, wkst: number): Day {
  return addDays(day, -((dateOf(day).getDay() - wkst + 7) % 7));
}

/** The days a rule lands on, starting at `start`. Cut off rather than running forever. */
function expandDays(start: Day, rule: Rule | null): { days: Day[]; trimmed: boolean } {
  if (!rule) return { days: [start], trimmed: false };
  const hard = rule.count ?? (rule.freq === 'DAILY' ? 366 : rule.freq === 'WEEKLY' ? 104 : rule.freq === 'MONTHLY' ? 36 : 10);
  const limit = Math.min(hard, CAP);
  const days: Day[] = [];
  const seen = new Set<string>();
  const push = (d: Day): boolean => {
    if (d < start || (rule.until && d > rule.until) || seen.has(d)) return days.length >= limit;
    seen.add(d);
    days.push(d);
    return days.length >= limit;
  };
  let capped = false;
  if (rule.freq === 'WEEKLY' && rule.byday.length) {
    const order = [...rule.byday].sort((a, b) => ((a - rule.wkst + 7) % 7) - ((b - rule.wkst + 7) % 7));
    const align = weekAlign(start, rule.wkst);
    for (let n = 0; n < 2000 && days.length < limit; n++) {
      const week = addDays(align, n * rule.interval * 7);
      if (rule.until && week > addDays(rule.until, 7)) break;
      for (const dow of order) {
        const d = addDays(week, (dow - rule.wkst + 7) % 7);
        if (push(d)) {
          capped = true;
          break;
        }
      }
    }
  } else {
    for (let i = 0; i < limit + 2 && days.length < limit; i++) {
      const d = rule.freq === 'DAILY' ? addDays(start, i * rule.interval) : rule.freq === 'WEEKLY' ? addDays(start, i * rule.interval * 7) : rule.freq === 'MONTHLY' ? addMonths(start, i * rule.interval) : addMonths(start, i * rule.interval * 12);
      if (rule.until && d > rule.until) break;
      if (push(d)) capped = true;
    }
  }
  const metCount = rule.count != null && days.length >= rule.count;
  const metUntil = rule.until != null && (days.length === 0 || days[days.length - 1] >= rule.until || !capped);
  return { days, trimmed: capped && !metCount && !metUntil };
}

function noteOf(desc: string, kind: Kind, moment: boolean, ours: boolean): string {
  let s = desc.replace(/\r\n/g, '\n').trim();
  if (ours) {
    const prefixes = kind === 'due' ? ['Due. Done.\n', 'Due.\n', 'Due. Done.', 'Due.'] : moment ? ['One moment.\n', 'One moment.'] : [];
    for (const p of prefixes) {
      if (s.startsWith(p)) {
        s = s.slice(p.length).trim();
        break;
      }
    }
  }
  return plain(s, 4000);
}

interface Built {
  uid: string;
  title: string;
  location: string;
  description: string;
  categoryName: string;
  start: Stamp;
  end?: Stamp;
  rrule?: string;
  exdates: Set<string>;
  kindHint?: Kind;
  momentHint: boolean;
}

function occurrences(b: Built, trimmedIn: { v: boolean }): Incoming[] {
  const rule = b.rrule ? ruleOf(b.rrule) : null;
  let end = b.end;
  if (!end) {
    /* No end: a timed event runs an hour, an all-day event is one day. A duration would already be an end. */
    if (b.start.allDay) end = { day: addDays(b.start.day, 1), allDay: true };
    else end = { ...addClock(b.start.day, b.start.hm ?? '09:00', 60), allDay: false };
  }
  const expanded = expandDays(b.start.day, rule);
  if (expanded.trimmed) trimmedIn.v = true;
  const days = expanded.days.filter((d) => !b.exdates.has(d));
  if (!days.length) return [];
  const ours = !!ownKey(b.uid) || !!b.kindHint;
  const desc = b.description.trim();
  const moment = b.momentHint || (ours && !b.kindHint && desc.startsWith('One moment.') && !b.start.allDay && !!b.start.hm && !!end.hm && daysBetween(b.start.day, end.day) === 0 && minutesOf(end.hm) - minutesOf(b.start.hm) === 1);
  const due = b.kindHint === 'due' || (!b.kindHint && ours && desc.startsWith('Due.'));
  const spanDays = end.allDay || b.start.allDay ? Math.max(0, daysBetween(b.start.day, end.day) - 1) : daysBetween(b.start.day, end.day);
  const overnight = !b.start.allDay && !end.allDay && spanDays === 1 && !!b.start.hm && !!end.hm && minutesOf(end.hm) <= minutesOf(b.start.hm);
  let kind: Kind = b.kindHint ?? 'event';
  if (!b.kindHint) {
    if (due) kind = 'due';
    else if (b.start.allDay || end.allDay) kind = 'span';
    else if (spanDays > 1 || (spanDays === 1 && !overnight)) kind = 'span';
    else kind = 'event';
  }
  if (moment) kind = 'event';
  const repeating = days.length > 1;
  const group = repeating ? (ownKey(b.uid) ?? hashId(`g\n${b.uid}`)) : undefined;
  const title = plain(b.title, 120) || 'Untitled';
  const location = plain(b.location, 200);
  const categoryName = plain(b.categoryName.split(',')[0] ?? '', 40);
  const note = noteOf(b.description, kind, moment && kind === 'event', ours);
  const done = kind === 'due' && (b.kindHint === 'due' || ours) && desc.startsWith('Due. Done');
  return days.map((day) => {
    const endDay = addDays(day, spanDays);
    const ev: Incoming = { id: repeating ? hashId(`${b.uid}\n${day}`) : (ownKey(b.uid) ?? hashId(b.uid)), title, kind, day, note };
    if (group) ev.group = group;
    if (categoryName) ev.categoryName = categoryName;
    if (location && kind === 'event') ev.location = location;
    if (kind === 'due') {
      ev.at = b.start.allDay ? '23:59' : (b.start.hm ?? '23:59');
      if (done) ev.done = true;
    } else if (kind === 'event') {
      ev.start = b.start.hm ?? '09:00';
      if (!moment && end.hm) ev.end = end.hm;
    } else {
      ev.endDay = end.allDay || b.start.allDay ? endDay : end.day === b.start.day ? day : endDay;
      if (!b.start.allDay && b.start.hm) ev.start = b.start.hm;
      if (!end.allDay && end.hm && !(end.hm === '00:00' && !b.end)) ev.end = end.hm;
      if (ev.endDay && ev.endDay < day) ev.endDay = day;
    }
    return ev;
  });
}

function blockToBuilt(lines: string[]): Built | null {
  const props = lines.map(parseProp).filter((p): p is Prop => !!p);
  const first = (name: string) => props.find((p) => p.name === name);
  const status = first('STATUS')?.value.toUpperCase() ?? '';
  if (status === 'CANCELLED' || status === 'CANCELED') return null;
  const startProp = first('DTSTART');
  if (!startProp) return null;
  const start = stampOf(startProp.value, startProp.params);
  if (!start) return null;
  const endProp = first('DTEND');
  let end = endProp ? stampOf(endProp.value, endProp.params) ?? undefined : undefined;
  if (!end) {
    const dur = first('DURATION');
    const mins = dur ? durationMinutes(dur.value) : null;
    if (mins != null) {
      if (start.allDay) end = { day: addDays(start.day, Math.max(1, Math.round(mins / 1440))), allDay: true };
      else {
        const moved = addClock(start.day, start.hm ?? '09:00', mins);
        end = { ...moved, allDay: false };
      }
    }
  }
  const hint = first('X-FUWA-KIND')?.value.toLowerCase();
  const kindHint: Kind | undefined = hint === 'due' || hint === 'span' || hint === 'event' ? hint : undefined;
  const exdates = new Set<string>();
  for (const p of props.filter((x) => x.name === 'EXDATE')) {
    for (const bit of p.value.split(',')) {
      const s = stampOf(bit.trim(), p.params);
      if (s) exdates.add(s.day);
    }
  }
  const uid = first('UID')?.value.trim() || hashId(lines.join('\n'));
  return {
    uid,
    title: first('SUMMARY')?.value ?? '',
    location: first('LOCATION')?.value ?? '',
    description: first('DESCRIPTION')?.value ?? '',
    categoryName: first('CATEGORIES') ? firstCategory(first('CATEGORIES')!.raw) : '',
    start,
    end,
    rrule: first('RRULE')?.value,
    exdates,
    kindHint,
    momentHint: (first('X-FUWA-MOMENT')?.value ?? '').toUpperCase() === 'TRUE'
  };
}

/** The events in an .ics file. The same file read twice gives the same ids. */
export function parseIcs(text: string): ImportBatch {
  if (!unfold(text).toUpperCase().includes('BEGIN:VCALENDAR')) return emptyBatch("That isn't a calendar file.");
  const lines = unfold(text).split('\n');
  const blocks: string[][] = [];
  let cur: string[] | null = null;
  for (const line of lines) {
    const name = line.split(':', 1)[0].split(';')[0].toUpperCase();
    if (name === 'BEGIN' && line.slice(line.indexOf(':') + 1).trim().toUpperCase() === 'VEVENT') cur = [];
    else if (name === 'END' && line.slice(line.indexOf(':') + 1).trim().toUpperCase() === 'VEVENT') {
      if (cur) blocks.push(cur);
      cur = null;
    } else if (cur && line.trim()) cur.push(line);
  }
  const trimmed = { v: false };
  const events: Incoming[] = [];
  for (const block of blocks) {
    if (events.length >= CAP) {
      trimmed.v = true;
      break;
    }
    const built = blockToBuilt(block);
    if (!built) continue;
    for (const ev of occurrences(built, trimmed)) {
      if (events.length >= CAP) {
        trimmed.v = true;
        break;
      }
      events.push(ev);
    }
  }
  if (!events.length) return emptyBatch(trimmed.v ? '' : 'That calendar has no events.');
  return { events, trimmed: trimmed.v, problem: '' };
}

/** An "Add to calendar" intent, turned into the same shape as a file. */
export function incomingFromIntent(e: IntentEvent): ImportBatch {
  if (!isDay(e.day)) return emptyBatch("That event didn't include a day.");
  const endDay = isDay(e.endDay) && e.endDay >= e.day ? e.endDay : e.day;
  const lines = ['BEGIN:VEVENT', `UID:${hashId(['intent', e.title, e.day, e.endDay, e.start, e.end, e.allDay ? '1' : '0', e.location, e.rrule].join('\n'))}@intent`, `SUMMARY:${e.title || 'Untitled'}`, `DESCRIPTION:${e.description}`, `LOCATION:${e.location}`];
  if (e.rrule.trim()) lines.push(`RRULE:${e.rrule.trim()}`);
  if (e.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${e.day.replace(/-/g, '')}`);
    lines.push(`DTEND;VALUE=DATE:${addDays(endDay, 1).replace(/-/g, '')}`);
  } else {
    const start = isHm(e.start) ? e.start : '09:00';
    lines.push(`DTSTART:${e.day.replace(/-/g, '')}T${start.replace(':', '')}00`);
    if (e.hasEnd && isHm(e.end)) lines.push(`DTEND:${endDay.replace(/-/g, '')}T${e.end.replace(':', '')}00`);
    else lines.push(`DURATION:PT1H`);
  }
  lines.push('END:VEVENT');
  return parseIcs(['BEGIN:VCALENDAR', ...lines, 'END:VCALENDAR'].join('\r\n'));
}

/**
 * The id to write. An event this app exported matches the item it already has (a repeat matches the copy on
 * that day), so a second import updates it.
 */
export function planId(ev: Incoming, items: { id: string; group?: string; day: Day }[]): string {
  if (items.some((x) => x.id === ev.id)) return ev.id;
  if (ev.group) {
    const found = items.find((x) => x.group === ev.group && x.day === ev.day);
    if (found) return found.id;
  }
  return ev.id;
}

/** A plan item for one incoming event. Reminders are filled in by the caller. */
export function incomingAsItem(ev: Incoming, id: string, cat: string, mod: number, group?: string): Item {
  const it: Item = { id, kind: ev.kind, title: plain(ev.title, 120) || 'Untitled', cat, note: plain(ev.note, 4000), day: ev.day, rem: [] as Reminder[], mod };
  if (group) it.group = group;
  if (ev.kind === 'event') {
    it.start = isHm(ev.start) ? ev.start : '09:00';
    if (isHm(ev.end)) it.end = ev.end;
    const location = plain(ev.location ?? '', 200);
    if (location) it.location = location;
  } else if (ev.kind === 'due') {
    it.at = isHm(ev.at) ? ev.at : '23:59';
    if (ev.done) it.done = mod;
  } else {
    if (isHm(ev.start)) it.start = ev.start;
    if (isHm(ev.end)) it.end = ev.end;
    it.endDay = isDay(ev.endDay) && ev.endDay >= ev.day ? ev.endDay : ev.day;
  }
  return it;
}

/** The host of a webcal link, for the note that tells the person a download is about to happen. */
export function webcalHost(url: string): string {
  const m = /^webcals?:\/\/([^/?#]+)/i.exec(url.trim());
  const host = m?.[1]?.replace(/:\d+$/, '') ?? '';
  return host || 'the web';
}
