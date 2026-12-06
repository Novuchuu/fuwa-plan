/*
 * Fuwa Plan's data: what is saved, synced and backed up, and how anything read from outside (the saved file, a
 * backup, another device) is checked before the app uses it (`clean`).
 *
 * Three kinds of item:
 * - event: on one day with a start and end time (a shift, a class). An end before the start means it runs past
 *   midnight. No end means it's one moment ("At 10:00 AM": a release, a launch) and takes up no time.
 * - due: something due on a day, at a time (11:59 PM unless changed). Can be marked done.
 * - span (Start & end): starts on one day and ends on the same or a later day, each at a time or at the start/end
 *   of the day. On one day with no times it's an all-day thing.
 *
 * Items made with "Copy to more days" share a `group`, so a change can go to all of them.
 * Every item and category has `mod` (ms of its last change) so sync can tell which change is newer.
 */
import { isDay, isHm, type Day } from '@fuwa/core/dates';

export type Kind = 'event' | 'due' | 'span';
export type Unit = 'minutes' | 'hours' | 'days' | 'weeks' | 'months';
export const UNITS: Unit[] = ['minutes', 'hours', 'days', 'weeks', 'months'];

/** "1 day before at 9:00 AM". `at` only for days and longer. */
export interface Reminder {
  n: number;
  unit: Unit;
  at?: string;
}

/**
 * A reminder that repeats while a Start & end item runs: "every Tue at 9:00 AM", or every other week. `days` are
 * weekdays (0 = Sunday … 6 = Saturday). It goes off on those days from the day it starts to the day it ends.
 */
export interface Repeat {
  days: number[];
  weeks: 1 | 2;
  at: string;
}

export interface Item {
  id: string;
  kind: Kind;
  title: string;
  cat: string;
  note: string;
  day: Day;
  /** event: start; span: start time ('' / missing = start of day). */
  start?: string;
  /** event: end (missing = one moment, at `start`); span: end time (missing = end of day). */
  end?: string;
  /** event: where it is. Plain text the user typed. Left off when empty. */
  location?: string;
  /** A moment shown with a star in its row (off unless picked). */
  star?: true;
  /** span: the day it ends (same as `day` for one day). */
  endDay?: Day;
  /** due: the time it's due. */
  at?: string;
  /** due: when it was marked done (ms). */
  done?: number;
  rem: Reminder[];
  /** span: reminders that repeat while it runs. */
  every?: Repeat[];
  group?: string;
  mod: number;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  /** The usual time for its events (filled in for you on a new event). */
  usual?: { start: string; end: string };
  archived?: boolean;
  order: number;
  mod: number;
}

export interface Settings {
  /** The day bar's hours: from (0–12) to (12–24). Free time counts within these. */
  barFrom: number;
  barTo: number;
  weekStart: 0 | 1;
  notify: boolean;
  /** New items start with this reminder (null: none). */
  newRem: Reminder | null;
  /** Reminders inside quiet hours wait until they end. '' = off. */
  quietFrom: string;
  quietTo: string;
}

/** What syncs between devices (and is in a backup). */
export interface PlanData {
  cats: Category[];
  items: Item[];
  settings: Settings;
}

/** Everything saved on this device. `device` never syncs. */
export interface Saved extends PlanData {
  v: 1;
  device: { lastBackup: number; scheduled: number[]; fired: string[]; news: string; seen: { later: string; ok: string }; welcomed: boolean };
}

export const SYNC_SPEC = { lists: ['cats', 'items'] } as const;

export const DEFAULT_SETTINGS: Settings = {
  barFrom: 6,
  barTo: 24,
  weekStart: 0,
  notify: true,
  newRem: null,
  quietFrom: '23:00',
  quietTo: '08:00'
};

/** Soft colours to pick from: [colour, tint (backgrounds), ink (words on the tint)]. */
export const PALETTE: [string, string, string][] = [
  ['#9BB9CE', '#DCE6EE', '#4A6A80'],
  ['#D88FA2', '#F3E3E7', '#9E5468'],
  ['#8FAE99', '#E3EDE6', '#4F6E5D'],
  ['#9C7BA6', '#ECE3EF', '#6B4E75'],
  ['#6FA7A0', '#DFEEEC', '#3F6E68'],
  ['#D9A35F', '#F6EBD8', '#8A6420'],
  ['#7E9CC9', '#E2E8F4', '#44608C'],
  ['#C98B6B', '#F3E4DA', '#87533A'],
  ['#B5A85E', '#EFEBD6', '#6E6530'],
  ['#A3A0AB', '#ECEAEF', '#5E5A67']
];

