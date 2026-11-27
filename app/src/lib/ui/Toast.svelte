<script lang="ts">
  import { nav } from '../nav.svelte';

  /* A line at the bottom after deleting or finishing something, with Undo. Goes after five seconds. */
  let timer: ReturnType<typeof setTimeout> | null = null;
  $effect(() => {
    const t = nav.toast;
    if (!t) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => (nav.toast = null), 5000);
    return () => timer && clearTimeout(timer);
  });
</script>

{#if nav.toast}
  <div class="toast" role="status" aria-live="polite">
    <span>{nav.toast.text}</span>
    {#if nav.toast.undo}<button type="button" onclick={() => { nav.toast?.undo?.(); nav.toast = null; }}>Undo</button>{/if}
  </div>
{/if}

<style>
  .toast { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(84px + env(safe-area-inset-bottom, 0px)); z-index: 90; display: flex; align-items: center; gap: 14px; max-width: calc(100vw - 32px); padding: 10px 10px 10px 18px; border-radius: 16px; background: var(--ink); color: var(--card-solid); font-size: 14px; box-shadow: 0 8px 24px rgba(59, 55, 68, 0.3); animation: up 0.2s ease-out; }
  span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  button { border: 0; border-radius: 10px; height: 34px; padding: 0 14px; background: rgba(251, 248, 244, 0.16); color: #fbf8f4; font-weight: 800; }
  @keyframes up { from { transform: translate(-50%, 10px); opacity: 0; } }
</style>
