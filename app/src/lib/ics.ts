/*
 * A local iCalendar file of the plan. Nothing here talks to a network: the page builds the text, and the
 * device saves it or shares it (share.ts). Each item's UID stays the same across exports, so another calendar
 * updates that event instead of adding a copy. A run of the same item on a weekly (or every-two-weeks) beat
 * is one repeating event.
 */
import { addDays, daysBetween, type Day } from '@fuwa/core/dates';
import type { Item, PlanData } from './plan';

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
  const lines = ['BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp}`, `LAST-MODIFIED:${it.mod > 0 ? utc(it.mod) : stamp}`, when.start, when.end];
  if (rule) lines.push(rule);
  lines.push(`SUMMARY:${esc(it.title)}`);
  if (it.location) lines.push(`LOCATION:${esc(it.location)}`);
  if (cat) lines.push(`CATEGORIES:${esc(cat)}`);
  const note = describe(it);
  if (note) lines.push(`DESCRIPTION:${esc(note)}`);
  lines.push('END:VEVENT');
  return lines;
}

/** The .ics text for the items in `range`. `now` is the file's timestamp. */
export function calendarIcs(data: Pick<PlanData, 'cats' | 'items'>, range: IcsRange, now = new Date()): string {
  const from = range.from <= range.to ? range.from : range.to;
  const to = range.from <= range.to ? range.to : range.from;
  const span: IcsRange = { ...range, from, to };
  const chosen = data.items.filter((it) => wanted(it, span));
  const ids = new Set(chosen.map((it) => it.id));
  const cats = new Map(data.cats.map((c) => [c.id, c.name]));
  const stamp = utc(now.getTime());
  const emitted = new Set<string>();
  const blocks: { sort: string; lines: string[] }[] = [];

  const groups = new Map<string, Item[]>();
  for (const it of data.items) {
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
