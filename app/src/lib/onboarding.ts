import { sameAppPeer, type SyncMe } from '@fuwa/core/versions';
import type { SyncPeer } from '@fuwa/core/native';
import { aliveItems, type PlanData } from './plan';

/** True while the first-run sheet should cover the main planner. */
export function needsWelcoming(s: { welcomed: boolean }): boolean {
  return !s.welcomed;
}

/** Whether saved data implies the hello screen is done (upgrades and restored plans). */
export function inferWelcomed(data: Pick<PlanData, 'items'>): boolean {
  return aliveItems(data.items).length > 0;
}

/** Auto-mark What's new only after onboarding, never while waiting to sync. */
export function shouldAutoMarkNews(s: { welcomed: boolean; news: string; items: PlanData['items'] }): boolean {
  return s.welcomed && !s.news && !aliveItems(s.items).length;
}

/** Do not write state until onboarding finishes (or loaded data was already welcomed). */
export function mayPersistState(welcomed: boolean): boolean {
  return welcomed;
}

/** While syncing on first run, do not create placeholder categories or news entries. */
export function shouldBlockSeeding(welcomed: boolean, awaitingFirstSync: boolean): boolean {
  return !welcomed && awaitingFirstSync;
}

/** Paired devices that run Fuwa Plan (not other Fuwa apps on the same pairing). */
export function planAppPeers(peers: SyncPeer[], me: SyncMe): SyncPeer[] {
  return peers.filter((p) => sameAppPeer(p, me));
}