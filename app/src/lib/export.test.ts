import { describe, expect, it } from 'vitest';
import { calendarCsv, calendarJson } from './export';
import type { IcsRange } from './ics';
import type { Item } from './plan';

const all: IcsRange = { from: '2026-01-01', to: '2026-12-31', events: true, dues: true, spans: true };
const item = (x: Partial<Item> & Pick<Item, 'id' | 'kind' | 'day'>): Item => ({ title: 'T', cat: 'school', note: '', rem: [], mod: 1, ...x });
const cats = [{ id: 'school', name: 'School', color: '#8FAE99', order: 0, mod: 1 }];

describe('spreadsheet and json export', () => {
  it('writes the columns a calendar imports, and quotes a comma', () => {
    const text = calendarCsv({
      cats,
      items: [
        item({ id: 'shift1', kind: 'event', day: '2026-12-06', start: '13:00', end: '22:00', title: 'Cafe shift, evening', location: 'Side entrance' }),
        item({ id: 'lab', kind: 'due', day: '2026-12-07', at: '23:59', title: 'Lab 4' }),
        item({ id: 'rel', kind: 'event', day: '2026-12-08', start: '10:00', title: 'Game release' })
      ]
    }, all);
    expect(text.startsWith('Subject,Start Date,Start Time,End Date,End Time,All Day Event,Description,Location,Categories\r\n')).toBe(true);
    expect(text).toContain('"Cafe shift, evening",12/06/2026,1:00 PM,12/06/2026,10:00 PM,False,,Side entrance,School');
    expect(text).toContain('Lab 4,12/07/2026,,12/07/2026,,True,Due.,,School');
    expect(text).toContain('Game release,12/08/2026,10:00 AM,12/08/2026,10:01 AM,False,One moment.,,School');
    const formula = calendarCsv({ cats, items: [item({ id: 'x', kind: 'due', day: '2026-12-06', title: '=cmd' })] }, all);
    expect(formula).toContain("'=cmd");
    expect(formula).not.toContain('\r\n=cmd');
  });

  it('sends a shift past midnight onto the next date', () => {
    const text = calendarCsv({ cats, items: [item({ id: 'night', kind: 'event', day: '2026-12-06', start: '22:00', end: '06:00', title: 'Night' })] }, all);
    expect(text).toContain('Night,12/06/2026,10:00 PM,12/07/2026,6:00 AM,False');
  });

  it('covers an all-day run and only the days that were asked for', () => {
    const text = calendarCsv({
      cats,
      items: [
        item({ id: 'reg', kind: 'span', day: '2026-12-01', endDay: '2026-12-20', title: 'Registration' }),
        item({ id: 'out', kind: 'event', day: '2026-11-01', start: '09:00', end: '10:00', title: 'Out' })
      ]
    }, { from: '2026-12-01', to: '2026-12-31', events: true, dues: true, spans: true });
    expect(text).toContain('Registration,12/01/2026,,12/20/2026,,True');
    expect(text).not.toContain('Out');
  });

  it('writes the items as json and leaves the device out', () => {
    const now = new Date(Date.UTC(2026, 11, 6, 12, 0, 0));
    const text = calendarJson({ cats, items: [item({ id: 'shift1', kind: 'event', day: '2026-12-06', start: '13:00', end: '22:00', title: 'Cafe shift', location: 'Side entrance' })] }, all, '0.3.0', now);
    const data = JSON.parse(text) as { app: string; version: string; from: string; items: Item[]; categories: { name: string }[]; device?: unknown };
    expect(data.app).toBe('Fuwa Plan');
    expect(data.version).toBe('0.3.0');
    expect(data.from).toBe('2026-01-01');
    expect(data.categories[0].name).toBe('School');
    expect(data.items[0]).toMatchObject({ id: 'shift1', title: 'Cafe shift', location: 'Side entrance' });
    expect(data.device).toBeUndefined();
    expect(text.endsWith('\n')).toBe(true);
  });
});
