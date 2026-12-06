/*
 * Hand a finished calendar file to this device. A computer shows a save dialog. Android opens the share sheet.
 * A browser (while working on the app) downloads the file. Nothing is uploaded.
 */
import { invoke } from '@tauri-apps/api/core';
import { onDesktopApp } from '@fuwa/core/native';

type SendBridge = { send?(name: string, text: string): boolean };

export async function shareCalendar(name: string, text: string): Promise<'saved' | 'shared' | 'cancelled' | 'failed'> {
  const native = (globalThis as unknown as { FuwaFiles?: SendBridge }).FuwaFiles;
  if (native && typeof native.send === 'function') {
    try {
      return native.send(name, text) ? 'shared' : 'failed';
    } catch {
      return 'failed';
    }
  }
  if (onDesktopApp()) {
    try {
      const where = await invoke<string>('save_ics', { name, data: text });
      return where ? 'saved' : 'cancelled';
    } catch {
      return 'failed';
    }
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return 'saved';
  } catch {
    return 'failed';
  }
}
