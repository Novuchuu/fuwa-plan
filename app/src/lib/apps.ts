/*
 * The other Fuwa apps. "Focus on this in Fuwa Focus" opens Fuwa Focus on the phone (AppLinks.kt) when it's
 * installed; the task's name is copied so it can be pasted in. (Fuwa Focus picking it up by itself comes later.)
 */
import { copyText } from '@fuwa/core/native';

type Bridge = { installed(pkg: string): boolean; open(pkg: string): boolean };
const bridge = (): Bridge | undefined => (globalThis as unknown as { FuwaApps?: Bridge }).FuwaApps;
const FOCUS = 'app.fuwafocus';

export function canOpenFocus(): boolean {
  try {
    return !!bridge()?.installed(FOCUS);
  } catch {
    return false;
  }
}

export async function openFocus(title: string): Promise<void> {
  await copyText(title).catch(() => {});
  try {
    bridge()?.open(FOCUS);
  } catch {
    /* it went away */
  }
}

export const OTHER_APPS = [
  { name: 'Fuwa Focus', what: 'A soft focus timer and habit tracker', color: '#4c7d67' },
  { name: 'Fuwa Note', what: 'One page of notes, nothing else', color: '#8a6aa8' }
];
