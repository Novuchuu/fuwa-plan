import { describe, expect, it } from 'vitest';
import { calendarIcs, type IcsRange } from './ics';
import type { Item } from './plan';

const stamp = new Date(Date.UTC(2026, 11, 6, 12, 0, 0));
const all: IcsRange = { from: '2026-01-01', to: '2026-12-31', events: true, dues: true, spans: true };
const item = (x: Partial<Item> & Pick<Item, 'id' | 'kind' | 'day'>): Item => ({ title: 'T', cat: 'school', note: '', rem: [], mod: 1_700_000_000_000, ...x });
const cats = [{ id: 'school', name: 'School', color: '#8FAE99', order: 0, mod: 1 }];
const vevents = (text: string) => text.split('BEGIN:VEVENT').slice(1).map((s) => s.split('END:VEVENT')[0]);

describe('calendar file', () => {
  it('writes a shift, a place, and the same id again', () => {
    const text = calendarIcs({ cats, items: [item({ id: 'shift1', kind: 'event', day: '2026-12-06', start: '13:00', end: '22:00', title: 'Walmart', location: 'Back lot' })] }, all, stamp);
    expect(text).toContain('PRODID:-//Novuchuu//Fuwa Plan//EN');
    expect(text).toContain('UID:shift1@fuwa-plan');
    expect(text).toContain('DTSTART:20261206T130000');
    expect(text).toContain('DTEND:20261206T220000');
    expect(text).toContain('SUMMARY:Walmart');
    expect(text).toContain('LOCATION:Back lot');
    expect(text).toContain('CATEGORIES:School');
    expect(text.endsWith('\r\n')).toBe(true);
    expect(calendarIcs({ cats, items: [item({ id: 'shift1', kind: 'event', day: '2026-12-06', start: '13:00', end: '22:00', title: 'Walmart', location: 'Back lot' })] }, all, stamp)).toBe(text);
  });

  it('sends a shift that passes midnight onto the next day', () => {
    const text = calendarIcs({ cats, items: [item({ id: 'night', kind: 'event', day: '2026-12-06', start: '22:00', end: '06:00' })] }, all, stamp);
    expect(text).toContain('DTSTART:20261206T220000');
    expect(text).toContain('DTEND:20261207T060000');
  });

  it('keeps a moment as a one-minute point', () => {
    const text = calendarIcs({ cats, items: [item({ id: 'rel', kind: 'event', day: '2026-12-06', start: '10:00', title: 'Game release' })] }, all, stamp);
    expect(text).toContain('DTSTART:20261206T100000');
    expect(text).toContain('DTEND:20261206T100100');
    expect(text).toContain('DESCRIPTION:One moment.');
  });

  it('makes a due day an all-day event, and a due time a point', () => {
    const text = calendarIcs({
      cats,
      items: [
        item({ id: 'lab', kind: 'due', day: '2026-12-06', at: '23:59', title: 'Lab 4' }),
        item({ id: 'quiz', kind: 'due', day: '2026-12-07', at: '09:00', title: 'Quiz', done: 5 })
      ]
    }, all, stamp);
    expect(text).toContain('DTSTART;VALUE=DATE:20261206');
    expect(text).toContain('DTEND;VALUE=DATE:20261207');
    expect(text).toContain('DESCRIPTION:Due.');
    expect(text).toContain('DTSTART:20261207T090000');
    expect(text).toContain('DESCRIPTION:Due. Done.');
  });

  it('covers a start-and-end that runs for several days', () => {
    const text = calendarIcs({ cats, items: [item({ id: 'reg', kind: 'span', day: '2026-12-01', endDay: '2026-12-20', title: 'Registration' })] }, all, stamp);
    expect(text).toContain('DTSTART;VALUE=DATE:20261201');
    expect(text).toContain('DTEND;VALUE=DATE:20261221');
  });

  it('escapes commas and new lines, and folds a long line', () => {
    const note = 'Bring the week 3 template, then submit.\nUse PDF.';
    const text = calendarIcs({ cats, items: [item({ id: 'n', kind: 'due', day: '2026-12-06', at: '23:59', title: 'Lab, 4', note })] }, all, stamp);
    expect(text).toContain('SUMMARY:Lab\\, 4');
    expect(text).toContain('DESCRIPTION:Due.\\nBring the week 3 template\\, then submit.\\nUse PDF.');
    const long = 'A'.repeat(120);
    const folded = calendarIcs({ cats, items: [item({ id: 'long', kind: 'due', day: '2026-12-06', title: long })] }, all, stamp);
    const summary = folded.split('\r\n').filter((l) => l.startsWith('SUMMARY') || l.startsWith(' '));
    expect(summary[0].length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, '')).toContain(`SUMMARY:${long}`);
  });

  it('keeps to the days and the kinds that were asked for', () => {
    const items = [
      item({ id: 'in', kind: 'event', day: '2026-12-06', start: '09:00', end: '10:00' }),
      item({ id: 'out', kind: 'event', day: '2026-11-01', start: '09:00', end: '10:00' }),
      item({ id: 'due', kind: 'due', day: '2026-12-06' }),
      item({ id: 'span', kind: 'span', day: '2026-12-01', endDay: '2026-12-10' })
    ];
    const text = calendarIcs({ cats, items }, { from: '2026-12-06', to: '2026-12-06', events: true, dues: false, spans: true }, stamp);
    const ids = vevents(text).map((v) => /UID:([^@]+)@/.exec(v)?.[1]);
    expect(ids.sort()).toEqual(['in', 'span']);
  });

  it('turns an even weekly run into one repeating event', () => {
    const items = ['2026-12-01', '2026-12-08', '2026-12-15'].map((day, i) => item({ id: 'e' + i, kind: 'event', day: day as Item['day'], start: '13:00', end: '22:00', title: 'Walmart', group: 'g1' }));
    const text = calendarIcs({ cats, items }, all, stamp);
    expect(vevents(text)).toHaveLength(1);
    expect(text).toContain('UID:g1@fuwa-plan');
    expect(text).toContain('RRULE:FREQ=WEEKLY;INTERVAL=1;COUNT=3');
    expect(text).toContain('DTSTART:20261201T130000');
  });

  it('leaves a broken run, or one cut by the dates, as separate events', () => {
    const items = ['2026-12-01', '2026-12-08', '2026-12-15'].map((day, i) => item({ id: 'e' + i, kind: 'event', day: day as Item['day'], start: '13:00', end: '22:00', title: i === 1 ? 'Other' : 'Walmart', group: 'g1' }));
    const broken = calendarIcs({ cats, items }, all, stamp);
    expect(vevents(broken)).toHaveLength(3);
    expect(broken).not.toContain('RRULE');
    expect(broken).toContain('UID:e0@fuwa-plan');
    const weekly = ['2026-12-01', '2026-12-08', '2026-12-15'].map((day, i) => item({ id: 'w' + i, kind: 'event', day: day as Item['day'], start: '13:00', end: '22:00', title: 'Walmart', group: 'g2' }));
    const cut = calendarIcs({ cats, items: weekly }, { ...all, to: '2026-12-08' }, stamp);
    expect(vevents(cut)).toHaveLength(2);
    expect(cut).not.toContain('RRULE');
    expect(cut).toContain('UID:w0@fuwa-plan');
    expect(cut).toContain('UID:w1@fuwa-plan');
  });
});
