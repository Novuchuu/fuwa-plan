<script lang="ts">
  import { onMount } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import { pushStep } from '@fuwa/core/back.svelte';
  import { P, save } from '../store.svelte';
  import { NEWS } from '../whatsNew';
  import Flower from './Flower.svelte';

  /*
   * "What's new": the same card as Fuwa Focus's and Fuwa Note's, with the flower. One change per card, dots,
   * Skip / Next. Shown once per device after an update (+page.svelte decides when); closing it in any way marks it
   * seen.
   */
  let { onclose }: { onclose: () => void } = $props();
  const items = NEWS[0].items;
  let i = $state(0);
  const item = $derived(items[i]);
  const last = $derived(i === items.length - 1);
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  let done = () => {};
  /* The phone's back gesture closes it too. */
  onMount(() => {
    done = pushStep(() => close(false));
  });

  function close(fromButton = true) {
    P.device.news = NEWS[0].v;
    save();
    if (fromButton) done();
    onclose();
  }
  function next() {
    if (last) close();
    else i++;
  }
  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') next();
    else if (e.key === 'ArrowLeft' && i > 0) i--;
  }
</script>

<svelte:window onkeydown={onkey} />

<div class="dim" transition:fade={{ duration: reduce ? 0 : 160 }}></div>
<div class="wn" role="dialog" aria-modal="true" aria-labelledby="wnTitle" transition:scale={{ duration: reduce ? 0 : 180, start: 0.96 }}>
  <span class="kicker">New in {NEWS[0].v} · {i + 1} of {items.length}</span>
  <div class="pic">
    <span class="flower"><Flower size={64} ring={false} /></span>
    <span class="badge" aria-hidden="true">{item.icon}</span>
  </div>
  {#key i}
    <div class="body" in:fade={{ duration: reduce ? 0 : 140 }}>
      <h2 id="wnTitle">{item.title}</h2>
      <p>{item.text}</p>
    </div>
  {/key}
  <div class="dots" aria-hidden="true">
    {#each items as _, k (k)}<i class:on={k === i}></i>{/each}
  </div>
  <div class="row">
    {#if last}
      <button type="button" class="btn dark" onclick={() => close()}>Lovely!</button>
    {:else}
      <button type="button" class="btn" onclick={() => close()}>Skip</button>
      <button type="button" class="btn dark" onclick={next}>Next</button>
    {/if}
  </div>
</div>

<style>
  .dim { position: fixed; inset: 0; z-index: 60; background: rgba(59, 55, 68, 0.35); }
  .wn {
    position: fixed; left: 50%; top: 50%; z-index: 61; transform: translate(-50%, -50%);
    width: min(342px, calc(100vw - 48px));
    display: grid; justify-items: center; gap: 12px; padding: 22px; border-radius: 24px;
    background: var(--card); color: var(--ink); text-align: center; box-shadow: 0 10px 30px rgba(59, 55, 68, 0.2);
  }
  .kicker { font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: var(--soft); }
  .pic { position: relative; }
  .flower { width: 110px; height: 110px; border-radius: 50%; background: var(--accent-soft); display: grid; place-items: center; }
  .badge {
    position: absolute; right: -6px; bottom: -2px; width: 44px; height: 44px; border-radius: 14px;
    background: var(--card); box-shadow: var(--shadow); display: grid; place-items: center; font-size: 1.35rem;
  }
  .body { display: grid; gap: 6px; min-height: 5.5em; align-content: start; }
  h2 { margin: 0; font-size: 18px; font-weight: 800; }
  p { margin: 0; font-size: 14px; color: var(--soft); }
  .dots { display: flex; gap: 6px; }
  .dots i { width: 8px; height: 8px; border-radius: 9px; background: var(--rule-strong); transition: width 0.2s, background 0.2s; }
  .dots i.on { width: 18px; background: var(--rose); }
  .row { display: flex; gap: 10px; width: 100%; }
  .btn { flex: 1; height: 48px; border: 0; border-radius: 14px; background: var(--bg); font-size: 15px; font-weight: 700; }
  .btn.dark { background: var(--ink); color: #fbf8f4; }
  @media (prefers-reduced-motion: reduce) { .dots i { transition: none; } }
</style>
