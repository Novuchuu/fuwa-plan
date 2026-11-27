<script lang="ts">
  /* The Fuwa flower: the "now" marker on today's bar, and the app's little mark. */
  let { size = 20, ring = true }: { size?: number; ring?: boolean } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
  <g style:fill="var(--flower)" style:stroke={ring ? 'var(--card-solid)' : 'none'} stroke-width="1.2">
    <circle cx="12" cy="6" r="4" /><circle cx="17.7" cy="10.2" r="4" /><circle cx="15.5" cy="17" r="4" /><circle cx="8.5" cy="17" r="4" /><circle cx="6.3" cy="10.2" r="4" />
  </g>
  <circle cx="12" cy="12" r="2.8" fill="#F2D38A" />
</svg>
