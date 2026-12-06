import { describe, expect, it } from 'vitest';
import { aliveItems, cleanData, DEFAULT_SETTINGS, SYNC_SPEC, type Category, type Item, type PlanData } from './plan';
import { bury, emptyClock, merge3, migrateMod, observe, touch, type Clock } from '@fuwa/core/merge';

const settings = DEFAULT_SETTINGS;
const day = '2026-12-06';

function item(id: string, extra: Partial<Item> = {}): Item {
  return { id, kind: 'event', title: 'Shift', cat: 'wal', note: '', day, start: '13:00', end: '22:00', rem: [], mod: 10, ...extra };
}

function plan(items: Item[], cats: Category[] = []): PlanData {
  return migrateMod(cleanData({ cats, items, settings }), SYNC_SPEC);
}

interface Dev {
  id: string;
  clock: Clock;
  doc: PlanData;
  base: Map<string, PlanData | null>;
}

function dev(id: string, data: PlanData): Dev {
  const doc = structuredClone(data);
  return { id, clock: observe(emptyClock(), doc, SYNC_SPEC), doc, base: new Map() };
}

function edit(d: Dev, id: string, patch: Record<string, unknown>): void {
  const i = d.doc.items.findIndex((x) => x.id === id);
  const next = touch(d.doc.items[i] as Item, patch, d.clock, d.id);
  d.clock = next.clock;
  d.doc.items[i] = next.record;
}

function editCat(d: Dev, id: string, patch: Record<string, unknown>): void {
  const i = d.doc.cats.findIndex((x) => x.id === id);
  const next = touch(d.doc.cats[i] as Category, patch, d.clock, d.id);
  d.clock = next.clock;
  d.doc.cats[i] = next.record;
}

function del(d: Dev, id: string): void {
  const i = d.doc.items.findIndex((x) => x.id === id);
  const next = bury(d.doc.items[i] as Item, d.clock, d.id);
  d.clock = next.clock;
  d.doc.items[i] = next.record;
}

/** One sync, the way the page does it: merge, then clean, and both devices keep that result. */
function sync(a: Dev, b: Dev): void {
  const base = a.base.get(b.id) ?? null;
  const merged = cleanData(merge3(base, a.doc, b.doc, SYNC_SPEC));
  const kept = structuredClone(merged);
  a.doc = structuredClone(merged);
  b.doc = structuredClone(merged);
  a.base.set(b.id, structuredClone(kept));
  b.base.set(a.id, structuredClone(kept));
  a.clock = observe(a.clock, merged, SYNC_SPEC);
  b.clock = observe(b.clock, merged, SYNC_SPEC);
}

function mesh(ds: Dev[], forward: boolean): void {
  const pairs: [number, number][] = [];
  for (let i = 0; i < ds.length; i++) for (let j = i + 1; j < ds.length; j++) pairs.push([i, j]);
  if (!forward) pairs.reverse();
  for (let pass = 0; pass < 3; pass++) for (const [i, j] of pairs) sync(ds[i], ds[j]);
}

function seen(d: Dev) {
  return {
    items: aliveItems(d.doc.items).map((x) => ({ id: x.id, title: x.title, note: x.note, location: x.location ?? '', cat: x.cat })),
    colors: d.doc.cats.flatMap((c) => ('name' in c && c.name ? [{ id: c.id, color: c.color }] : []))
  };
}

describe('many devices', () => {
  const cat = (): Category => ({ id: 'wal', name: 'Walmart', color: '#9BB9CE', order: 0, mod: 10 });
  const start = () => plan([item('shift'), item('due', { kind: 'due', title: 'Lab', at: '23:59' })], [cat()]);

  function world() {
    const ds = ['aaaa', 'bbbb', 'cccc', 'dddd', 'eeee'].map((id) => dev(id, start()));
    edit(ds[0], 'shift', { title: 'From A' });
    edit(ds[1], 'shift', { title: 'From B' });
    edit(ds[2], 'shift', { note: 'Bring keys' });
    edit(ds[3], 'shift', { location: 'Hall' });
    editCat(ds[3], 'wal', { color: '#D88FA2' });
    del(ds[4], 'due');
    return ds;
  }

  it('five devices with conflicting edits end on one plan, in either sync order', () => {
    const left = world();
    const right = world();
    mesh(left, true);
    mesh(right, false);
    const view = seen(left[0]);
    for (const d of [...left, ...right]) expect(seen(d)).toEqual(view);
    expect(view.items.map((x) => x.id)).toEqual(['shift']);
    expect(view.items[0]).toMatchObject({ title: 'From B', note: 'Bring keys', location: 'Hall' });
    expect(view.colors).toEqual([{ id: 'wal', color: '#D88FA2' }]);
    expect(left[0].doc.items.some((x) => x.id === 'due')).toBe(true);
    expect(aliveItems(left[0].doc.items).some((x) => x.id === 'due')).toBe(false);
  });

  it('keeps a tombstone that has no day, and keeps _fuwa on a live item', () => {
    const row = item('shift');
    const gone = bury(row, emptyClock(), 'aaaa').record;
    const cleaned = cleanData({ cats: [], items: [gone, { id: 'nope' }, row], settings });
    expect(cleaned.items.map((x) => x.id)).toEqual(['shift']);
    expect(aliveItems(cleaned.items)).toHaveLength(0);
    expect(cleaned.items[0]).not.toHaveProperty('day');
    const stamped = touch(item('live', { id: 'live' }), { title: 'Opened' }, emptyClock(), 'bbbb').record;
    const kept = cleanData({ cats: [], items: [stamped], settings });
    expect(kept.items[0]).toMatchObject({ title: 'Opened', day });
    expect(kept.items[0]._fuwa?.rev?.title?.by).toBe('bbbb');
  });

  it('a later edit beats an old row whose clock was set years ahead', () => {
    const old = cleanData({ cats: [], items: [{ ...item('shift'), title: 'Clock', mod: 9e12 }], settings });
    expect(old.items[0]._fuwa).toBeUndefined();
    const migrated = migrateMod(structuredClone(old), SYNC_SPEC);
    let clock = observe(emptyClock(), migrated, SYNC_SPEC);
    const next = touch(migrated.items[0] as Item, { title: 'New' }, clock, 'phone');
    clock = next.clock;
    const mine: PlanData = { ...migrated, items: [next.record] };
    const merged = cleanData(merge3(migrated, mine, old, SYNC_SPEC));
    expect(aliveItems(merged.items)[0].title).toBe('New');
    expect(observe(clock, merged, SYNC_SPEC).v.phone).toBeGreaterThan(0);
  });
});
