<script lang="ts">
  import { press } from '@fuwa/core/hold.svelte';
  import type { Item } from '../plan';
  import { tonesOf } from '../store.svelte';
  import { openDetail, quickActions } from '../nav.svelte';

  /* Something marked done: a slim faded line on its day. */
  let { item }: { item: Item } = $props();
  const t = $derived(tonesOf(item.cat));
</script>

<div class="done" style:background={t.tint} use:press={{ tap: () => openDetail(item), items: () => quickActions(item), label: item.title }} role="button" tabindex="0" aria-label="{item.title}, done">
  <span class="dot" style:background={t.color}></span>
  <span class="name">{item.title}</span>
  <span class="word">done</span>
</div>

<style>
  .done { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; height: 22px; padding: 0 10px; border-radius: 11px; opacity: 0.7; }
  .dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
  .name { flex: 1; min-width: 0; font-size: 12px; font-weight: 700; color: var(--soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .word { font-size: 10px; color: var(--faint); }
</style>
