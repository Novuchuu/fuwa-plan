---
name: verify-fuwa-plan
description: "Drive Fuwa Plan in the browser at http://localhost:1430 on an isolated profile, and wrap the repo's own npm run verify plus sibling fuwa-core cargo test. Use when a Plan change needs a live check that a shift or due item survives reload, or when those existing checks must be run without inventing another test runner."
---

# Verify Fuwa Plan

Fuwa Plan is a local planner (SvelteKit page, Tauri shell). Verification drives the dev page the way a person does. It does not open Fuwa Note, and it does not add a test runner. Checks that already exist are wrapped. The feature map is `features/README.md`.

The dev page keeps its plan in `localStorage` under the key `fuwa-plan` (`@fuwa/core/saver.svelte.ts`). The installed app keeps the same plan in a private data folder, one file `state.json`, plus `backups/` with one file a day. That folder is the daily data dir. A verification run never uses it.

- Linux: `$XDG_DATA_HOME/com.novuchuu.fuwaplan` or `~/.local/share/com.novuchuu.fuwaplan`
- macOS: `~/Library/Application Support/com.novuchuu.fuwaplan`
- Windows: `%APPDATA%\com.novuchuu.fuwaplan`

Two Plans cannot share port 1430 (`vite.config.js` sets `strictPort: true`). If something else is listening, launch fails and leaves that process alone. Do not start a second server on another port.

`fuwa-core` must be the sibling checkout the app already aliases: from `app/`, `@fuwa/core` is `../../fuwa-core/src`, and the crate is `app/src-tauri` path `../../../fuwa-core/rust`. Clone `https://github.com/Novuchuu/fuwa-core` next to this repo when that directory is missing. Do not point the alias at another app.

## Launch

From any working directory:

```
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs launch
```

The first time in a checkout, install the harness. Playwright drives the Chrome already on the machine. Session video also needs Playwright's ffmpeg, which is a small download, not a second browser:

```
npm install --prefix .cursor/skills/verify-fuwa-plan
npx --prefix .cursor/skills/verify-fuwa-plan playwright install ffmpeg
```

`app/` needs its own install (`npm ci` in `app/`) or the dev server cannot start. The sibling `fuwa-core` also needs `npm ci`. Plan's `svelte-check` loads `fuwa-core/vite.config.js` for the shared Svelte files, and that config imports the Svelte plugin from fuwa-core's own `node_modules`. Without that install, `npm run verify` fails in `check` before the tests or the build run.

Launch refuses when port 1430 is taken or when an engine from this skill is already running. It creates an empty directory at `$TMPDIR/fuwa-plan-verify/data` (never the daily data dir), starts `npm run dev` in `app/` with `TAURI_DEV_HOST` unset, and opens Chrome on `http://localhost:1430/`. The dev server listens on `127.0.0.1:1430`. Chrome is started with a host rule that maps `localhost` to that address, so an IPv6 localhost cannot miss the server or hit a different process. The address bar is still `http://localhost:1430/`.

Ready is not the port opening. Ready means the page title is `Fuwa Plan`, the first-launch hello was accepted with `Start with these` (that keeps the example categories), Coming up shows `Nothing due. Nice.`, the `Add` button is visible, and the isolated profile's `fuwa-plan` storage already contains the starter category `Walmart`. A first launch writes those starter categories itself and shows hello until that button is chosen. That is the empty-dir seed. Do not open `/?sample`.

Vite's own line `Local: http://127.0.0.1:1430/` is the server log. The launch command returns only after the page is usable. The engine log is `$TMPDIR/fuwa-plan-verify/engine.log`.

Launch prints JSON: `url`, `dataDir`, `dailyDataDir`, `version`, `revision`, `pid`, `ready`.

## Doctor

```
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs doctor
```

Read-only. Run it before driving, and again after anything surprising. It fails, and does not kill anyone, when:

- no run was launched, or the engine pid is not this skill's process
- port 1430 is free, or the listener is not a process this run started
- the isolated data dir is missing or overlaps the daily data dir
- the daily data dir's files changed since launch
- `app/package.json` version changed since launch
- the open page is not titled `Fuwa Plan`, is not `http://localhost:1430`, or includes `sample`

