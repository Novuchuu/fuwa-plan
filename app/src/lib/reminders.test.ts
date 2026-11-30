import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/* A phone, with notifications allowed: count how often reminders are handed to Android. */
const calls = vi.hoisted(() => ({ schedule: 0, cancel: 0 }));
vi.mock('@fuwa/core/native', async (orig) => ({
  ...(await orig<typeof import('@fuwa/core/native')>()),
  inApp: () => true,
  onPhone: () => true,
  onDesktopApp: () => false,
  canSync: () => false,
  pushBackup: () => {},
  saveStateFile: async () => ({ ok: true, room: null }),
  scheduleNotification: async () => (calls.schedule++, true),
  cancelNotifications: async () => void calls.cancel++
}));

import { P, saver } from './store.svelte';
import { rescheduleSoon } from './reminders';

describe('phone reminders', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('are handed over once after a change, not again and again', async () => {
    const stop = saver.onChange(rescheduleSoon);
    const soon = new Date(Date.now() + 3 * 86_400_000);
    const day = `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, '0')}-${String(soon.getDate()).padStart(2, '0')}`;
    P.items.push({ id: 'a1', kind: 'due', title: 'Lab 4', cat: '', day, at: '23:59', note: '', rem: [{ n: 1, unit: 'days', at: '09:00' }], mod: 1 });
    P.settings.notify = true;
    rescheduleSoon();
    await vi.advanceTimersByTimeAsync(30_000);
    stop();
    expect(P.device.scheduled.length).toBe(1);
    /* One replace (maybe one more for the save it made), never one every 1.5 seconds. */
    expect(calls.cancel).toBeLessThanOrEqual(2);
    expect(calls.schedule).toBeLessThanOrEqual(2);
  });
});
