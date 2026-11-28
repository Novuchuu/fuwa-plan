<script lang="ts">
  import { clock } from '@fuwa/core/dates';
  import type { DayView } from '../days';
  import { freeLabel } from '../days';
  import { P, ui, tonesOf } from '../store.svelte';
  import { dayHead } from '../fmt';
  import DayBar from './DayBar.svelte';
  import EventBlock from './EventBlock.svelte';
  import DueRow from './DueRow.svelte';
  import SpanRow from './SpanRow.svelte';
  import DoneLine from './DoneLine.svelte';
  import AllDayRow from './AllDayRow.svelte';
  import MomentRow from './MomentRow.svelte';

  /*
   * One day: its name and free time, the day bar with the hours under it, then what's on, in order. Times sit
   * in a column on the left. A past day is faded.
   */
  let { view, past = false, flat = false }: { view: DayView; past?: boolean; flat?: boolean } = $props();
  const isToday = $derived(view.day === ui.today);
  const free = $derived(freeLabel(view.free));
  const nowPos = $derived.by(() => {
    if (!isToday) return null;
    const d = new Date(ui.now);
    const m = d.getHours() * 60 + d.getMinutes();
    const lo = P.settings.barFrom * 60, hi = P.settings.barTo * 60;
    return m < lo || m > hi ? null : (m - lo) / (hi - lo);
  });
  const ticks = $derived.by(() => {
    const a = P.settings.barFrom, b = P.settings.barTo;
    const h = (x: number) => {
      const hh = Math.round(x) % 24;
      return `${hh % 12 === 0 ? 12 : hh % 12}${hh < 12 ? 'a' : 'p'}`;
    };
    return [0, 1, 2, 3].map((k) => h(a + ((b - a) * k) / 3));
  });
  const short = (hm: string) => clock(hm, true);
</script>

<section class="card" class:past class:flat aria-label={dayHead(view.day, ui.today)}>
  <div class="head">
    <span class="day" class:today={isToday}>{dayHead(view.day, ui.today)}</span>
    {#if past}<span class="right soft">done</span>{:else}<span class="right" class:packed={free.packed}>{free.text}</span>{/if}
  </div>
  <DayBar {view} now={nowPos} />
  <div class="ticks" aria-hidden="true"><span>{ticks[0]}</span><span>{ticks[1]}</span><span>{ticks[2]}</span><span>{ticks[3]}</span></div>
  {#each view.rows as r (r.item.id + r.t)}
    <div class="row" class:top={r.t === 'event'}>
      {#if r.t === 'event'}
        <span class="time ev">{clock(r.item.start ?? '09:00')}</span><EventBlock item={r.item} inner={r.inner} />
      {:else if r.t === 'allday'}
        <span class="time word" style:color={tonesOf(r.item.cat).ink}>ALL DAY</span><AllDayRow item={r.item} />
      {:else if r.t === 'moment'}
        <span class="time" style:color={tonesOf(r.item.cat).ink}>{short(r.time ?? '09:00')}</span><MomentRow item={r.item} />
      {:else if r.t === 'due'}
        <span class="time" style:color={tonesOf(r.item.cat).ink}>{short(r.time ?? '23:59')}</span><DueRow item={r.item} />
      {:else if r.t === 'done'}
        <span class="time faded">{short(r.time ?? '23:59')}</span><DoneLine item={r.item} />
      {:else}
        <span class="time word" style:color={tonesOf(r.item.cat).ink}>{r.t === 'start' ? 'STARTS' : 'ENDS'}</span><SpanRow item={r.item} kind={r.t} time={r.time} />
      {/if}
    </div>
  {/each}
</section>

<style>
  .card { background: var(--card); border-radius: 18px; padding: 12px; display: flex; flex-direction: column; gap: 6px; }
  .card.flat { padding: 0; background: none; }
  .card.past { opacity: 0.55; }
  .head { display: flex; justify-content: space-between; align-items: baseline; }
  .day { font-size: 13px; font-weight: 700; color: var(--soft); }
  .day.today { color: var(--rose); }
  .right { font-size: 12px; font-weight: 700; color: var(--sage); }
  .right.packed { color: var(--rose); }
  .right.soft { color: var(--faint); font-weight: 500; }
  .ticks { position: relative; height: 12px; font-size: 10px; color: var(--faint); }
  .ticks span { position: absolute; }
  .ticks span:nth-child(1) { left: 0; }
  .ticks span:nth-child(2) { left: 33.3%; transform: translateX(-50%); }
  .ticks span:nth-child(3) { left: 66.6%; transform: translateX(-50%); }
  .ticks span:nth-child(4) { right: 0; }
  .row { display: flex; gap: 8px; align-items: center; }
  .row.top { align-items: flex-start; }
  .time { width: 60px; flex-shrink: 0; white-space: nowrap; font-size: 12px; font-weight: 700; text-align: right; }
  .time.ev { line-height: 40px; }
  .time.word { font-size: 10px; font-weight: 800; letter-spacing: 1px; color: var(--soft); }
  .time.faded { color: var(--fainter); font-weight: 500; }
</style>
