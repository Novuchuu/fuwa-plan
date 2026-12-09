import { describe, expect, it } from 'vitest';
import { calendarIcs, incomingFromIntent, parseIcs, planId, type IcsRange } from './ics';
import type { Item } from './plan';

const stamp = new Date(Date.UTC(2026, 11, 6, 12, 0, 0));
const all: IcsRange = { from: '2026-01-01', to: '2026-12-31', events: true, dues: true, spans: true };
const item = (x: Partial<Item> & Pick<Item, 'id' | 'kind' | 'day'>): Item => ({ title: 'T', cat: 'school', note: '', rem: [], mod: 1_700_000_000_000, ...x });
const cats = [{ id: 'school', name: 'School', color: '#8FAE99', order: 0, mod: 1 }];
const vevents = (text: string) => text.split('BEGIN:VEVENT').slice(1).map((s) => s.split('END:VEVENT')[0]);

describe('calendar file', () => {
  it('writes a shift, a place, and the same id again', () => {
    const text = calendarIcs({ cats, items: [item({ id: 'shift1', kind: 'event', day: '2026-12-06', start: '13:00', end: '22:00', title: 'Cafe shift', location: 'Side entrance' })] }, all, stamp);
    expect(text).toContain('PRODID:-//Novuchuu//Fuwa Plan//EN');
    expect(text).toContain('UID:shift1@fuwa-plan');
    expect(text).toContain('DTSTART:20261206T130000');
    expect(text).toContain('DTEND:20261206T220000');
    expect(text).toContain('SUMMARY:Cafe shift');
    expect(text).toContain('LOCATION:Side entrance');
    expect(text).toContain('CATEGORIES:School');
    expect(text.endsWith('\r\n')).toBe(true);
    expect(calendarIcs({ cats, items: [item({ id: 'shift1', kind: 'event', day: '2026-12-06', start: '13:00', end: '22:00', title: 'Cafe shift', location: 'Side entrance' })] }, all, stamp)).toBe(text);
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
    const items = ['2026-12-01', '2026-12-08', '2026-12-15'].map((day, i) => item({ id: 'e' + i, kind: 'event', day: day as Item['day'], start: '13:00', end: '22:00', title: 'Cafe shift', group: 'g1' }));
    const text = calendarIcs({ cats, items }, all, stamp);
    expect(vevents(text)).toHaveLength(1);
    expect(text).toContain('UID:g1@fuwa-plan');
    expect(text).toContain('RRULE:FREQ=WEEKLY;INTERVAL=1;COUNT=3');
    expect(text).toContain('DTSTART:20261201T130000');
  });

  it('leaves a broken run, or one cut by the dates, as separate events', () => {
    const items = ['2026-12-01', '2026-12-08', '2026-12-15'].map((day, i) => item({ id: 'e' + i, kind: 'event', day: day as Item['day'], start: '13:00', end: '22:00', title: i === 1 ? 'Other' : 'Cafe shift', group: 'g1' }));
    const broken = calendarIcs({ cats, items }, all, stamp);
    expect(vevents(broken)).toHaveLength(3);
    expect(broken).not.toContain('RRULE');
    expect(broken).toContain('UID:e0@fuwa-plan');
    const weekly = ['2026-12-01', '2026-12-08', '2026-12-15'].map((day, i) => item({ id: 'w' + i, kind: 'event', day: day as Item['day'], start: '13:00', end: '22:00', title: 'Cafe shift', group: 'g2' }));
    const cut = calendarIcs({ cats, items: weekly }, { ...all, to: '2026-12-08' }, stamp);
    expect(vevents(cut)).toHaveLength(2);
    expect(cut).not.toContain('RRULE');
    expect(cut).toContain('UID:w0@fuwa-plan');
    expect(cut).toContain('UID:w1@fuwa-plan');
  });
});

