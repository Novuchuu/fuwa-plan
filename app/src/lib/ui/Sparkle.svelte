<script lang="ts">
  /* A small four-point sparkle: the mark for something that happens at one moment (a release, a launch). */
  let { color, size = 12 }: { color: string; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c.6 5 2 7.4 10 10-8 2.6-9.4 5-10 10-.6-5-2-7.4-10-10 8-2.6 9.4-5 10-10z" fill={color} /></svg>
