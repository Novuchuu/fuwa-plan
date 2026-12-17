# Fuwa Plan

Keep user data local. Do not add telemetry, accounts or cloud backends. Keep sync between paired devices. Use sibling `../fuwa-core` for storage, sync and shared UI.

## Development

- Run `npm ci` in `../fuwa-core/` and then in `app/`. Private core checkouts in CI need `FUWA_CORE_TOKEN`.
- From `app/`, run `npm run dev` on port 1430 or `npm run tauri dev` for desktop. Run `npm run verify` before a PR.
- Run `npm run build:syncd` in `app/` before native checks or bundling. Run `cargo +stable check` in `app/src-tauri/`. Keep `default-run = "fuwa-plan"` so Tauri launches the app.
- For Linux packaging, check the pinned core revision in `flake.lock` and run `nix flake check` from the repo root.

## Implementation

- Use shared theme tokens, component-specific classes and styled text. Check new screens at 412px.
- Preserve Android JNI entry points through R8 minification.
- Keep Rust commands thin. Preserve the local CSP and avoid new outbound calls. A `webcal` import downloads once on user action and never polls.
- Preserve `fuwaplan://pair`, TCP 47323 and UDP 47324. Coordinate `SYNC_FORMAT` changes in `syncd_app.rs` across devices.
- Keep the `release_key` tests for sync identity and rejection of signatures from the wrong key.
- Rust calls `MainActivity.setBackgroundSync` through JNI. Keep it `@JvmStatic` and include generated Tauri ProGuard rules.
- Use `/?sample` for sample data in browser development.

## Releases

From the repo root, `python3 tools/bump-version.py X.Y.Z` delegates to sibling `../fuwa-dev`. Update the matching `CHANGELOG.md` section. See [RELEASING.md](RELEASING.md). Include the changelog link and add highlights to `app/src/lib/whatsNew.ts` when useful.

For local releases, `make-release.bat` runs on the signing PC from clean, published main branches. Verify the minisign signature on `SHA256SUMS.txt` and reject test-signed APKs. Never log or commit signing secrets, private keys, keystores or passwords. Never generate release keys or keystores.