describe('reading a calendar', () => {
  it('puts a shift back on the same id, and a second read does not invent another', () => {
    const text = calendarIcs({ cats, items: [item({ id: 'shift1', kind: 'event', day: '2026-12-06', start: '13:00', end: '22:00', title: 'Cafe shift', location: 'Side entrance', note: 'Bring shoes' })] }, all, stamp);
    const batch = parseIcs(text);
    expect(batch.problem).toBe('');
    expect(batch.events).toHaveLength(1);
    const ev = batch.events[0];
    expect(ev.id).toBe('shift1');
    expect(ev.kind).toBe('event');
    expect(ev.day).toBe('2026-12-06');
    expect(ev.start).toBe('13:00');
    expect(ev.end).toBe('22:00');
    expect(ev.title).toBe('Cafe shift');
    expect(ev.location).toBe('Side entrance');
    expect(ev.note).toBe('Bring shoes');
    expect(ev.categoryName).toBe('School');
    expect(parseIcs(text).events[0].id).toBe('shift1');
    expect(planId(ev, [{ id: 'shift1', day: '2026-12-06' }])).toBe('shift1');
  });

  it('keeps a due date, a moment, and an all-day run as themselves', () => {
    const text = calendarIcs({
      cats,
      items: [
        item({ id: 'lab', kind: 'due', day: '2026-12-06', at: '23:59', title: 'Lab 4', note: 'Use PDF.' }),
        item({ id: 'quiz', kind: 'due', day: '2026-12-07', at: '09:00', title: 'Quiz', done: 5 }),
        item({ id: 'rel', kind: 'event', day: '2026-12-06', start: '10:00', title: 'Game release' }),
        item({ id: 'reg', kind: 'span', day: '2026-12-01', endDay: '2026-12-20', title: 'Registration' })
      ]
    }, all, stamp);
    const byId = Object.fromEntries(parseIcs(text).events.map((ev) => [ev.id, ev]));
    expect(byId.lab).toMatchObject({ kind: 'due', at: '23:59', note: 'Use PDF.' });
    expect(byId.lab.done).toBeUndefined();
    expect(byId.quiz).toMatchObject({ kind: 'due', at: '09:00', done: true });
    expect(byId.rel).toMatchObject({ kind: 'event', start: '10:00' });
    expect(byId.rel.end).toBeUndefined();
    expect(byId.reg).toMatchObject({ kind: 'span', day: '2026-12-01', endDay: '2026-12-20' });
    expect(byId.reg.start).toBeUndefined();
  });

  it('turns an even weekly run into the same days, and matches copies already in the plan', () => {
    const items = ['2026-12-01', '2026-12-08', '2026-12-15'].map((day, i) => item({ id: 'e' + i, kind: 'event', day: day as Item['day'], start: '13:00', end: '22:00', title: 'Cafe shift', group: 'g1' }));
    const batch = parseIcs(calendarIcs({ cats, items }, all, stamp));
    expect(batch.events.map((ev) => ev.day)).toEqual(['2026-12-01', '2026-12-08', '2026-12-15']);
    expect(batch.events.every((ev) => ev.group === 'g1' && ev.start === '13:00' && ev.end === '22:00')).toBe(true);
    const have = items.map((it) => ({ id: it.id, group: it.group, day: it.day }));
    expect(batch.events.map((ev) => planId(ev, have))).toEqual(['e0', 'e1', 'e2']);
  });

  it('keeps an outside calendar id stable, and unfolds a folded line', () => {
    const text = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:abc-123@google.com', 'DTSTART:20261206T130000', 'DTEND:20261206T140000', 'SUMMARY:A very long lab that has to fold somewhere in the middle of the sentence today', 'LOCATION:Room 2', 'DESCRIPTION:Bring the week 3 template\\, then submit.', 'STATUS:CONFIRMED', 'END:VEVENT', 'BEGIN:VEVENT', 'UID:skip-me', 'STATUS:CANCELLED', 'DTSTART:20261206T090000', 'DTEND:20261206T100000', 'SUMMARY:No', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const folded = text.replace('SUMMARY:A very long lab that has to fold somewhere in the middle of the sentence today', 'SUMMARY:A very long lab that has to fold\r\n  somewhere in the middle of the sentence today');
    const a = parseIcs(folded);
    const b = parseIcs(folded);
    expect(a.events).toHaveLength(1);
    expect(a.events[0].title).toBe('A very long lab that has to fold somewhere in the middle of the sentence today');
    expect(a.events[0].note).toBe('Bring the week 3 template, then submit.');
    expect(a.events[0].location).toBe('Room 2');
    expect(a.events[0].id).toBe(b.events[0].id);
    expect(a.events[0].kind).toBe('event');
    expect(parseIcs('hello').problem).toMatch(/isn't a calendar/);
  });

  it('reads an all-day add and a timed add the way the intent describes them', () => {
    const day = incomingFromIntent({ title: 'Holiday', description: '', location: '', day: '2026-12-25', endDay: '2026-12-26', start: '', end: '', allDay: true, rrule: '', hasEnd: true });
    expect(day.events[0]).toMatchObject({ kind: 'span', day: '2026-12-25', endDay: '2026-12-26' });
    const timed = incomingFromIntent({ title: 'Shift', description: 'Bring shoes', location: 'Side entrance', day: '2026-12-06', endDay: '2026-12-06', start: '13:00', end: '22:00', allDay: false, rrule: '', hasEnd: true });
    expect(timed.events[0]).toMatchObject({ kind: 'event', start: '13:00', end: '22:00', location: 'Side entrance', note: 'Bring shoes' });
    const again = incomingFromIntent({ title: 'Shift', description: 'Bring shoes', location: 'Side entrance', day: '2026-12-06', endDay: '2026-12-06', start: '13:00', end: '22:00', allDay: false, rrule: '', hasEnd: true });
    expect(again.events[0].id).toBe(timed.events[0].id);
  });

  it('expands a weekly rule and stops a repeat that has no end', () => {
    const text = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:class@school', 'DTSTART:20261207T090000', 'DTEND:20261207T100000', 'SUMMARY:Lecture', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4', 'END:VEVENT', 'END:VCALENDAR'].join('\n');
    const batch = parseIcs(text);
    expect(batch.events.map((ev) => ev.day)).toEqual(['2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16']);
    expect(batch.trimmed).toBe(false);
    expect(new Set(batch.events.map((ev) => ev.group)).size).toBe(1);
    const open = parseIcs(['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:forever', 'DTSTART;VALUE=DATE:20261206', 'SUMMARY:Daily', 'RRULE:FREQ=DAILY', 'END:VEVENT', 'END:VCALENDAR'].join('\n'));
    expect(open.trimmed).toBe(true);
    expect(open.events.length).toBeGreaterThan(50);
    expect(open.events.length).toBeLessThanOrEqual(400);
  });
});
