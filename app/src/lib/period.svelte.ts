/* The stretch of time the Categories screen counts: two weeks from the week's start, or a month. */
import { addDays, addMonths, weekStartOf, type Day } from '@fuwa/core/dates';
import { rangeLabel } from './days';
import { P, ui } from './store.svelte';

export const period = $state({ mode: '2w' as '2w' | 'month', shift: 0 });

export function periodRange(): { from: Day; to: Day; label: string } {
  if (period.mode === 'month') {
    const from = addMonths(ui.today.slice(0, 8) + '01', period.shift);
    const to = addDays(addMonths(from, 1), -1);
    const d = new Date(from + 'T00:00');
    return { from, to, label: d.toLocaleDateString([], { month: 'long', year: 'numeric' }) };
  }
  const from = addDays(weekStartOf(ui.today, P.settings.weekStart), period.shift * 14);
  const to = addDays(from, 13);
  return { from, to, label: rangeLabel(from, to) };
}
