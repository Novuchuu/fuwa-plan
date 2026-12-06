/*
 * A calendar the person just opened, waiting for the import sheet. Not saved. A file or an intent is already
 * on this device. A webcal link is only the address, until they ask to download it once.
 */
import type { IntentEvent } from './ics';

export type ImportOffer =
  | { kind: 'ics'; text: string }
  | { kind: 'webcal'; url: string }
  | { kind: 'event'; event: IntentEvent }
  | { kind: 'error'; message: string };

export const inbox = $state({ offer: null as ImportOffer | null });

export function offerImport(offer: ImportOffer): void {
  inbox.offer = offer;
}
