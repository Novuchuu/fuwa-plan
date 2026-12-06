<script lang="ts">
  import { onMount } from 'svelte';
  import { pushStep } from '@fuwa/core/back.svelte';
  import { aliveItems } from '../plan';
  import { P, liveCats, save } from '../store.svelte';
  import Flower from './Flower.svelte';

  /*
   * The first screen on a new install. The example categories are already here; this says what they are
   * and lets them stay or go. It does not show again on a device that already has a plan.
   */
  const examples = $derived(aliveItems(P.items).length === 0);
  const cats = $derived(liveCats());
  let pop = () => {};

  onMount(() => {
    const stay = () => {
      pop = pushStep(stay);
    };
    pop = pushStep(stay);
    return () => pop();
  });

  function finish(empty: boolean) {
    if (empty && aliveItems(P.items).length === 0) P.cats = [];
    P.device.welcomed = true;
    save();
    pop();
  }
</script>

<section class="hello" aria-labelledby="helloTitle">
  <div class="hello-card">
    <span class="hello-mark"><Flower size={56} ring={false} /></span>
    <p class="hello-kicker">Fuwa Plan</p>
    <h2 id="helloTitle" class="hello-title">Hello</h2>
    <p class="hello-lead">A soft planner for shifts, gigs, classes and due dates. It stays on this device.</p>
    {#if examples && cats.length}
      <ul class="hello-cats">
        {#each cats as c (c.id)}
          <li class="hello-cat"><span class="hello-dot" style:background={c.color}></span><span class="hello-name">{c.name}</span></li>
        {/each}
      </ul>
      <p class="hello-hint">These are examples. Rename any of them, or archive the ones you don't need.</p>
      <button type="button" class="hello-go" onclick={() => finish(false)}>Start with these</button>
      <button type="button" class="hello-quiet" onclick={() => finish(true)}>Start empty</button>
    {:else}
      <button type="button" class="hello-go" onclick={() => finish(false)}>Continue</button>
    {/if}
  </div>
</section>

<style>
  .hello {
    flex: 1;
    overflow: auto;
    display: flex;
    justify-content: center;
    padding: calc(28px + env(safe-area-inset-top, 0px)) 16px calc(28px + env(safe-area-inset-bottom, 0px));
    background: var(--bg);
    color: var(--ink);
  }
  .hello-card {
    width: min(360px, 100%);
    align-self: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 22px 18px 18px;
    border-radius: 24px;
    background: var(--card);
    box-shadow: var(--shadow);
    text-align: center;
  }
  .hello-mark {
    width: 96px;
    height: 96px;
    border-radius: 50%;
    background: var(--accent-soft);
    display: grid;
    place-items: center;
  }
  .hello-kicker { margin: 0; font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: var(--soft); }
  .hello-title { margin: 0; font-size: 22px; font-weight: 800; color: var(--ink); }
  .hello-lead { margin: 0; font-size: 14px; font-weight: 500; line-height: 1.45; color: var(--soft); }
  .hello-cats { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; width: 100%; margin: 0; padding: 0; list-style: none; }
  .hello-cat { display: flex; align-items: center; gap: 6px; max-width: 100%; padding: 6px 10px; border-radius: 999px; background: var(--bg); }
  .hello-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
  .hello-name { font-size: 13px; font-weight: 700; color: var(--ink); }
  .hello-hint { margin: 0; font-size: 13px; font-weight: 500; line-height: 1.4; color: var(--soft); }
  .hello-go, .hello-quiet {
    width: 100%;
    height: 48px;
    border: 0;
    border-radius: 14px;
    font-size: 15px;
    font-weight: 800;
  }
  .hello-go { background: var(--accent); color: var(--accent-ink); }
  .hello-quiet { background: var(--bg); color: var(--soft); }
</style>
