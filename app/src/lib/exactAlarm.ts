import { onPhone } from '@fuwa/core/native';

interface ExactAlarmBridge {
  canSchedule(): boolean;
  hintNeeded?(): boolean;
  openSettings?(): void;
}

function bridge(): ExactAlarmBridge | undefined {
  return (globalThis as unknown as { FuwaExactAlarm?: ExactAlarmBridge }).FuwaExactAlarm;
}

/** Android: exact-alarm timing for scheduled notifications (inexact fallback when false). */
export function exactAlarmAllowed(): boolean {
  if (!onPhone()) return true;
  const b = bridge();
  if (!b) return true;
  try {
    return !!b.canSchedule();
  } catch {
    return false;
  }
}

/** API 31–32 only, when exact alarms were revoked — not shown on API 33+ (USE_EXACT_ALARM). */
export function exactAlarmHintNeeded(): boolean {
  if (!onPhone()) return false;
  const b = bridge();
  if (!b?.hintNeeded) return false;
  try {
    return !!b.hintNeeded();
  } catch {
    return false;
  }
}

export function openExactAlarmSettings(): void {
  if (!onPhone()) return;
  try {
    bridge()?.openSettings?.();
  } catch {
    /* optional */
  }
}