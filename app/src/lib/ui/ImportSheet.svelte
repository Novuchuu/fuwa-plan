<script lang="ts">
  import { invoke } from '@tauri-apps/api/core';
  import Sheet from '@fuwa/core/ui/Sheet.svelte';
  import { whenText } from '../fmt';
  import { incomingAsItem, incomingFromIntent, parseIcs, planId, webcalHost, type ImportBatch, type Incoming } from '../ics';
  import { aliveItems, sameName } from '../plan';
  import { inbox, type ImportOffer } from '../inbox.svelte';
  import { toast } from '../nav.svelte';
  import { P, importIncoming, itemOf, liveCats, tonesOf } from '../store.svelte';
  import CatEditor from './CatEditor.svelte';

  /*
   * Shown when a calendar file, a webcal link, or an "Add to calendar" intent arrives. The person sees what
   * would be added, picks a category, and confirms. Nothing is written until Add.
   */
  let { offer }: { offer: ImportOffer } = $props();

  let phase = $state<'webcal' | 'ready' | 'error' | 'loading'>('loading');
  let problem = $state('');
  let events = $state<Incoming[]>([]);
  let trimmed = $state(false);
  let picked = $state<string[]>([]);
  let cat = $state('');
  let newCat = $state(false);
  let allBox = $state<HTMLInputElement>();

  const keyOf = (ev: Incoming) => `${ev.id}@${ev.day}`;
  const chosen = $derived(events.filter((ev) => picked.includes(keyOf(ev))));
  const many = $derived(events.length > 1);
  const host = $derived(offer.kind === 'webcal' ? webcalHost(offer.url) : '');
  const exists = (ev: Incoming) => !!itemOf(planId(ev, aliveItems(P.items)));
  const updates = $derived(chosen.filter(exists).length);

  $effect(() => {
    if (allBox) allBox.indeterminate = picked.length > 0 && picked.length < events.length;
  });

  function defaultCat(list: Incoming[]): string {
    const names = [...new Set(list.map((e) => e.categoryName).filter((n): n is string => !!n))];
    if (names.length === 1) {
      const hit = liveCats().find((c) => sameName(c.name, names[0]));
      if (hit) return hit.id;
    }
    const ids = list.map((e) => itemOf(planId(e, aliveItems(P.items)))?.cat).filter((id): id is string => id !== undefined);
    if (ids.length && ids.every((id) => id === ids[0])) return ids[0];
    return liveCats()[0]?.id ?? '';
  }

  function show(batch: ImportBatch) {
    if (batch.problem || !batch.events.length) {
      phase = 'error';
      problem = batch.problem || 'That calendar has no events.';
      events = [];
      return;
    }
    events = batch.events;
    trimmed = batch.trimmed;
    picked = batch.events.map(keyOf);
    cat = defaultCat(batch.events);
    phase = 'ready';
  }

  function begin() {
    if (offer.kind === 'webcal') {
      phase = 'webcal';
      return;
    }
    if (offer.kind === 'error') {
      phase = 'error';
      problem = offer.message;
      return;
    }
    show(offer.kind === 'ics' ? parseIcs(offer.text) : incomingFromIntent(offer.event));
  }
  begin();

  function errText(e: unknown): string {
    if (typeof e === 'string' && e) return e;
    if (e && typeof e === 'object' && 'message' in e && typeof e.message === 'string' && e.message) return e.message;
    return "Couldn't download that calendar.";
  }

  async function download() {
    if (offer.kind !== 'webcal' || phase === 'loading') return;
    phase = 'loading';
    problem = '';
    try {
      const text = await invoke<string>('fetch_webcal', { url: offer.url });
      show(parseIcs(text));
    } catch (e) {
      phase = 'webcal';
      problem = errText(e);
    }
  }

  function toggle(ev: Incoming) {
    const key = keyOf(ev);
    picked = picked.includes(key) ? picked.filter((k) => k !== key) : [...picked, key];
  }

  function add() {
    if (!chosen.length) return;
    const { added, updated } = importIncoming(chosen, cat);
    const parts = [added ? `Added ${added}` : '', updated ? `Updated ${updated}` : ''].filter(Boolean);
    toast(parts.join(' · ') || 'Added');
    inbox.offer = null;
  }

  function close() {
    inbox.offer = null;
  }

  const sourceNote = $derived(
    offer.kind === 'webcal'
      ? phase === 'ready'
        ? `Downloaded once from ${host}. Fuwa Plan does not subscribe or check again.`
        : `This downloads the calendar once from ${host}. Fuwa Plan does not subscribe, and it does not check again.`
      : offer.kind === 'event'
        ? 'From another app, on this device. Nothing is uploaded.'
        : 'From a file on this device. Nothing is uploaded.'
  );
