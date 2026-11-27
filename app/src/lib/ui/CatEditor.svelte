<script lang="ts">
  import { untrack } from 'svelte';
  import { PALETTE } from '../plan';
  import { addCat, catOf, nameTaken, updateCat } from '../store.svelte';
  import TimeChip from './TimeChip.svelte';

  /*
   * Making or changing a category: its name, its colour, and (optional) the usual time for its events, which a
   * new event in it starts with.
   */
  let { id = '', onclose, onmade }: { id?: string; onclose: () => void; onmade?: (id: string) => void } = $props();
  const c = untrack(() => (id ? catOf(id) : null));
  let name = $state(c?.name ?? '');
  let color = $state(c?.color ?? PALETTE[0][0]);
  let usual = $state(!!c?.usual);
  let start = $state(c?.usual?.start ?? '09:00');
  let end = $state(c?.usual?.end ?? '17:00');

  /* Two categories with one name would be joined into one at the next sync, so it isn't allowed. */
  const taken = $derived(name.trim() ? nameTaken(name, id) : undefined);

  function done() {
    if (!name.trim() || taken) return;
    if (id) updateCat(id, { name: name.trim(), color, usual: usual ? { start, end } : undefined });
    else {
      const made = addCat(name, color);
      if (usual) updateCat(made.id, { usual: { start, end } });
      onmade?.(made.id);
    }
    onclose();
  }
</script>

<div class="ed">
  <b class="t">{id ? 'Edit category' : 'New category'}</b>
  <input class="field" placeholder="Name" maxlength="40" bind:value={name} aria-label="Category name" aria-describedby="catTaken" />
  {#if taken}<p class="taken" id="catTaken">You already have {taken.name}.</p>{/if}
  <div class="label">COLOUR</div>
  <div class="pal" role="radiogroup" aria-label="Colour">
    {#each PALETTE as p (p[0])}
      <button type="button" role="radio" aria-checked={color === p[0]} aria-label="Colour {p[0]}" class:on={color === p[0]} style:background={p[0]} style:--ring={p[2]} onclick={() => (color = p[0])}></button>
    {/each}
  </div>
  <label class="toggle"><input type="checkbox" bind:checked={usual} /> Usual time for its events</label>
  {#if usual}
    <div class="times">
      <TimeChip bind:value={start} label="Usual start" />
      <span class="arrow">→</span>
      <TimeChip bind:value={end} label="Usual end" />
    </div>
  {/if}
  <div class="btns">
    <button type="button" class="btn" onclick={onclose}>Cancel</button>
    <button type="button" class="btn dark" disabled={!name.trim() || !!taken} onclick={done}>{id ? 'Save' : 'Make it'}</button>
  </div>
</div>

<style>
  .ed { display: flex; flex-direction: column; gap: 12px; }
  .t { font-size: 18px; font-weight: 800; }
  .field { height: 48px; border: 0; border-radius: 14px; background: var(--bg); padding: 0 14px; font-size: 16px; font-weight: 700; }
  .pal { display: flex; flex-wrap: wrap; gap: 10px; }
  .pal button { width: 36px; height: 36px; border-radius: 50%; border: 0; }
  .pal button.on { box-shadow: 0 0 0 3px var(--card), 0 0 0 5px var(--ring); }
  .toggle { display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 700; }
  .toggle input { width: 20px; height: 20px; accent-color: var(--ink); }
  .times { display: flex; align-items: center; gap: 8px; }
  .arrow { color: var(--faint); }
  .btns { display: flex; gap: 8px; margin-top: 4px; }
  .btn { flex: 1; height: 48px; border: 0; border-radius: 14px; background: var(--bg); font-size: 15px; font-weight: 700; }
  .btn.dark { background: var(--accent); color: var(--accent-ink); }
  .btn:disabled { opacity: 0.5; }
  .taken { margin: -4px 4px 0; font-size: 13px; color: var(--danger); }
</style>
