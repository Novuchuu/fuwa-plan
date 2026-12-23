import { describe, it, expect } from 'vitest';
import { dayView, indexDays, dueBox, running, catStats, fireAt, outOfQuiet, freeLabel, at, repeatFires, upcomingFires } from './days';
import { repeatText } from './fmt';
import { aliveItems, cleanData, cleanSaved, joinSameCats, DEFAULT_SETTINGS, SYNC_SPEC, type Category, type Item } from './plan';
import { merge3 } from '@fuwa/core/merge';
import { readBackup } from './store.svelte';

const S = DEFAULT_SETTINGS;
let n = 0;
const mk = (x: Partial<Item> & Pick<Item, 'kind' | 'day'>): Item => ({ id: 'i' + n++, title: 'T', cat: 'c', note: '', rem: [], mod: 0, ...x }) as Item;

describe('a day', () => {
  it('counts free time inside the bar', () => {
    const v = dayView('2026-11-27', indexDays([mk({ kind: 'event', day: '2026-11-27', start: '13:00', end: '22:00' })]), S);
    expect(v.free).toBeCloseTo(9);
    expect(freeLabel(v.free)).toEqual({ text: '9 h free', packed: false });
  });
  it('counts overlapping events once', () => {
    const v = dayView('2026-11-29', indexDays([mk({ kind: 'event', day: '2026-11-29', start: '06:00', end: '11:00' }), mk({ kind: 'event', day: '2026-11-29', start: '10:00', end: '21:00' })]), S);
    expect(v.free).toBeCloseTo(3);
    expect(freeLabel(v.free).packed).toBe(true);
  });
  it('puts things during an event inside it', () => {
    const shift = mk({ kind: 'event', day: '2026-11-29', start: '12:00', end: '21:00' });
    const due = mk({ kind: 'due', day: '2026-11-29', at: '15:00' });
    const late = mk({ kind: 'due', day: '2026-11-29', at: '23:59' });
    const v = dayView('2026-11-29', indexDays([shift, due, late]), S);
    expect(v.rows.map((r) => r.t)).toEqual(['event', 'due']);
    expect(v.rows[0].t === 'event' && v.rows[0].inner.map((l) => l.item.id)).toEqual([due.id]);
  });
  it('shows one-day untimed spans as all day, first', () => {
    const v = dayView('2026-11-30', indexDays([mk({ kind: 'span', day: '2026-11-30', endDay: '2026-11-30' }), mk({ kind: 'due', day: '2026-11-30', at: '09:00' })]), S);
    expect(v.rows[0].t).toBe('allday');
    expect(v.marks.filter((m) => m.kind !== 'due').map((m) => m.pos)).toEqual([0, 1]);
  });
  it('shows a span on its start and end days', () => {
    const sp = mk({ kind: 'span', day: '2026-11-28', start: '08:00', endDay: '2026-12-10' });
    const idx = indexDays([sp]);
    expect(dayView('2026-11-28', idx, S).rows[0].t).toBe('start');
    expect(dayView('2026-12-01', idx, S).rows.length).toBe(0);
    expect(dayView('2026-12-10', idx, S).rows[0].t).toBe('end');
  });
  it('carries an overnight shift into the next morning', () => {
    const idx = indexDays([mk({ kind: 'event', day: '2026-11-27', start: '22:00', end: '08:00' })]);
    expect(dayView('2026-11-28', idx, S).segs.length).toBe(1);
    expect(dayView('2026-11-28', idx, S).free).toBeCloseTo(16);
  });
});

describe('one moment (an event with no end)', () => {
  const rel = () => mk({ kind: 'event', day: '2026-12-05', start: '10:00' });
  it('takes no time and does not spill into the next day', () => {
    const r = rel();
    const idx = indexDays([r]);
    const v = dayView('2026-12-05', idx, S);
    expect(v.segs).toEqual([]);
    expect(v.free).toBeCloseTo(18);
    expect(v.rows.map((x) => x.t)).toEqual(['moment']);
    expect(v.marks).toEqual([{ kind: 'moment', pos: 4 / 18, item: r }]);
    expect(dayView('2026-12-06', idx, S).rows).toEqual([]);
  });
  it('sits inside an event it happens during', () => {
    const shift = mk({ kind: 'event', day: '2026-12-05', start: '09:00', end: '17:00' });
    const v = dayView('2026-12-05', indexDays([shift, rel()]), S);
    expect(v.rows.map((x) => x.t)).toEqual(['event']);
    expect(v.rows[0].t === 'event' && v.rows[0].inner.map((l) => l.t)).toEqual(['moment']);
  });
  it('keeps having no end when read from outside', () => {
    const r = rel();
    const out = aliveItems(cleanData({ cats: [], items: [r], settings: S }).items);
    expect(out[0].end).toBeUndefined();
    expect(out[0].start).toBe('10:00');
    expect(out[0].star).toBeUndefined();
    const starred = aliveItems(cleanData({ cats: [], items: [{ ...r, id: 'j', star: true }, { ...r, id: 'k', end: '11:00', star: true }], settings: S }).items);
    expect(starred.map((x) => x.star)).toEqual([true, undefined]);
  });
  it('counts as an event with no hours', () => {
    const c: Category = { id: 'c', name: 'Games', color: '#9C7BA6', order: 0, mod: 0 };
    const st = catStats({ cats: [c], items: [rel()], settings: S }, [c], '2026-12-01', '2026-12-31');
    expect(st[0]).toMatchObject({ events: 1, minutes: 0 });
  });
});

