/*
 * CSV and JSON next to the .ics export. Same days and kinds, still built on this device and never uploaded.
 * The spreadsheet columns are the ones Google Calendar and Outlook import. JSON is the items themselves.
 */
import { addDays, clock, minutesOf, type Day } from '@fuwa/core/dates';
import { aliveCats } from './plan';
import type { Item, PlanData } from './plan';
import { itemsInRange, type IcsRange } from './ics';

function plusMinute(hm: string): { extra: 0 | 1; hm: string } {
  const t = minutesOf(hm) + 1;
  if (t >= 1440) return { extra: 1, hm: '00:00' };
  return { extra: 0, hm: `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` };
}

function us(day: Day): string {
  const [y, m, d] = day.split('-');
  return `${m}/${d}/${y}`;
}

/** A spreadsheet cell. A leading = + - or @ would be a formula, so it is quoted as text. */
function cell(s: string): string {
  let v = s.replace(/\r\n|\r|\n/g, '\n');
  if (/^[=+\-@]/.test(v)) v = `'${v}`;
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

interface Row {
  subject: string;
  start: Day;
  startTime: string;
  end: Day;
  endTime: string;
  allDay: boolean;
  description: string;
  location: string;
  category: string;
}

function rowOf(it: Item, category: string): Row {
  const base: Row = { subject: it.title, start: it.day, startTime: '', end: it.day, endTime: '', allDay: false, description: it.note.trim(), location: it.location ?? '', category };
  if (it.kind === 'due') {
    const at = it.at ?? '23:59';
    base.description = [it.done ? 'Due. Done.' : 'Due.', it.note.trim()].filter(Boolean).join('\n');
    if (at === '23:59') base.allDay = true;
    else {
      const later = plusMinute(at);
      base.startTime = clock(at);
      base.end = later.extra ? addDays(it.day, 1) : it.day;
      base.endTime = clock(later.hm);
    }
    return base;
  }
  if (it.kind === 'event' && !it.end) {
    const start = it.start ?? '09:00';
    const later = plusMinute(start);
    base.startTime = clock(start);
    base.end = later.extra ? addDays(it.day, 1) : it.day;
    base.endTime = clock(later.hm);
    base.description = ['One moment.', it.note.trim()].filter(Boolean).join('\n');
    return base;
  }
  if (it.kind === 'span' && !it.start && !it.end) {
    base.allDay = true;
    base.end = it.endDay ?? it.day;
    return base;
  }
  if (it.kind === 'event') {
    const start = it.start ?? '09:00';
    const end = it.end ?? start;
    base.startTime = clock(start);
    base.endTime = clock(end);
    if (minutesOf(end) <= minutesOf(start)) base.end = addDays(it.day, 1);
    return base;
  }
  base.end = it.endDay ?? it.day;
  if (it.start) base.startTime = clock(it.start);
  if (it.end) base.endTime = clock(it.end);
  else if (it.start) {
    base.end = addDays(base.end, 1);
    base.endTime = clock('00:00');
  } else base.allDay = true;
  return base;
}

const HEAD = ['Subject', 'Start Date', 'Start Time', 'End Date', 'End Time', 'All Day Event', 'Description', 'Location', 'Categories'];

/** A CSV of the items in `range`. */
export function calendarCsv(data: Pick<PlanData, 'cats' | 'items'>, range: IcsRange): string {
  const cats = new Map(aliveCats(data.cats).map((c) => [c.id, c.name]));
  const items = itemsInRange(data.items, range).sort((a, b) => a.day.localeCompare(b.day) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
  const lines = [HEAD.join(',')];
  for (const it of items) {
    const row = rowOf(it, cats.get(it.cat) ?? '');
    lines.push([row.subject, us(row.start), row.startTime, us(row.end), row.endTime, row.allDay ? 'True' : 'False', row.description, row.location, row.category].map(cell).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}

/** The items in `range`, as JSON for another app or a tool. Not a backup of the whole device. */
export function calendarJson(data: Pick<PlanData, 'cats' | 'items'>, range: IcsRange, version: string, now = new Date()): string {
  const from = range.from <= range.to ? range.from : range.to;
  const to = range.from <= range.to ? range.to : range.from;
  const items = itemsInRange(data.items, range).sort((a, b) => a.day.localeCompare(b.day) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
  const used = new Set(items.map((it) => it.cat));
  const categories = aliveCats(data.cats).filter((c) => used.has(c.id)).map((c) => ({ id: c.id, name: c.name, color: c.color }));
  return JSON.stringify({ app: 'Fuwa Plan', version, exported: now.toISOString(), from, to, categories, items }, null, 2) + '\n';
}
