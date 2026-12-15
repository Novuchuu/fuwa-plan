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
 * Every item and category has `mod` (ms of its last change) so an older app can still merge, and `_fuwa`
 * (a version vector per field) so several devices can edit the same plan and meet on one result. A delete
 * leaves a tombstone: `{ id, mod, _fuwa }`, which may have no day and no name. The device clock that orders
 * those stamps lives on `device` and is not part of what syncs.
 */
import { isDay, isHm, type Day } from '@fuwa/core/dates';
import { alive, bury, isGone, touch, type Clock, type FuwaMeta, type Stamp } from '@fuwa/core/merge';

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
  /** Version stamps for the fields this device changed. Kept through clean so sync can merge them. */
  _fuwa?: FuwaMeta;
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
  /** Version stamps for the fields this device changed. Kept through clean so sync can merge them. */
  _fuwa?: FuwaMeta;
}

/** A deleted item or category. It stays in the list so a later sync cannot bring it back. It has no day and no name. */
export interface Tombstone {
  id: string;
  mod: number;
  _fuwa: FuwaMeta;
}

export type PlanItem = Item | Tombstone;
export type PlanCat = Category | Tombstone;

/** What a person still sees. Tombstones stay in the saved list. */
export function aliveItems(list: readonly PlanItem[]): Item[] {
  return alive(list).filter(isLiveItem);
}

export function aliveCats(list: readonly PlanCat[]): Category[] {
  return alive(list).filter(isLiveCat);
}

/** A row a delete has beaten. `isGone` wants an index signature these interfaces don't have. */
export function rowGone(x: { id: string; mod?: number; _fuwa?: FuwaMeta }): boolean {
  return isGone(x as { id: string; _fuwa?: FuwaMeta } & Record<string, unknown>);
}

function isLiveItem(x: PlanItem): x is Item {
  return !rowGone(x) && isDay((x as Item).day) && ((x as Item).kind === 'event' || (x as Item).kind === 'due' || (x as Item).kind === 'span');
}

function isLiveCat(x: PlanCat): x is Category {
  return !rowGone(x) && typeof (x as Category).name === 'string' && (x as Category).name.length > 0;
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
  cats: PlanCat[];
  items: PlanItem[];
  settings: Settings;
}

/** Everything saved on this device. `device` never syncs. */
export interface Saved extends PlanData {
  v: 1;
  device: {
    lastBackup: number;
    scheduled: number[];
    fired: string[];
    news: string;
    seen: { later: string; ok: string };
    welcomed: boolean;
    /** Orders the next edit after everything this device has seen. Not synced. */
    clock: Clock;
    /** This device's id in those stamps. Not synced. Empty until the first load fills it. */
    stamp: string;
  };
}

/** A clock and device id for `touch` / `bury`. The caller keeps the clock afterwards (`ctx.clock`). */
export interface StampAt {
  clock: Clock;
  device: string;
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
  return [mk('Work', 0, { start: '13:00', end: '22:00' }), mk('Gigs', 1), mk('School', 2), mk('Games', 3), mk('Charity', 4), mk('Holidays', 5), mk('Fun', 6)];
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

function cleanStamp(v: unknown): Stamp | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.by !== 'string' || o.by.length > 40) return null;
  if (typeof o.w !== 'number' || !Number.isFinite(o.w)) return null;
  if (!o.v || typeof o.v !== 'object' || Array.isArray(o.v)) return null;
  const vec: Record<string, number> = {};
  for (const [k, n] of Object.entries(o.v as Record<string, unknown>)) {
    if (Object.keys(vec).length >= 32) break;
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(k) || typeof n !== 'number' || !Number.isFinite(n) || n < 0) continue;
    vec[k] = Math.min(n, 1e15);
  }
  if (!Object.keys(vec).length) return null;
  return { v: vec, by: o.by, w: Math.min(Math.max(0, o.w), 1e15) };
}

/** Keep a row's version vector. Unknown shapes are dropped; a real stamp is kept as it was. */
function cleanFuwa(v: unknown): FuwaMeta | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  const out: FuwaMeta = {};
  const was = cleanStamp(o.was);
  if (was) out.was = was;
  if (o.rev && typeof o.rev === 'object' && !Array.isArray(o.rev)) {
    const rev: Record<string, Stamp> = {};
    for (const [k, stamp] of Object.entries(o.rev as Record<string, unknown>)) {
      if (Object.keys(rev).length >= 40 || !/^[A-Za-z0-9_]{1,40}$/.test(k)) continue;
      const s = cleanStamp(stamp);
      if (s) rev[k] = s;
    }
    if (Object.keys(rev).length) out.rev = rev;
  }
  if (Array.isArray(o.del)) {
    const del = o.del.map(cleanStamp).filter((s): s is Stamp => !!s).slice(0, 16);
    if (del.length) out.del = del;
  }
  if (o.alt && typeof o.alt === 'object' && !Array.isArray(o.alt)) {
    const alt: NonNullable<FuwaMeta['alt']> = {};
    for (const [k, group] of Object.entries(o.alt as Record<string, unknown>)) {
      if (Object.keys(alt).length >= 40 || !Array.isArray(group) || !/^[A-Za-z0-9_]{1,40}$/.test(k)) continue;
      const kept = group
        .map((a) => {
          if (!a || typeof a !== 'object') return null;
          const row = a as Record<string, unknown>;
          const s = cleanStamp(row.s);
          if (!s || !('v' in row)) return null;
          return { s, v: row.v };
        })
        .filter((a): a is { s: Stamp; v: unknown } => !!a)
        .slice(0, 8);
      if (kept.length) alt[k] = kept;
    }
    if (Object.keys(alt).length) out.alt = alt;
  }
  if (!out.was && !out.rev && !out.del && !out.alt) return undefined;
  return out;
}

