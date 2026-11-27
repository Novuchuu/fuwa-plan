# Fuwa Plan: handoff

Where things are, for whoever picks this up next (person or Claude).

## Status (27 Nov 2026)

| Thing | State |
| --- | --- |
| Screens | All of the approved design is built (the "Fuwa Plan" Claude Design canvas, final row): Coming up, Month, Categories, New/Edit, copies, reminders, details, tick-off, past days, settings, sync. |
| Shared code | Built on **fuwa-core** (`Documents\fuwa-core`, repo Novuchuu/fuwa-core). Fuwa Plan is its first app. |
| Phone widgets | Today (4×2) and Due next (2×2 and up: small shows one, medium three, large as many as fit). Drawn as one picture each in `Widgets.kt` from `widget.json` (`src/lib/widgets.ts`). Type-checked here against stand-ins for Android's classes, not yet built into an APK. |
| First launch screen | Later. A new install starts with seven example categories (rename or archive them). |
| "Focus on this in Fuwa Focus" | Opens Fuwa Focus and copies the task's name. Fuwa Focus taking the name by itself comes later. |
| App icon | A calendar page with a rose flower (picked 27 Nov 2026), `app/app-icon.png`. Android uses its own padded foreground (`mipmap-*/ic_launcher_foreground.png`) on `#F3E3E7`, because `tauri icon` makes it full-bleed and the round mask would cut the corners off: redo those after regenerating. Regenerate with `npx tauri icon app-icon.png`. |
| Donate | None until 1.0 (no donate links in any Fuwa app before then). |
| "What's new" card | Built (`src/lib/whatsNew.ts`, `ui/WhatsNew.svelte`), the same as Fuwa Note's. Empty for 0.1.0; add an entry from the next release on. |
| PC updates | Settings → About → Updates, only on the PC with the project folder (like Fuwa Note). |

## How it's put together

- `app/src/lib/plan.ts`: the data (items: event / due / span; categories; settings) and the checks anything from
  outside goes through.
- `app/src/lib/days.ts`: everything the screens show, worked out from the data (tested in `days.test.ts`).
- `app/src/lib/store.svelte.ts`: the live data `P`, saving, every change, backups and sync.
- `app/src/lib/nav.svelte.ts`: which screen/sheet is open, quick actions, Undo.
- `app/src/lib/reminders.ts`: phone reminders are handed to Android ahead of time; the desktop posts them while open.
- `app/src/lib/ui/`: one file per piece of screen.
- `app/src-tauri/src/lib.rs`: thin commands over the fuwa-core crate. Sync uses ports 47323/47324 and the
  `fuwaplan://pair` link, so it never mixes with Fuwa Focus or Fuwa Note.
- Android: `app/src-tauri/gen/android` (package `com.novuchuu.fuwaplan`), from Fuwa Focus's, without its widgets.
  `AppLinks.kt` opens the other Fuwa apps.

## Rules carried over

- Show interface changes as mockups (Claude Design canvas) before building them.
- Keep words short and plain in the app.
- Bump `SYNC_FORMAT` in `lib.rs` whenever the synced data's shape changes.
