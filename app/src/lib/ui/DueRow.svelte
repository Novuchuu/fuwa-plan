<script lang="ts">
  import { press } from '@fuwa/core/hold.svelte';
  import { clock } from '@fuwa/core/dates';
  import type { Item } from '../plan';
  import { tonesOf } from '../store.svelte';
  import { nav, openDetail, quickActions, markDone } from '../nav.svelte';

  /*
   * Something due, filled with its category's colour. Its circle is its own button: tapping it opens Mark done /
   * Not yet right in the row; tapping the rest of the row opens the details, and holding it gives quick actions.
   * `inner`: the smaller version inside an event's block.
   */
  let { item, inner = false }: { item: Item; inner?: boolean } = $props();
  const t = $derived(tonesOf(item.cat));
  const open = $derived(nav.ticking === item.id);
  const time = $derived(clock(item.at ?? '23:59'));
</script>

<div class="due" class:inner class:open style:background={t.color} use:press={{ tap: () => openDetail(item), items: () => quickActions(item), label: item.title }} role="button" tabindex="0" aria-label="{item.title}, due {time}">
  <div class="top">
    <button type="button" class="circle" aria-label="Mark {item.title} finished" aria-expanded={open} onclick={(e) => { e.stopPropagation(); nav.ticking = open ? '' : item.id; }}></button>
    <span class="name">{item.title}</span>
    <span class="tag">due{inner ? ' ' + time : ''}</span>
  </div>
  {#if open}
    <div class="ask">
      <button type="button" class="yes" style:color={t.ink} onclick={(e) => { e.stopPropagation(); markDone(item); }}>Mark done</button>
      <button type="button" class="no" onclick={(e) => { e.stopPropagation(); nav.ticking = ''; }}>Not yet</button>
    </div>
  {/if}
</div>

<style>
  .due { flex: 1; min-width: 0; display: flex; flex-direction: column; color: #fbf8f4; border-radius: 12px; padding: 0 12px 0 8px; }
  .top { display: flex; align-items: center; gap: 9px; height: 40px; }
  .circle { width: 24px; height: 24px; flex-shrink: 0; border-radius: 50%; border: 3px solid #fbf8f4; background: transparent; padding: 0; }
  .name { flex: 1; min-width: 0; font-size: 15px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tag { font-size: 11px; font-weight: 800; white-space: nowrap; }
  .inner { border-radius: 9px; padding: 0 12px 0 6px; }
  .inner .top { height: 30px; }
  .inner .circle { width: 18px; height: 18px; border-width: 2.5px; }
  .inner .name { font-size: 13px; }
  .open { box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.6), 0 4px 14px rgba(59, 55, 68, 0.15); padding-bottom: 8px; }
  .ask { display: flex; gap: 6px; }
  .ask button { height: 38px; border: 0; border-radius: 10px; font-size: 14px; font-weight: 800; }
  .yes { flex: 1; background: #fbf8f4; }
  .no { padding: 0 14px; background: rgba(251, 248, 244, 0.35); color: #fbf8f4; }
</style>
