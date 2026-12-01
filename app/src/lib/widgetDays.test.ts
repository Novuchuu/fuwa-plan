import { describe, it, expect } from 'vitest';
import { widgetSummary, WIDGET_BYTES, WIDGET_DAYS } from './widgetDays';
import { DEFAULT_SETTINGS, type Item } from './plan';
import { at, fireAt } from './days';

const S = DEFAULT_SETTINGS;
const tones = () => ({ color: '#9bb9ce', ink: '#3b3744' });
let n = 0;
const mk = (x: Partial<Item> & Pick<Item, 'kind' | 'day'>): Item => ({ id: 'w' + n++, title: 'T', cat: 'c', note: '', rem: [], mod: 0, ...x }) as Item;

describe('the widget summary', () => {
  const items = [
    mk({ kind: 'event', day: '2026-11-30', start: '09:00', end: '12:00', title: 'Work' }),
    mk({ kind: 'event', day: '2026-12-01', start: '14:00', end: '15:00', title: 'Dentist' }),
    mk({ kind: 'due', day: '2026-12-01', at: '18:00', title: 'Rent' })
  ];
  const now = at('2026-11-30', '22:00');
  const s = widgetSummary(items, S, '2026-11-30', now, tones);

  it('keeps today at the top, as before', () => {
    expect(s.day).toBe('2026-11-30');
    expect(s.next.map((x) => x.title)).toEqual(['Work']);
  });
  it('holds the days after it, so the widget can move on at midnight by itself', () => {
    expect(s.days.map((d) => d.day)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(s.days.length).toBe(WIDGET_DAYS - 1);
    const tue = s.days[0];
    expect(tue.head).toMatch(/^TODAY · /);
    expect(tue.next.map((x) => x.title)).toEqual(['Dentist', 'Rent due']);
  });
  it("counts a later day's due things from that morning", () => {
    expect(s.days[0].due[0]).toMatchObject({ title: 'Rent', over: false, ts: at('2026-12-01', '18:00') });
    expect(s.days[1].due[0]).toMatchObject({ title: 'Rent', over: true, left: 'overdue' });
    expect(s.days[1].overdue).toBe(1);
  });
  it('drops far days rather than grow past the size limit', () => {
    const days = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];
    const lots = days.flatMap((day) => Array.from({ length: 90 }, (_, i) => {
      const hm = (m: number) => `${String(6 + Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
      return mk({ kind: 'event', day, start: hm(i * 12), end: hm(i * 12 + 6), cat: 'c' + i });
    }));
    const big = widgetSummary(lots, S, '2026-11-30', now, tones);
    expect(JSON.stringify(big).length).toBeLessThanOrEqual(WIDGET_BYTES);
    expect(big.day).toBe('2026-11-30');
    expect(big.days.length).toBeLessThan(WIDGET_DAYS - 1);
  });
  it('already holds tomorrow at 23:50, and does not move a month reminder', () => {
    const late = at('2027-02-27', '23:50');
    const rent = mk({ kind: 'due', day: '2027-03-31', at: '23:59', title: 'Rent', rem: [{ n: 1, unit: 'months', at: '09:00' }] });
    const night = widgetSummary([rent], S, '2027-02-27', late, tones);
    expect(night.day).toBe('2027-02-27');
    expect(night.days[0].day).toBe('2027-02-28');
    /* The widget file is only a picture. "1 month before" Mar 31 still falls on Feb 28, not Mar 3. */
    expect(fireAt(rent, { n: 1, unit: 'months', at: '09:00' })).toBe(new Date(2027, 1, 28, 9, 0).getTime());
  });
});
