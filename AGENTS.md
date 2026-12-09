# Working on Fuwa Plan

Fuwa Plan is Novu's local-first, anime-styled productivity app for shifts, gigs, classes, and due dates. It is part of the Fuwa suite (Focus, Note, Plan, Dev). The stack is **Rust + SvelteKit 5 + Tauri 2**, shipping **Windows** and **Android** (web later). All data stays on the user's devices; the only network use is **Wi‑Fi sync between the owner's own paired devices**. Never add telemetry, cloud backends, accounts, or other outbound network calls.

## Architecture map

Repository layout (app code lives under `app/`):

| Path | Role |
|------|------|
| `app/src/lib/plan.ts` | Plan model (events, dues, spans, categories, settings) and validation for imports |
| `app/src/lib/days.ts` | View model for screens (tested in `days.test.ts`) |
| `app/src/lib/store.svelte.ts` | Live plan `P`, saves, backups, sync hooks |
| `app/src/lib/nav.svelte.ts` | Navigation, sheets, quick actions, Undo |
| `app/src/lib/reminders.ts` | Reminders (Android schedules ahead; desktop while open) |
| `app/src/lib/ui/*.svelte` | One Svelte file per screen or control |
| `app/src/lib/whatsNew.ts` | In-app "What's new" cards per release |
| `app/src-tauri/src/lib.rs` | Thin Tauri commands over **fuwa-core** |
| `app/src-tauri/src/bin/fuwa-syncd.rs` | Windows background sync helper (bundled as `externalBin`) |
| `app/src-tauri/gen/android/` | Generated Android project (`com.novuchuu.fuwaplan`); Kotlin bridges in `.../java/com/novuchuu/fuwaplan/` |
| `app/svelte.config.js` | `@fuwa/core` → `../../fuwa-core/src`; strict CSP (local only) |
| `tools/` | One-line wrappers into **fuwa-dev** (`bump-version.py`, `updater.ps1`, …) |
| `build-all.bat`, `build-apk.bat`, `make-release.bat` | Delegate to `../fuwa-dev/tools/shared/` |
| `.github/workflows/ci.yml` | Linux CI (verify + `cargo check` + `tauri build --no-bundle`) |
| `.cursor/skills/verify-fuwa-plan/` | Optional browser harness on port 1430 |

**fuwa-core** (private sibling checkout): shared Rust crate (`fuwa-core/rust`), Svelte modules (`fuwa-core/src`), and Android helpers (`fuwa-core/android`). Expected paths:

- From `app/`: `@fuwa/core` → `../../fuwa-core/src`
- From `app/src-tauri/Cargo.toml`: `fuwa-core = { path = "../../../fuwa-core/rust" }`
- Android `build.gradle.kts` also compiles `../../../../../../fuwa-core/android/...`

Run `npm ci` in **both** `app/` and `fuwa-core/`; `svelte-check` loads fuwa-core's Vite config.

**fuwa-dev** (sibling `../fuwa-dev`, not vendored): release and build scripts this repo calls via thin `.bat`/`.ps1`/`.py` wrappers. Required on Novu's PC for signed APK/installer and `make-release`.

Sync identity for Plan only: TCP **47323**, UDP **47324**, deep link **`fuwaplan://pair`** (`syncd_app.rs`).

## Commands

Run from `app/` unless noted. **CI** (`.github/workflows/ci.yml`) checks out `fuwa-core` with `FUWA_CORE_TOKEN`, places it beside this repo, then runs the steps marked *CI*.

| Command | What it does |
|---------|----------------|
| `npm ci` (in `app/` and `../fuwa-core/`) | Install dependencies (*CI*) |
| `npm run dev` | Vite dev server at `http://localhost:1430` (`/?sample` loads sample data) |
| `npm run check` | `svelte-check` with warnings as errors (*CI* via `verify`) |
| `npm test` | Vitest (`*.test.ts` under `src/lib/`) (*CI* via `verify`) |
| `npm run verify` | `check` + `test` + `vite build` (*CI*) |
| `npm run tauri dev` | Desktop shell against dev server |
| `cd src-tauri && cargo check` | Rust typecheck (*CI*) |
| `npm run tauri build -- --no-bundle` | Release compile + stage `fuwa-syncd`; no installer (*CI*) |
| `npm run desktop` | `build:syncd` + full `tauri build` (Windows installer; needs fuwa-dev toolchain on PC) |
| `build-apk.bat` (repo root, Windows) | Signed APK via fuwa-dev |
| `build-all.bat` | Windows installer + APK into `release/<version>/` |
| `nix run` (flake root) | Run the Linux desktop app (`NIXOS.md`) |
| `nix build` / `nix flake check` (flake root) | Build or verify the Linux package (*local / NixOS*) |

Cloud agent setup: `.cursor/environment.json` clones `fuwa-core` and installs npm + Tauri Linux deps.

## Nix / Linux

