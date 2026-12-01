# Changelog

## Unreleased
- The home-screen widgets move on to the new day at midnight by themselves. Before, Today still showed
  yesterday until the app was opened. The app now leaves the widgets the next week ahead, a quiet alarm redraws
  them just after midnight (also after a restart, an update, or a clock or time-zone change), and Due next turns
  things red once their time passes.
- Fixed: with the app open on a phone, reminders were cancelled and set again every 1.5 seconds (each
  round saved, and the save started the next round). Now they're set once after each change.
- Fixed: a reminder "1 month before" something on the 29th–31st went off in the wrong month (Mar 31 → Mar 3).
  It now goes off on the shorter month's last day (Feb 28).
- Holding an item on Android now opens its quick actions (needs fuwa-core with the hold fix). Before, the phone's
  own long-press cancelled the hold, or closed the menu the moment it opened.
- Categories: "Month" is now **4 weeks**, looking ahead from today (Nov 27 – Dec 24) instead of covering the
  calendar month. The arrows step 4 weeks at a time.
- Start & end items can remind you while they run: Remind me → **While it runs**, pick the weekdays, every week
  or every 2 weeks, and a time ("Every Tue at 9:00 AM"). It goes off on those days until the item ends.
- Categories with the same name become one (every install made its own Walmart, School…, so pairing devices
  left two or three of each). Their items move over; nothing is lost. It happens when the app opens and after
  every sync. A new or renamed category can't take a name already in use ("You already have School").
- Events can be one moment, like a release date: under the day, switch **From – to** to **At** and pick one
  time. It shows as a slim row (tap **Star** to give it a star; off by default) and a small star on the tip of a short stem on the day bar (the stem
  runs to the bottom of the bar like the flags'), takes up no free time, and sits inside a shift it happens during.
- Sync format 2 (the new reminders and one-moment events are part of the synced data): devices sync again once all have this version;
  until then the update card says which one is behind.

## 0.1.1 (27 November 2026)
- A small card under the top bar when this device or a paired one is out of date ("Desk PC has a newer version
  0.1.2" with Update and Later, or "Pixel 8 has an older version" with OK), the same as Fuwa Focus and Fuwa Note.
  On the PC it also shows when the project folder has a newer Fuwa Plan ready to install. From fuwa-core's
  `ui/UpdateBanner.svelte`.

## 0.1.0 (27 November 2026)
First build.
- Coming up: the Due box (next two weeks, overdue in red, by week), what's running, and a card for every day
  with its day bar, flags, due dots and the flower for now. Past days above, with "Today ↓".
- Month view with a stripe per day; tap a day for its card.
- Categories: the time split over two weeks or a month, and a sheet per category that keeps going.
- New and Edit: events, things due, and start & end; copy to more days; reminders; notes.
- Tap to open, hold for quick actions. Ticking off something due asks first.
- Settings: sync, reminders, quiet hours, the day bar, backups.
- Home-screen widgets: Today, and Due next in three sizes.
- Wi-Fi sync and backups from fuwa-core.
