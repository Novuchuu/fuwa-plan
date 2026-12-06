/*
 * The app's data while it runs (`P`), saving it, and every change to it. Screens read `P` and call the functions
 * here to change things; each change stamps `mod` and saves.
 */
import { createSaver } from '@fuwa/core/saver.svelte';
import { NEWS_VERSION } from './whatsNew';
import { createSync } from '@fuwa/core/sync.svelte';
import { merge3 } from '@fuwa/core/merge';
import { pushBackup, inApp } from '@fuwa/core/native';
import { today as todayDay, addDays, type Day } from '@fuwa/core/dates';
import { cleanData, cleanSaved, joinSameCats, sameName, newId, starterCats, DEFAULT_SETTINGS, SYNC_SPEC, NO_CAT, tones, type Category, type Item, type PlanData, type Saved, type Settings } from './plan';
import { incomingAsItem, planId, type Incoming } from './ics';

export const P: Saved = $state({ v: 1, cats: [], items: [], settings: { ...DEFAULT_SETTINGS }, device: { lastBackup: 0, scheduled: [], fired: [], news: '', seen: { later: '', ok: '' }, welcomed: true } });

/** Things the screens share that aren't saved. */
export const ui = $state({ loaded: false, loadError: '', now: Date.now(), today: todayDay() });

const snapshot = (): Saved => $state.snapshot(P) as Saved;
export const synced = (): PlanData => {
  const s = snapshot();
  return { cats: s.cats, items: s.items, settings: s.settings };
};

export const saver = createSaver({ key: 'fuwa-plan', serialize: () => JSON.stringify(snapshot()) });

/** Save soon, and keep today's desktop backup up to date. */
export function save(): void {
  saver.save();
  pushBackup(() => ({ day: todayDay(), data: JSON.stringify(synced()) }));
}

