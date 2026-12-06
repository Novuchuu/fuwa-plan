/*
 * The other Fuwa apps. "Focus on this" opens Fuwa Focus on this device with the task's name, through the
 * fuwa-focus:// link (AppLinks.kt on Android, open_focus on the desktop). Nothing is sent off the device.
 * False means Fuwa Focus is not installed here.
 */
import { invoke } from '@tauri-apps/api/core';
import { onDesktopApp } from '@fuwa/core/native';

type Bridge = { openFocus?(task: string): boolean };
const bridge = (): Bridge | undefined => (globalThis as unknown as { FuwaApps?: Bridge }).FuwaApps;

export async function openFocus(title: string): Promise<boolean> {
  const task = title.slice(0, 120);
  if (!task) return false;
  const native = bridge();
  if (native && typeof native.openFocus === 'function') {
    try {
      return native.openFocus(task) === true;
    } catch {
      return false;
    }
  }
  if (onDesktopApp()) {
    try {
      return (await invoke<boolean>('open_focus', { task })) === true;
    } catch {
      return false;
    }
  }
  return false;
}

export const OTHER_APPS = [
  { name: 'Fuwa Focus', what: 'A soft focus timer and habit tracker', color: '#4c7d67' },
  { name: 'Fuwa Note', what: 'One page of notes, nothing else', color: '#8a6aa8' }
];
