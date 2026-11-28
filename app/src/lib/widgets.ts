/*
 * What the phone's home-screen widgets show (Widgets.kt draws them). The page writes this small summary after
 * every change; the widgets only read it. Colours are the categories' own.
 */
import { pushWidget } from '@fuwa/core/native';
import { clock, daysBetween, weekdayShort, type Day } from '@fuwa/core/dates';
import { indexDays, dayView, freeLabel, dueBox, leftLabel, startOf } from './days';
import { P, ui, tonesOf } from './store.svelte';
import { dayHead, dateShort } from './fmt';

export function widgetSummary() {
  const today: Day = ui.today;
  const now = Date.now();
  const v = dayView(today, indexDays(P.items), P.settings);
  const free = freeLabel(v.free);
  const next: { time: string; title: string; c: string }[] = [];
  for (const r of v.rows) {
    if (r.t === 'event') next.push({ time: clock(r.item.start ?? '09:00', true), title: r.item.title, c: tonesOf(r.item.cat).color });
    else if (r.t === 'moment') next.push({ time: clock(r.time ?? '09:00', true), title: r.item.title, c: tonesOf(r.item.cat).ink });
    else if (r.t === 'due') next.push({ time: clock(r.time ?? '23:59', true), title: r.item.title + ' due', c: tonesOf(r.item.cat).color });
    else if (r.t === 'start' || r.t === 'end') next.push({ time: r.t === 'start' ? 'STARTS' : 'ENDS', title: r.item.title, c: tonesOf(r.item.cat).ink });
    else if (r.t === 'allday') next.push({ time: 'ALL DAY', title: r.item.title, c: tonesOf(r.item.cat).ink });
  }
  const box = dueBox(P.items, today, now, P.settings);
  const due = [...box.overdue, ...box.groups.flatMap((g) => g.items)].slice(0, 12).map((it) => ({
    title: it.title,
    when: daysBetween(today, it.day) < 7 && startOf(it) >= now ? `${weekdayShort(it.day)} ${clock(it.at ?? '23:59', true)}` : dateShort(it.day, ''),
    left: startOf(it) < now ? 'overdue' : leftLabel(it, today, now),
    c: tonesOf(it.cat).color,
    over: startOf(it) < now
  }));
  return {
    v: 1,
    day: today,
    head: dayHead(today, today),
    free: free.text,
    packed: free.packed,
    from: P.settings.barFrom,
    to: P.settings.barTo,
    segs: v.segs.map((g) => ({ f: g.from, t: g.to, c: tonesOf(g.item.cat).color })),
    marks: v.marks.map((m) => ({ k: m.kind, p: m.pos, c: m.kind === 'due' ? tonesOf(m.item.cat).color : tonesOf(m.item.cat).ink })),
    next: next.slice(0, 4),
    due,
    overdue: box.overdue.length
  };
}

export const pushWidgets = () => pushWidget(widgetSummary);
