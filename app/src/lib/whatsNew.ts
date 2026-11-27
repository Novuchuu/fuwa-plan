/**
 * "What's new": shown once on each device the first time the app opens after an update (ui/WhatsNew.svelte), the
 * same card as Fuwa Focus and Fuwa Note. Newest version first. Add an entry when a release has something worth
 * knowing; keep each to a title and one short sentence. 0.1.0 is the first release, so there's nothing yet.
 */
export interface NewsItem {
  icon: string;
  title: string;
  text: string;
}

export const NEWS: { v: string; items: NewsItem[] }[] = [];

/** The newest version that has notes ('' while there are none). */
export const NEWS_VERSION = NEWS[0]?.v ?? '';
