<script lang="ts">
  import { leftLabel } from '../days';
  import type { Item } from '../plan';
  import { P, ui, catOf, tonesOf, groupOf } from '../store.svelte';
  import { nav, openEditor, markDone, remove } from '../nav.svelte';
  import { whenText, eventHours, reminderText, repeatText, dateShort } from '../fmt';
  import { openFocus } from '../apps';
  import Flower from './Flower.svelte';

  /* An item's details: when, location when set, its other days, reminders, note and category. Mark done (things due), Edit, Delete. */
  let { item }: { item: Item } = $props();
  const t = $derived(tonesOf(item.cat));
  const copies = $derived(groupOf(item).filter((x) => x.id !== item.id));
  const corner = $derived(item.kind === 'event' ? eventHours(item) : item.kind === 'due' && !item.done ? leftLabel(item, ui.today, ui.now) : '');
  const rems = $derived([...(item.every ?? []).map((r) => repeatText(r, P.settings.weekStart)), ...item.rem.map(reminderText)]);
  let focusNote = $state('');

  async function focusThis() {
    focusNote = '';
    const opened = await openFocus(item.title);
    if (!opened) focusNote = "Fuwa Focus isn't on this device. You can add it whenever you like.";
  }
</script>

<div class="head">
  <span class="bar" style:background={t.color}></span>
  <div class="hw">
    <b class="name">{item.title}</b>
    <span class="when" style:color={t.ink}>{whenText(item)}</span>
  </div>
  {#if corner}<span class="corner" style:color={item.kind === 'due' ? t.ink : 'var(--faint)'}>{corner}</span>{/if}
</div>

{#if item.kind === 'due'}
  {#if item.done}
    <button type="button" class="big soft" onclick={() => markDone(item, false)}>Done · mark as not done</button>
  {:else}
    <button type="button" class="big" style:background={t.color} onclick={() => { markDone(item); nav.detail = ''; }}><span class="circle"></span>Mark done</button>
  {/if}
  <button type="button" class="big light focus-go" onclick={focusThis}><Flower size={18} ring={false} /> Focus on this</button>
  {#if focusNote}<p class="focus-miss">{focusNote}</p>{/if}
{/if}

<dl class="rows">
  {#if item.location}<div class="r"><dt>Location</dt><dd class="place">{item.location}</dd></div>{/if}
  {#if copies.length}
    <div class="r"><dt>Also on</dt><dd class="days">{#each copies as c (c.id)}<span style:background={t.tint} style:color={t.ink}>{dateShort(c.day, ui.today)}</span>{/each}</dd></div>
  {/if}
  <div class="r"><dt>{rems.length > 1 ? 'Reminders' : 'Reminder'}</dt><dd>{rems.length ? rems.join(', ') : 'None'}</dd></div>
  {#if item.note}<div class="r"><dt>Note</dt><dd class="note">{item.note}</dd></div>{/if}
  <div class="r"><dt>Category</dt><dd class="cat"><i style:background={t.color}></i>{catOf(item.cat).name}</dd></div>
</dl>

<div class="foot">
  <button type="button" class="del" onclick={() => remove(item)}>Delete</button>
  <button type="button" class="edit" class:dark={item.kind !== 'due'} onclick={() => openEditor({ id: item.id, kind: item.kind, day: item.day })}>Edit</button>
</div>

<style>
  .head { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 14px; }
  .bar { width: 5px; align-self: stretch; border-radius: 3px; }
  .hw { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .name { font-size: 22px; font-weight: 800; overflow-wrap: anywhere; }
  .when { font-size: 13px; font-weight: 700; }
  .corner { font-size: 12px; font-weight: 800; }
  .big { width: 100%; height: 54px; border: 0; border-radius: 16px; display: flex; align-items: center; justify-content: center; gap: 10px; color: #fbf8f4; font-size: 16px; font-weight: 800; margin-bottom: 12px; }
  .big.light { background: var(--bg); color: var(--ink); font-size: 14px; height: 46px; }
  .focus-go { height: auto; min-height: 46px; padding: 8px 14px; text-align: center; }
  .focus-miss { margin: -4px 0 12px; font-size: 13px; font-weight: 700; line-height: 1.4; text-align: center; color: var(--soft); }
  .big.soft { background: var(--bg); color: var(--soft); font-size: 14px; height: 46px; }
  .circle { width: 22px; height: 22px; border-radius: 50%; border: 3px solid #fbf8f4; }
  .rows { margin: 0; }
  .r { display: flex; gap: 12px; padding: 14px 0; border-top: 1px solid var(--rule); }
  dt { width: 82px; flex-shrink: 0; font-size: 14px; color: var(--soft); }
  dd { margin: 0; flex: 1; font-size: 14px; font-weight: 700; }
  .note { font-weight: 500; white-space: pre-wrap; }
  .place { overflow-wrap: anywhere; }
  .days { display: flex; flex-wrap: wrap; gap: 4px; }
  .days span { padding: 2px 8px; border-radius: 8px; font-size: 11px; font-weight: 700; }
  .cat { display: flex; align-items: center; gap: 8px; }
  .cat i { width: 9px; height: 9px; border-radius: 50%; }
  .foot { display: flex; gap: 10px; margin-top: 24px; }
  .foot button { flex: 1; height: 48px; border: 0; border-radius: 14px; font-size: 15px; font-weight: 800; }
  .del { background: none; color: var(--danger); }
  .edit { background: var(--bg); }
  .edit.dark { background: var(--accent); color: var(--accent-ink); }
</style>
