<script lang="ts">
    import { untrack } from 'svelte';
  import { UNITS, type Reminder, type Repeat, type Unit } from '../plan';
  import { reminderText, repeatText } from '../fmt';
  import Icon from './Icon.svelte';
  import TimeChip from './TimeChip.svelte';

  /*
   * REMIND ME: pick a unit (minutes … months), tap a number (or … for another), then +. Days and longer go off
   * at a time of day (9:00 AM unless changed). Made reminders are listed under it, each with ✕.
   * Start & end items (`span`) also get "While it runs": pick weekdays, every week or every other week, and a time,
   * and it goes off on those days until the item ends.
   */
  let {
    list = $bindable([] as Reminder[]),
    every = $bindable([] as Repeat[]),
    unit: startUnit = 'days' as Unit,
    span = false,
    firstDay = 1,
    weekStart = 0
  }: { list?: Reminder[]; every?: Repeat[]; unit?: Unit; span?: boolean; firstDay?: number; weekStart?: 0 | 1 } = $props();

  /* While it runs: which weekdays (0 = Sunday), how often, and when. */
  let mode = $state<'before' | 'while'>('before');
  let wdays = $state<number[]>([untrack(() => firstDay)]);
  let weeks = $state<1 | 2>(1);
  let wAt = $state('09:00');
  const LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const week = $derived(Array.from({ length: 7 }, (_, i) => (i + weekStart) % 7));
  const pending = $derived<Repeat>({ days: [...wdays].sort(), weeks, at: wAt || '09:00' });
  function toggleDay(d: number) {
    wdays = wdays.includes(d) ? wdays.filter((x) => x !== d) : [...wdays, d];
  }
  function addRepeat() {
    if (!wdays.length) return;
    const r = $state.snapshot(pending) as Repeat;
    if (every.some((x) => JSON.stringify(x) === JSON.stringify(r))) return;
    every = [...every, r];
  }

  const PICKS: Record<Unit, number[]> = { minutes: [5, 10, 15, 30, 45], hours: [1, 2, 3, 6, 12], days: [1, 2, 3, 5, 7], weeks: [1, 2, 3, 4], months: [1, 2, 3, 6] };
  const FIRST: Record<Unit, number> = { minutes: 30, hours: 1, days: 1, weeks: 1, months: 1 };
  const SING: Record<Unit, string> = { minutes: 'minute', hours: 'hour', days: 'day', weeks: 'week', months: 'month' };

  let unit = $state<Unit>(untrack(() => startUnit));
  let n = $state(FIRST[untrack(() => startUnit)]);
  let at = $state('09:00');
  let other = $state(false);
  let otherText = $state('');

  const withAt = $derived(unit === 'days' || unit === 'weeks' || unit === 'months');
  const word = $derived(n === 1 ? SING[unit] : unit);

  function pickUnit(u: Unit) {
    unit = u;
    n = FIRST[u];
    other = false;
  }
  function add() {
    const r: Reminder = withAt ? { n, unit, at } : { n, unit };
    if (list.some((x) => x.n === r.n && x.unit === r.unit && (x.at ?? '') === (r.at ?? ''))) return;
    list = [...list, r];
  }
</script>

