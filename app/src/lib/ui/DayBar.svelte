<script lang="ts">
  import type { DayView, MarkKind } from '../days';
  import type { Item } from '../plan';
  import { tonesOf } from '../store.svelte';
  import Flag from './Flag.svelte';
  import Flower from './Flower.svelte';
  import Sparkle from './Sparkle.svelte';

  /*
   * The day bar: the bar's hours (6a–12a unless changed) with each event as a block in its colour. Above it,
   * flags where things start and end, and a sparkle where something happens at one moment (stems run through the
   * bar; at the rounded ends they stop halfway, at the very edge). Below it, a dot where something is due. Several at one spot show a faded second flag or dot
   * behind. Today has the flower where now is.
   */
  let { view, now = null }: { view: DayView; now?: number | null } = $props();

  let W = $state(330);

  type Group = { pos: number; kind: MarkKind; items: Item[] };
  const groups = $derived.by(() => {
    const m = new Map<string, Group>();
    for (const k of view.marks) {
      const key = `${k.pos.toFixed(4)}|${k.kind}`;
      const g = m.get(key);
      if (g) g.items.push(k.item);
      else m.set(key, { pos: k.pos, kind: k.kind, items: [k.item] });
    }
    return [...m.values()];
  });
  const kindsAt = $derived.by(() => {
    const m = new Map<string, Set<MarkKind>>();
    for (const g of groups) {
      const key = g.pos.toFixed(4);
      if (!m.has(key)) m.set(key, new Set());
      m.get(key)!.add(g.kind);
    }
    return m;
  });
  const hasFlag = $derived(view.marks.some((k) => k.kind !== 'due'));
  const hasDue = $derived(view.marks.some((k) => k.kind === 'due'));
  const top = $derived(hasFlag ? 20 : now !== null ? 8 : 6);
  const bot = $derived(hasDue ? 22 : 4);

  function dueGeo(pos: number) {
    const x = pos * W;
    if (x < 6) return { sx: 0, cx: 1, edge: true };
    if (x > W - 6) return { sx: W - 2, cx: W - 1, edge: true };
    return { sx: x - 1, cx: x, edge: false };
  }
  /*
   * A moment: a short stem where it happens, with a small star at its tip like a little flag: on the right of
   * the stem, or on its left at the right-hand end so it stays inside the bar.
   */
  function momentGeo(pos: number) {
    const sl = Math.min(Math.max(pos * W - 1, 0), W - 2);
    const il = sl > W - 10 ? sl - 3 : sl + 1;
    return { sl, il, edge: sl < 8 || sl > W - 10 };
  }
  function flagGeo(g: Group) {
    const x = g.pos * W;
    const both = (kindsAt.get(g.pos.toFixed(4))?.size ?? 0) > 1 && kindsAt.get(g.pos.toFixed(4))!.has('start') && kindsAt.get(g.pos.toFixed(4))!.has('end');
    const lx = g.kind === 'end' && both ? x - 3 : both ? x + 3 : x;
    const sl = g.kind === 'start' ? Math.max(lx - 1, 0) : Math.min(lx - 1, W - 2);
    const il = g.kind === 'start' ? sl : sl - 10;
    const edge = sl < 8 || sl > W - 10;
    return { sl, il, edge };
  }
</script>

<div class="bar" style:height="{top + 16 + bot}px" bind:clientWidth={W} aria-hidden="true">
  <div class="lane" style:top="{top}px">
    <div class="track">
      {#each view.segs as g, i (i)}
        <span class="ev" style:left="{g.from * 100}%" style:width="{(g.to - g.from) * 100}%" style:background={tonesOf(g.item.cat).color}></span>
      {/each}
    </div>
    {#each groups as g, i (i)}
      {#if g.kind === 'due'}
        {@const d = dueGeo(g.pos)}
        {@const col = tonesOf(g.items[0].cat).color}
        <span class="stem" style:left="{d.sx}px" style:top="{d.edge ? 8 : 14}px" style:height="{d.edge ? 14 : 8}px" style:background={col}></span>
        {#if g.items.length > 1}<span class="dot ghost" style:left="{d.cx + 4}px" style:top="20px" style:background={col}></span>{/if}
        <span class="dot" class:ringed={g.items.length > 1} style:left="{d.cx}px" style:background={col}></span>
      {:else if g.kind === 'moment'}
        {@const f = momentGeo(g.pos)}
        {@const col = tonesOf(g.items[0].cat).ink}
        <span class="stem" style:left="{f.sl}px" style:top="-2px" style:height="{f.edge ? 10 : 18}px" style:background={col}></span>
        {#if g.items.length > 1}<span class="flag ghost" style:left="{f.il + 3}px" style:top="-9px"><Sparkle color={col} size={4} /></span>{/if}
        <span class="flag" style:left="{f.il}px" style:top="-6px"><Sparkle color={col} size={4} /></span>
      {:else}
        {@const f = flagGeo(g)}
        {@const col = tonesOf(g.items[0].cat).ink}
        <span class="stem" style:left="{f.sl}px" style:top="-10px" style:height="{f.edge ? 19 : 26}px" style:background={col}></span>
        {#if g.items.length > 1}<span class="flag ghost" style:left="{f.il + 3}px" style:top="-14px"><Flag bar kind={g.kind} color={col} /></span>{/if}
        <span class="flag" style:left="{f.il}px" style:top="-10px"><Flag bar kind={g.kind} color={col} /></span>
      {/if}
    {/each}
    {#if now !== null}
      <span class="now" style:left="calc({now * 100}% - 10px)"><Flower size={20} /></span>
    {/if}
  </div>
</div>

<style>
  .bar { position: relative; }
  .lane { position: absolute; left: 0; right: 0; height: 16px; }
  .track { position: absolute; inset: 0; border-radius: 8px; background: var(--track); overflow: hidden; }
  .ev { position: absolute; top: 0; bottom: 0; border-radius: 8px; }
  .stem { position: absolute; width: 2px; }
  .dot { position: absolute; top: 22px; width: 9px; height: 9px; border-radius: 50%; transform: translateX(-50%); }
  .dot.ghost { opacity: 0.45; }
  .dot.ringed { box-shadow: 0 0 0 1.5px var(--card); }
  .flag { position: absolute; line-height: 0; }
  .flag.ghost { opacity: 0.45; }
  .now { position: absolute; top: -2px; line-height: 0; filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.18)); }
</style>
