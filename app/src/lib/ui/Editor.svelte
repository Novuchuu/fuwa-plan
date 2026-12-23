<script lang="ts">
  import { untrack } from 'svelte';
  import Sheet from '@fuwa/core/ui/Sheet.svelte';
  import { backStep } from '@fuwa/core/back.svelte';
  import { addDays, clock, dateNum, dateOf, monthShort, weekdayShort, type Day } from '@fuwa/core/dates';
  import type { Item, Kind, Reminder, Repeat } from '../plan';
  import { P, liveCats, catOf, tonesOf, itemOf, groupOf, addItem, updateItem, setCopyDays } from '../store.svelte';
  import { nav, remove, type EditorOpen } from '../nav.svelte';
  import { dateLong, timeRange } from '../fmt';
  import Icon from './Icon.svelte';
  import TimeChip from './TimeChip.svelte';
  import Reminders from './Reminders.svelte';
  import Calendar from './Calendar.svelte';
  import CatEditor from './CatEditor.svelte';
  import EventBlock from './EventBlock.svelte';
  import DueRow from './DueRow.svelte';
  import SpanRow from './SpanRow.svelte';
  import AllDayRow from './AllDayRow.svelte';
  import MomentRow from './MomentRow.svelte';
  import Sparkle from './Sparkle.svelte';

  /*
   * New and Edit: a page of its own. Name, category, kind (new only), when, an optional location (events),
   * copies on more days (events and things due), reminders, a note, and how it will look. Saving a change to
   * something that has copies asks whether it's for just this one or all of them.
   */
  let { open }: { open: EditorOpen } = $props();

  const editing = untrack(() => (open.id ? itemOf(open.id) : undefined));
  const startKind: Kind = untrack(() => editing?.kind ?? open.kind);
  const firstCat = untrack(() => editing?.cat ?? liveCats()[0]?.id ?? '');

  let kind = $state<Kind>(startKind);
  let title = $state(editing?.title ?? '');
  let cat = $state(firstCat);
  let note = $state(editing?.note ?? '');
  let location = $state(editing?.location ?? '');
  let day = $state<Day>(editing?.day ?? untrack(() => open.day));
  let start = $state(editing?.start ?? '');
  let end = $state(editing?.end ?? '');
  /* An event "At" one time (no end): a release, a launch. */
  let atOnce = $state(!!editing && editing.kind === 'event' && !editing.end);
  let star = $state(!!editing?.star);
  let endDay = $state<Day>(editing?.endDay ?? editing?.day ?? untrack(() => open.day));
  let dueAt = $state(editing?.at ?? '23:59');
  let rem = $state<Reminder[]>(editing ? structuredClone($state.snapshot(editing.rem)) : P.settings.newRem ? [{ ...P.settings.newRem }] : []);
  let every = $state<Repeat[]>(editing?.every ? structuredClone($state.snapshot(editing.every)) : []);

  /* Event times: the category's usual time until changed by hand. */
  let timesTouched = $state(!!editing && editing.kind === 'event');
  let usualFilled = $state(false);
  function fillUsual() {
    if (kind !== 'event' || timesTouched) return;
    const u = catOf(cat).usual;
    if (u) {
      start = u.start;
      end = u.end;
      usualFilled = true;
    } else {
      if (!start || usualFilled) start = '09:00';
      if (!end || usualFilled) end = '10:00';
      usualFilled = false;
    }
  }
  $effect(() => {
    void cat;
    untrack(fillUsual);
  });
  /* Switching kind on a new item: a span starts with no times (start and end of day). */
  let lastKind = startKind;
  $effect(() => {
    const k = kind;
    untrack(() => {
      if (k === lastKind) return;
      if (k === 'span' && !editing) {
        start = '';
        end = '';
        timesTouched = false;
      }
      lastKind = k;
      fillUsual();
    });
  });

  /* Copies. New: the days picked. Edit: the copies it already has, plus days added, minus ones taken off. */
  const others = untrack(() => (editing ? groupOf(editing).filter((x) => x.id !== editing.id) : []));
  let more = $state<Day[]>([]);
  let removed = $state<string[]>([]);
  const keptOthers = $derived(others.filter((x) => !removed.includes(x.id)));
  const alsoDays = $derived([...keptOthers.map((x) => x.day), ...more].sort());
  let calOpen = $state(untrack(() => !!open.copy));
  let calPicked = $state<Day[]>([]);
  function openCal() {
    calPicked = [...alsoDays];
    calOpen = true;
  }
  function takeCal() {
    const want = new Set(calPicked.filter((d) => d !== day));
    removed = others.filter((x) => !want.has(x.day)).map((x) => x.id);
    const have = new Set(others.filter((x) => want.has(x.day)).map((x) => x.day));
    more = [...want].filter((d) => !have.has(d)).sort();
    calOpen = false;
  }
  function dropDay(d: Day) {
    const o = keptOthers.find((x) => x.day === d);
    if (o) removed = [...removed, o.id];
    else more = more.filter((x) => x !== d);
  }

  let pickDay = $state<'' | 'day' | 'end'>('');
  let newCat = $state(false);
  let ask = $state(false);

  const t = $derived(tonesOf(cat));
  const canCopy = $derived(kind !== 'span');
  const total = $derived(1 + (canCopy ? alsoDays.length : 0));

  function draft(): Omit<Item, 'id' | 'mod'> {
    const d: Omit<Item, 'id' | 'mod'> = { kind, title: title.trim() || 'Untitled', cat, note: note.trim() ? note : '', day, rem: $state.snapshot(rem) as Reminder[] };
    if (kind === 'event') {
      d.start = start || '09:00';
      if (!atOnce) d.end = end || '10:00';
      else if (star) d.star = true;
      const where = location.trim();
      if (where) d.location = where;
    } else if (kind === 'due') d.at = dueAt || '23:59';
    else {
      if (start) d.start = start;
      if (end) d.end = end;
      d.endDay = endDay < day ? day : endDay;
      if (every.length) d.every = $state.snapshot(every) as Repeat[];
    }
    if (editing?.group) d.group = editing.group;
    if (editing?.done && kind === 'due') d.done = editing.done;
    return d;
  }

  /* What changed, for the question ("Start time 1:00 PM → 2:00 PM"). */
  function changeText(): string {
    if (!editing) return '';
    const d = draft();
    if (d.start !== editing.start && kind !== 'due') return `Start time ${editing.start ? clock(editing.start) : 'start of day'} → ${d.start ? clock(d.start) : 'start of day'}.`;
    if (kind === 'event' && !d.end !== !editing.end) return d.end ? `Now ${timeRange(d.start ?? '09:00', d.end)}, not just at ${clock(editing.start ?? '09:00')}.` : `Now just at ${clock(d.start ?? '09:00')}, with no end time.`;
    if (d.end !== editing.end && kind !== 'due') return `End time ${editing.end ? clock(editing.end) : 'end of day'} → ${d.end ? clock(d.end) : 'end of day'}.`;
    if (d.at !== editing.at && kind === 'due') return `Due time ${clock(editing.at ?? '23:59')} → ${clock(d.at ?? '23:59')}.`;
    if (d.title !== editing.title) return `Name "${editing.title}" → "${d.title}".`;
    if (d.cat !== editing.cat) return `Category ${catOf(editing.cat).name} → ${catOf(d.cat).name}.`;
    if (!!d.star !== !!editing.star) return d.star ? 'Star added.' : 'Star taken off.';
    if ((d.location ?? '') !== (editing.location ?? '')) return 'The location changed.';
    if (d.note !== editing.note) return 'The note changed.';
    if (JSON.stringify(d.rem) !== JSON.stringify(editing.rem) || JSON.stringify(d.every ?? []) !== JSON.stringify(editing.every ?? [])) return 'The reminders changed.';
    return '';
  }
  const sharedChanged = () => {
    if (!editing) return false;
    const d = draft();
    return (['title', 'cat', 'note', 'location', 'start', 'end', 'star', 'at', 'kind'] as const).some((k) => (d[k] ?? '') !== (editing[k] ?? '')) || JSON.stringify(d.rem) !== JSON.stringify(editing.rem);
  };

  function close() {
    nav.editor = null;
  }
  backStep(() => !pickDay && !calOpen && !newCat && !ask, close);

  function saveIt() {
    if (!title.trim()) return;
    if (!editing) {
      addItem(draft(), canCopy ? more : []);
      close();
      return;
    }
    if (keptOthers.length && sharedChanged()) {
      ask = true;
      return;
    }
    finish(false);
  }
  function finish(all: boolean) {
    if (!editing) return;
    updateItem(editing.id, { ...draft(), id: editing.id, mod: 0 } as Item, all);
    if (canCopy && (more.length || removed.length)) setCopyDays(editing.id, more, removed);
    ask = false;
    close();
  }

  const preview = $derived({ ...draft(), id: 'preview', mod: 0 } as Item);
  const word = $derived(kind === 'event' ? (catOf(cat).usual ? 'shift' : 'event') : 'item');