export async function load(): Promise<void> {
  try {
    const text = await saver.load();
    if (text) {
      Object.assign(P, cleanSaved(JSON.parse(text)));
      /* Same-named categories from before 0.2 (one per paired device) become one. */
      if (joinSameCats(P)) save();
    }
    else if (!inApp() && location.search.includes('sample')) {
      const { samplePlan } = await import('./sample');
      Object.assign(P, samplePlan(todayDay()));
      save();
    } else {
      P.cats = starterCats();
      /* A new install has nothing new to hear about, and still has the hello screen to see. */
      P.device.news = NEWS_VERSION;
      P.device.welcomed = false;
      save();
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

export const liveCats = (): Category[] => P.cats.filter((c) => !c.archived).sort((a, b) => a.order - b.order);
export const catOf = (id: string): Category => P.cats.find((c) => c.id === id) ?? NO_CAT;
export const tonesOf = (id: string) => tones(catOf(id).color);

/** Another category in use already has this name. */
export const nameTaken = (name: string, exceptId = ''): Category | undefined => P.cats.find((c) => !c.archived && c.id !== exceptId && sameName(c.name, name));

export function addCat(name: string, color: string): Category {
  const c: Category = { id: newId(), name: name.trim().slice(0, 40) || 'New', color, order: Math.max(-1, ...P.cats.map((x) => x.order)) + 1, mod: Date.now() };
  P.cats.push(c);
  save();
  return P.cats[P.cats.length - 1];
}

export function updateCat(id: string, patch: Partial<Omit<Category, 'id'>>): void {
  const c = P.cats.find((x) => x.id === id);
  if (!c) return;
  Object.assign(c, patch, { mod: Date.now() });
  if (patch.usual === undefined && 'usual' in patch) delete c.usual;
  save();
}

/* ---------- items ---------- */

export const itemOf = (id: string): Item | undefined => P.items.find((x) => x.id === id);
export const groupOf = (it: Item): Item[] => (it.group ? P.items.filter((x) => x.group === it.group).sort((a, b) => a.day.localeCompare(b.day)) : [it]);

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
  for (const ev of events) {
    const id = planId(ev, P.items);
    if (touched.has(id)) continue;
    touched.add(id);
    const existing = P.items.find((x) => x.id === id);
    const keepGroup = !!ev.group && ((groupCount.get(ev.group) ?? 0) > 1 || P.items.some((x) => x.group === ev.group));
    const next = incomingAsItem(ev, id, cat, t, keepGroup ? ev.group : undefined);
    if (existing) {
      next.rem = existing.rem.map((r) => ({ ...r }));
      if (existing.every && next.kind === 'span') next.every = existing.every.map((e) => ({ ...e, days: [...e.days] }));
      if (existing.star && next.kind === 'event' && !next.end) next.star = true;
      if (next.kind === 'due' && ev.done && existing.done) next.done = existing.done;
      const i = P.items.findIndex((x) => x.id === id);
      P.items[i] = next;
      updated++;
    } else {
      next.rem = P.settings.newRem ? [{ ...P.settings.newRem }] : [];
      P.items.push(next);
      added++;
    }
  }
  const left = new Map<string, number>();
  for (const it of P.items) if (it.group) left.set(it.group, (left.get(it.group) ?? 0) + 1);
  for (const it of P.items) if (it.group && left.get(it.group) === 1) delete it.group;
  save();
  return { added, updated };
}

/** Add an item, and copies of it on `more` days (all sharing a group). Returns the first. */
export function addItem(draft: Omit<Item, 'id' | 'mod'>, more: Day[] = []): Item {
  const t = Date.now();
  const group = more.length ? newId() : undefined;
  const make = (day: Day): Item => {
    const it: Item = { ...($state.snapshot(draft) as Omit<Item, 'id' | 'mod'>), id: newId(), day, mod: t };
    if (group) it.group = group;
    else delete it.group;
    if (it.kind === 'span' && draft.endDay) it.endDay = addDays(day, daysApart(draft.day, draft.endDay));
    return it;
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
  const t = Date.now();
  const next = $state.snapshot(nextLive) as Item;
  const i = P.items.findIndex((x) => x.id === id);
  if (i < 0) return;
  const old = P.items[i];
  if (all && old.group) {
    for (const x of P.items) {
      if (x.group !== old.group || x.id === id) continue;
      for (const k of SHARED) {
        const v = next[k];
        if (v === undefined) delete (x as unknown as Record<string, unknown>)[k];
        else (x as unknown as Record<string, unknown>)[k] = structuredClone(v);
      }
      x.mod = t;
    }
  }
  P.items[i] = { ...structuredClone(next), id, mod: t };
  save();
}

/** Copies of an item on more days (joining or starting its group), and taking it off days. */
export function setCopyDays(id: string, add: Day[], remove: string[]): void {
  const it = itemOf(id);
  if (!it) return;
  const t = Date.now();
  if (add.length && !it.group) it.group = newId();
  const base = $state.snapshot(it) as Item;
  for (const d of add) {
    const c: Item = { ...structuredClone(base), id: newId(), day: d, mod: t };
    if (c.kind === 'span' && base.endDay) c.endDay = addDays(d, daysApart(base.day, base.endDay));
    if (c.kind === 'due') delete c.done;
    P.items.push(c);
  }
  P.items = P.items.filter((x) => !remove.includes(x.id));
  it.mod = t;
  /* A group of one is no group. */
  const left = P.items.filter((x) => x.group && x.group === it.group);
  if (left.length === 1) delete left[0].group;
  save();
}

export function deleteItems(ids: string[]): Item[] {
  const gone = P.items.filter((x) => ids.includes(x.id)).map((x) => $state.snapshot(x) as Item);
  P.items = P.items.filter((x) => !ids.includes(x.id));
  save();
  return gone;
}

export function restoreItems(list: Item[]): void {
  const have = new Set(P.items.map((x) => x.id));
  P.items.push(...list.filter((x) => !have.has(x.id)).map((x) => ({ ...x, mod: Date.now() })));
  save();
}

export function setDone(id: string, done: boolean): void {
  const it = itemOf(id);
  if (!it || it.kind !== 'due') return;
  if (done) it.done = Date.now();
  else delete it.done;
  it.mod = Date.now();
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
  if (!raw || typeof raw !== 'object' || (raw as Record<string, unknown>).app !== 'fuwa-plan') throw new Error("That file isn't a Fuwa Plan backup.");
  return cleanData(raw);
}

export function restore(d: PlanData): void {
  joinSameCats(d);
  P.cats = d.cats;
  P.items = d.items;
  P.settings = d.settings;
  save();
}

/* ---------- sync ---------- */

export const S = createSync<PlanData>({
  appName: 'Fuwa Plan',
  synced,
  clean: (text) => cleanData(JSON.parse(text)),
  merge: (base, mine, theirs) => {
    const out = merge3(base, mine, theirs, SYNC_SPEC);
    /* Both devices may have a "School" of their own: one is kept (the other device takes this result as is). */
    joinSameCats(out);
    return out;
  },
  apply: (d) => {
    P.cats = d.cats;
    P.items = d.items;
    P.settings = d.settings;
  },
  saveNow: () => saver.saveNow(),
  onChange: (f) => saver.onChange(f),
  describe: (before, after) => {
    const had = new Set(before.items.map((x) => x.id));
    const added = after.items.filter((x) => !had.has(x.id)).length;
    const was = new Map(before.items.map((x) => [x.id, x.mod]));
    const changed = after.items.filter((x) => was.has(x.id) && was.get(x.id) !== x.mod).length;
    const gone = before.items.length + added - after.items.length;
    return [added ? `${added} new` : '', changed ? `${changed} changed` : '', gone > 0 ? `${gone} removed` : ''].filter(Boolean).join(' · ');
  }
});
