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

See HANDOFF.md for how it's put together and RELEASING.md for making a release.
