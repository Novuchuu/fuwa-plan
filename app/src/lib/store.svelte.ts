/*
 * The app's data while it runs (`P`), saving it, and every change to it. Screens read `P` and call the functions
 * here to change things; each change stamps `mod` and saves.
 */
import { createSaver } from '@fuwa/core/saver.svelte';
import { NEWS_VERSION } from './whatsNew';
import { createSync } from '@fuwa/core/sync.svelte';
import { bury, emptyClock, merge3, migrateMod, observe, same, touch } from '@fuwa/core/merge';
import { pushBackup, inApp } from '@fuwa/core/native';
import { today as todayDay, addDays, type Day } from '@fuwa/core/dates';
import { aliveCats, aliveItems, cleanData, cleanSaved, joinSameCats, rowGone, sameName, newId, starterCats, DEFAULT_SETTINGS, SYNC_SPEC, NO_CAT, tones, type Category, type Item, type PlanData, type PlanItem, type Saved, type Settings, type StampAt } from './plan';
import { incomingAsItem, planId, type Incoming } from './ics';
import { inferWelcomed, mayPersistState, shouldAutoMarkNews } from './onboarding';

const emptyDevice = (): Saved['device'] => ({ lastBackup: 0, scheduled: [], fired: [], news: '', seen: { later: '', ok: '' }, welcomed: true, clock: emptyClock(), stamp: '' });

export const P: Saved = $state({ v: 1, cats: [], items: [], settings: { ...DEFAULT_SETTINGS }, device: emptyDevice() });

/** The clock stays on this device. An id is chosen once and never synced. */
function ensureStamp(): void {
  if (!P.device.clock?.v) P.device.clock = emptyClock();
  if (!P.device.stamp || P.device.stamp.startsWith('_')) P.device.stamp = newId().slice(0, 8);
}

function changedFields(old: object, next: object): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  const keys = new Set([...Object.keys(old), ...Object.keys(next)]);
  for (const k of keys) {
    if (k === 'id' || k === 'mod' || k === '_fuwa') continue;
    const a = (old as Record<string, unknown>)[k];
    const b = (next as Record<string, unknown>)[k];
    if (!same(a, b)) patch[k] = b === undefined ? null : b;
  }
  return patch;
}

function edited<T extends { id: string }>(record: T, patch: Record<string, unknown>): T {
  ensureStamp();
  const { record: next, clock } = touch($state.snapshot(record) as T, $state.snapshot(patch) as Record<string, unknown>, P.device.clock, P.device.stamp);
  P.device.clock = clock;
  return next;
}

function buried<T extends { id: string }>(record: T): T {
  ensureStamp();
  const { record: next, clock } = bury($state.snapshot(record) as T, P.device.clock, P.device.stamp);
  P.device.clock = clock;
  return next;
}

/** A new row, stamped on every field it starts with. */
function born<T extends { id: string }>(record: T): T {
  const { id, ...rest } = record as T & Record<string, unknown>;
  delete rest.mod;
  delete rest._fuwa;
  return edited({ id } as T, rest);
}

/** Things the screens share that aren't saved. */
export const ui = $state({ loaded: false, loadError: '', now: Date.now(), today: todayDay() });

const snapshot = (): Saved => $state.snapshot(P) as Saved;
export const synced = (): PlanData => {
  const s = snapshot();
  return { cats: s.cats, items: s.items, settings: s.settings };
};

export const saver = createSaver({ key: 'fuwa-plan', serialize: () => JSON.stringify(snapshot()) });

export const persist = $state({ may: false });

/** Save soon, and keep today's desktop backup up to date. */
export function save(): void {
  if (!persist.may) return;
  saver.save();
  pushBackup(() => ({ day: todayDay(), data: JSON.stringify(synced()) }));
}

/** Seed example categories for the hello step (not written until the person continues). */
export function seedStarterPlan(): void {
  if (aliveCats(P.cats).length) return;
  ensureStamp();
  P.cats = starterCats().map((c) => born(c));
}

/** First-run finished: allow saving and mark this version as seen when the plan is still empty. */
export function completeWelcoming(emptyExamples = false): void {
  if (emptyExamples && aliveItems(P.items).length === 0) P.cats = [];
  P.device.welcomed = true;
  persist.may = true;
  if (shouldAutoMarkNews({ welcomed: true, news: P.device.news, items: P.items })) P.device.news = NEWS_VERSION;
  save();
}

