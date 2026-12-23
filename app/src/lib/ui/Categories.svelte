<script lang="ts">
  import { press } from '@fuwa/core/hold.svelte';
  import { catStats, type CatStat } from '../days';
  import { P, liveCats, tonesOf, updateCat } from '../store.svelte';
  import { nav, toast } from '../nav.svelte';
  import { period, periodRange } from '../period.svelte';
  import { hoursLabel } from '../fmt';
  import Icon from './Icon.svelte';
  import Flag from './Flag.svelte';

  /*
   * Categories: how the time splits over two weeks (or the next 4 weeks) as one bar, a quiet line of totals, then each
   * category (hours when it has events). Tap one for its sheet; hold for Edit and Archive.
   */
  let { onedit }: { onedit: (id: string) => void } = $props();
  const range = $derived(periodRange());
  const stats = $derived(catStats(P, liveCats(), range.from, range.to));
  const timed = $derived(stats.filter((s) => s.minutes > 0));
  const total = $derived(timed.reduce((n, s) => n + s.minutes, 0));
  const sum = (k: keyof Omit<CatStat, 'cat'>) => stats.reduce((n, s) => n + s[k], 0);

  function right(s: CatStat): string {
    if (s.minutes) return hoursLabel(s.minutes);
    if (s.due) return `${s.due} due`;
    if (s.starts && s.ends) return `${s.starts + s.ends} · start/end`;
    if (s.starts) return `${s.starts} start${s.starts > 1 ? 's' : ''}`;
    if (s.ends) return `${s.ends} end${s.ends > 1 ? 's' : ''}`;
    if (s.allDay) return `${s.allDay} day${s.allDay > 1 ? 's' : ''}`;
    return '';
  }
  function archive(id: string, name: string) {
    updateCat(id, { archived: true });
    toast(`${name} archived`, () => updateCat(id, { archived: false }));
  }
</script>

<section class="sum">
  <div class="top">
    <span class="nav">
      <button type="button" aria-label="Earlier" onclick={() => period.shift--}><Icon name="left" size={16} color="var(--faint)" /></button>
      <b>{range.label}</b>
      <button type="button" aria-label="Later" onclick={() => period.shift++}><Icon name="right" size={16} color="var(--faint)" /></button>
    </span>
    <span class="mode" role="group" aria-label="Count over">
      <button type="button" class:on={period.mode === '2w'} onclick={() => ((period.mode = '2w'), (period.shift = 0))}>2 weeks</button>
      <button type="button" class:on={period.mode === '4w'} onclick={() => ((period.mode = '4w'), (period.shift = 0))}>4 weeks</button>
    </span>
  </div>
  <div class="split" aria-label="Time by category">
    {#each timed as s (s.cat.id)}<i style:flex-grow={s.minutes} style:background={tonesOf(s.cat.id).color} title="{s.cat.name} {hoursLabel(s.minutes)}"></i>{/each}
    {#if !total}<i class="empty"></i>{/if}
  </div>
  <div class="totals">
    <span><i class="sq"></i><b>{sum('events')}</b> events</span>·
    <span><i class="ring"></i><b>{sum('due')}</b> due</span>·
    <span><Flag kind="start" color="var(--faint)" size={11} /><b>{sum('starts')}</b> starts</span>·
    <span><Flag kind="end" color="var(--faint)" size={11} /><b>{sum('ends')}</b> ends</span>
  </div>
</section>

<section class="list">
  {#each stats as s (s.cat.id)}
    {@const t = tonesOf(s.cat.id)}
    <div class="cat" use:press={{ tap: () => (nav.catSheet = s.cat.id), items: () => [{ icon: '✎', label: 'Edit', run: () => onedit(s.cat.id) }, { icon: '⌂', label: 'Archive', run: () => archive(s.cat.id, s.cat.name) }], label: s.cat.name }} role="button" tabindex="0">
      <span class="dot" style:background={t.color}></span>
      <span class="name">{s.cat.name}</span>
      <span class="right" style:color={t.ink}>{right(s)}</span>
      <Icon name="right" size={16} color="var(--dash)" />
    </div>
  {/each}
  {#if !stats.length}<p class="none">No categories yet. Make one when you add something (+).</p>{/if}
</section>

<style>
  .sum { background: var(--card); border-radius: 18px; padding: 12px 14px; display: flex; flex-direction: column; gap: 12px; }
  .top { display: flex; align-items: center; justify-content: space-between; }
  .nav { display: flex; align-items: center; gap: 4px; font-size: 14px; }
  .nav button { width: 26px; height: 26px; border: 0; background: none; display: grid; place-items: center; padding: 0; }
  .mode { display: flex; gap: 2px; padding: 3px; border-radius: 12px; background: var(--bg); }
  .mode button { height: 24px; padding: 0 10px; border: 0; border-radius: 9px; background: transparent; font-size: 11px; font-weight: 700; color: var(--faint); }
  .mode button.on { background: var(--card); color: var(--ink); box-shadow: 0 1px 3px rgba(59, 55, 68, 0.1); }
  .split { display: flex; gap: 3px; height: 14px; }
  .split i { flex-basis: 0; border-radius: 7px; min-width: 6px; }
  .split i.empty { flex-grow: 1; background: var(--track); }
  .totals { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 12px; color: var(--faint); }
  .totals span { display: flex; align-items: center; gap: 4px; }
  .totals b { color: var(--ink); }
  .sq { width: 10px; height: 10px; border-radius: 3px; background: var(--faint); display: inline-block; }
  .ring { width: 10px; height: 10px; border-radius: 50%; border: 2px solid var(--faint); display: inline-block; }
  .list { background: var(--card); border-radius: 18px; overflow: hidden; }
  .cat { display: flex; align-items: center; gap: 12px; height: 47px; padding: 0 14px 0 18px; border-top: 1px solid var(--rule); }
  .cat:first-child { border-top: 0; }
  .dot { width: 12px; height: 12px; border-radius: 50%; }
  .name { flex: 1; min-width: 0; font-size: 15px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .right { font-size: 13px; font-weight: 800; }
  .none { margin: 0; padding: 16px; font-size: 14px; color: var(--soft); }
</style>
