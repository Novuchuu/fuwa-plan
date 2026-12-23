# Changelog

## Unreleased

- **Fixed: after onboarding, reminders, widgets, and automatic sync sometimes never started** because the Fuwa Hub inbox and the rest of the background services shared one startup flag (fuwa-plan).

## [0.4.7] - 2026-12-17

- Fixed the local network address used for six-digit discovery and QR pairing on Linux and Android. If discovery fails, enter the six digits and the local address shown alongside them.
- Android 17 asks for local network access when you start pairing or sync. Allow it on your trusted Wi-Fi network.

## [0.4.6] - 2026-12-16

- **Away folder on Android with Google Drive.** The folder is written in a way Google Drive accepts, and if it still can't be written, the Sync status now shows the real reason instead of "unknown error". If it says the folder permission was lost, pick the folder again (fuwa-core#65).

## [0.4.5] - 2026-12-16

- **Fixed: on Android, a problem with the away folder could close the app shortly after opening when the away folder was on.** Now the app stays open, and the away folder just reports that it could not be used (fuwa-core#63).

## 0.4.4 (16 December 2026)

- **The away folder now actually syncs.** It writes after every save, after syncing on your Wi-Fi, every few minutes, and as soon as you pick the folder. Everything is encrypted before it leaves your device.
- **One Fuwa folder for every app.** Pick your Drive "Fuwa" folder once, and each app uses its own subfolder (focus, plan, note, cards).
- **Choose folder on PC.** There is a "Choose folder" button on the computer now.
- **Same key code on both devices.** Export the code on one device and import it on the other, with the same passphrase.

## 0.4.3 (15 December 2026)

- **Away folder, optional and off by default.** Pick a folder, for example one in Google Drive, and your devices can sync through it when they are not on the same Wi‑Fi. Everything is encrypted on your device before it is written to the folder, so the folder only ever holds encrypted files. To add a new device, export the key code on a device that already uses the folder and enter it on the new one (core 0.12.1, fuwa-core#58).

## 0.4.2 (15 December 2026)

- **Fuwa Hub.** Fuwa Hub on your PC can add items and show today's plan through a local command inbox (fuwa-core 0.12.1). Nothing leaves your devices, and you can turn it off in Settings.
- **Android (sideload APK only, no Play Store).** Permissions reviewed for sideloading: notifications are asked for on Android 13+, and background sync declares network-state access. Reminders use exact alarms (USE_EXACT_ALARM), with an inexact fallback if exact alarms are unavailable.
- Background sync is on by default when you already have paired devices.
- First-run onboarding: **Start fresh**, **Restore a backup**, or **Sync from my other device** before the planner opens. Sync pairs on your Wi‑Fi (the same flow as Settings) and only offers other **Fuwa Plan** devices. Nothing is written to disk until you finish, so an empty plan is not duplicated on sync.

## 0.4.1 (6 December 2026)

First published release since 0.1.2. It includes the calendar work, the hello screen, and the quieter sync from the versions in between.

- An update is checked before it is kept. A release you download, or an installer copied from your phone, has to match SHA256SUMS.txt, and that file has to carry the Fuwa signature. A signature from any other key is refused. The installer does not open until you ask.
- On Windows the installer includes a small helper that can sync while Fuwa Plan is closed. It stays off until you turn on background sync. It only talks to devices you already paired, on your own network, or to an encrypted folder you turned on. There is no notification, and nothing is uploaded. The Sync page keeps a short note for each try.
- A change on one device stays, even when another device edited the same plan. Every device running Plan needs this update before they can sync again.
- Background sync and away-from-home stay off until you turn them on.
- Settings can turn on a local helper for an AI app on this computer. It stays off, and it only listens on this computer.
- Fuwa Plan can be the app you pick for "Add to calendar", and it opens calendar files. Opening one shows what would be added. Importing the same event again updates it. A webcal link is downloaded only when you tap Download once. Plan does not subscribe, and it does not check the link again.
- Settings can also save a spreadsheet or the items as JSON, for the days and kinds you pick. Still on this device.
- A new install opens with a short hello. Seven example categories are ready. Keep them, or start empty.
- Focus on this, on a due item, opens Fuwa Focus with that item's name. If Fuwa Focus is not installed, Plan says so.
- An event can have a location.

## 0.4.0
- A change on one device stays, even when another device edited the same plan. The synced data is format 4 (a version per field, and a delete that stays deleted).
- Background sync and away-from-home stay off until you turn them on. No notification.
- Settings can turn on a local helper for an AI app. It stays off, and it only listens on this computer.

## 0.3.0 (6 December 2026)
- Fuwa Plan can be the app you pick for "Add to calendar", and it opens .ics files. On Windows the installer registers .ics and text/calendar, and webcal links. On Android it opens calendar files and the add-to-calendar intent.
- Opening one shows what would be added, a category to put it in, and Add or Cancel. A file with several events is a short list, with select all. Importing the same event again updates it instead of adding a copy.
- A file or an intent stays on this device. A webcal link is downloaded only when you tap Download once, with a note that says so. Plan does not subscribe, and it does not check the link again.
- Settings can also import an .ics you pick. Export calendar can save a spreadsheet (.csv) or the items as JSON, for the same days and kinds, still on this device.

## 0.2.0 (6 December 2026)
- A new install opens with a short hello. Seven example categories are ready. Keep them — rename or archive any — or start empty.
- Focus on this, on a due item, opens Fuwa Focus with that item's name, on this device. If Fuwa Focus is not installed, Plan says so.
- Settings → Export calendar writes an .ics file of the days and kinds you pick. On a computer you choose where to save it. On Android it opens the share sheet. A repeating weekly item is one repeating event, and each event keeps a stable id so importing the file again updates it. Nothing is uploaded.
- An event can have a location.
- Every device running Plan must update before sync works again. The synced data is format 3 now (it was 2), because an event can have a location. Until the other device updates, they cannot sync.
- The page stays clear of the status bar and the gesture bar on Android.

## 0.1.2 (2 December 2026)
- Fixed: the app opens again on Android. 0.1.1 closed itself the moment it was launched.

## 0.1.1 (1 December 2026)
- Every device running Plan must update before sync works again. The synced data is format 2 now, because the
  new reminders and one-moment events are part of it. Until the other device updates, a card at the top names
  the one that is behind.
- The home-screen widgets move on to the new day at midnight by themselves. Before, Today still showed
  yesterday until the app was opened. The app now leaves the widgets the next week ahead, a quiet alarm redraws
  them just after midnight (also after a restart, an update, or a clock or time-zone change), and Due next turns
  things red once their time passes.
- Fixed: with the app open on a phone, reminders were cancelled and set again every 1.5 seconds (each
  round saved, and the save started the next round). Now they're set once after each change.
- Fixed: a reminder "1 month before" something on the 29th–31st went off in the wrong month (Mar 31 → Mar 3).
  It now goes off on the shorter month's last day (Feb 28).
- Holding an item on Android now opens its quick actions. Before, the phone's own long-press cancelled the
  hold, or closed the menu the moment it opened.
- Categories: "Month" is now **4 weeks**, looking ahead from today instead of covering the calendar month.
  The arrows step 4 weeks at a time.
- Start & end items can remind you while they run: Remind me → **While it runs**, pick the weekdays, every week
  or every 2 weeks, and a time ("Every Tue at 9:00 AM"). It goes off on those days until the item ends.
- Categories with the same name become one (every install made its own Walmart, School…, so pairing devices
  left two or three of each). Their items move over; nothing is lost. It happens when the app opens and after
  every sync. A new or renamed category can't take a name already in use ("You already have School").
- Events can be one moment, like a release date: under the day, switch **From – to** to **At** and pick one
  time. It shows as a slim row (tap **Star** to give it a star; off by default) and a small star on the tip of a short stem on the day bar (the stem
  runs to the bottom of the bar like the flags'), takes up no free time, and sits inside a shift it happens during.
- A small card under the top bar when this device or a paired one is out of date ("Desk PC has a newer version"
  with Update and Later, or "Pixel 8 has an older version" with OK). On the PC it also shows when the project
  folder has a newer Fuwa Plan ready to install.
- Updating this PC and building a release now follow the same steps as the other Fuwa apps.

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
