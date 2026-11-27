<script lang="ts">
  /* Start (hollow) and end (filled) flags. `bar`: the small pennant used on the day bar. */
  let { kind, color, size = 12, bar = false }: { kind: 'start' | 'end'; color: string; size?: number; bar?: boolean } = $props();
</script>

{#if bar}
  <svg width="12" height="10" viewBox="0 0 12 10" aria-hidden="true">
    {#if kind === 'start'}<path d="M1 1h10l-2.5 4L11 9H1z" style:fill="var(--card-solid)" stroke={color} stroke-width="1.6" stroke-linejoin="round" />{:else}<path d="M11 1H1l2.5 4L1 9h10z" fill={color} stroke={color} stroke-width="1.6" stroke-linejoin="round" />{/if}
  </svg>
{:else}
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3v18M5 4h13l-3 4 3 4H5" fill={kind === 'start' ? 'none' : color} stroke={color} stroke-width="2" stroke-linejoin="round" /></svg>
{/if}
