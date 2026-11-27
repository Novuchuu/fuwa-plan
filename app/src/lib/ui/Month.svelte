<script lang="ts">
  import { addMonths, dateNum, monthLong, type Day } from '@fuwa/core/dates';
  import { indexDays, monthGrid } from '../days';
  import { P, ui, tonesOf } from '../store.svelte';
  import { nav } from '../nav.svelte';

  /*
   * The month: one thin stripe per day (the day bar standing up, events in their colours). A small circle when
   * something is due (red when overdue; gone once it's all done). Today is a dark circle. Swipe (or ← →) for
   * other months; tap a day for its card.
   */
  let first = $state<Day>(ui.today.slice(0, 8) + '01');
  const idx = $derived(indexDays(P.items));
  const grid = $derived(monthGrid(first, idx, P.settings, ui.now));
  const year = $derived(first.slice(0, 4));
  const heads = $derived(P.settings.weekStart === 1 ? 'MTWTFSS' : 'SMTWTFS');

  let x0: number | null = null;
  function down(e: PointerEvent) {
    x0 = e.clientX;
  }
  function up(e: PointerEvent) {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 60) first = addMonths(first, dx < 0 ? 1 : -1);
  }
  function key(e: KeyboardEvent) {
    if (nav.view !== 'month' || nav.daySheet || nav.editor || nav.detail) return;
    if (e.key === 'ArrowRight') first = addMonths(first, 1);
    if (e.key === 'ArrowLeft') first = addMonths(first, -1);
  }
</script>

<svelte:window onkeydown={key} />

<section class="month" onpointerdown={down} onpointerup={up} onpointercancel={() => (x0 = null)} aria-label="{monthLong(first)} {year}">
  <div class="title">
    <button type="button" class="name" onclick={() => (first = ui.today.slice(0, 8) + '01')} aria-label="{monthLong(first)} {year}, back to this month">{monthLong(first)}</button>
    <span class="year">{year}</span>
  </div>
  <div class="grid heads" aria-hidden="true">{#each heads.split('') as h, i (i)}<span>{h}</span>{/each}</div>
  <div class="grid">
    {#each grid as d (d.day)}
      <button type="button" class="cell" class:out={!d.inMonth} onclick={() => (nav.daySheet = d.day)} aria-label="{monthLong(d.day)} {dateNum(d.day)}{d.due === 'overdue' ? ', overdue' : d.due === 'open' ? ', something due' : ''}">
        <span class="num" class:today={d.day === ui.today}>{dateNum(d.day)}</span>
        <span class="due" class:open={d.due === 'open'} class:over={d.due === 'overdue'}></span>
        <span class="stripe">
          {#each d.segs as g, i (i)}<i style:top="{g.from * 100}%" style:height="{Math.max(6, (g.to - g.from) * 100)}%" style:background={tonesOf(g.item.cat).color}></i>{/each}
        </span>
      </button>
    {/each}
  </div>
</section>

<style>
  .month { touch-action: pan-y; }
  .title { display: flex; align-items: baseline; justify-content: space-between; padding: 6px 2px 10px; }
  .name { border: 0; background: none; padding: 0; font-size: 22px; font-weight: 800; }
  .year { font-size: 13px; color: var(--faint); }
  .grid { display: grid; grid-template-columns: repeat(7, 1fr); }
  .heads span { text-align: center; font-size: 11px; font-weight: 700; color: var(--faint); padding-bottom: 4px; }
  .cell { border: 0; background: none; padding: 4px 0 10px; display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .num { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 50%; font-size: 14px; font-weight: 700; color: var(--soft); }
  .num.today { background: var(--accent); color: var(--accent-ink); }
  .out .num { color: var(--fainter); font-weight: 500; }
  .out .stripe { opacity: 0.45; }
  .due { width: 9px; height: 9px; border-radius: 50%; }
  .due.open { border: 2px solid var(--ink); }
  .due.over { border: 2px solid var(--red); box-shadow: 0 0 0 2px rgba(224, 54, 60, 0.18); }
  .stripe { position: relative; width: 6px; height: 34px; border-radius: 3px; background: var(--track); overflow: hidden; }
  .stripe i { position: absolute; left: 0; right: 0; border-radius: 3px; }
</style>
