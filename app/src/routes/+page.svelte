<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import HoldMenu from '@fuwa/core/ui/HoldMenu.svelte';
  import Sheet from '@fuwa/core/ui/Sheet.svelte';
  import PairAsk from '@fuwa/core/ui/PairAsk.svelte';
  import SyncToast from '@fuwa/core/ui/SyncToast.svelte';
  import UpdateBanner from '@fuwa/core/ui/UpdateBanner.svelte';
  import { appDrawn, takePairLink } from '@fuwa/core/native';
  import { P, S, ui, load, save, startClock, saver, itemOf, groupOf, catOf } from '$lib/store.svelte';
  import { indexDays, dayView } from '$lib/days';
  import { nav, removeIds } from '$lib/nav.svelte';
  import { rescheduleSoon, startDesktopReminders } from '$lib/reminders';
  import { pushWidgets } from '$lib/widgets';
  import TopBar from '$lib/ui/TopBar.svelte';
  import Home from '$lib/ui/Home.svelte';
  import Month from '$lib/ui/Month.svelte';
  import Categories from '$lib/ui/Categories.svelte';
  import CatSheet from '$lib/ui/CatSheet.svelte';
  import CatEditor from '$lib/ui/CatEditor.svelte';
  import Settings from '$lib/ui/Settings.svelte';
  import Editor from '$lib/ui/Editor.svelte';
  import Details from '$lib/ui/Details.svelte';
  import DayCard from '$lib/ui/DayCard.svelte';
  import Toast from '$lib/ui/Toast.svelte';
  import WhatsNew from '$lib/ui/WhatsNew.svelte';
  import Hello from '$lib/ui/Hello.svelte';
  import ImportSheet from '$lib/ui/ImportSheet.svelte';
  import { NEWS_VERSION } from '$lib/whatsNew';
  import { inbox } from '$lib/inbox.svelte';
  import { takeOpened } from '$lib/opened';
  import { startPlanHub } from '$lib/hubRun';

  let scroller = $state<HTMLElement>();
  let home = $state<ReturnType<typeof Home>>();
  let pairLink = $state('');
  let editCat = $state('');
  let newsClosed = $state(false);

  const detailItem = $derived(nav.detail ? itemOf(nav.detail) : undefined);
  const deleting = $derived(nav.askDelete ? itemOf(nav.askDelete) : undefined);
  const deletingGroup = $derived(deleting ? groupOf(deleting) : []);

  let planServices = $state(false);
  let syncHostStop = $state<(() => void) | undefined>();

  $effect(() => {
    if (!ui.loaded || !P.device.welcomed || planServices) return;
    planServices = true;
    const stopHub = startPlanHub();
    return () => {
      planServices = false;
      stopHub();
    };
  });

  onMount(() => {
    const stops: (() => void)[] = [];
    (async () => {
      await load();
      requestAnimationFrame(() => appDrawn());
      stops.push(startClock());
      syncHostStop = await S.startSyncHost();
    })();
    const checkLink = () => {
      const l = takePairLink('fuwaplan');
      if (l) pairLink = l;
      /* A calendar file or an "Add to calendar" intent. Left alone while one is already on screen. */
      if (ui.loaded && P.device.welcomed && !inbox.offer) void takeOpened();
    };
    checkLink();
    const t = setInterval(() => document.visibilityState === 'visible' && checkLink(), 1500);
    /* Going to the background: save, and give the widgets today's picture (the day may have changed). */
    const away = () => {
      if (document.visibilityState !== 'hidden') return;
      if (P.device.welcomed) pushWidgets();
      saver.saveNow();
    };
    document.addEventListener('visibilitychange', away);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', away);
      stops.forEach((f) => f());
      syncHostStop?.();
    };
  });

  /* A new screen starts at its top (Coming up starts at today). */
  $effect(() => {
    void nav.view;
    if (nav.view !== 'home') scroller?.scrollTo({ top: 0 });
  });

  $effect(() => {
    if (!ui.loaded || !P.device.welcomed || planServices) return;
    planServices = true;
    const stops: (() => void)[] = [];
    void (async () => {
      if (!inbox.offer) await takeOpened();
      stops.push(startDesktopReminders(), saver.onChange(rescheduleSoon), saver.onChange(pushWidgets));
      rescheduleSoon();
      pushWidgets();
      stops.push(S.startAutoSync());
      const quiet = async () => {
        await S.refreshPeers();
        for (const p of S.sync.peers) {
          try {
            await S.syncWith(p.id);
          } catch {
            /* The history keeps the failure. There is no notification. */
          }
        }
      };
      const bg = (globalThis as { FuwaBackground?: { due(): boolean; takeDue(): boolean } }).FuwaBackground;
      let dueBusy = false;
      const onDue = async () => {
        if (dueBusy) return;
        let claimed = false;
        try {
          claimed = bg?.takeDue() === true;
        } catch {
          return;
        }
        if (!claimed) return;
        dueBusy = true;
        try {
          await quiet();
        } finally {
          dueBusy = false;
        }
      };
      const onDueEvent = () => void onDue();
      window.addEventListener('fuwa-background-due', onDueEvent);
      stops.push(() => window.removeEventListener('fuwa-background-due', onDueEvent));
      if (bg?.due()) void onDue();
    })();
    return () => {
      planServices = false;
      stops.forEach((f) => f());
    };
  });
</script>

<svelte:head><meta name="color-scheme" content="light" /></svelte:head>

