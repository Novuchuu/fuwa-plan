# Fuwa Plan verification map

This directory is the maintained source for verifying what a person can do in Fuwa Plan. Read the index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- Launch Plan with `control-plan.mjs launch` so the page is `http://localhost:1430/` and the profile is a new directory under `$TMPDIR/fuwa-plan-verify/data`.
- The daily data dir (`com.novuchuu.fuwaplan`, including `backups/`) must be unchanged. `control-plan.mjs doctor` reports `dailyUntouched: true`.
- A fresh profile has the seven starter categories (Walmart, Rhino gig, School, Games, Charity, Holidays, Fun) and no items. Coming up shows `Nothing due. Nice.`
- Do not open `/?sample`.
- Never drive an instance that was not started by this verification run. Port 1430 is exclusive.

## Driving conventions

- Start every recipe from the baseline state unless its preconditions say otherwise.
- Prefer ARIA roles and accessible names. The commands are `control-plan.mjs browser …` as written in each feature.
- Treat every command as literal. Keep quoted names and flags unchanged.
- Paths are relative to the fuwa-plan repo root.
- The helper is `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs`.
- Do not remove proof artifacts during cleanup.

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- UI proof includes an aria snapshot (with `document-title: Fuwa Plan`) and a screenshot.
- A saved item is also proved by the `fuwa-plan` storage JSON in the isolated profile, read again after reload.
- Record the feature id with the artifacts.
- Report an unreachable path with the command that failed and the unmet precondition.
- Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 and one paragraph. It then uses exactly four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with control-plan`, `Gotchas`.

## Features

- [Add a shift or due item](./add-item.md) saves a shift or a due item and shows it again after reload.
- [Coming up](./coming-up.md) is the home screen: what is due, what is running, and one card per day.
- [Month](./month.md) shows one stripe per day and moves between months.
- [Categories](./categories.md) lists where the time goes.
- [Mark done](./mark-done.md) ticks off a due item from its details.

Settings, reminders, and Wi-Fi sync are real screens and are not in this map yet. Sync stays between the owner's own paired devices. A verification run does not exercise it.
