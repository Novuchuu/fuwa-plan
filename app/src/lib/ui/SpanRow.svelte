<script lang="ts">
  import { press } from '@fuwa/core/hold.svelte';
  import { clock } from '@fuwa/core/dates';
  import type { Item } from '../plan';
  import { tonesOf } from '../store.svelte';
  import { openDetail, quickActions } from '../nav.svelte';
  import Flag from './Flag.svelte';

  /* Where something starts or ends: a dashed outline in its colour, with a flag. */
  let { item, kind, time, inner = false }: { item: Item; kind: 'start' | 'end'; time: string | null; inner?: boolean } = $props();
  const t = $derived(tonesOf(item.cat));
  const tt = $derived(time ? clock(time, true) : kind === 'start' ? 'start of day' : 'end of day');
</script>

<div class="span" class:inner style:border-color={t.color} use:press={{ tap: () => openDetail(item), items: () => quickActions(item), label: item.title }} role="button" tabindex="0" aria-label="{item.title} {kind === 'start' ? 'starts' : 'ends'} {tt}">
  <Flag {kind} color={t.ink} size={12} />
  <span class="name">{item.title}</span>
  <span class="when" style:color={t.ink}>{inner ? (kind === 'start' ? 'starts ' : 'ends ') + tt : tt}</span>
</div>

<style>
  .span { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; background: var(--card); border: 2px dashed; border-radius: 12px; padding: 0 10px; height: 36px; }
  .name { flex: 1; min-width: 0; font-size: 14px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .when { font-size: 11px; white-space: nowrap; }
  .inner { border-radius: 9px; height: 30px; }
  .inner .name { font-size: 13px; }
  .inner .when { font-weight: 800; }
</style>