<div class="app">
  {#if !ui.loaded}
    <div class="loading" aria-busy="true"></div>
  {:else if !P.device.welcomed}
    <Hello />
  {:else}
  <div class="topbar"><TopBar onhome={() => home?.toToday()} /></div>
  <!-- "has a newer version" when this device or a paired one is out of date (the same card as Fuwa Focus and Fuwa Note). -->
  <div class="banner"><UpdateBanner s={S} seen={P.device.seen} onseen={(v) => { P.device.seen = v; save(); }} save={() => saver.saveNow()} /></div>
  <main class="scroll" bind:this={scroller}>
    {#if ui.loadError}
      <div class="err"><b>Your plan couldn't be opened.</b><p>{ui.loadError}</p><p>Nothing was changed. Restore a backup from Settings, or close and open the app again.</p></div>
    {:else if nav.view === 'home'}
      {#key ui.today}<Home bind:this={home} {scroller} />{/key}
    {:else if nav.view === 'month'}
      <Month />
    {:else if nav.view === 'cats'}
      <div class="stack"><Categories onedit={(id) => (editCat = id)} /></div>
    {:else}
      <Settings />
    {/if}
  </main>
  {/if}
</div>

{#if nav.editor}{#key nav.editor}<Editor open={nav.editor} />{/key}{/if}

<Sheet open={!!detailItem} onclose={() => (nav.detail = '')} label={detailItem?.title ?? ''}>
  {#if detailItem}<Details item={detailItem} />{/if}
</Sheet>

<Sheet open={!!nav.daySheet} onclose={() => (nav.daySheet = '')} label="Day">
  {#if nav.daySheet}<DayCard view={dayView(nav.daySheet, indexDays(P.items), P.settings)} past={nav.daySheet < ui.today} />{/if}
</Sheet>

<Sheet open={!!nav.catSheet} onclose={() => (nav.catSheet = '')} label={nav.catSheet ? catOf(nav.catSheet).name : ''} tall>
  {#if nav.catSheet}<CatSheet id={nav.catSheet} onedit={(id) => (editCat = id)} />{/if}
</Sheet>

<Sheet open={!!editCat} onclose={() => (editCat = '')} label="Edit category">
  {#if editCat}<CatEditor id={editCat} onclose={() => (editCat = '')} />{/if}
</Sheet>

{#if deleting}
  <div class="askBack" role="presentation">
    <div class="askBox" role="alertdialog" aria-modal="true" aria-labelledby="delT">
      <b id="delT">Delete {deleting.title}?</b>
      <p>It's also on {deletingGroup.length - 1} other day{deletingGroup.length > 2 ? 's' : ''}.</p>
      <button type="button" class="btn dark" onclick={() => { const d = deleting; nav.askDelete = ''; if (d) removeIds([d.id], d.title); }}>Just this one</button>
      <button type="button" class="btn red" onclick={() => { const ids = deletingGroup.map((x) => x.id); const title = deleting?.title ?? ''; nav.askDelete = ''; removeIds(ids, title); }}>All {deletingGroup.length}</button>
      <button type="button" class="btn plain" onclick={() => (nav.askDelete = '')}>Keep</button>
    </div>
  </div>
{/if}

<HoldMenu />
{#if ui.loaded && P.device.welcomed && NEWS_VERSION && P.device.news !== NEWS_VERSION && !newsClosed && !pairLink && !inbox.offer}
  <WhatsNew onclose={() => (newsClosed = true)} />
{/if}

{#if inbox.offer}
  {#key inbox.offer}<ImportSheet offer={inbox.offer} />{/key}
{/if}

{#if P.device.welcomed}<PairAsk s={S} bind:link={pairLink} />{/if}
<SyncToast s={S} />
<Toast />

<style>
  .app { height: 100dvh; display: flex; flex-direction: column; max-width: 560px; margin: 0 auto; }
  .topbar { flex-shrink: 0; padding: calc(14px + env(safe-area-inset-top, 0px)) 18px 8px; background: var(--bg); }
  .scroll { position: relative; flex: 1; overflow-y: auto; overflow-anchor: none; overscroll-behavior: contain; padding: 4px 18px calc(24px + env(safe-area-inset-bottom, 0px)); }
  .banner { flex-shrink: 0; padding: 0 18px 8px; }
  .banner:empty { display: none; }
  .stack { display: flex; flex-direction: column; gap: 10px; }
  .loading { height: 60vh; }
  .err { background: var(--card); border-radius: 18px; padding: 16px; }
  .err p { color: var(--soft); font-size: 14px; }
  .askBack { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: 30px; background: rgba(59, 55, 68, 0.35); }
  .askBox { width: min(330px, 100%); display: flex; flex-direction: column; gap: 10px; padding: 20px; border-radius: 24px; background: var(--card); box-shadow: 0 10px 30px rgba(59, 55, 68, 0.2); }
  .askBox b { font-size: 18px; font-weight: 800; }
  .askBox p { margin: 0 0 4px; font-size: 14px; color: var(--soft); }
  .btn { height: 48px; border: 0; border-radius: 14px; background: var(--bg); font-size: 15px; font-weight: 700; }
  .btn.dark { background: var(--accent); color: var(--accent-ink); }
  .btn.red { background: color-mix(in srgb, var(--danger) 14%, var(--card-solid)); color: var(--danger); }
  .btn.plain { background: none; color: var(--faint); font-size: 14px; }
</style>