/** A category's three colours (a colour not in the palette gets the closest one's tint and ink). */
export function tones(color: string): { color: string; tint: string; ink: string } {
  const exact = PALETTE.find((p) => p[0].toLowerCase() === color.toLowerCase());
  if (exact) return { color: exact[0], tint: exact[1], ink: exact[2] };
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const c = rgb(color);
  let best = PALETTE[0], bd = Infinity;
  for (const p of PALETTE) {
    const q = rgb(p[0]);
    const dist = q.reduce((s, v, i) => s + (v - c[i]) ** 2, 0);
    if (dist < bd) (bd = dist), (best = p);
  }
  return { color, tint: best[1], ink: best[2] };
}

export const NO_CAT: Category = { id: '', name: 'No category', color: '#A3A0AB', order: 999, mod: 0 };

const now = () => Date.now();
export const newId = (): string => Math.random().toString(36).slice(2, 10) + now().toString(36).slice(-4);

/** The categories a new install starts with. */
export function starterCats(): Category[] {
  const t = now();
  const mk = (name: string, i: number, usual?: { start: string; end: string }): Category => ({ id: newId(), name, color: PALETTE[i][0], order: i, mod: t, ...(usual ? { usual } : {}) });
  return [mk('Walmart', 0, { start: '13:00', end: '22:00' }), mk('Rhino gig', 1), mk('School', 2), mk('Games', 3), mk('Charity', 4), mk('Holidays', 5), mk('Fun', 6)];
}

/* ---------- checking data from outside ---------- */

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max) : '');
const num = (v: unknown, lo: number, hi: number, dflt: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt);
const okId = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v);
const okColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9A-Fa-f]{6}$/.test(v);

function cleanReminder(r: unknown): Reminder | null {
  if (!r || typeof r !== 'object') return null;
  const o = r as Record<string, unknown>;
  const unit = UNITS.includes(o.unit as Unit) ? (o.unit as Unit) : null;
  if (!unit) return null;
  const n = Math.round(num(o.n, 1, 999, 1));
  const out: Reminder = { n, unit };
  if ((unit === 'days' || unit === 'weeks' || unit === 'months') && isHm(o.at)) out.at = o.at;
  return out;
}