</script>

<Sheet open onclose={close} label="Add to your plan">
  <h2 class="imp-title">Add to your plan</h2>
  <p class="imp-note">{sourceNote}</p>

  {#if phase === 'loading'}
    <p class="imp-status" role="status">Downloading…</p>
  {:else if phase === 'webcal'}
    <p class="imp-host">{host}</p>
    {#if problem}<p class="imp-warn" role="status">{problem}</p>{/if}
    <div class="imp-actions">
      <button type="button" class="imp-btn" onclick={close}>Cancel</button>
      <button type="button" class="imp-btn imp-go" onclick={download}>Download once</button>
    </div>
  {:else if phase === 'error'}
    <p class="imp-warn" role="status">{problem}</p>
    <button type="button" class="imp-btn" onclick={close}>Cancel</button>
  {:else}
    {#if many}
      <label class="imp-all">
        <input bind:this={allBox} type="checkbox" checked={picked.length === events.length && events.length > 0} onchange={(e) => (picked = e.currentTarget.checked ? events.map(keyOf) : [])} />
        <span class="imp-all-label">{picked.length === events.length ? 'All selected' : `${picked.length} of ${events.length}`}</span>
      </label>
      <ul class="imp-list">
        {#each events as ev (keyOf(ev))}
          <li>
            <label class="imp-row">
              <input type="checkbox" checked={picked.includes(keyOf(ev))} onchange={() => toggle(ev)} />
              <span class="imp-copy">
                <span class="imp-name">{ev.title}</span>
                <span class="imp-when">{whenText(incomingAsItem(ev, ev.id, cat, 0, ev.group))}</span>
                {#if ev.location}<span class="imp-place">{ev.location}</span>{/if}
              </span>
              {#if exists(ev)}<span class="imp-tag">Updates</span>{/if}
            </label>
          </li>
        {/each}
      </ul>
    {:else if events[0]}
      {@const ev = events[0]}
      <div class="imp-card">
        <p class="imp-name">{ev.title}</p>
        <p class="imp-when">{whenText(incomingAsItem(ev, ev.id, cat, 0, ev.group))}</p>
        {#if ev.location}<p class="imp-place">{ev.location}</p>{/if}
        {#if ev.note}<p class="imp-blurb">{ev.note}</p>{/if}
        {#if exists(ev)}<p class="imp-tag">Updates what's already here</p>{/if}
      </div>
    {/if}

    {#if trimmed}<p class="imp-note">This is the first part of a long repeat. Fuwa Plan does not keep watching for more.</p>{/if}
    {#if updates && many}<p class="imp-note">Ones already in your plan are updated, not copied.</p>{/if}

    <p class="imp-label">CATEGORY</p>
    <div class="imp-chips">
      {#each liveCats() as c (c.id)}
        {@const tone = tonesOf(c.id)}
        <button type="button" class="imp-chip" class:imp-on={cat === c.id} style:--c={tone.color} style:--tint={tone.tint} aria-pressed={cat === c.id} onclick={() => (cat = c.id)}><i style:background={tone.color}></i><span class="imp-chip-name">{c.name}</span></button>
      {:else}
        <button type="button" class="imp-chip imp-on" aria-pressed="true" onclick={() => (cat = '')}><span class="imp-chip-name">No category</span></button>
      {/each}
      <button type="button" class="imp-chip imp-new" onclick={() => (newCat = true)}><span class="imp-chip-name">+ New</span></button>
    </div>

    <div class="imp-actions">
      <button type="button" class="imp-btn" onclick={close}>Cancel</button>
      <button type="button" class="imp-btn imp-go" disabled={!chosen.length} onclick={add}>{updates && updates === chosen.length ? 'Update' : 'Add'}</button>
    </div>
  {/if}
</Sheet>

<Sheet open={newCat} onclose={() => (newCat = false)} label="New category">
  {#if newCat}<CatEditor onclose={() => (newCat = false)} onmade={(id) => (cat = id)} />{/if}
</Sheet>

<style>
  .imp-title { margin: 0 0 8px; font-size: 18px; font-weight: 800; color: var(--ink); }
  .imp-note { margin: 0 0 12px; font-size: 14px; font-weight: 500; line-height: 1.45; color: var(--soft); }
  .imp-status { margin: 0 0 12px; font-size: 15px; font-weight: 700; color: var(--ink); }
  .imp-host { margin: 0 0 12px; font-size: 15px; font-weight: 800; color: var(--ink); overflow-wrap: anywhere; }
  .imp-warn { margin: 0 0 12px; font-size: 14px; font-weight: 700; line-height: 1.4; color: var(--danger); }
  .imp-all { display: flex; align-items: center; gap: 10px; min-height: 40px; }
  .imp-all input, .imp-row input { width: 22px; height: 22px; flex-shrink: 0; accent-color: var(--accent); }
  .imp-all-label { font-size: 14px; font-weight: 800; color: var(--ink); }
  .imp-list { list-style: none; margin: 0 0 12px; padding: 0; max-height: min(240px, 38vh); overflow-y: auto; }
  .imp-row { display: flex; align-items: flex-start; gap: 10px; padding: 10px 0; border-top: 1px solid var(--rule); }
  .imp-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
  .imp-name { font-size: 16px; font-weight: 800; color: var(--ink); overflow-wrap: anywhere; }
  .imp-when { font-size: 13px; font-weight: 700; color: var(--ink); }
  .imp-place { font-size: 13px; font-weight: 500; color: var(--soft); overflow-wrap: anywhere; }
  .imp-tag { align-self: center; flex-shrink: 0; padding: 3px 8px; border-radius: 999px; background: var(--accent-soft); font-size: 11px; font-weight: 800; color: var(--ink); }
  .imp-card { display: flex; flex-direction: column; gap: 4px; margin-bottom: 14px; padding: 14px; border-radius: 16px; background: var(--bg); }
  .imp-card .imp-tag { align-self: flex-start; margin-top: 6px; }
  .imp-blurb { margin: 4px 0 0; font-size: 14px; font-weight: 500; line-height: 1.4; color: var(--soft); display: -webkit-box; -webkit-line-clamp: 6; line-clamp: 6; -webkit-box-orient: vertical; overflow: hidden; }
  .imp-label { margin: 4px 0 8px; font-size: 11px; font-weight: 800; letter-spacing: 1px; color: var(--soft); }
  .imp-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
  .imp-chip { display: flex; align-items: center; gap: 6px; max-width: 100%; min-height: 36px; padding: 0 12px; border-radius: 18px; border: 2px solid transparent; background: var(--bg); }
  .imp-chip i { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
  .imp-chip-name { font-size: 13px; font-weight: 700; color: var(--ink); overflow-wrap: anywhere; }
  .imp-chip.imp-on { border-color: var(--c, var(--accent)); background: var(--tint, var(--accent-soft)); }
  .imp-chip.imp-on .imp-chip-name { font-weight: 800; }
  .imp-chip.imp-new { border: 1.5px dashed var(--dash); background: transparent; }
  .imp-chip.imp-new .imp-chip-name { color: var(--soft); }
  .imp-actions { display: flex; gap: 8px; }
  .imp-btn { flex: 1; width: 100%; height: 48px; border: 0; border-radius: 14px; background: var(--bg); font-size: 15px; font-weight: 800; color: var(--ink); }
  .imp-actions .imp-btn { width: auto; }
  .imp-go { background: var(--accent); color: var(--accent-ink); }
  .imp-go:disabled { opacity: 0.45; }
</style>
