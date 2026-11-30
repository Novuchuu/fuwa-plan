/*
 * Sample plan for trying the app in a browser (`npm run dev`, then open /?sample). Never used in the app itself.
 * Dates are around today, like the design mockups.
 */
import { addDays, type Day } from '@fuwa/core/dates';
import { newId, starterCats, type Item, type PlanData, DEFAULT_SETTINGS } from './plan';

export function samplePlan(today: Day): PlanData {
  const cats = starterCats();
  const id = (n: string) => cats.find((c) => c.name === n)!.id;
  const t = Date.now();
  const d = (n: number) => addDays(today, n);
  const items: Item[] = [];
  const add = (x: Partial<Item> & Pick<Item, 'kind' | 'title' | 'cat' | 'day'>) => items.push({ id: newId(), note: '', rem: [], mod: t, ...x } as Item);
  const shifts = newId();
  for (const n of [0, 1, 4, 5, 6, 8]) add({ kind: 'event', title: 'Walmart', cat: id('Walmart'), day: d(n), start: '13:00', end: '22:00', group: shifts, rem: [{ n: 1, unit: 'hours' }], note: 'Bring badge, park in the back lot' });
  add({ kind: 'event', title: 'Walmart', cat: id('Walmart'), day: d(2), start: '12:00', end: '21:00' });
  add({ kind: 'event', title: 'Game release', cat: id('Games'), day: d(3), start: '10:00', star: true });
  add({ kind: 'event', title: 'Album out', cat: id('Fun'), day: d(3), start: '06:00' });
  add({ kind: 'event', title: 'Rhino gig', cat: id('Rhino gig'), day: d(2), start: '06:00', end: '11:00' });
  add({ kind: 'due', title: 'Reading response', cat: id('School'), day: d(-6), at: '23:59' });
  add({ kind: 'due', title: 'Reading quiz', cat: id('School'), day: d(1), at: '09:00' });
  add({ kind: 'due', title: 'Lab 4', cat: id('School'), day: d(1), at: '23:59', note: 'Use the week 3 template, submit as PDF', rem: [{ n: 1, unit: 'days', at: '09:00' }] });
  add({ kind: 'due', title: 'Reading log', cat: id('School'), day: d(1), at: '23:59' });
  add({ kind: 'due', title: 'Essay draft', cat: id('School'), day: d(4), at: '23:59' });
  add({ kind: 'due', title: 'Timesheet', cat: id('Walmart'), day: d(6), at: '23:59' });
  add({ kind: 'due', title: 'Lab 5', cat: id('School'), day: d(8), at: '23:59' });
  add({ kind: 'due', title: 'Timesheet', cat: id('Walmart'), day: d(-1), at: '23:59', done: t - 86_400_000 });
  add({ kind: 'span', title: 'Spring registration', cat: id('School'), day: d(1), start: '08:00', endDay: d(20) });
  add({ kind: 'span', title: 'Game event A', cat: id('Games'), day: d(-10), endDay: d(1), end: '11:00' });
  add({ kind: 'span', title: 'Art course', cat: id('School'), day: d(-60), endDay: d(1) });
  add({ kind: 'span', title: 'Charity drive', cat: id('Charity'), day: d(2), start: '09:00', endDay: d(9) });
  add({ kind: 'span', title: 'Food drive', cat: id('Charity'), day: d(-5), endDay: d(2), end: '15:00' });
  add({ kind: 'span', title: 'Raffle', cat: id('Charity'), day: d(-3), endDay: d(2), end: '15:00' });
  add({ kind: 'span', title: 'Game event B', cat: id('Games'), day: d(-4), endDay: d(2), end: '15:00' });
  add({ kind: 'span', title: 'Holiday event', cat: id('Games'), day: d(2), start: '15:00', endDay: d(30) });
  add({ kind: 'span', title: 'Winter event', cat: id('Games'), day: d(3) });
  for (const c of ['Course 1', 'Course 2', 'Course 3', 'Course 4', 'Course 5']) add({ kind: 'span', title: c, cat: id('School'), day: d(-70), endDay: d(17) });
  return { cats, items, settings: { ...DEFAULT_SETTINGS } };
}
