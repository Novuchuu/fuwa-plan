<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { addDays } from '@fuwa/core/dates';
  import { indexDays, dayView } from '../days';
  import { P, ui } from '../store.svelte';
  import DueBox from './DueBox.svelte';
  import Running from './Running.svelte';
  import DayCard from './DayCard.svelte';
  import Icon from './Icon.svelte';

  /*
   * Coming up: the Due box, what's running, then one card per day from today on, as far as you scroll. Scrolling
   * up shows past days, faded, above the Due box, with a "Today ↓" pill to come back.
   */
  let { scroller }: { scroller: HTMLElement | undefined } = $props();

  let past = $state(7);
  let ahead = $state(28);
  let anchor = $state<HTMLElement>();
  let top = $state<HTMLElement>();
  let bottom = $state<HTMLElement>();
  let ready = false;
  let away = $state(false);

  const idx = $derived(indexDays(P.items));
  const pastDays = $derived(Array.from({ length: past }, (_, i) => addDays(ui.today, i - past)));
  const days = $derived(Array.from({ length: ahead }, (_, i) => addDays(ui.today, i)));

  export function toToday(smooth = true) {
    if (!scroller || !anchor) return;
    const y = anchor.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    scroller.scrollTo({ top: Math.max(0, y - 4), behavior: smooth ? 'smooth' : 'auto' });
  }

  async function morePast() {
    if (!scroller) return;
    const before = scroller.scrollHeight;
    past += 14;
    await tick();
    scroller.scrollTop += scroller.scrollHeight - before;
  }

  onMount(() => {
    let io: IntersectionObserver | undefined;
    (async () => {
      await tick();
      requestAnimationFrame(() => {
        toToday(false);
        ready = true;
      });
      io = new IntersectionObserver(
        (es) => {
          for (const e of es) {
            if (!e.isIntersecting || !ready) continue;
            if (e.target === top && past < 400) morePast();
            if (e.target === bottom && ahead < 2000) ahead += 28;
          }
        },
        { root: scroller, rootMargin: '600px 0px' }
      );
      if (top) io.observe(top);
      if (bottom) io.observe(bottom);
    })();
    const onScroll = () => {
      if (scroller && anchor) away = anchor.getBoundingClientRect().top - scroller.getBoundingClientRect().top > 120;
    };
    scroller?.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      io?.disconnect();
      scroller?.removeEventListener('scroll', onScroll);
    };
  });
</script>

<div class="home">
  <div bind:this={top} class="sentinel"></div>
  {#each pastDays as d (d)}<DayCard view={dayView(d, idx, P.settings)} past />{/each}
  <div bind:this={anchor} class="anchor"><DueBox /></div>
  <Running />
  {#each days as d (d)}<DayCard view={dayView(d, idx, P.settings)} />{/each}
  <div bind:this={bottom} class="sentinel"></div>
</div>

{#if away}
  <button type="button" class="pill" onclick={() => toToday()}>Today <Icon name="down" size={16} color="#FBF8F4" /></button>
{/if}

<style>
  .home { display: flex; flex-direction: column; gap: 10px; padding-bottom: 40px; }
  .sentinel { height: 1px; }
  .anchor { scroll-margin-top: 12px; }
  .pill { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(24px + env(safe-area-inset-bottom, 0px)); z-index: 20; display: flex; align-items: center; gap: 6px; height: 46px; padding: 0 20px; border: 0; border-radius: 23px; background: var(--ink); color: #fbf8f4; font-size: 15px; font-weight: 700; box-shadow: 0 8px 24px rgba(59, 55, 68, 0.3); animation: rise 0.2s ease-out; }
  @keyframes rise { from { transform: translate(-50%, 10px); opacity: 0; } }
</style>