describe('the Due box and running', () => {
  const now = at('2026-11-27', '12:00');
  it('groups by week, overdue first, two weeks only', () => {
    const b = dueBox([mk({ kind: 'due', day: '2026-11-21', at: '23:59' }), mk({ kind: 'due', day: '2026-11-28', at: '09:00' }), mk({ kind: 'due', day: '2026-12-01' }), mk({ kind: 'due', day: '2026-12-20' }), mk({ kind: 'due', day: '2026-11-28', done: 1 })], '2026-11-27', now, S);
    expect(b.overdue.length).toBe(1);
    expect(b.groups.map((g) => [g.label, g.items.length])).toEqual([['THIS WEEK', 1], ['NEXT WEEK', 1]]);
    expect(b.count).toBe(3);
  });
  it('lists what is running, soonest to end first', () => {
    const r = running([mk({ kind: 'span', day: '2026-11-01', endDay: '2026-12-30', title: 'Long' }), mk({ kind: 'span', day: '2026-11-20', endDay: '2026-11-28', title: 'Soon' }), mk({ kind: 'span', day: '2026-11-29', endDay: '2026-12-01' })], '2026-11-27', now, S);
    expect(r.count).toBe(2);
    expect(r.chips[0].text).toBe('Soon · Sat');
    expect(r.endingThisWeek).toBe(1);
  });
});

describe('categories', () => {
  it('adds up hours and counts in the period', () => {
    const d = { cats: [{ id: 'c', name: 'W', color: '#9BB9CE', order: 0, mod: 0 }], items: [mk({ kind: 'event', day: '2026-11-27', start: '13:00', end: '22:00' }), mk({ kind: 'event', day: '2026-12-30', start: '13:00', end: '22:00' }), mk({ kind: 'due', day: '2026-11-28' })], settings: S };
    const [s] = catStats(d, d.cats, '2026-11-22', '2026-12-05');
    expect([s.minutes, s.events, s.due]).toEqual([540, 1, 1]);
  });
});

describe('reminders', () => {
  it('goes off before, at its own time for days', () => {
    const due = mk({ kind: 'due', day: '2026-11-28', at: '23:59' });
    expect(new Date(fireAt(due, { n: 1, unit: 'days', at: '09:00' })).toString()).toBe(new Date(2026, 10, 27, 9, 0).toString());
    const ev = mk({ kind: 'event', day: '2026-11-28', start: '13:00', end: '22:00' });
    expect(fireAt(ev, { n: 2, unit: 'hours' })).toBe(new Date(2026, 10, 28, 11, 0).getTime());
  });
  it('a month before the 31st goes off on the last day of the shorter month', () => {
    const due = mk({ kind: 'due', day: '2027-03-31', at: '23:59' });
    expect(fireAt(due, { n: 1, unit: 'months', at: '09:00' })).toBe(new Date(2027, 1, 28, 9, 0).getTime());
    expect(fireAt(mk({ kind: 'due', day: '2026-12-15', at: '23:59' }), { n: 2, unit: 'weeks' })).toBe(new Date(2026, 11, 1, 9, 0).getTime());
  });
  it('waits out quiet hours', () => {
    expect(outOfQuiet(new Date(2026, 10, 27, 23, 30).getTime(), S)).toBe(new Date(2026, 10, 28, 8, 0).getTime());
    expect(outOfQuiet(new Date(2026, 10, 27, 12, 0).getTime(), S)).toBe(new Date(2026, 10, 27, 12, 0).getTime());
  });
});