There is no account. `auth` is `none`. Exit 0 means this instance is worth driving.

## Drive

The harness is one Chrome window left open by launch, on the isolated profile. Later commands talk to that window. They do not open a second profile and they do not call the network except the page load from this dev server.

```
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser click --role button --name "Add"
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser fill --role textbox --name "Name" --value "Verify shift"
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --text "Walmart's usual time, filled in for you"
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "Verify shift"
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser press --key ArrowRight
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser reload
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser name --role button --name "back to this month"
```

`click`, `fill`, `wait --role`, and `name` require exactly one match. A substring is enough unless `--exact` is set. `wait --text` waits until that text is visible. `reload` waits until `Add` is back and the loading state is gone. Prefer these roles and names over coordinates.

Recipes for each feature are in `features/`. Drive one feature at a time on this single instance. A path that is not in the map is not verified by driving a different one.

## Evidence

Write proof under `.cursor/skills/verify-fuwa-plan/evidence/`. Paths passed to the harness are relative to the repo root and must stay inside that directory.

```
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser screenshot --path .cursor/skills/verify-fuwa-plan/evidence/add-item/before-reload.png --role button --name "Verify shift"
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser snapshot --aria --path .cursor/skills/verify-fuwa-plan/evidence/add-item/before-reload.aria.txt
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser storage --key fuwa-plan --contains "Verify shift" --path .cursor/skills/verify-fuwa-plan/evidence/add-item/storage-before.json
```

Proof standards:

- Use the page a person uses. Do not call store helpers, do not open `/?sample`, and do not post to a test-only route.
- Capture the action and the state after it, then reload and capture the state again. The last screen alone is not the proof.
- The side effect is the `fuwa-plan` value in the isolated profile. `storage` waits until that value contains `--contains` (the write is batched, about 400ms). Reloading before that waits drops the item.
- An aria snapshot starts with `document-title:` and `url:`. The home screen does not paint the words Fuwa Plan. The document title is the app identity, and it must be `Fuwa Plan`.
- `doctor` must still report `dailyUntouched: true` after the drive. A run that changes the daily data dir is a failure even if the screenshot looks right.
- Cleanup saves `evidence/session.webm` for the session. Commands also append `evidence/commands.log`.

## Cleanup

```
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs cleanup
```

Cleanup stops the engine and the `npm run dev` process group this run started, and deletes the isolated profile. It identifies those processes by the pid it recorded and by a command line that contains `control-plan` and `--engine`. It does not kill by process name, and it does not kill a port 1430 listener it does not own.

Cleanup leaves `.cursor/skills/verify-fuwa-plan/evidence/` in place, including screenshots, aria snapshots, storage JSON, `commands.log`, and `session.webm`. After cleanup, check that those files are still there. A cleanup that deletes them has failed.

Run cleanup after a failed launch too, so a broken attempt does not keep the port.

## Helpers

The only helper is the executable `bin/control-plan.mjs`. Invoke it as

```
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs <command>
```

`control-plan.mjs --help` lists every command. Output is JSON.

`verify` wraps the existing checks and prints wall-clock seconds. It is not a new runner.

```
.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs verify
```

That runs, in order:

1. `npm run verify` in `app/` (`svelte-check`, `vitest run`, `vite build`)
2. `cargo +stable test` in the sibling `fuwa-core/rust`

Edition 2024 needs rustc 1.85 or newer (`rustup toolchain install stable`). If stable is older or missing, `verify` stops. It does not substitute another harness. Run `verify` with the dev server stopped so the production build is not racing the dev server. `baselines.md` records one measured run of these two commands.

The dev server does not sync. In a browser, fuwa-core treats sync as unavailable, so a verification run does not open a socket to another device. Do not add telemetry or point the page at a network service.

## When the app changes

Run `/maintain-verification-skill` so the map stays honest. That pass edits this skill, not product code.
