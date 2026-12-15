import { onPhone } from '@fuwa/core/native';

interface ExactAlarmBridge {
  canSchedule(): boolean;
  openSettings?(): void;
}

function bridge(): ExactAlarmBridge | undefined {
  return (globalThis as unknown as { FuwaExactAlarm?: ExactAlarmBridge }).FuwaExactAlarm;
}

/** Android: whether reminder notifications may use exact alarm timing. */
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

export function openExactAlarmSettings(): void {
  if (!onPhone()) return;
  try {
    bridge()?.openSettings?.();
  } catch {
    /* optional */
  }
}