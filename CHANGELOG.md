# Changelog

## Unreleased
- Holding an item on Android now opens its quick actions (needs fuwa-core with the hold fix). Before, the phone's
  own long-press cancelled the hold, or closed the menu the moment it opened.
- Categories: "Month" is now **4 weeks**, looking ahead from today (Nov 27 – Dec 24) instead of covering the
  calendar month. The arrows step 4 weeks at a time.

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