function cleanCat(c: unknown, i: number): PlanCat | null {
  if (!c || typeof c !== 'object') return null;
  const o = c as Record<string, unknown>;
  if (!okId(o.id)) return null;
  const mod = num(o.mod, 0, 1e15, 0);
  const _fuwa = cleanFuwa(o._fuwa);
  const name = str(o.name, 40).trim();
  /* A tombstone has no name. Dropping it would let the category come back from an older device. */
  if (!name) return _fuwa && rowGone({ id: o.id, mod, _fuwa }) ? { id: o.id, mod, _fuwa } : null;
  const out: Category = { id: o.id, name, color: okColor(o.color) ? o.color : PALETTE[9][0], order: num(o.order, 0, 9999, i), mod };
  const u = o.usual as Record<string, unknown> | undefined;
  if (u && isHm(u.start) && isHm(u.end)) out.usual = { start: u.start, end: u.end };
  if (o.archived === true) out.archived = true;
  if (_fuwa) out._fuwa = _fuwa;
  return out;
}

function cleanItem(x: unknown): PlanItem | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (!okId(o.id)) return null;
  const mod = num(o.mod, 0, 1e15, 0);
  const _fuwa = cleanFuwa(o._fuwa);
  /* A tombstone has no day. Dropping it would let the item come back from an older device. */
  if (!isDay(o.day)) return _fuwa && rowGone({ id: o.id, mod, _fuwa }) ? { id: o.id, mod, _fuwa } : null;
  const kind: Kind = o.kind === 'due' || o.kind === 'span' ? o.kind : 'event';
  const out: Item = {
    id: o.id,
    kind,
    title: str(o.title, 120).trim() || 'Untitled',
    cat: typeof o.cat === 'string' && (o.cat === '' || okId(o.cat)) ? o.cat : '',
    note: str(o.note, 4000),
    day: o.day,
    rem: Array.isArray(o.rem) ? (o.rem.map(cleanReminder).filter(Boolean) as Reminder[]).slice(0, 10) : [],
    mod
  };
  if (_fuwa) out._fuwa = _fuwa;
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
 * Categories in use with the same name become one (every new install makes its own Work, School, …, so
 * pairing devices used to leave two or three of each). The one kept is the one with the lowest id, so every
 * device picks the same one on its own; its items move over, and it takes a usual time from the others if it
 * had none. Archived categories are left alone (an old "School" archived on purpose stays separate).
 * Changes `d` in place; true when anything changed.
 */
export function joinSameCats(d: PlanData, t = Date.now(), stamp?: StampAt): boolean {
  const live = aliveCats(d.cats).filter((c) => !c.archived).sort((a, b) => (a.id < b.id ? -1 : 1));
  const into = new Map<string, Category>();
  for (let i = 0; i < live.length; i++) {
    if (into.has(live[i].id)) continue;
    for (let j = i + 1; j < live.length; j++) if (!into.has(live[j].id) && sameName(live[i].name, live[j].name)) into.set(live[j].id, live[i]);
  }
  if (!into.size) return false;
  for (const [id, keep] of into) {
    const gone = aliveCats(d.cats).find((c) => c.id === id);
    if (gone?.usual && !keep.usual) {
      keep.usual = { ...gone.usual };
      if (stamp) {
        const next = touch(keep, { usual: keep.usual }, stamp.clock, stamp.device, t);
        stamp.clock = next.clock;
        Object.assign(keep, next.record);
      } else keep.mod = t;
    }
  }
  for (const it of d.items) {
    if (!isLiveItem(it)) continue;
    const keep = into.get(it.cat);
    if (!keep) continue;
    if (stamp) {
      const next = touch(it, { cat: keep.id }, stamp.clock, stamp.device, t);
      stamp.clock = next.clock;
      Object.assign(it, next.record);
    } else {
      it.cat = keep.id;
      it.mod = t;
    }
  }
  if (stamp) {
    d.cats = d.cats.map((c) => {
      if (!into.has(c.id) || !isLiveCat(c)) return c;
      const next = bury(c, stamp.clock, stamp.device, t);
      stamp.clock = next.clock;
      return next.record as Tombstone;
    });
  } else d.cats = d.cats.filter((c) => !into.has(c.id));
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
      welcomed: dev.welcomed === false && !aliveItems(d.items).length ? false : true,
      clock: cleanClock(dev.clock),
      stamp: typeof dev.stamp === 'string' && /^[A-Za-z0-9]{4,16}$/.test(dev.stamp) ? dev.stamp : ''
    }
  };
}

function cleanClock(v: unknown): Clock {
  const raw = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>).v : null;
  const clock: Clock = { v: {} };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clock;
  for (const [k, n] of Object.entries(raw as Record<string, unknown>)) {
    if (Object.keys(clock.v).length >= 64) break;
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(k) || typeof n !== 'number' || !Number.isFinite(n) || n < 0) continue;
    clock.v[k] = Math.min(n, 1e15);
  }
  return clock;
}
