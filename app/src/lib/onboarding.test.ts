import { describe, it, expect } from 'vitest';
import {
  inferWelcomed,
  mayPersistState,
  needsWelcoming,
  planAppPeers,
  shouldAutoMarkNews,
  shouldBlockSeeding
} from './onboarding';
import type { SyncPeer } from '@fuwa/core/native';

const peer = (id: string, extra: Partial<SyncPeer> = {}): SyncPeer => ({
  id,
  name: id,
  last: 0,
  version: '0.4.1',
  format: 4,
  apk: false,
  ...extra
});

describe('onboarding', () => {
  it('needs welcoming until the flag is set', () => {
    expect(needsWelcoming({ welcomed: false })).toBe(true);
    expect(needsWelcoming({ welcomed: true })).toBe(false);
  });

  it('treats existing plans as welcomed upgrades', () => {
    expect(inferWelcomed({ items: [] })).toBe(false);
    expect(
      inferWelcomed({
        items: [{ id: 'a', kind: 'due', day: '2026-01-01', title: 'Homework', cat: '', note: '', rem: [], mod: 1 }]
      })
    ).toBe(true);
  });

  it('does not persist or seed news before onboarding finishes', () => {
    expect(mayPersistState(false)).toBe(false);
    expect(mayPersistState(true)).toBe(true);
    expect(shouldAutoMarkNews({ welcomed: false, news: '', items: [] })).toBe(false);
    expect(shouldAutoMarkNews({ welcomed: true, news: '', items: [] })).toBe(true);
    expect(shouldBlockSeeding(false, true)).toBe(true);
    expect(shouldBlockSeeding(true, true)).toBe(false);
    expect(shouldBlockSeeding(false, false)).toBe(false);
  });

  it('only lists Fuwa Plan peers for first-run sync', () => {
    const me = { version: '0.4.1', format: 4, app_id: 'fuwa-plan' };
    const plan = peer('p1', { app_id: 'fuwa-plan', name: 'Phone' });
    const note = peer('n1', { app_id: 'fuwa-note', name: 'Note PC' });
    expect(planAppPeers([plan, note], me).map((p) => p.id)).toEqual(['p1']);
  });
});