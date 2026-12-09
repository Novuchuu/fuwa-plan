import { describe, expect, it } from 'vitest';
import { calendarIcs, parseIcs, type IcsRange } from './ics';
import { aliveItems, type Item } from './plan';
import { P, importIncoming } from './store.svelte';

const all: IcsRange = { from: '2026-01-01', to: '2026-12-31', events: true, dues: true, spans: true };
const item = (x: Partial<Item> & Pick<Item, 'id' | 'kind' | 'day'>): Item => ({ title: 'T', cat: 'school', note: '', rem: [], mod: 1, ...x });
const cats = [{ id: 'school', name: 'School', color: '#8FAE99', order: 0, mod: 1 }];

describe('importing again', () => {
  it('updates the shift that is already here', () => {
    P.items = [item({ id: 'shift1', kind: 'event', day: '2026-12-06', start: '09:00', end: '10:00', title: 'Old', rem: [{ n: 1, unit: 'hours' }] })];
    const [ev] = parseIcs(calendarIcs({ cats, items: [item({ id: 'shift1', kind: 'event', day: '2026-12-06', start: '13:00', end: '22:00', title: 'Cafe shift', location: 'Side entrance' })] }, all)).events;
    const once = importIncoming([ev], 'school');
    expect(once).toEqual({ added: 0, updated: 1 });
    expect(P.items).toHaveLength(1);
    expect(aliveItems(P.items)[0]).toMatchObject({ id: 'shift1', title: 'Cafe shift', start: '13:00', end: '22:00', location: 'Side entrance', rem: [{ n: 1, unit: 'hours' }] });
    const twice = importIncoming([{ ...ev, title: 'Cafe shift late' }], 'school');
    expect(twice).toEqual({ added: 0, updated: 1 });
    expect(P.items).toHaveLength(1);
    expect(aliveItems(P.items)[0].title).toBe('Cafe shift late');
  });

  it('updates each day of a weekly run instead of adding copies', () => {
    const made = ['2026-12-01', '2026-12-08', '2026-12-15'].map((day, i) => item({ id: 'e' + i, kind: 'event', day: day as Item['day'], start: '13:00', end: '22:00', title: 'Old', group: 'g1' }));
    P.items = made.map((it) => ({ ...it }));
    const events = parseIcs(calendarIcs({ cats, items: made.map((it) => ({ ...it, title: 'Cafe shift' })) }, all)).events;
    importIncoming(events, 'school');
    expect(P.items.map((it) => it.id).sort()).toEqual(['e0', 'e1', 'e2']);
    expect(aliveItems(P.items).every((it) => it.title === 'Cafe shift' && it.group === 'g1')).toBe(true);
    importIncoming(events, 'school');
    expect(P.items).toHaveLength(3);
  });
});
