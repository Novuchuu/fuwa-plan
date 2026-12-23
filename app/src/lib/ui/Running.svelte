<script lang="ts">
  import { running } from '../days';
  import { P, ui, tonesOf } from '../store.svelte';
  import { openDetail } from '../nav.svelte';

  /* What's running now (between its start and end), soonest to end first. Bold when it ends this week. */
  const r = $derived(running(P.items, ui.today, ui.now, P.settings));
</script>

{#if r.count}
  <section class="run" aria-label="Running now">
    <div class="head"><span>RUNNING · {r.count}</span>{#if r.endingThisWeek}<span>{r.endingThisWeek} ending this week</span>{/if}</div>
    <div class="chips">
      {#each r.chips as c, i (i)}
        <button type="button" class="chip" class:soon={c.endsSoon} style:border-color={c.endsSoon ? tonesOf(c.cat).ink : 'transparent'} onclick={() => openDetail(c.items[0])}><span class="dot" style:background={tonesOf(c.cat).color}></span>{c.text}</button>
      {/each}
    </div>
  </section>
{/if}

<style>
  .run { display: flex; flex-direction: column; gap: 6px; }
  .head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 8px; font-size: 12px; font-weight: 700; color: var(--soft); }
  .chips { display: flex; gap: 6px; overflow-x: auto; margin-right: -18px; padding-right: 18px; scrollbar-width: none; }
  .chips::-webkit-scrollbar { display: none; }
  .chip { flex-shrink: 0; display: flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 14px; background: var(--card); border: 2px solid transparent; font-size: 12px; white-space: nowrap; }
  .chip.soon { font-weight: 700; }
  .dot { width: 8px; height: 8px; border-radius: 50%; }
</style>
