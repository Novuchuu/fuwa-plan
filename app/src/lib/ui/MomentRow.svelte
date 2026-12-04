<script lang="ts">
  import { press } from '@fuwa/core/hold.svelte';
  import { clock } from '@fuwa/core/dates';
  import type { Item } from '../plan';
  import { tonesOf } from '../store.svelte';
  import { openDetail, quickActions } from '../nav.svelte';
  import Sparkle from './Sparkle.svelte';

  /*
   * Something at one moment (an event with no end: a release, a launch): a slim tinted pill, with a star if picked.
   * A location shows under the name when one is set. `inner`: the smaller version inside an event's block, which also says the time.
   */
  let { item, inner = false }: { item: Item; inner?: boolean } = $props();
  const t = $derived(tonesOf(item.cat));
  const time = $derived(clock(item.start ?? '09:00', true));
</script>

<div class="moment" class:inner class:placed={!!item.location} style:background={inner ? 'var(--card)' : t.tint} use:press={{ tap: () => openDetail(item), items: () => quickActions(item), label: item.title }} role="button" tabindex="0" aria-label="{item.title}, at {time}{item.location ? `, ${item.location}` : ''}">
  {#if item.star}<Sparkle color={t.ink} size={inner ? 12 : 14} />{/if}
  <span class="text">
    <span class="name">{item.title}</span>
    {#if item.location}<span class="where" style:color={t.ink}>{item.location}</span>{/if}
  </span>
  {#if inner}<span class="when" style:color={t.ink}>at {time}</span>{/if}
</div>

<style>
  .moment { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 12px; border-radius: 18px; }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .name { min-width: 0; font-size: 15px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .where { font-size: 11px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .when { font-size: 11px; font-weight: 800; white-space: nowrap; }
  .placed { height: auto; min-height: 36px; padding-top: 6px; padding-bottom: 6px; }
  .inner { height: 30px; border-radius: 15px; padding: 0 10px; }
  .inner .name { font-size: 13px; }
  .inner.placed { height: auto; min-height: 30px; padding: 4px 10px; }
</style>
