<script lang="ts">
  import { untrack } from 'svelte';
  import { addDays, addMonths, dateNum, dateOf, dayOf, monthLong, weekStartOf, type Day } from '@fuwa/core/dates';
  import { P, ui } from '../store.svelte';
  import Icon from './Icon.svelte';

  /*
   * A month at a time, for picking days. `many`: tap or drag over days to pick several (past days can't be
   * picked; the item's own day is filled and stays); otherwise one tap picks a day. ‹ › or a swipe on the
   * month's name changes month; the dots show where you are.
   */
  let {
    many = false,
    picked = $bindable([] as Day[]),
    origin = '',
    color = 'var(--ink)',
    onpick
  }: { many?: boolean; picked?: Day[]; origin?: Day | ''; color?: string; onpick?: (d: Day) => void } = $props();

  const startMonth = untrack(() => ((origin || picked[0] || ui.today) as Day).slice(0, 8) + '01');
  let first = $state<Day>(startMonth);
  const heads = $derived(P.settings.weekStart === 1 ? 'MTWTFSS' : 'SMTWTFS');

  const cells = $derived.by(() => {
    const start = weekStartOf(first, P.settings.weekStart);
    const m = dateOf(first).getMonth();
    const last = dayOf(new Date(dateOf(first).getFullYear(), m + 1, 0));
    const n = Math.ceil((Math.round((dateOf(last).getTime() - dateOf(start).getTime()) / 86_400_000) + 1) / 7) * 7;
    return Array.from({ length: n }, (_, i) => {
      const d = addDays(start, i);
      return { day: d, inMonth: dateOf(d).getMonth() === m };
    });
  });
  /* Dots: from the first month shown to the furthest month with a pick (at least three). */
  const months = $derived.by(() => {
    const far = [...picked, first].reduce((a, b) => (b > a ? b : a), startMonth).slice(0, 8) + '01';
    const out: Day[] = [];
    for (let m = startMonth; m <= far || out.length < 3; m = addMonths(m, 1)) out.push(m);
    return out;
  });

  const isPast = (d: Day) => many && d < ui.today;
  const isOn = (d: Day) => picked.includes(d);

  function set(d: Day, on: boolean) {
    if (d === origin || isPast(d)) return;
    if (on && !isOn(d)) picked = [...picked, d].sort();
    if (!on && isOn(d)) picked = picked.filter((x) => x !== d);
  }

  /* Dragging over days: the first day decides whether the drag picks or un-picks. */
  let dragging: boolean | null = null;
  function down(e: PointerEvent, d: Day) {
    if (!many) return;
    if (d === origin || isPast(d)) return;
    dragging = !isOn(d);
    set(d, dragging);
    /* Touch keeps the pointer on the first day; let go so the drag reaches the others. */
    const el = e.currentTarget as HTMLElement;
    if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
    e.preventDefault();
  }
  function move(e: PointerEvent) {
    if (dragging === null) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-day]') as HTMLElement | null;
    if (el?.dataset.day) set(el.dataset.day, dragging);
  }
  const up = () => (dragging = null);
  function tap(d: Day) {
    if (many) return;
    picked = [d];
    onpick?.(d);
  }
  function keyPick(e: KeyboardEvent, d: Day) {
    if (!many || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    set(d, !isOn(d));
  }

  let x0: number | null = null;
  const sdown = (e: PointerEvent) => (x0 = e.clientX);
  function sup(e: PointerEvent) {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 50) first = addMonths(first, dx < 0 ? 1 : -1);
  }
</script>

<svelte:window onpointerup={up} onpointercancel={up} />

<div class="cal">
  <div class="mhead" onpointerdown={sdown} onpointerup={sup} role="presentation">
    <button type="button" class="arrow" aria-label="Previous month" onclick={() => (first = addMonths(first, -1))}><Icon name="left" size={16} /></button>
    <div class="mname">
      <b>{monthLong(first)} {first.slice(0, 4)}</b>
      <span class="dots" aria-hidden="true">{#each months as m (m)}<i class:on={m === first}></i>{/each}</span>
    </div>
    <button type="button" class="arrow" aria-label="Next month" onclick={() => (first = addMonths(first, 1))}><Icon name="right" size={16} /></button>
  </div>
  <div class="grid heads" aria-hidden="true">{#each heads.split('') as h, i (i)}<span>{h}</span>{/each}</div>
  <div class="grid days" onpointermove={move} role="group" aria-label="{monthLong(first)} days">
    {#each cells as c (c.day)}
      {#if c.inMonth}
        {@const on = isOn(c.day) || c.day === origin}
        <div class="cell">
          <button
            type="button"
            data-day={c.day}
            class:on
            class:today={c.day === ui.today && !on}
            class:past={isPast(c.day)}
            disabled={isPast(c.day)}
            style:background={on ? color : undefined}
            aria-pressed={many ? on : undefined}
            aria-label="{monthLong(c.day)} {dateNum(c.day)}"
            onpointerdown={(e) => down(e, c.day)}
            onclick={() => tap(c.day)}
            onkeydown={(e) => keyPick(e, c.day)}>{dateNum(c.day)}</button
          >
        </div>
      {:else}
        <div class="cell"></div>
      {/if}
    {/each}
  </div>
</div>

<style>
  .cal { display: flex; flex-direction: column; gap: 10px; }
  .mhead { display: flex; align-items: center; justify-content: space-between; touch-action: pan-y; }
  .arrow { width: 36px; height: 36px; border-radius: 50%; border: 0; background: var(--bg); display: grid; place-items: center; }
  .mname { display: flex; flex-direction: column; align-items: center; gap: 5px; }
  .mname b { font-size: 16px; font-weight: 800; }
  .dots { display: flex; gap: 4px; }
  .dots i { width: 6px; height: 6px; border-radius: 3px; background: var(--rule-strong); }
  .dots i.on { width: 16px; background: var(--ink); }
  .grid { display: grid; grid-template-columns: repeat(7, 1fr); }
  .heads span { text-align: center; font-size: 11px; font-weight: 700; color: var(--faint); }
  .days { touch-action: none; user-select: none; -webkit-user-select: none; }
  .cell { height: 46px; display: grid; place-items: center; }
  .cell button { width: 42px; height: 42px; border-radius: 50%; border: 0; background: transparent; font-size: 15px; font-weight: 500; color: var(--ink); padding: 0; }
  .cell button.on { color: #fbf8f4; font-weight: 800; }
  .cell button.today { background: var(--accent); color: var(--accent-ink); font-weight: 800; }
  .cell button.past { color: var(--fainter); cursor: default; }
</style>
