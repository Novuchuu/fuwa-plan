<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { pushStep } from '@fuwa/core/back.svelte';
  import { canSync, takePairLink } from '@fuwa/core/native';
  import SyncPage from '@fuwa/core/ui/SyncPage.svelte';
  import PairAsk from '@fuwa/core/ui/PairAsk.svelte';
  import { aliveItems } from '../plan';
  import { P, S, liveCats, completeWelcoming, seedStarterPlan, readBackup, restore } from '../store.svelte';
  import { planAppPeers } from '../onboarding';
  import Flower from './Flower.svelte';

  type Mode = 'welcome' | 'fresh' | 'restore' | 'sync';
  let mode = $state<Mode>('welcome');
  let pairLink = $state('');
  let pulling = $state(false);
  let syncMsg = $state('');
  let showEmpty = $state(false);
  let poll: ReturnType<typeof setInterval> | null = null;
  let skipAuto = new Set<string>();

  const sync = $derived(S.sync);
  const peers = $derived(planAppPeers(sync.peers, sync.me));
  const can = canSync();

  const examples = $derived(aliveItems(P.items).length === 0);
  const cats = $derived(liveCats());
  let pop = () => {};

  let restoreMsg = $state('');
  let pending = $state<ReturnType<typeof readBackup> | null>(null);
  let pendingName = $state('');
  let restoreBusy = $state(false);
  let fileIn = $state<HTMLInputElement>();

  function startFresh() {
    seedStarterPlan();
    mode = 'fresh';
  }

  function finishFresh(empty: boolean) {
    completeWelcoming(empty);
    pop();
  }

  async function pickRestore(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    restoreMsg = '';
    pending = null;
    try {
      pending = readBackup(await f.text());
      pendingName = f.name;
    } catch (err) {
      restoreMsg = (err as Error).message;
    }
  }

  async function finishRestore() {
    const data = pending;
    if (!data) return;
    pending = null;
    restoreBusy = true;
    try {
      restore(data);
      completeWelcoming();
    } finally {
      restoreBusy = false;
    }
  }

  async function pull(id: string) {
    if (pulling) return;
    pulling = true;
    syncMsg = '';
    showEmpty = false;
    try {
      const r = await S.syncWith(id);
      if (r === 'done') completeWelcoming();
      else syncMsg = 'Could not sync yet. Try again.';
    } catch (e) {
      syncMsg = (e as Error).message;
    } finally {
      pulling = false;
    }
  }

  function tryPeers() {
    for (const p of planAppPeers(sync.peers, sync.me)) {
      if (skipAuto.has(p.id)) continue;
      skipAuto.add(p.id);
      void pull(p.id);
    }
  }

  async function retryFind() {
    showEmpty = false;
    syncMsg = '';
    await S.refreshPeers();
    if (!planAppPeers(sync.peers, sync.me).length) showEmpty = true;
    else tryPeers();
  }

  function openSync() {
    mode = 'sync';
    showEmpty = false;
    syncMsg = '';
    skipAuto = new Set(planAppPeers(sync.peers, sync.me).map((p) => p.id));
    if (can) void S.refreshPeers();
  }

  onMount(() => {
    const l = takePairLink('fuwaplan');
    if (l) {
      mode = 'sync';
      pairLink = l;
    }
    if (can) {
      void S.refreshPeers().then(() => {
        skipAuto = new Set(planAppPeers(sync.peers, sync.me).map((p) => p.id));
      });
      poll = setInterval(() => {
        void S.refreshPeers().then(tryPeers);
      }, 4000);
    }
  });
  onDestroy(() => {
    pop();
    if (poll) clearInterval(poll);
  });

  $effect(() => {
    if (mode !== 'fresh') return;
    const stay = () => {
      pop = pushStep(stay);
    };
    pop = pushStep(stay);
    return () => pop();
  });
</script>

<PairAsk s={S} bind:link={pairLink} />

