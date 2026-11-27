import { describe, it, expect } from 'vitest';
import { dayView, indexDays, dueBox, running, catStats, fireAt, outOfQuiet, freeLabel, at } from './days';
import { cleanData, DEFAULT_SETTINGS, type Item } from './plan';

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
  it('waits out quiet hours', () => {
    expect(outOfQuiet(new Date(2026, 10, 27, 23, 30).getTime(), S)).toBe(new Date(2026, 10, 28, 8, 0).getTime());
    expect(outOfQuiet(new Date(2026, 10, 27, 12, 0).getTime(), S)).toBe(new Date(2026, 10, 27, 12, 0).getTime());
  });
});

describe('outside data', () => {
  it('drops broken things and keeps ids unique', () => {
    const d = cleanData({ cats: [{ id: 'a', name: 'A', color: '#123456' }, { id: 'a', name: 'B' }, { name: 'no id' }], items: [{ id: 'x', kind: 'due', day: '2026-11-27', title: '<b>' }, { id: 'y', day: 'nope' }, { id: 'z', kind: 'span', day: '2026-11-27', endDay: '2026-11-01' }], settings: { barFrom: 99 } });
    expect(d.cats.map((c) => c.id)).toEqual(['a']);
    expect(d.items.map((i) => i.id)).toEqual(['x', 'z']);
    expect(d.items[0].at).toBe('23:59');
    expect(d.items[1].endDay).toBe('2026-11-27');
    expect(d.settings.barFrom).toBe(12);
  });
});
