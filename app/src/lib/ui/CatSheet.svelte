<script lang="ts">
  import { press } from '@fuwa/core/hold.svelte';
  import { addDays, clock, daysBetween, weekStartOf, monthLong, type Day } from '@fuwa/core/dates';
  import { catEntries, catStats, rangeLabel, type Entry } from '../days';
  import { P, ui, catOf, tonesOf } from '../store.svelte';
  import { openDetail, quickActions } from '../nav.svelte';
  import { period, periodRange } from '../period.svelte';
  import { dateShort, timeRange } from '../fmt';
  import Icon from './Icon.svelte';
  import Flag from './Flag.svelte';
  import Sparkle from './Sparkle.svelte';

  /*
   * One category: how many events, things due and starts/ends in the period (‹ › for another), then everything
   * in it from the period's start on, overdue first, grouped by week and later by month. It keeps going as you
   * scroll.
   */
  let { id, onedit }: { id: string; onedit: (id: string) => void } = $props();
  const cat = $derived(catOf(id));
  const t = $derived(tonesOf(id));
  const range = $derived(periodRange());
  const st = $derived(catStats(P, [cat], range.from, range.to)[0]);
  const entries = $derived(catEntries(P.items, id, range.from, ui.now));
  let shown = $state(60);
  let more = $state<HTMLElement>();
  $effect(() => {
    if (!more) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && (shown += 60), { rootMargin: '300px' });
    io.observe(more);
    return () => io.disconnect();
  });

  function groupOf(day: Day): string {
    const w0 = weekStartOf(ui.today, P.settings.weekStart);
    const w = weekStartOf(day, P.settings.weekStart);
    const k = daysBetween(w0, w) / 7;
    if (k < 0) return 'EARLIER';
    if (k === 0) return 'THIS WEEK';
    if (k === 1) return 'NEXT WEEK';
    if (k < 6) return rangeLabel(w, addDays(w, 6)).toUpperCase();
    return monthLong(day).toUpperCase() + (day.slice(0, 4) !== ui.today.slice(0, 4) ? ' ' + day.slice(0, 4) : '');
  }
  const groups = $derived.by(() => {
    const out: { label: string; list: Entry[] }[] = [];
    for (const e of entries.later.slice(0, shown)) {
      const g = groupOf(e.day);
      const last = out[out.length - 1];
      if (last?.label === g) last.list.push(e);
      else out.push({ label: g, list: [e] });
    }
    return out;
  });
  function title(e: Entry): string {
    const it = e.item;
    if (e.what === 'due') return it.at && it.at !== '23:59' ? `${it.title} · ${clock(it.at, true)}` : it.title;
    if (e.what === 'moment') return `${it.title} · ${clock(it.start ?? '09:00', true)}`;
    if (e.what === 'event') return `${it.title} · ${timeRange(it.start ?? '09:00', it.end ?? '10:00')}`;
    if (e.what === 'start') return `${it.title} starts`;
    if (e.what === 'end') return `${it.title} ends`;
    return `${it.title} · all day`;
  }
</script>

{#snippet line(e: Entry, over: boolean)}
  <div class="row" class:done={!!e.item.done} use:press={{ tap: () => openDetail(e.item), items: () => quickActions(e.item), label: e.item.title }} role="button" tabindex="0">
    <span class="ic">
      {#if e.what === 'due'}<i class="ring" style:border-color={over ? 'var(--red)' : t.color}></i>
      {:else if e.what === 'event'}<i class="sq" style:background={t.color}></i>
      {:else if e.what === 'moment'}<Sparkle color={t.ink} size={13} />
      {:else if e.what === 'allday'}<i class="pill" style:background={t.color}></i>
      {:else}<Flag kind={e.what} color={t.ink} size={13} />{/if}
    </span>
    <span class="day">{dateShort(e.day, ui.today)}</span>
    <span class="what">{title(e)}</span>
  </div>
{/snippet}

<div class="head">
  <span class="dot" style:background={t.color}></span>
  <b class="name">{cat.name}</b>
  <button type="button" class="edit" onclick={() => onedit(id)}>Edit</button>
</div>
<div class="per">
  <button type="button" aria-label="Earlier" onclick={() => period.shift--}><Icon name="left" size={14} color="var(--faint)" /></button>
  <span>{range.label}</span>
  <button type="button" aria-label="Later" onclick={() => period.shift++}><Icon name="right" size={14} color="var(--faint)" /></button>
</div>
<div class="tiles">
  <div class="tile" class:zero={!st.events}><span><i class="sq" style:background={t.color}></i>Events</span><b>{st.events}</b></div>
  <div class="tile" class:zero={!st.due}><span><i class="ring" style:border-color={t.color}></i>Due</span><b>{st.due}</b></div>
  <div class="tile" class:zero={!(st.starts + st.ends + st.allDay)}><span><Flag kind="start" color={t.ink} size={12} />Start &amp; end</span><b>{st.starts + st.ends + st.allDay}</b></div>
</div>

{#if entries.overdue.length}
  <div class="g red">OVERDUE</div>
  {#each entries.overdue as e (e.item.id + e.what)}{@render line(e, true)}{/each}
{/if}
{#each groups as g (g.label)}
  <div class="g">{g.label}</div>
  {#each g.list as e (e.item.id + e.what)}{@render line(e, false)}{/each}
{/each}
{#if !entries.overdue.length && !entries.later.length}<p class="none">Nothing here from {range.label.split(' – ')[0]} on.</p>{/if}
{#if shown < entries.later.length}<div bind:this={more} class="more"></div>{/if}

<style>
  .head { display: flex; align-items: center; gap: 10px; }
  .dot { width: 14px; height: 14px; border-radius: 50%; }
  .name { flex: 1; font-size: 20px; font-weight: 800; }
  .edit { border: 0; background: var(--bg); height: 32px; padding: 0 12px; border-radius: 16px; font-size: 13px; font-weight: 800; }
  .per { display: flex; align-items: center; gap: 4px; margin: 6px 0 12px; font-size: 13px; font-weight: 700; color: var(--soft); }
  .per button { width: 24px; height: 24px; border: 0; background: none; display: grid; place-items: center; padding: 0; }
  .tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; }
  .tile { background: var(--bg); border-radius: 14px; padding: 10px 12px; display: flex; flex-direction: column; gap: 4px; }
  .tile span { display: flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; color: var(--soft); }
  .tile b { font-size: 24px; font-weight: 800; }
  .tile.zero { opacity: 0.45; }
  .g { margin: 10px 0 2px; font-size: 10px; font-weight: 800; letter-spacing: 1px; color: var(--faint); }
  .g.red { color: var(--red); }
  .row { display: flex; align-items: center; gap: 12px; min-height: 36px; }
  .row.done { opacity: 0.5; }
  .ic { width: 16px; display: grid; place-items: center; }
  .ring { width: 13px; height: 13px; border-radius: 50%; border: 2px solid; display: block; }
  .sq { width: 11px; height: 11px; border-radius: 3px; display: block; }
  .pill { width: 14px; height: 7px; border-radius: 4px; display: block; }
  .day { width: 82px; flex-shrink: 0; white-space: nowrap; font-size: 12px; font-weight: 700; color: var(--soft); }
  .what { flex: 1; min-width: 0; font-size: 14px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .none { font-size: 14px; color: var(--soft); }
  .more { height: 1px; }
</style>