<section class="hello" aria-labelledby="helloTitle">
  <div class="hello-card">
    {#if mode === 'welcome'}
      <span class="hello-mark"><Flower size={56} ring={false} /></span>
      <p class="hello-kicker">Fuwa Plan</p>
      <h2 id="helloTitle" class="hello-title">Hello</h2>
      <p class="hello-lead">A soft planner for shifts, gigs, classes and due dates. Your plan stays on your devices. Nothing is uploaded, and there is no account.</p>
      <button type="button" class="hello-go" onclick={startFresh}>Start fresh</button>
      <button type="button" class="hello-quiet" onclick={() => (mode = 'restore')}>Restore a backup</button>
      <button type="button" class="hello-quiet" onclick={openSync}>Sync from my other device</button>
    {:else if mode === 'restore'}
      <button type="button" class="hello-back" onclick={() => (mode = 'welcome')}>‹ Back</button>
      <h2 class="hello-title">Restore a backup</h2>
      <p class="hello-lead">Choose a Fuwa Plan backup file. Your categories and items come back onto this device.</p>
      {#if pending}
        <p class="hello-hint">{pendingName}: {aliveItems(pending.items).length} items, {pending.cats.length} categories</p>
        <div class="hello-row">
          <button type="button" class="hello-quiet" onclick={() => (pending = null)}>Cancel</button>
          <button type="button" class="hello-go" disabled={restoreBusy} onclick={finishRestore}>Restore</button>
        </div>
      {:else}
        <button type="button" class="hello-go" disabled={restoreBusy} onclick={() => fileIn?.click()}>Choose a backup file…</button>
        <input bind:this={fileIn} class="hello-sr" type="file" accept=".json,application/json" tabindex="-1" aria-hidden="true" onchange={pickRestore} />
      {/if}
      {#if restoreMsg}<p class="hello-msg" role="status">{restoreMsg}</p>{/if}
    {:else if mode === 'sync'}
      <button type="button" class="hello-back" onclick={() => (mode = 'welcome')}>‹ Back</button>
      <h2 class="hello-title">Sync from my other device</h2>
      <p class="hello-lead">Pair with a device that already has your plan, on the same Wi‑Fi. Fuwa Plan must be open there too.</p>
      {#if !can}
        <p class="hello-hint">Wi‑Fi sync works in the installed app on your phone and PC, not in the browser preview.</p>
      {:else}
        {#if pulling}<p class="hello-msg" role="status">Getting your plan…</p>{/if}
        {#if peers.length}
          <div class="hello-panel">
            <p class="hello-lab">Fuwa Plan on this Wi‑Fi</p>
            {#each peers as p (p.id)}
              <div class="hello-peer">
                <span aria-hidden="true">{p.kind === 'pc' ? '🖥' : '📱'}</span>
                <span class="hello-peer-name">{p.name}</span>
                <button type="button" class="hello-sync" disabled={pulling || !!sync.busy} onclick={() => pull(p.id)}>Sync</button>
              </div>
            {/each}
          </div>
        {:else if showEmpty}
          <div class="hello-panel">
            <p class="hello-hint">No Fuwa Plan device found yet. Both devices need the same Wi‑Fi, with Fuwa Plan open on the other one.</p>
            <div class="hello-row">
              <button type="button" class="hello-quiet" onclick={retryFind}>Retry</button>
              <button type="button" class="hello-quiet" onclick={() => (mode = 'welcome')}>Back</button>
            </div>
          </div>
        {:else}
          <button type="button" class="hello-quiet hello-edge" onclick={retryFind}>Look for devices</button>
        {/if}
        {#if syncMsg}<p class="hello-msg" role="status">{syncMsg}</p>{/if}
        <div class="hello-sync-wrap">
          <SyncPage s={S} appName="Fuwa Plan" what="Everything syncs: categories, what's planned, notes and settings." />
        </div>
      {/if}
    {:else}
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
        <button type="button" class="hello-go" onclick={() => finishFresh(false)}>Start with these</button>
        <button type="button" class="hello-quiet" onclick={() => finishFresh(true)}>Start empty</button>
      {:else}
        <button type="button" class="hello-go" onclick={() => finishFresh(false)}>Continue</button>
      {/if}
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
  .hello-title { margin: 0; font-size: 22px; font-weight: 800; color: var(--ink); width: 100%; }
  .hello-lead { margin: 0; font-size: 14px; font-weight: 500; line-height: 1.45; color: var(--soft); }
  .hello-cats { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; width: 100%; margin: 0; padding: 0; list-style: none; }
  .hello-cat { display: flex; align-items: center; gap: 6px; max-width: 100%; padding: 6px 10px; border-radius: 999px; background: var(--bg); }
  .hello-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
  .hello-name { font-size: 13px; font-weight: 700; color: var(--ink); }
  .hello-hint { margin: 0; font-size: 13px; font-weight: 500; line-height: 1.4; color: var(--soft); width: 100%; }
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
  .hello-back {
    align-self: flex-start;
    min-height: 44px;
    border: 0;
    background: none;
    color: var(--accent);
    font: inherit;
    font-size: 14px;
    font-weight: 700;
    padding: 0 4px;
  }
  .hello-row { display: flex; gap: 8px; width: 100%; }
  .hello-row .hello-go, .hello-row .hello-quiet { flex: 1; }
  .hello-edge { border: 1px solid color-mix(in srgb, var(--soft) 35%, transparent); }
  .hello-msg { margin: 0; font-size: 14px; font-weight: 600; color: var(--ink); width: 100%; }
  .hello-panel {
    width: 100%;
    padding: 12px;
    border-radius: 16px;
    background: var(--bg);
    display: flex;
    flex-direction: column;
    gap: 8px;
    text-align: left;
  }
  .hello-lab {
    margin: 0 0 4px;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--soft);
  }
  .hello-peer {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    border-top: 1px solid color-mix(in srgb, var(--soft) 25%, transparent);
    padding-top: 6px;
  }
  .hello-peer:first-of-type { border-top: 0; padding-top: 0; }
  .hello-peer-name { flex: 1; font-size: 14px; font-weight: 700; color: var(--ink); }
  .hello-sync {
    min-height: 36px;
    padding: 0 14px;
    border: 0;
    border-radius: 12px;
    background: var(--accent);
    color: var(--accent-ink);
    font-size: 13px;
    font-weight: 800;
  }
  .hello-sync-wrap { width: 100%; text-align: left; }
  .hello-sync-wrap :global(.fsync h3:first-child) { margin-top: 0; }
  .hello-sr {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
</style>