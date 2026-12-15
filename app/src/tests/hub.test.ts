import { describe, expect, it } from 'vitest';
import { parseHubCommand, parseTodayFile, recordApplied, wasApplied } from '@fuwa/core/hub';
import { buildPlanToday } from '$lib/hubToday';
import { planHubHandlers } from '$lib/hubHandlers';
import { DEFAULT_SETTINGS, type Item, type PlanData } from '$lib/plan';
import { P, persist, addItem } from '$lib/store.svelte';
import { at } from '$lib/days';

const DAY = '2026-12-15';
const NOW = at(DAY, '10:00');

function resetPlan(): void {
  const blank: PlanData = { cats: [], items: [], settings: { ...DEFAULT_SETTINGS } };
  Object.assign(P, { v: 1, ...blank, device: P.device });
  persist.may = false;
}

describe('plan hub validate', () => {
  it('parses a plan event add', () => {
    const cmd = parseHubCommand({
      v: 1,
      id: 'c-1',
      ts: 1,
      from: 'fuwa-hub',
      app: 'plan',
      op: 'add',
      entity: 'event',
      eid: 'evt-1',
      fields: { title: 'Shift', day: DAY, start: '14:00', end: '22:00' },
    });
    expect(cmd?.entity).toBe('event');
    expect(cmd?.app).toBe('plan');
  });

  it('rejects unknown op', () => {
    expect(
      parseHubCommand({
        v: 1,
        id: 'c-1',
        ts: 1,
        from: 'fuwa-hub',
        app: 'plan',
        op: 'fly',
        entity: 'event',
        eid: 'evt-1',
      }),
    ).toBeNull();
  });
});

describe('plan hub idempotency', () => {
  it('records applied and detects idempotency', () => {
    const base = parseTodayFile('{"app":"plan","day":"2026-12-15","applied":[]}')!;
    const next = recordApplied(base, 'c-1', { ok: true, eid: 'evt-1' });
    expect(wasApplied(next, 'c-1')).toBe(true);
    expect(next.applied?.length).toBe(1);
  });
});

describe('plan hub today', () => {
  it('summarizes today events, next, and due this week', () => {
    resetPlan();
    persist.may = false;
    addItem({ kind: 'event', title: 'Morning', cat: '', note: '', day: DAY, start: '11:00', end: '12:00', rem: [] });
    addItem({ kind: 'event', title: 'Later', cat: '', note: '', day: DAY, start: '15:00', end: '16:00', rem: [] });
    addItem({ kind: 'due', title: 'Homework', cat: '', note: '', day: DAY, at: '23:59', rem: [] });
    const t = buildPlanToday(DAY, NOW, DEFAULT_SETTINGS, P.items, null);
    expect(t.app).toBe('plan');
    expect(t.items.some((x) => x.title === 'Morning')).toBe(true);
    expect(t.next?.title).toBe('Morning');
    expect(t.dueWeek?.some((x) => x.title === 'Homework')).toBe(true);
  });
});

describe('plan hub handlers', () => {
  it('adds an event with client id', async () => {
    resetPlan();
    const h = planHubHandlers(() => DAY);
    const r = await h.event!.add!({
      v: 1,
      id: 'c-test',
      ts: 1,
      from: 'fuwa-hub',
      app: 'plan',
      op: 'add',
      entity: 'event',
      eid: 'abcd1234',
      fields: { title: 'from hub', day: DAY, start: '09:00', end: '10:00' },
    });
    expect(r.ok).toBe(true);
    const it = P.items.find((x) => x.id === 'abcd1234') as Item | undefined;
    expect(it?.title).toBe('from hub');
  });

  it('returns no handler for unknown entity op', () => {
    const h = planHubHandlers(() => DAY);
    expect(h.event?.check).toBeUndefined();
    expect(h.line).toBeUndefined();
  });
});

describe('plan hub idempotency helper', () => {
  it('treats today file applied ids as already handled', () => {
    const today = parseTodayFile('{"app":"plan","applied":[{"id":"c-dup","ok":true}]}');
    expect(wasApplied(today, 'c-dup')).toBe(true);
    expect(wasApplied(today, 'c-new')).toBe(false);
  });
});