export async function load(): Promise<void> {
  try {
    const text = await saver.load();
    if (text) {
      const saved = cleanSaved(JSON.parse(text));
      if (!saved.device.stamp) saved.device.stamp = newId().slice(0, 8);
      const before = JSON.stringify({ cats: saved.cats, items: saved.items, stamp: saved.device.stamp });
      /* Migrate the plain saved object. The live state is a proxy, and structuredClone cannot copy one. */
      const migrated = migrateMod({ cats: saved.cats, items: saved.items, settings: saved.settings }, SYNC_SPEC);
      const ctx: StampAt = { clock: observe(saved.device.clock, migrated, SYNC_SPEC), device: saved.device.stamp };
      /* Same-named categories from before 0.2 (one per paired device) become one. */
      const joined = joinSameCats(migrated, Date.now(), ctx);
      saved.cats = migrated.cats;
      saved.items = migrated.items;
      saved.settings = migrated.settings;
      saved.device.clock = ctx.clock;
      const after = JSON.stringify({ cats: saved.cats, items: saved.items, stamp: saved.device.stamp });
      Object.assign(P, saved);
      if (!P.device.welcomed && inferWelcomed(saved)) P.device.welcomed = true;
      persist.may = mayPersistState(P.device.welcomed);
      if (joined || before !== after) save();
    }
    else if (!inApp() && location.search.includes('sample')) {
      const { samplePlan } = await import('./sample');
      Object.assign(P, samplePlan(todayDay()));
      persist.may = true;
      save();
    } else {
      ensureStamp();
      P.device.welcomed = false;
      persist.may = false;
    }
  } catch (e) {
    ui.loadError = (e as Error).message || 'The saved data could not be read.';
  }
  ui.loaded = true;
}

/** Keep `now` and `today` moving (every 30 s; at once when the app comes back). */
export function startClock(): () => void {
  const tick = () => {
    ui.now = Date.now();
    const t = todayDay();
    if (t !== ui.today) ui.today = t;
  };
  const id = setInterval(tick, 30_000);
  const vis = () => document.visibilityState === 'visible' && tick();
  document.addEventListener('visibilitychange', vis);
  return () => {
    clearInterval(id);
    document.removeEventListener('visibilitychange', vis);
  };
}

/* ---------- categories ---------- */

export const liveCats = (): Category[] => aliveCats(P.cats).filter((c) => !c.archived).sort((a, b) => a.order - b.order);
export const catOf = (id: string): Category => aliveCats(P.cats).find((c) => c.id === id) ?? NO_CAT;
export const tonesOf = (id: string) => tones(catOf(id).color);

/** Another category in use already has this name. */
export const nameTaken = (name: string, exceptId = ''): Category | undefined => aliveCats(P.cats).find((c) => !c.archived && c.id !== exceptId && sameName(c.name, name));

export function addCat(name: string, color: string): Category {
  const order = Math.max(-1, ...aliveCats(P.cats).map((x) => x.order)) + 1;
  const c = born({ id: newId(), name: name.trim().slice(0, 40) || 'New', color, order, mod: 0 });
  P.cats.push(c);
  save();
  return c;
}

export function updateCat(id: string, patch: Partial<Omit<Category, 'id'>>): void {
  const c = aliveCats(P.cats).find((x) => x.id === id);
  if (!c) return;
  const full: Category = { ...c, ...patch };
  if (patch.usual === undefined && 'usual' in patch) delete full.usual;
  const next = edited(c, changedFields(c, full));
  const i = P.cats.findIndex((x) => x.id === id);
  if (i >= 0) P.cats[i] = next;
  save();
}

/* ---------- items ---------- */

export const itemOf = (id: string): Item | undefined => aliveItems(P.items).find((x) => x.id === id);
export const groupOf = (it: Item): Item[] => (it.group ? aliveItems(P.items).filter((x) => x.group === it.group).sort((a, b) => a.day.localeCompare(b.day)) : [it]);

/**
 * Put events from a calendar file or an "Add to calendar" intent into the plan. The same event again updates
 * the one already here. Reminders the person set are kept. Returns how many were new and how many changed.
 */
