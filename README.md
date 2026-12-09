# Fuwa Plan

A soft planner for shifts, gigs, classes and due dates, in the Fuwa family (Fuwa Focus, Fuwa Note, Fuwa Dev).
Android first, Windows too, the web later. Free.

- **Coming up**: what's due in the next two weeks, what's running, then one card per day with its day bar.
- **Month**: one stripe per day. **Categories**: where the time goes.
- Tap anything to open it; hold it for quick actions.
- Syncs between your own devices over Wi-Fi. No account, no server.

## Folders

This app needs **fuwa-core** next to it (`Documents\fuwa-plan` and `Documents\fuwa-core`): the shared Fuwa code.
`Install Fuwa Plan.bat` fetches it if it's missing.

## Working on it

```
cd app
npm install
npm run dev          # http://localhost:1430, add /?sample for a sample plan
npm run verify       # types, tests, build
npm run tauri dev    # the desktop app
```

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

See RELEASING.md for making a release.

## NixOS / Linux

The repo is a [Nix flake](flake.nix): `nix run` builds and runs the desktop app on `x86_64-linux`. Install from your
system flake with `nixosModules.default` (`programs.fuwa-plan.enable = true`). Details, firewall ports, and private-repo
tokens: [NIXOS.md](NIXOS.md).
