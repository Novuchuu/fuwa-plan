import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/* A phone, with notifications allowed: count how often reminders are handed to Android, and how often the
   widgets are given a new summary. */
const calls = vi.hoisted(() => ({ schedule: 0, cancel: 0, widget: 0 }));
vi.mock('@fuwa/core/native', async (orig) => ({
  ...(await orig<typeof import('@fuwa/core/native')>()),
  inApp: () => true,
  onPhone: () => true,
  onDesktopApp: () => false,
  canSync: () => false,
  pushBackup: () => {},
  saveStateFile: async () => ({ ok: true, room: null }),
  notificationsAllowed: async () => true,
  cancelNotifications: async () => void calls.cancel++,
  /* The real writer only stores a file. Build the summary here, and don't save: a widget write must not
     schedule another round of reminders. */
  pushWidget: (build: () => unknown) => {
    calls.widget++;
    build();
  }
}));
vi.mock('@tauri-apps/plugin-notification', () => ({
  Schedule: { at: () => ({}) },
  sendNotification: () => {
    calls.schedule++;
  }
}));

import { P, persist, saver, save, startClock, ui } from './store.svelte';
import { rescheduleSoon } from './reminders';
import { pushWidgets } from './widgets';

describe('phone reminders', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    persist.may = true;
    calls.schedule = 0;
    calls.cancel = 0;
    calls.widget = 0;
  });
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

  it('rolling over midnight does not start that loop', async () => {
    /* The same two listeners the open app keeps: a save reschedules reminders and rewrites the widgets. */
    const stopRemind = saver.onChange(rescheduleSoon);
    const stopWidgets = saver.onChange(pushWidgets);
    vi.setSystemTime(new Date(2026, 10, 30, 23, 59, 50));
    ui.today = '2026-11-30';
    const stopClock = startClock();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(ui.today).toBe('2026-12-01');
    /* The clock moved the day by itself. Nothing was saved, so no reminders and no new widget file. */
    expect(calls.schedule).toBe(0);
    expect(calls.cancel).toBe(0);
    expect(calls.widget).toBe(0);

    const kept = P.items.splice(0, P.items.length);
    const scheduled = P.device.scheduled;
    P.device.scheduled = [];
    P.settings.notify = true;
    P.items.push({ id: 'mid1', kind: 'due', title: 'Rent', cat: '', day: '2026-12-03', at: '18:00', note: '', rem: [{ n: 1, unit: 'days', at: '09:00' }], mod: 1 });
    save();
    /* Long enough for many 1.5 s rounds, if the widget write or the day change had started the loop. */
    await vi.advanceTimersByTimeAsync(30_000);
    stopRemind();
    stopWidgets();
    stopClock();
    P.items.splice(0, P.items.length, ...kept);
    P.device.scheduled = scheduled;
    expect(calls.cancel).toBeLessThanOrEqual(2);
    expect(calls.schedule).toBeLessThanOrEqual(2);
    expect(calls.schedule).toBeGreaterThan(0);
    /* One write for the change, and one more for the reminder list it saved. Not one every round. */
    expect(calls.widget).toBeGreaterThan(0);
    expect(calls.widget).toBeLessThanOrEqual(2);
  });
});
