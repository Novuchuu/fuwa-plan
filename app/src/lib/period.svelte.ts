/*
 * The stretch of time the Categories screen counts: two weeks from the week's start, or the next 4 weeks from
 * today. Four weeks rather than 30 days so every weekday comes up exactly four times, and a weekly shift
 * doesn't look bigger or smaller depending on where the 30 days fall.
 */
import { addDays, weekStartOf, type Day } from '@fuwa/core/dates';
import { rangeLabel } from './days';
import { P, ui } from './store.svelte';

export const period = $state({ mode: '2w' as '2w' | '4w', shift: 0 });

export function periodRange(): { from: Day; to: Day; label: string } {
  if (period.mode === '4w') {
    const from = addDays(ui.today, period.shift * 28);
    const to = addDays(from, 27);
    return { from, to, label: rangeLabel(from, to) };
  }
  const from = addDays(weekStartOf(ui.today, P.settings.weekStart), period.shift * 14);
  const to = addDays(from, 13);
  return { from, to, label: rangeLabel(from, to) };
}
