<script lang="ts">
  import { press } from '@fuwa/core/hold.svelte';
  import { clock, daysBetween, weekdayShort } from '@fuwa/core/dates';
  import type { Item } from '../plan';
  import { dueBox, leftLabel } from '../days';
  import { P, ui, tonesOf } from '../store.svelte';
  import { nav, openDetail, quickActions, markDone } from '../nav.svelte';
  import { dateShort } from '../fmt';

  /* What's due in the next two weeks, overdue first in red, grouped by week. */
  const box = $derived(dueBox(P.items, ui.today, ui.now, P.settings));
  /* "Fri 9 AM" this coming week, "Fri Dec 4" further on. */
  const when = (it: Item) => (daysBetween(ui.today, it.day) < 7 ? `${weekdayShort(it.day)} ${clock(it.at ?? '23:59', true)}` : dateShort(it.day, ''));
</script>

{#snippet row(it: Item, overdue: boolean)}
  {@const t = tonesOf(it.cat)}
  {@const left = leftLabel(it, ui.today, ui.now)}
  <div class="row" class:overdue use:press={{ tap: () => openDetail(it), items: () => quickActions(it), label: it.title }} role="button" tabindex="0" aria-label="{it.title}, {overdue ? 'overdue' : 'due ' + when(it)}">
    <div class="line">
      <button type="button" class="circle" style:border-color={overdue ? 'var(--red)' : t.color} aria-label="Mark {it.title} done" aria-expanded={nav.ticking === 'box:' + it.id} onclick={() => (nav.ticking = nav.ticking === 'box:' + it.id ? '' : 'box:' + it.id)}></button>
      <span class="what"><b>{it.title}</b> · <span class="soft">{overdue ? dateShort(it.day, '') : when(it)}</span></span>
      {#if overdue}<span class="left red">overdue</span>{:else}<span class="left" style:color={left === '1d' || left === 'today' || left.endsWith('h') ? t.ink : 'var(--faint)'}>{left}</span>{/if}
    </div>
    {#if nav.ticking === 'box:' + it.id}
      <div class="ask">
        <button type="button" class="yes" style:background={overdue ? 'var(--red)' : t.color} onclick={() => markDone(it)}>Mark done</button>
        <button type="button" class="no" onclick={() => (nav.ticking = '')}>Not yet</button>
      </div>
    {/if}
  </div>
{/snippet}

<section class="box" aria-label="Due in the next two weeks">
  <div class="head"><span>DUE · NEXT 2 WEEKS · {box.count}</span>{#if box.overdue.length}<span class="red">{box.overdue.length} OVERDUE</span>{/if}</div>
  {#each box.overdue as it (it.id)}{@render row(it, true)}{/each}
  {#each box.groups as g (g.label)}
    <div class="wk">{g.label}</div>
    {#each g.items as it (it.id)}{@render row(it, false)}{/each}
  {/each}
  {#if !box.count}<div class="none">Nothing due. Nice.</div>{/if}
</section>

<style>
  .box { background: var(--card); border-radius: 18px; overflow: hidden; box-shadow: var(--shadow); }
  .head { padding: 8px 12px; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 8px; font-size: 11px; font-weight: 700; letter-spacing: 1px; color: var(--soft); }
  .red { color: var(--red); }
  .row { border-top: 1px solid var(--rule); }
  .row.overdue { background: rgba(224, 54, 60, 0.06); }
  .line { display: flex; align-items: center; gap: 10px; height: 40px; padding: 0 10px; }
  .circle { width: 22px; height: 22px; flex-shrink: 0; border-radius: 50%; border: 3px solid; background: transparent; padding: 0; }
  .overdue .circle { box-shadow: 0 0 0 3px rgba(224, 54, 60, 0.15); }
  .what { flex: 1; min-width: 0; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .soft { color: var(--soft); }
  .left { font-size: 13px; font-weight: 800; }
  .left.red { font-size: 12px; }
  .wk { padding: 6px 12px 2px; font-size: 10px; font-weight: 800; letter-spacing: 1px; color: var(--fainter); border-top: 1px solid var(--rule); }
  .ask { display: flex; gap: 6px; padding: 0 10px 10px 42px; }
  .ask button { height: 36px; border: 0; border-radius: 10px; font-size: 14px; font-weight: 800; }
  .yes { flex: 1; color: #fbf8f4; }
  .no { padding: 0 14px; background: var(--bg); color: var(--ink); }
  .none { padding: 12px; border-top: 1px solid var(--rule); font-size: 13px; color: var(--soft); }
</style>
