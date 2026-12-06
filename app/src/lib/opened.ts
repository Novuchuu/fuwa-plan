/*
 * A calendar the operating system handed the app: a file the person opened, or a webcal link they tapped.
 * The file is already on the device. The link is only remembered until they choose to download it once.
 */
import { invoke } from '@tauri-apps/api/core';
import { onDesktopApp } from '@fuwa/core/native';
import { offerImport, type ImportOffer } from './inbox.svelte';
import type { IntentEvent } from './ics';

type Bridge = { take?: () => string };

function asEvent(raw: Record<string, unknown>): IntentEvent | null {
  if (typeof raw.day !== 'string') return null;
  return {
    title: typeof raw.title === 'string' ? raw.title : '',
    description: typeof raw.description === 'string' ? raw.description : '',
    location: typeof raw.location === 'string' ? raw.location : '',
    day: raw.day,
    endDay: typeof raw.endDay === 'string' ? raw.endDay : raw.day,
    start: typeof raw.start === 'string' ? raw.start : '',
    end: typeof raw.end === 'string' ? raw.end : '',
    allDay: raw.allDay === true,
    rrule: typeof raw.rrule === 'string' ? raw.rrule : '',
    hasEnd: raw.hasEnd === true
  };
}

function asOffer(raw: string): ImportOffer | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { kind: 'error', message: "That calendar couldn't be read." };
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const o = parsed as Record<string, unknown>;
  if (o.kind === 'ics' && typeof o.text === 'string') return { kind: 'ics', text: o.text };
  if (o.kind === 'webcal' && typeof o.url === 'string') return { kind: 'webcal', url: o.url };
  if (o.kind === 'error' && typeof o.message === 'string') return { kind: 'error', message: o.message };
  if (o.kind === 'event') {
    const event = asEvent(o);
    return event ? { kind: 'event', event } : { kind: 'error', message: "That event didn't include a day." };
  }
  return null;
}

/** One opened calendar, if the system has one waiting. Empty when there is nothing to do. */
export async function takeOpened(): Promise<void> {
  const bridge = (globalThis as unknown as { FuwaCalendar?: Bridge }).FuwaCalendar;
  if (bridge && typeof bridge.take === 'function') {
    const offer = asOffer(String(bridge.take() ?? ''));
    if (offer) offerImport(offer);
    return;
  }
  if (!onDesktopApp()) return;
  try {
    const offer = asOffer(await invoke<string>('take_calendar_open'));
    if (offer) offerImport(offer);
  } catch {
    /* The desktop shell isn't there (a browser) or it had nothing. */
  }
}
