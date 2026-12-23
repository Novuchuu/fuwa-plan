import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, tick, type Component } from 'svelte';

const serviceStarts = vi.hoisted(() => ({
  hub: 0,
  desktopReminders: 0,
  autoSync: 0,
  pushWidgets: 0,
}));

vi.mock('@fuwa/core/native', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@fuwa/core/native')>()),
  appDrawn: vi.fn(),
  takePairLink: () => '',
  canSync: () => false,
  pushBackup: () => {},
}));

vi.mock('$lib/hubRun', () => ({
  startPlanHub: vi.fn(() => {
    serviceStarts.hub++;
    return () => {};
  }),
}));

vi.mock('$lib/reminders', async (importOriginal) => ({
  ...(await importOriginal<typeof import('$lib/reminders')>()),
  startDesktopReminders: vi.fn(() => {
    serviceStarts.desktopReminders++;
    return () => {};
  }),
  rescheduleSoon: vi.fn(),
}));

vi.mock('$lib/widgets', () => ({
  pushWidgets: vi.fn(() => {
    serviceStarts.pushWidgets++;
  }),
}));

import Page from './+page.svelte';
import { P, S, ui, persist, addItem } from '$lib/store.svelte';
import { DEFAULT_SETTINGS } from '$lib/plan';

function resetFirstRun(): void {
  localStorage.removeItem('fuwa-plan');
  Object.assign(P, {
    v: 1,
    cats: [],
    items: [],
    settings: { ...DEFAULT_SETTINGS },
    device: {
      lastBackup: 0,
      scheduled: [],
      fired: [],
      news: '',
      seen: { later: '', ok: '' },
      welcomed: false,
      clock: { v: 1, c: {} },
      stamp: 'test0001',
    },
  });
  ui.loaded = false;
  ui.loadError = '';
  persist.may = false;
  serviceStarts.hub = 0;
  serviceStarts.desktopReminders = 0;
  serviceStarts.autoSync = 0;
  serviceStarts.pushWidgets = 0;
}

function clickNamed(root: ParentNode, name: string): void {
  const hit = [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);
  if (!hit) throw new Error(`button ${JSON.stringify(name)} not found`);
  hit.click();
}

describe('first-run onboarding', () => {
  let target: HTMLDivElement;
  let app: ReturnType<typeof mount>;
  let autoSync: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    class NoopObs {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', NoopObs);
    vi.stubGlobal('IntersectionObserver', NoopObs);
    target = document.createElement('div');
    document.body.appendChild(target);
    resetFirstRun();
    autoSync = vi.spyOn(S, 'startAutoSync').mockImplementation(() => {
      serviceStarts.autoSync++;
      return () => {};
    });
  });

  afterEach(() => {
    autoSync.mockRestore();
    if (app) unmount(app);
    target.remove();
  });

  it('leaves hello and starts plan services once', async () => {
    app = mount(Page as Component, { target });
    await vi.waitFor(() => expect(ui.loaded).toBe(true), { timeout: 5000 });

    clickNamed(target, 'Start fresh');
    await tick();

    clickNamed(target, 'Start with these');
    await tick();
    await vi.waitFor(() => expect(P.device.welcomed).toBe(true));

    expect(target.querySelector('button[aria-label="Add"]')).toBeTruthy();
    expect([...target.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Start fresh')).toBe(false);

    await vi.waitFor(() => expect(serviceStarts.hub).toBe(1));
    expect(serviceStarts.desktopReminders).toBe(1);
    expect(serviceStarts.autoSync).toBe(1);
    expect(serviceStarts.pushWidgets).toBeGreaterThanOrEqual(1);

    const hub = serviceStarts.hub;
    const reminders = serviceStarts.desktopReminders;
    const auto = serviceStarts.autoSync;
    persist.may = true;
    addItem({ kind: 'due', title: 'Later edit', cat: '', note: '', day: ui.today, at: '23:59', rem: [] });
    await tick();
    await tick();

    expect(serviceStarts.hub).toBe(hub);
    expect(serviceStarts.desktopReminders).toBe(reminders);
    expect(serviceStarts.autoSync).toBe(auto);
  });
});