describe('hello', () => {
  it('treats a plan from before the hello screen as already welcomed', () => {
    expect(cleanSaved({ v: 1, cats: [], items: [], settings: {}, device: {} }).device.welcomed).toBe(true);
    expect(cleanSaved({ v: 1, device: { welcomed: false } }).device.welcomed).toBe(false);
    expect(cleanSaved({ v: 1, device: { welcomed: true } }).device.welcomed).toBe(true);
    expect(
      cleanSaved({
        v: 1,
        device: { welcomed: false },
        items: [{ id: 'a', kind: 'due', day: '2026-01-01', title: 'Read', mod: 1 }]
      }).device.welcomed
    ).toBe(true);
  });
});

describe('location', () => {
  const file = (data: ReturnType<typeof cleanData>) => JSON.parse(JSON.stringify({ v: 1, ...data, device: {} }));
  it('saves and loads an event with a location, and one without', () => {
    const located = cleanData({ items: [{ id: 'a', kind: 'event', day: '2026-12-04', title: 'Shift', location: ' Main St Cafe ' }] });
    expect(aliveItems(located.items)[0].location).toBe('Main St Cafe');
    expect(file(located).items[0].location).toBe('Main St Cafe');
    expect(aliveItems(cleanSaved(file(located)).items)[0].location).toBe('Main St Cafe');

    const plain = cleanData({ items: [{ id: 'b', kind: 'event', day: '2026-12-04', title: 'Shift' }] });
    expect(aliveItems(plain.items)[0].location).toBeUndefined();
    expect(file(plain).items[0].location).toBeUndefined();
    const back = aliveItems(cleanSaved(file(plain)).items);
    expect(back[0].location).toBeUndefined();
    expect(back[0].title).toBe('Shift');
    expect(back[0].start).toBe('09:00');
  });
  it('drops a blank location, and one that is not on an event', () => {
    const d = cleanData({ items: [
      { id: 'a', kind: 'event', day: '2026-12-04', location: '   ' },
      { id: 'c', kind: 'due', day: '2026-12-04', location: 'Room 204' }
    ] });
    expect(aliveItems(d.items).map((x) => x.location)).toEqual([undefined, undefined]);
  });
  it('syncs a location, and still syncs an event that has none', () => {
    const item = mk({ id: 'a', kind: 'event', day: '2026-12-04', title: 'Shift', mod: 1 });
    const base = { cats: [] as Category[], items: [item], settings: S };
    const out = merge3(base, { ...base, items: [{ ...item, location: 'Room 204', mod: 2 }] }, { ...base, items: [{ ...item, title: 'Late', mod: 3 }] }, SYNC_SPEC);
    expect(out.items[0]).toMatchObject({ location: 'Room 204', title: 'Late' });
    const bare = merge3(base, base, { ...base, items: [{ ...item, note: 'hi', mod: 2 }] }, SYNC_SPEC);
    expect(bare.items[0].location).toBeUndefined();
    expect(bare.items[0].note).toBe('hi');
  });
});

describe('backup files', () => {
  it('accepts a manual backup and the desktop daily backup shape', () => {
    const plan = {
      cats: [{ id: 'c', name: 'Work', color: '#9BB9CE', order: 0, mod: 1 }],
      items: [{ id: 'i', kind: 'due' as const, day: '2026-01-01', title: 'Lab', mod: 1 }],
      settings: S
    };
    const daily = readBackup(JSON.stringify(plan));
    expect(aliveItems(daily.items)[0].title).toBe('Lab');
    const manual = readBackup(JSON.stringify({ app: 'fuwa-plan', saved: '2026-01-01T00:00:00.000Z', ...plan }));
    expect(aliveItems(manual.items)[0].title).toBe('Lab');
    expect(() => readBackup(JSON.stringify({ app: 'fuwa-focus' }))).toThrow();
    expect(() => readBackup(JSON.stringify({}))).toThrow();
    expect(() => readBackup('{')).toThrow();
  });
});

describe('outside data', () => {
  it('drops broken things and keeps ids unique', () => {
    const d = cleanData({ cats: [{ id: 'a', name: 'A', color: '#123456' }, { id: 'a', name: 'B' }, { name: 'no id' }], items: [{ id: 'x', kind: 'due', day: '2026-11-27', title: '<b>' }, { id: 'y', day: 'nope' }, { id: 'z', kind: 'span', day: '2026-11-27', endDay: '2026-11-01' }], settings: { barFrom: 99 } });
    expect(d.cats.map((c) => c.id)).toEqual(['a']);
    expect(d.items.map((i) => i.id)).toEqual(['x', 'z']);
    expect(aliveItems(d.items)[0].at).toBe('23:59');
    expect(aliveItems(d.items)[1].endDay).toBe('2026-11-27');
    expect(d.settings.barFrom).toBe(12);
  });
});

