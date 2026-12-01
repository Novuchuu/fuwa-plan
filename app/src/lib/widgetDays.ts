/*
 * What the phone's home-screen widgets show (Widgets.kt draws it). Kept apart from the store so it can be tested.
 *
 * The widgets can't work out a day themselves (that needs the whole plan, which only the app reads), so the app
 * writes the next few days ahead of time. At midnight the widget just moves on to the next day in the file, even
 * when the app hasn't been opened since.
 */
import { addDays, clock, daysBetween, dateOf, weekdayShort, type Day } from '@fuwa/core/dates';
import { indexDays, dayView, freeLabel, dueBox, leftLabel, startOf } from './days';
import { dayHead, dateShort } from './fmt';
import type { Item, Settings } from './plan';

type Tones = (cat: string) => { color: string; ink: string };

/** How many days ahead the file holds: a long weekend away and the widget still shows the right day. */
export const WIDGET_DAYS = 7;
/** The file stays under this (Widgets.kt and save_widget refuse anything over 32 KB). */
export const WIDGET_BYTES = 30 * 1024;

const short = (s: string) => (s.length > 60 ? s.slice(0, 59) + '…' : s);

/** One day's picture, as it should look from `now` on (the start of that day, for days still to come). */
export function widgetDay(items: Item[], s: Settings, day: Day, now: number, tones: Tones) {
  const v = dayView(day, indexDays(items), s);
  const free = freeLabel(v.free);
  const next: { time: string; title: string; c: string }[] = [];
  for (const r of v.rows) {
    if (r.t === 'event') next.push({ time: clock(r.item.start ?? '09:00', true), title: r.item.title, c: tones(r.item.cat).color });
    else if (r.t === 'moment') next.push({ time: clock(r.time ?? '09:00', true), title: r.item.title, c: tones(r.item.cat).ink });
    else if (r.t === 'due') next.push({ time: clock(r.time ?? '23:59', true), title: r.item.title + ' due', c: tones(r.item.cat).color });
    else if (r.t === 'start' || r.t === 'end') next.push({ time: r.t === 'start' ? 'STARTS' : 'ENDS', title: r.item.title, c: tones(r.item.cat).ink });
    else if (r.t === 'allday') next.push({ time: 'ALL DAY', title: r.item.title, c: tones(r.item.cat).ink });
  }
  const box = dueBox(items, day, now, s);
  const due = [...box.overdue, ...box.groups.flatMap((g) => g.items)].slice(0, 12).map((it) => ({
    title: short(it.title),
    when: daysBetween(day, it.day) < 7 && startOf(it) >= now ? `${weekdayShort(it.day)} ${clock(it.at ?? '23:59', true)}` : dateShort(it.day, ''),
    left: startOf(it) < now ? 'overdue' : leftLabel(it, day, now),
    c: tones(it.cat).color,
    over: startOf(it) < now,
    /* When it falls due, so the widget can turn it red later in the day without the app. */
    ts: startOf(it)
  }));
  return {
    day,
    head: dayHead(day, day),
    free: free.text,
    packed: free.packed,
    segs: v.segs.map((g) => ({ f: g.from, t: g.to, c: tones(g.item.cat).color })),
    marks: v.marks.map((m) => ({ k: m.kind, p: m.pos, c: m.kind === 'due' ? tones(m.item.cat).color : tones(m.item.cat).ink })),
    next: next.slice(0, 4).map((x) => ({ ...x, title: short(x.title) })),
    due,
    overdue: box.overdue.length
  };
}

/**
 * Today at the top (as before, so an older widget still reads it), and the days after it in `days`, as many as
 * fit in the file.
 */
export function widgetSummary(items: Item[], s: Settings, today: Day, now: number, tones: Tones) {
  const first = widgetDay(items, s, today, now, tones);
  const days = [];
  for (let i = 1; i < WIDGET_DAYS; i++) {
    const d = addDays(today, i);
    days.push(widgetDay(items, s, d, Math.max(now, dateOf(d).getTime()), tones));
  }
  const out = { v: 2, ...first, from: s.barFrom, to: s.barTo, days };
  while (out.days.length > 0 && JSON.stringify(out).length > WIDGET_BYTES) out.days.pop();
  return out;
}