function cleanRepeat(r: unknown): Repeat | null {
  if (!r || typeof r !== 'object') return null;
  const o = r as Record<string, unknown>;
  const days = Array.isArray(o.days) ? [...new Set(o.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [];
  if (!days.length) return null;
  return { days, weeks: o.weeks === 2 ? 2 : 1, at: isHm(o.at) ? o.at : '09:00' };
}

function cleanCat(c: unknown, i: number): Category | null {
  if (!c || typeof c !== 'object') return null;
  const o = c as Record<string, unknown>;
  if (!okId(o.id)) return null;
  const name = str(o.name, 40).trim();
  if (!name) return null;
  const out: Category = { id: o.id, name, color: okColor(o.color) ? o.color : PALETTE[9][0], order: num(o.order, 0, 9999, i), mod: num(o.mod, 0, 1e15, 0) };
  const u = o.usual as Record<string, unknown> | undefined;
  if (u && isHm(u.start) && isHm(u.end)) out.usual = { start: u.start, end: u.end };
  if (o.archived === true) out.archived = true;
  return out;
}

function cleanItem(x: unknown): Item | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (!okId(o.id) || !isDay(o.day)) return null;
  const kind: Kind = o.kind === 'due' || o.kind === 'span' ? o.kind : 'event';
  const out: Item = {
    id: o.id,
    kind,
    title: str(o.title, 120).trim() || 'Untitled',
    cat: typeof o.cat === 'string' && (o.cat === '' || okId(o.cat)) ? o.cat : '',
    note: str(o.note, 4000),
    day: o.day,
    rem: Array.isArray(o.rem) ? (o.rem.map(cleanReminder).filter(Boolean) as Reminder[]).slice(0, 10) : [],
    mod: num(o.mod, 0, 1e15, 0)
  };
  if (okId(o.group)) out.group = o.group;
  if (kind === 'event') {
    out.start = isHm(o.start) ? o.start : '09:00';
    if (isHm(o.end)) out.end = o.end;
    else if (o.star === true) out.star = true;
    const location = str(o.location, 200).trim();
    if (location) out.location = location;
  } else if (kind === 'due') {
    out.at = isHm(o.at) ? o.at : '23:59';
    if (typeof o.done === 'number' && o.done > 0) out.done = o.done;
  } else {
    if (isHm(o.start)) out.start = o.start;
    if (isHm(o.end)) out.end = o.end;
    out.endDay = isDay(o.endDay) && o.endDay >= o.day ? o.endDay : o.day;
    const every = Array.isArray(o.every) ? (o.every.map(cleanRepeat).filter(Boolean) as Repeat[]).slice(0, 5) : [];
    if (every.length) out.every = every;
  }
  return out;
}

export function cleanSettings(s: unknown): Settings {
  const o = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
  const from = Math.round(num(o.barFrom, 0, 12, DEFAULT_SETTINGS.barFrom));
  const to = Math.round(num(o.barTo, 12, 24, DEFAULT_SETTINGS.barTo));
  return {
    barFrom: from,
    barTo: Math.max(to, from + 6),
    weekStart: o.weekStart === 1 ? 1 : 0,
    notify: o.notify !== false,
    newRem: o.newRem === null ? null : cleanReminder(o.newRem),
    quietFrom: isHm(o.quietFrom) || o.quietFrom === '' ? (o.quietFrom as string) : DEFAULT_SETTINGS.quietFrom,
    quietTo: isHm(o.quietTo) || o.quietTo === '' ? (o.quietTo as string) : DEFAULT_SETTINGS.quietTo
  };
}

/** Names compared the way people see them: case and extra spaces don't count. */
export const sameName = (a: string, b: string): boolean => a.trim().replace(/\s+/g, ' ').toLowerCase() === b.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Categories in use with the same name become one (every new install makes its own Walmart, School, …, so
 * pairing devices used to leave two or three of each). The one kept is the one with the lowest id, so every
 * device picks the same one on its own; its items move over, and it takes a usual time from the others if it
 * had none. Archived categories are left alone (an old "School" archived on purpose stays separate).
 * Changes `d` in place; true when anything changed.
 */
export function joinSameCats(d: PlanData, t = Date.now()): boolean {
  const live = d.cats.filter((c) => !c.archived).sort((a, b) => (a.id < b.id ? -1 : 1));
  const into = new Map<string, Category>();
  for (let i = 0; i < live.length; i++) {
    if (into.has(live[i].id)) continue;
    for (let j = i + 1; j < live.length; j++) if (!into.has(live[j].id) && sameName(live[i].name, live[j].name)) into.set(live[j].id, live[i]);
  }
  if (!into.size) return false;
  for (const [id, keep] of into) {
    const gone = d.cats.find((c) => c.id === id);
    if (gone?.usual && !keep.usual) {
      keep.usual = { ...gone.usual };
      keep.mod = t;
    }
  }
  for (const it of d.items) {
    const keep = into.get(it.cat);
    if (keep) {
      it.cat = keep.id;
      it.mod = t;
    }
  }
  d.cats = d.cats.filter((c) => !into.has(c.id));
  return true;
}

/** Any outside data made safe to use. Unknown things are dropped; ids are kept unique. */
export function cleanData(raw: unknown): PlanData {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const seen = new Set<string>();
  const uniq = <T extends { id: string }>(x: T | null): x is T => !!x && !seen.has(x.id) && (seen.add(x.id), true);
  const cats = (Array.isArray(o.cats) ? o.cats.map(cleanCat) : []).filter(uniq).slice(0, 200);
  const items = (Array.isArray(o.items) ? o.items.map(cleanItem) : []).filter(uniq).slice(0, 50_000);
  return { cats, items, settings: cleanSettings(o.settings) };
}

const shortText = (x: unknown): string => (typeof x === 'string' ? x.slice(0, 80) : '');

export function cleanSaved(raw: unknown): Saved {
  const d = cleanData(raw);
  const dev = ((raw as Record<string, unknown>)?.device ?? {}) as Record<string, unknown>;
  return {
    v: 1,
    ...d,
    device: {
      lastBackup: num(dev.lastBackup, 0, 1e15, 0),
      scheduled: Array.isArray(dev.scheduled) ? dev.scheduled.filter((n): n is number => Number.isInteger(n)).slice(0, 1000) : [],
      fired: Array.isArray(dev.fired) ? dev.fired.filter((s): s is string => typeof s === 'string').slice(-500) : [],
      /* The newest "What's new" this device has seen (whatsNew.ts). */
      news: typeof dev.news === 'string' && /^[0-9.]{1,16}$/.test(dev.news) ? dev.news : '',
      /* The update banner's answers on this device: "Later" for a version, "OK" for an older device (fuwa-core UpdateBanner). */
      seen: { later: shortText((dev.seen as Record<string, unknown> | undefined)?.later), ok: shortText((dev.seen as Record<string, unknown> | undefined)?.ok) },
      /* False only on a new install that has not left the hello screen. Missing means this device already had a plan. */
      welcomed: dev.welcomed === false ? false : true
    }
  };
}
