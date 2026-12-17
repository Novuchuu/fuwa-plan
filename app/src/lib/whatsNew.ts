/**
 * "What's new": shown once on each device the first time the app opens after an update (ui/WhatsNew.svelte), the
 * same card as Fuwa Focus and Fuwa Note. Newest version first. Add an entry when a release has something worth
 * knowing; keep each to a title and one short sentence. A new install marks the current entry seen.
 */
export interface NewsItem {
  icon: string;
  title: string;
  text: string;
}

export const NEWS: { v: string; items: NewsItem[] }[] = [
  {
    v: '0.4.7',
    items: [
      {
        icon: '📶',
        title: 'Wi-Fi pairing',
        text: 'Try the QR code or six digits again. If your device stays hidden, enter its local address along with the code.'
      }
    ]
  },
  {
    v: '0.4.6',
    items: [
      { icon: '🛠️', title: 'Away folder and Google Drive', text: 'The away folder now writes to Google Drive on Android, and if it can’t, Sync shows the real reason.' },
    ]
  },
  {
    v: '0.4.5',
    items: [
      { icon: '🛠️', title: 'Away folder crash fixed', text: 'On Android, a problem with the away folder could close the app shortly after opening. It stays open now.' },
    ]
  },
  {
    v: '0.4.4',
    items: [
      { icon: '☁️', title: 'Away folder syncs', text: 'The away folder now writes after every save and every few minutes. Pick your Drive Fuwa folder once and each app uses its own subfolder. Both devices need the same key code.' },
    ]
  },
  {
    v: '0.4.3',
    items: [
      { icon: '☁️', title: 'Away folder', text: 'Optional: sync through a folder you pick, like Google Drive. Everything is encrypted before it leaves your device. Use the key code to add a new device.' },
    ]
  },
  {
    v: '0.4.2',
    items: [
      { icon: '🏠', title: 'Fuwa Hub', text: 'Fuwa Hub on your PC can add items and show today. It stays on your devices.' },
      { icon: '⏰', title: 'On time', text: 'Reminders use exact alarms on Android, with a fallback.' }
    ]
  },
  {
    v: '0.4.1',
    items: [
      { icon: '📅', title: 'Add to calendar', text: 'Open a calendar file, or pick Fuwa Plan when something says add to calendar.' },
      { icon: '↗', title: 'Take a copy with you', text: 'Export can save a calendar file, a spreadsheet, or the items as JSON. It stays on this device.' },
      { icon: '🌸', title: 'Hello', text: 'A new install says hello, and the example categories can stay or go.' },
      { icon: '✦', title: 'Focus on this', text: 'A due item can open Fuwa Focus with its name already filled in.' },
      { icon: '📍', title: 'A place', text: 'An event can have a location.' },
      { icon: '↻', title: 'Every edit is kept', text: 'A change on one device stays, even when another device edited the same plan. Update every device before they sync again.' },
      { icon: '🔒', title: 'Quiet sync', text: 'Background sync stays off until you turn it on. On Windows it can run while Plan is closed. No notification.' },
      { icon: '✓', title: 'A checked update', text: 'An update from your phone, or a release you download, is checked before it opens.' },
      { icon: '✦', title: 'On this computer', text: 'Settings can turn on a local helper for an AI app. It stays off, and it only listens here.' }
    ]
  },
  {
    v: '0.4.0',
    items: [
      { icon: '↻', title: 'Every edit is kept', text: 'A change on one device stays, even when another device edited the same plan.' },
      { icon: '🔒', title: 'Quiet sync', text: 'Background sync and away-from-home stay off until you turn them on. No notification.' },
      { icon: '✦', title: 'On this computer', text: 'Settings can turn on a local helper for an AI app. It stays off, and it only listens here.' }
    ]
  },
  {
    v: '0.3.0',
    items: [
      { icon: '📅', title: 'Add to calendar', text: 'Open a calendar file, or pick Fuwa Plan when something says add to calendar.' },
      { icon: '↗', title: 'A spreadsheet too', text: 'Export can also save a spreadsheet or the items as JSON. Still on this device.' }
    ]
  },
  {
    v: '0.2.0',
    items: [
      { icon: '🌸', title: 'Hello', text: 'A new install says hello, and the example categories can stay or go.' },
      { icon: '✦', title: 'Focus on this', text: 'A due item can open Fuwa Focus with its name already filled in.' },
      { icon: '📅', title: 'Calendar file', text: 'Settings can save an .ics of the days you pick, for another calendar.' },
      { icon: '📍', title: 'A place', text: 'An event can have a location.' }
    ]
  },
  {
    v: '0.1.2',
    items: [
      { icon: '🩹', title: 'Opens again', text: 'Fuwa Plan no longer closes the moment it launches on Android.' }
    ]
  },
  {
    v: '0.1.1',
    items: [
      { icon: '🌙', title: 'Midnight', text: 'Today and Due next move on at midnight, even if you have not opened the app.' },
      { icon: '✦', title: 'One moment', text: 'An event can be a single time. Switch From – to over to At.' },
      { icon: '🔔', title: 'While it runs', text: 'A start-and-end item can remind you on chosen days until it ends.' },
      { icon: '🔄', title: 'Update every device', text: 'Every device running Plan must update before sync works again.' }
    ]
  }
];

/** The newest version that has notes ('' while there are none). */
export const NEWS_VERSION = NEWS[0]?.v ?? '';
