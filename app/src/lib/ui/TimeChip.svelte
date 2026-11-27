<script lang="ts">
  import { clock } from '@fuwa/core/dates';

  /*
   * A time you tap to change (the phone's own time picker). `empty`: what it says with no time ("Start of day");
   * with `clearable`, a set time gets a small ✕ to go back to that.
   */
  let { value = $bindable(''), empty = '', clearable = false, label, big = false, onset }: { value?: string; empty?: string; clearable?: boolean; label: string; big?: boolean; onset?: () => void } = $props();
  let input = $state<HTMLInputElement>();
  function open() {
    try {
      input?.showPicker?.();
    } catch {
      input?.focus();
    }
  }
</script>

<span class="chip" class:big class:soft={!value}>
  <button type="button" class="face" aria-label="{label}: {value ? clock(value) : empty}" onclick={open}>{value ? clock(value) : empty}</button>
  <input bind:this={input} type="time" tabindex="-1" aria-hidden="true" value={value || '09:00'} onchange={(e) => { value = e.currentTarget.value; onset?.(); }} />
  {#if clearable && value}<button type="button" class="clear" aria-label="Clear {label}" onclick={() => { value = ''; onset?.(); }}>✕</button>{/if}
</span>

<style>
  .chip { position: relative; display: inline-flex; align-items: center; gap: 4px; height: 32px; padding: 0 10px; border-radius: 10px; background: var(--bg); }
  .chip.big { height: 46px; padding: 0 14px; border-radius: 14px; background: var(--card); }
  .face { border: 0; background: none; padding: 0; font-size: 14px; color: var(--ink); white-space: nowrap; }
  .big .face { font-size: 15px; font-weight: 700; }
  .soft .face { color: var(--soft); }
  input { position: absolute; left: 0; bottom: 0; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
  .clear { border: 0; background: var(--bg); width: 22px; height: 22px; border-radius: 50%; font-size: 10px; color: var(--soft); padding: 0; }
</style>