export function importIncoming(events: Incoming[], cat: string): { added: number; updated: number } {
  const t = Date.now();
  const groupCount = new Map<string, number>();
  for (const ev of events) if (ev.group) groupCount.set(ev.group, (groupCount.get(ev.group) ?? 0) + 1);
  let added = 0;
  let updated = 0;
  const touched = new Set<string>();
  const place = (id: string, row: PlanItem) => {
    const i = P.items.findIndex((x) => x.id === id);
    if (i >= 0) P.items[i] = row;
    else P.items.push(row);
  };
  for (const ev of events) {
    const id = planId(ev, aliveItems(P.items));
    if (touched.has(id)) continue;
    touched.add(id);
    const existing = P.items.find((x) => x.id === id);
    const live = existing && !rowGone(existing) ? (existing as Item) : undefined;
    const keepGroup = !!ev.group && ((groupCount.get(ev.group) ?? 0) > 1 || aliveItems(P.items).some((x) => x.group === ev.group));
    const next = incomingAsItem(ev, id, cat, t, keepGroup ? ev.group : undefined);
    if (live) {
      next.rem = live.rem.map((r) => ({ ...r }));
      if (live.every && next.kind === 'span') next.every = live.every.map((e) => ({ ...e, days: [...e.days] }));
      if (live.star && next.kind === 'event' && !next.end) next.star = true;
      if (next.kind === 'due' && ev.done && live.done) next.done = live.done;
      const patch = changedFields(live, next);
      place(id, Object.keys(patch).length ? edited(live, patch) : live);
      updated++;
    } else if (existing) {
      next.rem = P.settings.newRem ? [{ ...P.settings.newRem }] : [];
      place(id, edited(existing, changedFields({}, next)));
      added++;
    } else {
      next.rem = P.settings.newRem ? [{ ...P.settings.newRem }] : [];
      place(id, born(next));
      added++;
    }
  }
  const left = new Map<string, number>();
  for (const it of aliveItems(P.items)) if (it.group) left.set(it.group, (left.get(it.group) ?? 0) + 1);
  for (const it of aliveItems(P.items)) {
    if (it.group && left.get(it.group) === 1) place(it.id, edited(it, { group: null }));
  }
  save();
  return { added, updated };
}

/** Add an item, and copies of it on `more` days (all sharing a group). Returns the first. */
export function addItem(draft: Omit<Item, 'id' | 'mod'>, more: Day[] = [], hubId?: string): Item {
  const group = more.length ? newId() : undefined;
  const make = (day: Day): Item => {
    const it: Item = {
      ...($state.snapshot(draft) as Omit<Item, 'id' | 'mod'>),
      id: hubId && day === draft.day ? hubId : newId(),
      day,
      mod: 0,
    };
    if (group) it.group = group;
    else delete it.group;
    if (it.kind === 'span' && draft.endDay) it.endDay = addDays(day, daysApart(draft.day, draft.endDay));
    return born(it);
  };
  const first = make(draft.day);
  P.items.push(first, ...more.filter((d) => d !== draft.day).map(make));
  save();
  return first;
}

function daysApart(a: Day, b: Day): number {
  return Math.round((new Date(b + 'T00:00').getTime() - new Date(a + 'T00:00').getTime()) / 86_400_000);
}

/** The fields a change can carry to every copy (never the day). */
const SHARED: (keyof Item)[] = ['title', 'cat', 'note', 'location', 'start', 'end', 'star', 'at', 'rem', 'kind'];

/** Change one item; with `all`, the shared fields go to every copy in its group too. */
export function updateItem(id: string, nextLive: Item, all = false): void {
  const next = $state.snapshot(nextLive) as Item;
  const old = itemOf(id);
  if (!old) return;
  const patch = changedFields(old, { ...next, id });
  if (all && old.group) {
    const shared: Record<string, unknown> = {};
    for (const k of SHARED) if (k in patch) shared[k] = patch[k];
    if (Object.keys(shared).length) {
      for (const x of aliveItems(P.items)) {
        if (x.group !== old.group || x.id === id) continue;
        const i = P.items.findIndex((row) => row.id === x.id);
        if (i >= 0) P.items[i] = edited(x, shared);
      }
    }
  }
  const i = P.items.findIndex((row) => row.id === id);
  if (i >= 0 && Object.keys(patch).length) P.items[i] = edited(old, patch);
  save();
}

/** Copies of an item on more days (joining or starting its group), and taking it off days. */
export function setCopyDays(id: string, add: Day[], remove: string[]): void {
  const it = itemOf(id);
  if (!it) return;
  let current = it;
  if (add.length && !it.group) {
    current = edited(it, { group: newId() });
    const i = P.items.findIndex((x) => x.id === id);
    if (i >= 0) P.items[i] = current;
  }
  const base = $state.snapshot(current) as Item;
  for (const d of add) {
    const c: Item = { ...structuredClone(base), id: newId(), day: d, mod: 0 };
    delete c._fuwa;
    if (c.kind === 'span' && base.endDay) c.endDay = addDays(d, daysApart(base.day, base.endDay));
    if (c.kind === 'due') delete c.done;
    P.items.push(born(c));
  }
  for (const goneId of remove) {
    const i = P.items.findIndex((x) => x.id === goneId);
    const row = i >= 0 ? P.items[i] : undefined;
    if (row && !rowGone(row)) P.items[i] = buried(row as Item);
  }
  /* A group of one is no group. */
  const left = aliveItems(P.items).filter((x) => x.group && x.group === current.group);
  if (left.length === 1) {
    const i = P.items.findIndex((x) => x.id === left[0].id);
    if (i >= 0) P.items[i] = edited(left[0], { group: null });
  }
  save();
}