<div class="label">REMIND ME</div>
<div class="box">
  {#if span}
    <div class="tabs" role="tablist" aria-label="When">
      <button type="button" role="tab" aria-selected={mode === 'before'} class:on={mode === 'before'} onclick={() => (mode = 'before')}>Before it starts</button>
      <button type="button" role="tab" aria-selected={mode === 'while'} class:on={mode === 'while'} onclick={() => (mode = 'while')}>While it runs</button>
    </div>
  {/if}
  {#if span && mode === 'while'}
  <div class="week" role="group" aria-label="Days">
    {#each week as d (d)}
      <button type="button" class:on={wdays.includes(d)} aria-pressed={wdays.includes(d)} aria-label={NAME[d]} onclick={() => toggleDay(d)}>{LETTER[d]}</button>
    {/each}
  </div>
  <div class="picks">
    <button type="button" class="soft" class:on={weeks === 1} aria-pressed={weeks === 1} onclick={() => (weeks = 1)}>Every week</button>
    <button type="button" class="soft" class:on={weeks === 2} aria-pressed={weeks === 2} onclick={() => (weeks = 2)}>Every 2 weeks</button>
  </div>
  <div class="line">
    <Icon name="bell" size={16} color="var(--soft)" />
    <span>{wdays.length ? repeatText(pending, weekStart).replace(/ at .*$/, '') : 'Pick days'} at</span>
    <TimeChip bind:value={wAt} label="Remind at" />
    <button type="button" class="add" aria-label="Add reminder" disabled={!wdays.length} onclick={addRepeat}><Icon name="plus" size={18} width={2.4} /></button>
  </div>
  {:else}
  <div class="tabs" role="tablist" aria-label="Unit">
    {#each UNITS as u (u)}
      <button type="button" role="tab" aria-selected={unit === u} class:on={unit === u} onclick={() => pickUnit(u)}>{u}</button>
    {/each}
  </div>
  <div class="picks">
    {#each PICKS[unit] as p (p)}
      <button type="button" class:on={!other && n === p} aria-pressed={!other && n === p} onclick={() => ((n = p), (other = false))}>{p}</button>
    {/each}
    {#if other}
      <input class="other" type="text" inputmode="numeric" maxlength="3" placeholder="#" aria-label="How many {unit}" bind:value={otherText} oninput={() => { otherText = otherText.replace(/\D/g, ''); const v = parseInt(otherText, 10); if (v > 0) n = Math.min(999, v); }} />
    {:else}
      <button type="button" class="more" aria-label="Another number" onclick={() => ((other = true), (otherText = ''))}>…</button>
    {/if}
  </div>
  <div class="line">
    <Icon name="bell" size={16} color="var(--soft)" />
    <span>{other ? n + ' ' : ''}{word} before{withAt ? ' at' : ''}</span>
    {#if withAt}
      <TimeChip bind:value={at} label="Remind at" />
    {/if}
    <button type="button" class="add" aria-label="Add reminder" onclick={add}><Icon name="plus" size={18} width={2.4} /></button>
  </div>
  {/if}
  {#each every as r, i (JSON.stringify(r))}
    <div class="made">
      <Icon name="bell" size={15} color="var(--soft)" />
      <b>{repeatText(r, weekStart)}</b>
      <button type="button" class="x" aria-label="Remove reminder {repeatText(r, weekStart)}" onclick={() => (every = every.filter((_, j) => j !== i))}><Icon name="x" size={12} color="var(--ink)" width={2.4} /></button>
    </div>
  {/each}
  {#each list as r, i (r.n + r.unit + (r.at ?? ''))}
    <div class="made">
      <Icon name="bell" size={15} color="var(--soft)" />
      <b>{reminderText(r)}</b>
      <button type="button" class="x" aria-label="Remove reminder {reminderText(r)}" onclick={() => (list = list.filter((_, j) => j !== i))}><Icon name="x" size={12} color="var(--ink)" width={2.4} /></button>
    </div>
  {/each}
</div>

<style>
  .box { background: var(--card); border-radius: 14px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
  .tabs { display: flex; gap: 3px; padding: 3px; border-radius: 12px; background: var(--bg); }
  .tabs button { flex: 1; height: 30px; border-radius: 9px; border: 0; background: transparent; font-size: 12px; font-weight: 600; color: var(--faint); padding: 0; }
  .tabs button.on { background: var(--card); color: var(--ink); font-weight: 800; box-shadow: 0 1px 3px rgba(59, 55, 68, 0.1); }
  .picks { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .picks button { height: 34px; min-width: 40px; padding: 0 10px; border-radius: 17px; border: 0; background: var(--bg); font-size: 14px; font-weight: 800; }
  .picks button.on { background: var(--accent); color: var(--accent-ink); }
  .picks button.soft { font-size: 13px; font-weight: 600; color: var(--soft); }
  .picks button.soft.on { background: var(--accent-soft); color: var(--ink); font-weight: 800; }
  .week { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
  .week button { height: 38px; border-radius: 50%; border: 0; background: var(--bg); font-size: 14px; font-weight: 800; color: var(--soft); padding: 0; }
  .week button.on { background: var(--accent); color: var(--accent-ink); }
  .add:disabled { opacity: 0.4; }
  .picks .more { border: 1.5px dashed var(--dash); background: transparent; font-weight: 500; font-size: 13px; color: var(--faint); }
  .other { width: 56px; height: 34px; border-radius: 17px; border: 1.5px solid var(--ink); background: transparent; text-align: center; font-size: 14px; font-weight: 800; }
  .line { display: flex; align-items: center; gap: 6px; font-size: 14px; color: var(--soft); }
  .add { width: 34px; height: 34px; border-radius: 50%; border: 0; background: var(--accent); color: var(--accent-ink); margin-left: auto; display: grid; place-items: center; }
  .made { display: flex; align-items: center; gap: 8px; height: 36px; padding-left: 2px; font-size: 14px; }
  .made b { flex: 1; }
  .x { width: 26px; height: 26px; border-radius: 50%; border: 0; background: var(--bg); display: grid; place-items: center; }
</style>