describe('reminders while it runs', () => {
  const drive = mk({ kind: 'span', day: '2026-12-01', endDay: '2026-12-22', every: [{ days: [2], weeks: 1, at: '09:00' }] });
  const from = at('2026-11-27', '00:00');
  const far = at('2027-02-01', '00:00');
  const days = (ts: number[]) => ts.map((t) => new Date(t).getDate());

  it('goes off on each Tuesday from the start to the end', () => {
    expect(days(repeatFires(drive, drive.every![0], from, far))).toEqual([1, 8, 15, 22]);
  });
  it('every other week counts from the week it starts', () => {
    expect(days(repeatFires(drive, { days: [2, 4], weeks: 2, at: '09:00' }, from, far))).toEqual([1, 3, 15, 17]);
  });
  it('skips what has passed and stops at the window', () => {
    expect(days(repeatFires(drive, drive.every![0], at('2026-12-08', '10:00'), at('2026-12-16', '00:00')))).toEqual([15]);
  });
  it('is scheduled with the other reminders', () => {
    const f = upcomingFires([drive], { ...S, quietFrom: '' }, from, 60);
    expect(f.map((x) => new Date(x.at).getDate())).toEqual([1, 8, 15, 22]);
    expect(new Set(f.map((x) => x.key)).size).toBe(4);
    expect(f[0].body).toMatch(/^Runs until /);
  });
  it('reads well', () => {
    expect(repeatText({ days: [2], weeks: 1, at: '09:00' })).toBe('Every Tue at 9:00 AM');
    expect(repeatText({ days: [0, 1, 4], weeks: 2, at: '18:30' }, 1)).toBe('Every other Mon, Thu, Sun at 6:30 PM');
  });
  it('is checked when read from outside, and only kept on Start & end', () => {
    const d = cleanData({ items: [
      { id: 'a', kind: 'span', day: '2026-12-01', endDay: '2026-12-22', every: [{ days: [2, 2, 9, 'x'], weeks: 5, at: 'soon' }, { days: [] }] },
      { id: 'b', kind: 'event', day: '2026-12-01', every: [{ days: [2], weeks: 1, at: '09:00' }] }
    ] });
    expect(aliveItems(d.items)[0].every).toEqual([{ days: [2], weeks: 1, at: '09:00' }]);
    expect(aliveItems(d.items)[1].every).toBeUndefined();
  });
});

describe('same-named categories', () => {
  const cat = (id: string, name: string, extra: Partial<Category> = {}): Category => ({ id, name, color: '#9BB9CE', order: 0, mod: 1, ...extra });
  it('become one: the lowest id is kept and items move to it', () => {
    const d = {
      cats: [cat('m2', 'School'), cat('a1', 'school ', { usual: undefined }), cat('z9', 'School', { usual: { start: '08:00', end: '15:00' } }), cat('k', 'Work')],
      items: [mk({ kind: 'event', day: '2026-12-01', cat: 'm2' }), mk({ kind: 'due', day: '2026-12-02', cat: 'z9' }), mk({ kind: 'due', day: '2026-12-02', cat: 'k' })],
      settings: S
    };
    expect(joinSameCats(d, 5)).toBe(true);
    expect(d.cats.map((c) => c.id)).toEqual(['a1', 'k']);
    expect(d.items.map((x) => x.cat)).toEqual(['a1', 'a1', 'k']);
    expect(d.items[2].mod).toBe(0);
    expect(d.cats[0].usual).toEqual({ start: '08:00', end: '15:00' });
    expect(joinSameCats(d)).toBe(false);
  });
  it('leaves archived ones apart', () => {
    const d = { cats: [cat('a', 'School', { archived: true }), cat('b', 'School')], items: [], settings: S };
    expect(joinSameCats(d)).toBe(false);
  });
  it('two devices that each made the starters end up with one of each after a first sync', () => {
    const phone = { cats: [cat('p1', 'Work'), cat('p2', 'School')], items: [mk({ kind: 'event', day: '2026-12-01', cat: 'p2' })], settings: S };
    const pc = { cats: [cat('c1', 'Work'), cat('c2', 'School')], items: [mk({ kind: 'event', day: '2026-12-03', cat: 'c2' })], settings: S };
    const out = merge3(null, phone, pc, SYNC_SPEC);
    joinSameCats(out);
    expect(out.cats.map((c) => c.name).sort()).toEqual(['School', 'Work']);
    expect(new Set(out.items.map((x) => x.cat))).toEqual(new Set([out.cats.find((c) => c.name === 'School')!.id]));
  });
});