</script>

<div class="page" role="dialog" aria-modal="true" aria-label={editing ? 'Edit' : 'New'}>
  <header class="top">
    <button type="button" class="round" aria-label="Close" onclick={close}><Icon name="x" size={18} /></button>
    <b>{editing ? 'Edit' : 'New'}</b>
    <button type="button" class="save" disabled={!title.trim()} onclick={saveIt}>Save{!editing && total > 1 ? ' ' + total : ''}</button>
  </header>

  <input class="title" placeholder="Name" maxlength="120" bind:value={title} aria-label="Name" />

  <div class="label">CATEGORY</div>
  <div class="chips">
    {#each liveCats() as c (c.id)}
      {@const ct = tonesOf(c.id)}
      <button type="button" class="chip" class:on={cat === c.id} style:--c={ct.color} style:--tint={ct.tint} aria-pressed={cat === c.id} onclick={() => (cat = c.id)}><i style:background={ct.color}></i><span class="chip-name">{c.name}</span></button>
    {/each}
    <button type="button" class="chip new" onclick={() => (newCat = true)}>+ New</button>
  </div>

  {#if !editing}
    <div class="label">KIND</div>
    <div class="kinds" role="radiogroup" aria-label="Kind">
      {#each [['event', 'Event'], ['due', 'Due'], ['span', 'Start & end']] as [k, l] (k)}
        <button type="button" role="radio" aria-checked={kind === k} class:on={kind === k} onclick={() => (kind = k as Kind)}>{l}</button>
      {/each}
    </div>
  {/if}

  {#if kind === 'event'}
    <div class="label">WHEN</div>
    <button type="button" class="frow" onclick={() => (pickDay = 'day')}><span>Day</span><b>{dateLong(day)}</b></button>
    <div class="howlong" role="radiogroup" aria-label="How long">
      {#each [[false, 'From – to'], [true, 'At']] as [v, l] (l)}
        <button type="button" role="radio" aria-checked={atOnce === v} class:on={atOnce === v} onclick={() => (atOnce = v as boolean)}>{l}</button>
      {/each}
    </div>
    <div class="times">
      <TimeChip big bind:value={start} label={atOnce ? 'At' : 'Starts'} onset={() => (timesTouched = true)} />
      {#if !atOnce}
        <span class="arrow">→</span>
        <TimeChip big bind:value={end} label="Ends" onset={() => (timesTouched = true)} />
      {:else}
        <button type="button" class="star" class:on={star} style:--tint={t.tint} style:--ink={t.ink} aria-pressed={star} onclick={() => (star = !star)}><Sparkle color={star ? t.ink : 'var(--faint)'} size={14} />Star</button>
      {/if}
    </div>
    {#if usualFilled && !timesTouched && !atOnce}<p class="hint" style:color={t.ink}>{catOf(cat).name}'s usual time, filled in for you</p>{/if}
    <div class="label">LOCATION</div>
    <input class="loc" placeholder="Add a location…" maxlength="200" bind:value={location} aria-label="Location" />
  {:else if kind === 'due'}
    <div class="label">DUE</div>
    <div class="pair">
      <button type="button" class="frow grow" onclick={() => (pickDay = 'day')}><span>Day</span><b>{dateLong(day)}</b></button>
      <span class="frow tm"><span>Time</span><TimeChip bind:value={dueAt} label="Due time" /></span>
    </div>
  {:else}
    <div class="label">STARTS</div>
    <div class="pair">
      <button type="button" class="frow grow" onclick={() => (pickDay = 'day')}><span>Day</span><b>{dateLong(day)}</b></button>
      <span class="frow tm"><span>Time</span><TimeChip bind:value={start} empty="Start of day" clearable label="Start time" /></span>
    </div>
    <div class="label">ENDS</div>
    <div class="pair">
      <button type="button" class="frow grow" onclick={() => (pickDay = 'end')}><span>Day</span><b>{dateLong(endDay < day ? day : endDay)}</b></button>
      <span class="frow tm"><span>Time</span><TimeChip bind:value={end} empty="End of day" clearable label="End time" /></span>
    </div>
  {/if}

  {#if canCopy}
    {#if alsoDays.length}
      <div class="also">
        <div class="alsoHead"><Icon name="copy" size={18} /><b>Also on {alsoDays.length} day{alsoDays.length > 1 ? 's' : ''}</b><button type="button" class="lnk" style:color={t.ink} onclick={openCal}>Edit ›</button></div>
        <div class="tiles">
          {#each alsoDays as d (d)}
            <span class="tile" style:background={t.tint}>
              <small style:color={t.ink}>{weekdayShort(d)}</small><b>{dateNum(d)}</b><small style:color={t.ink}>{monthShort(d)}</small>
              <button type="button" class="tx" aria-label="Not on {dateLong(d)}" onclick={() => dropDay(d)}>✕</button>
            </span>
          {/each}
        </div>
      </div>
    {:else}
      <button type="button" class="copyrow" onclick={openCal}><Icon name="copy" size={18} /><b>Copy to more days</b><span>Off ›</span></button>
    {/if}
  {/if}

  {#key kind}<Reminders bind:list={rem} bind:every unit={kind === 'event' ? 'hours' : 'days'} span={kind === 'span'} firstDay={dateOf(day).getDay()} weekStart={P.settings.weekStart} />{/key}

  <div class="label">NOTE</div>
  <textarea class="note" placeholder="Add a note…" maxlength="4000" bind:value={note} aria-label="Note"></textarea>

  {#if editing}
    <button type="button" class="del" onclick={() => editing && remove(editing)}>Delete {word}</button>
  {:else}
    <div class="preview">
      <div class="label">HOW IT WILL LOOK</div>
      {#if kind !== 'event'}<div class="pday">{dateLong(day).toUpperCase().replace(',', '')}</div>{/if}
      <div class="prow" inert>
        {#if kind === 'event' && atOnce}
          <span class="pt" style:color={t.ink}>{clock(preview.start ?? '09:00', true)}</span><MomentRow item={preview} />
        {:else if kind === 'event'}
          <span class="pt ev">{clock(preview.start ?? '09:00')}</span><EventBlock item={preview} inner={[]} />
        {:else if kind === 'due'}
          <span class="pt" style:color={t.ink}>{clock(preview.at ?? '23:59')}</span><DueRow item={preview} />
        {:else if !preview.start && !preview.end && (preview.endDay ?? day) === day}
          <span class="pt word" style:color={t.ink}>ALL DAY</span><AllDayRow item={preview} />
        {:else}
          <span class="pt word" style:color={t.ink}>STARTS</span><SpanRow item={preview} kind="start" time={preview.start ?? null} />
        {/if}
      </div>
    </div>
  {/if}
</div>

<Sheet open={!!pickDay} onclose={() => (pickDay = '')} label="Pick a day">
  {#if pickDay}
    <Calendar
      picked={[pickDay === 'end' ? endDay : day]}
      color={t.color}
      onpick={(d) => {
        if (pickDay === 'end') endDay = d < day ? day : d;
        else {
          const len = Math.max(0, Math.round((new Date(endDay + 'T00:00').getTime() - new Date(day + 'T00:00').getTime()) / 86_400_000));
          day = d;
          endDay = addDays(d, len);
          more = more.filter((x) => x !== d);
        }
        pickDay = '';
      }}
    />
  {/if}
</Sheet>

<Sheet open={calOpen} onclose={() => (calOpen = false)} label="Copy to more days">
  {#if calOpen}
    <div class="ch"><b>Copy to more days</b><span>{catOf(cat).name} · {kind === 'event' ? (atOnce ? 'at ' + clock(start || '09:00') : timeRange(start || '09:00', end || '10:00')) : 'due ' + clock(dueAt || '23:59')} on each day</span></div>
    <Calendar many bind:picked={calPicked} origin={day} color={t.color} />
    {@const picks = calPicked.filter((d) => d !== day)}
    <p class="tip">Tap or drag over days · swipe for the next month</p>
    <div class="cbtns">
      <button type="button" class="btn" onclick={() => (calPicked = [])}>Clear</button>
      <button type="button" class="btn dark" onclick={takeCal}>{picks.length ? `Copy to ${picks.length} more day${picks.length > 1 ? 's' : ''}` : 'Done'}</button>
    </div>
    {#if picks.length}
      {@const byMonth = Object.entries(picks.reduce((m, d) => ((m[d.slice(0, 7)] = (m[d.slice(0, 7)] ?? 0) + 1), m), {} as Record<string, number>))}
      <p class="foot">{byMonth.map(([m, n]) => `${n} picked in ${new Date(m + '-01T00:00').toLocaleDateString([], { month: 'long' })}`).join(' · ')}</p>
    {/if}
  {/if}
</Sheet>

<Sheet open={newCat} onclose={() => (newCat = false)} label="New category">
  {#if newCat}<CatEditor onclose={() => (newCat = false)} onmade={(id) => (cat = id)} />{/if}
</Sheet>

{#if ask && editing}
  <div class="askBack" role="presentation">
    <div class="askBox" role="alertdialog" aria-modal="true" aria-labelledby="askT">
      <b id="askT">Save this change?</b>
      <p>{changeText()} This {word} is also on {keptOthers.length} other day{keptOthers.length > 1 ? 's' : ''}.</p>
      <button type="button" class="btn dark" onclick={() => finish(false)}>Just this one</button>
      <button type="button" class="btn tint" style:background={t.tint} onclick={() => finish(true)}>All {keptOthers.length + 1} {word === 'shift' ? 'shifts' : 'of them'}</button>
      <button type="button" class="btn plain" onclick={() => (ask = false)}>Keep editing</button>
    </div>
  </div>
{/if}

<svelte:window onkeydown={(e) => { if (e.key === 'Escape' && !pickDay && !calOpen && !newCat && !ask) close(); }} />

<style>
  .page { position: fixed; inset: 0; z-index: 30; overflow-y: auto; background: var(--bg); padding: calc(14px + env(safe-area-inset-top, 0px)) 18px calc(30px + env(safe-area-inset-bottom, 0px)); display: flex; flex-direction: column; gap: 10px; max-width: 560px; margin: 0 auto; animation: slide 0.2s ease-out; }
  .page > :global(*) { flex-shrink: 0; }
  @keyframes slide { from { transform: translateY(16px); opacity: 0.4; } }
  .top { display: flex; align-items: center; justify-content: space-between; height: 48px; }
  .top b { font-size: 17px; font-weight: 700; }
  .round { width: 44px; height: 44px; border-radius: 50%; border: 0; background: var(--card); display: grid; place-items: center; }
  .save { height: 44px; padding: 0 18px; border-radius: 22px; border: 0; background: var(--accent); color: var(--accent-ink); font-size: 15px; font-weight: 700; }
  .save:disabled { opacity: 0.45; }
  .title { height: 52px; border: 0; border-radius: 14px; background: var(--card); padding: 0 14px; font-size: 20px; font-weight: 700; }
  .title::placeholder { color: var(--fainter); }
  .loc { height: 46px; border: 0; border-radius: 14px; background: var(--card); padding: 0 14px; font-size: 15px; }
  .loc::placeholder { color: var(--fainter); }
  .label { margin-top: 6px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { display: flex; align-items: center; gap: 6px; max-width: 100%; min-width: 0; height: 36px; padding: 0 12px; border-radius: 18px; border: 2px solid transparent; background: var(--card); font-size: 13px; }
  .chip i { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
  .chip-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .chip.on { border-color: var(--c); background: var(--tint); font-weight: 800; }
  .chip.new { border: 1.5px dashed var(--dash); background: transparent; color: var(--soft); }
  .kinds { display: flex; gap: 4px; padding: 4px; border-radius: 16px; background: var(--card); }
  .kinds button { flex: 1; height: 38px; border-radius: 12px; border: 0; background: transparent; font-size: 14px; font-weight: 700; }
  .kinds button.on { background: var(--accent); color: var(--accent-ink); }
  .frow { display: flex; align-items: center; justify-content: space-between; gap: 8px; height: 46px; padding: 0 14px; border-radius: 14px; border: 0; background: var(--card); font-size: 14px; }
  .frow > span:first-child { color: var(--soft); }
  .frow b { font-size: 15px; }
  .pair { display: flex; gap: 8px; }
  .grow { flex: 1.25; min-width: 0; }
  .tm { flex: 1; min-width: 0; padding-right: 8px; }
  .tm :global(.chip) { background: transparent; }
  .tm :global(.face) { font-size: 15px; font-weight: 700; }
  .howlong { display: flex; gap: 4px; padding: 4px; border-radius: 16px; background: var(--card); }
  .howlong button { flex: 1; height: 34px; border-radius: 12px; border: 0; background: transparent; font-size: 14px; font-weight: 700; color: var(--soft); }
  .howlong button.on { background: var(--accent-soft); color: var(--ink); }
  .times { display: flex; align-items: center; gap: 8px; }
  .arrow { color: var(--faint); }
  .star { display: flex; align-items: center; gap: 6px; height: 46px; padding: 0 14px; border-radius: 14px; border: 1.5px dashed var(--dash); background: transparent; font-size: 15px; font-weight: 700; color: var(--soft); }
  .star.on { border: 1.5px solid transparent; background: var(--tint); color: var(--ink); }
  .hint { margin: -4px 0 0; font-size: 12px; }
  .copyrow { display: flex; align-items: center; gap: 10px; height: 50px; padding: 0 14px; border-radius: 14px; border: 0; background: var(--card); text-align: left; }
  .copyrow b { flex: 1; font-size: 15px; }
  .copyrow span { font-size: 13px; color: var(--faint); }
  .also { background: var(--card); border-radius: 14px; padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
  .alsoHead { display: flex; align-items: center; gap: 10px; }
  .alsoHead b { flex: 1; font-size: 15px; }
  .lnk { border: 0; background: none; font-size: 13px; font-weight: 800; padding: 4px; }
  .tiles { display: flex; gap: 6px; overflow-x: auto; padding: 6px 6px 2px 2px; margin: -6px -14px 0 0; scrollbar-width: none; }
  .tile { flex-shrink: 0; position: relative; width: 50px; height: 58px; border-radius: 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .tile small { font-size: 10px; font-weight: 700; }
  .tile b { font-size: 18px; font-weight: 800; line-height: 1.1; }
  .tx { position: absolute; top: -4px; right: -4px; width: 20px; height: 20px; border-radius: 50%; background: var(--card); border: 1.5px solid var(--rule-strong); font-size: 9px; padding: 0; display: grid; place-items: center; }
  .note { min-height: 64px; border: 0; border-radius: 14px; background: var(--card); padding: 12px 14px; font-size: 14px; line-height: 1.4; resize: vertical; }
  .note::placeholder { color: var(--fainter); }
  .del { align-self: center; margin-top: 12px; border: 0; background: none; color: var(--danger); font-size: 15px; font-weight: 800; padding: 10px; }
  .preview { margin-top: auto; background: var(--card); border-radius: 18px; padding: 12px; display: flex; flex-direction: column; gap: 6px; }
  .preview .label { margin: 0; font-size: 10px; }
  .pday { font-size: 10px; font-weight: 700; color: var(--soft); }
  .prow { display: flex; gap: 8px; align-items: center; }
  .pt { width: 60px; flex-shrink: 0; text-align: right; font-size: 12px; font-weight: 700; white-space: nowrap; }
  .pt.ev { align-self: flex-start; line-height: 40px; }
  .pt.word { font-size: 10px; font-weight: 800; letter-spacing: 1px; }
  .ch { display: flex; flex-direction: column; margin-bottom: 8px; }
  .ch b { font-size: 18px; font-weight: 800; }
  .ch span { font-size: 12px; color: var(--soft); }
  .tip { margin: 6px 0; text-align: center; font-size: 12px; color: var(--soft); }
  .cbtns { display: flex; gap: 8px; }
  .btn { height: 52px; padding: 0 18px; border-radius: 16px; border: 0; background: var(--bg); font-size: 15px; font-weight: 700; }
  .cbtns .btn.dark { flex: 1; font-size: 16px; }
  .btn.dark { background: var(--accent); color: var(--accent-ink); }
  .foot { margin: 6px 0 0; text-align: center; font-size: 11px; color: var(--faint); }
  .askBack { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: 30px; background: rgba(59, 55, 68, 0.35); }
  .askBox { width: min(330px, 100%); display: flex; flex-direction: column; gap: 10px; padding: 20px; border-radius: 24px; background: var(--card); box-shadow: 0 10px 30px rgba(59, 55, 68, 0.2); }
  .askBox b { font-size: 18px; font-weight: 800; }
  .askBox p { margin: 0 0 4px; font-size: 14px; color: var(--soft); }
  .askBox .btn { height: 48px; }
  .btn.plain { background: none; color: var(--faint); font-size: 14px; }
</style>
