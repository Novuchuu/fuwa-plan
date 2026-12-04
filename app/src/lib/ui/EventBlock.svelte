<script lang="ts">
  import { press } from '@fuwa/core/hold.svelte';
  import type { Item } from '../plan';
  import type { Leaf } from '../days';
  import { tonesOf } from '../store.svelte';
  import { openDetail, quickActions } from '../nav.svelte';
  import { until } from '../fmt';
  import DueRow from './DueRow.svelte';
  import SpanRow from './SpanRow.svelte';
  import DoneLine from './DoneLine.svelte';
  import MomentRow from './MomentRow.svelte';

  /* An event: a tinted block with its name, end time, and location when one is set. Things due, starting, ending or happening during it sit inside. */
  let { item, inner }: { item: Item; inner: Leaf[] } = $props();
  const t = $derived(tonesOf(item.cat));
</script>

<div class="block" class:has={inner.length > 0} style:background={t.tint} use:press={{ tap: () => openDetail(item), items: () => quickActions(item), label: item.title }} role="button" tabindex="0" aria-label="{item.title}, {until(item)}{item.location ? `, ${item.location}` : ''}">
  <div class="head"><span class="name">{item.title}</span><span class="until" style:color={t.ink}>{until(item)}</span></div>
  {#if item.location}<div class="where" style:color={t.ink}>{item.location}</div>{/if}
  {#each inner as l (l.item.id + l.t)}
    {#if l.t === 'due'}<DueRow item={l.item} inner />
    {:else if l.t === 'done'}<DoneLine item={l.item} />
    {:else if l.t === 'moment'}<MomentRow item={l.item} inner />
    {:else}<SpanRow item={l.item} kind={l.t} time={l.time} inner />{/if}
  {/each}
</div>

<style>
  .block { flex: 1; min-width: 0; border-radius: 12px; padding: 0 6px; display: flex; flex-direction: column; gap: 5px; }
  .block.has { padding-bottom: 6px; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; height: 40px; padding: 0 6px; }
  .name { font-size: 15px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .until { font-size: 12px; white-space: nowrap; }
  .where { margin: -3px 6px 2px; font-size: 12px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .block:not(.has) .where { margin-bottom: 8px; }
</style>