Root `flake.nix` builds **Fuwa Plan** on `x86_64-linux` using the **fuwa-core** flake (sibling `../fuwa-core` layout, `fuwa-syncd` sidecar, `fuwa-core.lib.tauriLinuxDeps`). Enable flakes (`nix-command` + `flakes` in `nix.conf`).

| Output | Attribute | Purpose |
| --- | --- | --- |
| Package | `packages.x86_64-linux.fuwa-plan` (`default`) | Wrapped Tauri app + `.desktop` + icons + `fuwa-syncd-<host-triple>` beside `fuwa-plan` |
| App | `apps.x86_64-linux.default` | `nix run` |
| Check | `checks.x86_64-linux.fuwa-plan` | Same as the package (used by `nix flake check`) |
| Dev shell | `devShells.x86_64-linux.default` | Rust, Node 22, Tauri Linux deps from fuwa-core |
| NixOS module | `nixosModules.default` | `programs.fuwa-plan.enable` (+ optional `openFirewall`) |
| Home Manager | `homeManagerModules.default` | `programs.fuwa-plan.enable` (package only) |
| Overlay | `overlays.default` | Adds `pkgs.fuwa-plan` |

Private **fuwa-core** / **fuwa-plan**: set `nix.settings.access-tokens = "github.com=<token>"` (secret file), use `git+ssh://git@github.com/Novuchuu/<repo>`, or a local `path:` input. See `NIXOS.md`.

The package wrapper sets `WEBKIT_DISABLE_DMABUF_RENDERER=1` (NVIDIA hybrid / Wayland blank window). The Tauri hook also sets `__NV_DISABLE_EXPLICIT_SYNC=1` and GStreamer paths.

Install/update on NixOS is via flake rebuild — not the Windows project-folder updater. Tray, autostart, and “update from source” are Windows-only; Linux uses `open` / `xdg-open` for backups and saved files.

Optional: `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs launch` then feature docs under `features/` — wraps `npm run verify` and can run `cargo test` in fuwa-core.

## Release

1. Choose version (patch = bugfix, minor = features). Run from repo root: `python3 tools/bump-version.py X.Y.Z` — updates `app/package.json`, `app/package-lock.json`, `app/src-tauri/tauri.conf.json`, `app/src-tauri/Cargo.toml` (Android `versionCode` follows).
2. Add `CHANGELOG.md` section and link line; add user-facing bullets to `app/src/lib/whatsNew.ts` when the release is worth calling out in-app.
3. Commit and push to `main`.
4. On Novu's PC (with **`fuwa-dev`** and signing material locally): run **`make-release.bat`**. It pulls latest `main`, builds via **`build-all.bat`**, refuses test-key APKs, and publishes GitHub release tag **`vX.Y.Z`** with APK, `fuwa-plan-X.Y.Z-setup.exe`, and changelog notes. `make-release.bat nobuild` uploads an existing `release/<version>/` folder.

Updates are verified against **`SHA256SUMS.txt`** minisign-signed with the key in `app/src-tauri/release.pub` (see `fuwa_core::release` and tests in `lib.rs`).

**Never** commit, log, or print signing keys, keystore passwords, or `signing/` contents; **never** create a new Android release keystore. Android signing lives only on the maintainer machine (`RELEASING.md`).

## Conventions

**UI (Plan screens)**

- Use theme tokens/classes from `app/src/app.css` and shared fuwa-core tokens — do not invent a new palette.
- Each component uses its own CSS class names; do not reuse another component's classes.
- No unstyled text: every visible string has a class for size, weight, and colour.
- Check layout at **412px** width before finishing a screen.

**Code style**

- TypeScript/Svelte 5 runes in stores; tests beside modules (`*.test.ts`).
- Rust commands stay thin; persistence/sync/update logic belongs in **fuwa-core**.
- `Cargo.toml` sets `default-run = "fuwa-plan"` because Tauri bundles one binary alongside `fuwa-syncd`.

**Commits and PRs**

- Short imperative subjects; scoped prefixes appear (`fix(android):`, `docs(plan):`, `refactor(scripts):`).
- Describe user-visible behaviour in the PR body; link issues when relevant.

**Guards and gotchas**

- Rust tests in `lib.rs` (`mod release_key`) pin sync ports/scheme and enforce that installers reject checksums signed with the wrong minisign key.
- `MainActivity.setBackgroundSync` must stay `@JvmStatic` — Rust calls it from JNI when background sync toggles.
- Android **release** builds enable R8 and merge every `**/*.pro` under the app module (including generated `proguard-tauri.pro`, gitignored). Do not strip fuwa-core JNI/WebView bridges without matching keep rules.
- After sync format bumps (currently **4** in `syncd_app.rs`), all devices must update before they sync again.
- Dev server uses **strict port 1430** (`vite.config.js`); only one Plan dev instance at a time.
- `webcal` links download once on user action; Plan does not subscribe or poll feeds.
- CI cannot use the default `GITHUB_TOKEN` for private **fuwa-core**; repo secret **`FUWA_CORE_TOKEN`** (read-only PAT) is required.

When install paths, CI steps, or directory layout change, update this file in the same PR.