import type { TodayFile } from '@fuwa/core/hub';
import { type Day } from '@fuwa/core/dates';
import { hubReadToday } from '@fuwa/core/native';
import { dueBox, dayView, indexDays, startOf } from './days';
import type { PlanItem, Settings } from './plan';

export type PlanTodayRow = {
  id: string;
  title: string;
  start?: string;
  end?: string;
  day?: string;
  kind?: string;
};

export type PlanTodayNext = { id: string; title: string; inMin?: number };

export type PlanTodayFile = TodayFile & {
  day: string;
  items: PlanTodayRow[];
  next?: PlanTodayNext;
  dueWeek?: { id: string; title: string; day: string }[];
};

function todayItems(day: Day, rows: readonly PlanItem[], s: Settings): PlanTodayRow[] {
  const v = dayView(day, indexDays(rows), s);
  const out: PlanTodayRow[] = [];
  for (const r of v.rows) {
    if (r.t === 'event' || r.t === 'moment' || r.t === 'allday') {
      const it = r.item;
      out.push({
        id: it.id,
        title: it.title,
        start: it.start,
        end: it.end,
        day: it.day,
        kind: it.kind,
      });
    }
  }
  return out;
}

function pickNext(day: Day, rows: readonly PlanItem[], now: number, s: Settings): PlanTodayNext | undefined {
  const v = dayView(day, indexDays(rows), s);
  let bestAt = Infinity;
  let best: PlanTodayNext | undefined;
  for (const r of v.rows) {
    const it = r.item;
    let at = startOf(it);
    if (r.t === 'moment' && r.time) at = startOf({ ...it, start: r.time });
    if (at < now) continue;
    if (at < bestAt) {
      bestAt = at;
      best = { id: it.id, title: it.title, inMin: Math.max(0, Math.round((at - now) / 60_000)) };
    }
  }
  return best;
}

export function buildPlanToday(
  day: Day,
  now: number,
  s: Settings,
  rows: readonly PlanItem[],
  prev: TodayFile | null,
): PlanTodayFile {
  const box = dueBox(rows, day, now, s);
  const week = box.groups.find((g) => g.label === 'THIS WEEK');
  return {
    app: 'plan',
    day,
    items: todayItems(day, rows, s),
    next: pickNext(day, rows, now, s),
    dueWeek: week?.items.map((it) => ({ id: it.id, title: it.title, day: it.day })) ?? [],
    updatedAt: Date.now(),
    applied: prev?.applied ?? [],
  };
}

export async function mergePrevToday(day: Day): Promise<TodayFile | null> {
  const raw = await hubReadToday('plan');
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as TodayFile & { day?: string };
    if (o && o.day === day) return o;
  } catch {
    /* */
  }
  return null;
}