export function deleteItems(ids: string[]): Item[] {
  const gone = aliveItems(P.items).filter((x) => ids.includes(x.id)).map((x) => $state.snapshot(x) as Item);
  for (const id of ids) {
    const i = P.items.findIndex((x) => x.id === id);
    const row = i >= 0 ? P.items[i] : undefined;
    if (row && !rowGone(row)) P.items[i] = buried(row as Item);
  }
  save();
  return gone;
}

export function restoreItems(list: Item[]): void {
  for (const raw of list) {
    const i = P.items.findIndex((x) => x.id === raw.id);
    const row = i >= 0 ? P.items[i] : undefined;
    const { id, ...fields } = $state.snapshot(raw) as Item;
    delete (fields as { mod?: number }).mod;
    delete (fields as { _fuwa?: unknown })._fuwa;
    if (row && rowGone(row)) P.items[i] = edited(row, fields);
    else if (!row) P.items.push(born({ ...raw, id }));
  }
  save();
}

export function setDone(id: string, done: boolean): void {
  const it = itemOf(id);
  if (!it || it.kind !== 'due') return;
  const i = P.items.findIndex((x) => x.id === id);
  if (i < 0) return;
  P.items[i] = edited(it, done ? { done: Date.now() } : { done: null });
  save();
}

export function setSettings(patch: Partial<Settings>): void {
  Object.assign(P.settings, patch);
  save();
}

/* ---------- backup and restore ---------- */

export function backupText(): string {
  return JSON.stringify({ app: 'fuwa-plan', saved: new Date().toISOString(), ...synced() }, null, 1);
}

/** Read a backup file's text. Throws a message fit to show when it isn't one. */
export function readBackup(text: string): PlanData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a Fuwa Plan backup.");
  }
  if (!raw || typeof raw !== 'object') throw new Error("That file isn't a Fuwa Plan backup.");
  const o = raw as Record<string, unknown>;
  const app = o.app;
  if (app !== undefined && app !== 'fuwa-plan') throw new Error("That file isn't a Fuwa Plan backup.");
  if (app === undefined && (!Array.isArray(o.cats) || !Array.isArray(o.items))) {
    throw new Error("That file isn't a Fuwa Plan backup.");
  }
  return cleanData(raw);
}

export function restore(d: PlanData): void {
  ensureStamp();
  const migrated = migrateMod(d, SYNC_SPEC);
  const ctx: StampAt = { clock: P.device.clock, device: P.device.stamp };
  joinSameCats(migrated, Date.now(), ctx);
  P.device.clock = observe(ctx.clock, migrated, SYNC_SPEC);
  P.cats = migrated.cats;
  P.items = migrated.items;
  P.settings = migrated.settings;
  save();
}

/* ---------- sync ---------- */

export const S = createSync<PlanData>({
  appName: 'Fuwa Plan',
  appSlug: 'fuwa-plan',
  synced,
  clean: (text) => cleanData(JSON.parse(text)),
  merge: (base, mine, theirs) => {
    const out = merge3(base, mine, theirs, SYNC_SPEC);
    ensureStamp();
    const ctx: StampAt = { clock: P.device.clock, device: P.device.stamp };
    /* Both devices may have a "School" of their own: one is kept (the other device takes this result as is). */
    joinSameCats(out, Date.now(), ctx);
    P.device.clock = ctx.clock;
    return out;
  },
  apply: (d) => {
    P.cats = d.cats;
    P.items = d.items;
    P.settings = d.settings;
    ensureStamp();
    P.device.clock = observe(P.device.clock, d, SYNC_SPEC);
  },
  saveNow: () => saver.saveNow(),
  onChange: (f) => saver.onChange(f),
  describe: (before, after) => {
    const had = new Set(aliveItems(before.items).map((x) => x.id));
    const now = aliveItems(after.items);
    const added = now.filter((x) => !had.has(x.id)).length;
    const was = new Map(aliveItems(before.items).map((x) => [x.id, x.mod]));
    const changed = now.filter((x) => was.has(x.id) && was.get(x.id) !== x.mod).length;
    const gone = aliveItems(before.items).length + added - now.length;
    return [added ? `${added} new` : '', changed ? `${changed} changed` : '', gone > 0 ? `${gone} removed` : ''].filter(Boolean).join(' · ');
  }
});
