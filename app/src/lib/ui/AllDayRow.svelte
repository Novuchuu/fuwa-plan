<script lang="ts">
  import { press } from '@fuwa/core/hold.svelte';
  import type { Item } from '../plan';
  import { tonesOf } from '../store.svelte';
  import { openDetail, quickActions } from '../nav.svelte';
  import Flag from './Flag.svelte';

  /* Something all day: a tinted bar with its start and end flags. */
  let { item }: { item: Item } = $props();
  const t = $derived(tonesOf(item.cat));
</script>

<div class="all" style:background={t.tint} use:press={{ tap: () => openDetail(item), items: () => quickActions(item), label: item.title }} role="button" tabindex="0" aria-label="{item.title}, all day">
  <Flag kind="start" color={t.ink} size={13} />
  <span class="name">{item.title}</span>
  <Flag kind="end" color={t.ink} size={13} />
</div>

<style>
  .all { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; border-radius: 12px; padding: 0 12px; height: 40px; }
  .name { flex: 1; min-width: 0; font-size: 15px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
