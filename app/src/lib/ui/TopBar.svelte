<script lang="ts">
  import { nav, openEditor, type View } from '../nav.svelte';
  import { ui } from '../store.svelte';
  import Icon from './Icon.svelte';

  /* The four screens as icons, and + on the right. */
  const tabs: [View, string, string][] = [
    ['home', 'list', 'Coming up'],
    ['month', 'cal', 'Month'],
    ['cats', 'cats', 'Categories'],
    ['settings', 'gear', 'Settings']
  ];
  let { onhome }: { onhome?: () => void } = $props();
</script>

<header class="bar">
  <nav class="seg" aria-label="Screens">
    {#each tabs as [v, ic, label] (v)}
      <button type="button" class:on={nav.view === v} aria-label={label} aria-current={nav.view === v ? 'page' : undefined} onclick={() => (nav.view === v && v === 'home' ? onhome?.() : (nav.view = v))}><Icon name={ic} /></button>
    {/each}
  </nav>
  <button type="button" class="add" aria-label="Add" onclick={() => openEditor({ id: '', kind: 'event', day: ui.today })}><Icon name="plus" width={2.2} /></button>
</header>

<style>
  .bar { display: flex; align-items: center; justify-content: space-between; height: 44px; }
  .seg { display: flex; gap: 4px; padding: 4px; border-radius: 22px; background: var(--card); }
  .seg button { width: 44px; height: 36px; border-radius: 18px; border: 0; background: transparent; display: grid; place-items: center; color: var(--ink); }
  .seg button.on { background: var(--accent-soft); color: var(--accent); }
  .add { width: 40px; height: 40px; border-radius: 50%; border: 0; background: var(--accent); color: var(--accent-ink); display: grid; place-items: center; }
</style>
